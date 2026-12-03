"use client";

import { Suspense, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import clsx from "clsx";
import { useQueryClient } from "@tanstack/react-query";
import { PageTransition } from "@/components/PageTransition";
import AppFooter from "@/components/AppFooter";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { LIBRARY_GRID, LibraryCard, LibraryGridSkeleton } from "@/components/library/LibraryCard";
import { PageHeading } from "@/components/PageHeading";
import { useAuth } from "@/context/auth";
import { usePersistedViewState } from "@/hooks/usePersistedViewState";
import { useReveal } from "@/hooks/useReveal";
import { useScrollRestoration } from "@/hooks/useScrollRestoration";
import { PAGE_PADDING_CLASS, PAGE_WIDTH_CLASS } from "@/lib/layout/pageWidth";
import { invalidateLearningViews } from "@/lib/queries/learningInvalidation";
import { removeFromLibrary, useVideoLibraryQuery } from "@/lib/queries/videoLibrary";
import type { LibraryFilter, LibraryItem } from "@/lib/types/learning";

/** The Library's own filters (fn_video_library), in browse order. "continue" is the Dashboard's resume query, not a tab. */
const FILTER_TABS: ReadonlyArray<{ filter: LibraryFilter; label: string }> = [
  { filter: "all", label: "All" },
  { filter: "in_progress", label: "In progress" },
  { filter: "not_started", label: "Not started" },
  { filter: "completed", label: "Completed" },
  { filter: "listening", label: "Listening" },
];

const SUB = "Your saved videos and learning progress.";

/** The page around its content: also the first HTML's and the sign-in wait's, so nothing moves when the content comes. */
function LibraryShell({ children, after }: { children: ReactNode; after?: ReactNode }) {
  return (
    <div className="relative flex w-full flex-1 flex-col overflow-x-clip bg-page font-sans text-ink antialiased">
      <div className="relative z-10 flex flex-1 flex-col">
        <main className={clsx("mx-auto flex w-full flex-1 flex-col gap-6 py-8", PAGE_WIDTH_CLASS.wide, PAGE_PADDING_CLASS.wide)}>{children}</main>
        <AppFooter />
      </div>
      {after}
    </div>
  );
}

/**
 * The filters (no `onChange` in the first HTML: they work once the page is
 * live). Below `sm` they stay one line that scrolls sideways (to the screen's
 * edges, the last one fading out), from `sm` they wrap as needed. The 4px
 * above and below keep the chips' touch areas inside the scrolling row.
 */
const FILTER_ROW =
  "-mx-4 -my-1 flex snap-x scroll-px-4 gap-2 overflow-x-auto py-1 pl-4 pr-6 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden max-sm:[mask-image:linear-gradient(to_right,#000_calc(100%-1.5rem),transparent)] sm:m-0 sm:flex-wrap sm:overflow-visible sm:p-0";

function LibraryFilterTabs({ filter, onChange }: { filter: LibraryFilter; onChange?: (filter: LibraryFilter) => void }) {
  return (
    <div className={FILTER_ROW} role="tablist" aria-label="Filter my learning">
      {FILTER_TABS.map(({ filter: f, label }) => (
        <button
          key={f}
          type="button"
          role="tab"
          aria-selected={filter === f}
          onClick={() => onChange?.(f)}
          className={clsx(
            "tap rounded-full px-3.5 py-1.5 text-sm font-semibold transition-colors shrink-0 snap-start whitespace-nowrap",
            filter === f ? "bg-primary-600 text-white" : "bg-white text-muted ring-1 ring-line hover:bg-surface"
          )}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

/**
 * My Learning — "what videos have I saved or worked on?". The user's Library
 * (user_videos membership, fn_video_library): one card per video, every
 * state including added-but-not-started, status filters, Load more, and
 * removal (membership only — history is kept). A video's past rounds and
 * mistakes are its report; every mistake is the Mistakes page (opened from
 * the Dashboard).
 */
function LibraryPageContent() {
  const pathname = usePathname();
  const queryClient = useQueryClient();
  const { user, loading, openAuthModal } = useAuth();
  const userId = user?.id;
  const [pendingRemoval, setPendingRemoval] = useState<LibraryItem | null>(null);
  const [removing, setRemoving] = useState(false);
  const [removeError, setRemoveError] = useState<string | null>(null);

  // Same persisted view-state key the Dashboard Library used, so a saved filter carries over.
  const [view, updateView, viewHydrated] = usePersistedViewState("video-library-viewstate", userId, { filter: "all" });
  const filter: LibraryFilter = FILTER_TABS.some((t) => t.filter === view.filter) ? (view.filter as LibraryFilter) : "all";

  const libraryQuery = useVideoLibraryQuery(userId, filter);
  const items = useMemo(() => libraryQuery.data?.pages.flatMap((p) => p.items) ?? [], [libraryQuery.data]);
  const total = libraryQuery.data?.pages[0]?.total ?? 0;

  useScrollRestoration(pathname, userId, viewHydrated && !libraryQuery.isPlaceholderData && !libraryQuery.isLoading);
  // No videos yet (signing in, or the first request): the grid's placeholder, then the cards fade in over it.
  const reveal = useReveal(!libraryQuery.data);

  const confirmRemoval = async () => {
    if (!pendingRemoval || !userId) return;
    setRemoving(true);
    setRemoveError(null);
    try {
      await removeFromLibrary(pendingRemoval.videoId);
      invalidateLearningViews(queryClient, userId);
      setPendingRemoval(null);
    } catch {
      setRemoveError("Couldn't remove the video. Please try again.");
    } finally {
      setRemoving(false);
    }
  };

  return (
    <LibraryShell
      after={
        pendingRemoval && (
          <ConfirmDialog
            title="Remove from My Learning?"
            body={`“${pendingRemoval.title ?? pendingRemoval.videoId}” will disappear from My Learning. Your rounds, answers, recordings, reports and listening progress are kept — adding the video again brings them back.`}
            confirmLabel="Remove"
            busyLabel="Removing…"
            isConfirming={removing}
            onConfirm={confirmRemoval}
            onCancel={() => setPendingRemoval(null)}
          />
        )
      }
    >
      {!loading && !user ? (
        <section className="rounded-2xl border border-line bg-white p-8 shadow-xs">
          <PageHeading title="My Learning" sub="Sign in to see the videos you have saved and worked on." />
          <button
            onClick={openAuthModal}
            className="tap mt-4 rounded-xl bg-primary-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-primary-700"
          >
            Sign in
          </button>
        </section>
      ) : (
        <>
          <PageHeading title="My Learning" count={total > 0 && filter === "all" ? total : null} sub={SUB} />
          <LibraryFilterTabs filter={filter} onChange={(f) => updateView({ filter: f })} />

          {removeError && <p className="text-sm text-danger-ink">{removeError}</p>}
          <div className={reveal}>
            {libraryQuery.isError && !libraryQuery.data ? (
              <p className="text-sm text-danger-ink">
                Couldn&apos;t load your videos.{" "}
                <button type="button" onClick={() => libraryQuery.refetch()} className="tap font-semibold underline">
                  Retry
                </button>
              </p>
            ) : !libraryQuery.data ? (
              <LibraryGridSkeleton />
            ) : items.length === 0 ? (
              <div className="rounded-2xl border border-line bg-white p-6 text-sm text-muted">
                {filter === "all" ? (
                  <>
                    You haven&apos;t saved any videos yet.{" "}
                    <Link href="/dashboard" className="font-semibold text-primary-600 hover:text-primary-700">
                      Add one from the Dashboard
                    </Link>
                  </>
                ) : (
                  "No videos match this filter."
                )}
              </div>
            ) : (
              <div className={LIBRARY_GRID} data-testid="library-grid">
                {items.map((item) => (
                  <LibraryCard key={item.videoId} item={item} onRemove={(it) => setPendingRemoval(it)} />
                ))}
              </div>
            )}
          </div>
          {libraryQuery.hasNextPage && (
            <button
              onClick={() => libraryQuery.fetchNextPage()}
              disabled={libraryQuery.isFetchingNextPage}
              className="self-center rounded-xl bg-white px-4 py-2 text-sm font-semibold text-muted ring-1 ring-line transition-colors hover:bg-surface disabled:opacity-50"
            >
              {libraryQuery.isFetchingNextPage ? "Loading…" : "Load more"}
            </button>
          )}
        </>
      )}
    </LibraryShell>
  );
}

/** The first HTML (before the view state is read): the page's layout with the grid's placeholder. */
function LibraryFallback() {
  return (
    <LibraryShell>
      <PageHeading title="My Learning" sub={SUB} />
      <LibraryFilterTabs filter="all" />
      <LibraryGridSkeleton />
    </LibraryShell>
  );
}

export default function LibraryPage() {
  return (
    <PageTransition>
      <Suspense fallback={<LibraryFallback />}>
        <LibraryPageContent />
      </Suspense>
    </PageTransition>
  );
}
