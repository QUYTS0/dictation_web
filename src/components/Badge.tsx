import type { ReactNode } from "react";
import clsx from "clsx";
import { Headphones, Mic, PenTool, type LucideIcon } from "lucide-react";
import type { PracticeMode } from "@/lib/types/learning";

/**
 * Tinted pairs from the palette (.claude/tabs-polish-plan.md 1e). Text uses
 * the `-ink` shades: `success`, `danger` and `reward` themselves are under
 * 3.3:1 as text. Every pair is at least 4.9:1.
 */
const TONE = {
  neutral: "bg-surface text-muted",
  primary: "bg-primary-50 text-primary-700",
  success: "bg-success/10 text-success-ink",
  reward: "bg-reward/15 text-reward-ink",
  listen: "bg-listen/10 text-listen",
  danger: "bg-danger/10 text-danger-ink",
} as const;

export type BadgeTone = keyof typeof TONE;

/** A small status or category label: 12px, semibold, a tinted pill, an optional icon. */
export function Badge({ tone = "neutral", icon: Icon, children, className }: { tone?: BadgeTone; icon?: LucideIcon; children: ReactNode; className?: string }) {
  return (
    <span className={clsx("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold", TONE[tone], className)}>
      {Icon && <Icon size={12} className="shrink-0" aria-hidden="true" />}
      {children}
    </span>
  );
}

export const MODE_LABEL: Record<PracticeMode, string> = { dictation: "Dictation", listening: "Listening", shadowing: "Shadowing" };
/** The modes' icons, as on the Dashboard's Continue card. */
export const MODE_ICON: Record<PracticeMode, LucideIcon> = { dictation: PenTool, listening: Headphones, shadowing: Mic };

/** A practice mode as a neutral badge with its icon. */
export function ModeBadge({ mode, className }: { mode: PracticeMode; className?: string }) {
  return (
    <Badge icon={MODE_ICON[mode]} className={className}>
      {MODE_LABEL[mode]}
    </Badge>
  );
}
