/**
 * A bookmark's card (.claude/tabs-polish-plan.md, 6a): "Jump to this spot" is
 * a button with an icon, the note has a lucide icon (no emoji), and there is
 * no divider above the button.
 */
import { render, screen, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { BookmarkWithVideo } from "@/lib/queries/bookmarks";

jest.mock("@/context/auth", () => ({
  useAuth: () => ({ user: { id: "user-1" }, loading: false, openAuthModal: jest.fn() }),
}));

jest.mock("next/navigation", () => ({
  usePathname: () => "/bookmarks",
  useRouter: () => ({ replace: jest.fn() }),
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

const ITEMS: BookmarkWithVideo[] = [
  {
    id: "bm-1",
    user_id: "user-1",
    video_id: "vid-1",
    segment_index: 4,
    start_sec: 12,
    sentence_text: "The quick brown fox jumps over the lazy dog.",
    note: "Linking sounds",
    created_at: "2026-12-01T10:00:00Z",
    videoTitle: "Fox video",
  },
  {
    id: "bm-2",
    user_id: "user-1",
    video_id: "vid-2",
    segment_index: 0,
    start_sec: 3.5,
    sentence_text: "Hello there.",
    transcript_id: "rev-b",
    note: null,
    created_at: "2026-12-02T10:00:00Z",
    videoTitle: "Hello video",
  },
];

jest.mock("@/lib/queries/bookmarks", () => ({
  useBookmarksQuery: () => ({ data: ITEMS, isLoading: false, isError: false, refetch: jest.fn() }),
  useDeleteBookmarkMutation: () => ({ mutate: jest.fn(), isPending: false, variables: undefined }),
  useUpdateBookmarkNoteMutation: () => ({ mutate: jest.fn(), isPending: false }),
}));

import BookmarksPage from "@/app/bookmarks/page";

function renderPage() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <BookmarksPage />
    </QueryClientProvider>
  );
}

describe("a bookmark's card", () => {
  it('"Jump to this spot" is a secondary button with an icon, opening that sentence; no divider above it', async () => {
    renderPage();
    const links = await screen.findAllByRole("link", { name: "Jump to this spot" });
    expect(links).toHaveLength(2);
    expect(links[0]).toHaveAttribute("href", "/dictation/vid-1?segment=4");
    expect(links[0]).toHaveClass("tap", "rounded-lg", "border", "bg-primary-50", "text-primary-700");
    expect(links[0]).not.toHaveClass("underline");
    expect(links[0].querySelector("svg")).toHaveAttribute("aria-hidden", "true");
    expect(links[0].parentElement).not.toHaveClass("border-t");
  });

  it("the note and 'Add note' have an icon, not an emoji", async () => {
    renderPage();
    const note = await screen.findByRole("button", { name: "Note: Linking sounds" });
    expect(note.querySelector("svg")).not.toBeNull();
    const add = screen.getByRole("button", { name: "Add note" });
    expect(add.querySelector("svg")).not.toBeNull();
    for (const card of [note, add]) expect(within(card.parentElement!).queryByText(/📝|\+ Add note/)).toBeNull();
  });
});

describe("a bookmark's link and its script version (.claude/saved-items-script-version-plan.md §5)", () => {
  it("a bookmark with a version links with it and its start time; an old one keeps the old link", async () => {
    renderPage();
    const links = await screen.findAllByRole("link", { name: "Jump to this spot" });
    expect(links.map((l) => l.getAttribute("href")).sort()).toEqual([
      "/dictation/vid-1?segment=4",
      "/dictation/vid-2?segment=0&rev=rev-b&t=3.5",
    ]);
  });
});
