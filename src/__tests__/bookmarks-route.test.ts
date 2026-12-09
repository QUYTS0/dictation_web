import { NextRequest } from "next/server";

const mockUser = { id: "user-1" };
let getUserResult: { data: { user: typeof mockUser | null } } = { data: { user: mockUser } };
const fromMock = jest.fn();

jest.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({
    auth: { getUser: async () => getUserResult },
    from: (table: string) => fromMock(table),
  }),
}));

import { GET, POST, PATCH, DELETE } from "@/app/api/bookmarks/route";

function makeGetRequest(query = ""): NextRequest {
  return new NextRequest(`http://localhost/api/bookmarks${query}`);
}

function makeJsonRequest(method: string, body: unknown): NextRequest {
  return new NextRequest("http://localhost/api/bookmarks", {
    method,
    body: JSON.stringify(body),
    headers: { "content-type": "application/json" },
  });
}

function makeDeleteRequest(id: string): NextRequest {
  return new NextRequest(`http://localhost/api/bookmarks?id=${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
}

beforeEach(() => {
  getUserResult = { data: { user: mockUser } };
  fromMock.mockReset();
});

describe("GET /api/bookmarks", () => {
  it("returns 401 when not authenticated", async () => {
    getUserResult = { data: { user: null } };
    const res = await GET(makeGetRequest());
    expect(res.status).toBe(401);
  });

  it("returns the user's bookmarks joined with video titles", async () => {
    const rows = [{ id: "bm-1", user_id: mockUser.id, video_id: "v1", segment_index: 0 }];
    const bookmarksBuilder: Record<string, jest.Mock> = {};
    const bmChain = () => bookmarksBuilder;
    bookmarksBuilder.select = jest.fn(bmChain);
    bookmarksBuilder.eq = jest.fn(bmChain);
    bookmarksBuilder.order = jest.fn(() => Promise.resolve({ data: rows, error: null }));

    const videosBuilder: Record<string, jest.Mock> = {};
    videosBuilder.select = jest.fn(() => videosBuilder);
    videosBuilder.in = jest.fn(() => Promise.resolve({ data: [{ youtube_video_id: "v1", title: "My Video" }], error: null }));

    fromMock.mockImplementation((table: string) => (table === "bookmarks" ? bookmarksBuilder : videosBuilder));

    const res = await GET(makeGetRequest());
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(body.items).toHaveLength(1);
    expect(body.items[0]).toMatchObject({ id: "bm-1", videoTitle: "My Video" });
  });
});

describe("POST /api/bookmarks", () => {
  it("returns 401 when not authenticated", async () => {
    getUserResult = { data: { user: null } };
    const res = await POST(makeJsonRequest("POST", { videoId: "v1", segmentIndex: 0, startSec: 1, sentenceText: "Hi" }));
    expect(res.status).toBe(401);
  });

  it("returns 400 when required fields are missing", async () => {
    const res = await POST(makeJsonRequest("POST", { videoId: "v1" }));
    expect(res.status).toBe(400);
  });

  it("inserts a new bookmark when none exists yet", async () => {
    const builder: Record<string, jest.Mock> = {};
    const chain = () => builder;
    let inserted: Record<string, unknown> | null = null;
    builder.select = jest.fn(chain);
    builder.match = jest.fn(chain);
    builder.is = jest.fn(chain);
    builder.maybeSingle = jest.fn(() => Promise.resolve({ data: null, error: null }));
    builder.insert = jest.fn((payload: Record<string, unknown>) => {
      inserted = { id: "bm-new", ...payload };
      return builder;
    });
    builder.single = jest.fn(() => Promise.resolve({ data: inserted, error: null }));
    fromMock.mockReturnValue(builder);

    const res = await POST(
      makeJsonRequest("POST", { videoId: "v1", segmentIndex: 2, startSec: 12.5, sentenceText: "Hello there" })
    );
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(body.item).toMatchObject({ video_id: "v1", segment_index: 2, sentence_text: "Hello there" });
    // Without a version (an old tab): it matches only a version-less bookmark, and saves none (migration 051).
    expect(builder.is).toHaveBeenCalledWith("transcript_id", null);
    expect(body.item).not.toHaveProperty("transcript_id");
    expect(body.item.start_sec).toBe(12.5);
  });

  it("updates the existing bookmark on the same segment instead of duplicating", async () => {
    const builder: Record<string, jest.Mock> = {};
    const chain = () => builder;
    let updated: Record<string, unknown> | null = null;
    builder.select = jest.fn(chain);
    builder.match = jest.fn(chain);
    builder.is = jest.fn(chain);
    builder.maybeSingle = jest.fn(() => Promise.resolve({ data: { id: "bm-1" }, error: null }));
    builder.update = jest.fn((payload: Record<string, unknown>) => {
      updated = { id: "bm-1", ...payload };
      return builder;
    });
    builder.eq = jest.fn(chain);
    builder.single = jest.fn(() => Promise.resolve({ data: updated, error: null }));
    fromMock.mockReturnValue(builder);

    const res = await POST(
      makeJsonRequest("POST", { videoId: "v1", segmentIndex: 2, startSec: 13, sentenceText: "Updated text" })
    );
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(body.item).toMatchObject({ id: "bm-1", sentence_text: "Updated text" });
  });
});

describe("POST /api/bookmarks with a script version (migration 051)", () => {
  const VERSION = "7d1f4c2a-1b2c-4d5e-8f90-123456789abc";

  /** transcript_segments answers the version check; bookmarks is the save. */
  function setup({ sentence, existing = null }: { sentence: { start_sec: number } | null; existing?: { id: string } | null }) {
    const segments: Record<string, jest.Mock> = {};
    segments.select = jest.fn(() => segments);
    segments.eq = jest.fn(() => segments);
    segments.maybeSingle = jest.fn(() => Promise.resolve({ data: sentence, error: null }));

    const bookmarks: Record<string, jest.Mock> = {};
    const chain = () => bookmarks;
    let saved: Record<string, unknown> | null = null;
    bookmarks.select = jest.fn(chain);
    bookmarks.match = jest.fn(chain);
    bookmarks.eq = jest.fn(chain);
    bookmarks.is = jest.fn(chain);
    bookmarks.maybeSingle = jest.fn(() => Promise.resolve({ data: existing, error: null }));
    bookmarks.insert = jest.fn((payload: Record<string, unknown>) => {
      saved = { id: "bm-new", ...payload };
      return bookmarks;
    });
    bookmarks.update = jest.fn((payload: Record<string, unknown>) => {
      saved = { id: existing?.id, ...payload };
      return bookmarks;
    });
    bookmarks.single = jest.fn(() => Promise.resolve({ data: saved, error: null }));
    fromMock.mockImplementation((table: string) => (table === "transcript_segments" ? segments : bookmarks));
    return { segments, bookmarks };
  }

  const body = { videoId: "v1", segmentIndex: 2, startSec: 12.5, sentenceText: "Hello there", transcriptId: VERSION };

  it("checks the version is this video's and has that sentence, then stores it with the script's start time", async () => {
    const { segments, bookmarks } = setup({ sentence: { start_sec: 4.2 } });
    const res = await POST(makeJsonRequest("POST", body));
    const json = await res.json();
    expect(res.status).toBe(200);
    expect(segments.eq.mock.calls).toEqual([
      ["transcript_id", VERSION],
      ["segment_index", 2],
      ["transcripts.youtube_video_id", "v1"],
    ]);
    expect(bookmarks.eq).toHaveBeenCalledWith("transcript_id", VERSION);
    expect(bookmarks.is).not.toHaveBeenCalled();
    expect(json.item).toMatchObject({ transcript_id: VERSION, start_sec: 4.2, segment_index: 2 });
  });

  it("updates this version's bookmark at that sentence, never another version's", async () => {
    const { bookmarks } = setup({ sentence: { start_sec: 4.2 }, existing: { id: "bm-b" } });
    const res = await POST(makeJsonRequest("POST", body));
    expect(res.status).toBe(200);
    expect(bookmarks.eq).toHaveBeenCalledWith("transcript_id", VERSION);
    expect(bookmarks.update).toHaveBeenCalledWith(expect.objectContaining({ transcript_id: VERSION }));
  });

  it("another video's version, or one without that sentence: 400, nothing saved", async () => {
    const { bookmarks } = setup({ sentence: null });
    const res = await POST(makeJsonRequest("POST", body));
    expect(res.status).toBe(400);
    expect(bookmarks.insert).not.toHaveBeenCalled();
    expect(bookmarks.update).not.toHaveBeenCalled();
  });

  it("a transcriptId that isn't a version id: 400, without a lookup", async () => {
    const { segments } = setup({ sentence: { start_sec: 1 } });
    const res = await POST(makeJsonRequest("POST", { ...body, transcriptId: "current" }));
    expect(res.status).toBe(400);
    expect(segments.select).not.toHaveBeenCalled();
  });
});

describe("PATCH /api/bookmarks", () => {
  it("returns 401 when not authenticated", async () => {
    getUserResult = { data: { user: null } };
    const res = await PATCH(makeJsonRequest("PATCH", { id: "bm-1", note: "hi" }));
    expect(res.status).toBe(401);
  });

  it("returns 400 when id is missing", async () => {
    const res = await PATCH(makeJsonRequest("PATCH", { note: "hi" }));
    expect(res.status).toBe(400);
  });

  it("updates the note", async () => {
    const builder: Record<string, jest.Mock> = {};
    const chain = () => builder;
    builder.update = jest.fn(chain);
    builder.eq = jest.fn(chain);
    builder.select = jest.fn(chain);
    builder.single = jest.fn(() =>
      Promise.resolve({ data: { id: "bm-1", note: "updated note" }, error: null })
    );
    fromMock.mockReturnValue(builder);

    const res = await PATCH(makeJsonRequest("PATCH", { id: "bm-1", note: "updated note" }));
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(body.item.note).toBe("updated note");
  });
});

describe("DELETE /api/bookmarks", () => {
  it("returns 401 when not authenticated", async () => {
    getUserResult = { data: { user: null } };
    const res = await DELETE(makeDeleteRequest("bm-1"));
    expect(res.status).toBe(401);
  });

  it("returns 400 when id is missing", async () => {
    const res = await DELETE(makeGetRequest());
    expect(res.status).toBe(400);
  });

  it("returns 404 when nothing was deleted", async () => {
    const builder: Record<string, jest.Mock> = {};
    const chain = () => builder;
    builder.delete = jest.fn(chain);
    builder.eq = jest.fn(chain);
    builder.select = jest.fn(() => Promise.resolve({ data: [], error: null }));
    fromMock.mockReturnValue(builder);

    const res = await DELETE(makeDeleteRequest("missing"));
    expect(res.status).toBe(404);
  });

  it("deletes the bookmark", async () => {
    const builder: Record<string, jest.Mock> = {};
    const chain = () => builder;
    builder.delete = jest.fn(chain);
    builder.eq = jest.fn(chain);
    builder.select = jest.fn(() => Promise.resolve({ data: [{ id: "bm-1" }], error: null }));
    fromMock.mockReturnValue(builder);

    const res = await DELETE(makeDeleteRequest("bm-1"));
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(body.success).toBe(true);
  });
});
