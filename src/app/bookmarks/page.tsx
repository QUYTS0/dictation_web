"use client";

import { Suspense, useEffect, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { clsx } from "clsx";
import { Play, Plus, Search, StickyNote, Trash2 } from "lucide-react";
import { PageTransition } from "@/components/PageTransition";
import AppFooter from "@/components/AppFooter";
import { PageHeading } from "@/components/PageHeading";
import { Skeleton, SkeletonLine } from "@/components/Skeleton";
import { useAuth } from "@/context/auth";
import { usePersistedViewState } from "@/hooks/usePersistedViewState";
import { useScrollRestoration } from "@/hooks/useScrollRestoration";
import { useReveal } from "@/hooks/useReveal";
import { PAGE_PADDING_CLASS, PAGE_WIDTH_CLASS } from "@/lib/layout/pageWidth";
import { savedSentenceHref } from "@/lib/savedSentence";
import {
  useBookmarksQuery,
  useDeleteBookmarkMutation,
  useUpdateBookmarkNoteMutation,
  type BookmarkWithVideo,
} from "@/lib/queries/bookmarks";

const SUB = "Jump back to sentences you've marked across every video.";
/** 16px between cards and 20px inside them on a phone (24px from sm): the page stays under 2,100px (.claude/tabs-polish-plan.md, 6a). */
const GRID = "grid gap-4 pb-12 grid-cols-[repeat(auto-fill,minmax(300px,1fr))] sm:gap-6";
const CARD = "flex h-full w-full max-w-[400px] flex-col rounded-2xl border border-line bg-white p-5 shadow-xs sm:p-6";
/** "Jump to this spot": the design guide's secondary button, with an icon (.claude/tabs-polish-plan.md, 6a). */
const JUMP = "tap inline-flex items-center gap-1.5 rounded-lg border border-line bg-primary-50 px-3 py-1.5 text-xs font-semibold text-primary-700 transition-colors hover:bg-primary-100";

/** The page around its content: also the first HTML's and the sign-in wait's, so nothing moves when the content comes. */
function BookmarksShell({ children }: { children: ReactNode }) {
  return (
    <div className="relative flex w-full flex-1 flex-col overflow-x-clip bg-page font-sans text-ink antialiased">
      <div className="relative z-10 flex flex-1 flex-col">
        <main className={clsx("mx-auto flex w-full flex-1 flex-col gap-8 py-8", PAGE_WIDTH_CLASS.wide, PAGE_PADDING_CLASS.wide)}>{children}</main>
        <AppFooter />
      </div>
    </div>
  );
}

/** The search box (read-only in the first HTML: it works once the page is live). */
function BookmarkSearch({ value, onChange }: { value: string; onChange?: (value: string) => void }) {
  return (
    <section className="flex gap-3">
      <div className="relative flex-1 overflow-hidden rounded-2xl border border-line bg-white shadow-sm transition-all focus-within:ring-2 focus-within:ring-primary-500/30">
        <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-muted" size={18} />
        <input
          type="text"
          placeholder="Search bookmarked sentences or notes..."
          aria-label="Search bookmarked sentences or notes"
          value={value}
          readOnly={!onChange}
          onChange={(e) => onChange?.(e.target.value)}
          className="w-full bg-transparent py-3 pl-11 pr-4 font-medium text-ink outline-none placeholder:text-muted"
        />
      </div>
    </section>
  );
}

/**
 * A bookmark card while the list loads (.claude/tabs-polish-plan.md, 2a): the
 * card's own classes, a one-line title, a two-line sentence, the note line
 * and the "Jump to this spot" button.
 */
function BookmarkCardSkeleton() {
  return (
    <div className={CARD}>
      <div className="mb-3 flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <SkeletonLine height="h-5" width="w-3/4" />
          <SkeletonLine height="h-4" width="w-20" className="mt-0.5" />
        </div>
        <Skeleton className="size-[34px] shrink-0 rounded-xl" />
      </div>
      <div className="mb-4 flex-1 pointer-coarse:mb-5">
        <div className="rounded-xl border border-line bg-surface p-3">
          <SkeletonLine height="h-[22.75px]" width="w-full" />
          <SkeletonLine height="h-[22.75px]" width="w-2/3" />
        </div>
        <SkeletonLine height="h-4" width="w-24" className="mt-3" />
      </div>
      <div className="mt-auto">
        <Skeleton className="h-[30px] w-[8.5rem] rounded-lg" />
      </div>
    </div>
  );
}

/** Eight cards: more than a phone's screen, two rows on a wide one. */
function BookmarksGridSkeleton() {
  return (
    <section aria-busy="true" aria-label="Loading bookmarks" className={GRID}>
      {Array.from({ length: 8 }, (_, i) => (
        <BookmarkCardSkeleton key={i} />
      ))}
    </section>
  );
}

/** usePersistedViewState reads useSearchParams(), which opts this
 *  otherwise-static route into needing a Suspense boundary at build time —
 *  see the default export below. */
function BookmarksPageContent() {
  const { user, loading, openAuthModal } = useAuth();
  const userId = user?.id;
  const pathname = usePathname();

  const itemsQuery = useBookmarksQuery(userId);
  const deleteMutation = useDeleteBookmarkMutation(userId);
  const updateNoteMutation = useUpdateBookmarkNoteMutation(userId);

  const items = useMemo(() => itemsQuery.data ?? [], [itemsQuery.data]);

  const [error, setError] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingNote, setEditingNote] = useState("");

  const [viewState, updateViewState, viewStateHydrated] = usePersistedViewState("bookmarks-viewstate", userId, {
    q: "",
  });
  const [searchInput, setSearchInput] = useState(viewState.q);
  useEffect(() => {
    setSearchInput(viewState.q);
  }, [viewState.q]);
  useEffect(() => {
    const handle = setTimeout(() => {
      if (searchInput !== viewState.q) updateViewState({ q: searchInput });
    }, 300);
    return () => clearTimeout(handle);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchInput]);

  // See the Vocabulary page for why both conditions are needed: hydration
  // resolves type/status-like filters in one render, but this page's own
  // searchInput echo lags one more render behind a sessionStorage-restored
  // viewState.q.
  const viewStateApplied = viewStateHydrated && searchInput === viewState.q;
  useScrollRestoration(pathname, userId, viewStateApplied && !itemsQuery.isLoading);
  // No bookmarks yet (signing in, or the first request): the cards' placeholder, then they fade in over it.
  const reveal = useReveal(!itemsQuery.data);

  const handleDelete = (id: string) => {
    setError(null);
    deleteMutation.mutate(id, {
      onError: (err) => {
        const message = err instanceof Error && err.message ? err.message : "Failed to delete bookmark.";
        setError(message);
      },
    });
  };

  const beginEdit = (item: BookmarkWithVideo) => {
    setEditingId(item.id);
    setEditingNote(item.note ?? "");
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditingNote("");
  };

  const handleUpdateNote = () => {
    if (!editingId) return;
    setError(null);
    updateNoteMutation.mutate(
      { id: editingId, note: editingNote },
      {
        onSuccess: () => cancelEdit(),
        onError: (err) => {
          const message = err instanceof Error && err.message ? err.message : "Failed to update bookmark.";
          setError(message);
        },
      }
    );
  };

  const filteredItems = useMemo(() => {
    const query = searchInput.trim().toLowerCase();
    if (!query) return items;
    return items.filter(
      (item) =>
        item.sentence_text.toLowerCase().includes(query) ||
        (item.note ?? "").toLowerCase().includes(query) ||
        (item.videoTitle ?? "").toLowerCase().includes(query)
    );
  }, [items, searchInput]);

  const isFiltering = searchInput.trim() !== "";

  return (
    <BookmarksShell>
      {!loading && !user ? (
        <section className="rounded-2xl border border-line bg-white p-8 shadow-xs">
          <PageHeading title="Bookmarks" sub="Sign in to review the sentences you've bookmarked." />
          <button
            onClick={openAuthModal}
            className="tap mt-4 rounded-xl bg-primary-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-primary-700"
          >
            Sign in
          </button>
        </section>
      ) : (
        <>
          <PageHeading title="Bookmarks" count={itemsQuery.data ? items.length : null} sub={SUB} testId="bookmarks-heading" />
          <BookmarkSearch value={searchInput} onChange={setSearchInput} />

          {error ? <p className="text-sm text-danger-ink">{error}</p> : null}

          <div className={clsx("flex flex-col gap-8", reveal)}>
            {itemsQuery.isError && items.length === 0 ? (
              <section className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-white p-6 text-sm text-danger-ink shadow-xs">
                <span>Failed to load bookmarks.</span>
                <button type="button" onClick={() => itemsQuery.refetch()} className="tap shrink-0 font-semibold underline hover:text-ink">
                  Retry
                </button>
              </section>
            ) : !itemsQuery.data ? (
              <BookmarksGridSkeleton />
            ) : items.length === 0 ? (
              <section className="rounded-2xl border border-line bg-white p-6 text-sm text-muted shadow-xs">No bookmarks yet.</section>
            ) : (
              <>
                {itemsQuery.isError && (
                  <p className="flex items-center gap-2 text-sm text-reward-ink">
                    Couldn&apos;t refresh your bookmarks — showing the last loaded list.
                    <button type="button" onClick={() => itemsQuery.refetch()} className="tap font-semibold underline hover:text-ink">
                      Retry
                    </button>
                  </p>
                )}
                {isFiltering && (
                  <p className="text-sm font-medium tabular-nums text-muted">
                    {filteredItems.length} of {items.length} bookmarks
                  </p>
                )}
                {filteredItems.length === 0 ? (
                  <section className="flex flex-col items-start gap-2 rounded-2xl border border-line bg-white p-6 text-sm text-muted shadow-xs">
                    No results match your search.
                    <button
                      type="button"
                      onClick={() => setSearchInput("")}
                      className="font-semibold text-primary-600 underline hover:text-primary-700"
                    >
                      Clear search
                    </button>
                  </section>
                ) : (
                  <section className={GRID}>
                    {filteredItems.map((item) => {
                      const isDeleting = deleteMutation.isPending && deleteMutation.variables === item.id;
                      const isSavingNote = updateNoteMutation.isPending && editingId === item.id;

                      return (
                        <div key={item.id} className={clsx("group", CARD)}>
                          <div className="mb-3 flex items-start justify-between gap-2">
                            <div>
                              <h3 className="text-sm font-bold text-ink transition-colors group-hover:text-primary-600">
                                {item.videoTitle ?? `Video ${item.video_id}`}
                              </h3>
                              <p className="mt-0.5 text-xs text-muted">Sentence {item.segment_index + 1}</p>
                            </div>
                            <button
                              onClick={() => handleDelete(item.id)}
                              disabled={isDeleting}
                              className="tap rounded-xl border border-line bg-white p-2 transition-colors hover:bg-danger/10 disabled:opacity-40"
                              aria-label={isDeleting ? `Removing bookmark` : `Remove bookmark`}
                            >
                              <Trash2 size={16} className="text-muted" />
                            </button>
                          </div>

                          {/* 20px on a touch screen, so the note's and the button's touch areas don't overlap. */}
                          <div className="mb-4 flex-1 pointer-coarse:mb-5">
                            <div className="rounded-xl border border-line bg-surface p-3">
                              <p className="line-clamp-3 text-sm italic leading-relaxed text-muted">&quot;{item.sentence_text}&quot;</p>
                            </div>
                            {editingId === item.id ? (
                              <div className="mt-3 flex flex-col items-end gap-1.5">
                                <textarea
                                  value={editingNote}
                                  onChange={(e) => setEditingNote(e.target.value)}
                                  placeholder="Optional note"
                                  autoFocus
                                  rows={2}
                                  className="w-full min-w-0 resize-y rounded border border-line px-2 py-1 text-xs outline-none focus:border-primary-400 focus:ring-2 focus:ring-primary-100"
                                />
                                <div className="flex items-center gap-1.5">
                                  <button
                                    onClick={handleUpdateNote}
                                    disabled={isSavingNote}
                                    className="tap rounded border border-primary-300 bg-primary-50 px-2 py-1 text-xs text-primary-700 disabled:opacity-50"
                                  >
                                    {isSavingNote ? "Saving…" : "Save"}
                                  </button>
                                  <button
                                    onClick={cancelEdit}
                                    disabled={isSavingNote}
                                    className="tap rounded border border-line px-2 py-1 text-xs text-muted disabled:opacity-50"
                                  >
                                    Cancel
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <button
                                onClick={() => beginEdit(item)}
                                className="tap mt-3 flex w-full items-start gap-1.5 whitespace-pre-wrap text-left text-xs font-medium text-muted hover:text-primary-600"
                              >
                                {item.note ? (
                                  <>
                                    <StickyNote size={14} aria-hidden="true" className="mt-px shrink-0" />
                                    <span className="sr-only">Note: </span>
                                    <span className="min-w-0">{item.note}</span>
                                  </>
                                ) : (
                                  <>
                                    <Plus size={14} aria-hidden="true" className="mt-px shrink-0" />
                                    Add note
                                  </>
                                )}
                              </button>
                            )}
                          </div>

                          <div className="mt-auto">
                            <Link href={savedSentenceHref(item.video_id, item)} className={JUMP}>
                              <Play size={14} aria-hidden="true" className="fill-current" />
                              Jump to this spot
                            </Link>
                          </div>
                        </div>
                      );
                    })}
                  </section>
                )}
              </>
            )}
          </div>
        </>
      )}
    </BookmarksShell>
  );
}

/** The first HTML (before the view state is read): the page's layout with the cards' placeholder. */
function BookmarksPageFallback() {
  return (
    <BookmarksShell>
      <PageHeading title="Bookmarks" sub={SUB} testId="bookmarks-heading" />
      <BookmarkSearch value="" />
      <BookmarksGridSkeleton />
    </BookmarksShell>
  );
}

export default function BookmarksPage() {
  return (
    <PageTransition>
      <Suspense fallback={<BookmarksPageFallback />}>
        <BookmarksPageContent />
      </Suspense>
    </PageTransition>
  );
}
