"use client";

import Link from "next/link";
import { Headphones, PlayCircle, Trash2 } from "lucide-react";
import { Badge, ModeBadge, type BadgeTone } from "@/components/Badge";
import { Skeleton, SkeletonLine } from "@/components/Skeleton";
import type { LibraryItem } from "@/lib/types/learning";
import { formatLastActive } from "@/lib/utils/time";

/**
 * Where "Continue"/"Start" opens the video. Without `?mode=` the practice
 * page uses the server's saved last mode (cross-device resume); only a
 * Listening-only video that never had an explicit mode switch is opened in
 * Listening explicitly.
 */
export function libraryPracticeHref(item: LibraryItem): string {
  const listeningOnly = item.state === "listening" || item.state === "listening_prior_revision";
  if (!item.lastMode && listeningOnly) return `/dictation/${item.videoId}?mode=listening`;
  return `/dictation/${item.videoId}`;
}

/** Practice coverage of the card's round — never accuracy (plan §10.3). */
export function practiceCoverageText(item: LibraryItem): string | null {
  const p = item.round?.progress;
  if (!p || !p.requiredSentenceCount) return null;
  return `${p.coveredSentences.overall}/${p.requiredSentenceCount} sentences practiced`;
}

export function listeningText(item: LibraryItem): string | null {
  const l = item.listening;
  if (l.listenedThrough) return "Listened through";
  if (l.coverageRatio !== null && l.coverageRatio > 0) return `Listened ${Math.round(l.coverageRatio * 100)}%`;
  if (l.historyOnOtherRevision) return "Previously listened (script updated)";
  return null;
}

const STATE_BADGE: Record<LibraryItem["state"], { label: string; tone: BadgeTone }> = {
  not_started: { label: "Not started", tone: "neutral" },
  in_progress: { label: "In progress", tone: "primary" },
  completed: { label: "Practice complete", tone: "success" },
  listening: { label: "Listening", tone: "listen" },
  listening_prior_revision: { label: "Listening", tone: "listen" },
};

/**
 * A card's layout (.claude/tabs-polish-plan.md, 3a). Below `sm`, a compact
 * row: the thumbnail (112px) beside the title and badges, everything else
 * full width under them. From `sm`, the card: thumbnail on top, one column
 * under it. Shared with the placeholder.
 */
const CARD =
  "group grid grid-cols-[7rem_minmax(0,1fr)] items-start gap-x-3 gap-y-2.5 rounded-2xl border border-line bg-white p-3 shadow-sm sm:flex sm:flex-col sm:items-stretch sm:gap-4 sm:p-4";
/** Beside the thumbnail on a phone (its two children join the card's grid); from `sm` the column under it. */
const BODY = "contents sm:flex sm:min-w-0 sm:flex-1 sm:flex-col sm:gap-1.5";
/** Under the thumbnail and title on a phone, across both columns. */
const REST = "col-span-2 flex min-w-0 flex-1 flex-col gap-1.5";
/** Listening and the last activity: one line on a phone when they fit, two from `sm`. */
const META = "flex flex-wrap gap-x-3 gap-y-1.5 sm:flex-col";
/** The Library's grid, and its placeholder's. */
export const LIBRARY_GRID = "grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3 2xl:grid-cols-4";

export function LibraryCard({ item, onRemove }: { item: LibraryItem; onRemove?: (item: LibraryItem) => void }) {
  const coverage = practiceCoverageText(item);
  const listening = listeningText(item);
  const progress = item.round?.progress;
  const ratio = progress?.coverage.overall ?? null;
  const badge =
    item.state === "completed" && !item.hasCompletedRound && item.hasLegacyCompletion
      ? { label: "Completed · started before detailed tracking", tone: "reward" as const }
      : STATE_BADGE[item.state];
  // "Review report" opens the card's round — the shared default (the active
  // round, else the latest; fn_video_library) — whenever there is something
  // to review: that round is completed, or an earlier round was. The report
  // page's round selector reaches every other round of the video, so a new
  // active round never hides the earlier reports.
  const hasCompletedReport = item.round?.status === "completed" || item.completedRoundCount > 0 || item.hasLegacyCompletion;
  const reviewRoundId = item.round && hasCompletedReport ? item.round.roundId : null;
  const accuracy = progress?.sentenceAccuracy;
  const lastWhen = formatLastActive(item.state === "not_started" ? item.addedAt : item.lastActivityAt);
  const title = item.title ?? `Video ${item.videoId}`;

  return (
    <article data-testid={`library-card-${item.videoId}`} className={CARD}>
      <Link href={libraryPracticeHref(item)} className="relative aspect-video w-full shrink-0 overflow-hidden rounded-lg bg-hero sm:rounded-xl" aria-label={`Open ${title}`}>
        {/* 320px wide is enough for the phone's 112px thumbnail; the card's needs the 480px one. */}
        <picture className="block h-full w-full">
          <source media="(min-width: 40rem)" srcSet={`https://img.youtube.com/vi/${item.videoId}/hqdefault.jpg`} />
          <img
            src={`https://img.youtube.com/vi/${item.videoId}/mqdefault.jpg`}
            alt=""
            className="h-full w-full object-cover opacity-80 transition-opacity group-hover:opacity-100"
            loading="lazy"
          />
        </picture>
        <span className="absolute inset-0 flex items-center justify-center">
          <PlayCircle className="size-5 fill-white/20 text-white sm:size-7" aria-hidden="true" />
        </span>
      </Link>

      <div className={BODY}>
        <div className="flex min-w-0 flex-col gap-1.5">
          <h3 className="line-clamp-2 text-sm font-semibold leading-5 text-ink sm:text-base sm:leading-6">{title}</h3>
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge tone={badge.tone}>{badge.label}</Badge>
            {item.state === "in_progress" && item.hasCompletedRound && <Badge tone="success">Completed before</Badge>}
            {item.lastMode && <ModeBadge mode={item.lastMode} />}
          </div>
        </div>

        <div className={REST}>
          {coverage && (
            <div data-testid="library-coverage">
              <p className="text-xs text-muted">{coverage}</p>
              {ratio !== null && (
                <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-surface" aria-hidden="true">
                  <div className="animate-progress-fill h-full rounded-full bg-primary-500" style={{ width: `${Math.min(100, Math.max(0, ratio * 100))}%` }} />
                </div>
              )}
            </div>
          )}
          {accuracy && accuracy.practiced > 0 && item.state === "completed" && (
            <p className="text-xs text-muted" data-testid="library-accuracy">
              Sentence accuracy {Math.round((100 * accuracy.correct) / accuracy.practiced)}% ({accuracy.correct}/{accuracy.practiced} latest answers)
            </p>
          )}
          {(listening || lastWhen) && (
            <div className={META}>
              {listening && (
                <p className="flex items-center gap-1 text-xs text-listen" data-testid="library-listening">
                  <Headphones size={12} aria-hidden="true" /> {listening}
                </p>
              )}
              {lastWhen && (
                <p className="text-xs text-muted">
                  {item.state === "not_started" ? "Added" : "Last activity"} {lastWhen}
                </p>
              )}
            </div>
          )}

          {/* Remove sits at the far end of the actions, away from the title and from Continue. */}
          <div className="mt-auto flex flex-wrap items-center gap-2 pt-1">
            <Link
              href={libraryPracticeHref(item)}
              className="tap rounded-xl bg-primary-600 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-primary-700"
            >
              {item.state === "not_started" ? "Start" : item.state === "completed" ? "Open" : "Continue"}
            </Link>
            {reviewRoundId && (
              <Link
                href={`/results/${reviewRoundId}`}
                className="tap rounded-xl border border-line bg-white px-3 py-1.5 text-xs font-semibold text-ink transition-colors hover:bg-surface"
              >
                Review report
              </Link>
            )}
            {onRemove && (
              <button
                type="button"
                onClick={() => onRemove(item)}
                className="tap shrink-0 rounded-lg p-1.5 text-muted transition-colors hover:bg-surface hover:text-danger-ink ml-auto"
                aria-label={`Remove ${title} from your library`}
                title="Remove from library"
              >
                <Trash2 size={15} aria-hidden="true" />
              </button>
            )}
          </div>
        </div>
      </div>
    </article>
  );
}

/**
 * A card while the Library loads (.claude/tabs-polish-plan.md, 2a, 3a): the
 * card's own layout, blocks the size of a video in progress (badges,
 * coverage and its bar, listening and last activity, Continue and Remove).
 * The title takes two lines beside the phone's thumbnail, one from `sm`.
 */
export function LibraryCardSkeleton() {
  return (
    <div className={CARD}>
      <Skeleton className="aspect-video w-full rounded-lg sm:rounded-xl" />
      <div className={BODY}>
        <div className="flex min-w-0 flex-col gap-1.5">
          <div>
            <SkeletonLine height="h-5 sm:h-6" width="w-11/12" />
            <SkeletonLine height="h-5" width="w-1/2" className="sm:hidden" />
          </div>
          <div className="flex gap-1.5">
            <Skeleton className="h-5 w-[5.5rem] rounded-full" />
            <Skeleton className="h-5 w-20 rounded-full" />
          </div>
        </div>
        <div className={REST}>
          <div>
            <SkeletonLine height="h-4" width="w-40" />
            <Skeleton className="mt-1 h-1.5 w-full rounded-full" />
          </div>
          <div className={META}>
            <SkeletonLine height="h-4" width="w-24" />
            <SkeletonLine height="h-4" width="w-36" />
          </div>
          <div className="mt-auto flex items-center gap-2 pt-1">
            <Skeleton className="h-7 w-20 rounded-xl" />
            <Skeleton className="ml-auto size-[27px] shrink-0 rounded-lg" />
          </div>
        </div>
      </div>
    </div>
  );
}

/** The Library's grid while it loads: six cards, more than a phone's screen and two rows on a wide one. */
export function LibraryGridSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading your videos" className={LIBRARY_GRID}>
      {Array.from({ length: 6 }, (_, i) => (
        <LibraryCardSkeleton key={i} />
      ))}
    </div>
  );
}
