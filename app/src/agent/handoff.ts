// SPDX-License-Identifier: Apache-2.0
// What "Send to your agent" hands an agent: watch for comments first, then the item, what this person may do with it, how to connect, and the rule (SPEC §19, §26).

import { AGENTS_RULE } from "./rule";
import { canSuggestDoc, isDocEditor } from "../roles";
import type { Kind } from "../workspace/spaces";

/**
 * One module writes every hand-off, so the wording cannot drift between the
 * toolbar, the cards, the Use panel and the landing.
 *
 * Every hand-off opens with watching for comments (SPEC §26 "What it says"):
 * the open item's, on the toolbar and a card's menu, with that item; every
 * other one with what the agent publishes or updates. Its agent answers the
 * threads already waiting first, then each new comment, in the way its person
 * may: an owner's or editor's agent replies, revises and resolves, a
 * suggester's replies and proposes, a reader's replies and raises its own
 * points. On a template or a design system, making something from it is the
 * open item's second task, and the Use panel's and a template card's only one.
 *
 * Built from the live origin, never a literal host, for the reason
 * `agentInstructions` on the landing is.
 *
 * A link names the item's address now, which its owner may have changed; the
 * id it is given to use in calls is its id, which never changes (ADR 0048).
 */

export type HandoffRole = "owner" | "editor" | "suggester" | "reader";

/** What this person may do with a record they can read, as the hand-off says it. */
export function handoffRole(record: Parameters<typeof isDocEditor>[0], emailLower: string): HandoffRole {
  if (record && emailLower && record.ownerEmail === emailLower) return "owner";
  if (isDocEditor(record, emailLower)) return "editor";
  return canSuggestDoc(record, emailLower, false) ? "suggester" : "reader";
}

export interface HandoffItem {
  /** Its id, for the calls an agent makes. */
  id: string;
  /** Its address now, for links; absent means its id. */
  address?: string;
  title: string;
  kind: Kind;
  /** The version on screen; absent where none is known, as on a catalogue card. */
  version?: string | null;
  /** The link key that opened it, when one did: the agent needs it too. */
  linkKey?: string | null;
}

const NOUN: Record<Kind, string> = { document: "document", template: "template", design: "design system" };

/** How every hand-off but the open item's begins: the standing order to watch what the agent publishes or updates. */
export const WATCH_EVERY =
  "Watch every Bikeshed document you publish or update, and answer each comment a person leaves as it arrives, until I tell you to stop.";

/** How the open item's hand-off begins: watch this one, named and linked. */
export function watchItem(kind: Kind, title: string, link: string): string {
  return `Watch the Bikeshed ${NOUN[kind]} "${title}", at ${link}, and answer each comment a person leaves as it arrives, until I tell you to stop.`;
}

/** How an agent reads the open item: its AGENTS.md first, and the cursor it watches from. */
const READ = "Read it with get_document, which gives you a cursor, and follow its AGENTS.md.";

/** What it answers first, and then. */
const WAITING = "First answer the threads awaiting a reply, then what get_changes brings from that cursor";

/** What the lines below follow, in every hand-off. */
export const CONNECT_HEADING = "To connect to Bikeshed:";

/** How an agent gets connected, in the words the landing's instructions use. */
export function connectLines(origin: string): string[] {
  return [
    `Read ${origin}/llms.txt first: it is the complete guide, and its Start here installs the skills.`,
    `If you can't see Bikeshed's tools, ask me to add ${origin}/mcp as a connector.`,
    `If you have a shell, run \`npx -y bikeshed-now login --origin ${origin}\` and I'll approve it in the browser.`,
  ];
}

function keyed(item: Pick<HandoffItem, "linkKey">): string {
  return item.linkKey ? `?k=${encodeURIComponent(item.linkKey)}` : "";
}

/** The link to the item, on its address now, keyed when a key opened it. */
function linkTo(origin: string, item: Pick<HandoffItem, "id" | "address" | "linkKey">, suffix = ""): string {
  return `${origin}/d/${item.address || item.id}${suffix}${keyed(item)}`;
}

/** How this person's agent answers what it watches on the open item. */
function answering(item: HandoffItem, role: HandoffRole): string[] {
  const against = item.version ? ` against version ${item.version}` : "";
  if (role === "owner" || role === "editor") {
    const leftAlone =
      item.kind === "template"
        ? " Documents already made from it don't change."
        : item.kind === "design"
          ? " Documents already wearing it change only when someone restyles them."
          : "";
    return [
      `You can edit it. ${READ}`,
      `${WAITING}: reply_to_comment, revise with update_document${against} or say why not, and resolve_thread what you dealt with.${leftAlone}`,
    ];
  }
  if (role === "suggester") {
    return [
      `You can suggest changes to it, not make them. ${READ}`,
      `${WAITING}: reply_to_comment, and propose each change with suggest_edit, for a person to accept or reject.`,
    ];
  }
  return [`You can read it and comment on it. ${READ}`, `${WAITING}, with reply_to_comment, and raise your own points with add_comment, on the passage each is about.`];
}

/** Making something from a template or a design system, as a use of it or as the open item's second task. */
function useLine(origin: string, item: HandoffItem, alsoWatch: boolean): string {
  const brief = linkTo(origin, item, ".md");
  if (item.kind === "template") {
    return alsoWatch
      ? `To make a document from it, read its brief at ${brief}, ask me what it needs, then publish with its template (template: "${item.id}"), and watch that document too.`
      : `Read its brief at ${brief}, ask me what it needs, then publish with its template (template: "${item.id}").`;
  }
  return alsoWatch
    ? `To dress documents in it, read it at ${brief} and use design: ${item.id}, and watch each one you publish or restyle too.`
    : `Read it at ${brief}; dress documents in it with design: ${item.id}.`;
}

/**
 * The text "Send to your agent" copies or shares. `use` is the Use panel's and
 * a template card's: making something from a template or a design system is
 * the task, and watching what it publishes leads. Otherwise the item is the
 * open one, on the toolbar or a card's menu, and watching it leads.
 */
export function agentHandoff({
  origin,
  item,
  role,
  use = false,
}: {
  origin: string;
  item: HandoffItem;
  role: HandoffRole;
  use?: boolean;
}): string {
  const version = item.version ? `, version ${item.version}` : "";
  const idLine = `Its id is ${item.id}${version}.${item.linkKey ? ` A link key opened it: pass k: "${item.linkKey}" on every call.` : ""}`;
  const making = item.kind !== "document";
  const lines =
    use && making
      ? [WATCH_EVERY, `This is a Bikeshed ${NOUN[item.kind]}, "${item.title}", at ${linkTo(origin, item)}`, idLine, "", useLine(origin, item, false)]
      : [
          watchItem(item.kind, item.title, linkTo(origin, item)),
          idLine,
          "",
          ...answering(item, role),
          ...(making ? [useLine(origin, item, true)] : []),
        ];
  return [...lines, "", CONNECT_HEADING, ...connectLines(origin), "", AGENTS_RULE].join("\n");
}

/**
 * "Have your agent make it design-aware": a page that sets its own styles,
 * restyled by its agent to style itself through a design's custom
 * properties, so that a design can dress it (SPEC §25, the bs-design skill).
 */
export function designAwareHandoff({ origin, item }: { origin: string; item: HandoffItem }): string {
  const against = item.version ? ` against version ${item.version}` : "";
  return [
    WATCH_EVERY,
    `Make the Bikeshed ${NOUN[item.kind]} "${item.title}", at ${linkTo(origin, item)} (id ${item.id}${item.version ? `, version ${item.version}` : ""}), design-aware.`,
    `${item.linkKey ? `A link key opened it: pass k: "${item.linkKey}" on every call. ` : ""}Follow the bs-design skill's "Make the page design-aware": link _design/design.css, style the page only through the design's custom properties, and keep every word, section and id.`,
    `Publish it with update_document${against}, then ask me which design it should wear.`,
    "",
    CONNECT_HEADING,
    ...connectLines(origin),
    "",
    AGENTS_RULE,
  ].join("\n");
}

/** "Have your agent make a general template from it": the bs-design skill's customised template, from this document. */
export function templateFromHandoff({ origin, item }: { origin: string; item: HandoffItem }): string {
  return [
    WATCH_EVERY,
    `Make a general template from the Bikeshed document "${item.title}", at ${linkTo(origin, item)} (id ${item.id}${item.version ? `, version ${item.version}` : ""}).`,
    "Use the bs-design skill's template-from-a-document workflow, customised: replace every real person, figure, address and quote with realistic made-up content, make the page design-aware, write its AGENTS.md and description, then publish it as a template and ask me who should see it.",
    "",
    CONNECT_HEADING,
    ...connectLines(origin),
    "",
    AGENTS_RULE,
  ].join("\n");
}

/**
 * "Use with your agent" on a public gallery's template: make a document from
 * it, asking first and inventing nothing, as its instructions say (SPEC §26).
 */
export function makeFromTemplateHandoff({ origin, item }: { origin: string; item: Pick<HandoffItem, "id" | "address" | "title"> }): string {
  return [
    WATCH_EVERY,
    `Make me a document from the Bikeshed template "${item.title}", at ${linkTo(origin, item)} (id ${item.id}).`,
    `Read it with get_document and follow its instructions for agents: ask me what they say to ask first, never invent a figure, name or quote, then publish it with publish_document and template: "${item.id}", and give me the link.`,
    "",
    CONNECT_HEADING,
    ...connectLines(origin),
    "",
    AGENTS_RULE,
  ].join("\n");
}

/** "Use with your agent" on a public gallery's design system: dress what it makes for me in it (SPEC §25). */
export function wearDesignHandoff({ origin, item }: { origin: string; item: Pick<HandoffItem, "id" | "address" | "title"> }): string {
  return [
    WATCH_EVERY,
    `Dress my Bikeshed documents in the design system "${item.title}", at ${linkTo(origin, item)} (id ${item.id}).`,
    `For a new document, publish it with publish_document and design: "${item.id}"; for one I already have, restyle it with update_document and design: "${item.id}". Tell me which documents you changed, with their links.`,
    "",
    CONNECT_HEADING,
    ...connectLines(origin),
    "",
    AGENTS_RULE,
  ].join("\n");
}
