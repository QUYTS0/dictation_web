/**
 * Feedback and contrast (.claude/dashboard-polish-plan.md, phase B): toasts
 * that fade out without holding anything up, the sliding "selected"
 * background, the next flashcard sliding in only after a grade, grey text
 * that stays readable, and a header nothing stops from sticking. (Geometry,
 * cursors and the animations themselves are checked in a browser.)
 */
import { readFileSync } from "fs";
import { join } from "path";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { LeagueWeekBoard } from "@/lib/types/leaderboard";
import type { VocabularyItem } from "@/lib/types";

jest.mock("@/context/auth", () => ({ useAuth: () => ({ user: { id: "user-1", email: "a@example.test" }, loading: false, openAuthModal: jest.fn() }) }));
jest.mock("next/link", () => {
  return function MockLink({ href, children, ...rest }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string; children: React.ReactNode }) {
    return (
      <a href={href} {...rest}>
        {children}
      </a>
    );
  };
});
jest.mock("@/app/vocabulary/components/VocabularyPronunciationButton", () => ({ VocabularyPronunciationButton: () => null }));

import { LeagueCard } from "@/app/dashboard/components/LeagueCard";
import { VocabularyDeck } from "@/app/dashboard/components/VocabularyDeck";
import { ToastProvider, useToast } from "@/components/ToastProvider";
import { ReviewModeToggle } from "@/components/vocabulary/ReviewCard";

const src = (path: string) => readFileSync(join(process.cwd(), "src", path), "utf8");
const json = (body: unknown, status = 200) => ({ ok: status < 400, status, json: async () => body }) as unknown as Response;
const reducedMotion = (reduce: boolean) => {
  window.matchMedia = jest.fn((query: string) => ({ matches: reduce && query.includes("reduce") })) as unknown as typeof window.matchMedia;
};

beforeEach(() => {
  reducedMotion(false);
  window.localStorage.clear();
});

describe("toasts", () => {
  function Trigger() {
    const toast = useToast();
    return <button onClick={() => toast({ message: "Saved" })}>show</button>;
  }
  const open = () => {
    render(
      <ToastProvider>
        <Trigger />
      </ToastProvider>
    );
    fireEvent.click(screen.getByText("show"));
    return screen.getByTestId("toast");
  };

  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it("slides in; dismissed, it fades out: out of reach and unannounced at once, gone after the fade", () => {
    const toast = open();
    expect(toast).toHaveClass("animate-toast-in");
    fireEvent.click(within(toast).getByRole("button", { name: "Dismiss notification" }));
    expect(screen.queryByTestId("toast")).toBeNull();
    expect(toast).toHaveClass("animate-toast-out");
    expect(toast).not.toHaveClass("pointer-events-auto");
    expect(toast).toHaveAttribute("aria-hidden", "true");
    expect(toast).toHaveAttribute("inert");
    act(() => void jest.advanceTimersByTime(200));
    expect(toast).not.toBeInTheDocument();
  });

  it("goes the same way when its time is up", () => {
    const toast = open();
    act(() => void jest.advanceTimersByTime(3200));
    expect(toast).toHaveClass("animate-toast-out");
    act(() => void jest.advanceTimersByTime(200));
    expect(toast).not.toBeInTheDocument();
  });

  it("reduced motion: removed at once, no fade to wait for", () => {
    reducedMotion(true);
    const toast = open();
    fireEvent.click(within(toast).getByRole("button", { name: "Dismiss notification" }));
    expect(toast).not.toBeInTheDocument();
  });
});

describe("the sliding 'selected' background", () => {
  it("Fill the gap / Meaning: under the checked radio, decorative, in equal segments", () => {
    const { rerender } = render(<ReviewModeToggle mode="gap" onChange={jest.fn()} />);
    const thumb = screen.getByTestId("sliding-thumb");
    expect(thumb).toHaveAttribute("aria-hidden", "true");
    expect(thumb).toHaveAttribute("data-index", "0");
    expect(thumb.parentElement).toHaveClass("relative", "grid-cols-2");
    expect(screen.getAllByRole("radio")).toHaveLength(2); // the radios are untouched
    rerender(<ReviewModeToggle mode="meaning" onChange={jest.fn()} />);
    expect(screen.getByTestId("sliding-thumb")).toBe(thumb); // the same element, so it slides
    expect(thumb).toHaveAttribute("data-index", "1");
    expect(screen.getByRole("radio", { name: "Meaning" })).toBeChecked();
  });

  it("This week / All time: follows the selected tab", () => {
    global.fetch = jest.fn(() => new Promise(() => {})) as unknown as typeof fetch;
    const board: LeagueWeekBoard = {
      scope: "week",
      status: "not_joined",
      tier: 1,
      weekStart: "2026-11-30",
      weekEndsAt: "2026-12-07T00:00:00Z",
      displayName: "Learner 1",
      lastWeek: null,
      rows: [],
      you: null,
    };
    render(
      <QueryClientProvider client={new QueryClient()}>
        <LeagueCard userId="user-1" board={board} />
      </QueryClientProvider>
    );
    const thumb = within(screen.getByRole("tablist")).getByTestId("sliding-thumb");
    expect(thumb).toHaveAttribute("data-index", "0");
    fireEvent.click(screen.getByRole("tab", { name: "All time" }));
    expect(thumb).toHaveAttribute("data-index", "1");
    expect(screen.getByRole("tab", { name: "All time" })).toHaveAttribute("aria-selected", "true");
  });
});

describe("the review deck after a grade", () => {
  const word = (id: string, term: string) =>
    ({ id, term, canonical_form: null, sentence_context: `A ${term} here.`, definition: `Meaning of ${term}`, interval_days: 0, ease_factor: 2.5, repetitions: 0 }) as unknown as VocabularyItem;
  const card = () => screen.getByTestId("review-card");
  let release: () => void;

  beforeEach(() => {
    global.fetch = jest.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      if (String(input) !== "/api/vocabulary/review") return json({}, 404);
      if (init?.method !== "POST") return json({ items: [word("w1", "alpha"), word("w2", "beta"), word("w3", "gamma")] });
      await new Promise<void>((r) => (release = r)); // the save is slow
      return json({ item: word("w1", "alpha") });
    }) as typeof fetch;
  });
  const renderDeck = () =>
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
        <VocabularyDeck userId="user-1" summary={undefined} vocab={{ status: "ready", data: { total: 3, new: 0, learning: 0, due: 3, reviewable: 3 } }} showReviewButton={false} />
      </QueryClientProvider>
    );

  it("the first card and a picked one just appear; the one after a grade slides in, without waiting for the save", async () => {
    renderDeck();
    await screen.findByTestId("review-card");
    expect(card()).not.toHaveClass("animate-card-next");

    fireEvent.keyDown(screen.getByTestId("vocabulary-card"), { key: " " });
    await screen.findByText("Meaning of alpha");
    fireEvent.keyDown(screen.getByTestId("vocabulary-card"), { key: "3" });
    expect(card()).toHaveAttribute("data-revealed", "false"); // already the next card
    expect(card()).toHaveTextContent("Card 1 of 2");
    expect(card()).toHaveClass("animate-card-next");
    await act(async () => release());

    fireEvent.click(screen.getByRole("button", { name: "gamma" }));
    await waitFor(() => expect(card()).not.toHaveClass("animate-card-next"));
  });
});

describe("readable text", () => {
  const css = src("app/globals.css");
  const token = (name: string) => new RegExp(`--color-${name}:\\s*(#[0-9a-f]{6})`).exec(css)![1];
  const luminance = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const contrast = (a: string, b: string) => {
    const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
  };

  it.each(["page", "surface", "primary-50"])("muted text on %s meets WCAG AA (4.5:1)", (surface) => {
    expect(contrast(token("muted"), token(surface))).toBeGreaterThanOrEqual(4.5);
  });

  it("muted text on white meets WCAG AA", () => {
    expect(contrast(token("muted"), "#ffffff")).toBeGreaterThanOrEqual(4.5);
  });
});

describe("the sticky header", () => {
  // `overflow-hidden` on the page's wrapper makes IT the scroll container, so the header scrolls away.
  it.each(["dashboard/page.tsx", "library/page.tsx", "bookmarks/page.tsx", "history/page.tsx", "leaderboard/page.tsx", "results/[sessionId]/page.tsx"])("%s: the page wrapper doesn't stop it", (page) => {
    const wrappers = src(`app/${page}`).match(/className="[^"]*min-h-screen[^"]*"/g) ?? [];
    expect(wrappers.length).toBeGreaterThan(0);
    for (const wrapper of wrappers) expect(wrapper).not.toMatch(/overflow-(hidden|auto|scroll|x-hidden|y-)/);
  });
});
