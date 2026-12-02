import type { ReactNode } from "react";
import clsx from "clsx";
import type { LucideIcon } from "lucide-react";

/**
 * A tab's title (.claude/tabs-polish-plan.md 1a), in the Dashboard's style:
 * 24px, 30px from `sm`, extra bold; an optional icon, an optional count in
 * brackets ("My Learning (4)"), an optional line under it and optional
 * actions on the right (below the title on a phone). Sections inside the
 * page use `CardHeading`.
 *
 * `as="p"` draws a visible title that isn't the page's `<h1>` (Vocabulary
 * shows its status line here and keeps a hidden `<h1>`).
 */
export function PageHeading({
  title,
  icon: Icon,
  iconClassName = "text-primary-600",
  count,
  sub,
  actions,
  as: Tag = "h1",
  id,
  testId,
  className,
}: {
  title: ReactNode;
  icon?: LucideIcon;
  iconClassName?: string;
  count?: number | null;
  sub?: ReactNode;
  actions?: ReactNode;
  as?: "h1" | "p";
  id?: string;
  testId?: string;
  className?: string;
}) {
  return (
    <div className={clsx("flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end", className)}>
      <div className="min-w-0">
        <Tag id={id} data-testid={testId} className="flex items-center gap-2 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
          {Icon && <Icon size={24} className={clsx("shrink-0", iconClassName)} aria-hidden="true" />}
          <span className="min-w-0">
            {title}
            {count != null && <span className="ml-1.5 text-lg font-semibold tabular-nums text-muted sm:text-xl">({count})</span>}
          </span>
        </Tag>
        {sub !== undefined && <p className="mt-1 text-sm text-muted">{sub}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}
