"use client";

import { useId, useRef, useState, type Ref } from "react";
import Link from "next/link";
import clsx from "clsx";
import { useQueryClient } from "@tanstack/react-query";
import { AlertCircle, ArrowRight, ChevronDown } from "lucide-react";
import type { ErrorType } from "@/lib/types";
import { errorTypeDescription, errorTypeLabel } from "@/lib/constants/errorTypes";
import { mistakeExampleQueryOptions, useDashboardMistakeExampleQuery } from "@/lib/queries/dashboard";
import { formatLastActive } from "@/lib/utils/time";
import { CardHeading } from "@/components/CardHeading";
import { DiagnosticsBodySkeleton, MistakeExampleSkeleton } from "./DashboardSkeleton";

interface ErrorPattern {
  errorType: ErrorType;
  count: number;
  percentage: number;
}

/**
 * Recorded Dictation mistake types, most common first (existing error-pattern
 * data). Descriptive only: the one sentence states which type is most common
 * — never a cause, a trend or a prescription.
 */
export function mostCommonMistakeLine(patterns: ErrorPattern[]): string | null {
  if (patterns.length === 0) return null;
  const max = Math.max(...patterns.map((p) => p.count));
  const top = patterns.filter((p) => p.count === max).map((p) => errorTypeLabel(p.errorType));
  if (top.length === 1) return `${top[0]} is your most common recorded mistake.`;
  if (top.length === patterns.length && top.length > 2) return "Your recorded mistakes are spread evenly across these types.";
  const names = top.map((l, i) => (i === 0 ? l : l.toLowerCase()));
  const list = `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
  return `${list} are your most common recorded mistakes.`;
}

function ExamplePanel({
  userId,
  errorType,
  ref,
  keepHeightPx,
}: {
  userId: string | undefined;
  errorType: ErrorType;
  ref: Ref<HTMLDivElement>;
  /** The panel's height before the type changed: kept while the new example loads. */
  keepHeightPx: number | null;
}) {
  const example = useDashboardMistakeExampleQuery(userId, errorType);
  const label = errorTypeLabel(errorType);

  return (
    <div
      ref={ref}
      data-testid="mistake-example-panel"
      className="space-y-3 rounded-xl border border-line bg-surface p-4"
      style={example.isPending && keepHeightPx !== null ? { minHeight: keepHeightPx } : undefined}
    >
      {/* On a phone the button that opens the panel names it instead. */}
      <p className="text-xs font-bold uppercase tracking-wider text-ink max-md:hidden">Example: {label}</p>
      <p className="text-sm text-muted">{errorTypeDescription(errorType)}</p>
      {example.isPending ? (
        <MistakeExampleSkeleton />
      ) : example.isError ? (
        <p className="text-sm text-muted">Couldn&apos;t load an example.</p>
      ) : !example.data ? (
        <p className="text-sm text-muted">No example to show for this type yet.</p>
      ) : (
        <>
          <dl data-testid="mistake-example" className="space-y-1.5 rounded-lg border border-line bg-white p-3 text-sm">
            <div className="flex items-start gap-2">
              <dt className="shrink-0 font-bold text-red-600">Your answer:</dt>
              <dd className="text-red-600 line-through decoration-red-300">&ldquo;{example.data.userText}&rdquo;</dd>
            </div>
            <div className="flex items-start gap-2">
              <dt className="shrink-0 font-bold text-emerald-700">Correct:</dt>
              <dd className="font-semibold text-emerald-700">&ldquo;{example.data.expectedText}&rdquo;</dd>
            </div>
          </dl>
          <p className="text-xs text-muted">
            {[example.data.videoTitle, formatLastActive(example.data.createdAt)].filter(Boolean).join(" · ")}
          </p>
          {example.data.explanation && (
            <div className="rounded-lg border border-line bg-white p-2.5 text-sm text-ink">
              <p className="mb-0.5 font-semibold text-primary-600">Saved explanation</p>
              <p className="whitespace-pre-wrap">{example.data.explanation}</p>
            </div>
          )}
        </>
      )}
    </div>
  );
}

/**
 * "Needs attention · error diagnostics" (plan §1): selectable frequency
 * bars, and for the selected type its meaning, the latest real mistake of
 * that type and its saved explanation, plus a link to all of them on the
 * Mistakes page (which reads `?errorType=`), and one to every mistake. Pointing at a type reads its example
 * ahead; while one loads, the panel keeps its height (never the old example
 * under the new heading). On a phone (below md) the example is closed until a
 * type is picked, and can be closed again: the card is about 40% shorter.
 */
export function NeedsAttentionCard({ userId, patterns, loading }: { userId: string | undefined; patterns: ErrorPattern[]; loading: boolean }) {
  const queryClient = useQueryClient();
  const [selected, setSelected] = useState<ErrorType | null>(null);
  const [keepHeightPx, setKeepHeightPx] = useState<number | null>(null);
  // Phones only (CSS): whether the example is open.
  const [exampleOpen, setExampleOpen] = useState(false);
  const exampleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  // The placeholder was on screen: the diagnostics fade in over it.
  const [wasLoading] = useState(loading);
  const readAhead = (errorType: ErrorType) => {
    if (userId) void queryClient.prefetchQuery(mistakeExampleQueryOptions(userId, errorType));
  };
  const active = patterns.find((p) => p.errorType === selected) ?? patterns[0] ?? null;

  return (
    <section
      aria-labelledby="needs-attention-heading"
      data-testid="needs-attention"
      className="@container h-full rounded-2xl border border-line bg-white p-5 shadow-xs sm:p-6"
    >
      <CardHeading
        id="needs-attention-heading"
        icon={AlertCircle}
        tone="danger"
        title="Needs attention"
        className="mb-5"
        sub={loading ? "" : (mostCommonMistakeLine(patterns) ?? undefined)}
        action={
          active && (
            <Link
              href={`/mistakes?errorType=${encodeURIComponent(active.errorType)}`}
              className="tap inline-flex items-center gap-1.5 rounded-xl border border-line bg-primary-50 px-4 py-[7px] text-sm font-semibold text-primary-700 press hover:border-primary-500/40 hover:bg-primary-100"
            >
              Review {errorTypeLabel(active.errorType).toLowerCase()} mistakes <ArrowRight size={15} aria-hidden="true" />
            </Link>
          )
        }
      />

      {loading ? (
        <DiagnosticsBodySkeleton />
      ) : !active ? (
        <p className="text-sm text-muted">No mistakes recorded yet.</p>
      ) : (
        <div className={clsx("grid items-start gap-5 @3xl:grid-cols-12", wasLoading && "animate-content-in")}>
          <div className="space-y-2.5 @3xl:col-span-5">
            {/* The way to every mistake: on the label's own line, so the card's layout doesn't change. */}
            <p className="flex items-center justify-between gap-2 text-sm font-semibold text-muted">
              Mistakes by type
              <Link href="/mistakes" className="tap inline-flex items-center gap-1 whitespace-nowrap text-primary-600 hover:text-primary-700">
                All {patterns.reduce((n, p) => n + p.count, 0)} mistakes <ArrowRight size={14} aria-hidden="true" />
              </Link>
            </p>
            <ul className="space-y-2">
              {patterns.map((p) => {
                const isActive = p.errorType === active.errorType;
                return (
                  <li key={p.errorType}>
                    <button
                      type="button"
                      aria-pressed={isActive}
                      onPointerEnter={() => readAhead(p.errorType)}
                      onFocus={() => readAhead(p.errorType)}
                      onClick={() => {
                        setKeepHeightPx(panelRef.current?.offsetHeight || null);
                        setSelected(p.errorType);
                        setExampleOpen(true);
                      }}
                      className={clsx(
                        "w-full rounded-xl border p-3 text-left press",
                        isActive ? "border-primary-600 bg-surface" : "border-line hover:border-primary-500/40"
                      )}
                    >
                      <span className="mb-1.5 flex items-baseline justify-between gap-2 text-sm">
                        <span className="font-bold text-ink">{errorTypeLabel(p.errorType)}</span>
                        <span className="font-mono text-[13px] tabular-nums text-muted">
                          {p.count} ({p.percentage}%)
                        </span>
                      </span>
                      <span className="block h-1.5 w-full overflow-hidden rounded-full bg-line" aria-hidden="true">
                        <span
                          className={clsx("animate-progress-fill block h-full rounded-full", isActive ? "bg-primary-600" : "bg-muted/50")}
                          style={{ width: `${Math.min(100, Math.max(0, p.percentage))}%` }}
                        />
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
          <div className="@3xl:col-span-7">
            <button
              type="button"
              aria-expanded={exampleOpen}
              aria-controls={exampleId}
              onClick={() => setExampleOpen((o) => !o)}
              className="flex w-full items-center justify-between gap-2 rounded-xl border border-line bg-surface px-4 py-3 text-left text-sm font-semibold text-ink press hover:border-primary-500/40 md:hidden"
            >
              Example: {errorTypeLabel(active.errorType)}
              <ChevronDown size={16} aria-hidden="true" className={clsx("shrink-0 text-muted transition-transform", exampleOpen && "rotate-180")} />
            </button>
            <div id={exampleId} className={clsx("max-md:mt-3", !exampleOpen && "max-md:hidden")}>
              <ExamplePanel ref={panelRef} userId={userId} errorType={active.errorType} keepHeightPx={keepHeightPx} />
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
