import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { isValidTimeZone } from "@/lib/utils/streak";
import { countOnLocalDay, NEW_WORDS_PER_DAY, newWordsAvailable } from "@/lib/vocabulary/reviewQueue";
import type { VocabularyStatsResponse } from "@/lib/types";

/** First reviews looked at for today's new-word count: wide enough for any timezone's "today". */
const NEW_TODAY_WINDOW_MS = 50 * 60 * 60 * 1000;

/**
 * Exact-count aggregates for the Vocabulary Bank header + review-session
 * badge. Deliberately its own endpoint rather than folded into
 * GET /api/vocabulary's response: these counts must stay correct even if
 * that list fetch is ever capped/paginated (PostgREST's default row cap is
 * not configured anywhere in this repo, so it can't be assumed unbounded),
 * and keeping them separate lets the card grid and the stat header load/
 * error independently instead of one blocking the other.
 *
 * new/learning/due mirror getVocabularyLearningStatus's precedence exactly
 * (src/lib/utils/vocabulary.ts) — see that function's comment for why
 * last_reviewed_at, not next_review_at or repetitions, is the required
 * "ever reviewed" signal. Keep the two in lockstep if either changes.
 *
 * `reviewable` is today's review queue, by the same rule as
 * GET /api/vocabulary/review (plan §4.2): every due word, plus the new words
 * still allowed today — NEW_WORDS_PER_DAY per local day (`?tz=`, else UTC),
 * counted from the first reviews logged today (vocabulary_reviews.was_new,
 * migration 052).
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

    const tzParam = request.nextUrl.searchParams.get("tz");
    const timeZone = isValidTimeZone(tzParam) ? tzParam : "UTC";
    const now = new Date();
    const nowIso = now.toISOString();

    const [
      { count: total, error: totalError },
      { count: newCount, error: newError },
      { count: dueCount, error: dueError },
      { count: learningCount, error: learningError },
      { data: firstReviews, error: firstReviewsError },
    ] = await Promise.all([
      supabase.from("vocabulary_items").select("id", { head: true, count: "exact" }).eq("user_id", user.id),
      supabase
        .from("vocabulary_items")
        .select("id", { head: true, count: "exact" })
        .eq("user_id", user.id)
        .is("last_reviewed_at", null),
      supabase
        .from("vocabulary_items")
        .select("id", { head: true, count: "exact" })
        .eq("user_id", user.id)
        .not("last_reviewed_at", "is", null)
        .lte("next_review_at", nowIso),
      supabase
        .from("vocabulary_items")
        .select("id", { head: true, count: "exact" })
        .eq("user_id", user.id)
        .not("last_reviewed_at", "is", null)
        .gt("next_review_at", nowIso),
      supabase
        .from("vocabulary_reviews")
        .select("reviewed_at")
        .eq("user_id", user.id)
        .eq("was_new", true)
        .eq("scheduled", true)
        .gte("reviewed_at", new Date(now.getTime() - NEW_TODAY_WINDOW_MS).toISOString()),
    ]);

    const firstError = totalError ?? newError ?? dueError ?? learningError ?? firstReviewsError;
    if (firstError) {
      console.error("[vocabulary/stats] query error:", firstError);
      return NextResponse.json({ error: "Failed to load vocabulary stats" }, { status: 500 });
    }

    const newToday = countOnLocalDay(
      ((firstReviews ?? []) as Array<{ reviewed_at: string }>).map((r) => r.reviewed_at),
      now,
      timeZone
    );
    const newAvailable = newWordsAvailable(newCount ?? 0, newToday);

    const response: VocabularyStatsResponse = {
      total: total ?? 0,
      new: newCount ?? 0,
      due: dueCount ?? 0,
      learning: learningCount ?? 0,
      reviewable: (dueCount ?? 0) + newAvailable,
      newToday,
      newLimit: NEW_WORDS_PER_DAY,
      newAvailable,
    };

    return NextResponse.json(response);
  } catch (err) {
    console.error("[vocabulary/stats] unexpected error:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
