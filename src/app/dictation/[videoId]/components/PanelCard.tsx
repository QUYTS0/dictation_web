import type { ReactNode } from "react";
import { Play, Trash2 } from "lucide-react";

/**
 * The Sentences tab's cards (saved sentences and bookmarks): the Bookmarks
 * page's card in the player's dark theme. "Sentence 4" and a Remove button on
 * top, the sentence, then a "Jump to this spot" button
 * (.claude/practice-page-polish-plan.md, phase 6).
 */
export const PANEL_CARD = "flex flex-col gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-2)] p-3";

/** A card's small buttons: 32px, 40px to touch on a phone. */
export const PANEL_SMALL_BUTTON =
  "tap inline-flex min-h-8 items-center justify-center rounded-lg border border-[var(--border)] px-2.5 text-xs font-semibold text-[var(--text-muted)] transition-colors hover:border-[var(--accent-border)] hover:text-[var(--accent)] disabled:opacity-40";

/**
 * `fromEarlierVersion`: the item was saved on another script version, and `segmentIndex` is the sentence at the same
 * time in this one (.claude/saved-items-script-version-plan.md §5), so the card says so under its number.
 */
export function PanelCardHeader({
  segmentIndex,
  fromEarlierVersion = false,
  children,
}: {
  segmentIndex: number;
  fromEarlierVersion?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-2">
      <div className="min-w-0">
        <p className="text-xs font-semibold text-[var(--text-muted)]">Sentence {segmentIndex + 1}</p>
        {fromEarlierVersion && <p className="text-xs text-[var(--text-faint)]">Saved from an earlier script version</p>}
      </div>
      <div className="flex items-center gap-1.5">{children}</div>
    </div>
  );
}

export function PanelRemoveButton({
  label,
  removingLabel,
  removing,
  disabled,
  onClick,
}: {
  label: string;
  removingLabel: string;
  removing: boolean;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={removing || disabled}
      aria-label={removing ? removingLabel : label}
      aria-live="polite"
      title={label}
      className="tap inline-flex size-8 items-center justify-center rounded-lg border border-[var(--border)] text-[var(--text-muted)] transition-colors hover:border-[var(--red)] hover:text-[var(--red)] focus-visible:border-[var(--red)] focus-visible:text-[var(--red)] disabled:opacity-40"
    >
      {removing ? (
        <svg viewBox="0 0 20 20" aria-hidden="true" className="size-4 animate-spin">
          <circle cx="10" cy="10" r="7" fill="none" stroke="currentColor" strokeOpacity="0.25" strokeWidth="2" />
          <path d="M10 3a7 7 0 0 1 7 7" fill="none" stroke="currentColor" strokeWidth="2" />
        </svg>
      ) : (
        <Trash2 size={15} aria-hidden="true" />
      )}
    </button>
  );
}

/** "Jump to this spot": seeks the video to the sentence, like the Bookmarks page's button. */
export function JumpToSpotButton({ segmentIndex, onJump }: { segmentIndex: number; onJump: (segmentIndex: number) => void }) {
  return (
    <button
      type="button"
      onClick={() => onJump(segmentIndex)}
      aria-label={`Jump to this spot, sentence ${segmentIndex + 1}`}
      className="tap inline-flex min-h-8 items-center gap-1.5 self-start rounded-lg border border-[var(--accent-border)] bg-[var(--accent-soft)] px-3 text-xs font-semibold text-[var(--accent)] transition-colors hover:brightness-110"
    >
      <Play size={13} aria-hidden="true" className="fill-current" />
      Jump to this spot
    </button>
  );
}
