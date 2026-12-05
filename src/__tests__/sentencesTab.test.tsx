import { fireEvent, render, screen, within } from "@testing-library/react";
import { SentencesTab } from "@/app/dictation/[videoId]/components/SentencesTab";
import type { LessonSavedItem } from "@/app/dictation/[videoId]/types";
import type { Bookmark } from "@/lib/types";

// The side panel's Sentences tab (.claude/practice-page-polish-plan.md, phase 6):
// "Saved to Vocabulary" and "Bookmarks", each card like the Bookmarks page's.

const SENTENCE = "It keeps germs out and moisture in.";

function savedSentence(overrides: Partial<LessonSavedItem> = {}): LessonSavedItem {
  return {
    id: "s1",
    user_id: "u",
    video_id: "v",
    segment_index: 5,
    term: SENTENCE,
    normalized_term: SENTENCE.toLowerCase(),
    canonical_form: null,
    learning_pattern: null,
    sentence_context: SENTENCE,
    note: null,
    translation: "Nó ngăn vi trùng",
    translation_language: "vi",
    translation_source: "azure",
    phonetic: null,
    part_of_speech: null,
    definition: null,
    definition_source: null,
    audio_url: null,
    pronunciation_audio_asset_id: null,
    image_url: null,
    image_thumbnail_url: null,
    image_attribution: null,
    image_source_url: null,
    created_at: "2026-01-01T00:00:00.000Z",
    next_review_at: "2026-01-02T00:00:00.000Z",
    interval_days: 1,
    ease_factor: 2.5,
    repetitions: 0,
    last_reviewed_at: null,
    type: "sentence",
    ...overrides,
  };
}

function bookmark(segmentIndex: number, note: string | null = null): Bookmark {
  return {
    id: `b${segmentIndex}`,
    user_id: "u",
    video_id: "v",
    segment_index: segmentIndex,
    start_sec: segmentIndex * 4,
    sentence_text: `Sentence text ${segmentIndex + 1}.`,
    note,
    created_at: "2026-01-01T00:00:00.000Z",
  };
}

function renderTab(overrides: Partial<React.ComponentProps<typeof SentencesTab>> = {}) {
  const props: React.ComponentProps<typeof SentencesTab> = {
    sentenceItems: [savedSentence()],
    deletingId: null,
    updatingId: null,
    onDelete: jest.fn(),
    onUpdate: jest.fn(),
    learningError: null,
    learningErrorRetry: null,
    bookmarks: [bookmark(3, "Linking: notice this"), bookmark(9)],
    bookmarksLoading: false,
    bookmarksError: null,
    bookmarksErrorRetry: null,
    bookmarkDeletingId: null,
    onDeleteBookmark: jest.fn(),
    onUpdateBookmarkNote: jest.fn(),
    onJumpBookmark: jest.fn(),
    ...overrides,
  };
  render(<SentencesTab {...props} />);
  return props;
}

describe("SentencesTab (practice plan, phase 6)", () => {
  it("names its two lists apart, with a count and a line saying what each holds", () => {
    renderTab();
    const saved = screen.getByRole("region", { name: /Saved to Vocabulary/ });
    const marks = screen.getByRole("region", { name: /Bookmarks/ });
    expect(within(saved).getByRole("heading")).toHaveTextContent("Saved to Vocabulary1");
    expect(within(saved).getByText(/review on the Vocabulary page/)).toBeInTheDocument();
    expect(within(marks).getByRole("heading")).toHaveTextContent("Bookmarks2");
    expect(within(marks).getByText(/come back to/)).toBeInTheDocument();
    expect(screen.queryByText("Saved sentences")).not.toBeInTheDocument();
  });

  it("shows a saved sentence once, with its sentence number and no type badge", () => {
    renderTab();
    const saved = screen.getByRole("region", { name: /Saved to Vocabulary/ });
    expect(within(saved).getAllByText(SENTENCE)).toHaveLength(1);
    expect(within(saved).getByText("Sentence 6")).toBeInTheDocument();
    expect(within(saved).queryByText("Sentence", { exact: true })).not.toBeInTheDocument();
  });

  it("jumps to a saved sentence or a bookmark from its card", () => {
    const props = renderTab();
    fireEvent.click(screen.getByRole("button", { name: /Jump to this spot, sentence 6/ }));
    fireEvent.click(screen.getByRole("button", { name: /Jump to this spot, sentence 10/ }));
    expect(props.onJumpBookmark).toHaveBeenNthCalledWith(1, 5);
    expect(props.onJumpBookmark).toHaveBeenNthCalledWith(2, 9);
  });

  it("removes a bookmark or a saved sentence from its card", () => {
    const props = renderTab();
    fireEvent.click(screen.getByRole("button", { name: "Remove bookmark for sentence 4" }));
    expect(props.onDeleteBookmark).toHaveBeenCalledWith("b3");
    fireEvent.click(screen.getByRole("button", { name: `Remove saved item ${SENTENCE}` }));
    expect(props.onDelete).toHaveBeenCalledWith("s1");
  });

  it("edits a bookmark's note by tapping it, and offers Add note when there is none", () => {
    const props = renderTab();
    fireEvent.click(screen.getByRole("button", { name: /Edit note for sentence 4: Linking: notice this/ }));
    const box = screen.getByRole("textbox", { name: "Note for sentence 4" });
    expect(box).toHaveValue("Linking: notice this");
    fireEvent.change(box, { target: { value: "New note" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(props.onUpdateBookmarkNote).toHaveBeenCalledWith("b3", "New note");

    fireEvent.click(screen.getByRole("button", { name: /Add note for sentence 10/ }));
    expect(screen.getByRole("textbox", { name: "Note for sentence 10" })).toHaveValue("");
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
  });

  it("uses no emoji for notes", () => {
    renderTab({ sentenceItems: [savedSentence({ note: "Say it with the video" })] });
    expect(document.body.textContent).not.toMatch(/📝/);
    expect(screen.getByText("Say it with the video")).toBeInTheDocument();
  });

  it("says how to fill each list when it's empty", () => {
    renderTab({ sentenceItems: [], bookmarks: [] });
    expect(screen.getByText(/Select words in the script, then choose Sentence/)).toBeInTheDocument();
    expect(screen.getByText(/Use the bookmark button/)).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Bookmarks" })).toBeInTheDocument();
  });
});
