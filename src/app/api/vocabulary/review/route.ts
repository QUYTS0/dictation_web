import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { mapLearningReadError } from "@/lib/supabase/learningReadErrors";
import { isValidTimeZone } from "@/lib/utils/streak";
import { countOnLocalDay, NEW_WORDS_PER_DAY, newWordsAvailable, REVIEW_BATCH_SIZE } from "@/lib/vocabulary/reviewQueue";
import { isScheduleEligible, orderReviewQueue, retrievability, reviewPreview, scheduleReview } from "@/lib/vocabulary/schedule";
import type {
  ReviewGrade,
  VocabularyItem,
  VocabularyReviewQueueResponse,
  VocabularyReviewSource,
  VocabularyReviewSubmitRequest,
} from "@/lib/types";

const VALID_GRADES: ReviewGrade[] = ["again", "hard", "good", "easy"];
const VALID_SOURCES: VocabularyReviewSource[] = ["card", "meet", "listen", "rain", "builder", "new_scene", "write", "say"];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** Due words read per request, oldest due first, before ordering by risk. Far above a day's reviews. */
const MAX_DUE_READ = 500;
/** First reviews looked at for today's new-word count: wide enough for any timezone's "today". */
const NEW_TODAY_WINDOW_MS = 50 * 60 * 60 * 1000;

type Supabase = Awaited<ReturnType<typeof createClient>>;

/** New words started today, in the learner's local day (`timeZone`). */
async function countNewToday(supabase: Supabase, userId: string, now: Date, timeZone: string) {
  const { data, error } = await supabase
    .from("vocabulary_reviews")
    .select("reviewed_at")
    .eq("user_id", userId)
    .eq("was_new", true)
    .eq("scheduled", true)
    .gte("reviewed_at", new Date(now.getTime() - NEW_TODAY_WINDOW_MS).toISOString());
  if (error) return { error };
  return { count: countOnLocalDay((data ?? []).map((r: { reviewed_at: string }) => r.reviewed_at), now, timeZone) };
}

const withPreview = (item: VocabularyItem, at: Date): VocabularyItem => ({ ...item, review_preview: reviewPreview(item, at) });

/**
 * Today's review queue (plan §4.2): learning steps that are due, then due words most likely forgotten first, then
 * new words — at most NEW_WORDS_PER_DAY started per local day (`?tz=`, else UTC), the most recently saved first.
 * Returns the first REVIEW_BATCH_SIZE, each with its grade buttons' gaps.
 *
 * `?mode=practice`: extra practice when nothing is due — learned words that aren't due, most likely forgotten
 * first. Their grades are logged but don't move the schedule (G2), so they carry no gaps. Never new words.
 */
export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const params = request.nextUrl.searchParams;
    const tzParam = params.get("tz");
    const timeZone = isValidTimeZone(tzParam) ? tzParam : "UTC";
    const now = new Date();
    const nowIso = now.toISOString();

    const [newWaitingResult, newTodayResult] = await Promise.all([
      supabase.from("vocabulary_items").select("id", { head: true, count: "exact" }).eq("user_id", user.id).is("last_reviewed_at", null),
      countNewToday(supabase, user.id, now, timeZone),
    ]);
    if (newWaitingResult.error || newTodayResult.error) {
      console.error("[vocabulary/review] count error:", newWaitingResult.error ?? newTodayResult.error);
      return NextResponse.json({ error: "Failed to fetch due vocabulary items" }, { status: 500 });
    }
    const newWaiting = newWaitingResult.count ?? 0;
    const newToday = newTodayResult.count ?? 0;
    const counts = { newToday, newLimit: NEW_WORDS_PER_DAY, newWaiting };

    if (params.get("mode") === "practice") {
      const { data, error } = await supabase
        .from("vocabulary_items")
        .select("*")
        .eq("user_id", user.id)
        .not("last_reviewed_at", "is", null)
        .gt("next_review_at", nowIso)
        .order("next_review_at", { ascending: true })
        .limit(MAX_DUE_READ);
      if (error) {
        console.error("[vocabulary/review] practice list error:", error);
        return NextResponse.json({ error: "Failed to fetch vocabulary items" }, { status: 500 });
      }
      const items = ((data ?? []) as VocabularyItem[])
        // A word in a learning step isn't practice: grading it moves its schedule.
        .filter((item) => item.fsrs_state !== "learning" && item.fsrs_state !== "relearning")
        .map((item) => ({ item, r: retrievability(item, now) }))
        .sort((a, b) => a.r - b.r)
        .slice(0, REVIEW_BATCH_SIZE)
        .map(({ item }) => ({ ...item, review_preview: null }));
      const body: VocabularyReviewQueueResponse = { items, mode: "practice", total: 0, ...counts };
      return NextResponse.json(body);
    }

    const available = newWordsAvailable(newWaiting, newToday);
    const [dueResult, newResult] = await Promise.all([
      supabase
        .from("vocabulary_items")
        .select("*")
        .eq("user_id", user.id)
        .not("last_reviewed_at", "is", null)
        .lte("next_review_at", nowIso)
        .order("next_review_at", { ascending: true })
        .limit(MAX_DUE_READ),
      available > 0
        ? supabase
            .from("vocabulary_items")
            .select("*")
            .eq("user_id", user.id)
            .is("last_reviewed_at", null)
            .order("created_at", { ascending: false })
            .limit(available)
        : Promise.resolve({ data: [] as VocabularyItem[], error: null }),
    ]);
    if (dueResult.error || newResult.error) {
      console.error("[vocabulary/review] list error:", dueResult.error ?? newResult.error);
      return NextResponse.json({ error: "Failed to fetch due vocabulary items" }, { status: 500 });
    }

    const queue = orderReviewQueue((dueResult.data ?? []) as VocabularyItem[], (newResult.data ?? []) as VocabularyItem[], now);
    const body: VocabularyReviewQueueResponse = {
      items: queue.slice(0, REVIEW_BATCH_SIZE).map((item) => withPreview(item, now)),
      mode: "review",
      total: queue.length,
      ...counts,
    };
    return NextResponse.json(body);
  } catch (err) {
    console.error("[vocabulary/review] unexpected GET error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

const SCHEDULE_FIELDS =
  "next_review_at, last_reviewed_at, interval_days, repetitions, fsrs_stability, fsrs_difficulty, fsrs_state, fsrs_lapses, fsrs_step";

/**
 * Records one grade (plan §4.1–4.2). The server schedules with FSRS from the word's stored state, and
 * fn_record_vocabulary_review_v2 (migration 052) writes the state and the log row in one transaction. A word that
 * isn't new, due or in a learning step is logged as practice and keeps its schedule (G2): the client never says
 * which. A resent `clientReviewId` returns the first result.
 */
export async function POST(request: NextRequest) {
  try {
    const body: VocabularyReviewSubmitRequest = await request.json();
    const { itemId, grade, timeZone } = body;
    const source = body.source ?? "card";
    const clientReviewId = body.clientReviewId ?? null;

    if (!itemId || !VALID_GRADES.includes(grade)) {
      return NextResponse.json(
        { error: "itemId and a valid grade (again/hard/good/easy) are required" },
        { status: 400 }
      );
    }
    if (!VALID_SOURCES.includes(source) || (clientReviewId !== null && (typeof clientReviewId !== "string" || !UUID.test(clientReviewId)))) {
      return NextResponse.json({ error: "Invalid request.", code: "invalid_payload" }, { status: 400 });
    }
    const responseMs =
      typeof body.responseMs === "number" && Number.isFinite(body.responseMs) && body.responseMs >= 0 && body.responseMs <= 3_600_000
        ? Math.round(body.responseMs)
        : null;

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    // Two tries: if another review of the word lands between the read and the write, the state was computed from
    // stale data and the function refuses it (stale_review_state); read again once.
    for (let attempt = 0; attempt < 2; attempt++) {
      const { data: existing, error: existingError } = await supabase
        .from("vocabulary_items")
        .select(SCHEDULE_FIELDS)
        .eq("id", itemId)
        .eq("user_id", user.id)
        .maybeSingle();

      if (existingError) {
        if (existingError.code === "42703") return mapLearningReadError({ code: "42883" }, "vocabulary/review", "052");
        console.error("[vocabulary/review] fetch error:", existingError);
        return NextResponse.json({ error: "Failed to update review state" }, { status: 500 });
      }
      if (!existing) {
        return NextResponse.json({ error: "Vocabulary item not found" }, { status: 404 });
      }

      const now = new Date();
      const row = existing as unknown as VocabularyItem;
      const state = isScheduleEligible(row, now) ? scheduleReview(row, grade, now) : null;

      const { data, error } = await supabase.rpc("fn_record_vocabulary_review_v2", {
        p_item_id: itemId,
        p_grade: grade,
        p_source: source,
        p_response_ms: responseMs,
        p_client_review_id: clientReviewId,
        p_time_zone: isValidTimeZone(timeZone) ? timeZone : null,
        p_expected_last_reviewed_at: row.last_reviewed_at,
        p_state: state,
      });

      if (error?.message === "stale_review_state") {
        if (attempt === 0) continue;
        return NextResponse.json(
          { error: "This word was just reviewed somewhere else. Try again.", code: "stale_review_state" },
          { status: 409 }
        );
      }
      if (error) return mapLearningReadError(error, "vocabulary/review", "052");

      const result = data as { item: VocabularyItem | null; scheduled: boolean; replayed: boolean } | null;
      // null: the item vanished (or changed owner) between the read and the write.
      if (!result?.item) return NextResponse.json({ error: "Vocabulary item not found" }, { status: 404 });

      const item = result.item;
      // The labels for the word's next showing: from when it comes due (a learning step is minutes away).
      const at = new Date(Math.max(now.getTime(), new Date(item.next_review_at).getTime()));
      return NextResponse.json({
        item: result.scheduled ? withPreview(item, at) : { ...item, review_preview: null },
        scheduled: result.scheduled,
      });
    }
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  } catch (err) {
    console.error("[vocabulary/review] unexpected POST error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
