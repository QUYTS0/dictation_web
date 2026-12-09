"use client";

import type { Dispatch, SetStateAction } from "react";
import { clsx } from "clsx";
import { Bookmark, Columns2, Flame, Maximize, Minimize, Settings } from "lucide-react";
import UserButton from "@/components/UserButton";
import { SkeletonLine } from "@/components/Skeleton";
import type { useAuth } from "@/context/auth";
import type { useBookmarks } from "@/hooks/useBookmarks";
import type { roundMenuModel } from "@/lib/practice/roundMenu";
import type { TranscriptSegment } from "@/lib/types";
import { PracticeBackLink } from "./PracticeBackLink";
import { TranscriptDownloadMenu } from "./TranscriptDownloadMenu";
import { KeyboardShortcutsButton } from "./KeyboardShortcutsButton";
import { RoundMenu } from "./RoundMenu";
import type { useDictationSession } from "../useDictationSession";
import type { useNewRoundFlow } from "../useNewRoundFlow";

type Session = ReturnType<typeof useDictationSession>;

/**
 * The practice page's top bar: back, the video's title, the streak, the script download, bookmark,
 * shortcuts, the Round menu, Settings, fullscreen, the lesson panel and the account. In fullscreen it
 * slides away (with a strip at the top edge that brings it back). Moved out of the practice page as it
 * was (.claude/practice-page-split-plan.md, step 2).
 */
export function PracticeHeader({
  isFullscreen,
  videoId,
  uxState,
  transcriptTitle,
  workspaceTitle,
  user,
  streakDays,
  segments,
  transcriptVersion,
  handleToggleCurrentBookmark,
  currentSegment,
  bookmarkedSegmentIndexes,
  currentSegIdx,
  roundMenu,
  handleViewRoundReport,
  handlePracticeAgain,
  currentRoundHref,
  setShowSettingsDrawer,
  handleToggleFullscreen,
  showLearningPanel,
  setShowLearningPanel,
}: Pick<Session, "uxState" | "transcriptTitle" | "segments" | "transcriptVersion" | "currentSegIdx"> & {
  isFullscreen: boolean;
  videoId: string;
  workspaceTitle: string;
  user: ReturnType<typeof useAuth>["user"];
  streakDays: number;
  handleToggleCurrentBookmark: () => void;
  currentSegment: TranscriptSegment | undefined;
  bookmarkedSegmentIndexes: ReturnType<typeof useBookmarks>["bookmarkedSegmentIndexes"];
  roundMenu: ReturnType<typeof roundMenuModel>;
  handleViewRoundReport: () => void;
  handlePracticeAgain: ReturnType<typeof useNewRoundFlow>["request"];
  currentRoundHref: string;
  setShowSettingsDrawer: (open: boolean) => void;
  handleToggleFullscreen: () => void;
  showLearningPanel: boolean;
  setShowLearningPanel: Dispatch<SetStateAction<boolean>>;
}) {
  return (
    <>
      {/* Fullscreen clears the screen (D6): the top bar slides away and comes back
          when the pointer reaches the top edge, or a key moves focus into it. */}
      {isFullscreen && <div aria-hidden="true" data-testid="fullscreen-top-edge" className="peer fixed inset-x-0 top-0 z-30 h-3" />}
      <header
        className={clsx(
          "top-0 w-full border-b border-[var(--border)] px-4 py-1 backdrop-blur-md",
          isFullscreen
            ? "fixed inset-x-0 z-40 -translate-y-full bg-[var(--surface)] shadow-xl transition-transform duration-200 ease-out hover:translate-y-0 focus-within:translate-y-0 peer-hover:translate-y-0"
            : "sticky z-40 bg-[var(--surface)]/80"
        )}
      >
        <div className="mx-auto flex w-full max-w-none items-center justify-between">
          <div className="flex min-w-0 items-center gap-4">
            <PracticeBackLink pathname={`/dictation/${videoId}`} />
            <div className="min-w-0">
              <h1 className="truncate text-sm font-semibold leading-tight text-[var(--text)]">
                {uxState === "loading_transcript" && !transcriptTitle ? (
                  <>
                    <span className="sr-only">Loading the video…</span>
                    <SkeletonLine dark height="h-[17.5px]" width="w-44 max-w-[40vw]" />
                  </>
                ) : (
                  workspaceTitle
                )}
              </h1>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            {user && streakDays > 0 && (
              <div className="hidden items-center gap-1 rounded-lg bg-[var(--accent-soft)] border border-[var(--accent-border)] px-2 py-1 text-[var(--accent)] md:flex sm:gap-1.5 sm:px-2.5">
                <Flame size={14} className="fill-[var(--accent)]/30" />
                <span className="text-xs font-semibold sm:hidden">{streakDays}</span>
                <span className="hidden text-xs font-semibold sm:inline">{streakDays} day streak</span>
              </div>
            )}
            <div className="hidden h-6 w-px bg-[var(--border)] md:block" />
            <div className="hidden md:block">
              <TranscriptDownloadMenu
                segments={segments}
                videoId={videoId}
                title={transcriptTitle}
                version={transcriptVersion}
              />
            </div>
            <button
              onClick={handleToggleCurrentBookmark}
              disabled={!currentSegment}
              aria-pressed={!!currentSegment && bookmarkedSegmentIndexes.has(currentSegIdx)}
              className={clsx(
                "tap hidden h-8 w-8 items-center justify-center rounded-lg border transition-colors disabled:cursor-not-allowed disabled:opacity-40 md:flex",
                currentSegment && bookmarkedSegmentIndexes.has(currentSegIdx)
                  ? "border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent)]"
                  : "border-[var(--border)] bg-[var(--surface-glass)] text-[var(--text-muted)] hover:bg-white/10"
              )}
              title="Bookmark this sentence"
              aria-label="Bookmark this sentence"
            >
              <Bookmark size={15} className={currentSegment && bookmarkedSegmentIndexes.has(currentSegIdx) ? "fill-[var(--accent)]" : undefined} />
            </button>
            <div className="hidden md:block">
              <KeyboardShortcutsButton />
            </div>
            <RoundMenu
              model={roundMenu}
              onViewReport={handleViewRoundReport}
              onNewRound={handlePracticeAgain}
              currentRoundHref={currentRoundHref}
            />
            <button
              onClick={() => setShowSettingsDrawer(true)}
              className="tap flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface-glass)] text-[var(--text-muted)] transition-colors hover:bg-white/10"
              title="Settings"
              aria-label="Open settings"
            >
              <Settings size={15} />
            </button>
            <button
              onClick={handleToggleFullscreen}
              className="tap hidden h-8 w-8 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface-glass)] text-[var(--text-muted)] transition-colors hover:bg-white/10 md:flex"
              title={isFullscreen ? "Exit fullscreen (Esc)" : "Fullscreen: hides the top bar too"}
              aria-label={isFullscreen ? "Exit fullscreen" : "Enter fullscreen"}
            >
              {isFullscreen ? <Minimize size={15} /> : <Maximize size={15} />}
            </button>
            <button
              onClick={() => setShowLearningPanel((prev) => !prev)}
              aria-expanded={showLearningPanel}
              aria-controls={showLearningPanel ? "lesson-panel" : undefined}
              className={clsx(
                "tap flex h-8 w-8 items-center justify-center rounded-lg border transition-colors",
                showLearningPanel
                  ? "border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent)]"
                  : "border-[var(--border)] bg-[var(--surface-glass)] text-[var(--text-muted)] hover:bg-white/10"
              )}
              title="Toggle split view"
              aria-label="Toggle lesson panel split view"
            >
              <Columns2 size={15} />
            </button>
            <UserButton />
          </div>
        </div>
      </header>
    </>
  );
}
