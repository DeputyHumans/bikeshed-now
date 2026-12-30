// SPDX-License-Identifier: Apache-2.0
// The app marks: drawn here with nothing fetched, hidden from assistive technology, unique per drawing, a light variant on the accent, and the robot where there is none (SPEC §26, ADR 0050).

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ToastProvider } from "../components/Toast";
import { AgentButton } from "./AgentButton";
import { agentChoice } from "./choiceStub";
import { AgentGlyph, hasMark } from "./marks";
import { AGENT_APPS, appOf, type AgentAppId } from "./targets";

vi.mock("./choice", () => import("./choiceStub"));

afterEach(() => {
  cleanup();
  agentChoice.reset();
});

describe("which apps have a mark", () => {
  it("is every app but Grok Bot, which has no mark on its maker's pages (ADR 0050)", () => {
    expect(AGENT_APPS.filter((a) => !hasMark(a.id)).map((a) => a.id)).toEqual(["grok-bot"]);
  });
});

describe("each mark", () => {
  const marked = AGENT_APPS.filter((a) => hasMark(a.id));

  it.each(marked.flatMap((a) => [[a.id, false], [a.id, true]] as [AgentAppId, boolean][]))("%s (on the accent: %s) is drawn here, hidden, and reaches nothing outside itself", (id, onAccent) => {
    const { container } = render(<AgentGlyph app={appOf(id)} onAccent={onAccent} />);
    const svg = container.querySelector("svg")!;
    expect(svg.classList.contains("agent-mark")).toBe(true);
    expect(svg.getAttribute("aria-hidden")).toBe("true");
    const markup = svg.outerHTML;
    expect(markup).not.toMatch(/\shref=|xlink:href|<image|<use|<foreignObject|<script|https?:/i);
    // Every reference is to something drawn in the same mark.
    const ids = new Set(Array.from(svg.querySelectorAll("[id]"), (el) => el.id));
    for (const [, ref] of markup.matchAll(/url\(#([^)]+)\)/g)) expect(ids.has(ref), `${id} refers to #${ref}`).toBe(true);
  });

  it.each(["vscode", "antigravity"] as const)("gives each drawing of %s ids of its own, so a page of cards draws every one", (id) => {
    const { container } = render(
      <>
        <AgentGlyph app={appOf(id)} />
        <AgentGlyph app={appOf(id)} />
      </>,
    );
    const ids = Array.from(container.querySelectorAll("[id]"), (el) => el.id);
    expect(ids.length).toBeGreaterThan(0);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("uses its maker's light variant on the accent colour", () => {
    const fills = (onAccent: boolean) => {
      const { container, unmount } = render(<AgentGlyph app={appOf("grok")} onAccent={onAccent} />);
      const found = Array.from(container.querySelectorAll("path"), (p) => p.getAttribute("fill"));
      unmount();
      return found;
    };
    expect(fills(false)).toEqual(["#0A0A0A", "#0A0A0A"]);
    expect(fills(true)).toEqual(["white", "white"]);
  });

  it("draws Antigravity's symbol in Google's colours, and on the accent its white file, one shape", () => {
    const fills = (onAccent: boolean) => {
      const { container, unmount } = render(<AgentGlyph app={appOf("antigravity")} onAccent={onAccent} />);
      const found = Array.from(container.querySelectorAll("path, ellipse"), (p) => p.getAttribute("fill"));
      unmount();
      return found;
    };
    // The mask's own shape, then the eleven colours blurred inside it.
    expect(fills(false)).toEqual(["white", "#FFE432", "#FC413D", "#00B95C", "#00B95C", "#00B95C", "#3186FF", "#FBBC04", "#3186FF", "#749BFF", "#FC413D", "#FFEE48"]);
    expect(fills(true)).toEqual(["white"]);
  });
});

describe("on a hand-off button", () => {
  const glyphOf = (name: string) => screen.getByRole("button", { name }).querySelector("svg")!;

  it("shows the chosen app's mark, and the robot for Copy prompt and for an app without one", () => {
    agentChoice.set("vscode");
    const { unmount } = render(
      <ToastProvider>
        <AgentButton handoff={{ text: () => "t" }} />
      </ToastProvider>,
    );
    expect(glyphOf("Send to VS Code").classList.contains("agent-mark")).toBe(true);
    unmount();
    for (const choice of ["copy", "grok-bot"] as const) {
      agentChoice.set(choice);
      const view = render(
        <ToastProvider>
          <AgentButton handoff={{ text: () => "t" }} />
        </ToastProvider>,
      );
      const name = choice === "copy" ? "Send to your agent" : "Send to Grok Bot";
      expect(glyphOf(name).classList.contains("agent-mark"), choice).toBe(false);
      view.unmount();
    }
  });

  it("draws the light variant on a primary button", () => {
    agentChoice.set("copilot-app");
    render(
      <ToastProvider>
        <AgentButton className="btn btn-primary" handoff={{ text: () => "t" }} />
      </ToastProvider>,
    );
    expect(glyphOf("Send to GitHub Copilot").querySelector("path")!.getAttribute("fill")).toBe("white");
  });
});
