"use client";

import { useEffect, useRef, useState } from "react";
import { parseSavedSentenceParams, resolveSavedSentence } from "@/lib/savedSentence";
import type { useDictationSession } from "./useDictationSession";

type Session = ReturnType<typeof useDictationSession>;

/** How long "Saved from an earlier script version" stays up after a link opened a sentence found by time. */
export const EARLIER_VERSION_NOTICE_MS = 8000;

/**
 * The `?segment=` link (a saved sentence's link back to its video). Moved out of the practice page as it
 * was (.claude/practice-page-split-plan.md, step 3); the page calls it where this effect was, so it runs
 * in the same order.
 *
 * Since migration 051 the link may also carry `rev` (the version it was saved on) and `t` (its start time). When the
 * page shows another version, the sentence at that time opens instead of the number, and the returned
 * `earlierVersionNotice` says so for a few seconds (.claude/saved-items-script-version-plan.md §5).
 */
export function useSegmentDeepLink({
  resumeLoading,
  resumeState,
  uxState,
  segments,
  jumpToSegment,
}: Pick<Session, "resumeLoading" | "resumeState" | "uxState" | "segments" | "jumpToSegment">) {
  const [earlierVersionNotice, setEarlierVersionNotice] = useState(false);

  // ---- Deep-link jump: "?segment=" opens the video directly at a bookmarked
  // sentence. Resume-from-last-position takes priority if both apply, and we
  // wait for the resume check to finish first to avoid racing it.
  const segmentJumpAppliedRef = useRef(false);
  useEffect(() => {
    if (segmentJumpAppliedRef.current) return;
    if (resumeLoading || resumeState) return;
    if (uxState !== "transcript_ready" && uxState !== "paused_waiting_input" && uxState !== "playing") return;
    if (segments.length === 0) return;
    const ref = parseSavedSentenceParams(window.location.search);
    if (!ref) return;
    const shown = resolveSavedSentence(segments, ref);
    if (!shown) return;
    segmentJumpAppliedRef.current = true;
    jumpToSegment(shown.index);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- once, in response to the link being applied
    if (shown.match === "time") setEarlierVersionNotice(true);
  }, [resumeLoading, resumeState, uxState, segments, jumpToSegment]);

  useEffect(() => {
    if (!earlierVersionNotice) return;
    const timer = window.setTimeout(() => setEarlierVersionNotice(false), EARLIER_VERSION_NOTICE_MS);
    return () => window.clearTimeout(timer);
  }, [earlierVersionNotice]);

  return { earlierVersionNotice };
}
