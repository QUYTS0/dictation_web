import type { createClient } from "@/lib/supabase/server";

type Supabase = Awaited<ReturnType<typeof createClient>>;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export type SaveVersion =
  | { ok: true; version: { transcriptId: string; startSec: number } | null }
  | { ok: false; status: 400 | 500; error: string };

/**
 * The script version a saved word or bookmark belongs to (migration 051, .claude/saved-items-script-version-plan.md §4).
 * Saves made without `transcriptId` (an old tab) stay version-less, as before: `version: null`. Otherwise the id must be
 * a version of this video with a sentence at `segmentIndex`. The sentence's start time comes from the database, not
 * from the client.
 */
export async function resolveSaveVersion(
  supabase: Supabase,
  videoId: string,
  segmentIndex: number,
  transcriptId: unknown
): Promise<SaveVersion> {
  if (transcriptId === undefined || transcriptId === null) return { ok: true, version: null };
  if (typeof transcriptId !== "string" || !UUID.test(transcriptId)) {
    return { ok: false, status: 400, error: "transcriptId must be a script version id" };
  }
  const { data, error } = await supabase
    .from("transcript_segments")
    .select("start_sec, transcripts!inner(youtube_video_id)")
    .eq("transcript_id", transcriptId)
    .eq("segment_index", segmentIndex)
    .eq("transcripts.youtube_video_id", videoId)
    .maybeSingle();
  if (error) {
    console.error("[saved items] script version lookup error:", error);
    return { ok: false, status: 500, error: "Failed to check the script version" };
  }
  if (!data) {
    return { ok: false, status: 400, error: "That script version has no such sentence for this video" };
  }
  return { ok: true, version: { transcriptId, startSec: Number((data as { start_sec: number | string }).start_sec) } };
}
