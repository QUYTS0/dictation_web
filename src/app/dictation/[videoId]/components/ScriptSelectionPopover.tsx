"use client";

import { clsx } from "clsx";
import { AnimatePresence, motion } from "motion/react";
import { AlignLeft, Bookmark, Check, Loader2, Quote, StickyNote, Type, Volume2 } from "lucide-react";
import type { useRequireAuth } from "@/context/auth";
import type { useBookmarks } from "@/hooks/useBookmarks";
import type { TranscriptSegment } from "@/lib/types";
import { canonicalFormDiffersFromSurface } from "@/lib/utils/vocabulary";
import { PHRASE_PREVIEW_MAX_WIDTH_PX, SCRIPT_POPOVER_MAX_WIDTH_PX } from "../constants";
import { maxPopoverWidth } from "../helpers";
import type { useLessonCapture } from "../useLessonCapture";

type LessonCapture = ReturnType<typeof useLessonCapture>;
type Bookmarks = ReturnType<typeof useBookmarks>;

/**
 * What to do with text selected in the script (or a tapped word): its preview
 * (translation, dictionary details, pattern), save it as a word, phrase or
 * sentence, bookmark its sentence, or add a note. Moved out of the practice
 * page as it was (.claude/practice-page-split-plan.md, step 1).
 */
export function ScriptSelectionPopover({
  scriptPopover,
  scriptPopoverRef,
  scriptPopoverSavedItem,
  scriptPopoverPreviewLoading,
  scriptPopoverPreview,
  scriptPopoverPreviewError,
  retryScriptPopoverPreview,
  scriptPopoverSavedFeedback,
  learningSaving,
  handleScriptPopoverAction,
  scriptSelectedType,
  scriptPopoverNoteMode,
  setScriptPopoverNoteMode,
  scriptPopoverNoteInputRef,
  handleLearningNoteChange,
  segments,
  requireAuth,
  toggleBookmark,
  bookmarkedSegmentIndexes,
}: Pick<
  LessonCapture,
  | "scriptPopover"
  | "scriptPopoverRef"
  | "scriptPopoverSavedItem"
  | "scriptPopoverPreviewLoading"
  | "scriptPopoverPreview"
  | "scriptPopoverPreviewError"
  | "retryScriptPopoverPreview"
  | "scriptPopoverSavedFeedback"
  | "learningSaving"
  | "handleScriptPopoverAction"
  | "scriptSelectedType"
  | "scriptPopoverNoteMode"
  | "setScriptPopoverNoteMode"
  | "scriptPopoverNoteInputRef"
  | "handleLearningNoteChange"
> & {
  segments: TranscriptSegment[];
  requireAuth: ReturnType<typeof useRequireAuth>;
  toggleBookmark: Bookmarks["toggleBookmark"];
  bookmarkedSegmentIndexes: Bookmarks["bookmarkedSegmentIndexes"];
}) {
  return (
    <AnimatePresence>
      {scriptPopover && (
        <motion.div
          ref={scriptPopoverRef}
          initial={{ opacity: 0, scale: 0.92, y: 4 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.92, y: 4 }}
          transition={{ duration: 0.12 }}
          className="fixed z-[80] w-max -translate-x-1/2 -translate-y-full rounded-2xl border border-[var(--border-strong)] bg-[var(--surface)] p-2.5 shadow-xl flex flex-wrap items-center gap-1.5"
          style={{ left: scriptPopover.x, top: scriptPopover.y, maxWidth: maxPopoverWidth(SCRIPT_POPOVER_MAX_WIDTH_PX) }}
          tabIndex={0}
          role="dialog"
          aria-modal="false"
          aria-label="Script selection actions"
          aria-describedby="script-selection-actions-help"
        >
          {scriptPopoverSavedItem && (
            <div className="flex w-full items-center gap-1 rounded-lg bg-[var(--green)]/15 px-2.5 py-1 text-xs font-medium text-[var(--green)]">
              <Check size={12} /> Already saved as {scriptPopoverSavedItem.type}
            </div>
          )}
          <div className="w-full rounded-xl bg-[var(--surface-2)] px-2.5 py-2">
            {/* Canonical learning form vs. the exact inflected surface
                text — deterministic, independent of the translation
                fetch below. Only shown when they actually differ (e.g.
                "give up" vs. the selected "given up"); a plain word
                selection with no canonicalForm renders nothing extra
                here. */}
            {canonicalFormDiffersFromSurface(scriptPopover.canonicalForm, scriptPopover.selectedText) && (
              <div className="mb-1.5">
                <div className="text-sm font-semibold text-[var(--text)]">{scriptPopover.canonicalForm}</div>
                <div className="text-xs text-[var(--text-faint)]">
                  In this sentence: {scriptPopover.selectedText}
                </div>
              </div>
            )}
            {scriptPopoverPreviewLoading ? (
              <div className="h-3.5 w-24 animate-pulse rounded bg-white/10" />
            ) : scriptPopoverPreview?.wordDetails ? (
              <div className="flex items-start gap-2">
                {scriptPopoverPreview.image && (
                  // A 48px thumbnail from the image search, on any host: next/image would need each host listed.
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={scriptPopoverPreview.image.thumbnailUrl}
                    alt={scriptPopover.selectedText}
                    className="h-12 w-12 shrink-0 rounded-lg object-cover"
                  />
                )}
                <div className="flex min-w-0 flex-1 flex-col gap-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-sm font-semibold text-[var(--text)]">
                      {scriptPopover.selectedText}
                    </span>
                    {scriptPopoverPreview.wordDetails.phonetic && (
                      <span className="text-xs text-[var(--text-muted)]">
                        {scriptPopoverPreview.wordDetails.phonetic}
                      </span>
                    )}
                    {scriptPopoverPreview.wordDetails.audioUrl && (
                      <button
                        type="button"
                        onClick={() => {
                          const audioUrl = scriptPopoverPreview.wordDetails?.audioUrl;
                          if (audioUrl) void new Audio(audioUrl).play().catch(() => {});
                        }}
                        className="tap text-[var(--text-faint)] transition-colors hover:text-[var(--accent)]"
                        aria-label="Play pronunciation"
                      >
                        <Volume2 size={13} />
                      </button>
                    )}
                    {scriptPopoverPreview.wordDetails.partOfSpeech && (
                      <span className="rounded-full bg-[var(--accent-soft)] px-2 py-0.5 text-xs font-semibold text-[var(--accent)]">
                        {scriptPopoverPreview.wordDetails.partOfSpeech.charAt(0).toUpperCase() + scriptPopoverPreview.wordDetails.partOfSpeech.slice(1)}
                      </span>
                    )}
                  </div>
                  {scriptPopoverPreview.wordDetails.definition && (
                    <p className="line-clamp-2 text-xs leading-snug text-[var(--text-muted)]">
                      {scriptPopoverPreview.wordDetails.definition}
                    </p>
                  )}
                  {scriptPopoverPreview.translation && (
                    <p className="text-sm font-medium text-[var(--accent)]">
                      {scriptPopoverPreview.translation.text}
                    </p>
                  )}
                  {scriptPopoverPreview.image && (
                    <a
                      href={scriptPopoverPreview.image.sourceUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="truncate text-xs text-[var(--text-faint)] hover:text-[var(--text-muted)]"
                    >
                      {scriptPopoverPreview.image.attribution}
                    </a>
                  )}
                </div>
              </div>
            ) : scriptPopoverPreview?.translation ? (
              <p className="text-sm font-medium text-[var(--accent)]">
                {scriptPopoverPreview.translation.text}
              </p>
            ) : null}

            {!scriptPopoverPreviewLoading && scriptPopoverPreviewError && (
              <p className="text-xs font-medium text-[var(--accent)]">
                {scriptPopoverPreview?.translationError?.message ?? "Translation unavailable, try again shortly."}{" "}
                <button
                  type="button"
                  onClick={retryScriptPopoverPreview}
                  className="tap underline underline-offset-2 hover:no-underline"
                >
                  Retry
                </button>
              </p>
            )}

            {/* Deterministic structural metadata from the highlight itself —
                independent of the translation fetch above, so it renders even
                while that's loading or has failed. Omitted entirely (no empty
                placeholder) when this highlight has no reusable pattern. */}
            {scriptPopover.learningPattern && (
              <div className="mt-1.5 border-t border-[var(--border)]/60 pt-1.5">
                <div className="text-xs font-bold text-[var(--text-faint)]">
                  Pattern
                </div>
                <p className="whitespace-pre-wrap break-words text-xs font-medium leading-snug text-[var(--text-muted)]">
                  {scriptPopover.learningPattern}
                </p>
              </div>
            )}
          </div>
          <div className="flex items-center gap-1 rounded-xl bg-[var(--surface-2)] p-1">
            {scriptPopoverSavedFeedback ? (
              <span className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[var(--green)]">
                <Check size={13} />
                Saved
              </span>
            ) : learningSaving ? (
              <span className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[var(--text-muted)]">
                <Loader2 size={13} className="animate-spin" />
                Saving…
              </span>
            ) : (
              <>
                <button
                  onClick={() => handleScriptPopoverAction("word")}
                  disabled={scriptPopover.selectedWordCount !== 1}
                  className={clsx(
                    "flex items-center gap-1 rounded-lg px-3 py-2.5 sm:px-2.5 sm:py-1.5 pointer-coarse:min-h-10 text-xs font-medium transition-colors disabled:opacity-30 disabled:hover:bg-transparent hover:bg-white/10",
                    scriptSelectedType === "word"
                      ? "bg-white/10 text-[var(--accent)] ring-1 ring-[var(--accent-border)]"
                      : "text-[var(--text-muted)] hover:text-[var(--accent)]"
                  )}
                  title="Save word (W)"
                >
                  <Type size={13} /> Word
                </button>
                <button
                  onClick={() => handleScriptPopoverAction("phrase")}
                  disabled={scriptPopover.selectedWordCount < 2}
                  className={clsx(
                    "flex items-center gap-1 rounded-lg px-3 py-2.5 sm:px-2.5 sm:py-1.5 pointer-coarse:min-h-10 text-xs font-medium transition-colors disabled:opacity-30 disabled:hover:bg-transparent hover:bg-white/10",
                    scriptSelectedType === "phrase"
                      ? "bg-white/10 text-[var(--accent)] ring-1 ring-[var(--accent-border)]"
                      : "text-[var(--text-muted)] hover:text-[var(--accent)]"
                  )}
                  title="Save phrase (P)"
                >
                  <Quote size={13} /> Phrase
                </button>
                <button
                  onClick={() => handleScriptPopoverAction("sentence")}
                  className="flex items-center gap-1 rounded-lg px-3 py-2.5 sm:px-2.5 sm:py-1.5 pointer-coarse:min-h-10 text-xs font-medium text-[var(--text-muted)] transition-colors hover:bg-white/10 hover:text-[var(--accent)]"
                  title="Save sentence (S)"
                >
                  <AlignLeft size={13} /> Sentence
                </button>
              </>
            )}
          </div>

          <button
            onClick={() => {
              const segment = segments.find((s) => s.segmentIndex === scriptPopover.segmentIndex);
              if (!segment) return;
              requireAuth(() => {
                void toggleBookmark(segment.segmentIndex, segment.start, segment.text).catch(() => {});
              });
            }}
            className={clsx(
              "flex items-center gap-1 rounded-xl border px-3 py-2.5 sm:px-2.5 sm:py-1.5 pointer-coarse:min-h-10 text-xs font-medium transition-colors",
              bookmarkedSegmentIndexes.has(scriptPopover.segmentIndex)
                ? "border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent)]"
                : "border-[var(--border)] text-[var(--text-muted)] hover:bg-white/10"
            )}
          >
            <Bookmark size={13} />
            {bookmarkedSegmentIndexes.has(scriptPopover.segmentIndex) ? "Bookmarked" : "Bookmark"}
          </button>

          <button
            onClick={() => handleScriptPopoverAction("note")}
            className="flex items-center gap-1 rounded-xl border border-[var(--border)] px-3 py-2.5 sm:px-2.5 sm:py-1.5 pointer-coarse:min-h-10 text-xs font-medium text-[var(--text-muted)] transition-colors hover:bg-white/10"
          >
            <StickyNote size={13} /> Note
          </button>

          {scriptPopoverNoteMode && (
            <div className="flex w-full items-end gap-1.5 pt-1">
              <textarea
                ref={scriptPopoverNoteInputRef}
                onChange={(e) => {
                  handleLearningNoteChange(e);
                  e.target.style.height = "auto";
                  e.target.style.height = `${e.target.scrollHeight}px`;
                }}
                onKeyDown={(e) => {
                  if (e.key === "Escape") {
                    e.preventDefault();
                    setScriptPopoverNoteMode(false);
                  }
                }}
                placeholder="Optional note (Shift+Enter for new line)"
                rows={2}
                className="min-w-0 flex-1 resize-none rounded-lg border border-[var(--border)] bg-white/5 px-2 py-1 text-xs leading-snug text-[var(--text)] outline-none focus:border-[var(--accent-border)] focus:ring-2 focus:ring-[var(--accent-soft)]"
              />
              <button
                onClick={() => setScriptPopoverNoteMode(false)}
                className="tap rounded-lg border border-[var(--border)] px-2 py-1 text-xs text-[var(--text-muted)]"
              >
                <Check size={13} />
              </button>
            </div>
          )}
          <span id="script-selection-actions-help" className="sr-only">
            Actions for selected script text: save word, phrase, sentence, or add note. Keyboard
            shortcuts W, P, and S save word, phrase, and sentence respectively.
          </span>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** A highlighted phrase's meaning, shown on hover (or a tap of its ⓘ on a phone). */
export function PhraseHoverPreview({ phraseHoverPreview }: Pick<LessonCapture, "phraseHoverPreview">) {
  return (
    <AnimatePresence>
      {phraseHoverPreview && (
        <motion.div
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 4 }}
          transition={{ duration: 0.1 }}
          className="pointer-events-none fixed z-[80] w-max -translate-x-1/2 -translate-y-full rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] px-3 py-2 text-xs shadow-lg"
          style={{ left: phraseHoverPreview.x, top: phraseHoverPreview.y - 8, maxWidth: maxPopoverWidth(PHRASE_PREVIEW_MAX_WIDTH_PX) }}
          role="tooltip"
        >
          {canonicalFormDiffersFromSurface(phraseHoverPreview.canonicalForm, phraseHoverPreview.text) ? (
            <>
              <div className="font-semibold text-[var(--text)]">{phraseHoverPreview.canonicalForm}</div>
              <div className="text-xs text-[var(--text-faint)]">In this sentence: {phraseHoverPreview.text}</div>
            </>
          ) : (
            <div className="font-semibold text-[var(--text)]">{phraseHoverPreview.text}</div>
          )}
          {phraseHoverPreview.loading ? (
            <div className="mt-1 h-3 w-24 animate-pulse rounded bg-white/10" />
          ) : phraseHoverPreview.data?.translation ? (
            <div className="mt-0.5 text-[var(--accent)]">
              {phraseHoverPreview.data.translation.text}
            </div>
          ) : phraseHoverPreview.data ? (
            <div className="mt-0.5 text-[var(--text-faint)]">No translation found</div>
          ) : (
            <div className="mt-0.5 text-[var(--text-faint)]">Couldn&apos;t load translation</div>
          )}
          {!phraseHoverPreview.loading && phraseHoverPreview.data?.wordDetails?.definition && (
            <div className="mt-1 line-clamp-2 text-[var(--text-muted)]">
              {phraseHoverPreview.data.wordDetails.definition}
            </div>
          )}
          {phraseHoverPreview.learningPattern && (
            <div className="mt-1 border-t border-[var(--border)]/60 pt-1">
              <div className="text-xs font-bold text-[var(--text-faint)]">
                Pattern
              </div>
              <div className="break-words text-[var(--text-muted)]">{phraseHoverPreview.learningPattern}</div>
            </div>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
