"use client";

import { useEffect, useRef } from "react";

const SCROLL_SAVE_THROTTLE_MS = 150;
/** A Back/Forward counts for the page that mounts within this long of it. */
const HISTORY_RETURN_MS = 10_000;

/**
 * The page the visit just went back or forward to (or reloaded): only that
 * page gets its position back. Tabs and links open a page at the top.
 */
let historyReturn: { path: string; at: number } | null = null;
if (typeof window !== "undefined") {
  // This document was opened by Back/Forward or a reload (`at` 0: it began then).
  const entry = window.performance?.getEntriesByType?.("navigation")[0] as PerformanceNavigationTiming | undefined;
  if (entry && (entry.type === "back_forward" || entry.type === "reload")) {
    historyReturn = { path: new URL(entry.name).pathname, at: 0 };
  }
  // Back/Forward inside the app (the router renders the page after this).
  window.addEventListener("popstate", () => {
    historyReturn = { path: window.location.pathname, at: performance.now() };
  });
}

/** True once, for the page a Back/Forward (or reload) just led to. Any page's mount uses it up. */
function takeHistoryReturn(pathname: string): boolean {
  const r = historyReturn;
  historyReturn = null;
  return r !== null && r.path === pathname && performance.now() - r.at < HISTORY_RETURN_MS;
}

/**
 * Brings a list page back to where it was when the visit returns to it with
 * Back/Forward (or a reload), and remembers the position while scrolling —
 * sessionStorage-backed, keyed by pathname + userId so one page's position is
 * never applied to another and one account's session never leaks into
 * another's. Reached by a tab or a link, the page starts at the top.
 *
 * `ready` must only become true once the content that determines page
 * height has actually rendered (e.g. a query's data has arrived) — restoring
 * earlier would land on a still-loading/empty page and then visibly jump
 * once content pops in. Restoration always uses `behavior: "auto"` (never
 * "smooth") so it reads as "already there", not an animated jump.
 */
export function useScrollRestoration(pathname: string, userId: string | undefined, ready: boolean) {
  const storageKey = userId ? `scroll:${pathname}:${userId}` : null;
  const fromHistoryRef = useRef(false);
  const restoredRef = useRef(false);
  const throttleRef = useRef<number | null>(null);

  // Declared first: runs before the restore below in the same commit.
  useEffect(() => {
    fromHistoryRef.current = takeHistoryReturn(pathname);
  }, [pathname]);

  useEffect(() => {
    restoredRef.current = false;
  }, [storageKey]);

  useEffect(() => {
    if (!ready || !storageKey || restoredRef.current || typeof window === "undefined") return;
    restoredRef.current = true;
    if (!fromHistoryRef.current) return;
    let saved = 0;
    try {
      saved = Number(window.sessionStorage.getItem(storageKey)) || 0;
    } catch {
      saved = 0;
    }
    if (saved <= 0) return;
    const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    window.scrollTo({ top: Math.min(saved, maxScroll), behavior: "auto" });
  }, [ready, storageKey]);

  useEffect(() => {
    if (!storageKey || typeof window === "undefined") return;
    const handleScroll = () => {
      if (throttleRef.current !== null) return;
      throttleRef.current = window.setTimeout(() => {
        throttleRef.current = null;
        try {
          window.sessionStorage.setItem(storageKey, String(window.scrollY));
        } catch {
          // ignore
        }
      }, SCROLL_SAVE_THROTTLE_MS);
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", handleScroll);
      if (throttleRef.current !== null) window.clearTimeout(throttleRef.current);
    };
  }, [storageKey]);
}
