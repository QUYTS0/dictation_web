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

jest.mock("@/lib/translate", () => ({ translateText: jest.fn() }));
jest.mock("@/lib/dictionary", () => ({ lookupWordDetails: jest.fn() }));
jest.mock("@/lib/image", () => ({ lookupWordImage: jest.fn() }));

import { POST } from "@/app/api/vocabulary/route";
import { translateText } from "@/lib/translate";
import { lookupWordDetails } from "@/lib/dictionary";
import { lookupWordImage } from "@/lib/image";

const mockTranslateText = translateText as jest.Mock;
const mockLookupWordDetails = lookupWordDetails as jest.Mock;
const mockLookupWordImage = lookupWordImage as jest.Mock;

function makeRequest(body: unknown): NextRequest {
  return new NextRequest("http://localhost/api/vocabulary", {
    method: "POST",
    body: JSON.stringify(body),
    headers: { "content-type": "application/json" },
  });
}

function makeSaveBuilder() {
  const builder: Record<string, jest.Mock> = {};
  const chain = () => builder;
  let saved: Record<string, unknown> | null = null;
  builder.select = jest.fn(chain);
  builder.match = jest.fn(chain);
  builder.eq = jest.fn(chain);
  builder.maybeSingle = jest.fn(() => Promise.resolve({ data: null, error: null }));
  builder.insert = jest.fn((payload: Record<string, unknown>) => {
    saved = { id: "item-new", ...payload };
    return builder;
  });
  builder.single = jest.fn(() => Promise.resolve({ data: saved, error: null }));
  return builder;
}

beforeEach(() => {
  getUserResult = { data: { user: mockUser } };
  jest.clearAllMocks();
  fromMock.mockImplementation(() => makeSaveBuilder());
  mockLookupWordDetails.mockResolvedValue(null);
  mockLookupWordImage.mockResolvedValue(null);
});

const baseBody = {
  videoId: "v1",
  segmentIndex: 0,
  term: "run",
  sentenceContext: "I like to run.",
};

describe("POST /api/vocabulary (save)", () => {
  it("saves successfully even when translation fails (never blocks the save)", async () => {
    mockTranslateText.mockRejectedValue(new Error("Azure is down"));

    const res = await POST(makeRequest(baseBody));
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.item.translation).toBeNull();
    expect(body.item.translation_source).toBeNull();
  });

  it("saves the Azure translation and marks its source as azure", async () => {
    mockTranslateText.mockResolvedValue({ text: "chạy", source: "azure" });

    const res = await POST(makeRequest(baseBody));
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.item.translation).toBe("chạy");
    expect(body.item.translation_source).toBe("azure");
  });

  it("reuses a precomputed translation from the popover preview instead of calling translateText again", async () => {
    const res = await POST(
      makeRequest({ ...baseBody, translation: "chạy", translationSource: "azure" })
    );
    const body = await res.json();

    expect(mockTranslateText).not.toHaveBeenCalled();
    expect(body.item.translation).toBe("chạy");
    expect(body.item.translation_source).toBe("azure");
  });

  it("defaults a precomputed translation with no explicit source to azure", async () => {
    const res = await POST(makeRequest({ ...baseBody, translation: "chạy" }));
    const body = await res.json();

    expect(body.item.translation_source).toBe("azure");
  });

  it("persists a freshly-looked-up pronunciation audio URL from the dictionary lookup", async () => {
    mockLookupWordDetails.mockResolvedValue({
      phonetic: "/rʌn/",
      partOfSpeech: "verb",
      definition: "to move at a speed faster than a walk",
      audioUrl: "https://api.dictionaryapi.dev/media/pronunciations/en/run-us.mp3",
      source: "free_dictionary",
    });

    const res = await POST(makeRequest(baseBody));
    const body = await res.json();

    expect(body.item.audio_url).toBe("https://api.dictionaryapi.dev/media/pronunciations/en/run-us.mp3");
  });

  it("persists a precomputed pronunciation audio URL from the popover preview instead of looking it up again", async () => {
    const res = await POST(
      makeRequest({
        ...baseBody,
        definition: "to move at a speed faster than a walk",
        audioUrl: "https://api.dictionaryapi.dev/media/pronunciations/en/run-us.mp3",
      })
    );
    const body = await res.json();

    expect(mockLookupWordDetails).not.toHaveBeenCalled();
    expect(body.item.audio_url).toBe("https://api.dictionaryapi.dev/media/pronunciations/en/run-us.mp3");
  });

  it("saves audio_url as null when the dictionary has no pronunciation audio", async () => {
    mockLookupWordDetails.mockResolvedValue({
      phonetic: null,
      partOfSpeech: null,
      definition: null,
      audioUrl: null,
      source: "free_dictionary",
    });

    const res = await POST(makeRequest(baseBody));
    const body = await res.json();

    expect(body.item.audio_url).toBeNull();
  });
});

describe("POST /api/vocabulary with a script version (migration 051)", () => {
  const VERSION = "7d1f4c2a-1b2c-4d5e-8f90-123456789abc";

  /** transcript_segments answers the version check; vocabulary_items is the save (an existing row when given). */
  function setup({ sentence, existing = null }: { sentence: { start_sec: number } | null; existing?: { id: string } | null }) {
    const segments: Record<string, jest.Mock> = {};
    segments.select = jest.fn(() => segments);
    segments.eq = jest.fn(() => segments);
    segments.maybeSingle = jest.fn(() => Promise.resolve({ data: sentence, error: null }));
    const save = makeSaveBuilder();
    if (existing) {
      save.maybeSingle = jest.fn(() => Promise.resolve({ data: existing, error: null }));
      save.update = jest.fn(() => save);
      save.single = jest.fn(() => Promise.resolve({ data: { id: existing.id, ...save.update.mock.calls[0][0] }, error: null }));
    }
    fromMock.mockImplementation((table: string) => (table === "transcript_segments" ? segments : save));
    return { segments, save };
  }

  it("stores the version and the script's start time of that sentence", async () => {
    const { segments, save } = setup({ sentence: { start_sec: 7.25 } });
    const res = await POST(makeRequest({ ...baseBody, segmentIndex: 3, transcriptId: VERSION }));
    expect(res.status).toBe(200);
    expect(segments.eq.mock.calls).toEqual([
      ["transcript_id", VERSION],
      ["segment_index", 3],
      ["transcripts.youtube_video_id", "v1"],
    ]);
    expect(save.insert).toHaveBeenCalledWith(expect.objectContaining({ transcript_id: VERSION, start_sec: 7.25, segment_index: 3 }));
  });

  it("without a version (an old tab): no version fields, so a re-save keeps the stored ones", async () => {
    const { segments, save } = setup({ sentence: null, existing: { id: "item-1" } });
    const res = await POST(makeRequest(baseBody));
    expect(res.status).toBe(200);
    expect(segments.select).not.toHaveBeenCalled();
    const payload = save.update.mock.calls[0][0];
    expect(payload).not.toHaveProperty("transcript_id");
    expect(payload).not.toHaveProperty("start_sec");
  });

  it("saving the same word again with a version moves it to that version", async () => {
    const { save } = setup({ sentence: { start_sec: 2 }, existing: { id: "item-1" } });
    const res = await POST(makeRequest({ ...baseBody, transcriptId: VERSION }));
    expect(res.status).toBe(200);
    expect(save.update).toHaveBeenCalledWith(expect.objectContaining({ transcript_id: VERSION, start_sec: 2 }));
  });

  it("another video's version, or one without that sentence: 400 before any lookup or save", async () => {
    const { save } = setup({ sentence: null });
    const res = await POST(makeRequest({ ...baseBody, transcriptId: VERSION }));
    expect(res.status).toBe(400);
    expect(mockTranslateText).not.toHaveBeenCalled();
    expect(mockLookupWordDetails).not.toHaveBeenCalled();
    expect(save.insert).not.toHaveBeenCalled();
  });
});
