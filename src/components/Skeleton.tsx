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
