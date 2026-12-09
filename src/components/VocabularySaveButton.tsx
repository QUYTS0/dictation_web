"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth, useRequireAuth } from "@/context/auth";
import { VocabularyEditForm } from "@/components/VocabularyEditForm";
import { invalidateVocabularyQueries } from "@/lib/queries/vocabulary";

interface VocabularySaveButtonProps {
  videoId: string;
  segmentIndex: number;
  sentenceContext: string;
  /** The script version the sentence is from (the round's own, on a round report): stored with the word (051). */
  transcriptId?: string | null;
}

export default function VocabularySaveButton({
  videoId,
  segmentIndex,
  sentenceContext,
  transcriptId,
}: VocabularySaveButtonProps) {
  const requireAuth = useRequireAuth();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [term, setTerm] = useState("");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSave = async () => {
    if (!term.trim()) return;
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/vocabulary", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          videoId,
          segmentIndex,
          transcriptId: transcriptId ?? undefined,
          term,
          sentenceContext,
          note,
        }),
      });
      if (!res.ok) throw new Error();
      invalidateVocabularyQueries(queryClient, user?.id);
      setSaved(true);
      setOpen(false);
      setTerm("");
      setNote("");
      setTimeout(() => setSaved(false), 1500);
    } catch {
      setError("Failed to save");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="flex flex-col gap-1">
      <button
        onClick={() =>
          requireAuth(() => {
            setOpen((v) => !v);
            setError(null);
          })
        }
        className="tap self-start text-xs text-primary-600 hover:text-primary-800 underline"
      >
        {saved ? (
          <>
            <Check size={12} aria-hidden="true" className="mr-1 inline-block align-[-1px]" />
            Saved
          </>
        ) : (
          "Save vocabulary"
        )}
      </button>
      {open && (
        <div className="flex flex-col gap-2 mt-1 p-2 border rounded-md bg-slate-50">
          <VocabularyEditForm
            size="default"
            term={term}
            onTermChange={setTerm}
            note={note}
            onNoteChange={setNote}
            onSave={handleSave}
            saving={saving}
            saveDisabled={!term.trim()}
            saveLabel="Save"
            savingLabel="Saving..."
          />
          {error && <span className="text-xs text-red-600">{error}</span>}
        </div>
      )}
    </div>
  );
}
