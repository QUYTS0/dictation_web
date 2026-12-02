"use client";

import { Suspense, useMemo } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { clsx } from "clsx";
import { History as ClockIcon, PlayCircle } from "lucide-react";
import { PageTransition } from "@/components/PageTransition";
import AppFooter from "@/components/AppFooter";
import { useAuth } from "@/context/auth";
import { PAGE_PADDING_CLASS, PAGE_WIDTH_CLASS } from "@/lib/layout/pageWidth";
import { useScrollRestoration } from "@/hooks/useScrollRestoration";
import { usePersistedViewState } from "@/hooks/usePersistedViewState";
import { useDashboardSummaryQuery } from "@/lib/queries/dashboard";
import { useHistoryMistakesQuery } from "@/lib/queries/historyMistakes";
import { useHistoryVideosQuery } from "@/lib/queries/historySessions";
import { HistoryVideoCard } from "@/components/history/HistoryVideoCard";
import { ERROR_TYPE_OPTIONS, errorTypeLabel } from "@/lib/constants/errorTypes";
import { formatDurationSeconds } from "@/lib/utils/time";

/** usePersistedViewState reads useSearchParams(), which opts this
 *  otherwise-static route into needing a Suspense boundary at build time —
 *  see the default export below. */
function HistoryPageContent() {
  const { user, loading, openAuthModal } = useAuth();
  const userId = user?.id;
  const pathname = usePathname();

  // Shared with the Dashboard page — same query key, same cache entry.
  const summaryQuery = useDashboardSummaryQuery(userId);
  const dashboardData = summaryQuery.data;

  const [filters, updateFilters, viewStateHydrated] = usePersistedViewState("history-viewstate", userId, {
    videoId: "",
    errorType: "",
    dateFrom: "",
    dateTo: "",
  });
  // One entry per studied video, grouped and paginated on the server.
  const videosQuery = useHistoryVideosQuery(userId);
  const videos = useMemo(() => videosQuery.data?.pages.flatMap((page) => page.items) ?? [], [videosQuery.data]);
  const videosTotal = videosQuery.data?.pages[0]?.total ?? 0;

  const mistakesQuery = useHistoryMistakesQuery(userId, filters);
  const mistakes = useMemo(() => mistakesQuery.data?.pages.flatMap((page) => page.items) ?? [], [mistakesQuery.data]);
  const mistakesTotal = mistakesQuery.data?.pages[0]?.total ?? 0;

  // Scroll restoration waits until the persisted filters are applied and the
  // (non-placeholder) first pages are on screen.
  const viewStateApplied = viewStateHydrated && !mistakesQuery.isPlaceholderData && !videosQuery.isPlaceholderData;
  useScrollRestoration(pathname, userId, viewStateApplied && !videosQuery.isLoading && !mistakesQuery.isLoading);

  const videoOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const item of videos) map.set(item.videoId, item.title ?? item.videoId);
    for (const item of mistakes) {
      if (!map.has(item.videoId)) map.set(item.videoId, item.videoTitle ?? item.videoId);
    }
    return [...map.entries()];
  }, [videos, mistakes]);

  return (
    <div className="relative flex w-full flex-1 flex-col overflow-x-clip bg-page font-sans text-ink antialiased">

      <div className="relative z-10 flex flex-1 flex-col">
        <main
          className={clsx(
            "mx-auto flex w-full flex-1 flex-col gap-8 py-8",
            PAGE_WIDTH_CLASS.narrow,
            PAGE_PADDING_CLASS.narrow
          )}
        >
          {loading ? (
            <p className="text-sm text-muted">Loading…</p>
          ) : !user ? (
            <section className="rounded-2xl border border-line bg-white p-8 shadow-xs">
              <h1 className="text-2xl font-semibold tracking-tight text-ink">Practice History</h1>
              <p className="mt-2 text-sm text-muted">Sign in to track your dictation sessions and progress.</p>
              <button
                onClick={openAuthModal}
                className="tap mt-4 rounded-xl bg-primary-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-primary-700"
              >
                Sign in
              </button>
            </section>
          ) : (
            <>
              <section className="flex flex-col items-start justify-between gap-6 border-b border-line pb-6 md:flex-row md:items-end">
                <div>
                  <h1 className="mb-1 text-2xl font-semibold tracking-tight text-ink">Practice History</h1>
                  <p className="text-sm text-muted">Every video you have studied, across Dictation, Listening and Shadowing.</p>
                </div>
                <div className="flex w-full gap-4 md:w-auto">
                  <div className="flex flex-1 items-center gap-3 rounded-2xl border border-line bg-white p-3 px-5 shadow-sm md:flex-initial">
                    <ClockIcon className="text-primary-500" size={20} />
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wide text-muted">Est. active time</p>
                      <p className="text-lg font-black leading-none text-ink">
                        {dashboardData && dashboardData.activeTime.activeSec > 0 ? formatDurationSeconds(dashboardData.activeTime.activeSec) : "—"}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-1 items-center gap-3 rounded-2xl border border-line bg-white p-3 px-5 shadow-sm md:flex-initial">
                    <PlayCircle className="text-emerald-500" size={20} />
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-wide text-muted">Completed videos</p>
                      <p className="text-lg font-black leading-none text-ink">{dashboardData ? dashboardData.completedVideos : "—"}</p>
                    </div>
                  </div>
                </div>
              </section>

              <section className="flex flex-col gap-4" aria-labelledby="videos-heading">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 id="videos-heading" className="text-xl font-semibold tracking-tight text-ink">
                    Videos you studied
                  </h2>
                  {videosTotal > 0 && <span className="text-xs text-muted">{videosTotal} video{videosTotal === 1 ? "" : "s"}</span>}
                </div>
                {videosQuery.isError && !videosQuery.data ? (
                  <p className="text-sm text-red-600">
                    Failed to load your history.{" "}
                    <button type="button" onClick={() => videosQuery.refetch()} className="tap font-semibold underline hover:text-red-700">
                      Retry
                    </button>
                  </p>
                ) : !videosQuery.data ? (
                  <p className="text-sm text-muted">Loading history…</p>
                ) : videos.length === 0 ? (
                  <div className="rounded-2xl border border-line bg-white p-4 text-sm text-muted shadow-xs">
                    No practice yet. Videos you add appear here once you start studying them.
                  </div>
                ) : (
                  <div className={clsx("flex flex-col gap-4", videosQuery.isFetching && "opacity-90")} data-testid="history-videos">
                    {videos.map((item) => (
                      <HistoryVideoCard key={item.videoId} userId={user.id} video={item} />
                    ))}
                  </div>
                )}
                {videosQuery.hasNextPage && (
                  <button
                    onClick={() => videosQuery.fetchNextPage()}
                    disabled={videosQuery.isFetchingNextPage}
                    className="tap self-center rounded-xl border border-line bg-white px-4 py-2 text-sm font-semibold text-muted shadow-sm transition-colors hover:bg-surface disabled:opacity-50"
                  >
                    {videosQuery.isFetchingNextPage ? "Loading…" : "Load more"}
                  </button>
                )}
              </section>

              <section className="flex flex-col gap-4 border-t border-line pt-6 pb-12">
                <div>
                  <h2 className="mb-1 text-xl font-semibold tracking-tight text-ink">Mistakes</h2>
                  <p className="text-sm text-muted">
                    Revisit past mistakes across every session, filtered by video, date, or error type.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-white p-3 shadow-sm">
                  <select
                    value={filters.videoId}
                    onChange={(e) => updateFilters({ videoId: e.target.value })}
                    className="rounded-lg border border-line bg-white px-2 py-1.5 text-xs font-medium text-ink outline-none pointer-coarse:h-10"
                    aria-label="Filter by video"
                  >
                    <option value="">All videos</option>
                    {videoOptions.map(([id, title]) => (
                      <option key={id} value={id}>
                        {title}
                      </option>
                    ))}
                  </select>
                  <select
                    value={filters.errorType}
                    onChange={(e) => updateFilters({ errorType: e.target.value })}
                    className="rounded-lg border border-line bg-white px-2 py-1.5 text-xs font-medium text-ink outline-none pointer-coarse:h-10"
                    aria-label="Filter by error type"
                  >
                    <option value="">All error types</option>
                    {ERROR_TYPE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                  <label className="flex items-center gap-1.5 text-xs font-medium text-muted">
                    From
                    <input
                      type="date"
                      value={filters.dateFrom}
                      onChange={(e) => updateFilters({ dateFrom: e.target.value })}
                      className="rounded-lg border border-line bg-white px-2 py-1.5 text-xs text-ink outline-none pointer-coarse:h-10"
                      aria-label="From date"
                    />
                  </label>
                  <label className="flex items-center gap-1.5 text-xs font-medium text-muted">
                    To
                    <input
                      type="date"
                      value={filters.dateTo}
                      onChange={(e) => updateFilters({ dateTo: e.target.value })}
                      className="rounded-lg border border-line bg-white px-2 py-1.5 text-xs text-ink outline-none pointer-coarse:h-10"
                      aria-label="To date"
                    />
                  </label>
                  {mistakesTotal > 0 && (
                    <span className="ml-auto text-xs text-muted">{mistakesTotal} mistake{mistakesTotal !== 1 ? "s" : ""}</span>
                  )}
                </div>

                {mistakesQuery.isError ? (
                  <p className="text-sm text-red-600">
                    Failed to load mistakes.{" "}
                    <button
                      type="button"
                      onClick={() => mistakesQuery.refetch()}
                      className="tap font-semibold underline hover:text-red-700"
                    >
                      Retry
                    </button>
                  </p>
                ) : mistakes.length === 0 && !mistakesQuery.isLoading ? (
                  <div className="rounded-2xl border border-line bg-white p-4 text-sm text-muted shadow-sm">
                    No mistakes match these filters.
                  </div>
                ) : (
                  <div className="flex flex-col gap-2">
                    {mistakes.map((item) => (
                      <div
                        key={item.id}
                        className="rounded-xl border border-line bg-white p-3 shadow-sm"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <Link
                            href={`/dictation/${item.videoId}`}
                            className="tap text-xs font-semibold text-primary-600 hover:underline"
                          >
                            {item.videoTitle ?? item.videoId}
                          </Link>
                          <div className="flex items-center gap-2">
                            <span className="rounded-full bg-surface px-2 py-0.5 text-[10px] font-medium text-muted">
                              {errorTypeLabel(item.errorType)}
                            </span>
                            <span className="text-[11px] text-muted">
                              {new Date(item.createdAt).toLocaleDateString()}
                            </span>
                          </div>
                        </div>
                        <p className="mt-1 text-xs text-muted">Sentence {item.segmentIndex + 1}</p>
                        <p className="text-sm text-ink">{item.expectedText}</p>
                        <p className="text-xs text-red-500">
                          You typed: {item.userText || <span className="italic text-muted">nothing</span>}
                        </p>
                      </div>
                    ))}
                  </div>
                )}

                {mistakesQuery.hasNextPage && (
                  <button
                    onClick={() => mistakesQuery.fetchNextPage()}
                    disabled={mistakesQuery.isFetchingNextPage}
                    className="tap self-center rounded-xl border border-line bg-white px-4 py-2 text-sm font-semibold text-muted shadow-sm transition-colors hover:bg-surface disabled:opacity-50"
                  >
                    {mistakesQuery.isFetchingNextPage ? "Loading…" : "Load more"}
                  </button>
                )}
              </section>
            </>
          )}
        </main>
        <AppFooter />
      </div>
    </div>
  );
}

function HistoryPageFallback() {
  return (
    <div className="relative flex w-full flex-1 flex-col overflow-x-clip bg-page font-sans text-ink antialiased">
      <div className="relative z-10 flex flex-1 flex-col">
        <main
          className={clsx(
            "mx-auto flex w-full flex-1 flex-col gap-8 py-8",
            PAGE_WIDTH_CLASS.narrow,
            PAGE_PADDING_CLASS.narrow
          )}
        >
          <p className="text-sm text-muted">Loading…</p>
        </main>
      </div>
    </div>
  );
}

export default function HistoryPage() {
  return (
    <PageTransition>
      <Suspense fallback={<HistoryPageFallback />}>
        <HistoryPageContent />
      </Suspense>
    </PageTransition>
  );
}
