/**
 * Answer feedback on the practice page (.claude/practice-page-polish-plan.md,
 * phase 3): a verdict after each answer that counts the red words live, the
 * last sentence's cards saying how it went, and the streak only from two in a
 * row, labelled. (The one-tap hint is checked on the page, in
 * practice-report-layout.test.tsx.)
 */
import { render, screen } from "@testing-library/react";
import { createRef } from "react";

jest.mock("@/app/dictation/[videoId]/player-theme.css", () => ({}));

import { SentenceWordInput } from "@/app/dictation/[videoId]/components/SentenceWordInput";
import { AnswerVerdict } from "@/app/dictation/[videoId]/components/layouts/DefaultLayout";
import { ReviewPreviousSentenceCard } from "@/app/dictation/[videoId]/components/ReviewPreviousSentenceCard";
import { ComboStreak } from "@/app/dictation/[videoId]/components/ComboStreak";

describe("the red-word count", () => {
  const renderInput = (typed: string[], hasWrongSubmission: boolean) => {
    const onCount = jest.fn();
    render(
      <SentenceWordInput
        targetText="It keeps germs out."
        resetToken="0"
        inputRef={createRef<HTMLInputElement>()}
        showMask={false}
        maskBlurred={false}
        hasWrongSubmission={hasWrongSubmission}
        onValueChange={() => {}}
        onSubmit={() => {}}
        initialInputState={{ typedByWord: typed, activeWordIndex: 0, caretPos: 0 }}
        onWrongWordCountChange={onCount}
      />
    );
    return onCount;
  };

  it("after a wrong answer: the words still wrong, the same ones the input shows in red", () => {
    const onCount = renderInput(["It", "keep", "germ", "out"], true);
    expect(onCount).toHaveBeenLastCalledWith(2);
  });

  it("all fixed, or no wrong answer: 0", () => {
    expect(renderInput(["It", "keeps", "germs", "out"], true)).toHaveBeenLastCalledWith(0);
  });

  it("before any answer nothing is counted, whatever is typed", () => {
    expect(renderInput(["It", "keep", "", ""], false)).toHaveBeenLastCalledWith(0);
  });
});

describe("the verdict under the input", () => {
  const verdict = () => screen.getByTestId("answer-verdict");

  it("says how many words to fix and what to do next, for screen readers too", () => {
    render(<AnswerVerdict status="wrong" wrongWordCount={2} firstTry={false} />);
    expect(verdict()).toHaveAttribute("aria-live", "polite");
    expect(verdict()).toHaveTextContent("2 words to fix");
    expect(verdict()).toHaveTextContent("fix the red words and press Enter, or use a hint");
  });

  it("one word; all fixed; correct; correct on the first try; nothing before an answer (its line kept)", () => {
    const { rerender } = render(<AnswerVerdict status="wrong" wrongWordCount={1} firstTry={false} />);
    expect(verdict()).toHaveTextContent("1 word to fix");
    rerender(<AnswerVerdict status="wrong" wrongWordCount={0} firstTry={false} />);
    expect(verdict()).toHaveTextContent("All fixed · press Enter to check");
    rerender(<AnswerVerdict status="correct" wrongWordCount={0} firstTry={false} />);
    expect(verdict()).toHaveTextContent(/^Correct$/);
    rerender(<AnswerVerdict status="correct" wrongWordCount={0} firstTry />);
    expect(verdict()).toHaveTextContent(/^Correct on the first try$/);
    rerender(<AnswerVerdict status="correct" wrongWordCount={0} firstTry streak={1} />);
    expect(verdict()).toHaveTextContent(/^Correct on the first try$/);
    rerender(<AnswerVerdict status="correct" wrongWordCount={0} firstTry streak={4} />);
    expect(verdict()).toHaveTextContent("Correct on the first try· 4 in a row");
    rerender(<AnswerVerdict status="idle" wrongWordCount={0} firstTry={false} />);
    expect(verdict()).toBeEmptyDOMElement();
    expect(verdict()).toHaveClass("min-h-5");
  });
});

describe("the last sentence's cards", () => {
  const card = (diff: Array<{ word: string; status: "correct" | "wrong" | "missing" | "extra" }>, firstUserText: string) =>
    render(
      <ReviewPreviousSentenceCard
        previousReview={{ segmentIndex: 5, expectedText: "It keeps germs out.", firstUserText, diff }}
        reviewTextContainerRef={createRef<HTMLDivElement>()}
        handleReviewMouseUp={() => {}}
      />
    );

  it("right on the first try", () => {
    card(["It", "keeps", "germs", "out"].map((word) => ({ word, status: "correct" as const })), "It keeps germs out");
    expect(screen.getByTestId("previous-verdict")).toHaveTextContent(/^Sentence 6·: Right on the first try/);
    expect(screen.getByText("Your answer")).toBeInTheDocument();
  });

  it("wrong at first: how many words, and the card is labelled as the first answer", () => {
    card(
      [
        { word: "It", status: "correct" },
        { word: "keeps", status: "missing" },
        { word: "keep", status: "wrong" },
        { word: "germs", status: "missing" },
        { word: "germ", status: "wrong" },
        { word: "out", status: "correct" },
      ],
      "It keep germ out"
    );
    expect(screen.getByTestId("previous-verdict")).toHaveTextContent("2 words wrong at first, then corrected");
    expect(screen.getByText("Your first answer")).toBeInTheDocument();
  });
});

describe("the streak", () => {
  it("nothing at 0 or 1 (its place kept where asked); from 2, the number alone, what it means on hover", () => {
    const { container, rerender } = render(<ComboStreak combo={1} />);
    expect(container).toBeEmptyDOMElement();
    rerender(<ComboStreak combo={0} reserveSpace />);
    expect(container.firstElementChild).toHaveClass("invisible");
    expect(container.firstElementChild).toHaveAttribute("aria-hidden", "true");
    rerender(<ComboStreak combo={3} />);
    const tile = screen.getByRole("img", { name: "3 correct answers in a row" });
    expect(screen.queryByText("in a row")).toBeNull();
    // The description: shown on hover (CSS), not read twice.
    const tip = screen.getByText("3 correct answers in a row");
    expect(tip).toHaveClass("hidden", "group-hover:block");
    expect(tip).toHaveAttribute("aria-hidden", "true");
    expect(tile).toHaveClass("group");
    rerender(<ComboStreak combo={4} size="sm" />);
    expect(screen.getByRole("img", { name: "4 correct answers in a row" }).firstElementChild).toHaveClass("h-9", "w-9");
  });
});
