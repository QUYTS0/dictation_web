"use client";

import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import Link from "next/link";
import clsx from "clsx";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowRight, BookOpen } from "lucide-react";
import { ReviewCard, ReviewGradeButtons, ReviewModeToggle } from "@/components/vocabulary/ReviewCard";
import { reviewShortcut, useReviewMode } from "@/components/vocabulary/reviewControls";
import { useToast } from "@/components/ToastProvider";
import { vocabularyHeadline, type Source } from "@/lib/dashboard/today";
import { invalidateAfterVocabularyReview, submitVocabularyReview, useVocabularyReviewQueueQuery } from "@/lib/queries/vocabulary";
import { afterGrade as cardsAfterGrade, pickNextCard, startSession, type SessionCard } from "@/lib/vocabulary/reviewQueue";
import type { ReviewGrade, VocabularyReviewQueueResponse, VocabularyStatsResponse } from "@/lib/types";
import type { DashboardSummary } from "@/lib/types/learning";
import { CardHeading } from "@/components/CardHeading";
import { DeckBodySkeleton, DeckModeSkeleton } from "./DashboardSkeleton";

const MAX_CHIPS = 8;
const MAX_RECENT = 6;

/**
 * The Dashboard's review deck (plan §1, §4.5.4, D8): one flashcard at a
 * time from the current review batch, graded in place through the same API
 * as /vocabulary/review — so a grade here IS a real review (and, with 046, a
 * practice day). Graded cards leave the batch optimistically; a failed save
 * puts the card back and says so. A word graded into a learning step (FSRS,
 * 052) comes back into the deck once its step has passed.
 *
 * Keys (only while focus is inside the deck): Space/Enter flip, 1–4 grade.
 * The hero's Today list jumps here (#review-deck) and focuses the deck, so
 * the keys work at once. This is the one "Start review" on the Dashboard.
 * Copy never claims a queue order or batch size (the review queue
 * guarantees neither).
 */
export function VocabularyDeck({
  userId,
  summary,
  vocab,
  showReviewButton,
}: {
  userId: string | undefined;
  summary: DashboardSummary | undefined;
  vocab: Source<VocabularyStatsResponse>;
  showReviewButton: boolean;
}) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const queue = useVocabularyReviewQueueQuery(userId);
  const [mode, setMode] = useReviewMode();
  // The session: the loaded batch, minus graded cards, plus words coming back for a learning step.
  const [loadedFrom, setLoadedFrom] = useState<VocabularyReviewQueueResponse | undefined>(undefined);
  const [cards, setCards] = useState<SessionCard[]>([]);
  if (queue.data !== loadedFrom) {
    setLoadedFrom(queue.data);
    setCards(queue.data ? startSession(queue.data.items) : []);
  }
  const [reviewedCount, setReviewedCount] = useState(0);
  // Chosen when a grade is saved (a returning word whose step has passed comes first); a chip overrides it.
  const [nextId, setNextId] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const shownAt = useRef(0);
  const [revealed, setRevealed] = useState(false);
  const [busy, setBusy] = useState<ReviewGrade | null>(null);
  // The card on screen follows a grade: it slides in. One opened first, or
  // picked from "Up next", just appears. Nothing slides OUT, so grading fast
  // with the keys never waits.
  const [afterGrade, setAfterGrade] = useState(false);
  const deckRef = useRef<HTMLElement>(null);
  // The batch's placeholder was on screen: the cards fade in over it.
  const [wasPending] = useState(queue.isPending);

  const byId = (id: string | null) => (id ? (cards.find((c) => c.item.id === id) ?? null) : null);
  const currentCard = byId(selectedId) ?? byId(nextId) ?? byId(pickNextCard(cards, 0));
  const current = currentCard?.item ?? null;
  const remaining = cards.map((c) => c.item);
  const position = current ? remaining.indexOf(current) + 1 : 0;

  useEffect(() => {
    shownAt.current = Date.now();
  }, [currentCard?.attemptId]);

  const stats = vocab.status === "ready" ? vocab.data : null;
  const saved = summary?.vocabularyCount ?? stats?.total ?? 0;
  const reviewLine =
    stats && stats.reviewable > 0 ? vocabularyHeadline(stats.due > 0 ? "due" : "new", stats.due) : stats && stats.total > 0 ? "Nothing to review right now" : null;

  // The control that had focus (the flip button, a grade) unmounts on these
  // transitions; keep focus in the deck so the keys keep working.
  const keepFocusInDeck = () => {
    requestAnimationFrame(() => {
      const active = document.activeElement;
      if (!active || active === document.body || !deckRef.current?.contains(active)) deckRef.current?.focus({ preventScroll: true });
    });
  };

  const flip = () => {
    setRevealed((r) => !r);
    keepFocusInDeck();
  };

  const grade = async (g: ReviewGrade) => {
    if (!currentCard || busy) return;
    const card = currentCard;
    const item = card.item;
    const rest = cards.filter((c) => c.item.id !== item.id);
    setBusy(g);
    setCards(rest);
    setNextId(pickNextCard(rest, Date.now()));
    setSelectedId(null);
    setRevealed(false);
    setAfterGrade(true);
    keepFocusInDeck();
    try {
      const saved = await submitVocabularyReview(item.id, g, {
        clientReviewId: card.attemptId,
        responseMs: Date.now() - shownAt.current,
        source: "card",
      });
      setReviewedCount((n) => n + 1);
      // A learning step: the word comes back into the deck when its step has passed.
      setCards((prev) => cardsAfterGrade(prev, item.id, saved.item, Date.now()));
      invalidateAfterVocabularyReview(queryClient, userId);
    } catch (err) {
      setCards((prev) => [card, ...prev.filter((c) => c.item.id !== item.id)]);
      setSelectedId(item.id);
      toast({ message: `Couldn't save your review of "${item.term}"`, sub: err instanceof Error ? err.message : undefined, tone: "error" });
    } finally {
      setBusy(null);
    }
  };

  const onKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    if (!current) return;
    const action = reviewShortcut(e, revealed);
    if (!action) return;
    e.preventDefault();
    if (action.type === "flip") flip();
    else void grade(action.grade);
  };

  const recent = summary?.recentVocabulary.slice(0, MAX_RECENT) ?? [];

  return (
    <section
      ref={deckRef}
      id="review-deck"
      tabIndex={-1}
      onKeyDown={onKeyDown}
      aria-labelledby="vocabulary-heading"
      data-testid="vocabulary-card"
      className="@container flex h-full scroll-mt-28 flex-col rounded-2xl border border-line bg-white p-5 shadow-xs outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40 sm:p-6"
    >
      <CardHeading
        id="vocabulary-heading"
        icon={BookOpen}
        title="Review deck"
        className="mb-5"
        sub={
          <>
            {reviewLine && (
              <span data-testid="vocab-nudge" className="font-semibold text-amber-700">
                {reviewLine}
              </span>
            )}
            {reviewLine && saved > 0 && " · "}
            {saved > 0 && <span>{`${saved} ${saved === 1 ? "word" : "words"} saved`}</span>}
          </>
        }
        action={
          <div className="flex flex-wrap items-center gap-x-2 gap-y-3">
            {current ? <ReviewModeToggle mode={mode} onChange={setMode} /> : queue.isPending && <DeckModeSkeleton />}
            {showReviewButton && (
              <Link
                href="/vocabulary/review"
                className="tap inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-bold text-primary-600 press hover:border-primary-500/40 hover:bg-primary-50"
              >
                Start review <ArrowRight size={14} aria-hidden="true" />
              </Link>
            )}
          </div>
        }
      />

      {queue.isPending ? (
        <DeckBodySkeleton />
      ) : queue.isError && !queue.data ? (
        <p className="text-sm text-red-600">Couldn&apos;t load your review cards.</p>
      ) : current ? (
        // flex-1: when the row is taller (beside the League card) the flashcard
        // grows into the space instead of leaving it empty below.
        <div className={clsx("grid flex-1 gap-5 @3xl:grid-cols-12", wasPending && "animate-content-in")}>
          <div className="flex flex-col gap-3 @3xl:col-span-7">
            <ReviewCard
              className={clsx("flex-1", afterGrade && "animate-card-next")}
              key={currentCard?.attemptId ?? current.id}
              item={current}
              mode={mode}
              revealed={revealed}
              onFlip={flip}
              caption={`Card ${position} of ${remaining.length}`}
            />
            {revealed && <ReviewGradeButtons item={current} onGrade={(g) => void grade(g)} busyGrade={busy} />}
          </div>
          <div className="flex flex-col items-start gap-3 @3xl:col-span-5">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted">Up next</p>
            <ul aria-label="Cards up next" className="flex flex-wrap gap-2">
              {remaining.slice(0, MAX_CHIPS).map((item) => {
                const selected = item.id === current.id;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      aria-pressed={selected}
                      onClick={() => {
                        setSelectedId(item.id);
                        setRevealed(false);
                        setAfterGrade(false);
                      }}
                      className={clsx(
                        "tap max-w-[16rem] rounded-lg border px-3 py-1.5 text-sm font-medium press",
                        selected ? "border-primary-600 bg-primary-600 text-white" : "border-line bg-surface text-ink hover:border-primary-500/40"
                      )}
                    >
                      <span className="block truncate">{item.canonical_form ?? item.term}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
            {remaining.length > MAX_CHIPS && <p className="text-sm text-muted">+{remaining.length - MAX_CHIPS} more</p>}
            <p className="text-xs text-muted pointer-coarse:hidden">
              Keys: <kbd className="font-mono">Space</kbd> flip · <kbd className="font-mono">1</kbd>–<kbd className="font-mono">4</kbd> rate
            </p>
            <Link href="/vocabulary" className="tap mt-auto inline-flex items-center gap-1 text-sm font-semibold text-primary-600 hover:text-primary-700">
              View vocabulary <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </div>
        </div>
      ) : (
        <div data-testid="deck-empty" className="space-y-4">
          <p className="text-sm text-muted">
            {reviewedCount > 0
              ? `Done for now — you reviewed ${reviewedCount} ${reviewedCount === 1 ? "word" : "words"}.`
              : saved > 0
                ? "No cards to review right now. Words come back here when they're due."
                : "Words you save while practicing will appear here."}
          </p>
          {recent.length > 0 && (
            <ul aria-label="Recently saved words" className="flex flex-wrap gap-2">
              {recent.map((t) => (
                <li key={t.id} title={t.sentence_context} className="max-w-full truncate rounded-full bg-primary-50 px-3 py-1 text-sm text-primary-700">
                  {t.term}
                </li>
              ))}
            </ul>
          )}
          <Link href="/vocabulary" className="tap inline-flex items-center gap-1 text-sm font-semibold text-primary-600 hover:text-primary-700">
            View vocabulary <ArrowRight size={15} aria-hidden="true" />
          </Link>
        </div>
      )}
    </section>
  );
}
