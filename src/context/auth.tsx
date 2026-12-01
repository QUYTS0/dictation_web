"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import type { User } from "@supabase/supabase-js";
import { useQueryClient } from "@tanstack/react-query";
import { createClient } from "@/lib/supabase/client";
import AuthModal from "@/components/AuthModal";
import { clearShadowingCache } from "@/app/dictation/[videoId]/shadowingEvaluationPersistence";
import { clearAllPending } from "@/lib/ai/recoveryStore";
import { practiceFlushCoordinator } from "@/lib/practiceFlushCoordinator";

// ---- Context shape ----

interface AuthContextValue {
  /** Currently signed-in user, or null for a guest. */
  user: User | null;
  /** True while the initial session check is in-flight. */
  loading: boolean;
  /** Sign the current user out. */
  signOut: () => Promise<void>;
  /** Open the sign-in modal (no-op if already signed in). */
  openAuthModal: () => void;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  loading: true,
  signOut: async () => {},
  openAuthModal: () => {},
});

/**
 * The server (or the client itself) said this session isn't valid: missing,
 * expired for good, revoked. Not a failure to ask — a network error, a
 * timeout, a rate limit or a server error says nothing about the session.
 */
function isSessionRejected(error: { status?: number }): boolean {
  const status = error.status ?? 0;
  return status >= 400 && status < 500 && status !== 408 && status !== 429;
}

// ---- Provider ----

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient();
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);

  useEffect(() => {
    const supabase = createClient();

    // Keep the same reference when the signed-in user hasn't actually changed,
    // so effects keyed on `user` (like dashboard data fetches) don't
    // spuriously re-run (e.g. on tab switches, see below).
    const applyUser = (next: User | null) =>
      setUser((prev) => {
        if (prev?.id === next?.id) return prev;
        // Signed out, or a different account signed in on this tab: the
        // previous account's Shadowing cache must not survive (keys are
        // already user-scoped; this also frees the storage).
        if (prev) {
          clearShadowingCache();
          // Learning Reports P5: pending AI saves are the previous account's.
          clearAllPending();
        }
        return next;
      });

    // Check the stored session with the server. Only a rejected session signs
    // out; when the check itself couldn't be made (offline, a server error),
    // whoever the stored session says is signed in stays.
    supabase.auth.getUser().then(
      ({ data, error }) => {
        if (!error || isSessionRejected(error)) applyUser(data.user ?? null);
        setLoading(false);
      },
      () => setLoading(false)
    );

    // Stay in sync with sign-in / sign-out events. The first one
    // (INITIAL_SESSION) carries the stored session, a round trip before the
    // check above answers: a known user needn't wait for it. Nothing private
    // can show early — every API checks the session itself. Without a session
    // the check answers at once, so it still decides "signed out".
    // Supabase re-emits this (e.g. TOKEN_REFRESHED) whenever the tab regains
    // focus/visibility, with a freshly parsed user object each time.
    const { data: listener } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        applyUser(session?.user ?? null);
        if (session?.user) {
          setLoading(false);
          // Close the modal on successful sign-in
          setModalOpen(false);
        }
      }
    );

    return () => listener.subscription.unsubscribe();
  }, []);

  // Buffered Listening/activity data is only ever sent for the account that
  // produced it; switching accounts drops the other account's unsent data.
  const userId = user?.id ?? null;
  useEffect(() => {
    if (!loading) practiceFlushCoordinator.setAuthUser(userId);
  }, [userId, loading]);

  const signOut = useCallback(async () => {
    // Send what this account buffered while its session is still valid
    // (bounded wait); anything left afterwards is dropped with the account.
    await practiceFlushCoordinator.flushWithin("signout", 2500);
    practiceFlushCoordinator.setAuthUser(null);
    const supabase = createClient();
    await supabase.auth.signOut();
    setUser(null);
    // Defense in depth beyond userId-scoped query keys (which already
    // prevent a different account from ever reading this one's cache
    // entries): purges everything immediately so nothing from this account
    // lingers in memory once signed out, and a late-resolving in-flight
    // request has nowhere stale to land.
    queryClient.clear();
    // Only this app's Shadowing cache prefix — other sessionStorage data stays.
    clearShadowingCache();
    clearAllPending();
  }, [queryClient]);

  const openAuthModal = useCallback(() => setModalOpen(true), []);

  return (
    <AuthContext.Provider value={{ user, loading, signOut, openAuthModal }}>
      {children}
      {modalOpen && <AuthModal onClose={() => setModalOpen(false)} />}
    </AuthContext.Provider>
  );
}

// ---- Hooks ----

/** Access auth state anywhere in the tree. */
export function useAuth() {
  return useContext(AuthContext);
}

/**
 * Returns a wrapper that runs `callback` immediately if the user is signed in,
 * or opens the sign-in modal first if they are a guest.
 *
 * Usage:
 *   const requireAuth = useRequireAuth();
 *   <button onClick={() => requireAuth(() => saveData())}>Save</button>
 */
export function useRequireAuth() {
  const { user, openAuthModal } = useAuth();
  return useCallback(
    (callback: () => void) => {
      if (user) {
        callback();
      } else {
        openAuthModal();
      }
    },
    [user, openAuthModal]
  );
}
