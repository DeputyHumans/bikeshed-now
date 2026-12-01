// SPDX-License-Identifier: Apache-2.0
// The agents a hand-off can open with its prompt filled in, each by the link its maker documents, defined once (SPEC §26, ADR 0050).

import { AGENTS_RULE } from "./rule";
import { CONNECT_HEADING, connectLines } from "./handoff";

/**
 * Only a link whose maker documents that it FILLS IN a prompt and never sends
 * it is here: a hand-off tells an agent what it may do with somebody's
 * document, and the person reads it before it goes. Each entry names the page
 * that says so; ADR 0050 quotes it, and lists what was left out and why.
 *
 * A link handed to the operating system (`claude://`, `cursor://`) reaches an
 * app on this computer. A web address (`opens: "tab"`) reaches a server, and a
 * browser's history, so a prompt that carries a document's link key is never
 * put in one: the key is a credential for the document.
 */

export type AgentAppId =
  | "claude"
  | "cowork"
  | "claude-code-app"
  | "claude-code-cli"
  | "claude-code-vscode"
  | "claude-code-web"
  | "codex"
  | "cursor"
  | "vscode"
  | "copilot-app"
  | "grok"
  | "grok-bot";

/** What a hand-off button does: copy the prompt, or open one of the apps. */
export type AgentChoice = "copy" | AgentAppId;

export interface AgentApp {
  id: AgentAppId;
  /** In the list, where several of one maker's apps sit side by side. */
  label: string;
  /** On a button: "Send to Claude Code". */
  name: string;
  /** Handed to the operating system, or opened in a new tab. */
  opens: "app" | "tab";
  /** The link, from the prompt already encoded. */
  build: (encoded: string) => string;
  /** The most characters of prompt its link takes, as its maker states it. */
  maxPrompt?: number;
  /** The longest link we send it: its maker's limit, or a conservative one where none is stated. */
  maxLink?: number;
  /** Its link holds too little for the AGENTS.md rule: it gets the lean prompt. */
  lean?: true;
  /** Said once it is opened, when opening it can quietly fail for a reason the person can fix. */
  hint?: string;
}

/** Where no limit is stated, the shortest any of these makers states for a whole link. */
const LINK_LIMIT = 8_000;

const enc = encodeURIComponent;

export const AGENT_APPS: readonly AgentApp[] = [
  // support.claude.com/en/articles/14729294-open-claude-desktop-with-a-link:
  // "the prompt field is prefilled with that text so you can review and send it";
  // "Prompt text passed in q is truncated to roughly 14,000 characters."
  { id: "claude", label: "Claude", name: "Claude", opens: "app", build: (p) => `claude://claude.ai/new?q=${p}`, maxPrompt: 14_000 },
  { id: "cowork", label: "Claude Cowork", name: "Cowork", opens: "app", build: (p) => `claude://cowork/new?q=${p}`, maxPrompt: 14_000 },
  { id: "claude-code-app", label: "Claude Code, in the Claude app", name: "Claude Code", opens: "app", build: (p) => `claude://code/new?q=${p}`, maxPrompt: 14_000 },
  // code.claude.com/docs/en/deep-links: "The prompt is populated but not sent
  // until you press Enter." "Maximum 5,000 characters." Its handler is
  // registered by the first interactive session.
  {
    id: "claude-code-cli",
    label: "Claude Code, in a terminal",
    name: "Claude Code",
    opens: "app",
    build: (p) => `claude-cli://open?q=${p}`,
    maxPrompt: 5_000,
    hint: "If nothing opens, run claude in a terminal once: that lets links open it.",
  },
  // code.claude.com/docs/en/vs-code: "The prompt is pre-filled but not submitted automatically."
  { id: "claude-code-vscode", label: "Claude Code, in VS Code", name: "Claude Code", opens: "app", build: (p) => `vscode://anthropic.claude-code/open?prompt=${p}`, maxPrompt: 5_000 },
  // code.claude.com/docs/en/web-quickstart, "Pre-fill sessions".
  { id: "claude-code-web", label: "Claude Code on the web", name: "Claude Code", opens: "tab", build: (p) => `https://claude.ai/code?prompt=${p}`, maxLink: LINK_LIMIT },
  // learn.chatgpt.com/docs/reference/commands: "It doesn't send the prompt automatically."
  { id: "codex", label: "Codex", name: "Codex", opens: "app", build: (p) => `codex://new?prompt=${p}`, maxLink: LINK_LIMIT },
  // docs.grok.com/build/agents-window/reference/deeplinks (was cursor.com/docs):
  // "Deeplinks never trigger automatic execution." The limit is the whole link;
  // it was 8,000 until 2026, and the lower one serves both.
  { id: "cursor", label: "Cursor (Grok Build)", name: "Cursor", opens: "app", build: (p) => `cursor://anysphere.cursor-deeplink/prompt?text=${p}`, maxLink: 8_000 },
  // code.visualstudio.com/docs/configure/command-line, VS Code 1.140:
  // "Opening the URL doesn't submit the prompt."
  { id: "vscode", label: "VS Code Agents", name: "VS Code", opens: "app", build: (p) => `vscode://agents/new?prompt=${p}`, maxLink: LINK_LIMIT },
  // docs.github.com/en/copilot/how-tos/github-copilot-app/open-with-deep-links:
  // "To prepare a prompt without selecting a repository, omit repo and supply
  // prompt"; "Nothing is sent until you review and submit the prompt." The app
  // link's values are encoded, then the whole app link is, as it says.
  {
    id: "copilot-app",
    label: "GitHub Copilot app",
    name: "GitHub Copilot",
    opens: "tab",
    build: (p) => `https://github.com/copilot/app/launch?open=${enc(`ghapp://session/new?prompt=${p}`)}`,
    maxLink: LINK_LIMIT,
  },
  // grok.com/release-notes, 2026-09-05: "Links that prefill a question now ask
  // you to confirm before it's sent." Its parameter's name is not documented:
  // ADR 0050 records how `q` was checked.
  { id: "grok", label: "Grok", name: "Grok", opens: "tab", build: (p) => `https://grok.com/?q=${p}`, maxLink: LINK_LIMIT },
  // docs.x.ai/grok-bot/deep-links: "up to 1,000 characters … it isn't sent until
  // you send it … Line breaks become spaces." Without an id it opens the
  // person's primary Bot.
  { id: "grok-bot", label: "Grok Bot", name: "Grok Bot", opens: "app", build: (p) => `grokbot://app/v1/prompt?text=${p}`, maxPrompt: 1_000, lean: true },
];

const BY_ID = new Map(AGENT_APPS.map((app) => [app.id, app]));

export function appOf(choice: AgentChoice): AgentApp | null {
  return choice === "copy" ? null : (BY_ID.get(choice) ?? null);
}

/** A choice this version knows. One an older or newer version wrote reads as Copy prompt. */
export function isAgentChoice(value: unknown): value is AgentChoice {
  return value === "copy" || (typeof value === "string" && BY_ID.has(value as AgentAppId));
}

const fold = (text: string) => text.replace(/\s*\n\s*/g, " ").replace(/ {2,}/g, " ").trim();

/**
 * The prompt for a link that holds too little for the whole of it: no AGENTS.md
 * rule, and of how to connect only the guide, which says the rest. A document's
 * hand-off still says to read it with get_document and follow its AGENTS.md,
 * and get_document hands the agent the rule with it. On one line, as its app
 * would make it anyway (SPEC §26 "The rule", ADR 0050).
 */
export function leanPrompt(text: string, origin: string): string {
  const [, connector, shell] = connectLines(origin);
  let lean = fold(text.replace(AGENTS_RULE, ""));
  for (const sentence of [CONNECT_HEADING, connector, shell]) lean = lean.replace(sentence, "");
  return fold(lean);
}

export type Refusal = "too-long" | "keyed";

/**
 * The link that opens `app` with `text`, or why there is none: longer than its
 * link holds, or carrying a link key that a web address must not.
 */
export function linkFor(app: AgentApp, text: string, { origin, keyed }: { origin: string; keyed: boolean }): { url: string } | { refused: Refusal } {
  if (keyed && app.opens === "tab") return { refused: "keyed" };
  const prompt = app.lean ? leanPrompt(text, origin) : text;
  if (app.maxPrompt !== undefined && prompt.length > app.maxPrompt) return { refused: "too-long" };
  const url = app.build(enc(prompt));
  if (app.maxLink !== undefined && url.length > app.maxLink) return { refused: "too-long" };
  return { url };
}
