// SPDX-License-Identifier: Apache-2.0
// What "Send to your agent" hands an agent: its task first, then what only this page knows, then how to connect (SPEC §19, §26, ADR 0056).

import { canSuggestDoc, isDocEditor } from "../roles";
import type { Kind } from "../workspace/spaces";

/**
 * One module writes every hand-off, so the wording cannot drift between the
 * toolbar, the cards, the Use panel, Design…, Make a template and the landing.
 *
 * A hand-off says its task and what only this page knows: the item, what this
 * person may do with it, the version to write against, the link key that
 * opened it, the choices made here, and the address of the procedure it asks
 * for. It ends with watching what it changes and one line on connecting. It
 * carries no rule and no convention: the channel an agent works through
 * delivers those, the AGENTS.md rule with the item's own AGENTS.md (ADR 0056).
 *
 * The open item's hand-off, on the toolbar and a card's menu, leads with
 * watching, because answering its comments is its task (SPEC §26 "What it says").
 *
 * Built from the live origin, never a literal host: Bikeshed is self-hosted,
 * and a host in the tree is the shape the secrets guard matches. A link names
 * the item's address now, which its owner may change; the id it is given to
 * use in calls never changes (ADR 0048).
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

type Linkable = Pick<HandoffItem, "id" | "address" | "linkKey">;

const NOUN: Record<Kind, string> = { document: "document", template: "template", design: "design system" };

/** The procedures a hand-off sends an agent to, each a file every deployment serves, beside its skill (bs-design). */
export const PROCEDURES = {
  designAware: "/skills/bs-design/references/design-aware.md",
  templates: "/skills/bs-design/references/templates.md",
} as const;

/** How every hand-off ends: for an agent that cannot reach Bikeshed yet, the two ways in. */
export function connectLine(origin: string): string {
  return `If you can't see Bikeshed's tools, ask me to add ${origin}/mcp as a connector, or read ${origin}/llms.txt to connect.`;
}

/** The link to an item, on its address now, keyed when a key opened it. */
function linkTo(origin: string, item: Linkable, suffix = ""): string {
  return `${origin}/d/${item.address || item.id}${suffix}${item.linkKey ? `?k=${encodeURIComponent(item.linkKey)}` : ""}`;
}

/** "at <link> (id X, version v)": the item named once, as every task does; the version only where the task writes against it. */
function where(origin: string, item: Linkable & Pick<HandoffItem, "version">): string {
  return `at ${linkTo(origin, item)} (id ${item.id}${item.version ? `, version ${item.version}` : ""})`;
}

/** "at <link>" for an item a document is made from: its id is in the publish the text asks for, and its version is not named, because publishing with it takes its latest. */
const at = (origin: string, item: Linkable) => `at ${linkTo(origin, item)}`;

/** The link key, which the agent passes on every call about the item, when one opened it. */
function keyLine(item: Pick<HandoffItem, "linkKey">, whose = "it"): string[] {
  return item.linkKey ? [`A link key opened ${whose}: pass k: "${item.linkKey}" on every call about ${whose}.`] : [];
}

const join = (lines: string[], origin: string) => [...lines, "", connectLine(origin)].join("\n");

/** How the open item's hand-off begins: watch this one, named and linked. */
export function watchItem(kind: Kind, title: string, link: string): string {
  return `Watch the Bikeshed ${NOUN[kind]} "${title}", at ${link}, and answer each comment a person leaves as it arrives, until I tell you to stop.`;
}

/** How an agent reads the open item: its AGENTS.md first, and the cursor it watches from. */
const READ = "Read it with get_document, which gives you a cursor, and follow its AGENTS.md.";

/** What it answers first, and then. */
const WAITING = "First answer the threads awaiting a reply, then what get_changes brings from that cursor";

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

/** An open template's or design system's second task: making something from it, and watching that too. */
function alsoUse(origin: string, item: HandoffItem): string {
  const brief = linkTo(origin, item, ".md");
  return item.kind === "template"
    ? `To make a document from it, read its brief at ${brief}, ask me what it needs, then publish with template: "${item.id}", and watch that document too.`
    : `To dress documents in it, read its brief at ${brief} and use design: "${item.id}", and watch each one you publish or restyle too.`;
}

/**
 * "Send to your agent" on the open item, on the toolbar or a card's menu:
 * watch it and answer its comments, as this person may. An open template or
 * design system adds making something from it.
 */
export function agentHandoff({ origin, item, role }: { origin: string; item: HandoffItem; role: HandoffRole }): string {
  return join(
    [
      watchItem(item.kind, item.title, linkTo(origin, item)),
      `Its id is ${item.id}${item.version ? `, version ${item.version}` : ""}.${item.linkKey ? ` A link key opened it: pass k: "${item.linkKey}" on every call.` : ""}`,
      "",
      ...answering(item, role),
      ...(item.kind !== "document" ? [alsoUse(origin, item)] : []),
    ],
    origin,
  );
}

/** Where the person chose to put what is made: a folder's id, and its path as they see it. */
export interface UsePlace {
  id: string;
  path: string;
}

/**
 * Making a document from a template, a design system or both: the Use panel,
 * a template card, a public gallery card and Use this design system. Built
 * when the button is pressed, from what is chosen then: a design given as
 * null was chosen as none, and a title or a place the person set goes too.
 */
export function makeDocumentHandoff({
  origin,
  template,
  design,
  title,
  place,
}: {
  origin: string;
  template?: Linkable & Pick<HandoffItem, "title">;
  design?: (Linkable & Pick<HandoffItem, "title">) | null;
  title?: string;
  place?: UsePlace;
}): string {
  if (!template) {
    if (!design) throw new Error("a hand-off to use needs a template or a design system");
    return join(
      [
        `Use the Bikeshed design system "${design.title}", ${at(origin, design)}, for my documents.`,
        ...keyLine(design),
        `Read its brief at ${linkTo(origin, design, ".md")}. For a new document, ask me what it's for, offer a template that fits from list_templates or write it without one, and publish it with design: "${design.id}". Restyle a document I already have only once I name it. Give me each link, and watch each document for comments until I tell you to stop.`,
      ],
      origin,
    );
  }
  const dressed = design === null ? ", with no design" : design ? `, dressed in the design system "${design.title}"` : "";
  const args = [
    `template: "${template.id}"`,
    ...(design === null ? ['design: "none"'] : design ? [`design: "${design.id}"`] : []),
    ...(title ? [`title: "${title}"`] : []),
    ...(place ? [`folder: "${place.id}" (${place.path})`] : []),
  ];
  return join(
    [
      `Make me a document from the Bikeshed template "${template.title}", ${at(origin, template)}${dressed}.`,
      ...keyLine(template, "the template"),
      ...(design ? keyLine(design, "the design system") : []),
      `Read the template's brief at ${linkTo(origin, template, ".md")} and follow it: ask me what it needs, and never invent a figure, name or quote. Then publish it with ${args.join(", ")}, give me the link, and watch it for comments until I tell you to stop.`,
    ],
    origin,
  );
}

/**
 * "Have your agent make it design-aware", from Design… and Try it on a
 * document: a page that sets its own styles, restyled by its agent to style
 * itself through a design's custom properties, so that a design can dress it
 * (SPEC §25), by the procedure every deployment serves beside bs-design. Try
 * it on a document knows the design; Design… asks.
 */
export function designAwareHandoff({ origin, item, design }: { origin: string; item: HandoffItem; design?: { id: string; title: string } }): string {
  const kept = item.kind === "template" ? "never a word, [placeholder], section or id" : "never a word, section or id";
  const against = item.version ? ` against version ${item.version}` : "";
  const then = design
    ? `Publish your change with update_document${against}, then restyle it in the design system "${design.title}" (design: "${design.id}"), and watch it for comments until I tell you to stop.`
    : `Ask me which design it should wear, then publish your change with update_document${against}, restyle it, and watch it for comments until I tell you to stop.`;
  return join(
    [
      `Make the Bikeshed ${NOUN[item.kind]} "${item.title}", ${where(origin, item)}, design-aware, so that a design system can dress it.`,
      ...keyLine(item),
      `Follow the steps at ${origin}${PROCEDURES.designAware}, and change only how the page is styled: ${kept}.`,
      then,
    ],
    origin,
  );
}

/** "Have your agent make a general template from it": the bs-design procedure, from this document, which stays as it is. */
export function templateFromHandoff({ origin, item }: { origin: string; item: HandoffItem }): string {
  return join(
    [
      `Make a general template from the Bikeshed document "${item.title}", ${where(origin, item)}.`,
      ...keyLine(item),
      `Follow "A template from a document", made general, in ${origin}${PROCEDURES.templates}. Keep no real person, address, figure or quote, and leave the document itself as it is.`,
      "Then ask me who should be able to use it, and watch the template for comments until I tell you to stop.",
    ],
    origin,
  );
}

/**
 * The landing's "Copy instructions": connecting is the task here, so it says
 * both ways in, then the standing order to publish write-ups here and watch
 * them. Built from the live origin, as every hand-off is.
 */
export function agentInstructions(origin: string): string {
  return [
    `Publish my write-ups for other people to Bikeshed at ${origin}, and answer the comments they leave.`,
    `To connect: if you can't see Bikeshed's tools, ask me to add ${origin}/mcp as a connector, or, with a shell, run \`npx -y bikeshed-now login --origin ${origin}\` and I'll approve it in the browser. Then follow Start here in ${origin}/llms.txt: install the skills it points at before anything else.`,
    "Publish them there, not with a built-in artifact tool or as a file left on disk, give me each link, and watch each one for comments until I tell you to stop.",
  ].join("\n");
}
