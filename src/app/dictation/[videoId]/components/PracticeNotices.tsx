"use client";

import { AnimatePresence, motion } from "motion/react";
import { Undo2, X } from "lucide-react";
import type { useLessonCapture } from "../useLessonCapture";

/**
 * One-time Shadowing onboarding hint ("Shadowing Evaluation Improvement Plan"
 * Part B §B7/§B14): it points at Record/Evaluate, so it sits just above the
 * control bar, inside the layout (it was fixed 80px above the screen's bottom,
 * which covered the panel's tabs at 768px; app audit follow-ups, phase 1).
 * Stays until dismissed: it doubles as a first-run explanation.
 */
export function ShadowingFirstRunTip({ showShadowingHint, dismissShadowingHint }: { showShadowingHint: boolean; dismissShadowingHint: () => void }) {
  return (
    <AnimatePresence>
      {showShadowingHint && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 8 }}
          transition={{ duration: 0.2 }}
          role="status"
          className="absolute bottom-full left-1/2 z-30 mb-2 flex w-max max-w-full -translate-x-1/2 items-center gap-2 rounded-2xl border border-[var(--accent-border)] bg-[var(--surface)] px-4 py-2 text-xs font-medium text-[var(--text)] shadow-xl"
        >
          <span>Record yourself, listen back, then evaluate your pronunciation.</span>
          <button
            type="button"
            onClick={dismissShadowingHint}
            className="tap -m-1 shrink-0 rounded-md p-1 text-[var(--text-faint)] transition-colors hover:text-[var(--text)]"
            aria-label="Dismiss hint"
          >
            <X size={14} />
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** One-time hint pointing new users at Shift+Space replay (the first time the answer box appears). */
export function ReplayTip({ showReplayHint, setShowReplayHint }: { showReplayHint: boolean; setShowReplayHint: (show: boolean) => void }) {
  return (
    <AnimatePresence>
      {showReplayHint && (
        <motion.div
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.2 }}
          role="status"
          className="fixed left-1/2 top-20 z-30 flex -translate-x-1/2 items-center gap-2 rounded-full border border-[var(--accent-border)] bg-[var(--surface)] px-4 py-2 text-xs font-medium text-[var(--text)] shadow-xl"
        >
          <span>
            Tip: press{" "}
            <kbd className="rounded border border-[var(--border-strong)] bg-[var(--surface-2)] px-1.5 py-0.5 font-mono text-xs font-semibold text-[var(--accent)]">
              Shift + Space
            </kbd>{" "}
            to replay the sentence
          </span>
          <button
            type="button"
            onClick={() => setShowReplayHint(false)}
            className="tap -m-1 shrink-0 rounded-md p-1 text-[var(--text-faint)] transition-colors hover:text-[var(--text)]"
            aria-label="Dismiss hint"
          >
            <X size={14} />
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** "Removed …" with Undo, while a saved word's delete waits out its grace period. */
export function UndoRemoveToast({
  pendingDeleteItem,
  undoDeleteLessonCapture,
}: Pick<ReturnType<typeof useLessonCapture>, "pendingDeleteItem" | "undoDeleteLessonCapture">) {
  return (
    <AnimatePresence>
      {pendingDeleteItem && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 8 }}
          transition={{ duration: 0.15 }}
          role="status"
          className="fixed bottom-4 left-1/2 z-40 flex -translate-x-1/2 items-center gap-3 rounded-full border border-[var(--border-strong)] bg-[var(--surface)] px-4 py-2 text-xs font-medium text-[var(--text)] shadow-xl"
        >
          <span className="max-w-[14rem] truncate">Removed &ldquo;{pendingDeleteItem.term}&rdquo;</span>
          <button
            type="button"
            onClick={undoDeleteLessonCapture}
            className="tap flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 font-semibold text-[var(--accent)] transition-colors hover:bg-white/20"
          >
            <Undo2 size={12} /> Undo
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/**
 * Compact mobile result notification — shown only when a successful
 * evaluation completes while the user isn't already viewing the
 * Evaluation tab, on a viewport narrow enough that the right panel
 * may be off-screen. Never auto-scrolls; "View details" is the only
 * thing that navigates there. See Part B §B4/§B9.
 */
export function MobileScoreNotice({
  mobileEvalNotice,
  handleOpenEvaluationDetails,
}: {
  mobileEvalNotice: { score: number | null; feedbackTitle: string | null } | null;
  handleOpenEvaluationDetails: () => void;
}) {
  return (
    <AnimatePresence>
      {mobileEvalNotice && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 8 }}
          transition={{ duration: 0.2 }}
          role="status"
          aria-live="polite"
          className="fixed inset-x-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-40 mx-auto flex max-w-sm items-center justify-between gap-3 rounded-2xl border border-[var(--border-strong)] bg-[var(--surface)] px-4 py-2.5 text-xs font-medium text-[var(--text)] shadow-2xl md:hidden"
        >
          <span className="min-w-0 flex-1 truncate">
            {mobileEvalNotice.score !== null ? (
              <>Pronunciation score: {Math.round(mobileEvalNotice.score)}</>
            ) : (
              "Pronunciation evaluation is ready"
            )}
            {mobileEvalNotice.feedbackTitle ? ` · ${mobileEvalNotice.feedbackTitle}` : ""}
          </span>
          <button
            type="button"
            onClick={handleOpenEvaluationDetails}
            className="tap shrink-0 rounded-full bg-white/10 px-2.5 py-1 font-semibold text-[var(--accent)] transition-colors hover:bg-white/20"
          >
            View details
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/**
 * After a saved sentence's link opened the sentence at the same time in another script version (useSegmentDeepLink):
 * says so for a few seconds (.claude/saved-items-script-version-plan.md §5). Nothing to dismiss.
 */
export function EarlierVersionNotice({ show }: { show: boolean }) {
  return (
    <AnimatePresence>
      {show && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 8 }}
          transition={{ duration: 0.15 }}
          role="status"
          aria-live="polite"
          className="fixed inset-x-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-40 mx-auto w-fit max-w-sm rounded-2xl border border-[var(--border-strong)] bg-[var(--surface)] px-4 py-2 text-center text-xs font-medium text-[var(--text)] shadow-xl"
        >
          Saved from an earlier script version. Showing the sentence at the same time in the video.
        </motion.div>
      )}
    </AnimatePresence>
  );
}
