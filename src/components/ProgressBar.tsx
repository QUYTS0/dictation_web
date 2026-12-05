"use client";

import { clsx } from "clsx";

interface ProgressBarProps {
  currentIndex: number;
  totalSegments: number;
  accuracy: number;
}

export default function ProgressBar({
  currentIndex,
  totalSegments,
  accuracy,
}: ProgressBarProps) {
  const pct = totalSegments > 0 ? Math.round((currentIndex / totalSegments) * 100) : 0;

  return (
    <div className="flex flex-col gap-1">
      {/* Labels row */}
      <div className="flex justify-between text-xs font-medium text-slate-500">
        <span>
          Sentence {currentIndex + 1} / {totalSegments}
        </span>
        <span>
          Accuracy{" "}
          <span
            className={clsx(
              "font-bold",
              accuracy >= 80 ? "text-emerald-500" : accuracy >= 50 ? "text-amber-500" : "text-red-500"
            )}
          >
            {accuracy}%
          </span>
        </span>
      </div>

      {/* Progress track */}
      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
        <div
          className="h-full rounded-full bg-indigo-500 transition-all duration-500"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}
