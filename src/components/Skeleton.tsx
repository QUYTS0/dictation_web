import type { CSSProperties } from "react";
import clsx from "clsx";

/**
 * One block of a loading placeholder. Give it the size of what it stands for
 * (a line of text, a pill, a thumbnail), so nothing moves when the content
 * arrives. Decorative: the placeholder around it carries `aria-busy` and an
 * `aria-label`. `dark` is for the navy hero. Still under reduced motion.
 * Its own rounding or background replaces the default one (two classes for
 * one property don't override each other by order).
 */
export function Skeleton({ className = "", dark = false, style }: { className?: string; dark?: boolean; style?: CSSProperties }) {
  return (
    <span
      aria-hidden="true"
      style={style}
      className={clsx(
        "block motion-safe:animate-pulse",
        !/\brounded/.test(className) && "rounded-md",
        !/\bbg-/.test(className) && (dark ? "bg-white/[0.07]" : "bg-line/60"),
        className
      )}
    />
  );
}

/**
 * A line of text: `height` is the line's own height (its font's line height,
 * e.g. `h-5` for `text-sm`), the block inside is shorter, so the placeholder
 * takes exactly the line's place.
 */
export function SkeletonLine({ height, width, dark, className }: { height: string; width: string; dark?: boolean; className?: string }) {
  return (
    <span className={clsx("flex max-w-full items-center", height, className)}>
      <Skeleton dark={dark} className={`h-[60%] ${width}`} />
    </span>
  );
}

/** `CardHeading` while it loads: the icon tile, the title and (unless `sub` is null) the line under it. */
export function CardHeadingSkeleton({ width, sub = "w-40", subHeight = "h-5", className }: { width: string; sub?: string | null; subHeight?: string; className?: string }) {
  return (
    <div className={clsx("flex min-w-0 items-center gap-2.5", className)}>
      <Skeleton className="size-8 shrink-0 rounded-lg" />
      <div className="min-w-0">
        <SkeletonLine height="h-5" width={width} />
        {sub && <SkeletonLine height={subHeight} width={`max-w-full ${sub}`} />}
      </div>
    </div>
  );
}
