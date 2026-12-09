/**
 * GET /api/history/mistakes returns each answer's script version and its sentence's start time, for the link back to
 * it (.claude/saved-items-script-version-plan.md, D4).
 */
import { NextRequest } from "next/server";

let user: { id: string } | null = { id: "user-1" };
let attempts: unknown[] = [];
const selects: string[] = [];

function attemptQuery() {
  const result = { data: attempts, count: attempts.length, error: null };
  const b: Record<string, unknown> = {};
  const chain = () => b;
  b.select = jest.fn((cols: string) => {
    selects.push(cols);
    return b;
  });
  for (const m of ["eq", "order", "range", "gte", "lte"]) b[m] = jest.fn(chain);
  b.then = (resolve: (v: typeof result) => unknown, reject?: (e: unknown) => unknown) => Promise.resolve(result).then(resolve, reject);
  return b;
}

jest.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user } }) },
    from: (table: string) =>
      table === "attempt_logs"
        ? attemptQuery()
        : { select: () => ({ in: async () => ({ data: [{ youtube_video_id: "vid1", title: "A video" }], error: null }) }) },
  }),
}));

import { GET } from "@/app/api/history/mistakes/route";

const row = (id: string, over: Record<string, unknown>) => ({
  id,
  session_id: "s1",
  segment_index: 4,
  expected_text: "The dog ran.",
  user_text: "The dog run.",
  error_type: "wrong_form",
  created_at: "2026-12-01T09:00:00Z",
  learning_sessions: { youtube_video_id: "vid1" },
  ...over,
});

const get = async () => (await GET(new NextRequest("http://localhost/api/history/mistakes"))).json();

beforeEach(() => {
  user = { id: "user-1" };
  selects.length = 0;
  jest.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => jest.restoreAllMocks());

describe("GET /api/history/mistakes: an answer's version and time", () => {
  it("asks for the answer's version and its sentence's start time", async () => {
    attempts = [];
    await get();
    expect(selects[0]).toContain("transcript_id");
    expect(selects[0]).toContain("segment:transcript_segments!segment_id(start_sec)");
  });

  it("returns them: an object or a one-row array, a number or numeric text", async () => {
    attempts = [
      row("a1", { transcript_id: "rev-A", segment: { start_sec: 12.5 } }),
      row("a2", { transcript_id: "rev-B", segment: [{ start_sec: "3.25" }] }),
    ];
    const { items } = await get();
    expect(items.map((i: { transcriptId: string; startSec: number }) => [i.transcriptId, i.startSec])).toEqual([
      ["rev-A", 12.5],
      ["rev-B", 3.25],
    ]);
    expect(items[0]).toMatchObject({ segmentIndex: 4, videoId: "vid1", videoTitle: "A video" });
  });

  it("an old answer never confirmed, or whose sentence is gone: no time (and no version when there's none)", async () => {
    attempts = [
      row("a1", { transcript_id: null, segment: null }),
      row("a2", { transcript_id: "rev-A", segment: null }),
      row("a3", { transcript_id: "rev-A", segment: [] }),
    ];
    const { items } = await get();
    expect(items.map((i: { transcriptId: string | null; startSec: number | null }) => [i.transcriptId, i.startSec])).toEqual([
      [null, null],
      ["rev-A", null],
      ["rev-A", null],
    ]);
  });

  it("401 when signed out", async () => {
    user = null;
    expect((await GET(new NextRequest("http://localhost/api/history/mistakes"))).status).toBe(401);
  });
});
