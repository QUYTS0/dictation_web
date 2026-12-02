"use client";

import { clsx } from "clsx";
import { Volume2 } from "lucide-react";
import { usePronunciationPlayback } from "@/hooks/usePronunciationPlayback";
import type { VocabularyItem } from "@/lib/types";

/** Speaker button shared by VocabularyCard and VocabularyDetailDrawer — mirrors
 *  the dictation page's own PronunciationButton (see VocabularyDetailDialog.tsx)
 *  but styled for this page's Tailwind slate palette rather than the dictation
 *  route's CSS-variable theme; both share the same usePronunciationPlayback
 *  state machine. `relative z-10` lifts it above VocabularyCard's stretched
 *  "open details" button so it stays independently clickable — see
 *  VocabularyCard.tsx. */
export function VocabularyPronunciationButton({ item }: { item: VocabularyItem }) {
  const { status, errorMessage, toggle, canRecoverWithGenerated, requestGeneratedAlternative } = usePronunciationPlayback({
    itemId: item.id,
    knownAudioUrl: item.audio_url,
    term: item.term,
    canonicalForm: item.canonical_form,
  });

  const label = status === "playing" ? `Repeat pronunciation for ${item.term}` : `Play pronunciation for ${item.term}`;

  return (
    <span className="relative z-10 inline-flex items-center gap-1">
      <button
        type="button"
        onClick={toggle}
        aria-label={label}
        className={clsx(
          "tap rounded-md border p-1 shadow-sm transition-colors",
          status === "playing"
            ? "border-primary-200 bg-primary-50 text-primary-600"
            : "border-line bg-white text-muted hover:text-primary-500"
        )}
      >
        {status === "loading" ? (
          <span className="block h-3.5 w-3.5 animate-spin rounded-full border-2 border-line border-t-primary-500" />
        ) : (
          <Volume2 size={14} />
        )}
      </button>
      {status === "error" && (
        <span role="status" className="flex items-center gap-1.5 text-[11px] text-red-500">
          {errorMessage ?? "Couldn't play pronunciation."}
          {canRecoverWithGenerated && (
            <button
              type="button"
              onClick={requestGeneratedAlternative}
              className="tap font-semibold text-primary-600 underline hover:text-primary-700"
            >
              Use generated pronunciation
            </button>
          )}
        </span>
      )}
    </span>
  );
}
