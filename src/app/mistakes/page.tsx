"use client";

import { Suspense, useMemo, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import clsx from "clsx";
import { ArrowLeft } from "lucide-react";
import { PageTransition } from "@/components/PageTransition";
import AppFooter from "@/components/AppFooter";
import { PageHeading } from "@/components/PageHeading";
import { MistakeList, MistakeListSkeleton } from "@/components/mistakes/MistakeList";
import { useAuth } from "@/context/auth";
import { usePersistedViewState } from "@/hooks/usePersistedViewState";
import { useReveal } from "@/hooks/useReveal";
import { useScrollRestoration } from "@/hooks/useScrollRestoration";
import { PAGE_PADDING_CLASS, PAGE_WIDTH_CLASS } from "@/lib/layout/pageWidth";
import { ERROR_TYPE_OPTIONS } from "@/lib/constants/errorTypes";
import { useHistoryMistakesQuery } from "@/lib/queries/historyMistakes";
import { useHistoryVideosQuery } from "@/lib/queries/historySessions";

const SUB = "Every answer you got wrong, newest first. Open one to practise that sentence again.";

type Filters = { videoId: string; errorType: string; dateFrom: string; dateTo: string };
const NO_FILTERS: Filters = { videoId: "", errorType: "", dateFrom: "", dateTo: "" };

/** A filter's field: the app's input, 40px tall so it's a full touch target. */
const FIELD =
  "h-10 w-full min-w-0 rounded-lg border border-line bg-white px-3 text-sm text-ink outline-none transition-colors focus:border-primary-500 focus:ring-2 focus:ring-primary-500/30 disabled:opacity-60";
/** The two dates share a row: below 360px a little less room around the text, so a whole date shows. */
const DATE_FIELD = clsx(FIELD, "max-[359px]:px-2 max-[359px]:text-xs");

/** The page around its content: also the first HTML's and the sign-in wait's, so nothing moves when the content comes. */
function MistakesShell({ children }: { children: ReactNode }) {
  return (
    <div className="relative flex w-full flex-1 flex-col overflow-x-clip bg-page font-sans text-ink antialiased">
      <div className="relative z-10 flex flex-1 flex-col">
        <main className={clsx("mx-auto flex w-full flex-1 flex-col gap-6 py-8", PAGE_WIDTH_CLASS.wide, PAGE_PADDING_CLASS.wide)}>{children}</main>
        <AppFooter />
      </div>
    </div>
  );
}

/** The page is opened from the Dashboard (Needs attention), not from a tab: the way back is above its title. */
function Heading({ sub = SUB }: { sub?: string }) {
  return (
    <div className="flex flex-col gap-2">
      <Link href="/dashboard" className="tap inline-flex w-fit items-center gap-1 text-sm font-semibold text-primary-600 hover:text-primary-700">
        <ArrowLeft size={16} aria-hidden="true" /> Dashboard
      </Link>
      <PageHeading title="Mistakes" sub={sub} />
    </div>
  );
}

/**
 * The filters (no `onChange` in the first HTML: they work once the page is
 * live). Video and type side by side from `sm`; the two dates always one row;
 * all in one row from `lg`, with the count and "Clear filters" at its end.
 */
function MistakeFilters({
  filters,
  videoOptions,
  total,
  onChange,
}: {
  filters: Filters;
  videoOptions: Array<[string, string]>;
  total: number | null;
  onChange?: (patch: Partial<Filters>) => void;
}) {
  const disabled = !onChange;
  const filtering = Object.values(filters).some(Boolean);
  return (
    <div className="grid gap-3 rounded-2xl border border-line bg-white p-4 shadow-xs sm:grid-cols-2 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_minmax(0,1.6fr)_auto] lg:items-end">
      <label className="flex min-w-0 flex-col gap-1 text-xs font-semibold text-muted">
        Video
        <select value={filters.videoId} disabled={disabled} onChange={(e) => onChange?.({ videoId: e.target.value })} className={FIELD} aria-label="Filter by video">
          <option value="">All videos</option>
          {videoOptions.map(([id, title]) => (
            <option key={id} value={id}>
              {title}
            </option>
          ))}
        </select>
      </label>
      <label className="flex min-w-0 flex-col gap-1 text-xs font-semibold text-muted">
        Mistake type
        <select value={filters.errorType} disabled={disabled} onChange={(e) => onChange?.({ errorType: e.target.value })} className={FIELD} aria-label="Filter by error type">
          <option value="">All types</option>
          {ERROR_TYPE_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </label>
      <div role="group" aria-labelledby="mistake-dates" className="flex min-w-0 flex-col gap-1 sm:col-span-2 lg:col-span-1">
        <span id="mistake-dates" className="text-xs font-semibold text-muted">
          From – to
        </span>
        <div className="grid grid-cols-2 gap-2">
          <input type="date" value={filters.dateFrom} disabled={disabled} onChange={(e) => onChange?.({ dateFrom: e.target.value })} className={DATE_FIELD} aria-label="From date" />
          <input type="date" value={filters.dateTo} disabled={disabled} onChange={(e) => onChange?.({ dateTo: e.target.value })} className={DATE_FIELD} aria-label="To date" />
        </div>
      </div>
      <div className="flex min-h-10 items-center justify-between gap-3 sm:col-span-2 lg:col-span-1 lg:flex-col lg:items-end lg:justify-center lg:gap-0.5">
        <span className="whitespace-nowrap text-sm tabular-nums text-muted">{total !== null && `${total} mistake${total === 1 ? "" : "s"}`}</span>
        {filtering && onChange && (
          <button type="button" onClick={() => onChange(NO_FILTERS)} className="tap whitespace-nowrap text-sm font-semibold text-primary-600 hover:text-primary-700">
            Clear filters
          </button>
        )}
      </div>
    </div>
  );
}

/**
 * Mistakes (.claude/tabs-polish-plan.md, 4a): every wrong answer across the
 * learner's videos, filterable by video, type and date — what History's
 * Mistakes section was. Not a tab: it's opened from the Dashboard's Needs
 * attention card (`?errorType=` picks the type; old `/history` links
 * redirect here), and it highlights the Dashboard tab.
 */
function MistakesPageContent() {
  const { user, loading, openAuthModal } = useAuth();
  const userId = user?.id;
  const pathname = usePathname();

  const [filters, updateFilters, hydrated] = usePersistedViewState("mistakes-viewstate", userId, NO_FILTERS);
  const mistakesQuery = useHistoryMistakesQuery(userId, filters);
  const mistakes = useMemo(() => mistakesQuery.data?.pages.flatMap((page) => page.items) ?? [], [mistakesQuery.data]);
  const total = mistakesQuery.data?.pages[0]?.total ?? null;
  // The video filter offers the videos studied most recently, and every video in the list shown.
  const videosQuery = useHistoryVideosQuery(userId);

  useScrollRestoration(pathname, userId, hydrated && !mistakesQuery.isPlaceholderData && !mistakesQuery.isLoading);
  // No mistakes yet (signing in, or the first request): the list's placeholder, then they fade in over it.
  const reveal = useReveal(!mistakesQuery.data);

  const videoOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const page of videosQuery.data?.pages ?? []) for (const v of page.items) map.set(v.videoId, v.title ?? v.videoId);
    for (const item of mistakes) if (!map.has(item.videoId)) map.set(item.videoId, item.videoTitle ?? item.videoId);
    return [...map.entries()];
  }, [videosQuery.data, mistakes]);

  const filtering = Object.values(filters).some(Boolean);

  return (
    <MistakesShell>
      {!loading && !user ? (
        <>
          <Heading sub="Sign in to see the answers you got wrong." />
          <section className="rounded-2xl border border-line bg-white p-8 shadow-xs">
            <button
              onClick={openAuthModal}
              className="tap rounded-xl bg-primary-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-primary-700"
            >
              Sign in
            </button>
          </section>
        </>
      ) : (
        <>
          <Heading />
          <MistakeFilters filters={filters} videoOptions={videoOptions} total={mistakesQuery.data ? total : null} onChange={updateFilters} />
          <div className={reveal}>
            {mistakesQuery.isError && !mistakesQuery.data ? (
              <p className="text-sm text-danger-ink">
                Couldn&apos;t load your mistakes.{" "}
                <button type="button" onClick={() => mistakesQuery.refetch()} className="tap font-semibold underline hover:text-ink">
                  Retry
                </button>
              </p>
            ) : !mistakesQuery.data ? (
              <MistakeListSkeleton />
            ) : mistakes.length === 0 ? (
              <div className="rounded-2xl border border-line bg-white p-6 text-sm text-muted shadow-xs">
                {filtering ? (
                  <>
                    No mistakes match these filters.{" "}
                    <button type="button" onClick={() => updateFilters(NO_FILTERS)} className="tap font-semibold text-primary-600 hover:text-primary-700">
                      Clear filters
                    </button>
                  </>
                ) : (
                  "No mistakes yet. Wrong answers in Dictation show up here."
                )}
              </div>
            ) : (
              <MistakeList items={mistakes} />
            )}
          </div>
          {mistakesQuery.hasNextPage && (
            <button
              onClick={() => mistakesQuery.fetchNextPage()}
              disabled={mistakesQuery.isFetchingNextPage}
              className="tap self-center rounded-xl border border-line bg-white px-4 py-2 text-sm font-semibold text-muted shadow-xs transition-colors hover:bg-surface disabled:opacity-50"
            >
              {mistakesQuery.isFetchingNextPage ? "Loading…" : "Load more"}
            </button>
          )}
        </>
      )}
    </MistakesShell>
  );
}

/** The first HTML (before the filters are read): the page's layout with the list's placeholder. */
function MistakesPageFallback() {
  return (
    <MistakesShell>
      <Heading />
      <MistakeFilters filters={NO_FILTERS} videoOptions={[]} total={null} />
      <MistakeListSkeleton />
    </MistakesShell>
  );
}

export default function MistakesPage() {
  return (
    <PageTransition>
      <Suspense fallback={<MistakesPageFallback />}>
        <MistakesPageContent />
      </Suspense>
    </PageTransition>
  );
}
