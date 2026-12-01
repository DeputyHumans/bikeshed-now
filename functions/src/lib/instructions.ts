// SPDX-License-Identifier: Apache-2.0
// A document's instructions for agents: its AGENTS.md, read ahead of its content (SPEC §26).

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
