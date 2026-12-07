"use client";

import { useCallback, useEffect, useState } from "react";

/**
 * Whether the page is fullscreen, kept in step with the browser (Esc leaves fullscreen without the button),
 * and the header button's toggle. Moved out of the practice page as it was
 * (.claude/practice-page-split-plan.md, step 3).
 */
export function useFullscreen() {
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    const handleFullscreenChange = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", handleFullscreenChange);
    return () => document.removeEventListener("fullscreenchange", handleFullscreenChange);
  }, []);

  const handleToggleFullscreen = useCallback(() => {
    if (document.fullscreenElement) {
      void document.exitFullscreen();
    } else {
      void document.documentElement.requestFullscreen().catch(() => {});
    }
  }, []);

  return { isFullscreen, handleToggleFullscreen };
}
