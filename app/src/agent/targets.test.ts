// SPDX-License-Identifier: Apache-2.0
// Each agent's link, by hand, as its maker documents it; its limit; the link key kept out of web addresses; and every hand-off whole in every link (SPEC §26, ADR 0050, ADR 0065).

import { readFileSync } from "node:fs";
import { join } from "node:path";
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
  const name = { cursor: "text", "grok-bot": "text", "claude-code-vscode": "prompt", "claude-code-web": "prompt", codex: "prompt", antigravity: "prompt", vscode: "prompt", "copilot-app": "prompt" }[id as string] ?? "q";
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
    ["antigravity", `antigravity://open?prompt=${enc}`],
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
    expect(AGENT_APPS.length).toBe(13);
  });

  it("leaves no app without a way to connect: the guide a hand-off names has Antigravity's steps and a line for any app it doesn't name (ADR 0065)", () => {
    const guide = readFileSync(join(__dirname, "..", "..", "public", "llms.txt"), "utf8");
    const connecting = guide.slice(guide.indexOf("\n## Getting connected"), guide.indexOf("\n## ", guide.indexOf("\n## Getting connected") + 4));
    expect(connecting).toMatch(/^\| Antigravity \| .*Add MCP Server/m);
    expect(connecting).toMatch(/^\| Any other app that takes a remote MCP server \|/m);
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

describe("every hand-off, whole, in every link (SPEC §26, ADR 0065)", () => {
  // The longest title, address and link key an item has, in every place a hand-off names one.
  const item = { id: "AbCdEfGhIjKlMnOpQrSt", address: "a".repeat(40), title: "T".repeat(200), linkKey: "k".repeat(32) };
  const place = { id: "FfFfFfFfFfFfFfFfFfFf", path: "Documents ▸ Clients ▸ Acme" };
  const texts: [string, string][] = [
    ["an open document", agentHandoff({ origin: ORIGIN, item: { ...item, kind: "document" } })],
    ["an open template", agentHandoff({ origin: ORIGIN, item: { ...item, kind: "template" } })],
    ["an open design", agentHandoff({ origin: ORIGIN, item: { ...item, kind: "design" } })],
    ["a document from a template", makeDocumentHandoff({ origin: ORIGIN, template: item })],
    ["a document in a design", makeDocumentHandoff({ origin: ORIGIN, design: item })],
    ["the Use panel, every choice made", makeDocumentHandoff({ origin: ORIGIN, template: item, design: { ...item, title: "D".repeat(60) }, title: item.title, place })],
    ["make a template design-aware", designAwareHandoff({ origin: ORIGIN, item: { ...item, kind: "template" } })],
    ["make it design-aware, then dress it", designAwareHandoff({ origin: ORIGIN, item: { ...item, kind: "document" }, design: { ...item, title: "D".repeat(60) } })],
    ["a template from it", templateFromHandoff({ origin: ORIGIN, item })],
  ];

  it.each(texts)("goes word for word into every link at the longest, Grok Bot's 1,000 characters included: %s", (_, text) => {
    for (const a of AGENT_APPS) {
      // Keyed or not, a web address refuses a keyed prompt; this is about the words.
      const made = linkFor(a, text, { keyed: false });
      expect("url" in made ? promptIn(a.id, made.url) : made.refused, a.id).toBe(text);
    }
  });
});
