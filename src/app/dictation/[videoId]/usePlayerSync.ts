"use client";

import { useEffect, useRef } from "react";
import { usePlayerStore } from "@/store/playerStore";
import type { useDictationSession } from "./useDictationSession";

type Session = ReturnType<typeof useDictationSession>;

/**
 * Keeps the YouTube player in step with the page: re-syncs it when the video is shown again after being
 * hidden, and applies the playback speed. Moved out of the practice page as it was
 * (.claude/practice-page-split-plan.md, step 3); the page calls it where these effects were, so they run
 * in the same order.
 */
export function usePlayerSync({
  showVideo,
  playbackRate,
  ytPlayerRef,
}: {
  showVideo: boolean;
  playbackRate: number;
  ytPlayerRef: Session["ytPlayerRef"];
}) {
  const previousShowVideoRef = useRef(showVideo);

  useEffect(() => {
    const wasShowingVideo = previousShowVideoRef.current;
    // Reads the store fresh at the moment showVideo actually flips, rather
    // than subscribing to playerStore.currentTimeSec/uxState (which would
    // re-run this effect on every ~200ms tick and risk seeking from a
    // value captured in an unrelated earlier render). The player itself is
    // the one continuously updating currentTimeSec while visible; this
    // effect only needs to (re)sync once, on a real hidden→shown edge.
    if (!wasShowingVideo && showVideo) {
      const live = usePlayerStore.getState();
      // Only re-sync a player that has actually played: before first
      // playback currentTimeSec is the 0:00 initialization default, and
      // seeking there would discard an armed resume target.
      if (live.status === "playing" || live.status === "paused" || live.status === "ended") {
        ytPlayerRef.current?.seekTo(live.currentTimeSec, live.status === "playing");
      }
    }
    previousShowVideoRef.current = showVideo;
  }, [showVideo, ytPlayerRef]);

  useEffect(() => {
    ytPlayerRef.current?.setPlaybackRate(playbackRate);
  }, [playbackRate, ytPlayerRef]);
}
