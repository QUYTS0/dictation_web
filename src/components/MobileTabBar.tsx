"use client";

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import clsx from "clsx";
import type { LucideIcon } from "lucide-react";
import { BookOpen, Bookmark, Ellipsis, HistoryIcon, LayoutDashboard, ListVideo, Trophy } from "lucide-react";
import type { NavKey } from "@/components/AppHeader";

interface Tab {
  key: NavKey;
  href: string;
  label: string;
  icon: LucideIcon;
}

const TABS: Tab[] = [
  { key: "dashboard", href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { key: "library", href: "/library", label: "My Learning", icon: ListVideo },
  { key: "vocabulary", href: "/vocabulary", label: "Vocabulary", icon: BookOpen },
  { key: "history", href: "/history", label: "History", icon: HistoryIcon },
];
/** Behind "More": the two tabs used least on a phone. */
const MORE: Tab[] = [
  { key: "bookmarks", href: "/bookmarks", label: "Bookmarks", icon: Bookmark },
  { key: "leaderboard", href: "/leaderboard", label: "Leaderboard", icon: Trophy },
];

function TabMark({ icon: Icon, label, current }: { icon: LucideIcon; label: string; current: boolean }) {
  return (
    <>
      <span aria-hidden="true" className={clsx("flex h-7 w-12 items-center justify-center rounded-full transition-colors", current ? "bg-primary-50 text-primary-600" : "text-muted")}>
        <Icon size={20} strokeWidth={current ? 2.25 : 2} />
      </span>
      <span className={clsx("max-w-full truncate text-xs leading-4", current ? "font-semibold text-primary-700" : "font-medium text-muted")}>{label}</span>
    </>
  );
}

/**
 * The phone's tab bar (.claude/dashboard-polish-plan.md, F1), below `md`: the
 * header's six tabs as five at the bottom, in thumb's reach — Dashboard, My
 * Learning, Vocabulary, History, and More (Bookmarks, Leaderboard). The page
 * ends above it, and so do toasts (globals.css, \`data-tab-bar\`); the bottom
 * safe area (a phone's home indicator) is kept clear when the browser
 * reports one. In a page change it stays put, like the header.
 */
export function MobileTabBar({ active }: { active: NavKey }) {
  // Open for the page it was opened on: a page change closes it.
  const [openOn, setOpenOn] = useState<NavKey | null>(null);
  const open = openOn === active;
  const moreRef = useRef<HTMLButtonElement>(null);
  const barRef = useRef<HTMLElement>(null);
  const menuId = useId();
  const moreCurrent = MORE.some((t) => t.key === active);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      if (!barRef.current?.contains(e.target as Node)) setOpenOn(null);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpenOn(null);
      moreRef.current?.focus();
    };
    window.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <nav
      ref={barRef}
      aria-label="Primary"
      data-tab-bar
      className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden"
      style={{ viewTransitionName: "app-tab-bar" }}
    >
      {/* Each tab as wide as its label, the rest shared: "My Learning" fits on a 320px phone. */}
      <ul className="mx-auto flex h-14 max-w-lg items-stretch px-1">
        {TABS.map((tab) => {
          const current = tab.key === active;
          return (
            <li key={tab.key} className="flex min-w-0 flex-auto">
              <Link
                href={tab.href}
                aria-current={current ? "page" : undefined}
                className="press flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40"
              >
                <TabMark icon={tab.icon} label={tab.label} current={current} />
              </Link>
            </li>
          );
        })}
        <li className="relative flex min-w-0 flex-auto">
          <button
            ref={moreRef}
            type="button"
            aria-expanded={open}
            aria-controls={open ? menuId : undefined}
            aria-label={moreCurrent ? `More: ${MORE.find((t) => t.key === active)!.label}` : "More"}
            onClick={() => setOpenOn(open ? null : active)}
            className="press flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40"
          >
            <TabMark icon={Ellipsis} label="More" current={moreCurrent || open} />
          </button>
          {open && (
            <ul
              id={menuId}
              aria-label="More pages"
              className="animate-pop-in absolute bottom-[calc(100%+0.5rem)] right-1 w-52 origin-bottom-right rounded-xl border border-line bg-white p-1 shadow-lg"
            >
              {MORE.map((tab) => {
                const current = tab.key === active;
                const Icon = tab.icon;
                return (
                  <li key={tab.key}>
                    <Link
                      href={tab.href}
                      aria-current={current ? "page" : undefined}
                      onClick={() => setOpenOn(null)}
                      className={clsx(
                        "flex min-h-11 items-center gap-3 rounded-lg px-3 text-sm transition-colors",
                        current ? "bg-primary-50 font-semibold text-primary-700" : "font-medium text-ink hover:bg-surface"
                      )}
                    >
                      <Icon size={18} aria-hidden="true" className={current ? "text-primary-600" : "text-muted"} />
                      {tab.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </li>
      </ul>
    </nav>
  );
}
