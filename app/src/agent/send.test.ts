// SPDX-License-Identifier: Apache-2.0
// Handing a prompt to an app: the clipboard first, inside the press, then its link unless the link refuses it, and a toast that says which (SPEC §26, ADR 0050).

import { beforeEach, describe, expect, it, vi } from "vitest";
import { agentHandoff } from "./handoff";
import { AGENTS_RULE } from "./rule";
import { handOver, opener, openedWords } from "./send";
import { appOf, type AgentAppId } from "./targets";

const ORIGIN = "https://bikeshed.example.com";
const app = (id: AgentAppId) => appOf(id)!;
let order: string[];
let writeText: ReturnType<typeof vi.fn>;

beforeEach(() => {
  order = [];
  writeText = vi.fn(async (text: string) => {
    order.push(`copy ${text}`);
  });
  Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
  vi.spyOn(opener, "open").mockImplementation((url) => {
    order.push(`open ${url}`);
  });
});

describe("handing a prompt to an app", () => {
  it("copies the whole prompt before it opens the link, so a missing app still leaves it to paste", async () => {
    const outcome = await handOver(app("claude-code-cli"), "do it", { origin: ORIGIN, keyed: false });
    expect(order).toEqual(["copy do it", "open claude-cli://open?q=do%20it"]);
    expect(outcome).toEqual({ kind: "opened", app: app("claude-code-cli"), copied: true });
  });

  it("copies Grok Bot the whole prompt, and opens it with the lean one", async () => {
    const text = agentHandoff({ origin: ORIGIN, item: { id: "d1", title: "Plan", kind: "document" }, role: "reader" });
    await handOver(app("grok-bot"), text, { origin: ORIGIN, keyed: false });
    expect(writeText).toHaveBeenCalledWith(text);
    expect(text).toContain(AGENTS_RULE);
    const opened = vi.mocked(opener.open).mock.calls[0][0];
    expect(decodeURIComponent(opened)).not.toContain(AGENTS_RULE);
  });

  it("copies, and opens nothing, when the prompt is too long for the link", async () => {
    const outcome = await handOver(app("claude-code-cli"), "x".repeat(5_001), { origin: ORIGIN, keyed: false });
    expect(opener.open).not.toHaveBeenCalled();
    expect(outcome).toEqual({ kind: "refused", app: app("claude-code-cli"), why: "too-long", copied: true });
  });

  it("copies, and opens no web address, when a link key is in the prompt; an app on this computer still opens", async () => {
    expect(await handOver(app("grok"), "keyed", { origin: ORIGIN, keyed: true })).toMatchObject({ kind: "refused", why: "keyed", copied: true });
    expect(opener.open).not.toHaveBeenCalled();
    expect(await handOver(app("claude"), "keyed", { origin: ORIGIN, keyed: true })).toMatchObject({ kind: "opened" });
    expect(opener.open).toHaveBeenCalledWith("claude://claude.ai/new?q=keyed", "app");
  });

  it("still opens the app where the clipboard refuses, and says only that it is opening", async () => {
    writeText.mockRejectedValue(new Error("not focused"));
    const outcome = await handOver(app("codex"), "go", { origin: ORIGIN, keyed: false });
    expect(outcome).toEqual({ kind: "opened", app: app("codex"), copied: false });
    expect(opener.open).toHaveBeenCalledWith("codex://new?prompt=go", "app");
  });
});

describe("how a link is opened", () => {
  it("clicks a link to an app, and takes it out again, leaving the page where it is", () => {
    vi.mocked(opener.open).mockRestore();
    const clicked: string[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
      clicked.push(this.href);
    });
    opener.open("claude://claude.ai/new?q=hi", "app");
    expect(clicked).toEqual(["claude://claude.ai/new?q=hi"]);
    expect(document.querySelector("a[href^='claude:']")).toBeNull();
  });

  it("opens a web address in a tab of its own, with no way back to this page", () => {
    vi.mocked(opener.open).mockRestore();
    const open = vi.spyOn(window, "open").mockImplementation(() => null);
    opener.open("https://grok.com/?q=hi", "tab");
    expect(open).toHaveBeenCalledWith("https://grok.com/?q=hi", "_blank", "noopener");
  });
});

describe("what the toast says", () => {
  it.each([
    [{ kind: "opened", app: app("codex"), copied: true }, "Opening Codex. The prompt is on your clipboard too, if it doesn't open.", false],
    [{ kind: "opened", app: app("codex"), copied: false }, "Opening Codex.", false],
    [
      { kind: "opened", app: app("claude-code-cli"), copied: true },
      "Opening Claude Code. The prompt is on your clipboard too, if it doesn't open. If nothing opens, run claude in a terminal once: that lets links open it.",
      false,
    ],
    [{ kind: "refused", app: app("cursor"), why: "too-long", copied: true }, "It's too long for Cursor's link, so it was copied: paste it into Cursor.", false],
    [{ kind: "refused", app: app("grok"), why: "keyed", copied: true }, "It carries this item's link key, which a web address mustn't hold, so it was copied: paste it into Grok.", false],
    [{ kind: "refused", app: app("grok"), why: "keyed", copied: false }, "This browser wouldn't copy it. Try again, or select and copy it yourself.", true],
  ] as const)("%j", (outcome, message, error) => {
    expect(openedWords(outcome)).toEqual({ message, error });
  });
});
