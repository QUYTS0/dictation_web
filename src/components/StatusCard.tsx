import type { ReactNode } from "react";
import { clsx } from "clsx";

/**
 * A status message on the practice page ("Generating transcript…"), in the
 * player's dark colours: a solid card, no blur (.claude/app-audit-followups-plan.md, phase 2).
 */
export function StatusCard({
  icon,
  title,
  description,
  pulse,
  error,
  onRetry,
  retryLabel = "Try again",
}: {
  /** A lucide icon (decorative). */
  icon: ReactNode;
  title: string;
  description: string;
  pulse?: boolean;
  error?: boolean;
  onRetry?: () => void;
  retryLabel?: string;
}) {
  return (
    <div
      role={error ? "alert" : pulse ? "status" : undefined}
      className={clsx(
        "flex flex-col gap-2 rounded-xl border p-5",
        error ? "border-[var(--red)]/40 bg-[var(--red)]/10" : "border-[var(--border)] bg-[var(--surface)]",
        pulse && "animate-pulse"
      )}
    >
      <span className={error ? "text-[var(--red)]" : "text-[var(--accent)]"} aria-hidden="true">{icon}</span>
      <p className="font-semibold text-[var(--text)]">{title}</p>
      <p className="text-sm text-[var(--text-muted)]">{description}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="tap self-start rounded-lg border border-[var(--red)]/40 px-3 py-1.5 text-xs font-semibold text-[var(--red)] hover:bg-[var(--red)]/10 transition-colors"
        >
          {retryLabel}
        </button>
      )}
    </div>
  );
}
