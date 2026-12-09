/**
 * Where a saved word or bookmark's sentence is in the script on screen (.claude/saved-items-script-version-plan.md §5).
 *
 * A saved row keeps a sentence number (`segment_index`), and since migration 051 the script version it belongs to
 * (`transcript_id`) and the sentence's start time. The practice page shows one version: the active round's, or the
 * current one. When that is another version, the number can mean another sentence, so a saved sentence is found by:
 *   same      the version on screen: its number;
 *   text      its saved text is one sentence's text (at its number, or at exactly one other);
 *   time      another version (or an old row whose text is gone): the sentence playing at the saved start time
 *             (the audio is the same video);
 *   number    version unknown, and no text match or no time: its number, as before 051.
 * Only "time" is worth telling the learner about: "same" and "text" are the saved sentence itself, and "number" is
 * what the app always did.
 */

export type SavedSentenceMatch = "same" | "text" | "time" | "number";

export interface ShownSentence {
  /** The sentence's number in the version on screen. */
  index: number;
  match: SavedSentenceMatch;
}

/** The part of a script sentence this needs (TranscriptSegment fits). */
export interface ScriptSentence {
  segmentIndex: number;
  start: number;
  end: number;
  text: string;
  transcript_id: string;
}

export interface SavedSentenceRef {
  segmentIndex: number;
  transcriptId?: string | null;
  startSec?: number | null;
  /** The saved copy of the sentence, when there is one (cards have it; a link doesn't). */
  text?: string | null;
}

/**
 * A saved sentence starts at its start time; listening a moment later lands inside it even when the new version's
 * boundary moved slightly (a regeneration's timings differ by a fraction of a second).
 */
export const SAVED_SENTENCE_PROBE_SEC = 0.3;

const normalize = (text: string) => text.trim().replace(/\s+/g, " ").toLowerCase();

function byTime(sentences: ScriptSentence[], startSec: number): ScriptSentence {
  const probe = startSec + SAVED_SENTENCE_PROBE_SEC;
  return (
    sentences.find((s) => s.start <= probe && probe < s.end) ??
    sentences.find((s) => s.start >= startSec) ??
    sentences[sentences.length - 1]
  );
}

/** Where `ref` is on screen; null when there is no script yet, or nothing at its number to fall back to. */
export function resolveSavedSentence(sentences: ScriptSentence[], ref: SavedSentenceRef): ShownSentence | null {
  if (sentences.length === 0) return null;
  const shownVersion = sentences[0].transcript_id;
  const atNumber = sentences.find((s) => s.segmentIndex === ref.segmentIndex);

  if (ref.transcriptId && ref.transcriptId === shownVersion) {
    return atNumber ? { index: ref.segmentIndex, match: "same" } : null;
  }

  const saved = ref.text ? normalize(ref.text) : "";
  if (saved) {
    if (atNumber && normalize(atNumber.text) === saved) return { index: ref.segmentIndex, match: "text" };
    const same = sentences.filter((s) => normalize(s.text) === saved);
    if (same.length === 1) return { index: same[0].segmentIndex, match: "text" };
  }

  // Another version, or (version unknown) a saved text the script no longer has at its number: by time, when known.
  // Bookmarks have always kept their start time, so this also finds old bookmarks after a regeneration.
  if ((ref.transcriptId || saved) && typeof ref.startSec === "number" && Number.isFinite(ref.startSec)) {
    return { index: byTime(sentences, ref.startSec).segmentIndex, match: "time" };
  }

  return atNumber ? { index: ref.segmentIndex, match: "number" } : null;
}

/** A saved row in the shape `resolveSavedSentence` takes. */
export function savedSentenceRef(item: {
  segment_index: number;
  transcript_id?: string | null;
  start_sec?: number | null;
  sentence_text?: string | null;
  sentence_context?: string | null;
}): SavedSentenceRef {
  return {
    segmentIndex: item.segment_index,
    transcriptId: item.transcript_id ?? null,
    startSec: item.start_sec ?? null,
    text: item.sentence_text ?? item.sentence_context ?? null,
  };
}

/** A saved row, with where it is on screen. `shownIndex` falls back to its own number (today's behaviour). */
export type WithShownSentence<T> = T & { shownIndex: number; shownMatch: SavedSentenceMatch | null };

export function withShownSentence<
  T extends { segment_index: number; transcript_id?: string | null; start_sec?: number | null; sentence_text?: string | null; sentence_context?: string | null },
>(items: T[], sentences: ScriptSentence[]): WithShownSentence<T>[] {
  return items.map((item) => {
    const shown = resolveSavedSentence(sentences, savedSentenceRef(item));
    return { ...item, shownIndex: shown?.index ?? item.segment_index, shownMatch: shown?.match ?? null };
  });
}

/** Whether a resolved saved sentence is the saved sentence itself (not a sentence at the same time, or a guess). */
export const isSameSentence = (match: SavedSentenceMatch | null | undefined) => match === "same" || match === "text";

/**
 * The link back to a saved sentence: `?segment=N`, plus `rev` (its version) and `t` (its start time) when the version
 * is known, so the practice page can find it in another version. A version-less row keeps the old link.
 */
export function savedSentenceHref(
  videoId: string,
  item: { segment_index: number; transcript_id?: string | null; start_sec?: number | null }
): string {
  const params = new URLSearchParams({ segment: String(item.segment_index) });
  if (item.transcript_id) {
    params.set("rev", item.transcript_id);
    if (typeof item.start_sec === "number" && Number.isFinite(item.start_sec)) {
      params.set("t", String(Math.round(item.start_sec * 100) / 100));
    }
  }
  return `/dictation/${videoId}?${params.toString()}`;
}

/** Reads a saved-sentence link's `segment`, `rev` and `t` (`useSegmentDeepLink`). Null when `segment` is missing or bad. */
export function parseSavedSentenceParams(search: string): SavedSentenceRef | null {
  const params = new URLSearchParams(search);
  const raw = params.get("segment");
  if (!raw) return null;
  const segmentIndex = Number(raw);
  if (!Number.isInteger(segmentIndex) || segmentIndex < 0) return null;
  const t = params.get("t");
  const startSec = t === null || t.trim() === "" ? null : Number(t);
  return {
    segmentIndex,
    transcriptId: params.get("rev") || null,
    startSec: startSec !== null && Number.isFinite(startSec) ? startSec : null,
  };
}

/** The fields `withShownSentence` adds, optional so a row that wasn't resolved still type-checks (and keeps today's behaviour). */
export interface ShownSentenceFields {
  shownIndex?: number;
  shownMatch?: SavedSentenceMatch | null;
}

/** Where to show and jump to a saved row: the resolved sentence, or its own number when it wasn't resolved. */
export const shownIndexOf = (item: { segment_index: number } & ShownSentenceFields) => item.shownIndex ?? item.segment_index;

/**
 * The on-screen sentence that IS the saved one, for per-sentence data (its translation, its highlights); undefined when
 * the row was found only by time or by number, where that data would belong to another sentence.
 */
export function sameSentenceIndexOf(item: { segment_index: number } & ShownSentenceFields): number | undefined {
  if (item.shownMatch === undefined) return item.segment_index;
  return isSameSentence(item.shownMatch) ? item.shownIndex : undefined;
}

/** "Saved from an earlier script version": only when the row was found by time in a version it wasn't saved on. */
export const isFromEarlierVersion = (item: ShownSentenceFields) => item.shownMatch === "time";
