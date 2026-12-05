/**
 * The practice page on phones (.claude/practice-page-polish-plan.md, phase 4):
 * the back arrow returns where the learner came from (4e), and the last
 * sentence's cards are one line on a phone until opened (4f). The More sheet,
 * the round number and the tab names are checked on the page, in
 * practice-report-layout.test.tsx; what fits at which width, in a browser.
 */
import { createRef } from "react";
import { fireEvent, render, screen } from "@testing-library/react";

const back = jest.fn();
jest.mock("next/navigation", () => ({ useRouter: () => ({ back, push: jest.fn(), replace: jest.fn() }) }));
jest.mock("next/link", () => {
  return function MockLink({ href, children, ...rest }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) {
    return (
      <a href={href} {...rest}>
        {children}
      </a>
    );
  };
});

import { backLabel, notePage, pageBefore, resetPreviousPage } from "@/lib/navigation/previousPage";
import { PracticeBackLink } from "@/app/dictation/[videoId]/components/PracticeBackLink";
import { ReviewPreviousSentenceCard } from "@/app/dictation/[videoId]/components/ReviewPreviousSentenceCard";

beforeEach(() => {
  resetPreviousPage();
  back.mockReset();
});

describe("where the learner came from", () => {
  it("the page before this one, also while this one renders before it's noted", () => {
    notePage("/library");
    expect(pageBefore("/dictation/v1")).toBe("/library"); // first render, not noted yet
    notePage("/dictation/v1");
    expect(pageBefore("/dictation/v1")).toBe("/library");
    notePage("/dictation/v1"); // the same page again (a query change) changes nothing
    expect(pageBefore("/dictation/v1")).toBe("/library");
  });

  it("names the destinations; nothing for a page that isn't one", () => {
    expect(backLabel("/library")).toBe("Back to My Learning");
    expect(backLabel("/dashboard")).toBe("Back to Dashboard");
    expect(backLabel("/bookmarks")).toBe("Back to Bookmarks");
    expect(backLabel("/mistakes")).toBe("Back to Mistakes");
    expect(backLabel("/results/r1")).toBe("Back to the report");
    expect(backLabel("/dictation/v2")).toBeNull();
  });
});

describe("the practice page's back arrow", () => {
  it("from My Learning: back there (the browser's Back, so its scroll and filters come back)", () => {
    notePage("/library");
    notePage("/dictation/v1");
    render(<PracticeBackLink pathname="/dictation/v1" />);
    fireEvent.click(screen.getByRole("button", { name: "Back to My Learning" }));
    expect(back).toHaveBeenCalledTimes(1);
  });

  it("opened directly (or reloaded): the Dashboard", () => {
    notePage("/dictation/v1");
    render(<PracticeBackLink pathname="/dictation/v1" />);
    expect(screen.getByRole("link", { name: "Back to Dashboard" })).toHaveAttribute("href", "/dashboard");
  });
});

describe("the last sentence's cards on a phone", () => {
  it("one line until 'See what' opens them; from md they're always open", () => {
    render(
      <ReviewPreviousSentenceCard
        previousReview={{
          segmentIndex: 5,
          expectedText: "It keeps germs out.",
          firstUserText: "It keep germs out",
          diff: [
            { word: "It", status: "correct" },
            { word: "keeps", status: "missing" },
            { word: "keep", status: "wrong" },
            { word: "germs", status: "correct" },
            { word: "out", status: "correct" },
          ],
        }}
        reviewTextContainerRef={createRef<HTMLDivElement>()}
        handleReviewMouseUp={() => {}}
      />
    );
    const toggle = screen.getByRole("button", { name: /See what/ });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    const cards = document.getElementById(toggle.getAttribute("aria-controls")!)!;
    expect(cards).toHaveClass("hidden", "md:flex");
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(toggle).toHaveTextContent("Hide");
    expect(cards).toHaveClass("flex");
    expect(cards).not.toHaveClass("hidden");
  });
});
