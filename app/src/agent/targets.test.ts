// SPDX-License-Identifier: Apache-2.0
// Each agent's link, by hand, as its maker documents it; its limit; the link key kept out of web addresses; the AGENTS.md rule in every link but Grok Bot's; and watching first in every one (SPEC §26, ADR 0050).

import { describe, expect, it } from "vitest";
import { WATCH_EVERY, agentHandoff, connectLines, designAwareHandoff, makeFromTemplateHandoff, templateFromHandoff, watchItem, wearDesignHandoff } from "./handoff";
import { AGENTS_RULE } from "./rule";
import { AGENT_APPS, appOf, isAgentChoice, leanPrompt, linkFor, type AgentApp, type AgentAppId } from "./targets";

const ORIGIN = "https://bikeshed.example.com";
const app = (id: AgentAppId): AgentApp => appOf(id)!;
const link = (id: AgentAppId, text: string, keyed = false) => linkFor(app(id), text, { origin: ORIGIN, keyed });
const url = (id: AgentAppId, text: string) => {
  const made = link(id, text);
  if (!("url" in made)) throw new Error(`${id} refused: ${made.refused}`);
  return made.url;
};

/** The prompt a link carries, read back as its app would read it. */
function promptIn(id: AgentAppId, href: string): string {
  const parsed = new URL(href);
  if (id === "copilot-app") return new URL(parsed.searchParams.get("open")!).searchParams.get("prompt")!;
  const name = { cursor: "text", "grok-bot": "text", "claude-code-vscode": "prompt", "claude-code-web": "prompt", codex: "prompt", vscode: "prompt", "copilot-app": "prompt" }[id as string] ?? "q";
  return parsed.searchParams.get(name)!;
}

describe("the catalogue", () => {
  it("names each app once, and knows exactly those choices and Copy prompt", () => {
    const ids = AGENT_APPS.map((a) => a.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(isAgentChoice(id)).toBe(true);
    expect(isAgentChoice("copy")).toBe(true);
    // One an older or newer version wrote, or nothing at all, reads as Copy prompt.
    for (const other of ["zed", "", null, undefined, 3, {}]) expect(isAgentChoice(other)).toBe(false);
    expect(appOf("copy")).toBeNull();
  });
});

describe("each link, written out by hand from its maker's page", () => {
  // A space, an ampersand that would end the parameter, a plus a form decoder
  // reads as a space, a hash that would end the address, and a line break.
  const text = "a b&c+d#e\nf";
  const enc = "a%20b%26c%2Bd%23e%0Af";

  it.each([
    ["claude", `claude://claude.ai/new?q=${enc}`],
    ["cowork", `claude://cowork/new?q=${enc}`],
    ["claude-code-app", `claude://code/new?q=${enc}`],
    ["claude-code-cli", `claude-cli://open?q=${enc}`],
    ["claude-code-vscode", `vscode://anthropic.claude-code/open?prompt=${enc}`],
    ["claude-code-web", `https://claude.ai/code?prompt=${enc}`],
    ["codex", `codex://new?prompt=${enc}`],
    ["cursor", `cursor://anysphere.cursor-deeplink/prompt?text=${enc}`],
    ["vscode", `vscode://agents/new?prompt=${enc}`],
    // The app link's values encoded, then the whole app link, as GitHub's page says.
    ["copilot-app", "https://github.com/copilot/app/launch?open=ghapp%3A%2F%2Fsession%2Fnew%3Fprompt%3Da%2520b%2526c%252Bd%2523e%250Af"],
    ["grok", `https://grok.com/?q=${enc}`],
    // One line: its app turns line breaks into spaces anyway.
    ["grok-bot", "grokbot://app/v1/prompt?text=a%20b%26c%2Bd%23e%20f"],
  ] as [AgentAppId, string][])("%s", (id, expected) => {
    expect(url(id, text)).toBe(expected);
  });

  it("covers every app in the catalogue", () => {
    // The table above is the list; an app added without a line there fails here.
    expect(AGENT_APPS.length).toBe(12);
  });

  it("carries any prompt whole, read back as its app reads it", () => {
    const hard = 'Line one\nLine two & three + "quotes" #hash 100% Ünïcødé — ‘curly’ 🙂\n\n  indented';
    for (const a of AGENT_APPS) {
      const back = promptIn(a.id, url(a.id, hard));
      expect(back, a.id).toBe(a.lean ? leanPrompt(hard, ORIGIN) : hard);
    }
  });
});

describe("what a link refuses", () => {
  it("refuses a prompt longer than its maker says its link takes, and takes one at the limit", () => {
    expect("url" in link("claude-code-cli", "x".repeat(5_000))).toBe(true);
    expect(link("claude-code-cli", "x".repeat(5_001))).toEqual({ refused: "too-long" });
    expect("url" in link("claude-code-vscode", "x".repeat(5_000))).toBe(true);
    expect(link("claude-code-vscode", "x".repeat(5_001))).toEqual({ refused: "too-long" });
    expect("url" in link("claude", "x".repeat(14_000))).toBe(true);
    expect(link("claude", "x".repeat(14_001))).toEqual({ refused: "too-long" });
    expect("url" in link("grok-bot", "x".repeat(1_000))).toBe(true);
    expect(link("grok-bot", "x".repeat(1_001))).toEqual({ refused: "too-long" });
    // Cursor's limit is the whole link's.
    const room = 8_000 - "cursor://anysphere.cursor-deeplink/prompt?text=".length;
    expect("url" in link("cursor", "x".repeat(room))).toBe(true);
    expect(link("cursor", "x".repeat(room + 1))).toEqual({ refused: "too-long" });
  });

  it("never puts a link key in a web address, which a server and the browser's history keep; an app's own link may carry it", () => {
    for (const a of AGENT_APPS) {
      expect(linkFor(a, "keyed", { origin: ORIGIN, keyed: true }), a.id).toEqual(a.opens === "tab" ? { refused: "keyed" } : { url: expect.any(String) });
    }
    expect(AGENT_APPS.filter((a) => a.opens === "tab").map((a) => a.id)).toEqual(["claude-code-web", "copilot-app", "grok"]);
  });
});

describe("the AGENTS.md rule (SPEC §26 \"The rule\") and watching first (\"What it says\")", () => {
  const worst = { id: "AbCdEfGhIjKlMnOpQrSt", address: "a".repeat(40), title: "T".repeat(200), version: "12", linkKey: "k".repeat(32) };
  const typical = { id: "AbCdEfGhIjKlMnOpQrSt", address: "a".repeat(20), title: "T".repeat(60), version: "12" };
  type Item = typeof worst | typeof typical;
  /** Every hand-off Grok Bot's link holds even at the longest title, address and link key. */
  const fitting = (item: Item): [string, string][] => [
    ["an owner's document", agentHandoff({ origin: ORIGIN, item: { ...item, kind: "document" }, role: "owner" })],
    ["a suggester's document", agentHandoff({ origin: ORIGIN, item: { ...item, kind: "document" }, role: "suggester" })],
    ["a reader's document", agentHandoff({ origin: ORIGIN, item: { ...item, kind: "document" }, role: "reader" })],
    ["an owner's template, to use", agentHandoff({ origin: ORIGIN, item: { ...item, kind: "template" }, role: "owner", use: true })],
    ["a design, to use", agentHandoff({ origin: ORIGIN, item: { ...item, kind: "design" }, role: "reader", use: true })],
    ["make it design-aware", designAwareHandoff({ origin: ORIGIN, item: { ...item, kind: "document" } })],
    ["a template from it", templateFromHandoff({ origin: ORIGIN, item: { ...item, kind: "document" } })],
    ["a document from a template", makeFromTemplateHandoff({ origin: ORIGIN, item })],
    ["dressed in a design", wearDesignHandoff({ origin: ORIGIN, item })],
  ];
  /** The open template's or design system's, with two tasks: it passes 1,000 characters at the longest, by decision (ADR 0050). */
  const twoTasks = (item: Item): [string, string][] => [
    ["an owner's open template", agentHandoff({ origin: ORIGIN, item: { ...item, kind: "template" }, role: "owner" })],
    ["a reader's open template", agentHandoff({ origin: ORIGIN, item: { ...item, kind: "template" }, role: "reader" })],
    ["an owner's open design", agentHandoff({ origin: ORIGIN, item: { ...item, kind: "design" }, role: "owner" })],
    ["a suggester's open design", agentHandoff({ origin: ORIGIN, item: { ...item, kind: "design" }, role: "suggester" })],
  ];
  const handoffs = [...fitting(worst), ...twoTasks(worst)];
  const [guide, connector, shell] = connectLines(ORIGIN);

  it.each(handoffs)("goes word for word into every link but Grok Bot's: %s", (_, text) => {
    for (const a of AGENT_APPS) {
      if (a.id === "grok-bot") continue;
      // Keyed or not, a web address refuses a keyed prompt; this is about the words.
      const made = linkFor(a, text, { origin: ORIGIN, keyed: false });
      if (!("url" in made)) throw new Error(`${a.id} refused: ${made.refused}`);
      const carried = promptIn(a.id, made.url);
      expect(carried, a.id).toContain(AGENTS_RULE);
      expect(carried, a.id).toBe(text);
    }
  });

  /** What Grok Bot's link carries: the watching first, the item, what to do and the guide, on one line, and never the rule or the rest of connecting. */
  const leanOf = (text: string): string => {
    const made = link("grok-bot", text);
    if (!("url" in made)) throw new Error(`grok-bot refused: ${made.refused}`);
    const carried = promptIn("grok-bot", made.url);
    expect(carried).not.toContain(AGENTS_RULE);
    expect(carried).not.toContain(connector);
    expect(carried).not.toContain(shell);
    expect(carried).not.toContain("To connect to Bikeshed:");
    expect(carried).toContain(guide);
    expect(carried).not.toMatch(/\n/);
    expect(carried.length).toBeLessThanOrEqual(1_000);
    return carried;
  };

  it.each(fitting(worst))("leaves Grok Bot's link the watching, the item, what to do and the guide, within its 1,000 characters at the longest: %s", (_, text) => {
    const carried = leanOf(text);
    expect(carried.startsWith(text.split("\n")[0])).toBe(true);
    expect(carried).toContain(`${ORIGIN}/d/${worst.address}`);
  });

  it.each(twoTasks(typical))("leaves Grok Bot's link an open template's or design's two tasks at a usual length: %s", (_, text) => {
    const carried = leanOf(text);
    expect(carried.startsWith(watchItem(text.includes("Bikeshed template") ? "template" : "design", typical.title, `${ORIGIN}/d/${typical.address}`))).toBe(true);
  });

  it.each(twoTasks(worst))("copies an open template's or design's two tasks, and opens nothing, where they pass Grok Bot's 1,000 characters: %s", (_, text) => {
    expect(link("grok-bot", text)).toEqual({ refused: "too-long" });
  });

  it("opens every lean prompt with watching, which is never cut", () => {
    for (const [, text] of fitting(worst)) {
      const first = text.split("\n")[0];
      expect(first === WATCH_EVERY || first.startsWith("Watch the Bikeshed ")).toBe(true);
      expect(leanPrompt(text, ORIGIN)).toContain(first);
    }
  });

  it("is left out for Grok Bot alone, the one app whose link holds too little for it", () => {
    expect(AGENT_APPS.filter((a) => a.lean).map((a) => a.id)).toEqual(["grok-bot"]);
  });
});
