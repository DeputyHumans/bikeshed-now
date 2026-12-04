// SPDX-License-Identifier: Apache-2.0
// Each agent's link, by hand, as its maker documents it; its limit; the link key kept out of web addresses; and every hand-off whole in every link (SPEC §26, ADR 0050, ADR 0056).

import { describe, expect, it } from "vitest";
import { agentHandoff, designAwareHandoff, makeDocumentHandoff, templateFromHandoff } from "./handoff";
import { AGENT_APPS, appOf, isAgentChoice, linkFor, type AgentApp, type AgentAppId } from "./targets";

const ORIGIN = "https://bikeshed.example.com";
const app = (id: AgentAppId): AgentApp => appOf(id)!;
const link = (id: AgentAppId, text: string, keyed = false) => linkFor(app(id), text, { keyed });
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
    // Its app turns the line break into a space itself, as its maker says.
    ["grok-bot", `grokbot://app/v1/prompt?text=${enc}`],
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
      expect(back, a.id).toBe(hard);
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
      expect(linkFor(a, "keyed", { keyed: true }), a.id).toEqual(a.opens === "tab" ? { refused: "keyed" } : { url: expect.any(String) });
    }
    expect(AGENT_APPS.filter((a) => a.opens === "tab").map((a) => a.id)).toEqual(["claude-code-web", "copilot-app", "grok"]);
  });
});

describe("every hand-off, whole, in every link (SPEC §26, ADR 0056)", () => {
  // The longest address and link key a hand-off names, with a long title, and with the longest title there is.
  const long = { id: "AbCdEfGhIjKlMnOpQrSt", address: "a".repeat(40), title: "T".repeat(100), version: "12", linkKey: "k".repeat(32) };
  const longest = { ...long, title: "T".repeat(200) };
  const typical = { id: "AbCdEfGhIjKlMnOpQrSt", address: "a".repeat(20), title: "T".repeat(60), version: "12" };
  type Item = typeof long | typeof typical;
  /** Every hand-off with one task. */
  const oneTask = (item: Item): [string, string][] => [
    ["an owner's document", agentHandoff({ origin: ORIGIN, item: { ...item, kind: "document" }, role: "owner" })],
    ["a suggester's document", agentHandoff({ origin: ORIGIN, item: { ...item, kind: "document" }, role: "suggester" })],
    ["a reader's document", agentHandoff({ origin: ORIGIN, item: { ...item, kind: "document" }, role: "reader" })],
    ["a document from a template", makeDocumentHandoff({ origin: ORIGIN, template: item })],
    ["documents in a design", makeDocumentHandoff({ origin: ORIGIN, design: item })],
    // One of the two is keyed at most: the Use panel keys its template, and Use this design system its design.
    ["a template in a design", makeDocumentHandoff({ origin: ORIGIN, template: item, design: { ...item, title: "D".repeat(60), linkKey: undefined } })],
    ["make it design-aware", designAwareHandoff({ origin: ORIGIN, item: { ...item, kind: "document" } })],
    ["make a template design-aware", designAwareHandoff({ origin: ORIGIN, item: { ...item, kind: "template" } })],
    ["make it design-aware, then dress it", designAwareHandoff({ origin: ORIGIN, item: { ...item, kind: "document" }, design: { id: item.id, title: "D".repeat(60) } })],
    ["a template from it", templateFromHandoff({ origin: ORIGIN, item: { ...item, kind: "document" } })],
  ];
  /** The open template's or design system's, with two tasks, and the Use panel's with every choice made: longer, by decision (ADR 0050). */
  const longer = (item: Item): [string, string][] => [
    ["an owner's open template", agentHandoff({ origin: ORIGIN, item: { ...item, kind: "template" }, role: "owner" })],
    ["a reader's open template", agentHandoff({ origin: ORIGIN, item: { ...item, kind: "template" }, role: "reader" })],
    ["an owner's open design", agentHandoff({ origin: ORIGIN, item: { ...item, kind: "design" }, role: "owner" })],
    ["a suggester's open design", agentHandoff({ origin: ORIGIN, item: { ...item, kind: "design" }, role: "suggester" })],
    ["the Use panel, every choice made", makeDocumentHandoff({ origin: ORIGIN, template: item, design: { ...item, title: "D".repeat(60) }, title: item.title, place: { id: "FfFfFfFfFfFfFfFfFfFf", path: "Documents ▸ Clients ▸ Acme" } })],
  ];

  it.each([...oneTask(longest), ...longer(longest)])("goes word for word into every link that holds it, and Grok Bot's copies it whole where it is too long: %s", (_, text) => {
    for (const a of AGENT_APPS) {
      // Keyed or not, a web address refuses a keyed prompt; this is about the words.
      const made = linkFor(a, text, { keyed: false });
      if ("url" in made) expect(promptIn(a.id, made.url), a.id).toBe(text);
      else expect([a.id, made.refused, text.length > 1_000]).toEqual(["grok-bot", "too-long", true]);
    }
  });

  it.each(oneTask(long))("fits Grok Bot's 1,000 characters with one task, at the longest address and link key and a 100-character title: %s", (_, text) => {
    expect(text.length).toBeLessThanOrEqual(1_000);
    expect("url" in link("grok-bot", text)).toBe(true);
  });

  it.each(longer(typical))("fits Grok Bot's link at a usual length: %s", (_, text) => {
    expect("url" in link("grok-bot", text)).toBe(true);
  });
});
