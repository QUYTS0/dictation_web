/**
 * The shared header and page changes (.claude/dashboard-polish-plan.md,
 * phase E): ONE header, rendered by the root layout for the signed-in pages
 * and kept mounted while the page below changes; pages that cross-fade; the
 * current tab's background that slides. (The cross-fade itself, scroll and
 * layout are checked in a browser.)
 */
import { readFileSync } from "fs";
import { join } from "path";
import { act, render, screen, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

let pathname = "/dashboard";
jest.mock("next/navigation", () => ({ usePathname: () => pathname, useRouter: () => ({ push: jest.fn(), replace: jest.fn() }) }));
jest.mock("@/context/auth", () => ({ useAuth: () => ({ user: null, loading: false, openAuthModal: jest.fn() }) }));
jest.mock("@/components/UserButton", () => function UserButton() {
  return null;
});
jest.mock("next/link", () => {
  return function MockLink({ href, children, ...rest }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string; children: React.ReactNode }) {
    return (
      <a href={href} {...rest}>
        {children}
      </a>
    );
  };
});

import { AppChrome, activeTabFor } from "@/components/AppChrome";
import { PageTransition } from "@/components/PageTransition";

const src = (path: string) => readFileSync(join(process.cwd(), "src", path), "utf8");
const PAGES = ["dashboard", "library", "vocabulary", "bookmarks", "history", "leaderboard", "results/[sessionId]"].map((p) => `app/${p}/page.tsx`);
const withClient = (ui: React.ReactNode) => <QueryClientProvider client={new QueryClient()}>{ui}</QueryClientProvider>;
/** The header itself (jsdom has no CSS: the phone's tab bar is in the page too). */
const header = () => within(screen.getByRole("banner"));

describe("which pages get the shared header", () => {
  it.each([
    ["/dashboard", "dashboard"],
    ["/library", "library"],
    ["/vocabulary", "vocabulary"],
    ["/bookmarks", "bookmarks"],
    ["/history", "history"],
    ["/leaderboard", "leaderboard"],
    ["/results/round-1", "history"], // a report is opened from History
  ])("%s → the %s tab", (path, tab) => {
    expect(activeTabFor(path)).toBe(tab);
  });

  it.each(["/", "/dictation/abc12345678", "/listening/abc12345678", "/vocabulary/review", "/auth/callback", "/dashboards", "/historyx"])("%s → none (its own header, or none)", (path) => {
    expect(activeTabFor(path)).toBeNull();
  });

  it("renders the header with the current tab; nothing on a practice page", () => {
    pathname = "/library";
    const { rerender } = render(withClient(<AppChrome />));
    expect(header().getByRole("link", { name: "My Learning" })).toHaveAttribute("aria-current", "page");
    // The phone's tab bar comes with it (phone.test.tsx).
    expect(document.querySelector("[data-tab-bar]")).not.toBeNull();
    pathname = "/dictation/abc12345678";
    rerender(withClient(<AppChrome />));
    expect(screen.queryByRole("banner")).toBeNull();
    expect(document.querySelector("[data-tab-bar]")).toBeNull();
  });

  it("the same header element stays while the page changes (it isn't rebuilt)", () => {
    pathname = "/dashboard";
    const { rerender } = render(withClient(<AppChrome />));
    const header = screen.getByRole("banner");
    pathname = "/history";
    rerender(withClient(<AppChrome />));
    expect(screen.getByRole("banner")).toBe(header);
    expect(within(header).getByRole("link", { name: "History" })).toHaveAttribute("aria-current", "page");
  });
});

describe("one header, in the layout", () => {
  it("the root layout renders it", () => {
    expect(src("app/layout.tsx")).toMatch(/<AppChrome \/>/);
  });

  it.each(PAGES)("%s: draws no header of its own, cross-fades, and doesn't add the screen's height to the header's", (page) => {
    const code = src(page).replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, ""); // code, not comments
    expect(code).not.toMatch(/AppHeader/);
    expect(code).toMatch(/<PageTransition>/);
    // min-h-screen / h-dvh on a page would make it a full screen BELOW the header: a scroll on every short page.
    expect(code).not.toMatch(/\b(min-h-screen|min-h-dvh|h-dvh|h-screen)\b/);
  });

  it("no other file renders AppHeader", () => {
    const users = ["app/layout.tsx", "components/AppChrome.tsx", ...PAGES].filter((f) => src(f).includes("<AppHeader"));
    expect(users).toEqual(["components/AppChrome.tsx"]);
  });

  it("Vocabulary fits the screen from lg through its body, not a guess at the header's height", () => {
    expect(src("app/vocabulary/page.tsx")).toMatch(/<div data-fit-viewport className="[^"]*flex-1[^"]*lg:min-h-0/);
    expect(src("app/globals.css")).toMatch(/body:has\(\[data-fit-viewport\]\)\s*\{\s*height: 100dvh;\s*overflow: hidden;/);
  });

  it("in a page change the header is its own layer and stays put; nothing moves under reduced motion", () => {
    const css = src("app/globals.css");
    expect(css).toMatch(/::view-transition-group\(app-header\),\s*::view-transition-group\(app-tab-bar\)\s*\{\s*animation: none;/);
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\)\s*\{\s*::view-transition-group\(\*\),\s*::view-transition-old\(\*\),\s*::view-transition-new\(\*\)\s*\{\s*animation: none !important;/);
  });
});

it("PageTransition: without React's ViewTransition (tests, older React) the page renders as is", () => {
  const { container } = render(
    <PageTransition>
      <main>Page</main>
    </PageTransition>
  );
  expect(container.innerHTML).toBe("<main>Page</main>");
});

describe("the current tab's sliding background", () => {
  // jsdom has no layout: each tab is 100px wide, side by side.
  const index = (el: HTMLElement) => [...(el.parentElement?.querySelectorAll("a") ?? [])].indexOf(el as HTMLAnchorElement);
  const define = (prop: string, get: (el: HTMLElement) => number) =>
    Object.defineProperty(HTMLElement.prototype, prop, { configurable: true, get(this: HTMLElement) { return get(this); } });
  beforeAll(() => {
    define("offsetLeft", (el) => (el.tagName === "A" ? 16 + 100 * index(el) : 0));
    define("offsetTop", () => 0);
    define("offsetWidth", (el) => (el.tagName === "A" ? 96 : 0));
    define("offsetHeight", (el) => (el.tagName === "A" ? 36 : 0));
  });
  afterAll(() => {
    for (const prop of ["offsetLeft", "offsetTop", "offsetWidth", "offsetHeight"]) delete (HTMLElement.prototype as unknown as Record<string, unknown>)[prop];
  });
  const thumb = () => screen.getByTestId("nav-thumb");

  it("the server's HTML: the current tab paints its own background until the slider is placed", () => {
    pathname = "/dashboard";
    render(withClient(<AppChrome />));
    const current = header().getByRole("link", { name: "Dashboard" });
    expect(current).toHaveClass("bg-primary-50", "group-data-[thumb=ready]/nav:bg-transparent");
    expect(thumb()).toHaveClass("hidden", "group-data-[thumb=ready]/nav:block");
    expect(thumb()).toHaveAttribute("aria-hidden", "true");
  });

  it("placed under the current tab without sliding; slides to the next tab when the page changes", () => {
    pathname = "/dashboard";
    const { rerender } = render(withClient(<AppChrome />));
    expect(header().getByRole("navigation").dataset.thumb).toBe("ready");
    expect(thumb().style.transform).toBe("translate(16px, 0px)");
    expect(thumb().style.width).toBe("96px");
    expect(thumb().style.transition).toBe("none"); // first placement: no slide
    pathname = "/bookmarks";
    act(() => void rerender(withClient(<AppChrome />)));
    expect(thumb().style.transform).toBe("translate(316px, 0px)");
    expect(thumb().style.transition).toBe(""); // the class's transition: it slides
  });
});
