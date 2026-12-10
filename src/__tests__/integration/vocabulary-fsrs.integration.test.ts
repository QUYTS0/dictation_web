/**
 * Migration 052 on real PostgreSQL (vocabulary plan V1, §4.2): FSRS columns, the richer review log and
 * fn_record_vocabulary_review_v2 — scheduled vs practice decided by the function (G2), a resend (G5), stale state,
 * refusals and privileges — executed under the real `authenticated` role the way PostgREST runs it.
 *
 * Upgrade path: 001–051, vocabulary seeded BEFORE 052 (one word reviewed under SM-2, with a 046 log row), then 052
 * twice. Skipped unless LOCALDB_ADMIN_URL is set. The same cases ran on PGlite while building V1.
 */
import { randomUUID } from "crypto";
import { HAS_LOCALDB, applyMigration, asRole, createTestDb, createUser, errorOf, rpcAs, type PgClient, type TestDb } from "./localdb/harness";

const d = HAS_LOCALDB ? describe : describe.skip;
if (!HAS_LOCALDB) console.warn("[vocabulary-fsrs] skipped — LOCALDB_ADMIN_URL not set");

type Item = { id: string; fsrs_state: string | null; fsrs_step: number | null; repetitions: number; last_reviewed_at: string | null };
type Result = { item: Item | null; scheduled: boolean; replayed: boolean } | null;

const HCM = "Asia/Ho_Chi_Minh";
const STATE = (over: Record<string, unknown> = {}) => ({
  stability: 2.3,
  difficulty: 2.1,
  state: "learning",
  lapses: 0,
  step: 1,
  next_review_at: new Date(Date.now() + 600_000).toISOString(),
  interval_days: 0,
  ...over,
});

d("052 — FSRS state and the v2 review write (real PostgreSQL)", () => {
  let db: TestDb;
  let c: PgClient;
  let userA: string;
  let userB: string;
  let oldWord: string; // reviewed under SM-2 before 052
  let fresh: string;
  let fresh2: string;
  let itemB: string;

  const insertItem = async (user: string, term: string) =>
    (
      await c.query(
        `insert into vocabulary_items (user_id, video_id, segment_index, term, normalized_term, sentence_context) values ($1, 'vid1', 0, $2, $2, $3) returning id`,
        [user, term, `A sentence with ${term} in it.`]
      )
    ).rows[0].id as string;

  const v2 = (
    user: string,
    item: string,
    grade: string,
    o: { source?: string; ms?: number | null; id?: string | null; expected?: string | null; state?: Record<string, unknown> | null } = {}
  ) =>
    rpcAs<Result>(c, user, "select fn_record_vocabulary_review_v2($1, $2, $3, $4, $5, $6, $7, $8::jsonb)", [
      item,
      grade,
      o.source ?? "card",
      o.ms === undefined ? 1200 : o.ms,
      o.id ?? null,
      HCM,
      o.expected ?? null,
      o.state === undefined || o.state === null ? null : JSON.stringify(o.state),
    ]);
  // As text: a JS Date would drop the microseconds, and the function compares exactly (as the route sends
  // PostgREST's full-precision string back).
  const lastReviewed = async (item: string) =>
    (await c.query("select last_reviewed_at::text as t from vocabulary_items where id = $1", [item])).rows[0].t as string | null;
  const logRows = async (item: string) =>
    (await c.query("select grade, source, response_ms, scheduled, was_new from vocabulary_reviews where item_id = $1 order by reviewed_at, id", [item])).rows;

  beforeAll(async () => {
    db = await createTestDb("vocab052", 51);
    c = await db.connect();
    userA = await createUser(c);
    userB = await createUser(c);
    oldWord = await insertItem(userA, "breakthrough");
    await c.query(
      "update vocabulary_items set last_reviewed_at = now() - interval '40 days', next_review_at = now() - interval '39 days', interval_days = 1 where id = $1",
      [oldWord]
    );
    await c.query("insert into vocabulary_reviews (user_id, item_id, grade, reviewed_at) values ($1, $2, 'good', now() - interval '40 days')", [userA, oldWord]);
    fresh = await insertItem(userA, "coordinate");
    fresh2 = await insertItem(userA, "landmark");
    itemB = await insertItem(userB, "striatum");
    await applyMigration(c, 52);
    await applyMigration(c, 52);
  }, 240_000);
  afterAll(async () => {
    await c?.end();
    await db?.drop();
  });

  it("existing rows: no FSRS state; old log rows read as card, scheduled, not new", async () => {
    expect((await c.query("select count(*)::int as n from vocabulary_items where fsrs_state is not null")).rows[0].n).toBe(0);
    expect(await logRows(oldWord)).toEqual([{ grade: "good", source: "card", response_ms: null, scheduled: true, was_new: false }]);
  });

  it("a new word: stores the FSRS state and logs a scheduled first review", async () => {
    const id = randomUUID();
    const r = await v2(userA, fresh, "good", { id, state: STATE() });
    expect(r).toMatchObject({ scheduled: true, replayed: false, item: { fsrs_state: "learning", fsrs_step: 1, repetitions: 1 } });
    expect(r?.item?.last_reviewed_at).not.toBeNull();
    expect(await logRows(fresh)).toEqual([{ grade: "good", source: "card", response_ms: 1200, scheduled: true, was_new: true }]);

    // A resend: the first result, nothing written.
    const again = await v2(userA, fresh, "again", { id, state: STATE({ state: "relearning" }), expected: "2000-01-01T00:00:00Z" });
    expect(again).toMatchObject({ scheduled: true, replayed: true, item: { fsrs_state: "learning" } });
    expect(await logRows(fresh)).toHaveLength(1);
  });

  it("a learning step before it's due still moves the schedule; the second review isn't new", async () => {
    const r = await v2(userA, fresh, "again", { expected: await lastReviewed(fresh), state: STATE({ step: 0 }) });
    expect(r).toMatchObject({ scheduled: true, item: { repetitions: 0 } });
    expect((await logRows(fresh)).map((x) => x.was_new)).toEqual([true, false]);
  });

  it("a stale expected last_reviewed_at is refused, writing nothing", async () => {
    const err = await errorOf(v2(userA, fresh, "good", { expected: "2000-01-01T00:00:00Z", state: STATE() }));
    expect(err?.message).toBe("stale_review_state");
    expect(await logRows(fresh)).toHaveLength(2);
  });

  it("a learned word that isn't due is practice: logged, untouched — even if a state is sent", async () => {
    const later = await insertItem(userA, "spatial");
    await c.query(
      `update vocabulary_items set last_reviewed_at = now() - interval '1 day', next_review_at = now() + interval '3 days',
         fsrs_state = 'review', fsrs_stability = 4, fsrs_difficulty = 5, fsrs_lapses = 0, fsrs_step = 0, interval_days = 4 where id = $1`,
      [later]
    );
    const before = (await c.query("select * from vocabulary_items where id = $1", [later])).rows[0];
    const r = await v2(userA, later, "good", { expected: await lastReviewed(later), state: STATE({ state: "review", interval_days: 9 }) });
    expect(r?.scheduled).toBe(false);
    expect((await c.query("select * from vocabulary_items where id = $1", [later])).rows[0]).toEqual(before);
    expect(await logRows(later)).toEqual([{ grade: "good", source: "card", response_ms: 1200, scheduled: false, was_new: false }]);
  });

  it("no state sent: practice, and a new word stays new (the daily allowance isn't used)", async () => {
    const r = await v2(userA, fresh2, "good", { state: null });
    expect(r).toMatchObject({ scheduled: false, item: { last_reviewed_at: null } });
    expect((await logRows(fresh2))[0]).toMatchObject({ scheduled: false, was_new: false });
  });

  it("an old SM-2 word is due and reviewed as a review, not a new word", async () => {
    const r = await v2(userA, oldWord, "good", {
      expected: await lastReviewed(oldWord),
      state: STATE({ state: "review", interval_days: 2, next_review_at: new Date(Date.now() + 2 * 86_400_000).toISOString() }),
    });
    expect(r).toMatchObject({ scheduled: true, item: { fsrs_state: "review" } });
    expect((await logRows(oldWord)).at(-1)).toMatchObject({ scheduled: true, was_new: false });
  });

  it("rejects bad grades, sources, timings and states with invalid_payload", async () => {
    const cases: Array<[string, Parameters<typeof v2>[3]]> = [
      ["meh", { state: STATE() }],
      ["good", { source: "quiz", state: STATE() }],
      ["good", { ms: -1, state: STATE() }],
      ["good", { ms: 3_600_001, state: STATE() }],
      ["good", { state: STATE({ difficulty: 11 }) }],
      ["good", { state: STATE({ stability: 0 }) }],
      ["good", { state: STATE({ state: "new" }) }],
      ["good", { state: STATE({ interval_days: -1 }) }],
      ["good", { state: STATE({ stability: "lots" }) }],
      ["good", { state: STATE({ next_review_at: null }) }],
    ];
    for (const [grade, o] of cases) expect((await errorOf(v2(userA, fresh2, grade, o)))?.message).toBe("invalid_payload");
  });

  it("another learner's word → null; the same client_review_id is separate per learner", async () => {
    expect(await v2(userA, itemB, "good", { state: STATE() })).toBeNull();
    const shared = randomUUID();
    await v2(userA, fresh2, "hard", { id: shared, state: STATE() });
    expect((await v2(userB, itemB, "good", { id: shared, state: STATE() }))?.replayed).toBe(false);
  });

  it("privileges: anon can't call it, no user is refused, nobody writes log rows directly", async () => {
    const sql = "select fn_record_vocabulary_review_v2($1, 'good', 'card', null, null, null, null, null)";
    expect((await errorOf(asRole(c, "anon", null, () => c.query(sql, [fresh2]))))?.message).toMatch(/permission denied/);
    expect((await errorOf(asRole(c, "authenticated", null, () => c.query(sql, [fresh2]))))?.message).toBe("authentication_required");
    const insert = await errorOf(
      asRole(c, "authenticated", userA, () => c.query("insert into vocabulary_reviews (user_id, item_id, grade) values ($1, $2, 'good')", [userA, fresh2]))
    );
    expect(insert?.message).toMatch(/permission denied/);
    const badState = await errorOf(asRole(c, "authenticated", userA, () => c.query("update vocabulary_items set fsrs_state = 'mastered' where id = $1", [fresh2])));
    expect(badState?.message).toMatch(/check constraint/);
  });

  it("046's function still works during the deploy window, its rows taking 052's defaults", async () => {
    const item = await rpcAs<{ id: string }>(c, userA, "select fn_record_vocabulary_review($1, 'hard', 1, 2.5, 1, now() + interval '1 day', 'UTC')", [fresh2]);
    expect(item.id).toBe(fresh2);
    expect((await logRows(fresh2)).at(-1)).toMatchObject({ source: "card", scheduled: true, was_new: false });
  });
});
