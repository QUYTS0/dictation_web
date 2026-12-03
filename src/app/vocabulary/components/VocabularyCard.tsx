import { clsx } from "clsx";
import { Skeleton, SkeletonLine } from "@/components/Skeleton";
import { canonicalFormDiffersFromSurface } from "@/lib/utils/vocabulary";
import type { VocabularyItem } from "@/lib/types";
import { VocabularyPronunciationButton } from "./VocabularyPronunciationButton";
import { VocabularyStatusBadge } from "./VocabularyStatusBadge";

export interface VocabularyCardProps {
  item: VocabularyItem;
  isSelected: boolean;
  isChecked: boolean;
  /** Disables *checking* this card on (client-enforced) at the shared bulk
   *  selection cap — unchecking an already-checked card is always allowed
   *  regardless of this flag. See MAX_BULK_SELECTABLE_ITEMS. */
  atSelectionCap: boolean;
  isDeleting: boolean;
  isUpdating: boolean;
  onSelect: (id: string) => void;
  onToggleSelect: (id: string) => void;
}

/**
 * Compact Vocabulary Bank card. The card itself (<article>) is a plain,
 * non-interactive container — the actual "open details" control is the
 * first child, a visually-invisible native <button> stretched to cover the
 * whole card (the standard accessible "clickable card" pattern, cf.
 * Bootstrap's .stretched-link). Real actions (audio/select-checkbox) are
 * pulled above it purely via `relative z-10`, so clicks on them never reach
 * the stretched button — no stopPropagation anywhere. Edit/Delete/Source
 * live only in VocabularyDetailDrawer now, not here — see the Vocabulary UX
 * redesign plan §F.
 */
export function VocabularyCard({
  item,
  isSelected,
  isChecked,
  atSelectionCap,
  isDeleting,
  isUpdating,
  onSelect,
  onToggleSelect,
}: VocabularyCardProps) {
  const displayTerm = item.canonical_form ?? item.term;

  return (
    <article
      data-testid="vocab-card"
      data-item-id={item.id}
      className={clsx(
        "group relative flex w-full max-w-[360px] flex-col gap-2 rounded-2xl border border-line bg-white p-4 shadow-xs transition-colors",
        isSelected && "ring-2 ring-primary-500",
        isChecked && "bg-primary-50/60",
        (isDeleting || isUpdating) && "pointer-events-none opacity-50"
      )}
    >
      <button
        type="button"
        onClick={() => onSelect(item.id)}
        aria-expanded={isSelected}
        aria-controls="vocabulary-detail-drawer"
        aria-label={`Open details for ${displayTerm}`}
        className="absolute inset-0 z-0 cursor-pointer rounded-2xl focus-visible:z-20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2"
      />

      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          {/* On touch the label around the checkbox is its 40×40 target (a checkbox can't carry
              an invisible one), set over the card's corner so the layout doesn't move: more of
              it above than below, leaving the play button below its own room. */}
          <label className="relative z-10 flex shrink-0 pointer-coarse:-mx-3 pointer-coarse:-mb-[0.375rem] pointer-coarse:-mt-[1.125rem] pointer-coarse:px-3 pointer-coarse:pb-[0.375rem] pointer-coarse:pt-[1.125rem]">
            <input
              type="checkbox"
              checked={isChecked}
              disabled={!isChecked && atSelectionCap}
              onChange={() => onToggleSelect(item.id)}
              aria-label={`Select ${displayTerm}`}
              className="h-4 w-4 shrink-0 cursor-pointer rounded border-line text-primary-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 disabled:cursor-not-allowed disabled:opacity-40"
            />
          </label>
          {item.image_thumbnail_url && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={item.image_thumbnail_url}
              alt=""
              className="h-10 w-10 shrink-0 rounded-xl object-cover"
            />
          )}
          <h3
            title={displayTerm}
            className="truncate text-lg font-bold text-ink transition-colors group-hover:text-primary-600"
          >
            {displayTerm}
          </h3>
          {/* Beside the word (it had a line of its own): the card is a line shorter. */}
          <VocabularyPronunciationButton item={item} />
        </div>
        <div className="flex shrink-0 items-center gap-1.5">
          <VocabularyStatusBadge item={item} />
        </div>
      </div>

      {item.translation ? (
        <p className="truncate text-sm font-medium text-ink">{item.translation}</p>
      ) : null}

      {canonicalFormDiffersFromSurface(item.canonical_form, item.term) && (
        <p className="truncate text-xs text-muted">In this sentence: {item.term}</p>
      )}

      <div className="rounded-xl border border-line bg-surface p-2.5">
        <p className="line-clamp-1 text-sm italic leading-relaxed text-muted sm:line-clamp-2">
          &quot;{item.sentence_context}&quot;
        </p>
      </div>
    </article>
  );
}

/**
 * A card while the bank loads (.claude/tabs-polish-plan.md, 2a): the card's
 * own classes; the word with its play button, its status, the translation
 * and the sentence (one line on a phone, two from `sm`).
 */
export function VocabularyCardSkeleton() {
  return (
    <div className="flex w-full max-w-[360px] flex-col gap-2 rounded-2xl border border-line bg-white p-4 shadow-xs">
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <Skeleton className="size-4 shrink-0 rounded" />
          <SkeletonLine height="h-7" width="w-28" />
          <Skeleton className="size-6 shrink-0 rounded-md" />
        </div>
        <Skeleton className="h-5 w-12 rounded-full" />
      </div>
      <SkeletonLine height="h-5" width="w-20" />
      <div className="rounded-xl border border-line bg-surface p-2.5">
        <SkeletonLine height="h-[22.75px]" width="w-full" />
        <SkeletonLine height="h-[22.75px]" width="w-3/4" className="max-sm:hidden" />
      </div>
    </div>
  );
}
