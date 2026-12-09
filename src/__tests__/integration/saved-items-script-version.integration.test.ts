/**
 * Migration 051 on real PostgreSQL (.claude/saved-items-script-version-plan.md, D1): saved words and bookmarks get
 * their script version. The link by text, the three repair rules, the read-only dry run (same plan, counted), a
 * re-run, the per-version bookmark indexes and `on delete set null`.
 *
 * Upgrade path: 001–050, saved rows seeded BEFORE 051 (as production has them), then the dry run, then 051.
 * Skipped unless LOCALDB_ADMIN_URL is set.
 */
import fs from "fs";
import path from "path";
import {
  HAS_LOCALDB,
  applyMigration,
  asRole,
  createTestDb,
  createUser,
  errorOf,
  publishTranscript,
  type PgClient,
  type TestDb,
} from "./localdb/harness";

const d = HAS_LOCALDB ? describe : describe.skip;
if (!HAS_LOCALDB) console.warn("[saved-items-script-version] skipped — LOCALDB_ADMIN_URL not set");

const DRY_RUN = fs.readFileSync(path.resolve(__dirname, "../../../supabase/checks/051_repair_dry_run.sql"), "utf8");

type Word = { segment_index: number; transcript_id: string | null; start: number | null };

d("051 — saved items remember their script version (real PostgreSQL)", () => {
  let db: TestDb;
  let c: PgClient;
  let user: string;
  let other: string;
  let A: string; // old version of "vm"
  let B: string; // current version of "vm"
  let S: string; // the only version of "vs" (a script rewritten in place before Phase 0)
  const ids: Record<string, string> = {};
  let dryRun: string[];

  const bookmark = async (idx: number, text: string) =>
    (
      await c.query(
        "insert into bookmarks (user_id, video_id, segment_index, start_sec, sentence_text) values ($1, 'vm', $2, $3, $4) returning id",
        [user, idx, idx * 2, text]
      )
    ).rows[0].id as string;
  const word = async (u: string, idx: number, term: string, text: string) =>
    (
      await c.query(
        "insert into vocabulary_items (user_id, video_id, segment_index, term, normalized_term, sentence_context) values ($1, 'vs', $2, $3, $3, $4) returning id",
        [u, idx, term, text]
      )
    ).rows[0].id as string;
  const wordRow = async (id: string): Promise<Word> =>
    (await c.query("select segment_index, transcript_id, start_sec::float8 as start from vocabulary_items where id = $1", [id])).rows[0];
  const bookmarkVersion = async (id: string) =>
    (await c.query("select transcript_id from bookmarks where id = $1", [id])).rows[0].transcript_id as string | null;
  const snapshot = async () =>
    JSON.stringify([
      (await c.query("select id, segment_index, transcript_id, start_sec from vocabulary_items order by id")).rows,
      (await c.query("select id, transcript_id from bookmarks order by id")).rows,
    ]);

  beforeAll(async () => {
    db = await createTestDb("saved051", 50);
    c = await db.connect();
    user = await createUser(c);
    other = await createUser(c);
    A = await publishTranscript(c, "vm", ["Hello world.", "The cat sat.", "On the mat."]);
    B = await publishTranscript(c, "vm", ["Hello world.", "The cat sat on the mat.", "Goodbye now."]);
    S = await publishTranscript(c, "vs", [
      "Intro here.",
      "The dog ran fast.",
      "Birds fly high.",
      "Birds fly high.",
      "A red apple fell.",
      "Cats sleep a lot.",
    ]);

    ids.bothVersions = await bookmark(0, "hello   World.");
    ids.oldVersion = await bookmark(1, "The cat sat.");
    ids.noMatch = await bookmark(2, "Something else");

    ids.r1 = await word(user, 3, "intro", "Intro here."); // the text is sentence 0's
    ids.r2 = await word(user, 0, "dog", "The dog ran"); // part of sentence 1
    ids.r3 = await word(user, 0, "apple", "I like apples a lot"); // only sentence 4 has "apple"
    ids.r3Twin = await word(user, 2, "apple", "apple pie"); // also onto sentence 4: one of the two moves
    ids.ambiguous = await word(user, 0, "birds", "Birds fly high"); // part of sentences 2 and 3
    ids.stillThere = await word(user, 5, "cats", "Cats are cute."); // sentence 5 still has "cats"
    ids.none = await word(user, 0, "zebra", "Zebras run");
    ids.savedRed = await word(user, 4, "red", "A red apple fell."); // linked
    ids.ontoSaved = await word(user, 0, "red", "the red one"); // onto sentence 4, where "red" is saved
    ids.linked = await word(user, 1, "fast", "the dog ran  fast.");
    ids.ontoLinked = await word(user, 0, "fast", "The dog ran fast today"); // onto sentence 1, where "fast" is saved
    ids.otherUser = await word(other, 0, "intro", "Intro here.");

    dryRun = (await c.query(DRY_RUN)).rows.map((r) => `${r.rule ?? "-"}/${r.outcome}=${r.words}`);
    await applyMigration(c, 51);
  }, 240_000);
  afterAll(async () => {
    await c?.end();
    await db?.drop();
  });

  it("the dry run, before 051, counts each rule's moves and what it leaves alone", () => {
    expect(dryRun).toEqual([
      "1/move=1",
      "2/move=1",
      "3/move=1",
      "2/ambiguous=1",
      "3/collision=3",
      "3/word_still_at_number=1",
      "-/no_match=1",
    ]);
  });

  describe("link by text", () => {
    it("a bookmark whose text two versions share goes to the current one", async () => {
      expect(await bookmarkVersion(ids.bothVersions)).toBe(B);
    });
    it("a bookmark whose text only the old version has goes to the old one", async () => {
      expect(await bookmarkVersion(ids.oldVersion)).toBe(A);
    });
    it("a bookmark with no match stays version-less", async () => {
      expect(await bookmarkVersion(ids.noMatch)).toBeNull();
    });
    it("a matched word gets its version and its sentence's start time, for every learner", async () => {
      expect(await wordRow(ids.linked)).toEqual({ segment_index: 1, transcript_id: S, start: 2 });
      expect(await wordRow(ids.otherUser)).toEqual({ segment_index: 0, transcript_id: S, start: 0 });
    });
  });

  describe("repair", () => {
    it("R1 same text, R2 merged or split, R3 the word: each moves to its only sentence", async () => {
      expect(await wordRow(ids.r1)).toEqual({ segment_index: 0, transcript_id: S, start: 0 });
      expect(await wordRow(ids.r2)).toEqual({ segment_index: 1, transcript_id: S, start: 2 });
    });
    it("two words of one learner onto one sentence: exactly one moves", async () => {
      const rows = [await wordRow(ids.r3), await wordRow(ids.r3Twin)];
      expect(rows.filter((r) => r.transcript_id === S).map((r) => [r.segment_index, r.start])).toEqual([[4, 8]]);
      expect(rows.filter((r) => r.transcript_id === null)).toHaveLength(1);
    });
    it("ambiguous, word still at its number, no match, and onto a saved row: left alone", async () => {
      expect(await wordRow(ids.ambiguous)).toEqual({ segment_index: 0, transcript_id: null, start: null });
      expect(await wordRow(ids.stillThere)).toEqual({ segment_index: 5, transcript_id: null, start: null });
      expect(await wordRow(ids.none)).toEqual({ segment_index: 0, transcript_id: null, start: null });
      expect(await wordRow(ids.ontoSaved)).toEqual({ segment_index: 0, transcript_id: null, start: null });
      expect(await wordRow(ids.ontoLinked)).toEqual({ segment_index: 0, transcript_id: null, start: null });
    });
    it("the saved text is never changed", async () => {
      const texts = (await c.query("select sentence_context from vocabulary_items where id = any($1) order by sentence_context", [[ids.r1, ids.r2, ids.r3]])).rows;
      expect(texts.map((r) => r.sentence_context)).toEqual(["I like apples a lot", "Intro here.", "The dog ran"]);
    });
    it("re-running 051 changes nothing", async () => {
      const before = await snapshot();
      await applyMigration(c, 51);
      expect(await snapshot()).toBe(before);
    });
  });

  describe("bookmarks: one per sentence per version", () => {
    it("the old and the current version can each have a bookmark at the same number", async () => {
      expect(
        await errorOf(
          c.query("insert into bookmarks (user_id, video_id, segment_index, start_sec, sentence_text, transcript_id) values ($1, 'vm', 1, 2, 'x', $2)", [user, B])
        )
      ).toBeNull();
    });
    it("a second bookmark of one version at one number is refused, and so is a second version-less one", async () => {
      expect(
        (await errorOf(c.query("insert into bookmarks (user_id, video_id, segment_index, start_sec, sentence_text, transcript_id) values ($1, 'vm', 1, 2, 'y', $2)", [user, B])))?.code
      ).toBe("23505");
      expect(
        (await errorOf(c.query("insert into bookmarks (user_id, video_id, segment_index, start_sec, sentence_text) values ($1, 'vm', 2, 4, 'z')", [user])))?.code
      ).toBe("23505");
    });
    it("a learner reads the new columns on their own rows only (RLS unchanged)", async () => {
      const rows = await asRole(c, "authenticated", other, async () =>
        (await c.query("select transcript_id, start_sec::float8 as start from vocabulary_items")).rows
      );
      expect(rows).toEqual([{ transcript_id: S, start: 0 }]);
    });
    it("deleting a version clears the links to it", async () => {
      await c.query("delete from transcripts where id = $1", [A]);
      expect(await bookmarkVersion(ids.oldVersion)).toBeNull();
    });
  });
});
