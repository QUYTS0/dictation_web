"use client";

import type { RefObject } from "react";
import { CircleX, ClipboardPaste, FileUp, Mic, RotateCw } from "lucide-react";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { getTranscriptErrorMessage } from "@/lib/youtubeCaptions/errors";
import type { useDictationSession } from "../useDictationSession";
import type { useManualTranscriptPaste } from "../useManualTranscriptPaste";
import type { useSrtTranscriptUpload } from "../useSrtTranscriptUpload";
import type { useAutoTranscribeSpeech } from "../useAutoTranscribeSpeech";

type Session = ReturnType<typeof useDictationSession>;
type AutoTranscribe = ReturnType<typeof useAutoTranscribeSpeech>;
/** Which replacement the learner asked for (regenerate from YouTube, or load a file). */
export type ScriptConfirm = null | "regenerate" | "load";

/**
 * "Transcript unavailable": try again, paste a transcript, upload an .srt/.vtt file, or the experimental
 * microphone auto-transcribe filling the paste box. Moved out of the practice page as it was
 * (.claude/practice-page-split-plan.md, step 2).
 */
export function TranscriptFailedCard({
  uxState,
  nextAutoRetryAt,
  autoGenerateErrorCode,
  handleTryAgainClick,
  regenerating,
  focusManualPasteTextarea,
  handleLoadSrtClick,
  srtParsing,
  srtUploadError,
  autoTranscribeSupported,
  autoTranscribeStatus,
  stopAutoTranscribe,
  startAutoTranscribe,
  autoTranscribeError,
  manualPasteTextareaRef,
  manualPasteText,
  setManualPasteText,
  manualPasteError,
  handleManualTranscriptSubmit,
  manualPasteSubmitting,
}: Pick<Session, "uxState" | "nextAutoRetryAt" | "autoGenerateErrorCode" | "regenerating"> &
  Pick<ReturnType<typeof useSrtTranscriptUpload>, "srtParsing" | "srtUploadError"> &
  Pick<ReturnType<typeof useManualTranscriptPaste>, "manualPasteText" | "setManualPasteText" | "manualPasteError" | "handleManualTranscriptSubmit" | "manualPasteSubmitting"> & {
    handleTryAgainClick: () => void;
    focusManualPasteTextarea: () => void;
    handleLoadSrtClick: () => void;
    autoTranscribeSupported: AutoTranscribe["isSupported"];
    autoTranscribeStatus: AutoTranscribe["status"];
    stopAutoTranscribe: AutoTranscribe["stop"];
    startAutoTranscribe: AutoTranscribe["start"];
    autoTranscribeError: AutoTranscribe["error"];
    manualPasteTextareaRef: RefObject<HTMLTextAreaElement | null>;
  }) {
  return (
    <>
      {uxState === "transcript_failed" && (
        <div role="alert" className="rounded-xl border border-[var(--red)]/40 bg-[var(--red)]/10 p-5 flex flex-col gap-3">
          <div className="flex flex-col gap-2">
            <CircleX size={24} aria-hidden="true" className="text-[var(--red)]" />
            <p className="font-semibold text-[var(--text)]">
              {nextAutoRetryAt ? "Automatic transcript access is temporarily unavailable" : "Transcript unavailable"}
            </p>
            <p className="text-sm text-[var(--text-muted)]">{getTranscriptErrorMessage(autoGenerateErrorCode)}</p>
            {nextAutoRetryAt && (
              <p className="text-xs text-[var(--text-muted)] animate-pulse">Retrying automatically…</p>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={handleTryAgainClick}
              disabled={regenerating}
              className="px-4 py-1.5 pointer-coarse:min-h-10 rounded-lg border border-[var(--border)] text-sm font-medium text-[var(--text)] hover:bg-[var(--surface)] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {regenerating ? (
                "Trying…"
              ) : (
                <>
                  <RotateCw size={14} aria-hidden="true" className="mr-1.5 inline-block align-[-2px]" />
                  Try again
                </>
              )}
            </button>
            <button
              onClick={focusManualPasteTextarea}
              className="px-4 py-1.5 pointer-coarse:min-h-10 rounded-lg border border-[var(--border)] text-sm font-medium text-[var(--text)] hover:bg-[var(--surface)] transition-colors"
            >
              <ClipboardPaste size={14} aria-hidden="true" className="mr-1.5 inline-block align-[-2px]" />
              Paste transcript
            </button>
            <button
              onClick={handleLoadSrtClick}
              disabled={srtParsing}
              className="px-4 py-1.5 pointer-coarse:min-h-10 rounded-lg border border-[var(--border)] text-sm font-medium text-[var(--text)] hover:bg-[var(--surface)] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {srtParsing ? (
                "Loading…"
              ) : (
                <>
                  <FileUp size={14} aria-hidden="true" className="mr-1.5 inline-block align-[-2px]" />
                  Upload SRT or VTT
                </>
              )}
            </button>
            <span className="text-xs text-[var(--text-muted)]">Keeps the file&apos;s real timing.</span>
          </div>
          {srtUploadError && (
            <p className="text-sm text-[var(--red)]">{srtUploadError}</p>
          )}
          {autoTranscribeSupported && (
            <div className="flex flex-col gap-2 rounded-lg border border-[var(--border)] bg-[var(--surface-2)] p-3">
              <p className="text-xs text-[var(--text-muted)]">
                Experimental: play the video out loud and let your microphone listen along
                to auto-fill the box below. Turn your speakers up (don&apos;t use
                headphones) and allow mic access when prompted — accuracy varies a lot with
                audio quality, so review the result before saving.
              </p>
              <div className="flex items-center gap-2">
                {autoTranscribeStatus === "listening" ? (
                  <button
                    onClick={stopAutoTranscribe}
                    className="px-4 py-1.5 pointer-coarse:min-h-10 rounded-lg border border-[var(--border)] text-sm font-medium text-[var(--text)] hover:bg-[var(--surface)] transition-colors"
                  >
                    Stop listening
                  </button>
                ) : (
                  <button
                    onClick={startAutoTranscribe}
                    className="px-4 py-1.5 pointer-coarse:min-h-10 rounded-lg border border-[var(--border)] text-sm font-medium text-[var(--text)] hover:bg-[var(--surface)] transition-colors"
                  >
                    <Mic size={14} aria-hidden="true" className="mr-1.5 inline-block align-[-2px]" />
                    Auto-transcribe (experimental)
                  </button>
                )}
                {autoTranscribeStatus === "listening" && (
                  <span className="text-xs text-[var(--text-muted)] animate-pulse">Listening…</span>
                )}
                {autoTranscribeStatus === "done" && (
                  <span className="text-xs text-[var(--text-muted)]">Done — review the text below.</span>
                )}
              </div>
              {autoTranscribeError && (
                <p className="text-sm text-[var(--red)]">{autoTranscribeError}</p>
              )}
            </div>
          )}
          <textarea
            ref={manualPasteTextareaRef}
            value={manualPasteText}
            onChange={(e) => setManualPasteText(e.target.value)}
            placeholder="Paste the video's transcript here — plain sentences, or YouTube's own timestamped transcript panel (e.g. &quot;0:07 ...&quot;) for real per-sentence timing."
            rows={6}
            className="w-full rounded-lg border border-[var(--border)] bg-[var(--surface-2)] p-3 text-sm text-[var(--text)] focus:outline-none focus:ring-2 focus:ring-[var(--accent-soft)]"
          />
          {manualPasteError && (
            <p className="text-sm text-[var(--red)]">{manualPasteError}</p>
          )}
          <div>
            <button
              onClick={handleManualTranscriptSubmit}
              disabled={manualPasteSubmitting || manualPasteText.trim().length === 0}
              className="px-5 py-2 pointer-coarse:min-h-10 rounded-xl bg-[var(--accent)] text-[#1a1206] font-semibold text-sm hover:brightness-110 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {manualPasteSubmitting ? "Saving..." : "Use this transcript"}
            </button>
          </div>
        </div>
      )}
    </>
  );
}

/** Replacing the script asks first, in the app's dialog (not the browser's confirm()). */
export function ScriptReplaceConfirm({
  scriptConfirm,
  setScriptConfirm,
  handleRegenerateTranscript,
  openSrtFilePicker,
}: Pick<Session, "handleRegenerateTranscript"> & {
  scriptConfirm: ScriptConfirm;
  setScriptConfirm: (which: ScriptConfirm) => void;
  openSrtFilePicker: () => void;
}) {
  return (
    <>
      {scriptConfirm && (
        <ConfirmDialog
          tone="dark"
          title={scriptConfirm === "regenerate" ? "Regenerate the script?" : "Replace the script with a file?"}
          body={
            scriptConfirm === "regenerate"
              ? "It will be made again from YouTube's captions. The current script and your progress in this session will be replaced."
              : "Choose a .srt or .vtt subtitle file. The current script and your progress in this session will be replaced."
          }
          confirmLabel={scriptConfirm === "regenerate" ? "Regenerate" : "Choose a file"}
          onConfirm={() => {
            const which = scriptConfirm;
            setScriptConfirm(null);
            if (which === "regenerate") void handleRegenerateTranscript();
            else openSrtFilePicker();
          }}
          onCancel={() => setScriptConfirm(null)}
        />
      )}
    </>
  );
}
