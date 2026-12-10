// =====================================================
// The vocabulary schedule: FSRS through ts-fsrs (plan §4.2). Server only.
// =====================================================
//
// Imported only by API routes, so ts-fsrs never reaches the browser bundle: the grade buttons get their labels from
// `review_preview`, which the server computes here.
//
// Settings (decisions 2–4): desired retention 90%; learning steps 1 and 10 minutes; one relearning step of 10
// minutes; FSRS's randomness in the gaps ("fuzz") on; at most 1 year between reviews; FSRS-6's default parameters
// (no graded history to fit them to, §3).
//
// A word with no FSRS state (never reviewed, or reviewed only under SM-2 before 052) starts as a new FSRS card: the
// old reviews were short and their grades weren't kept (§3).

import { createEmptyCard, fsrs, generatorParameters, Rating, State, type Card, type Grade } from "ts-fsrs";
import type { FsrsCardState, ReviewGrade, VocabularyItem } from "@/lib/types";

export const DESIRED_RETENTION = 0.9;
export const MAX_INTERVAL_DAYS = 365;

const scheduler = fsrs(
  generatorParameters({
    request_retention: DESIRED_RETENTION,
    maximum_interval: MAX_INTERVAL_DAYS,
    enable_fuzz: true,
    enable_short_term: true,
    learning_steps: ["1m", "10m"],
    relearning_steps: ["10m"],
  })
);

const RATING: Record<ReviewGrade, Grade> = {
  again: Rating.Again,
  hard: Rating.Hard,
  good: Rating.Good,
  easy: Rating.Easy,
};

const STATE_NAME: Record<State, FsrsCardState> = {
  [State.New]: "new",
  [State.Learning]: "learning",
  [State.Review]: "review",
  [State.Relearning]: "relearning",
};

const STATE_OF: Record<FsrsCardState, State> = {
  new: State.New,
  learning: State.Learning,
  review: State.Review,
  relearning: State.Relearning,
};

export type ScheduleRow = Pick<VocabularyItem, "next_review_at" | "last_reviewed_at" | "interval_days" | "repetitions"> &
  Partial<Pick<VocabularyItem, "fsrs_stability" | "fsrs_difficulty" | "fsrs_state" | "fsrs_lapses" | "fsrs_step">>;

/** What fn_record_vocabulary_review_v2 stores (its p_state). */
export interface NextSchedule {
  stability: number;
  difficulty: number;
  state: Exclude<FsrsCardState, "new">;
  lapses: number;
  step: number;
  next_review_at: string;
  interval_days: number;
}

/** The row as an FSRS card; a row with no (or broken) FSRS state is a new card. */
export function cardFromRow(row: ScheduleRow, now: Date): Card {
  const state = row.fsrs_state ? STATE_OF[row.fsrs_state] : undefined;
  if (
    state === undefined ||
    state === State.New ||
    !row.last_reviewed_at ||
    !(Number(row.fsrs_stability) > 0) ||
    !(Number(row.fsrs_difficulty) >= 1)
  ) {
    return createEmptyCard(now);
  }
  return {
    due: new Date(row.next_review_at),
    stability: Number(row.fsrs_stability),
    difficulty: Number(row.fsrs_difficulty),
    elapsed_days: 0,
    scheduled_days: Math.max(0, Number(row.interval_days) || 0),
    learning_steps: Math.max(0, row.fsrs_step ?? 0),
    reps: Math.max(0, row.repetitions ?? 0),
    lapses: Math.max(0, row.fsrs_lapses ?? 0),
    state,
    last_review: new Date(row.last_reviewed_at),
  };
}

/** The word's state after `grade` at `now`. */
export function scheduleReview(row: ScheduleRow, grade: ReviewGrade, now: Date): NextSchedule {
  const { card } = scheduler.next(cardFromRow(row, now), now, RATING[grade]);
  return {
    stability: card.stability,
    difficulty: card.difficulty,
    state: STATE_NAME[card.state] as NextSchedule["state"],
    lapses: card.lapses,
    step: card.learning_steps,
    next_review_at: card.due.toISOString(),
    interval_days: card.scheduled_days,
  };
}

/** Seconds from `at` to the next review, for each grade: the grade buttons' labels. */
export function reviewPreview(row: ScheduleRow, at: Date): Record<ReviewGrade, number> {
  const preview = scheduler.repeat(cardFromRow(row, at), at);
  const seconds = (grade: ReviewGrade) => Math.max(0, Math.round((preview[RATING[grade]].card.due.getTime() - at.getTime()) / 1000));
  return { again: seconds("again"), hard: seconds("hard"), good: seconds("good"), easy: seconds("easy") };
}

/** The chance the word is still remembered at `now` (0–1). A word with no FSRS review yet counts as 0: the most at
 *  risk, so the old SM-2 words (all long overdue) come first. */
export function retrievability(row: ScheduleRow, now: Date): number {
  const card = cardFromRow(row, now);
  if (card.state === State.New) return 0;
  return scheduler.get_retrievability(card, now, false);
}

/** Whether a grade now moves the word's schedule (plan §4.1, G2): it's new, due, or in a learning step. The same
 *  rule fn_record_vocabulary_review_v2 applies under its row lock, which has the last word. */
export function isScheduleEligible(row: ScheduleRow, now: Date): boolean {
  if (!row.last_reviewed_at) return true;
  if (row.fsrs_state === "learning" || row.fsrs_state === "relearning") return true;
  return new Date(row.next_review_at).getTime() <= now.getTime();
}

/** Today's queue in order (plan §4.2): learning steps that are due, then due words most likely forgotten first,
 *  then new words (already capped and ordered by the caller). */
export function orderReviewQueue<T extends ScheduleRow>(due: T[], fresh: T[], now: Date): T[] {
  const steps: T[] = [];
  const reviews: Array<{ row: T; r: number; at: number }> = [];
  for (const row of due) {
    if (row.fsrs_state === "learning" || row.fsrs_state === "relearning") steps.push(row);
    else reviews.push({ row, r: retrievability(row, now), at: new Date(row.next_review_at).getTime() });
  }
  steps.sort((a, b) => new Date(a.next_review_at).getTime() - new Date(b.next_review_at).getTime());
  reviews.sort((a, b) => a.r - b.r || a.at - b.at);
  return [...steps, ...reviews.map((x) => x.row), ...fresh];
}
