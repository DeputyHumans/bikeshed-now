// SPDX-License-Identifier: Apache-2.0
// A document's instructions for agents, its AGENTS.md, read ahead of its content, and the two parts of a template's (SPEC §26).

import { isStoredLayout, versionObjectKey, type StoredVersionFields } from "./storage";
import type { DocId } from "./address";

export const AGENTS_FILE = "AGENTS.md";

/**
 * A template's method: how an agent makes a document from it, when that is
 * more than AGENTS.md's short making part can hold (how to read a meeting's
 * transcript, what counts as evidence). It stays with the template, which an
 * agent reads while making; the document made is not given a copy (SPEC §26).
 */
export const METHOD_FILE = "METHOD.md";

/**
 * The two parts of a template's AGENTS.md, each between its tags on lines of
 * their own (SPEC §26, ADR 0049). The making part stays with the template and
 * is what its brief tells an agent making a document; the working part is the
 * AGENTS.md every document made from it starts with. Nothing outside them is
 * copied anywhere. A template written before them names its parts by heading,
 * which is still read when a tag is not there.
 */
export const MAKING_TAG = "making-a-document";
export const WORKING_TAG = "working-on-the-document";

/** What an AGENTS.md holds between `<tag>` and `</tag>`, trimmed; null when it has no closed block, or an empty one. */
export function taggedPart(agents: string, tag: typeof MAKING_TAG | typeof WORKING_TAG): string | null {
  const open = new RegExp(`^[ \\t]*<${tag}>[ \\t\\r]*$`, "m").exec(agents);
  if (!open) return null;
  const rest = agents.slice(open.index + open[0].length);
  const close = new RegExp(`^[ \\t]*</${tag}>[ \\t\\r]*$`, "m").exec(rest);
  if (!close) return null;
  return rest.slice(0, close.index).trim() || null;
}

/**
 * The making part of a template's AGENTS.md, as it is written: what its
 * `<making-a-document>` tag holds, or, in a template written before the tags,
 * what its "Making a document from this template" heading heads.
 */
export function makingPart(agents: string | null): string | null {
  if (!agents) return null;
  const tagged = taggedPart(agents, MAKING_TAG);
  if (tagged !== null) return tagged;
  const m = /^##[ \t]+Making a document from this template[ \t]*$/im.exec(agents);
  if (!m) return null;
  const rest = agents.slice(m.index + m[0].length);
  const next = /^##[ \t]+\S/m.exec(rest);
  return (next ? rest.slice(0, next.index) : rest).trim() || null;
}

/** The heading a template written before the tags names its working part with (§26). */
const WORKING = /^##[ \t]+Working on a document made from it[ \t]*$/im;

/**
 * The working part of a template's AGENTS.md, as the new document's own: what
 * its `<working-on-the-document>` tag holds, as written, under a title of its
 * own unless it opens with one; or, in a template written before the tags,
 * what its "Working on a document made from it" heading heads, its
 * subheadings raised a level. Null when the template's file has neither.
 */
export function workingPart(agents: string): string | null {
  const tagged = taggedPart(agents, WORKING_TAG);
  if (tagged !== null) return /^#[ \t]+\S/.test(tagged) ? `${tagged}\n` : `# Instructions for agents\n\n${tagged}\n`;
  const m = WORKING.exec(agents);
  if (!m) return null;
  const rest = agents.slice(m.index + m[0].length);
  const next = /^##[ \t]+\S/m.exec(rest);
  const body = (next ? rest.slice(0, next.index) : rest).trim();
  if (!body) return null;
  return `# Instructions for agents\n\n${body.replace(/^###([ \t])/gm, "##$1")}\n`;
}

/**
 * What a template's AGENTS.md lacks of its two tagged parts (§26, ADR 0049),
 * said in the result of the publish that brings it and never refused. Only a
 * template made since the tags (`agentsTagged` on its record) is told, and only
 * about an AGENTS.md this version brings: one carried from the version before
 * was told about then.
 */
export function templateAgentsWarnings(files: ReadonlyArray<{ rel: string; data?: Buffer }>, record: { kind?: unknown; agentsTagged?: unknown }): string[] {
  if (record.kind !== "template" || record.agentsTagged !== true) return [];
  // A file in hand carries its bytes; one carried from the version before carries only its hash.
  const sent = files.find((f) => f.rel === AGENTS_FILE)?.data;
  if (!sent) return [];
  const agents = sent.toString("utf8");
  const between = (tag: string) => `between <${tag}> and </${tag}>, each tag on a line of its own`;
  const byHeading = "It was found by its heading, which is read for now; a heading spelled any other way is not found.";
  const warnings: string[] = [];
  if (taggedPart(agents, MAKING_TAG) === null) {
    warnings.push(makingPart(agents) !== null
      ? `AGENTS.md has no <${MAKING_TAG}> part. Put its making part ${between(MAKING_TAG)}. ${byHeading}`
      : `AGENTS.md has no <${MAKING_TAG}> part, so an agent making a document from this template is told nothing about how. Put what to ask, what never to invent and the shape to keep ${between(MAKING_TAG)}.`);
  }
  if (taggedPart(agents, WORKING_TAG) === null) {
    warnings.push(workingPart(agents) !== null
      ? `AGENTS.md has no <${WORKING_TAG}> part. Put the AGENTS.md each document made from this template starts with ${between(WORKING_TAG)}. ${byHeading}`
      : `AGENTS.md has no <${WORKING_TAG}> part, so documents made from this template start with no instructions for agents. Put the AGENTS.md each of them should start with ${between(WORKING_TAG)}.`);
  }
  return warnings;
}

/** The most of an AGENTS.md handed out at once: it is meant to be short, and is never paged. */
export const INSTRUCTIONS_LIMIT = 20_000;

/**
 * The instructions a version was made under, named in every write's result
 * (§26), from the files in hand: no read. A version without a root
 * `AGENTS.md` names none.
 */
export function instructionsOf(files: ReadonlyArray<{ rel: string }>, version: string): { instructions?: { path: string; version: string } } {
  return files.some((f) => f.rel === AGENTS_FILE) ? { instructions: { path: AGENTS_FILE, version } } : {};
}

export interface Instructions {
  path: string;
  version: string;
  text: string;
  truncated: boolean;
}

interface Download {
  file(name: string): { download(): Promise<[Buffer]> };
}

/**
 * The version's AGENTS.md, or null when it has none. An agent reads it before
 * the content because the rule every agent-facing surface states says it must
 * (§19): get_document puts it first so that an agent cannot read a document
 * without its rules.
 */
export async function readInstructions(
  docId: DocId,
  versionId: string,
  record: StoredVersionFields,
  bucket: Download,
): Promise<Instructions | null> {
  // A stored version answers from its file list, so one without an AGENTS.md costs no read;
  // a version from before files were stored once is asked its list too, where it kept one.
  if (!isStoredLayout(record) && Array.isArray(record.files) && !record.files.includes(AGENTS_FILE)) return null;
  const key = versionObjectKey(docId, versionId, record, AGENTS_FILE);
  if (!key) return null;
  let text: string;
  try {
    const [bytes] = await bucket.file(key).download();
    text = bytes.toString("utf8");
  } catch {
    return null;
  }
  const truncated = text.length > INSTRUCTIONS_LIMIT;
  return { path: AGENTS_FILE, version: versionId, text: truncated ? text.slice(0, INSTRUCTIONS_LIMIT) : text, truncated };
}
