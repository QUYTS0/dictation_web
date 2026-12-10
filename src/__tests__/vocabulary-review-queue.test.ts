/**
 * The review queue's shared rules (src/lib/vocabulary/reviewQueue.ts, plan §4.2): the daily cap on new words by
 * the learner's local day, learning steps, the grade buttons' labels, and the order a session shows its cards in —
 * a missed word comes back after its step.
 */
import {
  afterGrade,
  countOnLocalDay,
  describeReviewGap,
  formatReviewGap,
  isDueWord,
  isLearningStep,
  isNewWord,
  NEW_WORDS_PER_DAY,
  newWordsAvailable,
  pickNextCard,
  startSession,
} from "@/lib/vocabulary/reviewQueue";
import type { VocabularyItem } from "@/lib/types";

const NOW = new Date("2026-12-10T08:00:00.000Z");
const MIN = 60_000;

function item(id: string, over: Partial<VocabularyItem> = {}): VocabularyItem {
  return {
    id,
    user_id: "u",
    video_id: "v",
    segment_index: 0,
    term: id,
    normalized_term: id,
    canonical_form: null,
    learning_pattern: null,
    sentence_context: `A sentence with ${id}.`,
    note: null,
    translation: null,
    translation_language: "vi",
    translation_source: null,
    phonetic: null,
    part_of_speech: null,
    definition: null,
    definition_source: null,
    audio_url: null,
    pronunciation_audio_asset_id: null,
    image_url: null,
    image_thumbnail_url: null,
    image_attribution: null,
    image_source_url: null,
    created_at: "2026-08-01T00:00:00.000Z",
    next_review_at: NOW.toISOString(),
    interval_days: 0,
    ease_factor: 2.5,
    repetitions: 0,
    last_reviewed_at: null,
    ...over,
  };
}

describe("the daily cap on new words", () => {
  it("is 10 a day", () => {
    expect(NEW_WORDS_PER_DAY).toBe(10);
  });

  it("takes what's left of today's 10, never more than are waiting", () => {
    expect(newWordsAvailable(333, 0)).toBe(10);
    expect(newWordsAvailable(333, 7)).toBe(3);
    expect(newWordsAvailable(333, 10)).toBe(0);
    expect(newWordsAvailable(333, 12)).toBe(0);
    expect(newWordsAvailable(4, 0)).toBe(4);
    expect(newWordsAvailable(0, 0)).toBe(0);
  });

  it("counts first reviews on the learner's local day, not the UTC day", () => {
    // 23:30 UTC on the 9th is 06:30 on the 10th in Ho Chi Minh City (UTC+7).
    const firsts = ["2026-12-09T23:30:00.000Z", "2026-12-10T07:00:00.000Z", "2026-12-09T16:00:00.000Z"];
    expect(countOnLocalDay(firsts, NOW, "Asia/Ho_Chi_Minh")).toBe(2);
    expect(countOnLocalDay(firsts, NOW, "UTC")).toBe(1);
    // In New York (UTC−5) "now" is 03:00 on the 10th: only 07:00 UTC (02:00 there) is today.
    expect(countOnLocalDay(firsts, NOW, "America/New_York")).toBe(1);
  });
});

describe("new, due and learning steps", () => {
  it("a never-reviewed word is new, not due, whatever its next_review_at", () => {
    const w = item("a", { next_review_at: "2026-01-01T00:00:00.000Z" });
    expect(isNewWord(w)).toBe(true);
    expect(isDueWord(w, NOW)).toBe(false);
  });

  it("a reviewed word is due once next_review_at has passed (inclusive)", () => {
    expect(isDueWord(item("a", { last_reviewed_at: "2026-12-01T00:00:00.000Z", next_review_at: NOW.toISOString() }), NOW)).toBe(true);
    expect(isDueWord(item("a", { last_reviewed_at: "2026-12-01T00:00:00.000Z", next_review_at: "2026-12-11T00:00:00.000Z" }), NOW)).toBe(false);
  });

  it("a learning or relearning word due within the hour is a learning step; a review word isn't", () => {
    const soon = new Date(NOW.getTime() + 10 * MIN).toISOString();
    expect(isLearningStep(item("a", { fsrs_state: "learning", next_review_at: soon }), NOW)).toBe(true);
    expect(isLearningStep(item("a", { fsrs_state: "relearning", next_review_at: soon }), NOW)).toBe(true);
    expect(isLearningStep(item("a", { fsrs_state: "review", next_review_at: soon }), NOW)).toBe(false);
    expect(isLearningStep(item("a", { fsrs_state: null, next_review_at: soon }), NOW)).toBe(false);
    const later = new Date(NOW.getTime() + 2 * 60 * MIN).toISOString();
    expect(isLearningStep(item("a", { fsrs_state: "learning", next_review_at: later }), NOW)).toBe(false);
  });
});

describe("grade button labels", () => {
  it("formats minutes, hours, days, months and years", () => {
    expect(formatReviewGap(20)).toBe("1m");
    expect(formatReviewGap(60)).toBe("1m");
    expect(formatReviewGap(600)).toBe("10m");
    expect(formatReviewGap(3 * 3600)).toBe("3h");
    expect(formatReviewGap(2 * 86400)).toBe("2d");
    expect(formatReviewGap(90 * 86400)).toBe("3mo");
    expect(formatReviewGap(365 * 86400)).toBe("1y");
  });

  it("says the gap in words for screen readers", () => {
    expect(describeReviewGap(60)).toBe("1 minute");
    expect(describeReviewGap(600)).toBe("10 minutes");
    expect(describeReviewGap(86400)).toBe("1 day");
    expect(describeReviewGap(60 * 86400)).toBe("2 months");
  });
});

describe("a review session", () => {
  const t0 = NOW.getTime();

  it("shows the batch in the server's order, each card with its own attempt id", () => {
    const cards = startSession([item("a"), item("b")]);
    expect(pickNextCard(cards, t0)).toBe("a");
    expect(new Set(cards.map((c) => c.attemptId)).size).toBe(2);
    expect(cards[0].attemptId).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  });

  it("Again: the word leaves, comes back after its 1-minute step, ahead of the rest of the batch", () => {
    let cards = startSession([item("a"), item("b"), item("c")]);
    const missed = item("a", { fsrs_state: "learning", last_reviewed_at: NOW.toISOString(), next_review_at: new Date(t0 + MIN).toISOString() });
    cards = afterGrade(cards, "a", missed, t0);
    expect(cards.map((c) => c.item.id)).toEqual(["b", "c", "a"]);
    // Before its step has passed: the batch goes on.
    expect(pickNextCard(cards, t0 + 30_000)).toBe("b");
    // After: it comes back first.
    expect(pickNextCard(cards, t0 + MIN + 1)).toBe("a");
  });

  it("a returning word gets a new attempt id (it's a new answer), and the graded copy's state", () => {
    const cards = startSession([item("a")]);
    const missed = item("a", { fsrs_state: "learning", next_review_at: new Date(t0 + MIN).toISOString() });
    const after = afterGrade(cards, "a", missed, t0);
    expect(after[0].attemptId).not.toBe(cards[0].attemptId);
    expect(after[0].item.fsrs_state).toBe("learning");
  });

  it("when only returning words are left, the one due soonest is shown at once", () => {
    let cards = startSession([item("a"), item("b")]);
    cards = afterGrade(cards, "a", item("a", { fsrs_state: "learning", next_review_at: new Date(t0 + 10 * MIN).toISOString() }), t0);
    cards = afterGrade(cards, "b", item("b", { fsrs_state: "learning", next_review_at: new Date(t0 + MIN).toISOString() }), t0);
    expect(pickNextCard(cards, t0)).toBe("b");
  });

  it("Good past the steps: the word leaves the session", () => {
    const cards = startSession([item("a"), item("b")]);
    const learned = item("a", { fsrs_state: "review", next_review_at: new Date(t0 + 2 * 86_400_000).toISOString() });
    const after = afterGrade(cards, "a", learned, t0);
    expect(after.map((c) => c.item.id)).toEqual(["b"]);
  });

  it("an empty session has no next card", () => {
    expect(pickNextCard([], t0)).toBeNull();
  });
});
