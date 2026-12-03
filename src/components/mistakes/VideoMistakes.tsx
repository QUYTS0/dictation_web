"use client";

import { useMemo, useState } from "react";
import { AlertCircle } from "lucide-react";
import { CardHeading } from "@/components/CardHeading";
import { MistakeList, MistakeListSkeleton } from "@/components/mistakes/MistakeList";
import { useReveal } from "@/hooks/useReveal";
import { ERROR_TYPE_OPTIONS } from "@/lib/constants/errorTypes";
import { useHistoryMistakesQuery } from "@/lib/queries/historyMistakes";

/**
 * Every wrong answer in one video, across all its rounds, newest first
 * (.claude/tabs-polish-plan.md, 4b): the Mistakes page's list for one video,
 * with its type filter. On the report page, which is the video's history.
 */
export function VideoMistakes({ userId, videoId }: { userId: string; videoId: string }) {
  const [errorType, setErrorType] = useState("");
  const filters = useMemo(() => ({ videoId, errorType, dateFrom: "", dateTo: "" }), [videoId, errorType]);
  const query = useHistoryMistakesQuery(userId, filters);
  const items = useMemo(() => query.data?.pages.flatMap((p) => p.items ?? []) ?? [], [query.data]);
  const total = query.data?.pages[0]?.total ?? 0;
  const reveal = useReveal(!query.data);

  return (
    <section aria-labelledby="video-mistakes-heading" data-testid="video-mistakes" className="rounded-2xl border border-line bg-white p-5 shadow-xs">
      <CardHeading
        id="video-mistakes-heading"
        icon={AlertCircle}
        tone="danger"
        title="Mistakes in this video"
        sub={query.data ? `${total} ${errorType ? "of this type" : "across every round"}, newest first` : ""}
        className="mb-4"
        action={
          <select
            value={errorType}
            onChange={(e) => setErrorType(e.target.value)}
            aria-label="Filter by error type"
            className="h-10 min-w-0 rounded-lg border border-line bg-white px-3 text-sm text-ink outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-500/30"
          >
            <option value="">All types</option>
            {ERROR_TYPE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        }
      />
      <div className={reveal}>
        {query.isError && !query.data ? (
          <p className="text-sm text-danger-ink">
            Couldn&apos;t load this video&apos;s mistakes.{" "}
            <button type="button" onClick={() => query.refetch()} className="tap font-semibold underline hover:text-ink">
              Retry
            </button>
          </p>
        ) : !query.data ? (
          <MistakeListSkeleton count={2} label="Loading this video's mistakes" />
        ) : items.length === 0 ? (
          <p className="text-sm text-muted">{errorType ? "No mistakes of this type in this video." : "No mistakes in this video yet."}</p>
        ) : (
          <MistakeList items={items} showVideo={false} />
        )}
      </div>
      {query.hasNextPage && (
        <button
          type="button"
          onClick={() => query.fetchNextPage()}
          disabled={query.isFetchingNextPage}
          className="tap mt-3 rounded-xl border border-line bg-white px-4 py-2 text-sm font-semibold text-muted shadow-xs transition-colors hover:bg-surface disabled:opacity-50"
        >
          {query.isFetchingNextPage ? "Loading…" : "Load more"}
        </button>
      )}
    </section>
  );
}
