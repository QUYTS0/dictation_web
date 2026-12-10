/**
 * /api/vocabulary/review (plan §4.2, step V1): the queue's order and its daily cap on new words, extra practice,
 * and the FSRS write through fn_record_vocabulary_review_v2 (migration 052) — practice vs scheduled (G2), a resend
 * (G5), and a review that landed in between (stale state).
 */
import { NextRequest } from "next/server";

const mockUser = { id: "user-1" };
let getUserResult: { data: { user: typeof mockUser | null } } = { data: { user: mockUser } };

type Row = Record<string, unknown>;
const NOW = Date.now();
const iso = (ms: number) => new Date(NOW + ms).toISOString();
const DAY = 86_400_000;

// ---- A fake PostgREST: rows per table, filtered by the calls the route makes ----

let items: Row[] = [];
let reviews: Row[] = [];
let readOverride: Array<Row | null> = [];
const queries: Array<{ table: string; filters: string[] }> = [];

function makeQueryBuilder(table: string) {
  const filters: string[] = [];
  const preds: Array<(r: Row) => boolean> = [];
  let order: { col: string; asc: boolean } | null = null;
  let limit = Infinity;
  let head = false;
  const b: Record<string, unknown> = {};
  const chain = () => b;
  const cmp = (v: unknown) => (typeof v === "string" && /^\d{4}-\d\d-\d\dT/.test(v) ? Date.parse(v) : v) as number;
  b.select = jest.fn((_cols: string, opts?: { head?: boolean }) => {
    head = !!opts?.head;
    return b;
  });
  b.eq = jest.fn((col: string, v: unknown) => (filters.push(`eq ${col}`), preds.push((r) => r[col] === v), chain()));
  b.is = jest.fn((col: string, v: unknown) => (filters.push(`is ${col}`), preds.push((r) => (r[col] ?? null) === v), chain()));
  b.not = jest.fn((col: string) => (filters.push(`not ${col}`), preds.push((r) => (r[col] ?? null) !== null), chain()));
  b.lte = jest.fn((col: string, v: unknown) => (filters.push(`lte ${col}`), preds.push((r) => cmp(r[col]) <= cmp(v)), chain()));
  b.gt = jest.fn((col: string, v: unknown) => (filters.push(`gt ${col}`), preds.push((r) => cmp(r[col]) > cmp(v)), chain()));
  b.gte = jest.fn((col: string, v: unknown) => (filters.push(`gte ${col}`), preds.push((r) => cmp(r[col]) >= cmp(v)), chain()));
  b.order = jest.fn((col: string, o: { ascending: boolean }) => ((order = { col, asc: o.ascending }), chain()));
  b.limit = jest.fn((n: number) => ((limit = n), chain()));
  const run = () => {
    queries.push({ table, filters });
    let rows = (table === "vocabulary_items" ? items : reviews).filter((r) => preds.every((p) => p(r)));
    if (order) {
      const { col, asc } = order;
      rows = [...rows].sort((x, y) => (cmp(x[col]) < cmp(y[col]) ? -1 : cmp(x[col]) > cmp(y[col]) ? 1 : 0) * (asc ? 1 : -1));
    }
    rows = rows.slice(0, limit);
    return head ? { count: rows.length, error: null } : { data: rows, error: null };
  };
  b.then = (resolve: (v: unknown) => unknown) => Promise.resolve(run()).then(resolve);
  b.maybeSingle = jest.fn(() => {
    queries.push({ table, filters });
    if (readOverride.length) return Promise.resolve({ data: readOverride.shift(), error: null });
    const row = (table === "vocabulary_items" ? items : reviews).find((r) => preds.every((p) => p(r))) ?? null;
    return Promise.resolve({ data: row, error: null });
  });
  b.update = jest.fn(() => {
    throw new Error("the review must be written through fn_record_vocabulary_review_v2, never a direct update");
  });
  return b;
}

let rpcResults: Array<{ data: unknown; error: { message?: string; code?: string } | null }> = [];
const rpc = jest.fn(async (_fn: string, args: Record<string, unknown>) => {
  if (rpcResults.length) return rpcResults.shift()!;
  const row = items.find((r) => r.id === args.p_item_id)!;
  const state = args.p_state as Record<string, unknown> | null;
  const updated = state
    ? { ...row, fsrs_state: state.state, fsrs_stability: state.stability, fsrs_difficulty: state.difficulty, next_review_at: state.next_review_at, interval_days: state.interval_days, last_reviewed_at: new Date().toISOString() }
    : row;
  return { data: { item: updated, scheduled: !!state, replayed: false }, error: null };
});

jest.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: { getUser: async () => getUserResult },
    from: (table: string) => makeQueryBuilder(table),
    rpc,
  }),
}));

import { GET, POST } from "@/app/api/vocabulary/review/route";

const word = (id: string, over: Row = {}): Row => ({
  id,
  user_id: mockUser.id,
  term: id,
  created_at: iso(-30 * DAY),
  next_review_at: iso(-DAY),
  last_reviewed_at: null,
  interval_days: 0,
  repetitions: 0,
  ...over,
});
/** A word reviewed under SM-2 before V1: no FSRS state, long overdue. */
const oldWord = (id: string, daysOverdue: number) => word(id, { last_reviewed_at: iso(-(daysOverdue + 1) * DAY), next_review_at: iso(-daysOverdue * DAY), interval_days: 1 });

function get(query = ""): NextRequest {
  return new NextRequest(`http://localhost/api/vocabulary/review${query}`);
}
function post(body: unknown): NextRequest {
  return new NextRequest("http://localhost/api/vocabulary/review", {
    method: "POST",
    body: JSON.stringify(body),
    headers: { "content-type": "application/json" },
  });
}

beforeEach(() => {
  getUserResult = { data: { user: mockUser } };
  items = [];
  reviews = [];
  readOverride = [];
  rpcResults = [];
  queries.length = 0;
  rpc.mockClear();
});

describe("GET /api/vocabulary/review: today's queue", () => {
  it("returns 401 when not authenticated", async () => {
    getUserResult = { data: { user: null } };
    expect((await GET(get())).status).toBe(401);
  });

  it("puts due words first (most overdue first, for words with no FSRS state), then at most 10 new words, newest saved first", async () => {
    items = [
      oldWord("old-5", 5),
      oldWord("old-40", 40),
      ...Array.from({ length: 14 }, (_, i) => word(`new-${i}`, { created_at: iso(-(30 - i) * DAY) })),
    ];
    const res = await GET(get());
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(body.mode).toBe("review");
    const ids = body.items.map((r: Row) => r.id);
    expect(ids.slice(0, 2)).toEqual(["old-40", "old-5"]);
    expect(ids.slice(2)).toEqual(["new-13", "new-12", "new-11", "new-10", "new-9", "new-8", "new-7", "new-6", "new-5", "new-4"]);
    expect(body).toMatchObject({ total: 12, newToday: 0, newLimit: 10, newWaiting: 14 });
  });

  it("sends the first 20 of the queue, with the total", async () => {
    items = Array.from({ length: 30 }, (_, i) => oldWord(`w${i}`, i + 1));
    const body = await (await GET(get())).json();
    expect(body.items).toHaveLength(20);
    expect(body.total).toBe(30);
  });

  it("gives every card its grade buttons' gaps (seconds), from FSRS on the server", async () => {
    items = [word("n")];
    const body = await (await GET(get())).json();
    expect(body.items[0].review_preview).toEqual({ again: 60, hard: 360, good: 600, easy: expect.any(Number) });
  });

  it("new words already started today count against the 10, by the learner's local day (?tz=)", async () => {
    items = Array.from({ length: 12 }, (_, i) => word(`n${i}`));
    // 7 first reviews: 4 in the last few minutes, 3 at 23:00 UTC the day before (not today in UTC).
    const lateUtc = new Date(NOW);
    lateUtc.setUTCHours(-1, 0, 0, 0); // 23:00 UTC the day before "now" (UTC)
    reviews = [
      ...Array.from({ length: 4 }, (_, i) => ({ user_id: mockUser.id, was_new: true, scheduled: true, reviewed_at: iso(-(i + 1) * 60_000) })),
      ...Array.from({ length: 3 }, () => ({ user_id: mockUser.id, was_new: true, scheduled: true, reviewed_at: lateUtc.toISOString() })),
      // Practice rows and old reviews never count.
      { user_id: mockUser.id, was_new: false, scheduled: true, reviewed_at: iso(-60_000) },
      { user_id: mockUser.id, was_new: true, scheduled: false, reviewed_at: iso(-60_000) },
    ];
    const utc = await (await GET(get("?tz=UTC"))).json();
    expect(utc.newToday).toBe(4);
    expect(utc.items).toHaveLength(6);
    const bad = await (await GET(get("?tz=Mars/Olympus"))).json();
    expect(bad.newToday).toBe(4); // an invalid zone falls back to UTC
  });

  it("with today's 10 new words started, no new word is sent", async () => {
    items = [word("n1"), oldWord("d1", 2)];
    reviews = Array.from({ length: 10 }, () => ({ user_id: mockUser.id, was_new: true, scheduled: true, reviewed_at: iso(-60_000) }));
    const body = await (await GET(get())).json();
    expect(body.items.map((r: Row) => r.id)).toEqual(["d1"]);
    expect(body).toMatchObject({ newToday: 10, newWaiting: 1, total: 1 });
  });

  it("a word in a learning step comes before the due reviews", async () => {
    items = [oldWord("old", 3), word("step", { last_reviewed_at: iso(-2 * 60_000), next_review_at: iso(-60_000), fsrs_state: "learning", fsrs_stability: 0.2, fsrs_difficulty: 6, fsrs_step: 0, fsrs_lapses: 0 })];
    const body = await (await GET(get())).json();
    expect(body.items.map((r: Row) => r.id)).toEqual(["step", "old"]);
  });
});

describe("GET /api/vocabulary/review?mode=practice: extra practice", () => {
  it("only learned words that aren't due, never new or learning-step words, and with no gaps", async () => {
    items = [
      word("new"),
      oldWord("due", 2),
      word("later", { last_reviewed_at: iso(-DAY), next_review_at: iso(3 * DAY), fsrs_state: "review", fsrs_stability: 4, fsrs_difficulty: 5, interval_days: 4 }),
      word("step", { last_reviewed_at: iso(-60_000), next_review_at: iso(9 * 60_000), fsrs_state: "learning", fsrs_stability: 1, fsrs_difficulty: 5 }),
    ];
    const body = await (await GET(get("?mode=practice"))).json();
    expect(body.mode).toBe("practice");
    expect(body.items.map((r: Row) => r.id)).toEqual(["later"]);
    expect(body.items[0].review_preview).toBeNull();
    expect(body.total).toBe(0);
  });
});

describe("POST /api/vocabulary/review", () => {
  it("returns 401 when not authenticated", async () => {
    getUserResult = { data: { user: null } };
    expect((await POST(post({ itemId: "a", grade: "good" }))).status).toBe(401);
  });

  it("returns 400 for an invalid grade, a missing itemId, an unknown source or a malformed clientReviewId", async () => {
    for (const body of [
      { itemId: "a", grade: "bogus" },
      { grade: "good" },
      { itemId: "a", grade: "good", source: "quiz" },
      { itemId: "a", grade: "good", clientReviewId: "not-a-uuid" },
    ]) {
      expect((await POST(post(body))).status).toBe(400);
    }
    expect(rpc).not.toHaveBeenCalled();
  });

  it("schedules a new word with FSRS and writes through the v2 function: Again comes back in 1 minute", async () => {
    items = [word("a")];
    const id = "6f1c9a52-3d4e-4b7a-9c1d-2e3f4a5b6c7d";
    const res = await POST(post({ itemId: "a", grade: "again", timeZone: "Asia/Ho_Chi_Minh", clientReviewId: id, responseMs: 4321.4, source: "card" }));
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(body.scheduled).toBe(true);
    const [fn, args] = rpc.mock.calls[0];
    expect(fn).toBe("fn_record_vocabulary_review_v2");
    expect(args).toMatchObject({
      p_item_id: "a",
      p_grade: "again",
      p_source: "card",
      p_response_ms: 4321,
      p_client_review_id: id,
      p_time_zone: "Asia/Ho_Chi_Minh",
      p_expected_last_reviewed_at: null,
    });
    const state = args.p_state as Record<string, unknown>;
    expect(state).toMatchObject({ state: "learning", step: 0, lapses: 0, interval_days: 0 });
    expect(Date.parse(state.next_review_at as string) - Date.now()).toBeGreaterThan(50_000);
    expect(Date.parse(state.next_review_at as string) - Date.now()).toBeLessThan(70_000);
    // The labels for its next showing, a minute from now.
    expect(body.item.review_preview).toEqual(expect.objectContaining({ again: 60 }));
  });

  it("defaults: source card, no id, and an invalid responseMs or timezone is dropped rather than rejected", async () => {
    items = [word("a")];
    for (const extra of [{}, { responseMs: -5 }, { responseMs: "fast" }, { timeZone: "+07:00" }]) {
      rpc.mockClear();
      expect((await POST(post({ itemId: "a", grade: "good", ...extra }))).status).toBe(200);
      expect(rpc.mock.calls[0][1]).toMatchObject({ p_source: "card", p_client_review_id: null, p_response_ms: null, p_time_zone: null });
    }
  });

  it("a learned word that isn't due is practice: no state is sent, nothing moves (G2)", async () => {
    items = [word("a", { last_reviewed_at: iso(-DAY), next_review_at: iso(3 * DAY), fsrs_state: "review", fsrs_stability: 4, fsrs_difficulty: 5, interval_days: 4 })];
    const res = await POST(post({ itemId: "a", grade: "good" }));
    const body = await res.json();
    expect(rpc.mock.calls[0][1].p_state).toBeNull();
    expect(body.scheduled).toBe(false);
    expect(body.item.review_preview).toBeNull();
  });

  it("the function has the last word: a state sent but refused is still reported as practice", async () => {
    items = [word("a")];
    rpcResults = [{ data: { item: items[0], scheduled: false, replayed: false }, error: null }];
    const body = await (await POST(post({ itemId: "a", grade: "good" }))).json();
    expect(body.scheduled).toBe(false);
  });

  it("a review that landed in between: reads again once and recomputes from the new state", async () => {
    items = [word("a")];
    const newer = { ...word("a"), last_reviewed_at: iso(-1000), next_review_at: iso(59_000), fsrs_state: "learning", fsrs_stability: 0.2, fsrs_difficulty: 6, fsrs_step: 0, fsrs_lapses: 0 };
    readOverride = [items[0], newer];
    rpcResults = [{ data: null, error: { message: "stale_review_state" } }];
    const res = await POST(post({ itemId: "a", grade: "good" }));
    expect(res.status).toBe(200);
    expect(rpc).toHaveBeenCalledTimes(2);
    expect(rpc.mock.calls[1][1].p_expected_last_reviewed_at).toBe(newer.last_reviewed_at);
  });

  it("stale twice in a row → 409, try again", async () => {
    items = [word("a")];
    rpcResults = [
      { data: null, error: { message: "stale_review_state" } },
      { data: null, error: { message: "stale_review_state" } },
    ];
    const res = await POST(post({ itemId: "a", grade: "good" }));
    expect(res.status).toBe(409);
    expect((await res.json()).code).toBe("stale_review_state");
  });

  it("a resend returns the first result as it is (G5)", async () => {
    items = [word("a")];
    const first = { ...items[0], fsrs_state: "learning", next_review_at: iso(600_000), last_reviewed_at: iso(-1000) };
    rpcResults = [{ data: { item: first, scheduled: true, replayed: true }, error: null }];
    const body = await (await POST(post({ itemId: "a", grade: "good", clientReviewId: "6f1c9a52-3d4e-4b7a-9c1d-2e3f4a5b6c7d" }))).json();
    expect(body.scheduled).toBe(true);
    expect(body.item.next_review_at).toBe(first.next_review_at);
  });

  it("returns 404 when the item isn't the user's (no write) or vanishes before the write", async () => {
    expect((await POST(post({ itemId: "missing", grade: "good" }))).status).toBe(404);
    expect(rpc).not.toHaveBeenCalled();
    items = [word("a")];
    rpcResults = [{ data: null, error: null }];
    expect((await POST(post({ itemId: "a", grade: "good" }))).status).toBe(404);
  });

  it("migration 052 not applied yet → a retryable 503, not a crash", async () => {
    items = [word("a")];
    rpcResults = [{ data: null, error: { code: "PGRST202", message: "Could not find the function" } }];
    const res = await POST(post({ itemId: "a", grade: "good" }));
    expect(res.status).toBe(503);
    expect((await res.json()).code).toBe("learning_data_unavailable");
  });
});
