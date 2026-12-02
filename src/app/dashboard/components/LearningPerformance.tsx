"use client";

import { useEffect, useRef, useState } from "react";
import type { LucideIcon } from "lucide-react";
import { BarChart3, Clock, Mic2, Target } from "lucide-react";
import clsx from "clsx";
import { formatAggregateScore } from "@/lib/practice/scoreFormat";
import { formatDurationSeconds } from "@/lib/utils/time";
import { formatDayKey, formatDayMinutesLong, formatDayMinutesShort, lastSevenDays } from "@/lib/dashboard/week";
import type { DashboardSummary, DashboardWeek } from "@/lib/types/learning";
import { CardHeading } from "@/components/CardHeading";
import { WeekBarsSkeleton } from "./DashboardSkeleton";
import { PERFORMANCE_CARD, PERFORMANCE_CARDS, PERFORMANCE_ROW } from "./performanceRow";

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
const clampPct = (pct: number) => Math.min(100, Math.max(0, pct));

interface Metric {
  key: "active" | "accuracy" | "pronunciation";
  icon: LucideIcon;
  iconClass: string;
  label: string;
  value: string;
  suffix?: string;
  note: string;
  /** 0–100 ring beside the number, or null for none. */
  ring: { pct: number; className: string } | null;
}

/**
 * A 0–100 value as a ring (decorative: the number beside it says the same).
 * It shows its value as it appears and slides when that changes; smaller in
 * a narrow card.
 */
function MetricRing({ pct, className }: { pct: number; className: string }) {
  const value = clampPct(pct);
  return (
    <svg viewBox="0 0 88 88" aria-hidden="true" data-testid="metric-ring" className="size-[88px] shrink-0 -rotate-90 @max-[14rem]:size-16">
      <circle cx="44" cy="44" r="38" fill="none" strokeWidth="8" className="stroke-line" />
      {value > 0 && (
        <circle
          cx="44"
          cy="44"
          r="38"
          fill="none"
          strokeWidth="8"
          strokeLinecap="round"
          pathLength={100}
          strokeDasharray="100"
          style={{ strokeDashoffset: 100 - value }}
          className={clsx("animate-gauge-fill", className)}
        />
      )}
    </svg>
  );
}

/** Whether an element scrolls sideways now (a phone's swipe row), for keyboard access. */
function useScrollsSideways(ref: React.RefObject<HTMLElement | null>): boolean {
  const [scrolls, setScrolls] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => setScrolls(el.scrollWidth > el.clientWidth + 1));
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref]);
  return scrolls;
}

/**
 * "Learning performance" — the three canonical outcome metrics, each its own
 * card and its own number (§6.8: never recomputed or blended here), and the
 * non-zero video counts beside the section heading. Descriptive only: no
 * rankings, trends or praise labels. Accuracy and pronunciation show their
 * value as a ring too (none when there is no value: never an empty ring that
 * could read as 0). The first card charts the last 7 local days' active time
 * when the week is available — the same union rule as its total, per day,
 * each day's minutes written above its bar; while the week loads, its place
 * is kept. On a phone the cards are a swipe row (performanceRow.ts); while it
 * scrolls it is a named, focusable region, so arrow keys scroll it too.
 */
export function LearningPerformance({ summary, week, weekPending = false }: { summary: DashboardSummary; week?: DashboardWeek; weekPending?: boolean }) {
  const { activeTime, sentenceAccuracy: acc, shadowing } = summary;
  const azure = shadowing.azure;
  const rowRef = useRef<HTMLDivElement>(null);
  const swipes = useScrollsSideways(rowRef);
  const accuracyPct = acc.practiced > 0 ? Math.round((100 * acc.correct) / acc.practiced) : null;

  const metrics: Metric[] = [
    {
      key: "active",
      icon: Clock,
      iconClass: "text-primary-600",
      label: "Est. active practice",
      value: activeTime.activeSec > 0 ? formatDurationSeconds(activeTime.activeSec) : "—",
      note:
        activeTime.sessionCount > 0 ? `Across ${plural(activeTime.sessionCount, "study session", "study sessions")}` : "No practice tracked yet",
      ring: null,
    },
    {
      key: "accuracy",
      icon: Target,
      iconClass: "text-success",
      label: "Sentence accuracy",
      value: accuracyPct !== null ? `${accuracyPct}%` : "—",
      note: acc.practiced > 0 ? `${acc.correct}/${acc.practiced} latest answers` : "No Dictation answers yet",
      ring: accuracyPct !== null ? { pct: accuracyPct, className: "stroke-success" } : null,
    },
    {
      key: "pronunciation",
      icon: Mic2,
      iconClass: "text-primary-600",
      label: "Pronunciation",
      value: formatAggregateScore(azure.pronunciation),
      suffix: azure.pronunciation !== null ? "/ 100" : undefined,
      note: azure.evaluatedSentences > 0 ? plural(azure.evaluatedSentences, "scored sentence", "scored sentences") : "No scored sentences yet",
      ring: azure.pronunciation !== null ? { pct: azure.pronunciation, className: "stroke-primary-600" } : null,
    },
  ];

  const videos = [
    summary.inProgressVideos > 0 && plural(summary.inProgressVideos, "video in progress", "videos in progress"),
    summary.listenedThroughVideos > 0 && `${summary.listenedThroughVideos} listened through`,
    summary.completedVideos > 0 && `${summary.completedVideos} completed`,
    summary.legacyCompletedVideos > 0 && `+${summary.legacyCompletedVideos} completed in rounds started before detailed tracking`,
  ].filter((s): s is string => !!s);

  return (
    <section aria-labelledby="progress-heading" data-testid="your-progress" className="space-y-3.5">
      <CardHeading
        id="progress-heading"
        icon={BarChart3}
        title="Learning performance"
        sub={
          activeTime.trackedSince
            ? `Tracked since ${new Date(activeTime.trackedSince).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}`
            : undefined
        }
        action={
          videos.length > 0 && (
            <p data-testid="progress-videos" className="text-sm text-muted">
              {videos.join(" · ")}
            </p>
          )
        }
      />

      <div
        ref={rowRef}
        role={swipes ? "region" : undefined}
        aria-label={swipes ? "Learning performance cards, scroll sideways for more" : undefined}
        tabIndex={swipes ? 0 : undefined}
        data-testid="progress-row"
        className={PERFORMANCE_ROW}
      >
      <dl className={PERFORMANCE_CARDS}>
        {metrics.map((m) => {
          const Icon = m.icon;
          const number = (
            <span className="flex items-baseline gap-2">
              <span className="font-mono text-3xl font-bold tracking-tight tabular-nums text-ink @max-[14rem]:text-2xl">{m.value}</span>
              {m.suffix && <span className="font-mono text-sm text-muted">{m.suffix}</span>}
            </span>
          );
          return (
            <div key={m.key} data-testid={`progress-${m.key}`} className={clsx("@container flex flex-col gap-3 rounded-2xl border border-line bg-white p-5 shadow-xs", PERFORMANCE_CARD)}>
              <dt className="flex items-center gap-1.5 text-sm font-semibold text-ink">
                <Icon size={15} className={m.iconClass} aria-hidden="true" />
                {m.label}
              </dt>
              {m.key === "active" ? (
                <>
                  <dd>{number}</dd>
                  <dd className="text-sm text-muted">{m.note}</dd>
                  {week ? (
                    <SevenDayChart week={week} />
                  ) : (
                    weekPending && (
                      <dd aria-hidden="true" className="mt-auto pt-1">
                        <WeekBarsSkeleton />
                      </dd>
                    )
                  )}
                </>
              ) : (
                // The number and its ring share the card's height: centred, the ring on the right.
                <dd className="flex flex-1 items-center justify-between gap-3">
                  <span className="min-w-0">
                    {number}
                    <span className="mt-1 block text-sm text-muted">{m.note}</span>
                  </span>
                  {m.ring && <MetricRing pct={m.ring.pct} className={m.ring.className} />}
                </dd>
              )}
            </div>
          );
        })}
      </dl>
      </div>
    </section>
  );
}

/**
 * The last 7 local days of active time, oldest first: each day's minutes
 * above its bar and its weekday under it, today in full color. One image for
 * screen readers (its name lists every day), so the labels add no Tab stops.
 */
function SevenDayChart({ week }: { week: DashboardWeek }) {
  const days = lastSevenDays(week);
  const max = Math.max(...days.map((d) => d.activeSec), 0);
  const label = `Active practice, last 7 days: ${days.map((d) => `${formatDayKey(d.date)} ${formatDayMinutesLong(d.activeSec)}`).join("; ")}`;
  return (
    <dd data-testid="progress-week-bars" className="mt-auto pt-1">
      <div role="img" aria-label={label} className="grid h-24 grid-cols-7 gap-1">
        {days.map((d, i) => {
          const isToday = i === days.length - 1;
          const practiced = d.activeSec > 0;
          return (
            <div key={d.date} className="flex min-w-0 flex-col items-center">
              <span className={clsx("h-4 whitespace-nowrap text-xs leading-4 tabular-nums tracking-tight", practiced ? "text-ink" : "text-muted", isToday && "font-semibold")}>
                {formatDayMinutesShort(d.activeSec)}
              </span>
              <span className="flex w-full flex-1 items-end justify-center pb-1 pt-1">
                <span
                  className={clsx(
                    "animate-bar-grow block w-full max-w-8 rounded-t-sm",
                    !practiced ? "bg-line" : isToday ? "bg-primary-600" : "bg-primary-300"
                  )}
                  style={{ height: practiced && max > 0 ? `${Math.max(8, (100 * d.activeSec) / max)}%` : "2px" }}
                />
              </span>
              <span className={clsx("h-4 text-xs leading-4", isToday ? "font-bold text-primary-700" : "text-muted")}>
                {formatDayKey(d.date, { weekday: "narrow" })}
              </span>
            </div>
          );
        })}
      </div>
      <p className="mt-1.5 text-xs font-medium text-muted">Last 7 days</p>
    </dd>
  );
}
