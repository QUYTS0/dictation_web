"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import clsx from "clsx";
import { AlertCircle, Sparkles, X } from "lucide-react";
import { prefersReducedMotion } from "@/lib/motion";

export interface ToastInput {
  message: string;
  sub?: string;
  tone?: "default" | "error";
}

interface Toast extends ToastInput {
  id: number;
  /** Dismissed, fading out: no longer announced, focusable or clickable. */
  leaving?: boolean;
}

const DURATION_MS = 3200;
/** In step with `animate-toast-out` (globals.css). */
const EXIT_MS = 160;
const MAX_VISIBLE = 3;

const ToastContext = createContext<((toast: ToastInput) => void) | null>(null);
const noop = () => {};

/**
 * App-wide toasts (level-ups, unlocks, goal met, failed writes). Polite live
 * region, bottom-right, auto-dismissed, at most three at once. Mounted once
 * in Providers; `useToast()` outside it is a no-op so components stay
 * renderable in isolation (tests, stories).
 */
export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nextId = useRef(1);
  const timers = useRef(new Map<number, ReturnType<typeof setTimeout>>());

  const remove = useCallback((id: number) => {
    timers.current.delete(id);
    setToasts((current) => current.filter((t) => t.id !== id));
  }, []);

  const dismiss = useCallback(
    (id: number) => {
      clearTimeout(timers.current.get(id));
      if (prefersReducedMotion()) return remove(id);
      setToasts((current) => current.map((t) => (t.id === id ? { ...t, leaving: true } : t)));
      timers.current.set(
        id,
        setTimeout(() => remove(id), EXIT_MS)
      );
    },
    [remove]
  );

  const show = useCallback(
    (toast: ToastInput) => {
      const id = nextId.current++;
      setToasts((current) => [...current.slice(-(MAX_VISIBLE - 1)), { ...toast, id }]);
      timers.current.set(
        id,
        setTimeout(() => dismiss(id), DURATION_MS)
      );
    },
    [dismiss]
  );

  useEffect(() => {
    const pending = timers.current;
    return () => {
      for (const timer of pending.values()) clearTimeout(timer);
    };
  }, []);

  return (
    <ToastContext.Provider value={show}>
      {children}
      <div
        role="status"
        aria-live="polite"
        className="pointer-events-none fixed bottom-[calc(1.5rem+var(--tab-bar-h,0px))] right-6 z-[100] flex max-w-[calc(100vw-3rem)] flex-col items-end gap-2"
      >
        {toasts.map((toast) => {
          const isError = toast.tone === "error";
          const Icon = isError ? AlertCircle : Sparkles;
          return (
            <div
              key={toast.id}
              data-testid={toast.leaving ? undefined : "toast"}
              aria-hidden={toast.leaving}
              inert={toast.leaving}
              className={clsx(
                "flex items-center gap-3 rounded-2xl border border-hero-2 bg-hero px-4 py-3 text-white shadow-xl",
                toast.leaving ? "animate-toast-out" : "animate-toast-in pointer-events-auto"
              )}
            >
              <span
                className={
                  isError
                    ? "flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-danger/20 text-danger"
                    : "flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary-600/30 text-primary-100"
                }
                aria-hidden="true"
              >
                <Icon size={14} />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-semibold leading-tight">{toast.message}</p>
                {toast.sub && <p className="mt-0.5 text-xs text-slate-300">{toast.sub}</p>}
              </div>
              <button
                type="button"
                onClick={() => dismiss(toast.id)}
                aria-label="Dismiss notification"
                className="tap press ml-1 rounded-md p-1 text-slate-400 hover:bg-white/10 hover:text-white"
              >
                <X size={13} />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): (toast: ToastInput) => void {
  return useContext(ToastContext) ?? noop;
}
