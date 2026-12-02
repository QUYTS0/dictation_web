/**
 * Touch targets on My Learning, Vocabulary, History and Bookmarks (follow-up
 * to .claude/dashboard-polish-plan.md, F3): at least 40×40 on a touch screen,
 * without changing what is drawn or how a mouse behaves. (Sizes, overlaps and
 * real taps are checked in a browser with touch emulated.)
 */
import { readFileSync } from "fs";
import { join } from "path";
import { fireEvent, render, screen } from "@testing-library/react";
import type { VocabularyItem } from "@/lib/types";

jest.mock("@/app/vocabulary/components/VocabularyPronunciationButton", () => ({ VocabularyPronunciationButton: () => null }));

import { VocabularyCard } from "@/app/vocabulary/components/VocabularyCard";

const src = (path: string) => readFileSync(join(process.cwd(), "src", path), "utf8");

describe("the vocabulary card's checkbox", () => {
  const ITEM = { id: "w1", term: "resilient", canonical_form: null, sentence_context: "A resilient body.", translation: null, next_review_at: null, repetitions: 0 } as unknown as VocabularyItem;
  const renderCard = (onToggleSelect = jest.fn(), onSelect = jest.fn()) => {
    render(
      <VocabularyCard item={ITEM} index={0} isSelected={false} isChecked={false} atSelectionCap={false} isDeleting={false} isUpdating={false} onSelect={onSelect} onToggleSelect={onToggleSelect} />
    );
    return { onToggleSelect, onSelect };
  };

  it("sits in a label: tapping the label around it ticks it, and doesn't open the details", () => {
    const { onToggleSelect, onSelect } = renderCard();
    const checkbox = screen.getByRole("checkbox", { name: "Select resilient" });
    const label = checkbox.closest("label")!;
    expect(label).not.toBeNull();
    fireEvent.click(label);
    expect(onToggleSelect).toHaveBeenCalledWith("w1");
    expect(onSelect).not.toHaveBeenCalled();
  });

  it("the label's room is for touch only, and cancelled by negative margins (nothing moves)", () => {
    renderCard();
    const label = screen.getByRole("checkbox").closest("label")!;
    const coarse = [...label.classList].filter((c) => c.startsWith("pointer-coarse:"));
    expect(coarse).toEqual(expect.arrayContaining(["pointer-coarse:pt-[1.125rem]", "pointer-coarse:-mt-[1.125rem]", "pointer-coarse:px-3", "pointer-coarse:-mx-3"]));
    expect([...label.classList].filter((c) => /^-?[mp][trblxy]?-/.test(c))).toEqual([]); // no padding or margin for a mouse
    expect(label).toHaveClass("relative", "z-10"); // above the card's open-details button
  });
});

describe("small controls get a touch target", () => {
  it.each([
    ["app/library/page.tsx", /"tap rounded-full px-3\.5 py-1\.5 text-sm font-semibold/],
    ["components/library/LibraryCard.tsx", /className="tap shrink-0 rounded-lg p-1\.5 text-muted/],
    ["components/library/LibraryCard.tsx", /className="tap rounded-xl bg-primary-600 px-3 py-1\.5 text-xs/],
    ["app/bookmarks/page.tsx", /className="tap rounded-xl border border-line bg-white p-2/],
    ["app/bookmarks/page.tsx", /className="tap inline-block text-xs font-semibold text-primary-600 underline/],
    ["app/vocabulary/components/VocabularyPronunciationButton.tsx", /"tap rounded-md border p-1 shadow-sm/],
    ["app/vocabulary/components/VocabularyDetailDrawer.tsx", /className="tap shrink-0 rounded-xl border border-line bg-white p-2/],
    ["components/history/HistoryVideoCard.tsx", /<summary className="tap /],
    ["app/history/page.tsx", /className="tap text-xs font-semibold text-primary-600 hover:underline"/],
  ])("%s %s", (file, pattern) => {
    expect(src(file)).toMatch(pattern);
  });

  it("History's date fields and dropdowns are 40px tall on touch (a field can't carry an invisible target)", () => {
    const fields = src("app/history/page.tsx").match(/<(select|input)\b[^<]*?className="[^"]*"/g) ?? [];
    expect(fields.length).toBe(4);
    for (const field of fields) expect(field).toMatch(/pointer-coarse:h-10/);
  });

  it("rows of buttons that wrap leave room between their targets on touch", () => {
    const card = src("components/history/HistoryVideoCard.tsx");
    expect(card).toMatch(/<div className="mt-1 flex flex-wrap gap-2 pointer-coarse:gap-y-3">/);
    expect(card).toMatch(/flex flex-wrap gap-2 pointer-coarse:gap-y-3" role="group" aria-label="Choose a round"/);
    expect(src("app/bookmarks/page.tsx")).toMatch(/mt-auto border-t border-line pt-4 pointer-coarse:pt-6/);
  });
});
