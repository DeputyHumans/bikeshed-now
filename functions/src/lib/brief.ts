// SPDX-License-Identifier: Apache-2.0
// What a template's or design's `.md` address tells an agent before its source: how to use it (SPEC §26).

import { AGENTS_RULE } from "./agentsRule";

/** The CLI a brief names: the release that knows templates. */
export const CLI_PACKAGE = "bikeshed-now@0.25";

/**
 * A document's or design's instructions for agents, carried in the front
 * matter of its `.md` address ahead of its text, so an agent with no
 * connection reads them before the item, as `get_document` returns them (§26).
 */
export function instructionsBrief(agents: string, version: string): string {
  return `This has instructions for agents, its AGENTS.md at ${version}. Read and follow them before you create, change, comment on or suggest an edit to it. ${AGENTS_RULE}\n\n${agents.trim()}`;
}

/** The "Making a document from this template" part of a template's AGENTS.md, as it is written. */
export function makingPart(agents: string | null): string | null {
  if (!agents) return null;
  const m = /^##[ \t]+Making a document from this template[ \t]*$/im.exec(agents);
  if (!m) return null;
  const rest = agents.slice(m.index + m[0].length);
  const next = /^##[ \t]+\S/m.exec(rest);
  return (next ? rest.slice(0, next.index) : rest).trim() || null;
}

/**
 * A template's brief, carried in the front matter of its `.md` address, so
 * an agent sent there by a person ("make me an invoice from this") learns how
 * to use it before it reads the template itself, and nothing in the brief can
 * be mistaken for the template's own text on the way back.
 */
export function templateBrief(input: { origin: string; id: string; title: string; description: string | null; agents: string | null }): string {
  const making = makingPart(input.agents);
  return [
    `This is a template, "${input.title}", to make a new document from${input.description ? `: ${input.description}` : "."}`,
    `1. Check you are connected to Bikeshed: call list_templates, or run \`npx -y ${CLI_PACKAGE} templates\`. If you cannot, tell your person how to connect, from ${input.origin}/llms.txt, and stop there.`,
    "2. Ask your person what the template needs, and never invent anything about them, their clients or their numbers." + (making ? ` The template's own instructions for making a document:\n${making}` : ""),
    `3. Write the page as the template's own, below, with your person's facts in place of its example, then publish it in one call: publish_document with template "${input.id}", a title and the page as content; or \`npx -y ${CLI_PACKAGE} publish page.${"md|html"} --template ${input.id}\`. It is filed in their Documents, in the folder they name, wears that folder's design unless one is chosen, and starts with the template's instructions for documents made from it.`,
    "4. Ask who should read it, offering \"Anyone with the link\" with a date it turns private, and give your person its address.",
    AGENTS_RULE,
  ].join("\n\n");
}

/** A design system's brief: what it is and how a document comes to wear it. */
export function designBrief(input: { origin: string; id: string; title: string; description: string | null }): string {
  return [
    `This is a design system, "${input.title}"${input.description ? `: ${input.description}` : "."} What follows is its DESIGN.md.`,
    `To dress a document in it, publish with design "${input.id}" (publish_document, or \`--design ${input.id}\`), set it on a folder of documents with set_folder_design so everything published there wears it, or restyle a document with update_document design "${input.id}". A Markdown document always can; an HTML page when it links _design/design.css and is styled through the design's custom properties. A document keeps its look until it is restyled.`,
    `To change the design, publish a new version of its DESIGN.md with a note saying what changed. Connect from ${input.origin}/llms.txt.`,
    AGENTS_RULE,
  ].join("\n\n");
}
