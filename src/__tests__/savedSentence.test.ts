/**
 * Finding a saved sentence in the script on screen (.claude/saved-items-script-version-plan.md §5).
 */
import {
  isSameSentence,
  parseSavedSentenceParams,
  resolveSavedSentence,
  savedSentenceHref,
  withShownSentence,
  type ScriptSentence,
} from "@/lib/savedSentence";

// Version B on screen. Version A had "The cat sat." at 1 and "On the mat." at 2 (starting at 2s and 3.5s).
const B: ScriptSentence[] = [
  { segmentIndex: 0, start: 0, end: 2, text: "Hello world.", transcript_id: "B" },
  { segmentIndex: 1, start: 2, end: 5, text: "The cat sat on the mat.", transcript_id: "B" },
  { segmentIndex: 2, start: 6, end: 8, text: "Goodbye now.", transcript_id: "B" },
  { segmentIndex: 3, start: 8, end: 9, text: "Goodbye now.", transcript_id: "B" },
];

describe("resolveSavedSentence", () => {
  it("no script yet: nothing", () => {
    expect(resolveSavedSentence([], { segmentIndex: 0, transcriptId: "B" })).toBeNull();
  });

  it("the version on screen: its own number", () => {
    expect(resolveSavedSentence(B, { segmentIndex: 2, transcriptId: "B", startSec: 99, text: "anything" })).toEqual({ index: 2, match: "same" });
  });

  it("the version on screen but past its end: nothing", () => {
    expect(resolveSavedSentence(B, { segmentIndex: 9, transcriptId: "B" })).toBeNull();
  });

  it("another version whose sentence has the same text at its number: that sentence, as the same sentence", () => {
    expect(resolveSavedSentence(B, { segmentIndex: 0, transcriptId: "A", startSec: 0, text: "hello   WORLD." })).toEqual({ index: 0, match: "text" });
  });

  it("another version whose text is at exactly one other number: that one", () => {
    expect(resolveSavedSentence(B, { segmentIndex: 2, transcriptId: "A", startSec: 6, text: "Hello world." })).toEqual({ index: 0, match: "text" });
  });

  it("text at two numbers is no answer by text: by time instead", () => {
    expect(resolveSavedSentence(B, { segmentIndex: 0, transcriptId: "A", startSec: 8, text: "Goodbye now." })).toEqual({ index: 3, match: "time" });
  });

  it("another version, text gone: the sentence playing at the saved start time", () => {
    expect(resolveSavedSentence(B, { segmentIndex: 2, transcriptId: "A", startSec: 3.5, text: "On the mat." })).toEqual({ index: 1, match: "time" });
  });

  it("a start a fraction before the new boundary still lands in the new sentence", () => {
    expect(resolveSavedSentence(B, { segmentIndex: 1, transcriptId: "A", startSec: 1.9 })).toEqual({ index: 1, match: "time" });
  });

  it("a start in a gap: the next sentence; past the end: the last one", () => {
    expect(resolveSavedSentence(B, { segmentIndex: 0, transcriptId: "A", startSec: 5.5 })).toEqual({ index: 2, match: "time" });
    expect(resolveSavedSentence(B, { segmentIndex: 0, transcriptId: "A", startSec: 60 })).toEqual({ index: 3, match: "time" });
  });

  it("another version without a time: its number, if there is one", () => {
    expect(resolveSavedSentence(B, { segmentIndex: 1, transcriptId: "A" })).toEqual({ index: 1, match: "number" });
    expect(resolveSavedSentence(B, { segmentIndex: 7, transcriptId: "A" })).toBeNull();
  });

  it("version unknown, text matches: the same sentence", () => {
    expect(resolveSavedSentence(B, { segmentIndex: 1, text: "The cat sat on the mat." })).toEqual({ index: 1, match: "text" });
  });

  it("version unknown, text gone, start time kept (an old bookmark): by time", () => {
    expect(resolveSavedSentence(B, { segmentIndex: 2, startSec: 3.5, text: "On the mat." })).toEqual({ index: 1, match: "time" });
  });

  it("version unknown, no text match and no time (an old saved word): its number, as before", () => {
    expect(resolveSavedSentence(B, { segmentIndex: 2, text: "On the mat." })).toEqual({ index: 2, match: "number" });
    expect(resolveSavedSentence(B, { segmentIndex: 2 })).toEqual({ index: 2, match: "number" });
  });
});

describe("withShownSentence", () => {
  it("adds where each row is on screen, and falls back to its own number", () => {
    const rows = withShownSentence(
      [
        { id: "a", segment_index: 2, transcript_id: "A", start_sec: 3.5, sentence_text: "On the mat." },
        { id: "b", segment_index: 9, transcript_id: "B", start_sec: 20, sentence_text: "x" },
      ],
      B
    );
    expect(rows.map((r) => [r.id, r.shownIndex, r.shownMatch])).toEqual([
      ["a", 1, "time"],
      ["b", 9, null],
    ]);
  });

  it("reads a saved word's sentence_context as its text", () => {
    const [row] = withShownSentence([{ segment_index: 3, sentence_context: "Hello world." }], B);
    expect([row.shownIndex, row.shownMatch]).toEqual([0, "text"]);
  });
});

describe("isSameSentence", () => {
  it("is true only for the saved sentence itself", () => {
    expect(["same", "text", "time", "number", null].map((m) => isSameSentence(m as never))).toEqual([true, true, false, false, false]);
  });
});

describe("savedSentenceHref and parseSavedSentenceParams", () => {
  it("a version-less row keeps the old link", () => {
    expect(savedSentenceHref("vid-1", { segment_index: 4, start_sec: 12.5 })).toBe("/dictation/vid-1?segment=4");
  });

  it("a row with a version carries rev and its start time, rounded to 0.01s", () => {
    expect(savedSentenceHref("vid-1", { segment_index: 4, transcript_id: "rev-a", start_sec: 12.3456 })).toBe(
      "/dictation/vid-1?segment=4&rev=rev-a&t=12.35"
    );
    expect(savedSentenceHref("vid-1", { segment_index: 4, transcript_id: "rev-a", start_sec: null })).toBe("/dictation/vid-1?segment=4&rev=rev-a");
  });

  it("reads back what it writes", () => {
    expect(parseSavedSentenceParams("?segment=4&rev=rev-a&t=12.35")).toEqual({ segmentIndex: 4, transcriptId: "rev-a", startSec: 12.35 });
    expect(parseSavedSentenceParams("?segment=4")).toEqual({ segmentIndex: 4, transcriptId: null, startSec: null });
  });

  it("no segment, or a bad one: nothing; a bad t is ignored", () => {
    expect(parseSavedSentenceParams("?rev=a")).toBeNull();
    expect(parseSavedSentenceParams("?segment=-1")).toBeNull();
    expect(parseSavedSentenceParams("?segment=1.5")).toBeNull();
    expect(parseSavedSentenceParams("?segment=2&rev=a&t=soon")).toEqual({ segmentIndex: 2, transcriptId: "a", startSec: null });
  });
});
