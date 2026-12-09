import { useState } from "react";
import { StickyNote } from "lucide-react";
import { VocabularyEditForm } from "@/components/VocabularyEditForm";
import { canonicalFormDiffersFromSurface } from "@/lib/utils/vocabulary";
import type { LessonSavedItem } from "../types";
import { isFromEarlierVersion, shownIndexOf } from "@/lib/savedSentence";
import { JumpToSpotButton, PANEL_CARD, PANEL_SMALL_BUTTON, PanelCardHeader, PanelRemoveButton } from "./PanelCard";

/**
 * Items saved to Vocabulary from this video, as the Sentences tab's cards
 * (saved sentences; a word or phrase gets its term, details and Edit too).
 * A sentence shows once: its term is the sentence
 * (.claude/practice-page-polish-plan.md, phase 6).
 */

export function LessonSavedItemsList({
  items,
  deletingId,
  updatingId,
  onDelete,
  onUpdate,
  onJump,
}: {
  items: LessonSavedItem[];
  deletingId: string | null;
  updatingId: string | null;
  onDelete: (itemId: string) => void;
  onUpdate: (
    itemId: string,
    values: {
      term: string;
      sentenceContext: string;
      note: string;
      translation: string;
      phonetic: string;
      partOfSpeech: string;
      definition: string;
    }
  ) => void;
  /** Seeks the video to the item's sentence. */
  onJump?: (segmentIndex: number) => void;
}) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingTerm, setEditingTerm] = useState("");
  const [editingSentenceContext, setEditingSentenceContext] = useState("");
  const [editingNote, setEditingNote] = useState("");
  const [editingTranslation, setEditingTranslation] = useState("");
  const [editingPhonetic, setEditingPhonetic] = useState("");
  const [editingPartOfSpeech, setEditingPartOfSpeech] = useState("");
  const [editingDefinition, setEditingDefinition] = useState("");

  const beginEdit = (item: LessonSavedItem) => {
    setEditingId(item.id);
    setEditingTerm(item.term);
    setEditingSentenceContext(item.sentence_context);
    setEditingNote(item.note ?? "");
    setEditingTranslation(item.translation ?? "");
    setEditingPhonetic(item.phonetic ?? "");
    setEditingPartOfSpeech(item.part_of_speech ?? "");
    setEditingDefinition(item.definition ?? "");
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditingTerm("");
    setEditingSentenceContext("");
    setEditingNote("");
    setEditingTranslation("");
    setEditingPhonetic("");
    setEditingPartOfSpeech("");
    setEditingDefinition("");
  };

  return (
    <div className="flex flex-col gap-2">
      {items.map((item) => {
        const isSentence = item.type === "sentence";
        const busy = deletingId === item.id || updatingId === item.id;
        return (
        <div key={item.id} className={PANEL_CARD}>
          <PanelCardHeader segmentIndex={shownIndexOf(item)} fromEarlierVersion={isFromEarlierVersion(item)}>
            {item.type === "phrase" && (
              <span className="rounded-full border border-[var(--border)] px-1.5 py-0.5 text-xs font-semibold text-[var(--text-muted)]">
                Phrase
              </span>
            )}
            {item.type === "word" && (
              <button
                type="button"
                onClick={() => beginEdit(item)}
                disabled={busy}
                className={PANEL_SMALL_BUTTON}
                title="Edit saved word"
                aria-label={`Edit saved word ${item.term}`}
              >
                Edit
              </button>
            )}
            <PanelRemoveButton
              label={`Remove saved item ${item.term}`}
              removingLabel={`Removing saved item ${item.term}`}
              removing={deletingId === item.id}
              disabled={updatingId === item.id}
              onClick={() => onDelete(item.id)}
            />
          </PanelCardHeader>
          {!isSentence && (
            <div className="flex min-w-0 items-center gap-1.5">
              {item.image_thumbnail_url && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={item.image_thumbnail_url} alt="" className="h-6 w-6 shrink-0 rounded object-cover" />
              )}
              <span className="truncate text-sm font-semibold text-[var(--text)]">{item.canonical_form ?? item.term}</span>
            </div>
          )}
          {!isSentence && (item.phonetic || item.part_of_speech) && (
            <div className="flex flex-wrap items-center gap-1.5">
              {item.phonetic && <span className="text-xs text-[var(--text-muted)]">{item.phonetic}</span>}
              {item.part_of_speech && (
                <span className="rounded-full border border-[var(--border)] px-1.5 py-0.5 text-xs font-semibold text-[var(--text-muted)]">
                  {item.part_of_speech.charAt(0).toUpperCase() + item.part_of_speech.slice(1)}
                </span>
              )}
            </div>
          )}
          {!isSentence && item.definition && (
            <p className="line-clamp-2 text-xs text-[var(--text-muted)]">{item.definition}</p>
          )}
          {!isSentence && canonicalFormDiffersFromSurface(item.canonical_form, item.term) && (
            <p className="text-xs text-[var(--text-faint)]">In this sentence: {item.term}</p>
          )}
          <p className={isSentence ? "line-clamp-3 text-sm leading-relaxed text-[var(--text)]" : "line-clamp-2 text-xs text-[var(--text-muted)]"}>
            {item.sentence_context}
          </p>
          {item.translation && <p className="text-xs text-[var(--text-muted)]">{item.translation}</p>}
          {item.learning_pattern && (
            <div>
              <p className="text-xs font-semibold text-[var(--text-muted)]">Pattern</p>
              <p className="whitespace-pre-wrap text-xs text-[var(--text-muted)]">{item.learning_pattern}</p>
            </div>
          )}
          {item.note && (
            <p className="flex items-start gap-1.5 whitespace-pre-wrap text-xs text-[var(--text-muted)]">
              <StickyNote size={14} aria-hidden="true" className="mt-px shrink-0" />
              <span className="sr-only">Note: </span>
              <span className="min-w-0">{item.note}</span>
            </p>
          )}
          {editingId === item.id && (
            <div className="mt-1">
              <VocabularyEditForm
                size="compact"
                term={editingTerm}
                onTermChange={setEditingTerm}
                sentenceContext={editingSentenceContext}
                onSentenceContextChange={setEditingSentenceContext}
                translation={editingTranslation}
                onTranslationChange={setEditingTranslation}
                phonetic={editingPhonetic}
                onPhoneticChange={setEditingPhonetic}
                partOfSpeech={editingPartOfSpeech}
                onPartOfSpeechChange={setEditingPartOfSpeech}
                definition={editingDefinition}
                onDefinitionChange={setEditingDefinition}
                note={editingNote}
                onNoteChange={setEditingNote}
                onSave={() =>
                  onUpdate(item.id, {
                    term: editingTerm,
                    sentenceContext: editingSentenceContext,
                    note: editingNote,
                    translation: editingTranslation,
                    phonetic: editingPhonetic,
                    partOfSpeech: editingPartOfSpeech,
                    definition: editingDefinition,
                  })
                }
                onCancel={cancelEdit}
                saving={updatingId === item.id}
                autoFocusTerm
              />
            </div>
          )}
          {onJump && <JumpToSpotButton segmentIndex={shownIndexOf(item)} onJump={onJump} />}
        </div>
        );
      })}
    </div>
  );
}
