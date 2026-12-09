/**
 * The Mistakes page (.claude/tabs-polish-plan.md, 4a): History's mistakes as
 * their own page, opened from the Dashboard (not a tab). Each mistake marks
 * what was missed in the sentence and strikes what wasn't in it; the filters
 * read `?errorType=` (the Dashboard's link, and old `/history` links, which
 * redirect here with their query). Component tests, fetch mocked.
 */
import { readFileSync } from "fs";
import { join } from "path";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { MistakeItem } from "@/lib/queries/historyMistakes";
import { markMistake } from "@/lib/utils/text";

let searchParams = new URLSearchParams();
const replace = jest.fn();
jest.mock("@/context/auth", () => ({
  useAuth: () => ({ user: { id: "user-1" }, loading: false, openAuthModal: jest.fn() }),
}));
jest.mock("next/navigation", () => ({
  usePathname: () => "/mistakes",
  useRouter: () => ({ push: jest.fn(), replace }),
  useSearchParams: () => searchParams,
}));
jest.mock("next/link", () => {
  return function MockLink({ href, children, ...rest }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string; children: React.ReactNode }) {
    return (
      <a href={href} {...rest}>
        {children}
      </a>
    );
  };
});
jest.mock("@/components/AppFooter", () => ({ __esModule: true, default: () => null }));

import MistakesPage from "@/app/mistakes/page";

const mistake = (id: string, over: Partial<MistakeItem> = {}): MistakeItem => ({
  id,
  sessionId: "s1",
  videoId: "vid1",
  videoTitle: "How a wound heals itself",
  segmentIndex: 3,
  expectedText: "Your body has already started healing it.",
  userText: "Your body has already start healing it",
  errorType: "wrong_form",
  createdAt: "2026-12-01T09:00:00Z",
  ...over,
});

let items: MistakeItem[];
const requests: string[] = [];
beforeEach(() => {
  searchParams = new URLSearchParams();
  replace.mockClear();
  requests.length = 0;
  window.sessionStorage.clear();
  items = [mistake("m1"), mistake("m2", { videoId: "vid2", videoTitle: "Why we sleep", segmentIndex: 0, expectedText: "Sleep is the single most effective thing we can do.", userText: "", errorType: "missing_word" })];
  global.fetch = jest.fn(async (input: RequestInfo | URL) => {
    const url = String(input);
    requests.push(url);
    const json = (body: unknown) => ({ ok: true, status: 200, json: async () => body }) as Response;
    if (url.startsWith("/api/history/mistakes")) {
      const type = new URLSearchParams(url.split("?")[1]).get("errorType");
      const list = type ? items.filter((i) => i.errorType === type) : items;
      return json({ items: list, hasMore: false, total: list.length });
    }
    if (url.startsWith("/api/history/videos")) return json({ items: [], hasMore: false, total: 0 });
    return { ok: false, status: 404, json: async () => ({}) } as Response;
  }) as typeof fetch;
});

const renderPage = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MistakesPage />
    </QueryClientProvider>
  );

describe("marking a mistake", () => {
  const marked = (words: { word: string; marked: boolean }[]) => words.filter((w) => w.marked).map((w) => w.word);

  it("a wrong word: the sentence's word marked, the typed one struck; case and punctuation ignored", () => {
    const m = markMistake("Your body has already started healing it.", "your body has already start healing it");
    expect(marked(m.expected)).toEqual(["started"]);
    expect(marked(m.typed)).toEqual(["start"]);
    expect(m.expected.map((w) => w.word).join(" ")).toBe("Your body has already started healing it.");
  });

  it("a missing word is marked in the sentence only; an extra one struck in the answer only", () => {
    const missing = markMistake("Platelets rush to the site and form a clot.", "Platelets rush to site and form a clot");
    expect(marked(missing.expected)).toEqual(["the"]);
    expect(marked(missing.typed)).toEqual([]);
    const extra = markMistake("Within days, new tissue begins to fill the gap.", "Within the days, new tissue begins to fill the gap.");
    expect(marked(extra.expected)).toEqual([]);
    expect(marked(extra.typed)).toEqual(["the"]);
  });

  it("nothing typed: every word of the sentence marked", () => {
    const m = markMistake("Most of us never notice.", "");
    expect(marked(m.expected)).toEqual(["Most", "of", "us", "never", "notice."]);
    expect(m.typed).toEqual([]);
  });
});

describe("the Mistakes page", () => {
  it("not a tab: a way back to the Dashboard above its title; each mistake links to its sentence in the video", async () => {
    renderPage();
    expect(screen.getByRole("heading", { level: 1, name: "Mistakes" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Dashboard" })).toHaveAttribute("href", "/dashboard");
    const card = await screen.findByTestId("mistake-m1");
    expect(within(card).getByRole("link", { name: "How a wound heals itself" })).toHaveAttribute("href", "/dictation/vid1?segment=3");
    expect(card).toHaveTextContent("Wrong form");
    expect(card).toHaveTextContent("Sentence 4");
  });

  it("an answer with a known script version links with it and its time, so a regenerated script opens that sentence (plan D4)", async () => {
    items = [mistake("m1", { transcriptId: "rev-A", startSec: 12.345 }), mistake("m2", { transcriptId: "rev-A", startSec: null })];
    renderPage();
    const versioned = await screen.findByTestId("mistake-m1");
    expect(within(versioned).getByRole("link", { name: "How a wound heals itself" })).toHaveAttribute("href", "/dictation/vid1?segment=3&rev=rev-A&t=12.35");
    expect(versioned).toHaveTextContent("Sentence 4");
    const noTime = screen.getByTestId("mistake-m2");
    expect(within(noTime).getByRole("link", { name: "How a wound heals itself" })).toHaveAttribute("href", "/dictation/vid1?segment=3&rev=rev-A");
  });

  it("shows the wrong words: the missed one marked in the sentence, the typed one struck; an empty answer reads 'nothing'", async () => {
    renderPage();
    const card = await screen.findByTestId("mistake-m1");
    expect([...card.querySelectorAll("mark")].map((m) => m.textContent)).toEqual(["started"]);
    expect([...card.querySelectorAll("del")].map((d) => d.textContent)).toEqual(["start"]);
    const empty = screen.getByTestId("mistake-m2");
    expect(within(empty).getByText("nothing")).toBeInTheDocument();
    expect(screen.getByText("2 mistakes")).toBeInTheDocument();
  });

  it("?errorType= (the Dashboard's link, or an old /history link) picks the type; Clear filters shows them all", async () => {
    searchParams = new URLSearchParams("errorType=missing_word");
    renderPage();
    await screen.findByTestId("mistake-m2");
    expect(screen.queryByTestId("mistake-m1")).toBeNull();
    expect(screen.getByLabelText("Filter by error type")).toHaveValue("missing_word");
    expect(requests.some((r) => r.startsWith("/api/history/mistakes") && r.includes("errorType=missing_word"))).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
    await waitFor(() => expect(screen.getByLabelText("Filter by error type")).toHaveValue(""));
  });

  it("no mistakes yet, or none matching the filters, says so", async () => {
    items = [];
    renderPage();
    expect(await screen.findByText(/No mistakes yet/)).toBeInTheDocument();
  });

  it("old /history links redirect here, query kept (temporary, so the path can be reused)", () => {
    const config = readFileSync(join(process.cwd(), "next.config.ts"), "utf8");
    expect(config).toMatch(/\{ source: "\/history", destination: "\/mistakes", permanent: false \}/);
  });

  it("nothing links to /history any more", () => {
    const { execSync } = jest.requireActual<typeof import("child_process")>("child_process");
    const files = execSync("git ls-files --cached --others --exclude-standard src", { encoding: "utf8" })
      .split("\n")
      .filter((f) => /\.(tsx?|ts)$/.test(f) && !f.includes("__tests__") && !f.startsWith("src/app/api/") && !f.startsWith("src/lib/queries/"));
    const code = (f: string) => readFileSync(join(process.cwd(), f), "utf8").replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "");
    const linking = files.filter((f) => /["'`]\/history(?:[?"'`])/.test(code(f)));
    expect(linking).toEqual([]);
  });
});
