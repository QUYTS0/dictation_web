"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import Link from "next/link";
import clsx from "clsx";
import { Headphones, Plus } from "lucide-react";
import UserButton from "@/components/UserButton";
import { useNewVideoDialog } from "@/components/NewVideoDialog";
import { Skeleton } from "@/components/Skeleton";
import { StreakPill } from "@/components/StreakPill";
import { XpPill } from "@/components/XpPill";
import { useAuth } from "@/context/auth";
import { useStreakQuery } from "@/lib/queries/streak";
import { useXpQuery } from "@/lib/queries/xp";
import { PAGE_PADDING_CLASS, PAGE_WIDTH_CLASS } from "@/lib/layout/pageWidth";

const NAV_LINKS = [
  { key: "dashboard", href: "/dashboard", label: "Dashboard" },
  // The user's Library (saved videos and their state), shown as "My Learning".
  { key: "library", href: "/library", label: "My Learning" },
  { key: "vocabulary", href: "/vocabulary", label: "Vocabulary" },
  { key: "bookmarks", href: "/bookmarks", label: "Bookmarks" },
  { key: "history", href: "/history", label: "History" },
  { key: "leaderboard", href: "/leaderboard", label: "Leaderboard" },
] as const;

export type NavKey = (typeof NAV_LINKS)[number]["key"];

interface AppHeaderProps {
  /** Highlights the matching nav link as the current page. */
  active?: NavKey;
}

/**
 * The app-shell header of every signed-in page (dashboard, my learning,
 * vocabulary, bookmarks, history, leaderboard, results), rendered ONCE by the
 * root layout (AppChrome) and kept mounted across page changes: brand, primary nav,
 * and — for a signed-in learner — "New video", the streak pill, the XP pill
 * (from xl; hidden while XP is unavailable) and the account menu. The dictation/listening workspace uses its own compact
 * title-bar header instead (back button + progress label, zen-mode aware).
 *
 * Layout by width (measured, not guessed: the six tabs need ~510px in the
 * one-row header, ~630px at 2xl's larger text):
 *  - below md (phones): one row, brand and account; the tabs are the
 *    bottom tab bar (MobileTabBar).
 *  - md to lg (tablets): two rows; the tabs get their own full-width row.
 *  - lg: one row; "New video" is icon-only and the XP pill is hidden.
 *  - xl: the XP pill, the "New video" label and the larger tab text come
 *    back (tabs closer together: it all fits at 1280px with a 3-digit streak
 *    and 5-digit XP).
 *  - 2xl: roomier tabs.
 * If the row still runs short (long streak/XP numbers, browser zoom), the
 * tabs scroll instead of pushing the account menu off the screen.
 *
 * While the session, the streak or XP loads, their place is kept, so the
 * tabs don't shift as each arrives.
 *
 * The current tab's background is one element that slides to the new tab
 * when the page changes. In a page change's view transition the header is
 * its own layer (`app-header`), so it stays put while the page cross-fades.
 */
export default function AppHeader({ active }: AppHeaderProps) {
  const { user, loading } = useAuth();
  const { data: streak, isPending: streakPending } = useStreakQuery(user?.id);
  const { data: xp, isPending: xpPending } = useXpQuery(user?.id);
  // The app's one New video dialog (also opened by the Dashboard hero); it keeps a half-typed link.
  const newVideo = useNewVideoDialog();
  const navRef = useRef<HTMLElement>(null);

  // When the tabs scroll (a phone, or a squeezed one-row header), bring the
  // current page's tab into view, e.g. "Leaderboard". A no-op when they fit.
  useEffect(() => {
    const nav = navRef.current;
    const current = nav?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!nav || !current || nav.scrollWidth <= nav.clientWidth) return;
    const navBox = nav.getBoundingClientRect();
    const tabBox = current.getBoundingClientRect();
    nav.scrollLeft += tabBox.left - navBox.left - (navBox.width - tabBox.width) / 2;
  }, [active]);

  // The current tab's background: measured and moved directly (no re-render
  // for a measure or a resize). It slides only when the tab changes; a resize
  // or a font finishing loading just moves it. Until it's placed (the server
  // HTML, before scripts run) the current tab paints its own background.
  const thumbRef = useRef<HTMLSpanElement>(null);
  const placedFor = useRef<NavKey | undefined>(undefined);
  useLayoutEffect(() => {
    const nav = navRef.current;
    const thumb = thumbRef.current;
    if (!nav || !thumb) return;
    let placed = "";
    const place = (slide: boolean) => {
      const tab = nav.querySelector<HTMLElement>('[aria-current="page"]');
      if (!tab) {
        delete nav.dataset.thumb;
        placed = "";
        return;
      }
      const box = `${tab.offsetLeft},${tab.offsetTop},${tab.offsetWidth},${tab.offsetHeight}`;
      if (box === placed) return;
      placed = box;
      thumb.style.transition = slide ? "" : "none";
      thumb.style.transform = `translate(${tab.offsetLeft}px, ${tab.offsetTop}px)`;
      thumb.style.width = `${tab.offsetWidth}px`;
      thumb.style.height = `${tab.offsetHeight}px`;
      nav.dataset.thumb = "ready";
    };
    place(placedFor.current !== undefined && placedFor.current !== active);
    placedFor.current = active;
    if (typeof ResizeObserver === "undefined") return;
    const resized = new ResizeObserver(() => place(false));
    resized.observe(nav);
    nav.querySelectorAll("a").forEach((a) => resized.observe(a));
    return () => resized.disconnect();
  }, [active]);

  return (
    <header className="sticky top-0 z-30 w-full border-b border-line bg-white/95 backdrop-blur-md" style={{ viewTransitionName: "app-header" }}>
      {/* One nav for every width: inline from lg; below lg it wraps onto its
          own row under the brand, so phones and tablets keep every tab. */}
      <div
        className={clsx(
          "mx-auto flex w-full flex-wrap items-center justify-between gap-x-3 sm:gap-x-4 lg:h-16 lg:flex-nowrap",
          PAGE_WIDTH_CLASS.wide,
          PAGE_PADDING_CLASS.wide
        )}
      >
        {/* Compact on phones so the brand and the account buttons share one
            row down to 360px; narrower than that, only the icon shows. */}
        <Link href="/" className="tap flex h-14 shrink-0 items-center gap-2 sm:gap-2.5 lg:h-auto">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary-600 text-white shadow-sm sm:h-10 sm:w-10" aria-hidden="true">
            <Headphones size={20} />
          </span>
          <span className="max-[359px]:sr-only">
            <span className="block text-lg font-bold leading-none tracking-tight text-ink sm:text-xl">
              Dicta<span className="text-primary-600">Learn</span>
            </span>
            <span className="text-xs font-medium uppercase tracking-wide text-muted">Studio</span>
          </span>
        </Link>

        <nav
          ref={navRef}
          aria-label="Primary"
          className={clsx(
            // Below lg: a full-bleed row (the negative margins cancel
            // PAGE_PADDING_CLASS.wide) that scrolls sideways if it must.
            // Scrollbar hidden at every width.
            "group/nav relative order-last -mx-4 flex max-md:hidden w-[calc(100%+2rem)] items-center gap-1 overflow-x-auto px-4 pb-2.5 [scrollbar-width:none] sm:-mx-6 sm:w-[calc(100%+3rem)] sm:px-6 [&::-webkit-scrollbar]:hidden",
            // lg+: inline between brand and actions; min-w-0 lets it give way
            // (and scroll) before the account menu is pushed off-screen.
            "lg:order-none lg:mx-0 lg:w-auto lg:min-w-0 lg:gap-0.5 lg:px-0 lg:py-1 2xl:gap-1"
          )}
        >
          <span
            ref={thumbRef}
            aria-hidden="true"
            data-testid="nav-thumb"
            className="pointer-events-none absolute left-0 top-0 hidden rounded-lg bg-primary-50 group-data-[thumb=ready]/nav:block motion-safe:transition-[transform,width,height] motion-safe:duration-200 motion-safe:ease-[cubic-bezier(0.2,0.8,0.2,1)]"
          />
          {NAV_LINKS.map((link) => {
            const isActive = active === link.key;
            return (
              <Link
                key={link.key}
                href={link.href}
                aria-current={isActive ? "page" : undefined}
                className={clsx(
                  "relative shrink-0 whitespace-nowrap rounded-lg px-3 py-2 text-sm transition-colors lg:px-2.5 lg:py-1.5 lg:text-xs xl:px-2 xl:text-sm 2xl:px-3.5",
                  isActive
                    ? "bg-primary-50 font-semibold text-primary-600 group-data-[thumb=ready]/nav:bg-transparent"
                    : "font-medium text-muted hover:bg-surface hover:text-ink"
                )}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          {/* Not known yet who's signed in: in its place, but not there (`invisible` also takes it out of the Tab order). */}
          {(user || loading) && (
            <button
              type="button"
              onClick={newVideo.open}
              aria-haspopup="dialog"
              aria-label="New video"
              className={clsx(
                !user && "invisible",
                "tap inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-line bg-primary-50 px-2.5 py-1.5 text-xs font-semibold text-primary-600 press hover:border-primary-500/40 hover:bg-primary-100 sm:px-3"
              )}
            >
              <Plus size={14} strokeWidth={2.25} aria-hidden="true" />
              <span className="hidden whitespace-nowrap sm:inline lg:hidden xl:inline">New video</span>
            </button>
          )}
          {user && streak ? (
            <StreakPill streakDays={streak.streakDays} userId={user.id} />
          ) : (
            (loading || (user && streakPending)) && <Skeleton className="h-[30px] w-[82px] shrink-0 rounded-full sm:w-[86px]" />
          )}
          {user && xp ? (
            <XpPill totalXp={xp.totalXp} level={xp.level} />
          ) : (
            (loading || (user && xpPending)) && (
              <span className="hidden shrink-0 xl:block">
                <Skeleton className="h-[30px] w-[158px] rounded-full" />
              </span>
            )
          )}
          <UserButton />
        </div>
      </div>
      {newVideo.dialog}
    </header>
  );
}
