"use client";

import { Fragment, useState } from "react";
import Link from "next/link";
import clsx from "clsx";
import type { LucideIcon } from "lucide-react";
import { ArrowRight, Headphones, Mic, PenTool, Play } from "lucide-react";
import { libraryPracticeHref, listeningText, practiceCoverageText } from "@/components/library/LibraryCard";
import { sentencesHeadline, sentencesToReview } from "@/lib/dashboard/today";
import type { LibraryItem } from "@/lib/types/learning";
import { formatLastActive } from "@/lib/utils/time";
import { CardHeading } from "@/components/CardHeading";
import { NeedsReviewSentences } from "./NeedsReviewSentences";

const MODE_LABEL = { dictation: "Dictation", listening: "Listening", shadowing: "Shadowing" } as const;

const clampRatio = (ratio: number | null | undefined) => Math.min(1, Math.max(0, ratio ?? 0));

function ProgressRow({
  icon: Icon,
  label,
  value,
  ratio,
  barClass,
  valueTestId,
  phrase = false,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  ratio: number | null;
  barClass: string;
  valueTestId?: string;
  /** The value is words ("Listened 72%"), not a number: no monospace. */
  phrase?: boolean;
}) {
  return (
    <div>
      <div className="mb-1 flex items-center justify-between gap-3 text-sm font-medium">
        <span className="flex items-center gap-1.5 text-ink">
          <Icon size={15} aria-hidden="true" className="text-muted" />
          {label}
        </span>
        <span data-testid={valueTestId} className={clsx("font-semibold tabular-nums text-ink", !phrase && "relative top-px font-mono text-[13px]")}>
          {value}
        </span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-line" aria-hidden="true">
        <div className={clsx("animate-progress-fill h-full rounded-full", barClass)} style={{ width: `${clampRatio(ratio) * 100}%` }} />
      </div>
    </div>
  );
}

const thumbnail = (videoId: string, size: "maxresdefault" | "hqdefault") => `https://img.youtube.com/vi/${videoId}/${size}.jpg`;

/**
 * The video's thumbnail, sharp at this size (1280px, 16:9) when YouTube has
 * one: for a video without it YouTube answers with a 120px placeholder rather
 * than an error, so a narrow image (or an error) falls back to the 480px
 * one. It fades in once loaded, over the dark frame.
 */
function Thumbnail({ videoId }: { videoId: string }) {
  const [size, setSize] = useState<"maxresdefault" | "hqdefault">("maxresdefault");
  const [loaded, setLoaded] = useState(false);
  const fallBack = () => (size === "maxresdefault" ? setSize("hqdefault") : undefined);
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      key={size}
      src={thumbnail(videoId, size)}
      alt=""
      data-testid="continue-thumbnail"
      data-loaded={loaded}
      onLoad={(e) => (e.currentTarget.naturalWidth <= 120 && size === "maxresdefault" ? fallBack() : setLoaded(true))}
      onError={fallBack}
      className={clsx(
        "h-full w-full object-cover motion-safe:transition-[opacity,scale] motion-safe:duration-500 motion-safe:group-hover:scale-105",
        loaded ? "opacity-100" : "opacity-0"
      )}
    />
  );
}

/**
 * The Dashboard's primary resume card: the ONE resume item (the top Continue
 * Learning item). Each progress bar is that mode's own canonical coverage
 * (never accuracy, never blended); the overall "x/N sentences practiced"
 * stays the round's headline number. Below it, the round's sentences that
 * need another look (plan §4.5.9): the count from the round's progress,
 * their text from the round report when it agrees, and the one "Review
 * sentences" link on the Dashboard. The hero's Today list jumps here
 * (#continue-sentences). Browsing videos and mistakes lives on My Learning and the Mistakes page.
 */
export function ContinueLearningCard({ item, userId }: { item: LibraryItem; userId?: string }) {
  const toReview = sentencesToReview(item);
  const href = libraryPracticeHref(item);
  const title = item.title ?? `Video ${item.videoId}`;
  const listeningOnly = item.state === "listening" || item.state === "listening_prior_revision";
  const mode = item.lastMode ? MODE_LABEL[item.lastMode] : listeningOnly ? "Listening" : null;
  const round = item.round;
  const progress = round?.progress;
  const required = progress?.requiredSentenceCount ?? null;
  const coverage = practiceCoverageText(item);
  const listening = listeningText(item);
  const listeningRatio = item.listening.listenedThrough ? 1 : item.listening.coverageRatio;
  const lastActive = formatLastActive(item.lastActivityAt);
  // Segment indexes are 0-based and shown +1 (as Bookmarks does). No "of N":
  // the round's required count skips empty segments, the index doesn't.
  const resumeAt =
    round?.status === "active" && (round.currentSegmentIndex > 0 || (progress?.coveredSentences.overall ?? 0) > 0)
      ? round.currentSegmentIndex + 1
      : null;
  const bars = round && progress && required ? { roundNumber: round.roundNumber, progress, required } : null;
  // The round is named once: in the progress panel when it shows, else here.
  const roundInPanel = !!(bars && coverage);
  const meta = [mode, round && !roundInPanel ? `Round ${round.roundNumber}` : null, lastActive ? `Last practiced ${lastActive}` : null].filter(
    (part): part is string => !!part
  );

  return (
    <section
      id="continue-card"
      tabIndex={-1}
      aria-labelledby="continue-learning"
      data-testid="continue-learning"
      className="h-full scroll-mt-28 rounded-2xl border border-line bg-white p-5 shadow-xs outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40 sm:p-6"
    >
      <CardHeading id="continue-learning" icon={Play} title="Pick up where you left off" className="mb-4" />

      <article data-testid={`continue-card-${item.videoId}`} className="min-w-0">
        <div className="mb-4">
          {meta.length > 0 && (
            <p data-testid="continue-meta" className="mb-1 text-sm text-muted">
              {meta.map((part, i) => (
                <Fragment key={part}>
                  {i > 0 && " · "}
                  <span className={i === 0 && mode ? "font-semibold text-ink" : undefined}>{part}</span>
                </Fragment>
              ))}
            </p>
          )}
          <h3 className="line-clamp-2 text-lg font-bold leading-snug text-ink sm:text-xl">{title}</h3>
        </div>

        <div className="grid grid-cols-1 items-center gap-5 md:grid-cols-12 md:gap-6">
          <Link
            href={href}
            tabIndex={-1}
            aria-hidden="true"
            className="group relative block aspect-video overflow-hidden rounded-xl border border-line bg-hero shadow-sm md:col-span-5"
          >
            <Thumbnail videoId={item.videoId} />
            {/* Shade only behind the badge, so the picture stays clear. */}
            {mode && <span className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-black/60 to-transparent" />}
            <span className="absolute inset-0 flex items-center justify-center">
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-white text-primary-600 shadow-lg transition-transform motion-safe:group-hover:scale-110">
                <Play size={20} className="ml-0.5 fill-current" />
              </span>
            </span>
            {mode && (
              <span className="absolute bottom-2.5 right-2.5 rounded-md bg-primary-600 px-2 py-0.5 text-xs font-semibold text-white">{mode}</span>
            )}
          </Link>

          <div className="min-w-0 space-y-3 md:col-span-7">
            {(bars || listening) && (
              <div className="space-y-2.5 rounded-xl border border-line bg-surface p-3">
                {bars && coverage && (
                  <p className="text-sm font-semibold text-ink">
                    Round {bars.roundNumber} progress
                    <span className="font-normal text-muted">
                      {" · "}
                      <span data-testid="continue-coverage">{coverage}</span>
                    </span>
                  </p>
                )}
                {bars && (
                  <>
                    <ProgressRow
                      icon={PenTool}
                      label="Dictation"
                      value={`${bars.progress.coveredSentences.dictation}/${bars.required}`}
                      ratio={bars.progress.coverage.dictation}
                      barClass="bg-primary-600"
                    />
                    <ProgressRow
                      icon={Mic}
                      label="Shadowing"
                      value={`${bars.progress.coveredSentences.shadowing}/${bars.required}`}
                      ratio={bars.progress.coverage.shadowing}
                      barClass="bg-primary-700"
                    />
                  </>
                )}
                {listening && (
                  <ProgressRow
                    icon={Headphones}
                    label="Listening"
                    value={listening}
                    ratio={listeningRatio}
                    barClass="bg-success"
                    valueTestId="continue-listening"
                    phrase
                  />
                )}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-3">
              {resumeAt !== null ? (
                <p data-testid="continue-resume" className="text-sm text-muted">
                  Resume at <span className="font-semibold text-ink">sentence {resumeAt}</span>
                </p>
              ) : (
                <span />
              )}
              <Link
                href={href}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-primary-600 px-5 py-2.5 text-sm font-semibold text-white shadow-xs press hover:bg-primary-700 sm:w-auto sm:grow xl:grow-0"
              >
                Continue learning <ArrowRight size={16} aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>

        {toReview && (
          <div
            id="continue-sentences"
            tabIndex={-1}
            data-testid="continue-sentences"
            className="mt-5 scroll-mt-28 space-y-3 rounded-lg border-t border-line pt-4 outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40"
          >
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
              <h4 className="text-sm font-bold text-ink">{sentencesHeadline(toReview.count)}</h4>
              <Link
                href={`/results/${toReview.roundId}`}
                className="tap inline-flex items-center gap-1 text-sm font-semibold text-primary-600 transition-colors hover:text-primary-700"
              >
                Review sentences <ArrowRight size={15} aria-hidden="true" />
              </Link>
            </div>
            {userId && <NeedsReviewSentences userId={userId} roundId={toReview.roundId} count={toReview.count} />}
          </div>
        )}
      </article>
    </section>
  );
}
