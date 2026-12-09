import { useState } from "react";
import { Plus, StickyNote } from "lucide-react";
import type { Bookmark } from "@/lib/types";
import { isFromEarlierVersion, shownIndexOf, type ShownSentenceFields } from "@/lib/savedSentence";
import { JumpToSpotButton, PANEL_CARD, PANEL_SMALL_BUTTON, PanelCardHeader, PanelRemoveButton } from "./PanelCard";

/**
 * This video's bookmarks in the Sentences tab, each a card like the Bookmarks
 * page's: the sentence, its note (tap to edit, or "Add note") and "Jump to
 * this spot" (.claude/practice-page-polish-plan.md, phase 6).
 */
export function BookmarksList({
  items,
  deletingId,
  onDelete,
  onUpdateNote,
  onJump,
}: {
  /** Each with where it is in the script on screen (useBookmarks). */
  items: (Bookmark & ShownSentenceFields)[];
  deletingId: string | null;
  onDelete: (id: string) => void;
  onUpdateNote: (id: string, note: string) => void;
  onJump: (segmentIndex: number) => void;
}) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingNote, setEditingNote] = useState("");

  const beginEdit = (item: Bookmark) => {
    setEditingId(item.id);
    setEditingNote(item.note ?? "");
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditingNote("");
  };

  return (
    <div className="flex flex-col gap-2">
      {items.map((item) => {
        const shownIndex = shownIndexOf(item);
        const sentence = shownIndex + 1;
        return (
          <div key={item.id} className={PANEL_CARD}>
            <PanelCardHeader segmentIndex={shownIndex} fromEarlierVersion={isFromEarlierVersion(item)}>
              <PanelRemoveButton
                label={`Remove bookmark for sentence ${sentence}`}
                removingLabel={`Removing bookmark for sentence ${sentence}`}
                removing={deletingId === item.id}
                onClick={() => onDelete(item.id)}
              />
            </PanelCardHeader>
            <p className="line-clamp-3 text-sm leading-relaxed text-[var(--text)]">{item.sentence_text}</p>
            {editingId === item.id ? (
              <div className="flex flex-col items-end gap-1.5">
                <textarea
                  value={editingNote}
                  onChange={(e) => setEditingNote(e.target.value)}
                  placeholder="Optional note"
                  aria-label={`Note for sentence ${sentence}`}
                  autoFocus
                  rows={2}
                  className="w-full min-w-0 resize-y rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 py-1.5 text-xs text-[var(--text)] outline-none focus:border-[var(--accent-border)] focus:ring-2 focus:ring-[var(--accent-soft)]"
                />
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      onUpdateNote(item.id, editingNote);
                      cancelEdit();
                    }}
                    className={`${PANEL_SMALL_BUTTON} border-[var(--accent-border)] bg-[var(--accent-soft)] text-[var(--accent)]`}
                  >
                    Save
                  </button>
                  <button type="button" onClick={cancelEdit} className={PANEL_SMALL_BUTTON}>
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => beginEdit(item)}
                title="Edit note"
                className="tap flex min-h-8 w-full items-start gap-1.5 whitespace-pre-wrap py-1 text-left text-xs font-medium text-[var(--text-muted)] transition-colors hover:text-[var(--accent)]"
              >
                {item.note ? (
                  <>
                    <StickyNote size={14} aria-hidden="true" className="mt-px shrink-0" />
                    <span className="sr-only">Edit note for sentence {sentence}: </span>
                    <span className="min-w-0">{item.note}</span>
                  </>
                ) : (
                  <>
                    <Plus size={14} aria-hidden="true" className="mt-px shrink-0" />
                    Add note
                    <span className="sr-only"> for sentence {sentence}</span>
                  </>
                )}
              </button>
            )}
            <JumpToSpotButton segmentIndex={shownIndex} onJump={onJump} />
          </div>
        );
      })}
    </div>
  );
}
