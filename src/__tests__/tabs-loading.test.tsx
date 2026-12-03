/**
 * Loading without jumps on the other tabs (.claude/tabs-polish-plan.md,
 * phase 2): while sign-in is checked or the first request runs, each tab
 * shows its page with placeholders of the real shape — never a "Loading…"
 * line, an empty state or a sign-in card it can't know yet — and its content
 * fades in over them only when they were on screen. (Layout shift itself is
 * measured in a browser.)
 */
import { readFileSync } from "fs";
import { join } from "path";
import { render, renderHook, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const auth: { user: { id: string } | null; loading: boolean } = { user: null, loading: true };
jest.mock("@/context/auth", () => ({
  useAuth: () => ({ ...auth, openAuthModal: jest.fn(), signOut: jest.fn() }),
}));
jest.mock("next/navigation", () => ({
  usePathname: () => "/library",
  useRouter: () => ({ push: jest.fn(), replace: jest.fn() }),
  useSearchParams: () => new URLSearchParams(),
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

import LibraryPage from "@/app/library/page";
import VocabularyPage from "@/app/vocabulary/page";
import MistakesPage from "@/app/mistakes/page";
import BookmarksPage from "@/app/bookmarks/page";
import LeaderboardPage from "@/app/leaderboard/page";
import { useReveal } from "@/hooks/useReveal";

const root = join(process.cwd(), "src");
const code = (path: string) => readFileSync(join(root, path), "utf8").replace(/\/\*[\s\S]*?\*\/|\{\/\*[\s\S]*?\*\/\}|\/\/.*$/gm, "");

const PAGES = [
  ["My Learning", LibraryPage, "Loading your videos", "app/library/page.tsx"],
  ["Vocabulary", VocabularyPage, "Loading vocabulary", "app/vocabulary/page.tsx"],
  ["Mistakes", MistakesPage, "Loading mistakes", "app/mistakes/page.tsx"],
  ["Bookmarks", BookmarksPage, "Loading bookmarks", "app/bookmarks/page.tsx"],
  ["Leaderboard", LeaderboardPage, "Loading the leaderboard", "app/leaderboard/page.tsx"],
] as const;

const renderPage = (Page: React.ComponentType) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <Page />
    </QueryClientProvider>
  );

beforeAll(() => {
  window.matchMedia = jest.fn().mockReturnValue({ matches: false, addEventListener: jest.fn(), removeEventListener: jest.fn() }) as unknown as typeof window.matchMedia;
  // Nothing answers: every request stays in flight, as on a slow network.
  global.fetch = jest.fn(() => new Promise<Response>(() => {})) as unknown as typeof fetch;
});

describe("while sign-in is checked", () => {
  beforeEach(() => {
    auth.user = null;
    auth.loading = true;
  });

  it.each(PAGES)("%s: the page with its placeholder — no 'Loading…' line, no empty state, no sign-in card", (_name, Page, label) => {
    const { container } = renderPage(Page);
    expect(screen.getByLabelText(label)).toHaveAttribute("aria-busy", "true");
    expect(container.textContent).not.toMatch(/Loading…|No (saved|bookmarks|practice|mistakes)|Sign in/);
  });
});

describe("while the first request runs", () => {
  beforeEach(() => {
    auth.user = { id: "user-1" };
    auth.loading = false;
  });

  it.each(PAGES)("%s: the placeholder, inside a slot that will fade the content in", (_name, Page, label) => {
    const { container } = renderPage(Page);
    const busy = screen.getByLabelText(label);
    expect(busy).toHaveAttribute("aria-busy", "true");
    expect(busy.closest(".reveal-content")).not.toBeNull();
    expect(container.textContent).not.toMatch(/Loading…/);
  });

  it("the Leaderboard's reset time waits in the league card, not in the page's intro (which never grows)", () => {
    renderPage(LeaderboardPage);
    expect(screen.getByText(/^Weekly leagues ranked by XP/)).not.toHaveTextContent(/Resets/);
  });
});

describe("the code", () => {
  it.each(PAGES)("%s: no 'Loading…' line as a placeholder", (_name, _Page, _label, file) => {
    expect(code(file)).not.toMatch(/<p[^>]*>\s*Loading/);
  });

  it.each(["app/bookmarks/page.tsx", "app/vocabulary/components/VocabularyCard.tsx"])("%s: no staggered slide-in or hover lift (design guide)", (file) => {
    expect(code(file)).not.toMatch(/motion\/react|hover:-translate/);
  });
});

describe("useReveal", () => {
  it("fades in only what had a placeholder when the page opened", () => {
    const pending = renderHook(({ p }) => useReveal(p), { initialProps: { p: true } });
    expect(pending.result.current).toBe("reveal-content");
    pending.rerender({ p: false });
    expect(pending.result.current).toBe("reveal-content");

    const cached = renderHook(({ p }) => useReveal(p), { initialProps: { p: false } });
    expect(cached.result.current).toBeUndefined();
    cached.rerender({ p: true });
    expect(cached.result.current).toBeUndefined();
  });
});
