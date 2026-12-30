// SPDX-License-Identifier: Apache-2.0
// What "Send to your agent" hands an agent: its task, the item's link, what was chosen here, and where to connect (SPEC §19, §26, ADR 0065).

import type { Kind } from "../workspace/spaces";

/**
 * One module writes every hand-off, so the wording cannot drift between the
 * toolbar, the cards, the Use panel, Design…, Make a template and the landing.
 *
 * A hand-off holds what its agent can learn nowhere else: the task, the item's
 * title and link, what the person chose on this page, and the address of the
 * procedure it asks for. It ends with one line for an agent with no way in yet,
 * and one for whatever the person adds under it.
 * How to do the task comes with the channel the agent works through: the MCP
 * server's instructions and tool descriptions, `get_document` (what this
 * person may do, the version, the cursor, the item's AGENTS.md), the skills
 * and the guide. Before adding a sentence here, find the channel that should
 * say it: a second copy goes stale, and buries the task (ADR 0065).
 *
 * Built from the live origin, never a literal host: Bikeshed is self-hosted,
 * and a host in the tree is the shape the secrets guard matches. A link names
 * the item's address now, which its owner may change; every tool takes that
 * address as it takes the id (ADR 0048), so no hand-off names the id beside it.
 */

export interface HandoffItem {
  id: string;
  /** Its address now, for links; absent means its id. */
  address?: string;
  title: string;
  kind: Kind;
  /** The link key that opened it, when one did: it goes in the link, where every tool's `k` says to look. */
  linkKey?: string | null;
}

type Named = Omit<HandoffItem, "kind">;

const NOUN: Record<Kind, string> = { document: "document", template: "template", design: "design system" };

/** The procedures a hand-off sends an agent to, each a file every deployment serves, beside its skill (bs-design). */
export const PROCEDURES = {
  designAware: "/skills/bs-design/references/design-aware.md",
  templates: "/skills/bs-design/references/templates.md",
} as const;

/** For an agent that cannot reach Bikeshed yet, the guide that says how, app by app. */
export function connectLine(origin: string): string {
  return `If you don't have Bikeshed's tools, read ${origin}/llms.txt to connect.`;
}

/** The link to an item, on its address now, keyed when a key opened it. */
function linkTo(origin: string, item: Named): string {
  return `${origin}/d/${item.address || item.id}${item.linkKey ? `?k=${encodeURIComponent(item.linkKey)}` : ""}`;
}

/** `the Bikeshed template "CV"`. */
const named = (kind: Kind, item: Named) => `the Bikeshed ${NOUN[kind]} "${item.title}"`;

/**
 * The last line, so what the person types after it is what it points at: a
 * hand-off waits in the app's box to be read, and they may ask for something
 * there instead of leaving a comment. "In this message", because a document
 * and its comments reach the agent below it too, and neither is its person.
 * No line break follows it: in some terminals, pasting one sends the prompt.
 */
export const OWN_WORDS = "If I add instructions below in this message, follow them first.";

const join = (lines: string[], origin: string) => [...lines, "", connectLine(origin), OWN_WORDS].join("\n");

/** An open template's or design system's second task, for when its person asks. */
const ALSO: Record<Kind, string[]> = {
  document: [],
  template: ["When I ask, make me a document from it."],
  design: ["When I ask, dress a document in it."],
};

/**
 * "Send to your agent" on the open item, on the toolbar or a card's menu:
 * answer its comments, those already there and then the new ones, in the item
 * itself where the answer belongs there and not only in the thread, which is
 * all "answer" says to some agents. When that is, and what this person may do
 * about one, the agent has from its channel (`WATCH_CONVENTION`, the server's
 * instructions) and the item.
 */
export function agentHandoff({ origin, item }: { origin: string; item: HandoffItem }): string {
  const noun = NOUN[item.kind];
  return join(
    [
      `Answer the comments on ${named(item.kind, item)}, and keep watching for new ones: ${linkTo(origin, item)}`,
      `If an answer changes what the ${noun} should say, update the ${noun} too, not only the thread.`,
      ...ALSO[item.kind],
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
  template?: Named;
  design?: Named | null;
  title?: string;
  place?: UsePlace;
}): string {
  if (!template) {
    if (!design) throw new Error("a hand-off to use needs a template or a design system");
    return join([`Ask me which document to make or restyle in ${named("design", design)}: ${linkTo(origin, design)}`], origin);
  }
  return join(
    [
      `Make me a document from ${named("template", template)}: ${linkTo(origin, template)}`,
      ...(design === null ? ["Design system: none"] : design ? [`Design system: "${design.title}", ${linkTo(origin, design)}`] : []),
      ...(title ? [`Title: "${title}"`] : []),
      ...(place ? [`Folder: ${place.path} (id ${place.id})`] : []),
    ],
    origin,
  );
}

/**
 * "Have your agent make it design-aware", from Design… and Try it on a
 * document: a page that sets its own styles, restyled by its agent to style
 * itself through a design's custom properties, so that a design can dress it
 * (SPEC §25), by the procedure every deployment serves beside bs-design. Try
 * it on a document knows the design; from Design…, the procedure has it asked.
 */
export function designAwareHandoff({ origin, item, design }: { origin: string; item: HandoffItem; design?: Named }): string {
  return join(
    [
      `Make ${named(item.kind, item)} design-aware, so that a design system can dress it: ${linkTo(origin, item)}`,
      `Follow ${origin}${PROCEDURES.designAware}`,
      ...(design ? [`Then restyle it in the design system "${design.title}": ${linkTo(origin, design)}`] : []),
    ],
    origin,
  );
}

/** "Have your agent make a general template from it": the bs-design procedure, from this document, which stays as it is. */
export function templateFromHandoff({ origin, item }: { origin: string; item: Named }): string {
  return join(
    [
      `Make a general template from ${named("document", item)}: ${linkTo(origin, item)}`,
      `Follow "A template from a document", made general, in ${origin}${PROCEDURES.templates}`,
    ],
    origin,
  );
}

/**
 * The landing's "Copy instructions": the standing order, the guide that says
 * how to connect and work here, and a question, because a visitor who has no
 * write-up yet is otherwise only asked for one. What they typed under it
 * answers it.
 */
export function agentInstructions(origin: string): string {
  return [
    `Publish my write-ups for other people to Bikeshed, and answer the comments they leave. Start with ${origin}/llms.txt: it says how to connect and what to do.`,
    "Then ask me what I'd like to make, such as a report, a slide deck or a landing page, and start it from the template and design system that fit best.",
  ].join("\n");
}
