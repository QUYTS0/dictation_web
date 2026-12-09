"use client";

import { use, useMemo, useState, type ReactNode } from "react";
import Link from "next/link";
import { useQuery, useQueryClient, type InfiniteData } from "@tanstack/react-query";
import { useRouter, useSearchParams } from "next/navigation";
import clsx from "clsx";
import { ArrowLeft, BarChart3, BookOpen, CalendarClock } from "lucide-react";
import { PageTransition } from "@/components/PageTransition";
import AppFooter from "@/components/AppFooter";
import { CardHeading } from "@/components/CardHeading";
import { PageHeading } from "@/components/PageHeading";
import { Skeleton, SkeletonLine } from "@/components/Skeleton";
import { VideoMistakes } from "@/components/mistakes/VideoMistakes";
import { RoundSessions } from "@/components/report/RoundSessions";
import { PAGE_PADDING_CLASS, PAGE_WIDTH_CLASS } from "@/lib/layout/pageWidth";
import { formatShortDate } from "@/lib/utils/time";
import VocabularySaveButton from "@/components/VocabularySaveButton";
import AIFeedbackCard from "@/components/AIFeedbackCard";
import { RoundReportPanel, parseReportSection } from "@/components/report/RoundReportPanel";
import { RoundActions } from "@/components/report/RoundActions";
import { RoundSelector, roundOptionLabel } from "@/components/report/RoundSelector";
import { useAuth } from "@/context/auth";
import { errorTypeLabel } from "@/lib/constants/errorTypes";
import { useRoundReportQuery } from "@/lib/queries/roundReport";
import { useAiAssessment } from "@/lib/ai/useAiAssessment";
import { AiAssessmentSection } from "@/components/report/AiAssessmentSection";
import type { SessionExplainAllItem, VocabularyItem } from "@/lib/types";
import type { VideoRoundList, VideoRoundOption } from "@/lib/types/learning";

interface PageProps {
  params: Promise<{ sessionId: string }>;
}

/**
 * A video's history (.claude/tabs-polish-plan.md, 4b), one report per round
 * URL (/results/<roundId>): the round's report, its sittings and every
 * mistake in the video, with the picker for its other rounds. Opened from My
 * Learning ("History"), which it counts as in the navigation. Everything round-specific
 * below (AI explanations fetched this visit, the assessment override) lives
 * in a component keyed by the round, so switching rounds — selector,
 * Back/Forward — can never carry one round's state into another.
 */
export default function SessionResultsPage({ params }: PageProps) {
  const { sessionId } = use(params);
  const { user } = useAuth();
  // Keyed by account AND round: explanations fetched this visit can never
  // carry over to another signed-in account (Learning Reports P4).
  return (
    <PageTransition>
      <RoundResults key={`${user?.id ?? "signed-out"}:${sessionId}`} sessionId={sessionId} />
    </PageTransition>
  );
}

/** The round being opened, from the round list already in the cache (shown while its report loads). */
function useCachedRoundOption(userId: string | undefined, roundId: string): { videoId: string; option: VideoRoundOption } | null {
  const queryClient = useQueryClient();
  if (!userId) return null;
  const lists = queryClient.getQueriesData<InfiniteData<VideoRoundList>>({ queryKey: ["history-sessions", userId, "round-list"] });
  for (const [, list] of lists) {
    for (const page of list?.pages ?? []) {
      const option = (Array.isArray(page?.items) ? page.items : []).find((r) => r.roundId === roundId);
      if (option) return { videoId: page.videoId, option };
    }
  }
  return null;
}

function RoundResults({ sessionId }: { sessionId: string }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  // ?section= (e.g. "View Shadowing summary" links, or kept when switching rounds).
  const [initialSection] = useState(() => parseReportSection(searchParams?.get("section") ?? null));
  // The tab on screen — carried to another round so the same mode can be compared.
  const [section, setSection] = useState(initialSection);
  const { user, loading: authLoading, openAuthModal } = useAuth();

  // The whole-round report for THIS round id (never "the video's current
  // round"), user-scoped: the same query the practice page's completion view uses.
  const { data, isLoading, isError, refetch } = useRoundReportQuery(user?.id, sessionId);
  const cached = useCachedRoundOption(user?.id, sessionId);
  const videoId = data?.session.videoId ?? cached?.videoId ?? null;
  const selectedRound: VideoRoundOption | { roundId: string } = data
    ? {
        roundId: data.round.round.roundId,
        roundNumber: data.round.round.roundNumber,
        status: data.round.round.status,
        provenance: data.round.round.provenance,
        startedAt: data.round.round.startedAt,
        transcriptId: data.round.round.transcriptId,
      }
    : (cached?.option ?? { roundId: sessionId });
  // Read-only navigation to another round's canonical URL (keeps the tab).
  const goToRound = (roundId: string) => {
    const qs = section ? `?section=${section}` : "";
    router.push(`/results/${encodeURIComponent(roundId)}${qs}`);
  };

  const { data: vocabulary } = useQuery({
    queryKey: ["session-report-vocabulary", user?.id, data?.session.videoId],
    queryFn: async (): Promise<VocabularyItem[]> => {
      const res = await fetch(`/api/vocabulary?videoId=${encodeURIComponent(data!.session.videoId)}`);
      if (!res.ok) throw new Error("Failed to fetch vocabulary");
      const json = await res.json();
      return json.items ?? [];
    },
    enabled: !!user && !!data?.session.videoId,
  });

  // Learning Reports P5: explicit AI actions, unsaved output and recovery.
  // Mounted per (account, round) — this component is keyed by both.
  const ai = useAiAssessment({ userId: user?.id ?? "", roundId: sessionId, generating: !!data?.ai?.generating });

  // Saved explanations from the report (authoritative, with their relation to
  // each answer) first; generated-but-unsaved notes only fill gaps and are
  // flagged "Not saved".
  const segmentOfAttempt = useMemo(() => new Map((data?.mistakes ?? []).map((m) => [m.attemptId, m.segmentIndex])), [data]);
  const explanationByAttemptId = useMemo(() => {
    const map: Record<string, SessionExplainAllItem> = {};
    for (const mistake of data?.mistakes ?? []) {
      if (!mistake.aiFeedback) continue;
      const { via, viaSegmentIndex, historical, legacy, kind, refSegmentIndex, ...note } = mistake.aiFeedback;
      const context = via ? { context: { via, viaSegmentIndex, historical: !!historical, legacy: !!legacy } } : {};
      map[mistake.attemptId] =
        kind === "minor"
          ? { attemptId: mistake.attemptId, status: "minor", explanation: "", correctedText: "", example: "", note: note.explanation }
          : kind === "duplicate"
            ? { attemptId: mistake.attemptId, status: "duplicate", explanation: "", correctedText: "", example: "", note: note.explanation, duplicateOfSegmentIndex: refSegmentIndex }
            : { attemptId: mistake.attemptId, status: "explained", ...note, ...context };
    }
    for (const [attemptId, n] of Object.entries(ai.unsavedNotes)) {
      if (map[attemptId]) continue;
      map[attemptId] =
        n.kind === "explanation"
          ? { attemptId, status: "explained", explanation: n.explanation, correctedText: n.correctedText ?? "", example: n.example ?? "", unsaved: true }
          : n.kind === "duplicate"
            ? { attemptId, status: "duplicate", explanation: "", correctedText: "", example: "", note: n.explanation, duplicateOfSegmentIndex: n.refAttemptId ? segmentOfAttempt.get(n.refAttemptId) : undefined, unsaved: true }
            : { attemptId, status: "minor", explanation: "", correctedText: "", example: "", note: n.explanation, unsaved: true };
    }
    return map;
  }, [data, ai.unsavedNotes, segmentOfAttempt]);

  // Explicit re-explanation: the learner picks sentences with saved notes (≤ 35).
  const [reexplainSelection, setReexplainSelection] = useState<number[]>([]);
  const toggleReexplain = (segmentIndex: number) =>
    setReexplainSelection((prev) =>
      prev.includes(segmentIndex) ? prev.filter((s) => s !== segmentIndex) : prev.length >= 35 ? prev : [...prev, segmentIndex]
    );

  // Saved AI explanations, by sentence: a sentence's explained mistake is
  // its latest incorrect answer (the report route's `mistakes`).
  const mistakeBySegment = useMemo(() => new Map((data?.mistakes ?? []).map((m) => [m.segmentIndex, m])), [data]);
  const handleJumpToDuplicate = (segmentIndex: number) => {
    requestAnimationFrame(() => {
      document.getElementById(`report-sentence-${segmentIndex}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
    });
  };

  const roundNumber = data ? data.round.round.roundNumber : "roundNumber" in selectedRound ? selectedRound.roundNumber : null;

  return (
    <ReportShell>
      {!authLoading && !user ? (
        <>
          <BackToLibrary />
          <section className="rounded-2xl border border-line bg-white p-8 shadow-xs">
            <PageHeading title="Round report" sub="Sign in to view this round's report." />
            <button
              onClick={openAuthModal}
              className="tap mt-4 rounded-xl bg-primary-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-primary-700"
            >
              Sign in
            </button>
          </section>
        </>
      ) : (
        <>
          <div className="flex flex-col gap-2">
            <BackToLibrary />
            <PageHeading
              title={
                data ? (
                  (data.session.videoTitle ?? `Video ${data.session.videoId}`)
                ) : isError ? (
                  "Round report"
                ) : (
                  <span aria-label="Loading the report" className="block">
                    <SkeletonLine height="h-8 sm:h-9" width="w-72 max-w-full" />
                  </span>
                )
              }
              sub={
                <span data-testid="results-round-line">
                  {data
                    ? `Round ${data.round.round.roundNumber} · last practiced ${formatShortDate(data.session.updatedAt)}`
                    : "startedAt" in selectedRound
                      ? roundOptionLabel(selectedRound)
                      : ""}
                </span>
              }
              actions={
                <>
                  {data && (
                    <Link
                      href={`/dictation/${data.session.videoId}`}
                      className="tap rounded-xl bg-primary-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-primary-700"
                    >
                      Open video
                    </Link>
                  )}
                  {videoId && user && <RoundSelector userId={user.id} videoId={videoId} selected={selectedRound} onSelect={goToRound} />}
                </>
              }
            />
          </div>

          {!user || isLoading || (!data && !isError) ? (
            // A report is always longer than the screen: its placeholder holds about a screen, so the footer stays below until it comes.
            <div
              aria-busy="true"
              aria-label={"startedAt" in selectedRound ? `Loading Round ${selectedRound.roundNumber}'s report…` : "Loading report…"}
              className={`${CARD} min-h-[calc(100dvh-4rem)] space-y-3`}
            >
              <SkeletonLine height="h-6" width="w-48" />
              <Skeleton className="h-10 w-full rounded-xl" />
              {[0, 1, 2, 3].map((i) => (
                <SkeletonLine key={i} height="h-5" width={i % 2 ? "w-2/3" : "w-5/6"} />
              ))}
            </div>
          ) : isError || !data ? (
            <p className="text-sm text-danger-ink" role="alert">
              Failed to load this round&apos;s report.{" "}
              <button type="button" onClick={() => refetch()} className="tap font-semibold underline">
                Retry
              </button>
            </p>
          ) : (
            <>
              <section className={CARD}>
                <RoundReportPanel
                  report={data.round}
                  dictationEvidence={data.dictationEvidence}
                  transcriptVersion={data.transcriptVersion ?? null}
                  listening={data.listening ?? null}
                  defaultSection={initialSection ?? undefined}
                  onSectionChange={(next) => {
                    setSection(next);
                    // Shareable/back-safe section without a navigation (?section=).
                    const url = new URL(window.location.href);
                    url.searchParams.set("section", next);
                    window.history.replaceState(window.history.state, "", url);
                  }}
                  userId={user.id}
                  shadowingFeedback="open"
                  actions={<RoundActions report={data.round} newerActiveRound={data.newerActiveRound ?? null} hideViewReport />}
                  renderSentenceExtra={(sentence) => {
                    const mistake = mistakeBySegment.get(sentence.segmentIndex);
                    const feedback = mistake ? explanationByAttemptId[mistake.attemptId] : undefined;
                    return (
                      <>
                        {feedback && <AIFeedbackCard feedback={feedback} onJumpToDuplicate={handleJumpToDuplicate} />}
                        {feedback && !feedback.unsaved && (
                          <label className="mt-1 inline-flex items-center gap-1.5 text-xs text-primary-700">
                            <input
                              type="checkbox"
                              checked={reexplainSelection.includes(sentence.segmentIndex)}
                              onChange={() => toggleReexplain(sentence.segmentIndex)}
                            />
                            Re-explain
                          </label>
                        )}
                        {sentence.text && (
                          <VocabularySaveButton videoId={data.session.videoId} segmentIndex={sentence.segmentIndex} sentenceContext={sentence.text} transcriptId={data.round.round.transcriptId} />
                        )}
                      </>
                    );
                  }}
                />
              </section>

              {data.explanationsUnavailable && (
                <p role="status" className="text-sm text-reward-ink">
                  Saved AI explanations couldn&apos;t be loaded right now. The rest of this report is complete.
                </p>
              )}

              {(data.mistakes.length > 0 || data.ai?.accepted || data.ai?.legacy || ai.pending.length > 0) && (
                <AiAssessmentSection
                  view={data.ai ?? null}
                  ai={ai}
                  selectedForReexplain={reexplainSelection}
                  onClearSelection={() => setReexplainSelection([])}
                />
              )}

              {data.errorBreakdown.length > 0 && (
                <section aria-labelledby="breakdown-heading" className={CARD}>
                  <CardHeading id="breakdown-heading" icon={BarChart3} title="Mistake breakdown" sub={`Round ${roundNumber}`} className="mb-4" />
                  <ul className="flex flex-col gap-3">
                    {data.errorBreakdown.map((pattern) => (
                      <li key={pattern.errorType}>
                        <div className="mb-1 flex justify-between text-sm">
                          <span className="font-medium text-ink">{errorTypeLabel(pattern.errorType)}</span>
                          <span className="tabular-nums text-muted">{pattern.count}</span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-line" aria-hidden="true">
                          <div className="h-full rounded-full bg-primary-600" style={{ width: `${Math.min(100, Math.max(0, pattern.percentage))}%` }} />
                        </div>
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {/* The video's history (tabs-polish-plan 4b): this round's sittings, every round's mistakes. */}
              <section aria-labelledby="sessions-heading" className={CARD}>
                <CardHeading id="sessions-heading" icon={CalendarClock} title="Study sessions" sub="Each time you practised this round" className="mb-4" />
                <RoundSessions userId={user.id} videoId={data.session.videoId} roundId={data.round.round.roundId} roundNumber={data.round.round.roundNumber} />
              </section>

              <VideoMistakes userId={user.id} videoId={data.session.videoId} />

              {vocabulary && vocabulary.length > 0 && (
                <section aria-labelledby="report-vocab-heading" className={`${CARD} mb-12`}>
                  <CardHeading
                    id="report-vocab-heading"
                    icon={BookOpen}
                    title={`Vocabulary saved from this video (${vocabulary.length})`}
                    className="mb-4"
                    action={
                      <Link
                        href="/vocabulary/review"
                        className="tap shrink-0 rounded-xl bg-primary-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-primary-700"
                      >
                        Practice these words
                      </Link>
                    }
                  />
                  <ul className="flex flex-wrap gap-2">
                    {vocabulary.map((item) => (
                      <li key={item.id} className="rounded-full border border-line bg-surface px-3 py-1 text-xs font-medium text-ink" title={item.sentence_context}>
                        {item.term}
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </>
          )}
        </>
      )}
    </ReportShell>
  );
}

const CARD = "rounded-2xl border border-line bg-white p-5 shadow-xs";

/**
 * The report page around its content (.claude/tabs-polish-plan.md, 4b): the
 * other tabs' surface and width. `report-light-theme` keeps the report
 * panel's own light colours.
 */
function ReportShell({ children }: { children: ReactNode }) {
  return (
    <div className="report-light-theme relative flex w-full flex-1 flex-col overflow-x-clip bg-page font-sans text-ink antialiased">
      <div className="relative z-10 flex flex-1 flex-col">
        <main className={clsx("mx-auto flex w-full flex-1 flex-col gap-6 py-8", PAGE_WIDTH_CLASS.narrow, PAGE_PADDING_CLASS.narrow)}>{children}</main>
        <AppFooter />
      </div>
    </div>
  );
}

/** A report is a video's history in My Learning: the way back is above its title. */
function BackToLibrary() {
  return (
    <Link href="/library" className="tap inline-flex w-fit items-center gap-1 text-sm font-semibold text-primary-600 hover:text-primary-700">
      <ArrowLeft size={16} aria-hidden="true" /> My Learning
    </Link>
  );
}
