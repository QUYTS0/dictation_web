"use client";

import { useEffect, useRef } from "react";
import type { useDictationSession } from "./useDictationSession";

type Session = ReturnType<typeof useDictationSession>;

/**
 * The `?segment=` link (a saved sentence's link back to its video). Moved out of the practice page as it
 * was (.claude/practice-page-split-plan.md, step 3); the page calls it where this effect was, so it runs
 * in the same order.
 */
export function useSegmentDeepLink({
  resumeLoading,
  resumeState,
  uxState,
  segments,
  jumpToSegment,
}: Pick<Session, "resumeLoading" | "resumeState" | "uxState" | "segments" | "jumpToSegment">) {
  // ---- Deep-link jump: "?segment=" opens the video directly at a bookmarked
  // sentence. Resume-from-last-position takes priority if both apply, and we
  // wait for the resume check to finish first to avoid racing it.
  const segmentJumpAppliedRef = useRef(false);
  useEffect(() => {
    if (segmentJumpAppliedRef.current) return;
    if (resumeLoading || resumeState) return;
    if (uxState !== "transcript_ready" && uxState !== "paused_waiting_input" && uxState !== "playing") return;
    if (segments.length === 0) return;
    const segmentParam = new URLSearchParams(window.location.search).get("segment");
    if (!segmentParam) return;
    const segIdx = Number(segmentParam);
    if (!Number.isInteger(segIdx) || segIdx < 0 || segIdx >= segments.length) return;
    segmentJumpAppliedRef.current = true;
    jumpToSegment(segIdx);
  }, [resumeLoading, resumeState, uxState, segments.length, jumpToSegment]);
}
