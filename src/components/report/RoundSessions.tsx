"use client";

import { useState } from "react";
import { Calendar, Headphones } from "lucide-react";
import { ModeBadge } from "@/components/Badge";
import { SkeletonLine } from "@/components/Skeleton";
import { useHistoryVideoRoundsQuery, useHistoryVideoSessionsQuery } from "@/lib/queries/historySessions";
import type { HistoryVideoSession } from "@/lib/types/learning";
import { formatDurationSeconds, formatShortDate } from "@/lib/utils/time";
import { pluralize } from "@/lib/utils/sessionLabels";

/** One sitting: when, the modes used, the estimated active time, what was practised or listened to. */
function SessionRow({ s }: { s: HistoryVideoSession }) {
  const practiced = s.dictationSentences + s.shadowingSentences > 0;
  return (
    <li className="flex flex-col gap-1 rounded-xl border border-line bg-white p-3 text-xs text-muted" data-testid={`history-session-${s.studySessionId}`}>
      <div className="flex flex-wrap items-center gap-2">
        <span className="flex items-center gap-1 font-semibold text-ink">
          <Calendar size={12} className="text-muted" aria-hidden="true" />
          {formatShortDate(s.startedAt)} · {new Date(s.startedAt).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}
        </span>
        {s.modesUsed.map((m) => (
          <ModeBadge key={m} mode={m} />
        ))}
        <span title="Engaged time, estimated from your activity">Est. active {s.activeSec > 0 ? formatDurationSeconds(s.activeSec) : "—"}</span>
        <span title="First to last activity — not practice time">· span {formatDurationSeconds(s.elapsedSpanSec)}</span>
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
          <Headphones size={12} aria-hidden="true" />
          Listened to {formatDurationSeconds(s.listeningObservedSec)} of video (replays included) · {formatDurationSeconds(s.listeningNewlyCoveredSec)} newly covered
        </p>
      )}
    </li>
  );
}

/** A closed, paged list of sittings, loaded only when opened. */
function SessionsList({ userId, videoId, roundId, title, count }: { userId: string; videoId: string; roundId: string | null; title: string; count: number | undefined }) {
  const [open, setOpen] = useState(false);
  const query = useHistoryVideoSessionsQuery(userId, videoId, roundId, open);
  const items = query.data?.pages.flatMap((p) => p.items ?? []) ?? [];
  return (
    <details className="rounded-xl border border-line bg-surface p-3" onToggle={(e) => setOpen((e.currentTarget as HTMLDetailsElement).open)}>
      <summary className="tap cursor-pointer select-none text-sm font-semibold text-ink">
        {title}
        {count !== undefined && <span className="tabular-nums"> ({count})</span>}
      </summary>
      {open && (
        <div className="mt-2 flex flex-col gap-2">
          {query.isError ? (
            <p className="text-sm text-danger-ink">
              Couldn&apos;t load the study sessions.{" "}
              <button type="button" onClick={() => query.refetch()} className="tap font-semibold underline">
                Retry
              </button>
            </p>
          ) : !query.data ? (
            <div aria-busy="true" aria-label="Loading study sessions" className="flex flex-col gap-2">
              {[0, 1].map((i) => (
                <div key={i} className="rounded-xl border border-line bg-white p-3">
                  <SkeletonLine height="h-5" width="w-56 max-w-full" />
                  <SkeletonLine height="h-4" width="w-3/4" />
                </div>
              ))}
            </div>
          ) : items.length === 0 ? (
            <p className="text-sm text-muted">No study sessions recorded.</p>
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
              className="tap self-start rounded-lg border border-line bg-white px-3 py-1.5 text-xs font-semibold text-muted hover:bg-surface disabled:opacity-50"
            >
              {query.isFetchingNextPage ? "Loading…" : "More sessions"}
            </button>
          )}
        </div>
      )}
    </details>
  );
}

/**
 * The sittings of a round, and the video's Listening-only sittings
 * (.claude/tabs-polish-plan.md, 4b; History's list before 4a): each list
 * closed until opened, its count from the video's rounds.
 */
export function RoundSessions({ userId, videoId, roundId, roundNumber }: { userId: string; videoId: string; roundId: string; roundNumber: number }) {
  const rounds = useHistoryVideoRoundsQuery(userId, videoId, true);
  const count = rounds.data?.rounds?.find((r) => r.roundId === roundId)?.sessionCount;
  const roundless = rounds.data?.roundlessSessionCount ?? 0;
  return (
    <div className="flex flex-col gap-2" data-testid="round-sessions">
      <SessionsList key={roundId} userId={userId} videoId={videoId} roundId={roundId} title={`Study sessions in round ${roundNumber}`} count={count} />
      {roundless > 0 && <SessionsList userId={userId} videoId={videoId} roundId={null} title="Listening without a practice round" count={roundless} />}
    </div>
  );
}
