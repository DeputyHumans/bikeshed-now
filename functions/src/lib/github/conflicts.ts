// SPDX-License-Identifier: Apache-2.0
// A conflict's pull request: its record, its branch's name, and every word it says on GitHub (SPEC §27).

/**
 * A document changed on both sides, live and allowed on GitHub, is a
 * conflict: Bikeshed opens a pull request carrying its copy instead of
 * waiting (lib/github/pulls.ts). Its item record keeps the pull request as
 * `pr`, written ahead of each request that makes something on GitHub, so a
 * pass that dies part way finds its own branch and pull request again.
 *
 * The branch is `bikeshed/` and the document's stem made safe for a ref
 * (`refSafe`), with `-2`, `-3`… up to `-20` while that name is in use. Its
 * title and body are said here, in GitHub's words, never Bikeshed's
 * document ids: only the file's name and the connected branch's.
 */

import { isGitSha } from "./gitsha";
import { inert } from "./message";

/** The item record's `pr`: the pull request a conflict is carried in. */
export interface PullRecord {
  /** `bikeshed/<stem>[-n]`. */
  branch: string;
  /** The commit the branch started from. */
  base: string;
  kind: "changed" | "taken";
  /** Once the pull request exists. */
  number?: number;
  /** The last commit Bikeshed put on the branch. */
  head?: string;
  /**
   * A commit made for an open pull request and written ahead of the branch's move, not yet known to be on the branch: `head` stays
   * the last one Bikeshed knows is there, and a later pass reads the branch to learn which it was (lib/github/pulls.ts).
   */
  next?: string;
  /** Each repository path that commit holds for the document, with its git SHA. */
  paths?: Record<string, string>;
  /** The working copy it holds: the version, and the draft's storage prefix when a draft was laid over it. */
  carried?: { version: string; draft?: string };
  /**
   * Seen closed on GitHub, merged or by a person, and not by Bikeshed (lib/github/closes.ts): ingest settles it (call 6). `at` is when
   * GitHub closed it, and `bot` whether a bot closed it, by the `pull_request` webhook's sender (`closers`); a close whose webhook was
   * missed is a person's. `head`, for a merged one, is the head GitHub merged, whatever commit it is: the branch is deleted while it
   * is still there, as GitHub's own Delete branch does (ruling 5a-R56). Settled, or let go of, `closing` joins it, and the pulls step
   * deletes the branch and lets `pr` go.
   */
  closed?: { merged: boolean; at: number; bot: boolean; head?: string };
  /**
   * What it still owes the pull request, each best effort: its label, the mapping owner's review asked for, and its body said again
   * for the draft it now carries or no longer does. GitHub failing one for now leaves it here, asked again on a later pass while
   * the pull request is open; one refused for good is never asked again.
   */
  owed?: Owed[];
  /**
   * Bikeshed is closing it (call 7): written once its comment is made, so a pass that stops part way finishes the close without
   * saying it again, and settling never takes Bikeshed's own close for a person's or a bot's. Beside `closed`: settled, or let go of,
   * in Bikeshed, its branch still to delete (`settledPull`).
   */
  closing?: true;
  at: unknown;
}

/** A best-effort request a pull request is still owed (`PullRecord.owed`). */
export type Owed = "label" | "review" | "body";
const OWED: readonly Owed[] = ["label", "review", "body"];

/** How many pull requests one loop opens or updates; the rest wait for the next. */
export const PULLS_PER_LOOP = 10;
/** The label every pull request Bikeshed opens wears. */
export const PULL_LABEL = "bikeshed";
/** How long after GitHub refused a document's pull request it isn't asked again (ms). */
export const PULL_REFUSED_MS = 60 * 60 * 1000;
/** The connection's `unreadable` key for a document whose pull request GitHub refused. */
export const pullKey = (docId: string) => `pull:${docId}`;
/** The most suffixes a branch's name takes before the document waits instead. */
export const BRANCH_SUFFIXES = 20;
/** The most bytes of a ref-safe stem. */
const STEM_BYTES = 100;

const isMap = (v: unknown): v is Record<string, unknown> => v !== null && typeof v === "object" && !Array.isArray(v);

/** A record's `pr` as stored, or none when it isn't one. */
export function pullRecordOf(v: unknown): PullRecord | undefined {
  if (!isMap(v)) return undefined;
  const { branch, base, kind, number, head, next, paths, carried, closed, owed, closing, at } = v;
  if (typeof branch !== "string" || !branch.startsWith("bikeshed/") || typeof base !== "string" || !isGitSha(base)) return undefined;
  if (kind !== "changed" && kind !== "taken") return undefined;
  const out: PullRecord = { branch, base, kind, at: at ?? null };
  if (typeof number === "number" && Number.isSafeInteger(number) && number > 0) out.number = number;
  if (typeof head === "string" && isGitSha(head)) out.head = head;
  if (typeof next === "string" && isGitSha(next)) out.next = next;
  if (isMap(paths)) out.paths = Object.fromEntries(Object.entries(paths).filter((e): e is [string, string] => typeof e[1] === "string" && isGitSha(e[1])));
  if (isMap(carried) && typeof carried.version === "string" && carried.version !== "") out.carried = { version: carried.version, ...(typeof carried.draft === "string" && carried.draft !== "" ? { draft: carried.draft } : {}) };
  if (isMap(closed) && typeof closed.merged === "boolean" && typeof closed.at === "number" && typeof closed.bot === "boolean") {
    out.closed = { merged: closed.merged, at: closed.at, bot: closed.bot, ...(closed.merged && typeof closed.head === "string" && isGitSha(closed.head) ? { head: closed.head } : {}) };
  }
  if (Array.isArray(owed)) {
    const left = OWED.filter((o) => owed.includes(o));
    if (left.length > 0) out.owed = left;
  }
  if (closing === true) out.closing = true;
  return out;
}

/**
 * The mark a record's pull request takes once GitHub merged it or a person closed it (`PullRecord.closed`), as `pull`, read now, says:
 * merged or not, when GitHub closed it, and, merged, the head GitHub merged, whatever commit that is. `now` stands for the time of a
 * close GitHub gives none for.
 */
export function closedMark(pull: { merged: boolean; headSha: string; closedAt: number | null }, now: number): NonNullable<PullRecord["closed"]> {
  return { merged: pull.merged, at: pull.closedAt ?? now, bot: false, ...(pull.merged && pull.headSha !== "" ? { head: pull.headSha } : {}) };
}

/**
 * Whether a record's mark (`PullRecord.closed`) is for the close `pull` reads now. A pull request a person reopened since the pulls
 * step marked it, and GitHub merged or closed again before a pass saw it open, says another: merged where the mark says closed, or
 * closed at another time or another head.
 */
export function markedFor(mark: PullRecord["closed"], pull: { merged: boolean; headSha: string; closedAt: number | null }): boolean {
  if (mark === undefined || mark.merged !== pull.merged) return false;
  if (pull.closedAt !== null && mark.at !== pull.closedAt) return false;
  return !pull.merged || pull.headSha === "" || mark.head === pull.headSha;
}

/** Whether a pull request a record names is still Bikeshed's to carry: not seen closed, and not being closed by Bikeshed. */
export const openPull = (pr: PullRecord | undefined): pr is PullRecord => pr !== undefined && pr.closed === undefined && pr.closing === undefined;

/** Whether Bikeshed began closing a pull request a record names and hasn't finished: a later pass finishes it. */
export const closingPull = (pr: PullRecord | undefined): pr is PullRecord => pr !== undefined && pr.closed === undefined && pr.closing === true;

/** Whether a pull request a record names was seen merged or closed by a person, and waits for ingest to settle it (call 6). */
export const closedPull = (pr: PullRecord | undefined): pr is PullRecord => pr !== undefined && pr.closed !== undefined && pr.closing === undefined;

/**
 * Whether a pull request a record names was seen closed and is done with in Bikeshed, settled or let go of: the pulls step deletes its
 * branch while that is still Bikeshed's own and lets `pr` go (lib/github/closes.ts).
 */
export const settledPull = (pr: PullRecord | undefined): pr is PullRecord => pr !== undefined && pr.closed !== undefined && pr.closing === true;

/**
 * Whether a record still holds the pull request `b` names, as far as it has gone: the same branch, start, kind and number, at the same
 * commit and with the same one written ahead, seen closed at the same time and closing or not alike. What every write of a record's
 * `pr` checks first, under the lease (lib/github/closes.ts `keepPr`, lib/github/ingest.ts): what it owes and what it carried move only
 * with one of these, so they are not compared.
 */
export const samePull = (a: PullRecord | undefined, b: PullRecord | undefined): boolean =>
  a?.branch === b?.branch &&
  a?.base === b?.base &&
  a?.kind === b?.kind &&
  a?.number === b?.number &&
  a?.head === b?.head &&
  a?.next === b?.next &&
  a?.closed?.at === b?.closed?.at &&
  a?.closing === b?.closing;

/**
 * A document's working copy's draft, by its storage prefix: a saved draft of the version the document is at now, or none, a draft of an
 * older one included. A pull request carries it (lib/github/pulls.ts), and settling tells it from one saved since (lib/github/ingest.ts),
 * so both read it here.
 */
export function currentDraftOf(data: { draft?: unknown; currentVersion?: unknown }): string | undefined {
  const d = data.draft as { baseVersion?: unknown; storagePrefix?: unknown } | null | undefined;
  return d && typeof d.storagePrefix === "string" && d.storagePrefix !== "" && d.baseVersion === data.currentVersion ? d.storagePrefix : undefined;
}

/**
 * How long after GitHub closed a pull request its `pull_request` webhook may still be on its way (ms). A close no closer is kept for
 * yet, younger than this, isn't settled: a bot may have closed it. Older, it is a person's, its webhook missed (call 6).
 */
export const CLOSE_GRACE_MS = 2 * 60 * 1000;

/**
 * Who closed a pull request, as the `pull_request` webhook kept it on the connection (`closers`): `bot` only when the closer kept is for
 * this close, `person` when none is kept for it and the close is older than `CLOSE_GRACE_MS` at `now`, its webhook missed, and
 * `unknown` while one may still be on its way.
 */
export function closerOf(closers: unknown, pull: { number: number; closedAt: number | null }, now: number): "bot" | "person" | "unknown" {
  const kept = keptCloser(closers, pull);
  if (kept) return kept.bot ? "bot" : "person";
  return pull.closedAt !== null && now - pull.closedAt < CLOSE_GRACE_MS ? "unknown" : "person";
}

/**
 * The closer the `pull_request` webhook kept for this close of a pull request (`closers`), by the delivery's authenticated sender:
 * none when none is kept, or the one kept is from an earlier close, which says nothing of who closed it now.
 */
export function keptCloser(closers: unknown, pull: { number: number; closedAt: number | null }): { login: string; bot: boolean } | null {
  const kept = isMap(closers) ? closers[String(pull.number)] : undefined;
  if (!isMap(kept) || !(pull.closedAt === null || (typeof kept.at === "number" && kept.at >= pull.closedAt))) return null;
  return { login: typeof kept.login === "string" ? kept.login : "", bot: kept.bot === true };
}

/** Whether GitHub refused this document's pull request under an hour before `now`, by the connection's `unreadable`. */
export function pullRefusedLately(conn: { unreadable?: unknown }, docId: string, now: number): boolean {
  const at = isMap(conn.unreadable) ? conn.unreadable[pullKey(docId)] : undefined;
  return typeof at === "number" && now - at < PULL_REFUSED_MS;
}

/** UTF-8 bytes of `s` cut to at most `max`, never inside a character. */
function cutBytes(s: string, max: number): string {
  let out = "";
  let n = 0;
  for (const ch of s) {
    const b = Buffer.byteLength(ch);
    if (n + b > max) break;
    out += ch;
    n += b;
  }
  return out;
}

/** Strips a leading or trailing `-`, `.` or `/`, and a trailing `.lock`, until none is left. */
function trimmed(s: string): string {
  for (let was = ""; was !== s; ) {
    was = s;
    s = s.replace(/^[-./]+/, "").replace(/[-./]+$/, "");
    if (s.endsWith(".lock")) s = s.slice(0, -".lock".length);
  }
  return s;
}

/**
 * A stem as one part of a git ref, every rule git's `check-ref-format` has
 * for one met: NFC; each control character, space, `/`, `~ ^ : ? * [ \`,
 * `]` and `@{` a hyphen, and an `@` or a `#` a merge commit naming the
 * branch would mention or link by; runs of hyphens one; `..` a single dot; no leading
 * or trailing `-` or `.`, nor a trailing `.lock`; at most 100 bytes, never
 * cut inside a character. Nothing left, or `@` alone, is `document`.
 */
export function refSafe(stem: string): string {
  let s = String(stem ?? "").normalize("NFC");
  s = s.replace(/[\p{Cc} /~^:?*[\\\]]/gu, "-").replace(/@\{/g, "-").replace(/(?<![A-Za-z0-9])@|#(?=\d)/g, "-");
  s = s.replace(/-{2,}/g, "-");
  while (s.includes("..")) s = s.replace(/\.\.+/g, ".");
  s = trimmed(s);
  s = trimmed(cutBytes(s, STEM_BYTES));
  return s === "" || s === "@" ? "document" : s;
}

/**
 * The branch a document's pull request is on: `bikeshed/` and its stem made
 * ref-safe, or with `-2`, `-3`… up to `-20` when the name before is in
 * `taken`. Null past that: the document waits instead.
 */
export function branchName(stem: string, taken: ReadonlySet<string>): string | null {
  const name = `bikeshed/${refSafe(stem)}`;
  if (!taken.has(name)) return name;
  for (let n = 2; n <= BRANCH_SUFFIXES; n++) if (!taken.has(`${name}-${n}`)) return `${name}-${n}`;
  return null;
}

/**
 * A pull request's title: Bikeshed's copy of the file, `docs: ` before it where the branch writes conventional subjects. Plain text on
 * GitHub, and a commit's subject once it is squashed, so it is made `inert` (message.ts) as a commit's is.
 */
export function pullTitle(fileName: string, conventional: boolean): string {
  return inert(`${conventional ? "docs: " : ""}Bikeshed's copy of ${fileName}`);
}

/**
 * A name as a Markdown code span, so GitHub reads it as itself: never a mention (`@octocat-notes.md`), a link (`[x](y).md`) or
 * anything else, whatever a file or a branch is called. The fence is a run of backticks longer than any in the name, and a name that
 * starts or ends with a backtick, or starts and ends with a space, gets a space inside the fence at each end, which a reader drops
 * (CommonMark 6.1). A squash merge may write the body as a commit, which is not Markdown, so the name is made `inert` as well.
 */
export function codeSpan(raw: string): string {
  const name = inert(raw);
  const longest = Math.max(0, ...(name.match(/`+/g) ?? []).map((run) => run.length));
  const fence = "`".repeat(longest + 1);
  const pad = name.startsWith("`") || name.endsWith("`") || (name.startsWith(" ") && name.endsWith(" ") && name.trim() !== "") ? " " : "";
  return `${fence}${pad}${name}${pad}${fence}`;
}

/**
 * A pull request's body, in Markdown: why it is here, what merging and
 * closing each do, and, for a document changed on both sides that carries
 * edits not yet published in Bikeshed (`draft`), that closing drops them.
 * A `taken` one of a directory document, `folder` its directory, says the
 * folder there differs: merging makes Bikeshed's copy that folder, deleting
 * what the pull request deletes there, and closing keeps GitHub's (ruling
 * 5a-R33). Each name is a code span (`codeSpan`).
 */
export function pullBody(args: { fileName: string; branch: string; kind: "changed" | "taken"; draft: boolean; folder?: string }): string {
  const fileName = codeSpan(args.fileName);
  const branch = codeSpan(args.branch);
  if (args.kind === "taken" && args.folder !== undefined) {
    return [
      `${fileName} is new in Bikeshed, and ${branch} already has a folder with its name, ${codeSpan(args.folder)}, holding different files, so Bikeshed put its copy here instead of over that folder.`,
      "",
      "- **Merge** to make Bikeshed's copy that folder. The files this pull request deletes are deleted from it. What you merge becomes the next version in Bikeshed.",
      `- **Close** to keep the folder on ${branch} as it is. It becomes the document's next version in Bikeshed.`,
      "",
      `To keep both, rename the folder on ${branch}, then close this.`,
    ].join("\n");
  }
  if (args.kind === "taken") {
    return [
      `${fileName} is new in Bikeshed, and ${branch} has a file of the same name, so Bikeshed put its copy here instead of over it.`,
      "",
      "- **Merge** to make Bikeshed's copy the file. What you merge becomes the next version in Bikeshed.",
      `- **Close** to keep the file on ${branch}. It becomes the document's next version in Bikeshed.`,
      "",
      `To keep both, rename the file on ${branch}, then close this.`,
    ].join("\n");
  }
  return [
    `${fileName} changed in Bikeshed and on ${branch} since the two last agreed, so Bikeshed put its copy here instead of over yours.`,
    "",
    "- **Merge** to keep Bikeshed's changes. Resolve any conflicts here first: what you merge becomes the next version in Bikeshed.",
    `- **Close** to keep the copy on ${branch}. It becomes the next version in Bikeshed${args.draft ? ", and the edits it carries that weren't yet published in Bikeshed are dropped" : ""}.`,
    "",
    "Both copies stay in the history either way. New versions made in Bikeshed while this is open are added here.",
  ].join("\n");
}

/** What Bikeshed says on a pull request it closes itself, each name a code span. */
export function closingComment(fileName: string, why: "trash" | "stopped", branch: string): string {
  return why === "trash"
    ? `Bikeshed closed this: ${codeSpan(fileName)} is in the Trash in Bikeshed.`
    : `Bikeshed closed this: ${codeSpan(fileName)} no longer syncs with ${codeSpan(branch)}.`;
}
