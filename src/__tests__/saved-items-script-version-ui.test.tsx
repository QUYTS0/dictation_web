/**
 * Saved items and their script version, in the UI (.claude/saved-items-script-version-plan.md §4–§5): the practice
 * page's cards show and jump to where the item is in the script on screen, and say when it came from an earlier
 * version; the word drawer links with its version; the round report's save button sends the round's version.
 */
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BookmarksList } from "@/app/dictation/[videoId]/components/BookmarksList";
import { LessonSavedItemsList } from "@/app/dictation/[videoId]/components/LessonSavedItemsList";
import { VocabularyDetailDrawer } from "@/app/vocabulary/components/VocabularyDetailDrawer";
import VocabularySaveButton from "@/components/VocabularySaveButton";
import type { LessonSavedItem } from "@/app/dictation/[videoId]/types";
import type { Bookmark, VocabularyItem } from "@/lib/types";

jest.mock("@/context/auth", () => ({
  useAuth: () => ({ user: { id: "user-1" }, loading: false, openAuthModal: jest.fn() }),
  useRequireAuth: () => (fn: () => void) => fn(),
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

beforeAll(() => {
  window.matchMedia ??= ((q: string) => ({
    matches: false,
    media: q,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  })) as typeof window.matchMedia;
});

const EARLIER = "Saved from an earlier script version";

const bookmark = (over: Partial<Bookmark> & { shownIndex?: number; shownMatch?: "same" | "text" | "time" | "number" | null }) => ({
  id: "bm-1",
  user_id: "user-1",
  video_id: "vid1",
  segment_index: 0,
  start_sec: 4.1,
  sentence_text: "An old sentence.",
  note: null,
  created_at: "2026-12-01T00:00:00Z",
  ...over,
});

describe("the Sentences tab's bookmark cards", () => {
  it("a bookmark found by time in this version: its number here, the earlier-version line, and the jump goes there", () => {
    const onJump = jest.fn();
    render(
      <BookmarksList
        items={[bookmark({ transcript_id: "rev-OLD", shownIndex: 2, shownMatch: "time" })]}
        deletingId={null}
        onDelete={jest.fn()}
        onUpdateNote={jest.fn()}
        onJump={onJump}
      />
    );
    expect(screen.getByText("Sentence 3")).toBeInTheDocument();
    expect(screen.getByText(EARLIER)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Jump to this spot, sentence 3" }));
    expect(onJump).toHaveBeenCalledWith(2);
  });

  it("a bookmark of this version, or one not resolved: its own number and no line", () => {
    render(
      <BookmarksList
        items={[bookmark({ id: "a", segment_index: 1, shownIndex: 1, shownMatch: "same" }), bookmark({ id: "b", segment_index: 5 })]}
        deletingId={null}
        onDelete={jest.fn()}
        onUpdateNote={jest.fn()}
        onJump={jest.fn()}
      />
    );
    expect(screen.getByText("Sentence 2")).toBeInTheDocument();
    expect(screen.getByText("Sentence 6")).toBeInTheDocument();
    expect(screen.queryByText(EARLIER)).not.toBeInTheDocument();
  });
});

describe("the Sentences tab's saved-sentence cards", () => {
  const item = (over: Partial<LessonSavedItem>): LessonSavedItem =>
    ({
      id: "s1",
      user_id: "user-1",
      video_id: "vid1",
      segment_index: 0,
      term: "An old sentence.",
      normalized_term: "an old sentence",
      canonical_form: null,
      learning_pattern: null,
      sentence_context: "An old sentence.",
      note: null,
      type: "sentence",
      ...over,
    }) as LessonSavedItem;

  it("found by time: its number here and the line; found by text: no line", () => {
    const onJump = jest.fn();
    render(
      <LessonSavedItemsList
        items={[item({ id: "t", shownIndex: 3, shownMatch: "time" }), item({ id: "x", segment_index: 4, shownIndex: 1, shownMatch: "text" })]}
        deletingId={null}
        updatingId={null}
        onDelete={jest.fn()}
        onUpdate={jest.fn()}
        onJump={onJump}
      />
    );
    expect(screen.getByText("Sentence 4")).toBeInTheDocument();
    expect(screen.getByText("Sentence 2")).toBeInTheDocument();
    expect(screen.getAllByText(EARLIER)).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "Jump to this spot, sentence 2" }));
    expect(onJump).toHaveBeenCalledWith(1);
  });
});

describe("the Vocabulary page's word drawer", () => {
  const word = (over: Partial<VocabularyItem>): VocabularyItem =>
    ({
      id: "w1",
      user_id: "user-1",
      video_id: "vid1",
      segment_index: 4,
      term: "heal",
      normalized_term: "heal",
      canonical_form: null,
      learning_pattern: null,
      sentence_context: "Wounds heal.",
      note: null,
      created_at: "2026-12-01T00:00:00Z",
      next_review_at: "2026-12-10T00:00:00Z",
      last_reviewed_at: null,
      ...over,
    }) as VocabularyItem;
  const renderDrawer = (item: VocabularyItem) =>
    render(
      <VocabularyDetailDrawer
        item={item}
        mode="view"
        onClose={jest.fn()}
        onEdit={jest.fn()}
        onRequestDelete={jest.fn()}
        modalSuspended={false}
        isDeleting={false}
        isSaving={false}
        term=""
        onTermChange={jest.fn()}
        sentenceContext=""
        onSentenceContextChange={jest.fn()}
        translation=""
        onTranslationChange={jest.fn()}
        phonetic=""
        onPhoneticChange={jest.fn()}
        partOfSpeech=""
        onPartOfSpeechChange={jest.fn()}
        definition=""
        onDefinitionChange={jest.fn()}
        note=""
        onNoteChange={jest.fn()}
        onSave={jest.fn()}
        onCancelEdit={jest.fn()}
      />
    );

  it("links with the word's version and start time", () => {
    renderDrawer(word({ transcript_id: "rev-A", start_sec: 8.5 }));
    expect(screen.getByRole("link", { name: /Open source video/ })).toHaveAttribute("href", "/dictation/vid1?segment=4&rev=rev-A&t=8.5");
  });

  it("a word without a version keeps the old link", () => {
    renderDrawer(word({}));
    expect(screen.getByRole("link", { name: /Open source video/ })).toHaveAttribute("href", "/dictation/vid1?segment=4");
  });
});

describe("the round report's Save vocabulary", () => {
  it("sends the round's script version with the word", async () => {
    const fetchMock = jest.fn(async () => ({ ok: true, json: async () => ({ item: {} }) }) as Response);
    global.fetch = fetchMock as unknown as typeof fetch;
    render(
      <QueryClientProvider client={new QueryClient()}>
        <VocabularySaveButton videoId="vid1" segmentIndex={2} sentenceContext="Wounds heal." transcriptId="rev-A" />
      </QueryClientProvider>
    );
    fireEvent.click(screen.getByRole("button", { name: "Save vocabulary" }));
    fireEvent.change(screen.getByLabelText("Edit saved text"), { target: { value: "heal" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("/api/vocabulary");
    expect(JSON.parse(init.body as string)).toMatchObject({ videoId: "vid1", segmentIndex: 2, term: "heal", transcriptId: "rev-A" });
  });
});
