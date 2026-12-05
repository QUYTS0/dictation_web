import { useId, useState } from "react";
import { Check, ChevronDown } from "lucide-react";
import { clsx } from "clsx";
import { ComparedSentenceText } from "./ComparedSentenceText";
import { buildComparedTokens } from "../helpers";
import type { CompletedSentenceReview } from "../types";

export function ReviewPreviousSentenceCard({
  previousReview,
  reviewTextContainerRef,
  handleReviewMouseUp,
}: {
  previousReview: CompletedSentenceReview;
  reviewTextContainerRef: React.RefObject<HTMLDivElement | null>;
  handleReviewMouseUp: (event: React.MouseEvent<HTMLDivElement>) => void;
}) {
  const { expectedTokens, userTokens } = buildComparedTokens({
    diff: previousReview.diff,
    expectedText: previousReview.expectedText,
    userText: previousReview.firstUserText,
  });

  // The cards show the FIRST answer (it's what the marks compare). Words of
  // the sentence it got wrong or missed; extra words when that's all it got wrong.
  const missed = previousReview.diff.filter((t) => t.status === "missing").length;
  const extra = previousReview.diff.filter((t) => t.status === "extra" || t.status === "wrong").length;
  const firstTry = missed === 0 && extra === 0;
  const wrongCount = missed || extra;
  // A phone shows one line; the cards open on a tap (from md they're always open).
  const [open, setOpen] = useState(false);
  const cardsId = useId();

  return (
    <div className="flex flex-col gap-1.5">
    <p data-testid="previous-verdict" className="flex items-center gap-1.5 text-xs font-semibold">
      <span className="text-[var(--text-muted)]">Sentence {previousReview.segmentIndex + 1}</span>
      <span aria-hidden="true" className="text-[var(--text-faint)]">·</span>
      <span className="sr-only">: </span>
      {firstTry ? (
        <span className="flex items-center gap-1 text-[var(--green)]">
          <Check size={12} strokeWidth={3} aria-hidden="true" />
          Right on the first try
        </span>
      ) : (
        <span className="text-[var(--accent)]">
          {wrongCount} {wrongCount === 1 ? "word" : "words"} wrong at first, then corrected
        </span>
      )}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls={cardsId}
        className="tap ml-auto flex items-center gap-0.5 text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--text)] md:hidden"
      >
        {open ? "Hide" : "See what"}
        <ChevronDown size={14} aria-hidden="true" className={clsx("transition-transform motion-reduce:transition-none", open && "rotate-180")} />
      </button>
    </p>
    <div
      id={cardsId}
      ref={reviewTextContainerRef}
      onMouseUp={handleReviewMouseUp}
      className={clsx("gap-2.5 md:flex", open ? "flex" : "hidden")}
    >
      <div
        data-script-segment-index={previousReview.segmentIndex}
        data-selection-sentence-text={previousReview.expectedText}
        className="flex-1 rounded-lg border border-[var(--green)]/25 bg-[var(--green)]/[0.08] p-2 text-xs"
      >
        <p className="text-xs font-semibold text-[var(--green)]">Correct sentence</p>
        <ComparedSentenceText tokens={expectedTokens} tone="expected" />
      </div>
      <div
        data-script-segment-index={previousReview.segmentIndex}
        data-selection-sentence-text={previousReview.expectedText}
        className="flex-1 rounded-lg border border-[var(--border)] bg-[var(--surface-2)] p-2 text-xs"
      >
        <p className="text-xs font-semibold text-[var(--text-faint)]">{firstTry ? "Your answer" : "Your first answer"}</p>
        <ComparedSentenceText tokens={userTokens} tone="user" emptyFallback="(No answer provided)" />
      </div>
    </div>
    </div>
  );
}
