// =====================================================
// The vocabulary review queue's rules (plan §4.2), shared by the server and the browser
// =====================================================
//
// No FSRS here: the scheduler (src/lib/vocabulary/schedule.ts) runs only on the server. This module holds what both
// sides need: the daily cap on new words, what "due" and "a learning step" mean, the grade buttons' labels, and the
// order a review session shows its cards in.

import type { FsrsCardState, VocabularyItem } from "@/lib/types";
import { localDayKey } from "@/lib/utils/streak";

/** New words a day (plan §4.2, decision 4), in the learner's local day. */
export const NEW_WORDS_PER_DAY = 10;

/** Cards per batch the review queue sends. */
export const REVIEW_BATCH_SIZE = 20;

/** A word in a learning or relearning step that comes due within this long is kept in the session: it comes back
 *  once its step (1 or 10 minutes) has passed, or at once when nothing else is left. */
export const LEARNING_STEP_WINDOW_MS = 60 * 60 * 1000;

type QueueFields = Pick<VocabularyItem, "next_review_at" | "last_reviewed_at"> & { fsrs_state?: FsrsCardState | null };

/** Never reviewed: a new word, which only enters the queue within the daily cap. */
export function isNewWord(item: Pick<VocabularyItem, "last_reviewed_at">): boolean {
  return !item.last_reviewed_at;
}

/** Reviewed before and due now (learning steps included). */
export function isDueWord(item: QueueFields, now: Date): boolean {
  if (isNewWord(item)) return false;
  const due = item.next_review_at ? new Date(item.next_review_at).getTime() : 0;
  return due <= now.getTime();
}

/** In a learning or relearning step that comes due soon: the session keeps it and brings it back. */
export function isLearningStep(item: QueueFields, now: Date): boolean {
  if (item.fsrs_state !== "learning" && item.fsrs_state !== "relearning") return false;
  const due = new Date(item.next_review_at).getTime();
  return Number.isFinite(due) && due - now.getTime() <= LEARNING_STEP_WINDOW_MS;
}

/** New words today's queue still takes. */
export function newWordsAvailable(newWaiting: number, newToday: number, limit = NEW_WORDS_PER_DAY): number {
  return Math.max(0, Math.min(newWaiting, limit - newToday));
}

/** How many of `reviewedAt` (instants of first reviews) fall on today in `timeZone`. */
export function countOnLocalDay(reviewedAt: Iterable<string>, now: Date, timeZone: string): number {
  const today = localDayKey(now, timeZone);
  let n = 0;
  for (const at of reviewedAt) if (localDayKey(new Date(at), timeZone) === today) n++;
  return n;
}

// ---- Grade button labels ----

const MINUTE = 60;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** Short label for the time until a review, as on the grade buttons: "1m", "10m", "3h", "2d", "3mo", "1y". */
export function formatReviewGap(seconds: number): string {
  if (seconds < HOUR) return `${Math.max(1, Math.round(seconds / MINUTE))}m`;
  if (seconds < DAY) return `${Math.round(seconds / HOUR)}h`;
  const days = seconds / DAY;
  if (days < 30) return `${Math.round(days)}d`;
  if (days < 365) return `${Math.round(days / 30)}mo`;
  return `${Math.round(days / 365)}y`;
}

/** The same gap in words, for screen readers: "1 minute", "10 minutes", "2 days", "3 months". */
export function describeReviewGap(seconds: number): string {
  const unit = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;
  if (seconds < HOUR) return unit(Math.max(1, Math.round(seconds / MINUTE)), "minute");
  if (seconds < DAY) return unit(Math.round(seconds / HOUR), "hour");
  const days = seconds / DAY;
  if (days < 30) return unit(Math.round(days), "day");
  if (days < 365) return unit(Math.round(days / 30), "month");
  return unit(Math.round(days / 365), "year");
}

// ---- A review session in the browser ----
//
// The batch arrives in the server's order (learning steps, then due words most likely forgotten first, then new
// words). A word graded into a learning step goes back into the session with the time it comes due. The next card
// is: a returning word whose step has passed; else the next word in the batch; else, when only returning words are
// left, the one due soonest, shown early rather than leaving the learner waiting.

export interface SessionCard {
  item: VocabularyItem;
  /** When the card may be shown (ms); 0 for the batch's own cards. */
  dueAt: number;
  /** The client_review_id this showing of the card sends: the same on a retry after a failed save, a new one when
   *  the card comes back for its next step. */
  attemptId: string;
}

export function newAttemptId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") return crypto.randomUUID();
  // Old browsers: a v4-shaped id from Math.random (only used to recognise a resend).
  return "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (c) =>
    (Number(c) ^ (Math.floor(Math.random() * 16) >> (Number(c) / 4))).toString(16)
  );
}

export function startSession(items: VocabularyItem[]): SessionCard[] {
  return items.map((item) => ({ item, dueAt: 0, attemptId: newAttemptId() }));
}

/** The id of the card to show next, or null when the session is done. */
export function pickNextCard(cards: SessionCard[], now: number): string | null {
  if (cards.length === 0) return null;
  const returning = cards.filter((c) => c.dueAt > 0);
  const ready = returning.filter((c) => c.dueAt <= now).sort((a, b) => a.dueAt - b.dueAt)[0];
  if (ready) return ready.item.id;
  const batch = cards.find((c) => c.dueAt === 0);
  if (batch) return batch.item.id;
  return returning.sort((a, b) => a.dueAt - b.dueAt)[0].item.id;
}

/** The session after a saved grade: the card leaves, and comes back if the word is now in a learning step. */
export function afterGrade(cards: SessionCard[], itemId: string, updated: VocabularyItem, now: number): SessionCard[] {
  const rest = cards.filter((c) => c.item.id !== itemId);
  if (!isLearningStep(updated, new Date(now))) return rest;
  return [...rest, { item: updated, dueAt: Math.max(now + 1, new Date(updated.next_review_at).getTime()), attemptId: newAttemptId() }];
}
