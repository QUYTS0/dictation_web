"use client";

import { EyeOff } from "lucide-react";
import { usePlayerStore } from "@/store/playerStore";
import { formatClockTime } from "../helpers";

/**
 * What covers the video while "Hide video" is on: the box keeps its 16:9
 * size, so nothing on the page moves when the setting changes, and the
 * player keeps playing, unseen, underneath.
 */
export function HiddenVideoCover({ onShowVideo }: { onShowVideo?: () => void }) {
  const current = usePlayerStore((s) => s.currentTimeSec);
  const duration = usePlayerStore((s) => s.durationSec);
  return (
    <div data-testid="hidden-video-cover" className="absolute inset-0 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
      <div className="flex flex-col items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-3 text-center">
        <p className="flex items-center gap-1.5 text-xs font-semibold text-white/85">
          <EyeOff size={14} aria-hidden="true" className="shrink-0" />
          <span>
            Video hidden
            <span className="tabular-nums">
              {" · "}
              {formatClockTime(current)}
              {duration > 0 && ` / ${formatClockTime(duration)}`}
            </span>
          </span>
        </p>
        {onShowVideo && (
          <button
            type="button"
            onClick={onShowVideo}
            className="tap h-8 rounded-lg border border-white/20 bg-white/10 px-3 text-xs font-semibold text-white/85 transition-colors hover:bg-white/20 hover:text-white"
          >
            Show video
          </button>
        )}
      </div>
    </div>
  );
}
