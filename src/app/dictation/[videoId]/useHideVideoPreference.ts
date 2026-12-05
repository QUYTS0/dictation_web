import { useEffect, useLayoutEffect, useState } from "react";
import { HIDE_VIDEO_STORAGE_KEY } from "./constants";

const useIsomorphicLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

/**
 * "Hide video" (Settings → Display): listen without the picture, which
 * stops a learner reading burned-in subtitles or lips. Remembered across
 * visits in localStorage, like the other player preferences.
 *
 * Read before the first paint (a layout effect), so the video doesn't
 * show for a moment before its cover.
 */
export function useHideVideoPreference() {
  const [hideVideo, setHideVideo] = useState(false);

  useIsomorphicLayoutEffect(() => {
    if (window.localStorage.getItem(HIDE_VIDEO_STORAGE_KEY) === "true") setHideVideo(true);
  }, []);

  const update = (value: boolean) => {
    setHideVideo(value);
    window.localStorage.setItem(HIDE_VIDEO_STORAGE_KEY, String(value));
  };

  return { hideVideo, setHideVideo: update };
}
