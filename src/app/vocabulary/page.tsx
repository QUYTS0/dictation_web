"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { clsx } from "clsx";
import { Download, Filter, Search, Trash2, X } from "lucide-react";
import { PageTransition } from "@/components/PageTransition";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { PageHeading } from "@/components/PageHeading";
import { SlidingThumb } from "@/components/SlidingThumb";
import { SkeletonLine } from "@/components/Skeleton";
import { useReveal } from "@/hooks/useReveal";
import { vocabularyHeadline } from "@/lib/dashboard/today";
import { VocabularyCard, VocabularyCardSkeleton } from "./components/VocabularyCard";
import { VocabularyDetailDrawer } from "./components/VocabularyDetailDrawer";
import { useAuth } from "@/context/auth";
import { PAGE_PADDING_CLASS, PAGE_WIDTH_CLASS } from "@/lib/layout/pageWidth";
import {
  useVocabularyItemsQuery,
  useVocabularyStatsQuery,
  useUpdateVocabularyItemMutation,
  useDeleteVocabularyItemMutation,
  useBulkDeleteVocabularyItemsMutation,
} from "@/lib/queries/vocabulary";
import {
  getVocabularyLearningStatus,
  inferVocabularyItemKind,
  MAX_BULK_SELECTABLE_ITEMS,
  type VocabularyLearningStatus,
} from "@/lib/utils/vocabulary";
import type { VocabularyItem, VocabularyStatsResponse } from "@/lib/types";

type TypeFilterValue = "all" | "word" | "phrase";
type StatusFilterValue = "all" | VocabularyLearningStatus;

const TYPE_FILTER_OPTIONS: Array<{ value: TypeFilterValue; label: string }> = [
  { value: "all", label: "All" },
  { value: "word", label: "Words" },
  { value: "phrase", label: "Phrases" },
];

/**
 * The status filter's segments (.claude/tabs-polish-plan.md, 5a): which
 * words show, each with its count from the server's stats. Data-driven, so a
 * future independent count is a new entry. The test ids are the tiles' ids.
 */
const STATUS_SEGMENTS: Array<{ value: StatusFilterValue; label: string; statsKey: keyof VocabularyStatsResponse; testId: string }> = [
  { value: "all", label: "All", statsKey: "total", testId: "total-words" },
  { value: "new", label: "New", statsKey: "new", testId: "new" },
  { value: "learning", label: "Learning", statsKey: "learning", testId: "learning" },
  { value: "due", label: "Due", statsKey: "due", testId: "due" },
];

/**
 * Which words show, as a segmented control with counts (it was four tiles
 * that looked like statistics, "Total words" filled purple). The white
 * background slides to the chosen one; on a phone each count sits under its
 * label, so the four fit at 320px.
 */
function StatusFilter({
  value,
  stats,
  onChange,
}: {
  value: StatusFilterValue;
  stats: VocabularyStatsResponse | undefined;
  onChange: (value: StatusFilterValue) => void;
}) {
  const index = Math.max(0, STATUS_SEGMENTS.findIndex((s) => s.value === value));
  return (
    <div role="group" aria-label="Show words" className="relative grid w-full grid-cols-4 gap-1 rounded-xl bg-surface p-1 text-sm font-semibold md:w-[28rem]">
      <SlidingThumb index={index} count={STATUS_SEGMENTS.length} inset="0.25rem" gap="0.25rem" />
      {STATUS_SEGMENTS.map((s) => {
        const active = s.value === value;
        return (
          <button
            key={s.value}
            type="button"
            aria-pressed={active}
            data-testid={`vocab-stat-${s.testId}`}
            onClick={() => onChange(s.value)}
            className={clsx(
              "tap relative flex min-w-0 flex-col items-center justify-center rounded-lg px-1 py-1 transition-colors sm:flex-row sm:gap-1.5 sm:py-2",
              active ? "text-ink" : "text-muted hover:text-ink"
            )}
          >
            <span className="max-w-full truncate">{s.label}</span>
            <span className={clsx("tabular-nums", active ? "text-primary-700" : "text-muted")}>{stats?.[s.statsKey] ?? "—"}</span>
          </button>
        );
      })}
    </div>
  );
}

/** The cards' grid (and its placeholder's). */
const CARD_GRID = "grid items-start gap-4 pb-12 grid-cols-[repeat(auto-fill,minmax(280px,1fr))] sm:gap-6";

type PendingDeleteConfirmation = { kind: "single"; id: string } | { kind: "bulk"; ids: string[] };

/** Precedence checked top-to-bottom by the caller: loading first (never a
 *  flash of "0 due"), then empty library, then all-caught-up, then
 *  new-only, then due. `reviewable` is exactly due + newAvailable (today's
 *  queue, GET /api/vocabulary/stats), so "due===0 && newAvailable===0" can't
 *  hold while reviewable>0 and this is exhaustive. New words beyond today's
 *  cap are "waiting" (plan §4.2: 10 a day), never "due". */
type HeroState =
  | { kind: "loading" }
  | { kind: "empty" }
  | { kind: "caughtUp"; waiting: number; limit: number }
  | { kind: "newOnly"; available: number; waiting: number; limit: number }
  | { kind: "due"; due: number; waiting: number; limit: number };

function deriveHeroState(stats: VocabularyStatsResponse | undefined, isFirstLoad: boolean): HeroState {
  if (isFirstLoad || !stats) return { kind: "loading" };
  if (stats.total === 0) return { kind: "empty" };
  const waiting = { waiting: stats.new, limit: stats.newLimit };
  if (stats.reviewable === 0) return { kind: "caughtUp", ...waiting };
  if (stats.due === 0) return { kind: "newOnly", available: stats.newAvailable, ...waiting };
  return { kind: "due", due: stats.due, ...waiting };
}

/** "333 words waiting · 10 a day": new words not yet started, and the daily cap. */
function waitingLine({ waiting, limit }: { waiting: number; limit: number }): string {
  return `${waiting} ${waiting === 1 ? "word" : "words"} waiting · ${limit} a day`;
}

function VocabularyBulkBar({
  count,
  onClear,
  onDelete,
}: {
  count: number;
  onClear: () => void;
  onDelete: () => void;
}) {
  return (
    <div
      data-testid="vocab-bulk-bar"
      className="flex w-full flex-1 flex-wrap items-center justify-between gap-3 rounded-2xl border border-primary-200 bg-primary-50 px-5 py-3 shadow-sm"
    >
      <p className="text-sm font-semibold text-primary-700">
        {count} selected{count >= MAX_BULK_SELECTABLE_ITEMS ? ` (max ${MAX_BULK_SELECTABLE_ITEMS})` : ""}
      </p>
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onClear}
          className="tap text-sm font-semibold text-muted hover:text-ink"
        >
          Clear selection
        </button>
        <button
          type="button"
          onClick={onDelete}
          className="tap flex items-center gap-1.5 rounded-xl bg-red-600 px-3 py-2 text-sm font-semibold text-white transition-colors hover:bg-red-700"
        >
          <Trash2 size={14} />
          Delete
        </button>
      </div>
    </div>
  );
}

function FilterPillGroup<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: Array<{ value: T; label: string }>;
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div className="flex items-center gap-2">
      <span className="text-xs font-semibold text-muted">{label}</span>
      <div className="flex gap-1 rounded-full border border-line bg-white p-1">
        {options.map((opt) => (
          <button
            key={opt.value}
            type="button"
            onClick={() => onChange(opt.value)}
            aria-pressed={value === opt.value}
            className={clsx(
              "rounded-full px-3 py-1 text-xs font-semibold transition-colors",
              value === opt.value ? "bg-primary-600 text-white" : "text-muted hover:bg-surface"
            )}
          >
            {opt.label}
          </button>
        ))}
      </div>
    </div>
  );
}

/**
 * From lg the page fits the screen under the shared header and only its
 * list scrolls: `<PageTransition fitViewport>` marks it (`data-fit-viewport`),
 * which gives <body> exactly the screen's height (globals.css), and the root
 * fills what the header leaves (`flex-1` in a body of definite height).
 * History of the approach before the header moved to the layout (phase E):
 *
 * This page rendered its own AppHeader (there was no shared authenticated-app
 * layout — see src/app/layout.tsx, which only sets `body{min-h-full}` with
 * no fixed height / no overflow-hidden, since most other pages scroll the
 * whole document normally). That makes this page's own root element the
 * highest point where a definite, capped viewport height can be
 * established without affecting any other route.
 *
 * The root div below deliberately uses `h-dvh` (a definite height) with NO
 * `flex-1`. It's tempting to add `flex-1` since this div is technically a
 * flex item of <body> — but body's height is `min-h-full` (a floor, not a
 * ceiling) with no `overflow:hidden`, so it never becomes a *definite*
 * flex container size. Tailwind's `flex-1` is `flex: 1 1 0%`, which sets an
 * explicit `flex-basis: 0%` that takes priority over `height` for sizing —
 * so with `flex-1` present, `h-dvh` was silently ignored, this div
 * collapsed to its *content's* natural height (taller than one viewport),
 * and body (having no cap) grew to match, producing the outer browser
 * scrollbar on top of the inner list's own overflow-y-auto scrollbar. Only
 * `h-dvh` + `overflow-hidden`, with no `flex-1`, keeps this div reliably
 * pinned to exactly one viewport regardless of body's own sizing.
 *
 * All of that applies from `lg` up only. On a phone or small tablet the
 * header, toolbar and stats alone fill most of one viewport, leaving room
 * for about one card, so below `lg` the page scrolls as a whole like every
 * other page (the detail drawer is a fixed overlay there, so nothing
 * depends on the inner scroll container).
 */
export default function VocabularyPage() {
  return (
    <PageTransition fitViewport>
      <VocabularyContent />
    </PageTransition>
  );
}

function VocabularyContent() {
  const { user, loading, openAuthModal } = useAuth();
  const userId = user?.id;

  const itemsQuery = useVocabularyItemsQuery(userId);
  const statsQuery = useVocabularyStatsQuery(userId);
  const updateMutation = useUpdateVocabularyItemMutation(userId);
  const deleteMutation = useDeleteVocabularyItemMutation(userId);
  const bulkDeleteMutation = useBulkDeleteVocabularyItemsMutation(userId);

  const items = useMemo(() => itemsQuery.data ?? [], [itemsQuery.data]);
  const stats = statsQuery.data;

  const [error, setError] = useState<string | null>(null);
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [drawerMode, setDrawerMode] = useState<"view" | "edit">("view");
  const [editingTerm, setEditingTerm] = useState("");
  const [editingSentenceContext, setEditingSentenceContext] = useState("");
  const [editingNote, setEditingNote] = useState("");
  const [editingTranslation, setEditingTranslation] = useState("");
  const [editingPhonetic, setEditingPhonetic] = useState("");
  const [editingPartOfSpeech, setEditingPartOfSpeech] = useState("");
  const [editingDefinition, setEditingDefinition] = useState("");
  const [filtersOpen, setFiltersOpen] = useState(false);

  // Multi-select: id-only, never a copy of the Vocabulary objects
  // themselves — mirrors selectedItemId's own convention. Independent of
  // selectedItemId (which item is open in the inspector) by design; see the
  // Vocabulary UX redesign plan §G for the full transition table.
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const atSelectionCap = selectedIds.size >= MAX_BULK_SELECTABLE_ITEMS;

  // Which delete is awaiting confirmation, if any — owned here (not inside
  // the drawer) so a single shared <ConfirmDialog> instance can serve both
  // the drawer's single-delete button and the bulk bar's Delete button,
  // and so the drawer can be told to suspend its own Escape/Tab handling
  // regardless of which one triggered the dialog. See plan §I.
  const [pendingDeleteConfirmation, setPendingDeleteConfirmation] = useState<PendingDeleteConfirmation | null>(
    null
  );

  const [searchOpen, setSearchOpen] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Search text and filters are intentionally plain, unpersisted component
  // state: every mount (including a bare nav-tab return) starts from
  // Search empty / Type All / Status All / scroll 0. Nothing here reads or
  // writes sessionStorage or the URL — see the Bookmarks/History pages for
  // the (unrelated, still-persisted) usePersistedViewState pattern this
  // page deliberately no longer uses.
  const [searchInput, setSearchInput] = useState("");
  const [typeFilter, setTypeFilter] = useState<TypeFilterValue>("all");
  const [statusFilter, setStatusFilter] = useState<StatusFilterValue>("all");

  // Changing what's visible must never leave a stale, now-invisible
  // selection around to be silently bulk-deleted — see plan §17/§G. Cleared
  // imperatively at each of the four call sites that change search/type/
  // status (below), not via a useEffect keyed on their values: setState
  // inside an effect body just to derive one piece of state from another is
  // the exact cascading-render anti-pattern this codebase's lint config
  // (react-hooks/set-state-in-effect) flags — an event-handler-time update
  // is both simpler and avoids the extra render.
  const clearSelectionIfAny = () => {
    setSelectedIds((prev) => (prev.size === 0 ? prev : new Set()));
  };

  const handleSearchInputChange = (value: string) => {
    setSearchInput(value);
    clearSelectionIfAny();
  };

  const handleTypeFilterChange = (value: TypeFilterValue) => {
    setTypeFilter(value);
    clearSelectionIfAny();
  };

  const handleStatusFilterChange = (value: StatusFilterValue) => {
    setStatusFilter(value);
    clearSelectionIfAny();
  };

  useEffect(() => {
    if (searchOpen) searchInputRef.current?.focus();
  }, [searchOpen]);

  const selectedItem = useMemo(
    () => items.find((i) => i.id === selectedItemId) ?? null,
    [items, selectedItemId]
  );

  const handleSelect = (id: string) => {
    setSelectedItemId(id);
    setDrawerMode("view");
  };

  const handleToggleSelect = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        if (next.size >= MAX_BULK_SELECTABLE_ITEMS) return prev;
        next.add(id);
      }
      return next;
    });
  };

  const handleCloseDrawer = () => {
    setSelectedItemId(null);
    setDrawerMode("view");
    cancelEdit();
  };

  const handleDelete = (id: string) => {
    setError(null);
    deleteMutation.mutate(id, {
      onSuccess: () => {
        if (selectedItemId === id) {
          setSelectedItemId(null);
          setDrawerMode("view");
        }
        setSelectedIds((prev) => {
          if (!prev.has(id)) return prev;
          const next = new Set(prev);
          next.delete(id);
          return next;
        });
        setPendingDeleteConfirmation(null);
      },
      onError: (err) => {
        const message = err instanceof Error && err.message ? err.message : "Failed to delete vocabulary item.";
        setError(message);
        setPendingDeleteConfirmation(null);
      },
    });
  };

  const handleBulkDelete = (ids: string[]) => {
    setError(null);
    bulkDeleteMutation.mutate(ids, {
      onSuccess: (deletedIds) => {
        const deleted = new Set(deletedIds);
        if (selectedItemId && deleted.has(selectedItemId)) {
          setSelectedItemId(null);
          setDrawerMode("view");
        }
        setSelectedIds(new Set());
        setPendingDeleteConfirmation(null);
      },
      onError: (err) => {
        const message =
          err instanceof Error && err.message ? err.message : "Failed to delete vocabulary items.";
        setError(message);
        setPendingDeleteConfirmation(null);
      },
    });
  };

  const beginEdit = (item: VocabularyItem) => {
    setEditingTerm(item.term);
    setEditingSentenceContext(item.sentence_context);
    setEditingNote(item.note ?? "");
    setEditingTranslation(item.translation ?? "");
    setEditingPhonetic(item.phonetic ?? "");
    setEditingPartOfSpeech(item.part_of_speech ?? "");
    setEditingDefinition(item.definition ?? "");
  };

  const cancelEdit = () => {
    setEditingTerm("");
    setEditingSentenceContext("");
    setEditingNote("");
    setEditingTranslation("");
    setEditingPhonetic("");
    setEditingPartOfSpeech("");
    setEditingDefinition("");
  };

  const openForEdit = (item: VocabularyItem) => {
    setSelectedItemId(item.id);
    setDrawerMode("edit");
    beginEdit(item);
  };

  const handleUpdate = () => {
    if (!selectedItemId) return;
    setError(null);
    updateMutation.mutate(
      {
        id: selectedItemId,
        term: editingTerm,
        sentenceContext: editingSentenceContext,
        note: editingNote,
        translation: editingTranslation,
        phonetic: editingPhonetic,
        partOfSpeech: editingPartOfSpeech,
        definition: editingDefinition,
      },
      {
        onSuccess: () => setDrawerMode("view"),
        onError: (err) => {
          const message = err instanceof Error && err.message ? err.message : "Failed to update vocabulary item.";
          setError(message);
        },
      }
    );
  };

  const filteredItems = useMemo(() => {
    const query = searchInput.trim().toLowerCase();
    return items.filter((item) => {
      if (typeFilter !== "all") {
        const kind = inferVocabularyItemKind(item);
        const kindForFilter = kind === "sentence" ? "phrase" : kind;
        if (kindForFilter !== typeFilter) return false;
      }
      if (statusFilter !== "all" && getVocabularyLearningStatus(item) !== statusFilter) return false;
      if (!query) return true;
      return (
        item.term.toLowerCase().includes(query) ||
        item.sentence_context.toLowerCase().includes(query) ||
        (item.note ?? "").toLowerCase().includes(query) ||
        (item.translation ?? "").toLowerCase().includes(query) ||
        (item.definition ?? "").toLowerCase().includes(query)
      );
    });
  }, [items, searchInput, typeFilter, statusFilter]);

  const isFiltering = searchInput.trim() !== "" || typeFilter !== "all" || statusFilter !== "all";
  // Counts active *dimensions* (Type, Status), not selected values within a
  // dimension — shown on the collapsed Filter button so filtering-by-Status
  // (surfaced via the metric strip, not this panel) still registers here.
  const activeFilterDimensions = (typeFilter !== "all" ? 1 : 0) + (statusFilter !== "all" ? 1 : 0);
  const hasActiveSearch = searchInput.trim() !== "";

  const clearFilters = () => {
    setSearchInput("");
    setTypeFilter("all");
    setStatusFilter("all");
    clearSelectionIfAny();
  };

  // Collapsing is a pure visibility toggle — the query is intentionally
  // preserved (and selectedIds left untouched) so the user never loses a
  // search just by closing the panel. Escape while the input is focused
  // goes through this same function. Explicit clearing is a separate,
  // deliberate action — see clearSearch below.
  const closeSearch = () => {
    setSearchOpen(false);
  };

  const clearSearch = () => {
    setSearchInput("");
    clearSelectionIfAny();
    searchInputRef.current?.focus();
  };

  // A real fetch (not a cache hit) is in flight AND there is no data yet —
  // the *only* case allowed to show a loading state. `itemsQuery.isFetching`
  // alone must never gate rendering here: it's also true for background
  // refetches (window refocus, invalidation) that should leave whatever is
  // already on screen untouched.
  // Signing in counts as loading too: the request hasn't started yet, so
  // "No saved vocabulary yet" would be a guess.
  const isTrueFirstLoad = itemsQuery.data === undefined && (itemsQuery.isFetching || loading);
  const reveal = useReveal(itemsQuery.data === undefined);
  const isStatsFirstLoad = statsQuery.data === undefined && statsQuery.isFetching;
  const heroState = deriveHeroState(stats, isStatsFirstLoad);

  const modalSuspended = pendingDeleteConfirmation !== null;

  return (
    <div className="relative flex w-full flex-1 flex-col bg-page font-sans text-ink antialiased lg:min-h-0 lg:overflow-hidden">

      <div className="relative z-10 flex min-h-0 flex-1 flex-col">
        <main
          className={clsx(
            "mx-auto flex w-full min-h-0 flex-1 flex-col gap-6 py-6",
            PAGE_WIDTH_CLASS.wide,
            PAGE_PADDING_CLASS.wide
          )}
        >
        {!loading && !user ? (
          <section className="rounded-2xl border border-line bg-white p-8 shadow-xs">
            <PageHeading title="Vocabulary Bank" sub="Sign in to review and edit saved vocabulary items." />
            <button
              onClick={openAuthModal}
              className="tap mt-4 rounded-xl bg-primary-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-primary-700"
            >
              Sign in
            </button>
          </section>
        ) : (
          <div className="flex min-h-0 flex-1 flex-col gap-6">
            {/* Non-scrolling toolbar (from lg): hero, command strip,
                search/filter, and the result count all stay fixed in the
                viewport — only the list below scrolls. The user already knows they're in
                Vocabulary via the active AppHeader nav tab, so the page's
                own heading is semantic-only (screen readers/document
                structure), not a second visible label. */}
            <div className="flex shrink-0 flex-col gap-6">
              <h1 className="sr-only">Vocabulary</h1>

              {/* The visible title is the bank's status (the hidden <h1> above names the page). */}
              <PageHeading
                as="p"
                testId="vocab-hero-title"
                title={
                  heroState.kind === "loading" ? (
                    <span data-testid="vocab-hero-loading" className="block">
                      <SkeletonLine height="h-8 sm:h-9" width="w-56" />
                    </span>
                  ) : heroState.kind === "empty" ? (
                    "Save your first word"
                  ) : heroState.kind === "caughtUp" ? (
                    "You're all caught up"
                  ) : heroState.kind === "newOnly" ? (
                    "Ready to learn something new"
                  ) : (
                    vocabularyHeadline("due", heroState.due)
                  )
                }
                sub={
                  heroState.kind === "loading" ? (
                    <SkeletonLine height="h-5" width="w-72 max-w-full" />
                  ) : heroState.kind === "empty" ? (
                    "Words you save during a listening session will appear here."
                  ) : heroState.kind === "caughtUp" ? (
                    heroState.waiting > 0 ? `${waitingLine(heroState)}. More tomorrow.` : "Nothing needs review right now."
                  ) : heroState.kind === "newOnly" ? (
                    `${heroState.available} new ${heroState.available === 1 ? "word" : "words"} today. ${waitingLine(heroState)}.`
                  ) : heroState.waiting > 0 ? (
                    `Review to keep them fresh in memory. ${waitingLine(heroState)}.`
                  ) : (
                    "Review to keep them fresh in memory."
                  )
                }
                actions={
                <>
                  {heroState.kind === "empty" && (
                    <Link
                      href="/"
                      className="tap inline-block rounded-xl bg-primary-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-primary-700"
                    >
                      Start a dictation session
                    </Link>
                  )}
                  {(heroState.kind === "newOnly" || heroState.kind === "due") && (
                    <Link
                      href="/vocabulary/review"
                      className="tap inline-block rounded-xl bg-primary-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-primary-700"
                    >
                      Start review
                    </Link>
                  )}
                  <a
                    href="/api/vocabulary/export"
                    download
                    className="tap inline-flex items-center gap-1.5 rounded-xl border border-line bg-white px-4 py-2 text-sm font-semibold text-muted shadow-sm transition-colors hover:text-primary-600"
                  >
                    <Download size={16} />
                    Export
                  </a>
                </>
                }
              />

              <section className="flex flex-col gap-3">
                <div className="flex flex-wrap items-center gap-3">
                  {selectedIds.size > 0 ? (
                    <VocabularyBulkBar
                      count={selectedIds.size}
                      onClear={() => setSelectedIds(new Set())}
                      onDelete={() =>
                        setPendingDeleteConfirmation({ kind: "bulk", ids: Array.from(selectedIds) })
                      }
                    />
                  ) : (
                    <>
                      <div className="flex w-full md:w-auto md:flex-1">
                        <StatusFilter value={statusFilter} stats={stats} onChange={handleStatusFilterChange} />
                      </div>
                      <div className="flex items-center gap-2">
                        {searchOpen ? (
                          <button
                            type="button"
                            onClick={closeSearch}
                            aria-label="Close search"
                            className="flex items-center gap-2 rounded-2xl border border-primary-200 bg-primary-50 px-4 py-3 font-semibold text-primary-600 shadow-xs transition-colors"
                          >
                            <X size={18} />
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setSearchOpen(true)}
                            aria-label={hasActiveSearch ? "Search (active)" : "Search"}
                            className={clsx(
                              "relative flex items-center gap-2 rounded-2xl border px-4 py-3 font-semibold shadow-xs transition-colors",
                              hasActiveSearch
                                ? "border-primary-200 bg-primary-50 text-primary-600"
                                : "border-line bg-white text-muted hover:text-primary-600"
                            )}
                          >
                            <Search size={18} />
                            {hasActiveSearch && (
                              <span
                                aria-hidden="true"
                                data-testid="search-active-indicator"
                                className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-primary-600"
                              />
                            )}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setFiltersOpen((v) => !v)}
                          aria-pressed={filtersOpen}
                          className={clsx(
                            "flex items-center gap-2 rounded-2xl border px-4 py-3 font-semibold shadow-xs transition-colors active:translate-y-px",
                            filtersOpen
                              ? "border-primary-200 bg-primary-50 text-primary-600"
                              : "border-line bg-white text-muted hover:text-primary-600"
                          )}
                        >
                          <Filter size={18} />
                          <span className="hidden sm:inline">
                            Filter{activeFilterDimensions > 0 ? ` (${activeFilterDimensions})` : ""}
                          </span>
                        </button>
                      </div>
                    </>
                  )}
                </div>

                {searchOpen && (
                  <div className="relative overflow-hidden rounded-2xl border border-line bg-white shadow-sm transition-all focus-within:ring-2 focus-within:ring-primary-500/30">
                    <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-muted" size={18} />
                    <input
                      ref={searchInputRef}
                      type="text"
                      placeholder="Search words, notes, or sentences..."
                      value={searchInput}
                      onChange={(e) => handleSearchInputChange(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Escape") closeSearch();
                      }}
                      className="w-full bg-transparent py-3 pl-11 pr-10 font-medium text-ink outline-none placeholder:text-muted"
                    />
                    {searchInput && (
                      <button
                        type="button"
                        onClick={clearSearch}
                        aria-label="Clear search"
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-muted transition-colors hover:text-muted"
                      >
                        <X size={16} />
                      </button>
                    )}
                  </div>
                )}

                {filtersOpen && (
                  <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-line bg-white p-3 shadow-sm">
                    <FilterPillGroup
                      label="Type"
                      options={TYPE_FILTER_OPTIONS}
                      value={typeFilter}
                      onChange={handleTypeFilterChange}
                    />
                    {isFiltering && (
                      <button
                        type="button"
                        onClick={clearFilters}
                        className="ml-auto flex items-center gap-1 text-xs font-semibold text-muted hover:text-primary-600"
                      >
                        <X size={14} />
                        Clear filters
                      </button>
                    )}
                  </div>
                )}
              </section>

              {error ? <p className="text-sm text-danger-ink">{error}</p> : null}

              {itemsQuery.isError && items.length > 0 && (
                <p className="flex items-center gap-2 text-sm text-reward-ink">
                  Couldn&apos;t refresh your vocabulary — showing the last loaded list.
                  <button
                    type="button"
                    onClick={() => itemsQuery.refetch()}
                    className="tap font-semibold underline hover:text-ink"
                  >
                    Retry
                  </button>
                </p>
              )}

              {isFiltering && items.length > 0 && (
                <p className="text-sm font-medium tabular-nums text-muted">
                  {filteredItems.length} of {items.length} words
                </p>
              )}
            </div>

            {/* Outer workspace: sizing + a positioning anchor for the detail
                drawer, and (at xl+, only when an item is selected) a real
                2-column split that docks the inspector instead of floating
                it. Not itself scrollable — the inner div below is the
                actual (unchanged) scroll container, so the drawer, whether
                floating (below xl) or docked (xl+, a normal grid cell), is
                excluded from the inner div's scrollable-overflow entirely:
                it can't add a second scrollbar and stays anchored to the
                cards-viewport regardless of list scroll position.
                `grid-rows-[minmax(0,1fr)]` is required, not decorative: a
                bare `auto` row would size to its (near-zero, since both
                children are overflow-y-auto scroll containers) children's
                automatic minimum instead of actually filling the available
                height, which would starve both scroll regions of a real
                height to scroll within. */}
            <div
              data-testid="vocabulary-workspace"
              className={clsx(
                "relative grid min-h-0 flex-1 gap-6 lg:grid-rows-[minmax(0,1fr)]",
                selectedItem && "xl:grid-cols-[minmax(0,1fr)_420px]"
              )}
            >
            {/* Only this region scrolls. A small inner padded wrapper sits
                between the scroll viewport and the grid so ring/shadow
                effects on edge-column cards (which paint outside the
                card's own border box) have room to render before hitting
                this viewport's clip edge — without it, `overflow-y-auto`
                here computes an effective `overflow-x: auto` too (per the
                CSS Overflow spec, since only one axis is set explicitly),
                and with zero padding that clip box sits flush against the
                grid, hard-cropping shadow-xl/ring-2 on the first/last
                column. `scrollbar-gutter: stable` avoids the auto-fill
                grid's column count flipping when a scrollbar appears. */}
            <div
              className="app-scrollbar lg:h-full lg:min-h-0 lg:overflow-y-auto lg:overscroll-contain"
              style={{ scrollbarGutter: "stable" }}
            >
              <div className={clsx("p-1.5", reveal)}>
              {isTrueFirstLoad ? (
                <section aria-busy="true" aria-label="Loading vocabulary" className={CARD_GRID}>
                  {Array.from({ length: 6 }, (_, i) => (
                    <VocabularyCardSkeleton key={i} />
                  ))}
                </section>
              ) : itemsQuery.isError && items.length === 0 ? (
                <section className="flex items-center justify-between gap-3 rounded-2xl border border-line bg-white p-6 text-sm text-danger-ink shadow-xs">
                  <span>Failed to load vocabulary.</span>
                  <button
                    type="button"
                    onClick={() => itemsQuery.refetch()}
                    className="tap shrink-0 font-semibold underline hover:text-ink"
                  >
                    Retry
                  </button>
                </section>
              ) : items.length === 0 ? (
                <section className="rounded-2xl border border-line bg-white p-6 text-sm text-muted shadow-xs">
                  No saved vocabulary yet.
                </section>
              ) : filteredItems.length === 0 ? (
                <section className="flex flex-col items-start gap-2 rounded-2xl border border-line bg-white p-6 text-sm text-muted shadow-xs">
                  No results match your search or filters.
                  <button
                    type="button"
                    onClick={clearFilters}
                    className="font-semibold text-primary-600 underline hover:text-primary-700"
                  >
                    Clear filters
                  </button>
                </section>
              ) : (
                <section className={CARD_GRID}>
                  {filteredItems.map((item) => {
                    const isDeleting = deleteMutation.isPending && deleteMutation.variables === item.id;
                    const isUpdating = updateMutation.isPending && updateMutation.variables?.id === item.id;

                    return (
                      <VocabularyCard
                        key={item.id}
                        item={item}
                        isSelected={selectedItemId === item.id}
                        isChecked={selectedIds.has(item.id)}
                        atSelectionCap={atSelectionCap}
                        isDeleting={isDeleting}
                        isUpdating={isUpdating}
                        onSelect={handleSelect}
                        onToggleSelect={handleToggleSelect}
                      />
                    );
                  })}
                </section>
              )}
              </div>
            </div>
              <VocabularyDetailDrawer
                item={selectedItem}
                mode={drawerMode}
                onClose={handleCloseDrawer}
                onEdit={() => selectedItem && openForEdit(selectedItem)}
                onRequestDelete={() =>
                  selectedItem && setPendingDeleteConfirmation({ kind: "single", id: selectedItem.id })
                }
                modalSuspended={modalSuspended}
                isDeleting={deleteMutation.isPending && deleteMutation.variables === selectedItemId}
                isSaving={updateMutation.isPending}
                term={editingTerm}
                onTermChange={setEditingTerm}
                sentenceContext={editingSentenceContext}
                onSentenceContextChange={setEditingSentenceContext}
                translation={editingTranslation}
                onTranslationChange={setEditingTranslation}
                phonetic={editingPhonetic}
                onPhoneticChange={setEditingPhonetic}
                partOfSpeech={editingPartOfSpeech}
                onPartOfSpeechChange={setEditingPartOfSpeech}
                definition={editingDefinition}
                onDefinitionChange={setEditingDefinition}
                note={editingNote}
                onNoteChange={setEditingNote}
                onSave={handleUpdate}
                onCancelEdit={cancelEdit}
              />
            </div>
          </div>
        )}
        </main>
      </div>

      {pendingDeleteConfirmation && pendingDeleteConfirmation.kind === "single" && (
        <ConfirmDialog
          title={`Delete "${items.find((i) => i.id === pendingDeleteConfirmation.id)?.term ?? "this item"}"?`}
          body="This action cannot be undone."
          confirmLabel="Delete"
          isConfirming={deleteMutation.isPending}
          onCancel={() => setPendingDeleteConfirmation(null)}
          onConfirm={() => handleDelete(pendingDeleteConfirmation.id)}
        />
      )}
      {pendingDeleteConfirmation && pendingDeleteConfirmation.kind === "bulk" && (
        <ConfirmDialog
          title={`Delete ${pendingDeleteConfirmation.ids.length} vocabulary item${
            pendingDeleteConfirmation.ids.length === 1 ? "" : "s"
          }?`}
          body="This action cannot be undone."
          confirmLabel={`Delete ${pendingDeleteConfirmation.ids.length} item${
            pendingDeleteConfirmation.ids.length === 1 ? "" : "s"
          }`}
          isConfirming={bulkDeleteMutation.isPending}
          onCancel={() => setPendingDeleteConfirmation(null)}
          onConfirm={() => handleBulkDelete(pendingDeleteConfirmation.ids)}
        />
      )}
    </div>
  );
}
