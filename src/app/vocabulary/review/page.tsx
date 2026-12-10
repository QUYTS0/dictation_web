"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Headphones } from "lucide-react";
import UserButton from "@/components/UserButton";
import { ReviewCard, ReviewGradeButtons, ReviewModeToggle } from "@/components/vocabulary/ReviewCard";
import { reviewShortcut, useReviewMode } from "@/components/vocabulary/reviewControls";
import { useAuth } from "@/context/auth";
import { fetchVocabularyReviewQueue, invalidateAfterVocabularyReview, submitVocabularyReview } from "@/lib/queries/vocabulary";
import { afterGrade, pickNextCard, startSession, type SessionCard } from "@/lib/vocabulary/reviewQueue";
import type { ReviewGrade, VocabularyReviewQueueResponse } from "@/lib/types";

type Mode = VocabularyReviewQueueResponse["mode"];

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export default function VocabularyReviewPage() {
  const { user, loading, openAuthModal } = useAuth();
  const queryClient = useQueryClient();
  const [batch, setBatch] = useState<VocabularyReviewQueueResponse | null>(null);
  const [cards, setCards] = useState<SessionCard[]>([]);
  const [currentId, setCurrentId] = useState<string | null>(null);
  const [loadingQueue, setLoadingQueue] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [submittingGrade, setSubmittingGrade] = useState<ReviewGrade | null>(null);
  const [reviewedCount, setReviewedCount] = useState(0);
  const [mode, setMode] = useReviewMode();
  // When the card on screen appeared: the review's response time (052).
  const shownAt = useRef(0);

  const load = useCallback(async (queueMode: Mode) => {
    setLoadingQueue(true);
    setError(null);
    try {
      const next = await fetchVocabularyReviewQueue(queueMode);
      const session = startSession(next.items);
      setBatch(next);
      setCards(session);
      setCurrentId(pickNextCard(session, Date.now()));
      setReviewedCount(0);
      setRevealed(false);
    } catch {
      setError("Failed to load items due for review.");
    } finally {
      setLoadingQueue(false);
    }
  }, []);

  useEffect(() => {
    if (!user) return;
    // Loading the first batch is the effect's job: it waits for the signed-in user.
    void load("review");
  }, [user, load]);

  const current = cards.find((c) => c.item.id === currentId) ?? null;
  const practice = batch?.mode === "practice";

  useEffect(() => {
    shownAt.current = Date.now();
  }, [current?.attemptId]);

  const handleGrade = async (grade: ReviewGrade) => {
    if (!current || submittingGrade) return;
    setSubmittingGrade(grade);
    setError(null);
    try {
      const { item } = await submitVocabularyReview(current.item.id, grade, {
        clientReviewId: current.attemptId,
        responseMs: Date.now() - shownAt.current,
        source: "card",
      });
      const now = Date.now();
      const next = afterGrade(cards, current.item.id, item, now);
      setCards(next);
      setCurrentId(pickNextCard(next, now));
      setReviewedCount((n) => n + 1);
      setRevealed(false);
      // The Vocabulary Bank, its counts and — a review being a practice day
      // (migration 046) — the streak and Dashboard catch up on next view.
      invalidateAfterVocabularyReview(queryClient, user?.id);
    } catch (err: unknown) {
      const message = err instanceof Error && err.message ? err.message : "Failed to save review.";
      setError(message);
    } finally {
      setSubmittingGrade(null);
    }
  };

  // Page-wide review keys: Space/Enter flip, 1–4 grade (never while typing).
  useEffect(() => {
    if (!current) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const action = reviewShortcut(e, revealed);
      if (!action) return;
      e.preventDefault();
      if (action.type === "flip") setRevealed((r) => !r);
      else void handleGrade(action.grade);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  // Words still in today's queue beyond this batch (each batch is the queue's first REVIEW_BATCH_SIZE).
  const moreToday = !practice && batch !== null && batch.total > batch.items.length;
  const newWaiting = batch?.newWaiting ?? 0;
  const newLine =
    newWaiting > 0 && batch
      ? `${plural(newWaiting, "new word", "new words")} waiting · ${batch.newLimit} a day${batch.newToday >= batch.newLimit ? ", more tomorrow" : ""}.`
      : null;

  return (
    <div className="relative z-10 flex min-h-screen w-full flex-1 flex-col bg-page">
      <header className="sticky top-0 z-20 w-full shrink-0 border-b border-line bg-white/95 px-6 py-4 backdrop-blur-md">
        <div className="mx-auto flex w-full max-w-3xl items-center justify-between">
          <div className="flex items-center gap-3">
            <Link href="/vocabulary" aria-label="Back to Vocabulary" className="tap -m-2 flex items-center gap-2 rounded-lg p-2 text-muted hover:text-primary-600">
              <ArrowLeft size={18} />
            </Link>
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary-600 text-white shadow-sm">
                <Headphones size={18} />
              </div>
              <span className="text-lg font-bold tracking-tight text-ink">Vocabulary Review</span>
            </div>
          </div>
          <UserButton />
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-center gap-6 px-4 py-10">
        {loading ? null : !user ? (
          <section className="w-full rounded-2xl border border-line bg-white p-8 shadow-xs">
            <h1 className="text-2xl font-bold tracking-tight text-ink">Vocabulary Review</h1>
            <p className="mt-2 text-sm text-muted">Sign in to review your saved vocabulary.</p>
            <button
              onClick={openAuthModal}
              className="mt-4 rounded-xl bg-primary-600 px-4 py-2 text-sm font-semibold text-white hover:bg-primary-700"
            >
              Sign in
            </button>
          </section>
        ) : loadingQueue ? (
          <p className="text-sm text-muted">Loading items due for review…</p>
        ) : error && !current ? (
          <p className="text-sm text-red-600">{error}</p>
        ) : !current ? (
          <section data-testid="review-done" className="w-full rounded-2xl border border-line bg-white p-8 text-center shadow-xs">
            <p className="text-3xl">🎉</p>
            {practice ? (
              <>
                <h1 className="mt-2 text-xl font-bold text-ink">{reviewedCount > 0 ? "Practice done" : "Nothing to practise yet"}</h1>
                <p className="mt-2 text-sm text-muted">
                  {reviewedCount > 0
                    ? `You practised ${plural(reviewedCount, "word", "words")}. Practice doesn't change when your words come back.`
                    : "Words you've reviewed show up here for extra practice."}
                </p>
              </>
            ) : moreToday ? (
              <>
                <h1 className="mt-2 text-xl font-bold text-ink">Session complete</h1>
                <p className="mt-2 text-sm text-muted">
                  You reviewed {plural(reviewedCount, "word", "words")}. There are more for today.
                </p>
              </>
            ) : (
              <>
                <h1 className="mt-2 text-xl font-bold text-ink">{reviewedCount > 0 ? "All done for today" : "You're all caught up"}</h1>
                <p className="mt-2 text-sm text-muted">
                  {reviewedCount > 0 ? `You reviewed ${plural(reviewedCount, "word", "words")}. ` : "Nothing needs review right now. "}
                  {newLine ?? "Words come back here when they're due."}
                </p>
              </>
            )}
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              {moreToday && (
                <button
                  type="button"
                  onClick={() => void load("review")}
                  className="tap rounded-xl bg-primary-600 px-4 py-2 text-sm font-semibold text-white hover:bg-primary-700"
                >
                  Keep going
                </button>
              )}
              {!moreToday && !practice && (
                <button
                  type="button"
                  onClick={() => void load("practice")}
                  className="tap rounded-xl border border-line bg-white px-4 py-2 text-sm font-semibold text-primary-600 hover:border-primary-500/40 hover:bg-primary-50"
                >
                  Extra practice
                </button>
              )}
              <Link
                href="/vocabulary"
                className={
                  moreToday
                    ? "tap rounded-xl border border-line bg-white px-4 py-2 text-sm font-semibold text-primary-600 hover:border-primary-500/40 hover:bg-primary-50"
                    : "tap rounded-xl bg-primary-600 px-4 py-2 text-sm font-semibold text-white hover:bg-primary-700"
                }
              >
                Back to Vocabulary Bank
              </Link>
            </div>
          </section>
        ) : (
          <>
            <div className="flex w-full flex-wrap items-center justify-between gap-3">
              {/* Cards left in this loaded batch, missed words coming back included — not the full backlog. */}
              <p className="text-sm font-medium text-muted">{cards.length} left in this session</p>
              <ReviewModeToggle mode={mode} onChange={setMode} />
            </div>
            {practice && (
              <p data-testid="practice-note" className="w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-muted">
                Extra practice: these words aren&apos;t due, so your answers won&apos;t change when they come back.
              </p>
            )}
            {error ? <p className="text-sm text-red-600">{error}</p> : null}
            <div className="w-full">
              <ReviewCard
                key={current.attemptId}
                className={reviewedCount > 0 ? "animate-card-next" : undefined}
                item={current.item}
                mode={mode}
                revealed={revealed}
                onFlip={() => setRevealed((r) => !r)}
                size="large"
                caption={current.dueAt > 0 ? "Again: another try" : undefined}
              />
            </div>
            {revealed && (
              <div className="w-full">
                <ReviewGradeButtons item={current.item} onGrade={(g) => void handleGrade(g)} busyGrade={submittingGrade} size="large" />
              </div>
            )}
            <p className="text-xs text-muted pointer-coarse:hidden">
              Keys: <kbd className="font-mono">Space</kbd> flip · <kbd className="font-mono">1</kbd>–<kbd className="font-mono">4</kbd> rate
            </p>
          </>
        )}
      </main>
    </div>
  );
}
