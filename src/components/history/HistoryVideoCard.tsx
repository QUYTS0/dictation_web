"use client";

import { useState } from "react";
import Link from "next/link";
import { clsx } from "clsx";
import { Calendar, ChevronDown, Clock, FileText, Headphones, PlayCircle } from "lucide-react";
import { Badge, ModeBadge } from "@/components/Badge";
import { Skeleton, SkeletonLine } from "@/components/Skeleton";
import { RoundReportPanel } from "@/components/report/RoundReportPanel";
import { RoundActions } from "@/components/report/RoundActions";
import { useRoundReportQuery } from "@/lib/queries/roundReport";
import { useHistoryVideoRoundsQuery, useHistoryVideoSessionsQuery } from "@/lib/queries/historySessions";
import type { HistoryRound, HistoryVideo, HistoryVideoSession } from "@/lib/types/learning";
import { formatDurationSeconds, formatLastActive, formatShortDate } from "@/lib/utils/time";
import { pluralize } from "@/lib/utils/sessionLabels";

type RoundLike = Pick<HistoryRound, "status" | "provenance">;

export function roundStatusLabel(r: RoundLike): string {
  // Provenance says when the round STARTED relative to detailed tracking —
  // never how or when it was completed.
  if (r.status === "completed") return r.provenance === "legacy_unverified" ? "Completed · started before detailed tracking" : "Completed";
  if (r.status === "abandoned") return "Replaced by a newer round";
  return "In progress";
}

function coverageText(progress: HistoryRound["progress"]): string {
  if (!progress?.requiredSentenceCount) return "coverage unavailable";
  return `${progress.coveredSentences.overall}/${progress.requiredSentenceCount} sentences practiced`;
}

/** One sitting — compact: no thumbnail, no report link (the card has those). */
function SessionRow({ s }: { s: HistoryVideoSession }) {
  const practiced = s.dictationSentences + s.shadowingSentences > 0;
  return (
    <li className="flex flex-col gap-1 rounded-xl border border-line bg-white p-3 text-xs text-muted" data-testid={`history-session-${s.studySessionId}`}>
      <div className="flex flex-wrap items-center gap-2">
        <span className="flex items-center gap-1 font-semibold text-ink">
          <Calendar size={12} className="text-muted" />
          {formatShortDate(s.startedAt)} · {new Date(s.startedAt).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}
        </span>
        {s.modesUsed.map((m) => (
          <ModeBadge key={m} mode={m} />
        ))}
        <span title="Engaged time, estimated from your activity">Est. active {s.activeSec > 0 ? formatDurationSeconds(s.activeSec) : "—"}</span>
        <span className="text-muted" title="First to last activity — not practice time">
          · span {formatDurationSeconds(s.elapsedSpanSec)}
        </span>
      </div>
      {practiced && (
        <p data-testid="history-sentences">
          {pluralize(s.uniqueSentences, "sentence")} practiced (Dictation {s.dictationSentences} · Shadowing {s.shadowingSentences}
          {s.overlapSentences > 0 ? ` · ${s.overlapSentences} in both` : ""}) · {s.newlyCoveredInRound} new to the round
          {s.dictationLatest.practiced > 0 && ` · ${s.dictationLatest.correct}/${s.dictationLatest.practiced} correct on the latest answer this session`}
        </p>
      )}
      {s.listeningObservedSec > 0 && (
        <p className="flex items-center gap-1 text-listen">
          <Headphones size={12} />
          Listened to {formatDurationSeconds(s.listeningObservedSec)} of video (replays included) ·{" "}
          {formatDurationSeconds(s.listeningNewlyCoveredSec)} newly covered
        </p>
      )}
    </li>
  );
}

/** A collapsed, paged list of sittings — loaded only when opened. */
function SessionsSection({
  userId,
  videoId,
  roundId,
  title,
  count,
}: {
  userId: string;
  videoId: string;
  roundId: string | null;
  title: string;
  count: number;
}) {
  const [open, setOpen] = useState(false);
  const query = useHistoryVideoSessionsQuery(userId, videoId, roundId, open);
  const items = query.data?.pages.flatMap((p) => p.items) ?? [];
  return (
    <details
      className="rounded-2xl border border-line bg-surface p-3"
      onToggle={(e) => setOpen((e.currentTarget as HTMLDetailsElement).open)}
    >
      <summary className="tap cursor-pointer select-none text-sm font-semibold text-ink">
        {title} ({count})
      </summary>
      {open && (
        <div className="mt-2 flex flex-col gap-2">
          {query.isError ? (
            <p className="text-xs text-danger-ink">
              Failed to load study sessions.{" "}
              <button type="button" onClick={() => query.refetch()} className="tap font-semibold underline">
                Retry
              </button>
            </p>
          ) : !query.data ? (
            <p className="text-xs text-muted">Loading…</p>
          ) : items.length === 0 ? (
            <p className="text-xs text-muted">No study sessions recorded.</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {items.map((s) => (
                <SessionRow key={s.studySessionId} s={s} />
              ))}
            </ul>
          )}
          {query.hasNextPage && (
            <button
              type="button"
              onClick={() => query.fetchNextPage()}
              disabled={query.isFetchingNextPage}
              className="tap self-start rounded-lg border border-line bg-white px-3 py-1 text-xs font-semibold text-muted hover:bg-surface disabled:opacity-50"
            >
              {query.isFetchingNextPage ? "Loading…" : "More sessions"}
            </button>
          )}
        </div>
      )}
    </details>
  );
}

/** The selected round's whole-round report — the same component and endpoint as everywhere else. */
function SelectedRoundReport({ userId, roundId }: { userId: string; roundId: string }) {
  const report = useRoundReportQuery(userId, roundId);
  if (report.isError) {
    return (
      <p className="text-xs text-danger-ink">
        Couldn&apos;t load this round&apos;s report.{" "}
        <button type="button" onClick={() => report.refetch()} className="tap font-semibold underline">
          Retry
        </button>
      </p>
    );
  }
  if (!report.data?.round) return <p className="text-xs text-muted">Loading the round report…</p>;
  return (
    <div className="report-light-theme rounded-2xl border border-line bg-white p-4" data-testid={`history-round-report-${roundId}`}>
      <RoundReportPanel
        report={report.data.round}
        dictationEvidence={report.data.dictationEvidence}
        transcriptVersion={report.data.transcriptVersion ?? null}
        listening={report.data.listening ?? null}
        userId={userId}
        shadowingFeedback="collapsed"
        actions={
          <>
            {/* The same next-step table as the completion view (links here: no writes from History). */}
            <RoundActions report={report.data.round} newerActiveRound={report.data.newerActiveRound ?? null} hideViewReport />
            <Link href={`/results/${roundId}`} className="tap inline-flex items-center gap-1.5 rounded-xl border border-line px-3 py-2 text-xs font-semibold text-primary-600 hover:bg-surface">
              <FileText size={14} /> Review report
            </Link>
          </>
        }
      />
    </div>
  );
}

function VideoDetails({
  userId,
  video,
  picked,
  onPick,
}: {
  userId: string;
  video: HistoryVideo;
  /** The round the learner chose on this card (the card's report link follows it). */
  picked: string | null;
  onPick: (roundId: string) => void;
}) {
  const roundsQuery = useHistoryVideoRoundsQuery(userId, video.videoId, true);
  const data = roundsQuery.data;
  const selectedId = picked ?? data?.defaultRoundId ?? video.round?.roundId ?? null;
  const selected = data?.rounds.find((r) => r.roundId === selectedId) ?? null;

  if (roundsQuery.isError) {
    return (
      <p className="text-xs text-danger-ink">
        Failed to load this video&apos;s rounds.{" "}
        <button type="button" onClick={() => roundsQuery.refetch()} className="tap font-semibold underline">
          Retry
        </button>
      </p>
    );
  }
  if (!data) return <p className="text-xs text-muted">Loading…</p>;

  return (
    <div className="flex flex-col gap-3 border-t border-line pt-3">
      {data.rounds.length > 1 && (
        <div className="flex flex-col gap-1.5">
          <p className="text-xs font-semibold text-muted">Rounds</p>
          <div className="flex flex-wrap gap-2 pointer-coarse:gap-y-3" role="group" aria-label="Choose a round">
            {data.rounds.map((r) => (
              <button
                key={r.roundId}
                type="button"
                aria-pressed={r.roundId === selectedId}
                onClick={() => onPick(r.roundId)}
                className={clsx(
                  "tap rounded-xl border px-3 py-1.5 text-left text-xs",
                  r.roundId === selectedId ? "border-primary-400 bg-primary-50 text-primary-700" : "border-line bg-white text-muted hover:bg-surface"
                )}
              >
                <span className="font-semibold">Round {r.roundNumber}</span> · {roundStatusLabel(r)} · {coverageText(r.progress)}
              </button>
            ))}
          </div>
          {data.hasMore && <p className="text-xs text-muted">Showing the 50 most recent rounds.</p>}
        </div>
      )}

      {selected && (
        <>
          <p className="text-sm font-semibold text-ink" data-testid="history-selected-round">
            Round {selected.roundNumber} — {roundStatusLabel(selected)}
          </p>
          <SelectedRoundReport userId={userId} roundId={selected.roundId} />
          {(selected.unattributedAnswers > 0 || selected.unattributedTakes > 0) && (
            <p className="text-xs text-muted" data-testid="history-unattributed">
              Not grouped into a study session:{" "}
              {[
                selected.unattributedAnswers > 0 ? pluralize(selected.unattributedAnswers, "answer") : null,
                selected.unattributedTakes > 0 ? pluralize(selected.unattributedTakes, "recording") : null,
              ]
                .filter(Boolean)
                .join(" · ")}{" "}
              (recorded before sessions were tracked, or with no open session). They are included in the report above.
            </p>
          )}
          <SessionsSection
            key={selected.roundId}
            userId={userId}
            videoId={video.videoId}
            roundId={selected.roundId}
            title={`Study sessions in round ${selected.roundNumber}`}
            count={selected.sessionCount}
          />
        </>
      )}
      {data.roundlessSessionCount > 0 && (
        <SessionsSection
          userId={userId}
          videoId={video.videoId}
          roundId={null}
          title="Listening without a practice round"
          count={data.roundlessSessionCount}
        />
      )}
    </div>
  );
}

/**
 * One History entry per video (migration 042): what the user has studied,
 * when, and the current/latest round's own coverage — with that round's
 * report, the other rounds and the individual sittings one click away.
 */
export function HistoryVideoCard({ userId, video }: { userId: string; video: HistoryVideo }) {
  const [expanded, setExpanded] = useState(false);
  // A round chosen under "Rounds and sessions": the card's own "Review report"
  // then opens THAT round (otherwise the default round — active, else latest).
  const [picked, setPicked] = useState<string | null>(null);
  const r = video.round;
  const title = video.title ?? `Video ${video.videoId}`;
  const listeningOnly = !r;
  const continuing = r?.status === "active" || (listeningOnly && !video.listening.listenedThrough);
  const practiceHref = `/dictation/${video.videoId}${listeningOnly ? "?mode=listening" : ""}`;

  return (
    <article
      data-testid={`history-video-${video.videoId}`}
      className="flex flex-col gap-3 rounded-2xl border border-line bg-white p-4 shadow-xs sm:p-5"
    >
      <div className="flex flex-col gap-4 sm:flex-row">
        <Link
          href={practiceHref}
          className="relative w-full shrink-0 overflow-hidden rounded-2xl bg-hero shadow-md sm:w-44"
          aria-label={`Open ${title}`}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={`https://img.youtube.com/vi/${video.videoId}/hqdefault.jpg`}
            alt=""
            className="aspect-[16/9] h-full w-full object-cover opacity-80"
            loading="lazy"
          />
          <span className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <PlayCircle className="fill-white/20 text-white" size={22} />
          </span>
        </Link>
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <h3 className="font-bold leading-tight text-ink">{title}</h3>
          <div className="flex flex-wrap items-center gap-1.5">
            {r ? (
              <Badge tone={r.status === "completed" ? "success" : r.status === "active" ? "primary" : "neutral"}>
                Round {r.roundNumber}: {roundStatusLabel(r)}
              </Badge>
            ) : (
              <Badge tone="listen">Listening only — no practice round</Badge>
            )}
            {!video.inLibrary && <Badge>Not in your Library</Badge>}
          </div>
          <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted">
            <span className="flex items-center gap-1">
              <Calendar size={13} className="text-muted" /> Last practiced {formatLastActive(video.lastActivityAt)}
            </span>
            <span>
              {pluralize(video.sessionCount, "study session")} · {pluralize(video.roundCount, "round")}
            </span>
            <span className="flex items-center gap-1" title="Engaged time across all of this video's sessions, overlaps counted once — an estimate">
              <Clock size={13} className="text-muted" /> Est. active {video.activeSec > 0 ? formatDurationSeconds(video.activeSec) : "—"} (all sessions)
            </span>
          </div>
          {r && (
            <p className="text-xs text-ink" data-testid="history-round-coverage">
              Round {r.roundNumber} coverage: {coverageText(r.progress)}
            </p>
          )}
          {video.listening.hasHistory && (
            <p className="flex items-center gap-1 text-xs text-listen">
              <Headphones size={12} />
              {video.listening.coverageRatio !== null
                ? `Listening (current script): ${Math.round(video.listening.coverageRatio * 100)}%${video.listening.listenedThrough ? " — listened through" : ""}`
                : "Listening history on an earlier script version"}
            </p>
          )}
          <div className="mt-1 flex flex-wrap gap-2 pointer-coarse:gap-y-3">
            {r && (
              <Link
                href={`/results/${picked ?? r.roundId}`}
                className="tap inline-flex items-center gap-1 rounded-xl border border-line bg-white px-3 py-1.5 text-xs font-semibold text-primary-600 hover:bg-surface"
              >
                <FileText size={13} /> Review report
              </Link>
            )}
            <Link
              href={practiceHref}
              className="tap inline-flex items-center gap-1 rounded-xl bg-primary-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-primary-700"
            >
              <PlayCircle size={13} /> {continuing ? "Continue" : "Open"}
            </Link>
            <button
              type="button"
              aria-expanded={expanded}
              onClick={() => setExpanded((x) => !x)}
              className="tap inline-flex items-center gap-1 rounded-xl border border-line bg-white px-3 py-1.5 text-xs font-semibold text-muted hover:bg-surface"
            >
              <ChevronDown size={13} className={clsx("transition-transform", expanded && "rotate-180")} />
              {expanded ? "Hide details" : "Rounds and sessions"}
            </button>
          </div>
        </div>
      </div>
      {expanded && <VideoDetails userId={userId} video={video} picked={picked} onPick={setPicked} />}
    </article>
  );
}

/**
 * A video card while History loads (.claude/tabs-polish-plan.md, 2a): the
 * card's own classes; title, round badge, the details line (two lines on a
 * phone), coverage and the three buttons at their real widths, so they wrap
 * where the real ones do.
 */
export function HistoryVideoCardSkeleton() {
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-line bg-white p-4 shadow-xs sm:p-5">
      <div className="flex flex-col gap-4 sm:flex-row">
        <Skeleton className="aspect-video w-full shrink-0 rounded-2xl sm:aspect-auto sm:w-44" />
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <SkeletonLine height="h-5" width="w-2/3" />
          <Skeleton className="h-5 w-32 rounded-full" />
          <div className="flex flex-col gap-1">
            <SkeletonLine height="h-4" width="w-11/12 sm:w-4/5" />
            <SkeletonLine height="h-4" width="w-1/2" className="sm:hidden" />
          </div>
          <SkeletonLine height="h-4" width="w-56 max-w-full" />
          <div className="mt-1 flex flex-wrap gap-2 pointer-coarse:gap-y-3">
            <Skeleton className="h-[30px] w-[7.25rem] rounded-xl" />
            <Skeleton className="h-[28px] w-[5.75rem] rounded-xl" />
            <Skeleton className="h-[30px] w-[9.5rem] rounded-xl" />
          </div>
        </div>
      </div>
    </div>
  );
}
