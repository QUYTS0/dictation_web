/**
 * AuthProvider's first answer (.claude/dashboard-polish-plan.md, A1): a
 * learner with a stored session is known at once, without waiting for the
 * server check; the check can only take that back by rejecting the session.
 */
import { act, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

type MockUser = { id: string; user_metadata?: { full_name?: string } };
type CheckResult = { data: { user: MockUser | null }; error: { status?: number } | null };

let emit: (event: string, session: { user: MockUser } | null) => void = () => {};
let answerCheck: (result: CheckResult) => void = () => {};
let failCheck: (reason: Error) => void = () => {};

jest.mock("@/lib/supabase/client", () => ({
  createClient: () => ({
    auth: {
      getUser: () =>
        new Promise((resolve, reject) => {
          answerCheck = resolve;
          failCheck = reject;
        }),
      onAuthStateChange: (cb: typeof emit) => {
        emit = cb;
        return { data: { subscription: { unsubscribe: () => {} } } };
      },
      signOut: async () => ({ error: null }),
    },
  }),
}));
jest.mock("@/components/AuthModal", () => function AuthModal() {
  return null;
});

import { AuthProvider, useAuth } from "@/context/auth";

const seen: unknown[] = [];
function Probe() {
  const { user, loading } = useAuth();
  if (user && seen[seen.length - 1] !== user) seen.push(user);
  return <p data-testid="auth">{loading ? "loading" : (user?.id ?? "guest")}</p>;
}
const mount = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <AuthProvider>
        <Probe />
      </AuthProvider>
    </QueryClientProvider>
  );
const shown = () => screen.getByTestId("auth").textContent;
const ok = (id: string | null): CheckResult => ({ data: { user: id ? { id } : null }, error: null });

beforeEach(() => {
  seen.length = 0;
  window.sessionStorage.clear();
});

it("a stored session is shown at once; the check confirming it changes nothing (same user object)", async () => {
  mount();
  expect(shown()).toBe("loading");
  act(() => emit("INITIAL_SESSION", { user: { id: "user-a" } }));
  expect(shown()).toBe("user-a"); // the check hasn't answered yet
  await act(async () => answerCheck(ok("user-a")));
  expect(shown()).toBe("user-a");
  expect(seen).toHaveLength(1);
});

it("no stored session: still loading until the check says so (never a premature 'guest')", async () => {
  mount();
  act(() => emit("INITIAL_SESSION", null));
  expect(shown()).toBe("loading");
  await act(async () => answerCheck({ data: { user: null }, error: { status: 400 } })); // AuthSessionMissingError
  expect(shown()).toBe("guest");
});

it("the check answers first: its user is used", async () => {
  mount();
  await act(async () => answerCheck(ok("user-a")));
  expect(shown()).toBe("user-a");
  act(() => emit("INITIAL_SESSION", { user: { id: "user-a" } }));
  expect(seen).toHaveLength(1);
});

it("a rejected session signs out, and drops that account's cached practice", async () => {
  mount();
  act(() => emit("INITIAL_SESSION", { user: { id: "user-a" } }));
  window.sessionStorage.setItem("dictation.shadowing.v2.user-a.vid.tr.round", "{}");
  await act(async () => answerCheck({ data: { user: null }, error: { status: 403 } }));
  expect(shown()).toBe("guest");
  expect(window.sessionStorage.getItem("dictation.shadowing.v2.user-a.vid.tr.round")).toBeNull();
});

it.each([
  ["offline", { status: 0 }],
  ["a gateway error", { status: 503 }],
  ["a server error", { status: 500 }],
  ["a rate limit", { status: 429 }],
  ["an unknown error", {}],
])("couldn't be checked (%s): the stored session's user stays", async (_name, error) => {
  mount();
  act(() => emit("INITIAL_SESSION", { user: { id: "user-a" } }));
  await act(async () => answerCheck({ data: { user: null }, error }));
  expect(shown()).toBe("user-a");
});

it("couldn't be checked and no stored session: a guest, not stuck loading", async () => {
  mount();
  act(() => emit("INITIAL_SESSION", null));
  await act(async () => failCheck(new Error("lock timeout")));
  await waitFor(() => expect(shown()).toBe("guest"));
});

it("the check finds a different account than the stored one: that account, and the old one's cache is dropped", async () => {
  mount();
  act(() => emit("INITIAL_SESSION", { user: { id: "user-a" } }));
  window.sessionStorage.setItem("dictation.shadowing.v2.user-a.vid.tr.round", "{}");
  await act(async () => answerCheck(ok("user-b")));
  expect(shown()).toBe("user-b");
  expect(window.sessionStorage.getItem("dictation.shadowing.v2.user-a.vid.tr.round")).toBeNull();
});
