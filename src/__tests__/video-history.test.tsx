/**
 * A video's history on its report page (.claude/tabs-polish-plan.md, 4b):
 * every mistake in the video (all rounds, its type filter, each linking to
 * its sentence) and the round's sittings (closed until opened, with the
 * video's Listening-only sittings apart). Component tests, fetch mocked.
 */
import { readFileSync } from "fs";
import { join } from "path";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { MistakeItem } from "@/lib/queries/historyMistakes";
import type { HistoryVideoSession } from "@/lib/types/learning";

jest.mock("next/link", () => {
  return function MockLink({ href, children, ...rest }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string; children: React.ReactNode }) {
    return (
      <a href={href} {...rest}>
        {children}
      </a>
    );
  };
});

import { VideoMistakes } from "@/components/mistakes/VideoMistakes";
import { RoundSessions } from "@/components/report/RoundSessions";

const mistake = (id: string, errorType: MistakeItem["errorType"], segmentIndex: number): MistakeItem => ({
  id,
  sessionId: "s",
  videoId: "vid",
  videoTitle: "How a wound heals itself",
  segmentIndex,
  expectedText: "Platelets rush to the site.",
  userText: "Platelets rush to site.",
  errorType,
  createdAt: "2026-12-01T09:00:00Z",
});
const session = (id: string): HistoryVideoSession =>
  ({
    studySessionId: id,
    videoId: "vid",
    roundId: "r2",
    startedAt: "2026-12-01T09:00:00Z",
    lastActivityAt: "2026-12-01T09:30:00Z",
    endedAt: null,
    modesUsed: ["dictation"],
    elapsedSpanSec: 1800,
    activeSec: 1500,
    listeningObservedSec: 0,
    listeningNewlyCoveredSec: 0,
    dictationSentences: 12,
    shadowingSentences: 0,
    overlapSentences: 0,
    uniqueSentences: 12,
    newlyCoveredInRound: 5,
    dictationLatest: { correct: 10, practiced: 12 },
  }) as HistoryVideoSession;

const requests: string[] = [];
beforeEach(() => {
  requests.length = 0;
  global.fetch = jest.fn(async (input: RequestInfo | URL) => {
    const url = String(input);
    requests.push(url);
    const json = (body: unknown) => ({ ok: true, status: 200, json: async () => body }) as Response;
    if (url.startsWith("/api/history/mistakes")) {
      const q = new URLSearchParams(url.split("?")[1]);
      const all = [mistake("m1", "missing_word", 4), mistake("m2", "wrong_form", 7)];
      const items = q.get("errorType") ? all.filter((m) => m.errorType === q.get("errorType")) : all;
      return json({ items, hasMore: false, total: items.length });
    }
    if (url === "/api/history/videos/vid/rounds") {
      return json({ videoId: "vid", defaultRoundId: "r2", hasMore: false, roundlessSessionCount: 1, rounds: [{ roundId: "r2", roundNumber: 2, sessionCount: 3 }] });
    }
    if (url.startsWith("/api/history/videos/vid/sessions")) return json({ items: [session("s1")], hasMore: false });
    return { ok: false, status: 404, json: async () => ({}) } as Response;
  }) as typeof fetch;
});
const withClient = (ui: React.ReactNode) => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{ui}</QueryClientProvider>);

describe("Mistakes in this video", () => {
  it("every round's mistakes in the video, each linking to its sentence; the type filter narrows them", async () => {
    withClient(<VideoMistakes userId="u1" videoId="vid" />);
    const section = screen.getByTestId("video-mistakes");
    expect(within(section).getByRole("heading", { name: "Mistakes in this video" })).toBeInTheDocument();
    await within(section).findByTestId("mistake-m1");
    expect(requests.some((r) => r.startsWith("/api/history/mistakes") && r.includes("videoId=vid"))).toBe(true);
    expect(within(section).getByRole("link", { name: "Sentence 5" })).toHaveAttribute("href", "/dictation/vid?segment=4");
    expect(within(section).queryByRole("link", { name: "How a wound heals itself" })).toBeNull(); // the page is already this video's
    expect(section).toHaveTextContent("2 across every round, newest first");

    fireEvent.change(within(section).getByLabelText("Filter by error type"), { target: { value: "wrong_form" } });
    await waitFor(() => expect(within(section).queryByTestId("mistake-m1")).toBeNull());
    expect(within(section).getByTestId("mistake-m2")).toBeInTheDocument();
  });
});

describe("Study sessions", () => {
  it("the round's sittings, with their count, closed until opened; Listening-only sittings apart", async () => {
    withClient(<RoundSessions userId="u1" videoId="vid" roundId="r2" roundNumber={2} />);
    await waitFor(() => expect(screen.getByText(/Study sessions in round 2/)).toHaveTextContent("Study sessions in round 2 (3)"));
    expect(screen.getByText(/Listening without a practice round/)).toHaveTextContent("(1)");
    expect(requests.some((r) => r.includes("/sessions"))).toBe(false); // nothing loaded until opened

    const details = screen.getByText(/Study sessions in round 2/).closest("details")!;
    details.open = true;
    fireEvent(details, new Event("toggle"));
    expect(await screen.findByTestId("history-session-s1")).toHaveTextContent("12 sentences practiced");
    expect(requests.some((r) => r.startsWith("/api/history/videos/vid/sessions") && r.includes("roundId=r2"))).toBe(true);
  });
});

describe("the report page is the video's history", () => {
  const page = readFileSync(join(process.cwd(), "src/app/results/[sessionId]/page.tsx"), "utf8");
  it("its sittings and every mistake in the video under the round's report; the way back is My Learning", () => {
    expect(page).toMatch(/<RoundSessions\b/);
    expect(page).toMatch(/<VideoMistakes\b/);
    expect(page).toMatch(/href="\/library"[^>]*>\s*<ArrowLeft[^>]*\/> My Learning/);
    expect(page).not.toMatch(/href="\/dashboard"/);
  });
});
