import type { ReactNode } from "react";
import clsx from "clsx";
import type { LucideIcon } from "lucide-react";

const TONE = {
  primary: "border-line bg-surface text-primary-600",
  reward: "border-reward/40 bg-reward/10 text-reward",
  danger: "border-danger/30 bg-danger/10 text-danger",
} as const;

/**
 * The one heading of a card or a page section, on every tab
 * (.claude/dashboard-polish-plan.md C2, tabs-polish-plan.md 1b): an icon
 * tile, the title, an optional line under it and an optional action beside
 * it (below it when there's no room). Pass `sub=""` to keep the line's place
 * while it loads. A page's own title is `PageHeading`.
 */
export function CardHeading({
  id,
  icon: Icon,
  tone = "primary",
  title,
  sub,
  action,
  className,
}: {
  id: string;
  icon: LucideIcon;
  tone?: keyof typeof TONE;
  title: string;
  sub?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={clsx("flex flex-wrap items-center justify-between gap-3", className)}>
      <div className="flex min-w-0 items-center gap-2.5">
        <span className={clsx("flex size-8 shrink-0 items-center justify-center rounded-lg border", TONE[tone])} aria-hidden="true">
          <Icon size={16} />
        </span>
        <div className="min-w-0">
          <h2 id={id} className="text-base font-bold leading-tight text-ink">
            {title}
          </h2>
          {sub !== undefined && <p className="min-h-5 text-sm text-muted">{sub}</p>}
        </div>
      </div>
      {action}
    </div>
  );
}
