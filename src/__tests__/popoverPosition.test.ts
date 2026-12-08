import { maxPopoverWidth, popoverCenterX } from "@/app/dictation/[videoId]/helpers";
import { POPOVER_VIEWPORT_EDGE_PX, SCRIPT_POPOVER_MAX_WIDTH_PX } from "@/app/dictation/[videoId]/constants";

// The script popover and the phrase preview are centred on the selection (CSS moves them left by half their
// width). popoverCenterX keeps all of them on screen, even at their widest.
describe("popoverCenterX", () => {
  const W = SCRIPT_POPOVER_MAX_WIDTH_PX; // 320
  const E = POPOVER_VIEWPORT_EDGE_PX; // 8
  const edges = (x: number, viewport: number) => {
    const width = Math.min(W, viewport - 2 * E);
    const c = popoverCenterX(x, W, viewport);
    return { left: c - width / 2, right: c + width / 2 };
  };

  it("leaves a popover that already fits where it is: centred on the selection", () => {
    expect(popoverCenterX(700, W, 1440)).toBe(700);
    expect(popoverCenterX(195, W, 390)).toBe(195);
  });

  it("moves a popover for a word near the left edge of a phone fully on screen (it was cut off by 82px at 390px)", () => {
    expect(edges(30, 390).left).toBe(E);
    expect(edges(0, 390).left).toBe(E);
  });

  it("moves one near the right edge fully on screen too", () => {
    expect(edges(380, 390).right).toBe(390 - E);
    expect(edges(1435, 1440).right).toBe(1440 - E);
  });

  it("centres it on a screen narrower than the popover's widest, where the CSS narrows it to the screen less the edges", () => {
    expect(popoverCenterX(20, W, 320)).toBe(160);
    expect(popoverCenterX(300, W, 320)).toBe(160);
    expect(edges(20, 320)).toEqual({ left: E, right: 320 - E });
  });

  it("pairs with a CSS max-width that never passes the screen less the edges", () => {
    expect(maxPopoverWidth(W)).toBe("min(320px, calc(100vw - 16px))");
  });
});
