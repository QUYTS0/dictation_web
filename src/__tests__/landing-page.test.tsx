/**
 * The landing page (.claude/app-audit-followups-plan.md, phase 3): the app's
 * solid cards over the page's own blurred colour backdrop, the three practice
 * modes by the app's names, copy for the whole app, and the link box starting
 * practice in the chosen mode.
 */
import fs from "fs";
import path from "path";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import HomePage from "@/app/page";

const push = jest.fn();
const replace = jest.fn();
let auth: { user: unknown; loading: boolean; openAuthModal: jest.Mock } = { user: null, loading: false, openAuthModal: jest.fn() };
jest.mock("next/navigation", () => ({ useRouter: () => ({ push, replace }) }));
jest.mock("@/context/auth", () => ({ useAuth: () => auth }));

const source = fs.readFileSync(path.join(process.cwd(), "src", "app", "page.tsx"), "utf8");
const urlBox = () => screen.getByRole("textbox", { name: "YouTube URL" });

beforeEach(() => {
  push.mockReset();
  replace.mockReset();
  auth = { user: null, loading: false, openAuthModal: jest.fn() };
  global.fetch = jest.fn(async () => ({ ok: true, json: async () => ({ status: "ok", videoId: "dQw4w9WgXcQ" }) })) as unknown as typeof fetch;
});

describe("landing page", () => {
  it("solid cards over a blurred colour backdrop; no frosted glass, raw colours or hover lifts; only the header is translucent", () => {
    expect(source).not.toMatch(/bg-white\/(?:[1-8]\d|[0-9])\b/);
    expect(source).not.toMatch(/border-white\//);
    expect(source).not.toMatch(/hover:-translate-y/);
    expect(source).not.toMatch(/\b(?:bg|text|border)-(?:slate|purple|blue|red)-\d+/);
    expect(source).not.toMatch(/#[0-9a-f]{6}\b/i);
    expect(source.match(/backdrop-blur/g)).toEqual(["backdrop-blur"]);
    expect(source).toMatch(/sticky top-0 z-30 w-full border-b border-line bg-white\/95 px-6 py-4 backdrop-blur-md/);
    // The backdrop: two blurred blobs in a clipped layer of their own (an
    // overflow-hidden page box would stop the header from sticking).
    expect(source.match(/blur-\[120px\]/g)).toHaveLength(2);
    expect(source).not.toMatch(/min-h-screen[^"]*overflow-hidden/);
    render(<HomePage />);
    const backdrop = screen.getByTestId("landing-backdrop");
    expect(backdrop).toHaveAttribute("aria-hidden", "true");
    expect(backdrop).toHaveClass("absolute", "inset-0", "overflow-hidden", "pointer-events-none");
  });

  it("covers the whole app: the heading, the three modes, six features", () => {
    render(<HomePage />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Learn English from any YouTube video");
    expect(screen.getByText("Paste a link and practise it sentence by sentence.")).toBeInTheDocument();
    expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual([
      "One sentence at a time",
      "Feedback on every answer",
      "Pronunciation scores",
      "Your own vocabulary",
      "Round reports",
      "A daily habit",
    ]);
    expect(screen.getByRole("button", { name: "Sign in" })).toHaveClass("tap");
    expect(screen.getByRole("link", { name: "Get started" })).toHaveClass("tap");
  });

  it("the three modes are a radio group by the app's names; the start button and the practice link follow the choice", async () => {
    render(<HomePage />);
    const group = screen.getByRole("group", { name: "How do you want to practise?" });
    expect(group).toBeInTheDocument();
    const radios = screen.getAllByRole("radio");
    expect(radios.map((r) => (r as HTMLInputElement).value)).toEqual(["dictation", "listening", "shadowing"]);
    expect(screen.getByRole("radio", { name: /Dictation/ })).toBeChecked();
    expect(screen.getByRole("radio", { name: /Dictation/ })).toHaveAccessibleName("Dictation Type each sentence you hear");
    expect(screen.getByRole("button", { name: /Start Dictation/ })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("radio", { name: /Shadowing/ }));
    expect(screen.getByRole("radio", { name: /Shadowing/ })).toBeChecked();
    fireEvent.change(urlBox(), { target: { value: "https://www.youtube.com/watch?v=dQw4w9WgXcQ" } });
    fireEvent.click(screen.getByRole("button", { name: /Start Shadowing/ }));
    await waitFor(() => expect(push).toHaveBeenCalledWith("/dictation/dQw4w9WgXcQ?mode=shadowing"));

    fireEvent.click(screen.getByRole("radio", { name: /Listening/ }));
    fireEvent.click(screen.getByRole("button", { name: /Start Listening/ }));
    await waitFor(() => expect(push).toHaveBeenLastCalledWith("/dictation/dQw4w9WgXcQ?mode=listening"));

    fireEvent.click(screen.getByRole("radio", { name: /Dictation/ }));
    fireEvent.click(screen.getByRole("button", { name: /Start Dictation/ }));
    await waitFor(() => expect(push).toHaveBeenLastCalledWith("/dictation/dQw4w9WgXcQ"));
  });

  it("a wrong link is an alert tied to the box, with an icon instead of ⚠", () => {
    render(<HomePage />);
    fireEvent.change(urlBox(), { target: { value: "not a link" } });
    fireEvent.click(screen.getByRole("button", { name: /Start Dictation/ }));
    const alert = screen.getByRole("alert");
    expect(alert).toHaveTextContent("That doesn't look like a valid YouTube URL.");
    expect(alert.textContent).not.toMatch(/⚠/);
    expect(urlBox()).toHaveAttribute("aria-invalid", "true");
    expect(urlBox()).toHaveAttribute("aria-describedby", alert.id);
  });

  it("while sign-in is checked: the page's colour only, no Loading… text; a signed-in learner goes to the Dashboard", () => {
    auth = { user: null, loading: true, openAuthModal: jest.fn() };
    const { container, rerender } = render(<HomePage />);
    expect(container.textContent).toBe("");
    expect(container.querySelector("main")).toHaveAttribute("aria-busy", "true");

    auth = { user: { id: "u" }, loading: false, openAuthModal: jest.fn() };
    rerender(<HomePage />);
    expect(replace).toHaveBeenCalledWith("/dashboard");
    expect(container.textContent).toBe("");
  });
});
