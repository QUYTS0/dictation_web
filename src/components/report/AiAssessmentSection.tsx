"use client";

import { AlertTriangle, Lightbulb, Loader2, Sparkles, ThumbsUp } from "lucide-react";
import { clsx } from "clsx";
import type { ReportAiView } from "@/lib/ai/types";
import type { useAiAssessment } from "@/lib/ai/useAiAssessment";

const COST = "Uses up to 2 AI requests.";
const MAX_BATCH = 35;

type Ai = ReturnType<typeof useAiAssessment>;

function QuotaLine({ quota }: { quota: Ai["quota"] }) {
  if (!quota) return null;
  if (!quota.configured) return <p className="text-xs text-muted">AI usage isn&apos;t tracked on this server.</p>;
  const left = Math.max(quota.rpdLimit - quota.rpdUsed, 0);
  const userLeft = quota.userRpdLimit !== undefined ? Math.max(quota.userRpdLimit - (quota.userRpdUsed ?? 0), 0) : null;
  return (
    <p className="text-xs text-muted" data-testid="ai-quota">
      {left}/{quota.rpdLimit} AI requests left today (shared app limit)
      {userLeft !== null ? ` · ${userLeft}/${quota.userRpdLimit} for you` : ""} · resets {quota.resetsAt}
    </p>
  );
}

/**
 * The report page's AI block (Learning Reports P5). Shows the saved
 * assessment (or the legacy one, labelled), its freshness and version as two
 * separate facts, explicit costed actions, partial coverage and unsaved
 * output. Never starts anything by itself. A plain card in the app's
 * colours (.claude/app-audit-followups-plan.md, phase 2): it was the last
 * frosted-glass panel on the report.
 */
export function AiAssessmentSection({
  view,
  ai,
  selectedForReexplain,
  onClearSelection,
}: {
  view: ReportAiView | null;
  ai: Ai;
  selectedForReexplain: number[];
  onClearSelection: () => void;
}) {
  const accepted = ai.unsavedOverview?.payload
    ? { payload: ai.unsavedOverview.payload, meta: ai.unsavedOverview.meta ?? null, unsaved: true as const }
    : view?.accepted
      ? { payload: view.accepted.payload, meta: view.accepted.meta, unsaved: false as const }
      : null;
  const legacy = !accepted ? view?.legacy ?? null : null;
  const quotaExhausted = Boolean(
    ai.quota?.configured && (ai.quota.rpdUsed >= ai.quota.rpdLimit || (ai.quota.userRpdLimit !== undefined && (ai.quota.userRpdUsed ?? 0) >= ai.quota.userRpdLimit))
  );
  const disabled = ai.busy !== null || quotaExhausted || ai.polling;

  // Two separate facts, two separate labels — never merged, never automatic.
  let state: { label: string; action: string | null } = { label: "No AI assessment yet.", action: "Generate assessment" };
  if (view?.accepted && !ai.unsavedOverview) {
    if (!view.accepted.fresh) state = { label: "Practice changed since this assessment.", action: "Update assessment" };
    else if (!view.accepted.contentCurrent) state = { label: "Made with an earlier assessment version.", action: "Regenerate assessment" };
    else state = { label: "Based on your current answers.", action: null };
  } else if (legacy) {
    state = { label: "Earlier assessment (earlier format, freshness unknown).", action: "Generate assessment" };
  } else if (ai.unsavedOverview) {
    state = { label: "Not saved yet.", action: null };
  }
  const missing = view?.targets.missing ?? 0;

  return (
    <section className="rounded-2xl border border-line bg-white p-5 shadow-xs" aria-labelledby="ai-assessment-heading">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="ai-assessment-heading" className="flex items-center gap-2 text-sm font-semibold text-ink">
            <Sparkles size={16} aria-hidden="true" className="text-primary-600" />
            AI Assessment
          </h2>
          <p className="mt-1 text-xs text-muted" data-testid="ai-state">
            {ai.polling ? (
              <span className="inline-flex items-center gap-1">
                <Loader2 size={12} className="animate-spin" /> Generating a new assessment…
                {accepted || legacy ? " The last saved one stays shown until then." : ""}
              </span>
            ) : (
              state.label
            )}
          </p>
        </div>
        <div className="flex flex-col items-end gap-1">
          {state.action && (
            <button
              type="button"
              onClick={ai.generate}
              disabled={disabled}
              className={clsx(
                "flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-semibold transition-colors",
                disabled ? "cursor-not-allowed bg-surface text-muted" : "bg-primary-600 text-white hover:bg-primary-700"
              )}
            >
              <Sparkles size={13} aria-hidden="true" />
              {ai.busy === "generate" ? "Generating…" : state.action}
            </button>
          )}
          {state.action && <p className="text-xs text-muted">{COST}</p>}
          <QuotaLine quota={ai.quota} />
        </div>
      </div>

      {ai.messages.length > 0 && (
        <ul className="mb-3 flex flex-col gap-1" aria-live="polite">
          {ai.messages.map((m, i) => (
            <li key={i} role={m.tone === "error" ? "alert" : undefined} className={clsx("text-sm", m.tone === "error" ? "text-danger-ink" : m.tone === "warn" ? "text-reward-ink" : "text-ink")}>
              {m.text}
            </li>
          ))}
        </ul>
      )}

      {ai.pending.length > 0 && (
        <div className="mb-3 flex flex-wrap items-center gap-2 rounded-xl border border-reward/40 bg-reward/10 px-3 py-2 text-sm text-reward-ink" role="status">
          <span>Not saved yet — {ai.pending.length === 1 ? "1 result" : `${ai.pending.length} results`} waiting.</span>
          <button type="button" onClick={ai.saveNow} disabled={ai.busy !== null} className="rounded-full bg-primary-600 px-3 py-1 text-xs font-semibold text-white hover:bg-primary-700 disabled:opacity-50">
            {ai.busy === "save" ? "Saving…" : "Save"}
          </button>
          {ai.storageWarning && <span className="text-xs">This browser can&apos;t keep it across a reload — save before leaving.</span>}
        </div>
      )}

      {accepted ? (
        <div className="flex flex-col gap-4">
          {accepted.meta && (
            <p className="text-xs font-medium text-muted" data-testid="ai-disclosure">
              Gemini saw {accepted.meta.evidence.individual} sentence{accepted.meta.evidence.individual === 1 ? "" : "s"} individually
              {accepted.meta.evidence.aggregateOnly > 0 ? ` and ${accepted.meta.evidence.aggregateOnly} only as counts` : ""}; the statistics above cover every sentence.
              {accepted.meta.truncated ? " The response was cut off, so it may be incomplete." : ""}
              {accepted.meta.generatedAt ? ` Generated ${new Date(accepted.meta.generatedAt).toLocaleString()}.` : ""}
            </p>
          )}
          <p className="text-base font-medium leading-relaxed text-ink">{accepted.payload.overview}</p>
          <div className="grid gap-4 sm:grid-cols-2">
            {accepted.payload.strengths.length > 0 && (
              <div className="rounded-xl border border-line bg-surface p-4">
                <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-success-ink">
                  <ThumbsUp size={14} aria-hidden="true" /> Strengths
                </p>
                <ul className="flex flex-col gap-1.5 text-sm text-ink">
                  {accepted.payload.strengths.map((s, i) => (
                    <li key={i}>
                      {s.text} <span className="text-xs text-muted">({s.evidenceIds.join(", ")})</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {accepted.payload.priorities.length > 0 && (
              <div className="rounded-xl border border-line bg-surface p-4">
                <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-reward-ink">
                  <AlertTriangle size={14} aria-hidden="true" /> Priorities
                </p>
                <ul className="flex flex-col gap-2 text-sm text-ink">
                  {accepted.payload.priorities.map((p, i) => (
                    <li key={i}>
                      <span className="font-semibold">{p.title}</span> — {p.explanation}{" "}
                      <span className="text-xs text-muted">({p.evidenceIds.join(", ")})</span>
                      <br />
                      <span className="text-xs text-muted">Practice: {p.practice}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
          {accepted.payload.practicePlan.length > 0 && (
            <div className="flex items-start gap-2 rounded-xl border border-line bg-surface p-4">
              <Lightbulb size={16} aria-hidden="true" className="mt-0.5 shrink-0 text-primary-600" />
              <ol className="list-decimal pl-4 text-sm text-ink">
                {accepted.payload.practicePlan.map((step, i) => (
                  <li key={i}>{step}</li>
                ))}
              </ol>
            </div>
          )}
          {accepted.payload.limitations.length > 0 && (
            <p className="text-xs text-muted">Limitations: {accepted.payload.limitations.join(" ")}</p>
          )}
        </div>
      ) : legacy ? (
        <div className="flex flex-col gap-3">
          <p className="text-base font-medium leading-relaxed text-ink">{legacy.verdict}</p>
          {legacy.strengths.length > 0 && <p className="text-sm text-ink">Strengths: {legacy.strengths.join(" · ")}</p>}
          {legacy.weaknesses.length > 0 && <p className="text-sm text-ink">Areas to improve: {legacy.weaknesses.join(" · ")}</p>}
          {legacy.recommendation && <p className="text-sm text-ink">Recommendation: {legacy.recommendation}</p>}
        </div>
      ) : (
        <p className="text-sm text-muted">
          Reviews this round&apos;s answers and gives an overview, strengths, priorities and a short practice plan, plus explanations
          for up to {MAX_BATCH} distinct mistakes. Nothing is generated until you ask.
        </p>
      )}

      {(missing > 0 || selectedForReexplain.length > 0) && (
        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-3">
          {missing > 0 && (
            <button
              type="button"
              onClick={ai.explainMore}
              disabled={disabled}
              className="rounded-full border border-line bg-white px-3 py-1 text-xs font-semibold text-primary-700 hover:border-primary-300 disabled:opacity-50"
            >
              {ai.busy === "explain" ? "Explaining…" : `Explain next ${Math.min(MAX_BATCH, missing)} of ${missing}`}
            </button>
          )}
          {selectedForReexplain.length > 0 && (
            <>
              <button
                type="button"
                onClick={() => {
                  void ai.reexplain(selectedForReexplain);
                  onClearSelection();
                }}
                disabled={disabled}
                className="rounded-full border border-line bg-white px-3 py-1 text-xs font-semibold text-primary-700 hover:border-primary-300 disabled:opacity-50"
              >
                Re-explain {selectedForReexplain.length} selected
              </button>
              <button type="button" onClick={onClearSelection} className="text-xs text-muted underline hover:text-ink">
                Clear selection
              </button>
            </>
          )}
          <span className="text-xs text-muted">{COST} Earlier explanations stay saved.</span>
        </div>
      )}
    </section>
  );
}
