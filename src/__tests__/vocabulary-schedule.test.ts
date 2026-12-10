/**
 * The FSRS wrapper (src/lib/vocabulary/schedule.ts, plan §4.2): each grade, learning steps in minutes, the fuzz
 * staying in bounds, credit for remembering an overdue word, and a word with no FSRS state starting as new.
 */
import { fsrs, generatorParameters, get_fuzz_range, Rating } from "ts-fsrs";
import {
  cardFromRow,
  isScheduleEligible,
  MAX_INTERVAL_DAYS,
  orderReviewQueue,
  retrievability,
  reviewPreview,
  scheduleReview,
  type ScheduleRow,
} from "@/lib/vocabulary/schedule";

const NOW = new Date("2026-12-10T08:00:00.000Z");
const MIN = 60_000;
const DAY = 86_400_000;

const minutesAfter = (iso: string, from: Date) => (new Date(iso).getTime() - from.getTime()) / MIN;
const at = (ms: number) => new Date(NOW.getTime() + ms);

/** A row as the database stores it: never reviewed. */
const newRow = (over: Partial<ScheduleRow> = {}): ScheduleRow => ({
  next_review_at: NOW.toISOString(),
  last_reviewed_at: null,
  interval_days: 0,
  repetitions: 0,
  ...over,
});

/** The row after storing a NextSchedule at `when` (what fn_record_vocabulary_review_v2 writes). */
function stored(row: ScheduleRow, grade: Parameters<typeof scheduleReview>[1], when: Date): ScheduleRow {
  const next = scheduleReview(row, grade, when);
  return {
    next_review_at: next.next_review_at,
    last_reviewed_at: when.toISOString(),
    interval_days: next.interval_days,
    repetitions: grade === "again" ? 0 : row.repetitions + 1,
    fsrs_stability: next.stability,
    fsrs_difficulty: next.difficulty,
    fsrs_state: next.state,
    fsrs_lapses: next.lapses,
    fsrs_step: next.step,
  };
}

/** A word in review that has been remembered a few times. */
function reviewRow(): ScheduleRow {
  let row = stored(newRow(), "good", NOW);
  row = stored(row, "good", new Date(row.next_review_at));
  row = stored(row, "good", new Date(row.next_review_at));
  expect(row.fsrs_state).toBe("review");
  return row;
}

describe("scheduleReview: a new word", () => {
  it("Again comes back after 1 minute, Hard after 6, Good after 10 (learning steps)", () => {
    for (const [grade, minutes] of [
      ["again", 1],
      ["hard", 6],
      ["good", 10],
    ] as const) {
      const next = scheduleReview(newRow(), grade, NOW);
      expect(next.state).toBe("learning");
      expect(minutesAfter(next.next_review_at, NOW)).toBeCloseTo(minutes, 5);
      expect(next.interval_days).toBe(0);
    }
  });

  it("Easy skips the steps and goes straight to review, days away", () => {
    const next = scheduleReview(newRow(), "easy", NOW);
    expect(next.state).toBe("review");
    expect(next.interval_days).toBeGreaterThanOrEqual(1);
    expect(minutesAfter(next.next_review_at, NOW)).toBeGreaterThanOrEqual(24 * 60);
  });

  it("Good on the 10-minute step graduates the word to days", () => {
    const step1 = stored(newRow(), "good", NOW);
    const when = new Date(step1.next_review_at);
    const next = scheduleReview(step1, "good", when);
    expect(next.state).toBe("review");
    expect(next.interval_days).toBeGreaterThanOrEqual(1);
  });

  it("Again on a step goes back to 1 minute", () => {
    const step1 = stored(newRow(), "good", NOW);
    const when = new Date(step1.next_review_at);
    const next = scheduleReview(step1, "again", when);
    expect(next.state).toBe("learning");
    expect(minutesAfter(next.next_review_at, when)).toBeCloseTo(1, 5);
  });

  it("difficulty stays within 1–10 and stability is positive, for every grade", () => {
    for (const grade of ["again", "hard", "good", "easy"] as const) {
      const next = scheduleReview(newRow(), grade, NOW);
      expect(next.stability).toBeGreaterThan(0);
      expect(next.difficulty).toBeGreaterThanOrEqual(1);
      expect(next.difficulty).toBeLessThanOrEqual(10);
    }
  });
});

describe("scheduleReview: a word in review", () => {
  it("a lapse goes to relearning, back after 10 minutes, and counts a lapse", () => {
    const row = reviewRow();
    const when = new Date(row.next_review_at);
    const next = scheduleReview(row, "again", when);
    expect(next.state).toBe("relearning");
    expect(minutesAfter(next.next_review_at, when)).toBeCloseTo(10, 5);
    expect(next.lapses).toBe(1);
  });

  it("orders the gaps Hard ≤ Good ≤ Easy", () => {
    const row = reviewRow();
    const when = new Date(row.next_review_at);
    const preview = reviewPreview(row, when);
    expect(preview.again).toBeLessThan(preview.hard);
    expect(preview.hard).toBeLessThanOrEqual(preview.good);
    expect(preview.good).toBeLessThanOrEqual(preview.easy);
  });

  it("remembering an overdue word earns a longer gap than remembering it on time (P4)", () => {
    const row = reviewRow();
    const onTime = new Date(row.next_review_at);
    const late = new Date(onTime.getTime() + 30 * DAY);
    expect(scheduleReview(row, "good", late).interval_days).toBeGreaterThan(scheduleReview(row, "good", onTime).interval_days);
  });

  it("keeps the fuzz within FSRS's range around the unfuzzed gap", () => {
    // The same settings with the fuzz off: the gap FSRS would give before randomising it.
    const plain = fsrs(
      generatorParameters({ request_retention: 0.9, maximum_interval: MAX_INTERVAL_DAYS, enable_fuzz: false, learning_steps: ["1m", "10m"], relearning_steps: ["10m"] })
    );
    const row = reviewRow();
    const onTime = new Date(row.next_review_at);
    const seen = new Set<number>();
    for (let i = 0; i < 40; i++) {
      // Different review moments seed the fuzz differently.
      const when = new Date(onTime.getTime() + i * 1000);
      const next = scheduleReview(row, "good", when);
      seen.add(next.interval_days);
      const unfuzzed = plain.next(cardFromRow(row, when), when, Rating.Good).card.scheduled_days;
      const elapsed = Math.floor((when.getTime() - new Date(row.last_reviewed_at!).getTime()) / DAY);
      const { min_ivl, max_ivl } = get_fuzz_range(unfuzzed, elapsed, MAX_INTERVAL_DAYS);
      expect(next.interval_days).toBeGreaterThanOrEqual(min_ivl);
      expect(next.interval_days).toBeLessThanOrEqual(max_ivl);
    }
    // Words reviewed together don't all come back on the same day (P3).
    expect(seen.size).toBeGreaterThan(1);
  });

  it("never schedules past the 1-year maximum", () => {
    let row = reviewRow();
    for (let i = 0; i < 12; i++) row = stored(row, "easy", new Date(row.next_review_at));
    expect(row.interval_days).toBeLessThanOrEqual(MAX_INTERVAL_DAYS);
    expect(new Date(row.next_review_at).getTime() - new Date(row.last_reviewed_at!).getTime()).toBeLessThanOrEqual(
      (MAX_INTERVAL_DAYS + 1) * DAY
    );
  });
});

describe("a word with no FSRS state starts as a new FSRS card (§3)", () => {
  it("a word reviewed only under SM-2 schedules exactly like a new word", () => {
    const sm2 = newRow({ last_reviewed_at: "2026-08-01T00:00:00.000Z", interval_days: 1, repetitions: 3, next_review_at: "2026-08-02T00:00:00.000Z" });
    for (const grade of ["again", "hard", "good", "easy"] as const) {
      const a = scheduleReview(sm2, grade, NOW);
      const b = scheduleReview(newRow(), grade, NOW);
      expect(a.state).toBe(b.state);
      expect(a.stability).toBeCloseTo(b.stability, 10);
      expect(a.next_review_at).toBe(b.next_review_at);
    }
  });

  it("a broken FSRS state (no stability) is treated as new, not thrown on", () => {
    const broken = newRow({ last_reviewed_at: NOW.toISOString(), fsrs_state: "review", fsrs_stability: null, fsrs_difficulty: 5 });
    expect(cardFromRow(broken, NOW).state).toBe(0);
    expect(() => scheduleReview(broken, "good", NOW)).not.toThrow();
  });
});

describe("reviewPreview", () => {
  it("gives the grade buttons' gaps in seconds: 1m, 6m, 10m and days for a new word", () => {
    const p = reviewPreview(newRow(), NOW);
    expect(p.again).toBe(60);
    expect(p.hard).toBe(360);
    expect(p.good).toBe(600);
    expect(p.easy).toBeGreaterThanOrEqual(86_400);
  });
});

describe("retrievability and the queue order", () => {
  it("is 0 for a word with no FSRS review, and falls as a reviewed word gets more overdue", () => {
    expect(retrievability(newRow({ last_reviewed_at: "2026-08-01T00:00:00.000Z" }), NOW)).toBe(0);
    const row = reviewRow();
    const due = new Date(row.next_review_at);
    const r1 = retrievability(row, due);
    const r2 = retrievability(row, new Date(due.getTime() + 20 * DAY));
    expect(r1).toBeGreaterThan(0.85);
    expect(r2).toBeLessThan(r1);
  });

  it("orders learning steps first, then due words most likely forgotten first, then new words", () => {
    const fresh = reviewRow();
    const overdue = { ...reviewRow(), id: "overdue" };
    const step = { ...stored(newRow(), "again", at(-5 * MIN)), id: "step" };
    const sm2 = { ...newRow({ last_reviewed_at: "2026-08-01T00:00:00.000Z", next_review_at: "2026-08-02T00:00:00.000Z" }), id: "sm2" };
    const onTime = { ...fresh, next_review_at: NOW.toISOString(), last_reviewed_at: new Date(NOW.getTime() - fresh.interval_days * DAY).toISOString(), id: "ontime" };
    const lateDue = { ...overdue, next_review_at: new Date(NOW.getTime() - 20 * DAY).toISOString(), last_reviewed_at: new Date(NOW.getTime() - (20 + overdue.interval_days) * DAY).toISOString() };
    const newWord = { ...newRow(), id: "new" };
    const order = orderReviewQueue([onTime, lateDue, sm2, step], [newWord], NOW).map((r) => (r as { id: string }).id);
    expect(order).toEqual(["step", "sm2", "overdue", "ontime", "new"]);
  });
});

describe("isScheduleEligible (G2)", () => {
  it("new, due and learning-step words move the schedule; a learned word not yet due is practice", () => {
    expect(isScheduleEligible(newRow(), NOW)).toBe(true);
    const row = reviewRow();
    expect(isScheduleEligible(row, new Date(row.next_review_at))).toBe(true);
    expect(isScheduleEligible(row, new Date(new Date(row.next_review_at).getTime() - DAY))).toBe(false);
    const step = stored(newRow(), "again", NOW);
    expect(isScheduleEligible(step, NOW)).toBe(true); // 1 minute early: still the learning step
  });
});
