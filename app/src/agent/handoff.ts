// SPDX-License-Identifier: Apache-2.0
// What "Send to your agent" hands an agent: the item, what this person may do with it, how to connect, and the rule (SPEC §19, §26).

import { AGENTS_RULE } from "./rule";
import { canSuggestDoc, isDocEditor } from "../roles";
import type { Kind } from "../workspace/spaces";

/**
 * One module writes every hand-off, so the wording cannot drift between the
 * toolbar, the cards, the Use panel and the landing. What an agent is told to
 * do follows from what its person may do: an owner's or editor's agent
 * revises and answers threads, a suggester's proposes, a reader's reads and
 * comments. A template or a design points at its brief instead, because what
 * an agent does with one is make something from it.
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

function whatToDo(origin: string, item: HandoffItem, role: HandoffRole): string[] {
  const brief = linkTo(origin, item, ".md");
  const mayEdit = role === "owner" || role === "editor";
  const against = item.version ? ` against version ${item.version}` : "";
  if (item.kind === "template") {
    return [
      `Read its brief at ${brief}, ask me what it needs, then publish with its template (template: "${item.id}").`,
      ...(mayEdit
        ? [`You may also change the template itself, with update_document${against}. Documents already made from it don't change.`]
        : []),
    ];
  }
  if (item.kind === "design") {
    return [
      `Read it at ${brief}; dress documents in it with design: ${item.id}.`,
      ...(mayEdit
        ? [`You may also revise it, with update_document${against}. Documents already wearing it change only when someone restyles them.`]
        : []),
    ];
  }
  if (mayEdit) {
    return [
      "You can edit it. Read it with get_document, which gives you its AGENTS.md first, and follow its AGENTS.md.",
      `Revise it with update_document${against}, and answer its comment threads with get_comments and reply_to_comment.`,
    ];
  }
  if (role === "suggester") {
    return [
      "You can suggest changes to it, not make them. Read it with get_document, and follow its AGENTS.md.",
      "Propose each change with suggest_edit, for a person to accept or reject, and answer its threads with reply_to_comment.",
    ];
  }
  return [
    "You can read it and comment on it. Read it with get_document, and follow its AGENTS.md.",
    "Raise each point with add_comment, on the passage it is about.",
  ];
}

/** The text "Send to your agent" copies or shares. */
export function agentHandoff({
  origin,
  item,
  role,
}: {
  origin: string;
  item: HandoffItem;
  role: HandoffRole;
}): string {
  const version = item.version ? `, version ${item.version}` : "";
  return [
    `This is a Bikeshed ${NOUN[item.kind]}, "${item.title}", at ${linkTo(origin, item)}`,
    `Its id is ${item.id}${version}.${item.linkKey ? ` A link key opened it: pass k: "${item.linkKey}" on every call.` : ""}`,
    "",
    ...whatToDo(origin, item, role),
    "",
    CONNECT_HEADING,
    ...connectLines(origin),
    "",
    AGENTS_RULE,
  ].join("\n");
}

/**
 * "Have your agent make it design-aware": a page that sets its own styles,
 * restyled by its agent to style itself through a design's custom
 * properties, so that a design can dress it (SPEC §25, the bs-design skill).
 */
export function designAwareHandoff({ origin, item }: { origin: string; item: HandoffItem }): string {
  const against = item.version ? ` against version ${item.version}` : "";
  return [
    `Make the Bikeshed ${NOUN[item.kind]} "${item.title}", at ${linkTo(origin, item)} (id ${item.id}${item.version ? `, version ${item.version}` : ""}), design-aware, so that a design can dress it.`,
    `${item.linkKey ? `A link key opened it: pass k: "${item.linkKey}" on every call. ` : ""}Follow the bs-design skill's "Make the page design-aware": link _design/design.css and style the page only through the design's custom properties. Keep every word, section and id as it is.`,
    `Publish it as a new version with update_document${against}, then ask me which design it should wear.`,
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
    `Dress my Bikeshed documents in the design system "${item.title}", at ${linkTo(origin, item)} (id ${item.id}).`,
    `For a new document, publish it with publish_document and design: "${item.id}"; for one I already have, restyle it with update_document and design: "${item.id}". Tell me which documents you changed, with their links.`,
    "",
    CONNECT_HEADING,
    ...connectLines(origin),
    "",
    AGENTS_RULE,
  ].join("\n");
}
