"use client";

import { clsx } from "clsx";
import { Skeleton, SkeletonLine } from "@/components/Skeleton";
import type { useAuth } from "@/context/auth";
import { INPUT_MODE_LABELS, MODE_ICONS } from "../constants";
import type { InputMode } from "../types";
import type { useDictationSession } from "../useDictationSession";
import type { useNewRoundFlow } from "../useNewRoundFlow";

type Session = ReturnType<typeof useDictationSession>;

/**
 * Before practice starts: "N sentences ready", then Start, Resume (with a new round), or a completed
 * round's results, sentences and new round; and the other modes. While the transcript loads it is its
 * own placeholder. Moved out of the practice page as it was (.claude/practice-page-split-plan.md, step 2).
 */
export function ReadyCard({
  uxState,
  segments,
  readyCardLoading,
  resumeState,
  handleOpenResultsFromPage,
  reviewSegment,
  handlePracticeAgain,
  resumeChecked,
  user,
  authLoading,
  handleResume,
  handleStart,
  handleSelectInputMode,
  resumeLoading,
  restartError,
}: Pick<Session, "uxState" | "segments" | "resumeState" | "reviewSegment" | "resumeChecked" | "handleResume" | "handleStart" | "resumeLoading" | "restartError"> & {
  readyCardLoading: boolean;
  handleOpenResultsFromPage: () => void;
  handlePracticeAgain: ReturnType<typeof useNewRoundFlow>["request"];
  user: ReturnType<typeof useAuth>["user"];
  authLoading: boolean;
  handleSelectInputMode: (mode: InputMode) => void;
}) {
  return (
    <>
      {((uxState === "transcript_ready" && segments.length > 0) || readyCardLoading) && (
        // While the transcript loads this card is its own placeholder
        // (.claude/practice-page-polish-plan.md, 2a): the same text and
        // layout, grey shapes for the count and the buttons, so nothing
        // moves when it's ready. The buttons follow the resume check
        // when it's in (it settles before the transcript is fetched);
        // before that, a signed-in learner is assumed to be returning.
        <div
          aria-busy={readyCardLoading || undefined}
          aria-label={readyCardLoading ? "Loading the transcript" : undefined}
          className={clsx(
            "rounded-xl border p-4 flex flex-col gap-3 mb-4 transition-colors",
            readyCardLoading ? "border-[var(--border)] bg-[var(--surface-glass)]" : "border-[var(--green)]/40 bg-[var(--green)]/10"
          )}
        >
          {readyCardLoading ? (
            <SkeletonLine dark height="h-6" width="w-60 max-w-full" />
          ) : (
            // Short enough for one line at 320px, as its placeholder is.
            <p className="text-[var(--green)] font-semibold">
              {segments.length} {segments.length === 1 ? "sentence" : "sentences"} ready
            </p>
          )}
          {resumeState?.status === "completed" ? (
            <>
              <p className="text-sm text-[var(--text-muted)]">
                {resumeState.provenance === "legacy_unverified"
                  ? "You completed this round (it started before detailed tracking). Reopening it never restarts it — review it, practise more in it, or start a new round."
                  : "You completed this round. Reopening it never restarts it — review it, practice more in it, or start a new round."}
              </p>
              {readyCardLoading ? (
                <ReadyCardButtonsSkeleton count={3} />
              ) : (
              <div className={READY_BUTTONS}>
                <button
                  onClick={handleOpenResultsFromPage}
                  className="tap w-full sm:w-auto whitespace-nowrap px-6 py-2 rounded-xl bg-[var(--accent)] text-[#1a1206] font-semibold text-sm hover:brightness-110 transition-colors"
                >
                  View round results
                </button>
                <button
                  onClick={() => reviewSegment(Math.min(Math.max(resumeState.currentSegmentIndex, 0), segments.length - 1))}
                  className="tap w-full sm:w-auto whitespace-nowrap px-4 py-2 rounded-xl border border-[var(--border)] text-[var(--text)] font-semibold text-sm hover:bg-white/10 transition-colors"
                >
                  Review sentences
                </button>
                <button onClick={handlePracticeAgain} className="tap w-full sm:w-auto whitespace-nowrap px-4 py-2 rounded-xl border border-[var(--border)] text-[var(--text)] font-semibold text-sm hover:bg-white/10 transition-colors">
                  Practice again — new round
                </button>
              </div>
              )}
            </>
          ) : (
            <>
              <p className="text-sm text-[var(--text-muted)]">Press the button below to start. The video will play each sentence one at a time and pause so you can type what you heard.</p>
              {readyCardLoading ? (
                <ReadyCardButtonsSkeleton count={resumeChecked ? (resumeState ? 2 : 1) : user || authLoading ? 2 : 1} />
              ) : (
              <div className={READY_BUTTONS}>
                {resumeState ? (
                  <>
                    <button onClick={handleResume} className="tap w-full sm:w-auto whitespace-nowrap px-6 py-2 rounded-xl bg-[var(--accent)] text-[#1a1206] font-semibold text-sm hover:brightness-110 transition-colors">
                      Resume at sentence {resumeState.currentSegmentIndex + 1}
                    </button>
                    <button onClick={handlePracticeAgain} className="tap w-full sm:w-auto whitespace-nowrap px-4 py-2 rounded-xl border border-[var(--border)] text-[var(--text)] font-semibold text-sm hover:bg-white/10 transition-colors">
                      Start new round
                    </button>
                  </>
                ) : (
                  <button onClick={handleStart} className="tap w-full sm:w-auto whitespace-nowrap px-6 py-2 rounded-xl bg-[var(--accent)] text-[#1a1206] font-semibold text-sm hover:brightness-110 transition-colors">
                    Start Dictation
                  </button>
                )}
              </div>
              )}
            </>
          )}
          {/* The other modes, before practice starts (the control bar, which has the mode, comes with practice). */}
          <p data-testid="ready-other-modes" className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-[var(--text-muted)]">
            Or switch to:
            {/* The two stay together: on a narrow card the label goes above them. */}
            <span className="inline-flex items-center gap-1">
              {(["listening", "shadowing"] as const).map((mode) => {
                const Icon = MODE_ICONS[mode];
                return (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => handleSelectInputMode(mode)}
                    className="tap inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] px-2 py-1 font-semibold text-[var(--text)] transition-colors hover:bg-white/10"
                  >
                    <Icon size={15} aria-hidden="true" className="text-[var(--text-muted)]" />
                    {INPUT_MODE_LABELS[mode]}
                  </button>
                );
              })}
            </span>
          </p>
          {resumeLoading && (
            // While the card is a placeholder its grey buttons already say it; a visible line would push the page down and back.
            <p role="status" className={readyCardLoading ? "sr-only" : "text-xs text-[var(--text-muted)]"}>
              Checking for saved progress…
            </p>
          )}
          {restartError && <p className="text-xs text-[var(--red)]" role="alert">{restartError}</p>}
        </div>
      )}
    </>
  );
}

/** The end of the lesson: "Round complete" (or the end of the video), with the round's results. */
export function RoundEndBar({
  uxState,
  roundState,
  handleOpenResultsFromPage,
}: Pick<Session, "uxState" | "roundState"> & { handleOpenResultsFromPage: () => void }) {
  return (
    <>
      {uxState === "session_completed" && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--accent-border)] bg-[var(--accent-soft)] p-4">
          <p className="text-sm font-semibold text-[var(--accent)]">
            {roundState.status === "completed" ? "Round complete" : "You reached the end of the video"}
          </p>
          <button
            type="button"
            onClick={handleOpenResultsFromPage}
            className="tap rounded-xl bg-[var(--accent)] px-4 py-2 text-sm font-semibold text-[#1a1206] hover:brightness-110"
          >
            View round results
          </button>
        </div>
      )}
    </>
  );
}

/** The ready card's buttons: one per row on a phone, a row from sm. */
const READY_BUTTONS = "mt-1 flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3";

/** The ready card's buttons while the transcript loads, each the size of the real one. */
function ReadyCardButtonsSkeleton({ count }: { count: number }) {
  return (
    <div className={READY_BUTTONS}>
      {Array.from({ length: count }, (_, i) => (
        // The first is the filled button (36px), the others are outlined (38px).
        <Skeleton key={i} dark className={clsx("w-full rounded-xl", i === 0 ? "h-9 sm:w-48" : "h-[38px] sm:w-40")} />
      ))}
    </div>
  );
}
