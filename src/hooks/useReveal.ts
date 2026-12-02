"use client";

import { useState } from "react";

/**
 * "reveal-content" for a slot whose placeholder was on screen when the page
 * opened: its content fades in over it (opacity only, `globals.css`).
 * Nothing for content that was already cached, so a return visit doesn't
 * flicker. Put the class on the slot; inside it, the placeholder carries
 * `aria-busy` and the content's own children fade in.
 */
export function useReveal(pending: boolean): string | undefined {
  const [wasPending] = useState(pending);
  return wasPending ? "reveal-content" : undefined;
}
