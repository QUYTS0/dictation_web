import { NextRequest } from "next/server";

const mockUser = { id: "user-1" };
let getUserResult: { data: { user: typeof mockUser | null } } = { data: { user: mockUser } };
// Results consumed in call order. The route issues its queries (total, new,
// due, learning counts, then today's first reviews) inside one
// `Promise.all([...])` array literal, which evaluates left-to-right, so
// `from()` is called in that exact, deterministic order.
type Result = { count?: number | null; data?: unknown; error: unknown };
let resultQueue: Result[] = [];

function makeQueryBuilder(result: Result) {
  const builder: Record<string, unknown> = {};
  const chain = () => builder;
  builder.select = jest.fn(chain);
  builder.eq = jest.fn(chain);
  builder.is = jest.fn(chain);
  builder.not = jest.fn(chain);
  builder.lte = jest.fn(chain);
  builder.gt = jest.fn(chain);
  builder.gte = jest.fn(chain);
  // Mimics supabase-js's PostgrestFilterBuilder: awaitable directly.
  builder.then = (resolve: (value: Result) => unknown) => Promise.resolve(result).then(resolve);
  return builder;
}

jest.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: { getUser: async () => getUserResult },
    from: () => makeQueryBuilder(resultQueue.shift() ?? { count: 0, data: [], error: null }),
  }),
}));

import { GET } from "@/app/api/vocabulary/stats/route";

const get = (query = "") => GET(new NextRequest(`http://localhost/api/vocabulary/stats${query}`));
const counts = (total: number | null, newCount: number | null, due: number | null, learning: number | null): Result[] => [
  { count: total, error: null },
  { count: newCount, error: null },
  { count: due, error: null },
  { count: learning, error: null },
];
const firstReviews = (reviewedAt: string[]): Result => ({ data: reviewedAt.map((reviewed_at) => ({ reviewed_at })), error: null });

describe("GET /api/vocabulary/stats", () => {
  beforeEach(() => {
    getUserResult = { data: { user: mockUser } };
    resultQueue = [];
  });

  it("returns 401 when not authenticated", async () => {
    getUserResult = { data: { user: null } };
    expect((await get()).status).toBe(401);
  });

  it("reviewable is today's queue: every due word plus the new words still allowed today (10 a day)", async () => {
    resultQueue = [...counts(377, 333, 44, 0), firstReviews([])];
    const body = await (await get()).json();
    expect(body).toEqual({ total: 377, new: 333, due: 44, learning: 0, reviewable: 54, newToday: 0, newLimit: 10, newAvailable: 10 });
  });

  it("new words started today use up the allowance; never below 0, never more than are waiting", async () => {
    const recent = new Date(Date.now() - 60_000).toISOString();
    resultQueue = [...counts(377, 330, 5, 42), firstReviews(Array(7).fill(recent))];
    expect(await (await get("?tz=UTC")).json()).toMatchObject({ newToday: 7, newAvailable: 3, reviewable: 8 });

    resultQueue = [...counts(377, 320, 0, 57), firstReviews(Array(12).fill(recent))];
    expect(await (await get()).json()).toMatchObject({ newToday: 12, newAvailable: 0, reviewable: 0 });

    resultQueue = [...counts(4, 4, 0, 0), firstReviews([])];
    expect(await (await get()).json()).toMatchObject({ newAvailable: 4, reviewable: 4 });
  });

  it("counts today in the learner's timezone (?tz=)", async () => {
    // One review a minute ago (today in every zone) and one 30 hours ago (before today in every zone), so the
    // answer doesn't depend on when the test runs. An invalid zone falls back to UTC. The day boundary itself is
    // covered by countOnLocalDay's tests (vocabulary-review-queue.test.ts).
    const reviews = [new Date(Date.now() - 60_000).toISOString(), new Date(Date.now() - 30 * 3_600_000).toISOString()];
    for (const tz of ["Asia/Ho_Chi_Minh", "America/New_York", "UTC", "Mars/Olympus"]) {
      resultQueue = [...counts(20, 20, 0, 0), firstReviews(reviews)];
      expect((await (await get(`?tz=${encodeURIComponent(tz)}`)).json()).newToday).toBe(1);
    }
  });

  it("defaults a null count to 0", async () => {
    resultQueue = [...counts(null, null, null, null), { data: null, error: null }];
    const body = await (await get()).json();
    expect(body).toEqual({ total: 0, new: 0, due: 0, learning: 0, reviewable: 0, newToday: 0, newLimit: 10, newAvailable: 0 });
  });

  it("returns 500 when any count query errors", async () => {
    resultQueue = [{ count: 254, error: null }, { count: 0, error: new Error("boom") }, { count: 0, error: null }, { count: 0, error: null }, firstReviews([])];
    expect((await get()).status).toBe(500);
  });

  it("returns 500 when only the first-reviews query errors (e.g. migration 052 not applied)", async () => {
    resultQueue = [...counts(254, 40, 12, 202), { data: null, error: { code: "42703" } }];
    expect((await get()).status).toBe(500);
  });
});
