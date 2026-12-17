// SPDX-License-Identifier: Apache-2.0
// The words of a commit Bikeshed sends: its subject, a line naming each document and its person, and whether the branch writes conventional subjects (SPEC §27).

import { shownName } from "./names";

/**
 * A commit is made by the App with no author or committer of its own, so
 * GitHub signs it and marks it Verified. The people are named in its words
 * instead, by the name each chose in Bikeshed, never by an address: no
 * person's email ever enters git. Everything here is pure.
 */

/** Who did it, when nobody's name is known. */
export const SOMEONE = "someone in Bikeshed";
/** The longest subject, in characters. */
export const SUBJECT_MAX = 72;
/** As long as a profile's name may be (firestore.rules, `profiles/{uid}`). */
const NAME_MAX = 40;

export type ChangeKind = "add" | "update" | "remove" | "move";

/** One file the commit changes; a move is one change, from where to where. */
export interface Change {
  path: string;
  kind: ChangeKind;
  from?: string;
}

/** One document the commit carries, as its line says it. */
export interface DocLine {
  path: string;
  /** `added`, `updated`, `removed`, `moved from …`, or `moved from … and updated`. */
  what: string;
  by: string;
  /** The folder somebody other than its owner added it to, when that is how it is here: `by` is who added it (ruling R48). */
  addedTo?: string;
}

export interface MessageInput {
  changes: Change[];
  docs: DocLine[];
  /** The version's note, when the commit is one document's update and its version has one. */
  note?: string;
  /** The mapping's path the changes are in, or "the repository". */
  where: string;
  /** Whether the branch writes conventional subjects, and so gets `docs: `. */
  prefix: boolean;
}

const VERB: Record<Exclude<ChangeKind, "move">, string> = { add: "Add", update: "Update", remove: "Remove" };
const CONTROL = /[\u0000-\u001f\u007f]/g;
const byString = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

/** Cut to `max` characters, the last an ellipsis, never through a character. */
function capped(text: string, max: number): string {
  const chars = Array.from(text);
  return chars.length <= max ? text : `${chars.slice(0, max - 1).join("")}…`;
}

/** Breaks what it follows, and shows as nothing. */
const BREAK = "\u200b";
/**
 * What GitHub, and the builds that read its commits, act on, each up to where a break undoes it: an issue or a pull request by number
 * (`#12`, `owner/repo#12`), by `GH-12` or by its address, which a word like "Closes" before it closes; `@name`, unless it is inside an
 * address; and every spelling that skips a check, `[skip ci]`, `[ci skip]`, `[no ci]`, another service's `[skip …]`, `skip-checks:`
 * and `***NO_CI***`.
 */
const ACTS = /#(?=\d)|\bGH-(?=\d)|:\/\/\S*?\/(?:issues|pulls?|discussions)\/(?=\d)|(?<![A-Za-z0-9])@(?=[A-Za-z0-9])|\[(?!\u200b)(?=[^\][\r\n]*\bskip\b[^\][\r\n]*\]|\s*no[ -]ci\s*\])|skip-(?=checks)|\*\*\*(?=NO_CI)/gi;

/**
 * Words people wrote, for a commit or a pull request, so that they are only words there. Anyone who can edit a document writes its
 * note and its names, and needs no access to the repository for it, so none of them may close its issues, notify anybody or skip its
 * checks. Nothing is taken out: a character that shows as nothing goes inside each, and any other text is as it was.
 */
export function inert(text: string): string {
  return text.replace(ACTS, (found) => found + BREAK);
}

/**
 * The subject: the note of one document's update; otherwise one change says
 * what it is, `Add`, `Update`, `Remove` or `Move <old> to <new>`, and several
 * say how many files and where. `docs: ` goes in front on a branch that
 * writes conventional subjects, and the whole, made `inert`, is at most 72
 * characters.
 */
export function commitSubject(input: MessageInput): string {
  let subject: string;
  const note = typeof input.note === "string" ? input.note.replace(CONTROL, " ").replace(/\s+/g, " ").trim() : "";
  if (note) subject = note;
  else if (input.changes.length === 1) {
    const c = input.changes[0];
    subject = c.kind === "move" ? `Move ${shownName(c.from ?? "")} to ${shownName(c.path)}` : `${VERB[c.kind]} ${shownName(c.path)}`;
  } else subject = `Update ${input.changes.length} files in ${shownName(input.where)}`;
  return capped(inert(input.prefix ? `docs: ${subject}` : subject), SUBJECT_MAX);
}

/**
 * The whole message: the subject, a blank line, and one line per document in
 * path order, `- <path>: <what> by <name>`, or for one somebody added to a
 * folder here, `- <path>: <what> (added to <folder> by <name>)`.
 */
export function commitMessage(input: MessageInput): string {
  const lines = [...input.docs]
    .sort((a, b) => byString(a.path, b.path))
    .map((d) => inert(`- ${shownName(d.path)}: ${shownName(d.what)}${d.addedTo !== undefined ? ` (added to ${shownName(d.addedTo)} by ${d.by})` : ` by ${d.by}`}`));
  return lines.length > 0 ? `${commitSubject(input)}\n\n${lines.join("\n")}` : commitSubject(input);
}

/**
 * The changes a commit's writes make, in path order: an add that moves a
 * deleted file is one move, and the delete is part of it; any other write is
 * an add or an update, by whether GitHub has the path, and a delete a remove.
 */
export function changesOf(writes: { repoPath: string; gitSha: string | null; from?: string }[], onGithub: (path: string) => boolean): Change[] {
  const moved = new Set(writes.filter((w) => w.from !== undefined && w.gitSha !== null).map((w) => w.from as string));
  const out: Change[] = [];
  for (const w of writes) {
    if (w.gitSha === null) {
      if (!moved.has(w.repoPath)) out.push({ path: w.repoPath, kind: "remove" });
    } else if (w.from !== undefined) out.push({ path: w.repoPath, kind: "move", from: w.from });
    else out.push({ path: w.repoPath, kind: onGithub(w.repoPath) ? "update" : "add" });
  }
  return out.sort((a, b) => byString(a.path, b.path));
}

/**
 * A person's name for a commit's line: what they chose in Bikeshed, each
 * control character a space, runs of space one, at most 40 characters. One
 * holding `@`, which an older client stored as an address, or none at all,
 * is someone in Bikeshed: an address never goes into git.
 */
export function displayName(raw: unknown): string {
  if (typeof raw !== "string") return SOMEONE;
  const name = Array.from(raw.replace(CONTROL, " ").replace(/\s+/g, " ").trim()).slice(0, NAME_MAX).join("").trim();
  return name === "" || name.includes("@") ? SOMEONE : name;
}

/** A conventional subject: a lower-case type, an optional scope in brackets, an optional `!`, then `: `. */
export function isConventionalSubject(subject: string): boolean {
  return /^[a-z]+(\([^)]*\))?!?: /.test(subject);
}

/** Whether at least 60% of a branch's recent subjects are conventional; none at all is not. */
export function usesConventional(subjects: string[]): boolean {
  if (subjects.length === 0) return false;
  return subjects.filter(isConventionalSubject).length / subjects.length >= 0.6;
}
