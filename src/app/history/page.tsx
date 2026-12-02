"use client";

import { Suspense, useMemo, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { clsx } from "clsx";
import { AlertCircle, History as ClockIcon, Play, PlayCircle } from "lucide-react";
import { PageTransition } from "@/components/PageTransition";
import AppFooter from "@/components/AppFooter";
import { Badge } from "@/components/Badge";
import { CardHeading } from "@/components/CardHeading";
import { PageHeading } from "@/components/PageHeading";
import { useAuth } from "@/context/auth";
import { PAGE_PADDING_CLASS, PAGE_WIDTH_CLASS } from "@/lib/layout/pageWidth";
import { useScrollRestoration } from "@/hooks/useScrollRestoration";
import { usePersistedViewState } from "@/hooks/usePersistedViewState";
import { useDashboardSummaryQuery } from "@/lib/queries/dashboard";
import { useHistoryMistakesQuery } from "@/lib/queries/historyMistakes";
import { useHistoryVideosQuery } from "@/lib/queries/historySessions";
import { HistoryVideoCard, HistoryVideoCardSkeleton } from "@/components/history/HistoryVideoCard";
import { Skeleton, SkeletonLine } from "@/components/Skeleton";
import { useReveal } from "@/hooks/useReveal";
import { ERROR_TYPE_OPTIONS, errorTypeLabel } from "@/lib/constants/errorTypes";
import { formatDurationSeconds, formatShortDate } from "@/lib/utils/time";

const SUB = "Every video you have studied, across Dictation, Listening and Shadowing.";

type HistoryFilters = { videoId: string; errorType: string; dateFrom: string; dateTo: string };
const NO_FILTERS: HistoryFilters = { videoId: "", errorType: "", dateFrom: "", dateTo: "" };

/** The page around its content: also the first HTML's and the sign-in wait's, so nothing moves when the content comes. */
function HistoryShell({ children }: { children: ReactNode }) {
  return (
    <div className="relative flex w-full flex-1 flex-col overflow-x-clip bg-page font-sans text-ink antialiased">
      <div className="relative z-10 flex flex-1 flex-col">
        <main className={clsx("mx-auto flex w-full flex-1 flex-col gap-8 py-8", PAGE_WIDTH_CLASS.narrow, PAGE_PADDING_CLASS.narrow)}>{children}</main>
        <AppFooter />
      </div>
    </div>
  );
}

/** The title and the two totals ("—" until the Dashboard summary is in). */
function HistoryHeader({ summary }: { summary: ReturnType<typeof useDashboardSummaryQuery>["data"] }) {
  return (
    <section className="flex flex-col items-start justify-between gap-6 border-b border-line pb-6 md:flex-row md:items-end">
      <PageHeading title="Practice History" sub={SUB} />
      <div className="flex w-full gap-4 md:w-auto">
        <div className="flex flex-1 items-center gap-3 rounded-2xl border border-line bg-white p-3 px-5 shadow-sm md:flex-initial">
          <ClockIcon className="text-primary-500" size={20} />
          <div>
            <p className="whitespace-nowrap text-xs font-semibold text-muted">Est. active time</p>
            <p className="text-lg font-black leading-none text-ink">
              {summary && summary.activeTime.activeSec > 0 ? formatDurationSeconds(summary.activeTime.activeSec) : "—"}
            </p>
          </div>
        </div>
        <div className="flex flex-1 items-center gap-3 rounded-2xl border border-line bg-white p-3 px-5 shadow-sm md:flex-initial">
          <PlayCircle className="text-success-ink" size={20} />
          <div>
            <p className="whitespace-nowrap text-xs font-semibold text-muted">Completed videos</p>
            <p className="text-lg font-black leading-none text-ink">{summary ? summary.completedVideos : "—"}</p>
          </div>
        </div>
      </div>
    </section>
  );
}

function VideosHeading({ total }: { total: number }) {
  return (
    <CardHeading
      id="videos-heading"
      icon={Play}
      title="Videos you studied"
      action={total > 0 ? <span className="text-sm tabular-nums text-muted">{total} video{total === 1 ? "" : "s"}</span> : undefined}
    />
  );
}

function MistakesHeading() {
  return (
    <CardHeading
      id="mistakes-heading"
      icon={AlertCircle}
      tone="danger"
      title="Mistakes"
      sub="Revisit past mistakes across every session, filtered by video, date, or error type."
    />
  );
}

/** The mistakes' filters (no `onChange` in the first HTML: they work once the page is live). */
function MistakeFilters({
  filters,
  videoOptions,
  total,
  onChange,
}: {
  filters: HistoryFilters;
  videoOptions: Array<[string, string]>;
  total: number;
  onChange?: (patch: Partial<HistoryFilters>) => void;
}) {
  const disabled = !onChange;
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-white p-3 shadow-sm">
      <select
        value={filters.videoId}
        disabled={disabled}
        onChange={(e) => onChange?.({ videoId: e.target.value })}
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
        disabled={disabled}
        onChange={(e) => onChange?.({ errorType: e.target.value })}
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
          disabled={disabled}
          onChange={(e) => onChange?.({ dateFrom: e.target.value })}
          className="rounded-lg border border-line bg-white px-2 py-1.5 text-xs text-ink outline-none pointer-coarse:h-10"
          aria-label="From date"
        />
      </label>
      <label className="flex items-center gap-1.5 text-xs font-medium text-muted">
        To
        <input
          type="date"
          value={filters.dateTo}
          disabled={disabled}
          onChange={(e) => onChange?.({ dateTo: e.target.value })}
          className="rounded-lg border border-line bg-white px-2 py-1.5 text-xs text-ink outline-none pointer-coarse:h-10"
          aria-label="To date"
        />
      </label>
      {total > 0 && <span className="ml-auto text-sm tabular-nums text-muted">{total} mistake{total !== 1 ? "s" : ""}</span>}
    </div>
  );
}

/** Three video cards while the list loads (.claude/tabs-polish-plan.md, 2a; phase 4 replaces the list). */
function VideosSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading your history" className="flex flex-col gap-4">
      {[0, 1, 2].map((i) => (
        <HistoryVideoCardSkeleton key={i} />
      ))}
    </div>
  );
}

/** Four mistakes while they load: title, type and date; sentence number; the sentence; what was typed. */
function MistakesSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading mistakes" className="flex flex-col gap-2">
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="rounded-xl border border-line bg-white p-3 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <SkeletonLine height="h-5" width="w-40" />
            <div className="flex items-center gap-2">
              <Skeleton className="h-5 w-20 rounded-full" />
              <SkeletonLine height="h-4" width="w-16" />
            </div>
          </div>
          <SkeletonLine height="h-4" width="w-20" className="mt-1" />
          <SkeletonLine height="h-5" width="w-11/12" />
          <SkeletonLine height="h-5" width="w-3/4" />
        </div>
      ))}
    </div>
  );
}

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

  // Nothing yet (signing in, or the first request): each list's placeholder, then it fades in over it.
  const revealVideos = useReveal(!videosQuery.data);
  const revealMistakes = useReveal(!mistakesQuery.data);

  const videoOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const item of videos) map.set(item.videoId, item.title ?? item.videoId);
    for (const item of mistakes) {
      if (!map.has(item.videoId)) map.set(item.videoId, item.videoTitle ?? item.videoId);
    }
    return [...map.entries()];
  }, [videos, mistakes]);

  return (
    <HistoryShell>
      {!loading && !user ? (
        <section className="rounded-2xl border border-line bg-white p-8 shadow-xs">
          <PageHeading title="Practice History" sub="Sign in to track your dictation sessions and progress." />
          <button
            onClick={openAuthModal}
            className="tap mt-4 rounded-xl bg-primary-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-primary-700"
          >
            Sign in
          </button>
        </section>
      ) : (
        <>
          <HistoryHeader summary={dashboardData} />

          <section className="flex flex-col gap-4" aria-labelledby="videos-heading">
            <VideosHeading total={videosTotal} />
            <div className={revealVideos}>
              {videosQuery.isError && !videosQuery.data ? (
                <p className="text-sm text-danger-ink">
                  Failed to load your history.{" "}
                  <button type="button" onClick={() => videosQuery.refetch()} className="tap font-semibold underline hover:text-ink">
                    Retry
                  </button>
                </p>
              ) : !videosQuery.data ? (
                <VideosSkeleton />
              ) : videos.length === 0 ? (
                <div className="rounded-2xl border border-line bg-white p-4 text-sm text-muted shadow-xs">
                  No practice yet. Videos you add appear here once you start studying them.
                </div>
              ) : (
                <div className={clsx("flex flex-col gap-4", videosQuery.isFetching && "opacity-90")} data-testid="history-videos">
                  {videos.map((item) => (
                    <HistoryVideoCard key={item.videoId} userId={userId ?? ""} video={item} />
                  ))}
                </div>
              )}
            </div>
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

          <section className="flex flex-col gap-4 border-t border-line pt-6 pb-12" aria-labelledby="mistakes-heading">
            <MistakesHeading />
            <MistakeFilters filters={filters} videoOptions={videoOptions} total={mistakesTotal} onChange={updateFilters} />

            <div className={revealMistakes}>
              {mistakesQuery.isError ? (
                <p className="text-sm text-danger-ink">
                  Failed to load mistakes.{" "}
                  <button type="button" onClick={() => mistakesQuery.refetch()} className="tap font-semibold underline hover:text-ink">
                    Retry
                  </button>
                </p>
              ) : !mistakesQuery.data ? (
                <MistakesSkeleton />
              ) : mistakes.length === 0 ? (
                <div className="rounded-2xl border border-line bg-white p-4 text-sm text-muted shadow-sm">No mistakes match these filters.</div>
              ) : (
                <div className="flex flex-col gap-2">
                  {mistakes.map((item) => (
                    <div key={item.id} className="rounded-xl border border-line bg-white p-3 shadow-sm">
                      <div className="flex items-center justify-between gap-2">
                        <Link href={`/dictation/${item.videoId}`} className="tap text-sm font-semibold text-primary-600 hover:underline">
                          {item.videoTitle ?? item.videoId}
                        </Link>
                        <div className="flex items-center gap-2">
                          <Badge>{errorTypeLabel(item.errorType)}</Badge>
                          <span className="whitespace-nowrap text-xs text-muted">{formatShortDate(item.createdAt)}</span>
                        </div>
                      </div>
                      <p className="mt-1 text-xs text-muted">Sentence {item.segmentIndex + 1}</p>
                      <p className="text-sm text-ink">{item.expectedText}</p>
                      <p className="text-sm text-danger-ink">
                        You typed: {item.userText || <span className="italic text-muted">nothing</span>}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>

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
    </HistoryShell>
  );
}

/** The first HTML (before the view state is read): the page's layout with the lists' placeholders. */
function HistoryPageFallback() {
  return (
    <HistoryShell>
      <HistoryHeader summary={undefined} />
      <section className="flex flex-col gap-4" aria-labelledby="videos-heading">
        <VideosHeading total={0} />
        <VideosSkeleton />
      </section>
      <section className="flex flex-col gap-4 border-t border-line pt-6 pb-12" aria-labelledby="mistakes-heading">
        <MistakesHeading />
        <MistakeFilters filters={NO_FILTERS} videoOptions={[]} total={0} />
        <MistakesSkeleton />
      </section>
    </HistoryShell>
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
