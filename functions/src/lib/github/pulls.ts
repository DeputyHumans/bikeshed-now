// SPDX-License-Identifier: Apache-2.0
// The pulls step: each conflict a loop planned, carried in a pull request of Bikeshed's on a branch of its own, and each one Bikeshed no longer needs closed (SPEC §27).

/**
 * After the send settles a loop, under the same lease and pacing, each
 * conflict it planned (lib/github/outbound.ts) that no pull request carries
 * yet gets one, and each open one is carried further or closed, at most ten
 * opened or carried further a loop (`PULLS_PER_LOOP`), the rest asking for
 * the next with `dirty`.
 *
 * **What it carries** (call 3): the document's working copy, its current
 * version with a saved draft of that version laid over it, as publishing
 * the draft would assemble it, at the paths the send would write, and the
 * recorded paths it no longer has deleted. Its branch starts at the commit
 * its record agrees when GitHub's head descends from it, and otherwise,
 * and always for a document never sent, at the head. A working copy no
 * different from where its branch would start carries nothing: it waits
 * `editing`, and nothing is made on GitHub. A copy past one commit's
 * budgets (300 paths, 20 MiB inline, 200 MiB of blobs) waits
 * `changed-on-github`, and one whose draft lands as an AGENTS.md, CLAUDE.md
 * or GEMINI.md holding a credential is refused `credential`, never carried.
 * Only a draft whose bytes were read and laid over the page is carried, and
 * only then does the body say that closing drops it.
 *
 * **How** (call 4): the record's `pr` is written ahead of each request
 * that makes something, and the lease is checked before each one, every one
 * paced as the send's are. The branch `bikeshed/<stem>` is made at its
 * start, a name another branch has taking `-2`, `-3`…; then blobs, a tree on
 * the start's, the repository's visibility read live and every carried
 * document again, the commit, its write-ahead, the same reads again, and
 * the branch moved to it; then the pull request into the connected branch,
 * labelled `bikeshed` and the mapping owner's review asked for, both best
 * effort and owed (`owed`) until GitHub answers either way. A pass that dies
 * part way finds its branch at its start or at its commit, or its pull
 * request open, and goes on from there: never a second branch, commit or
 * pull request.
 *
 * **While it is open** (call 5): a working copy that changed since its pull
 * request last carried it (`paths`, `carried`) goes on the branch as one
 * commit on the branch's head as GitHub has it, never forced, so a person's
 * commits there stay: only the files Bikeshed changed since are written, and
 * those it gave up deleted, so a file a person changed there and Bikeshed
 * didn't stays theirs. Only the commit is written ahead, as `next`, and
 * what it carries once the branch has moved to it, when it becomes `head`;
 * a move that doesn't happen forgets it. A later pass that finds `next`
 * reads the branch: landed, the copy there is what it carried, which the
 * next commit puts right; never moved, it goes on the branch only while
 * every path it changed is what Bikeshed's copy needs (`landing`). A draft carried or let go of since
 * asks for the body to be said again. GitHub refusing any of it for good
 * leaves the pull request as it is, its document's copy not carried further
 * for an hour (`pull:<docId>`), and a copy past one commit's budgets waits
 * until it fits: while the pull request is open, its number is said.
 *
 * **Closed** (call 7): one whose document is in the Trash, or stops syncing,
 * withheld, refused, left alone by .bikeshedignore or moved out of the tree,
 * is read first, then closed with a comment saying why, its branch deleted
 * while Bikeshed's commit is still its head, and its `pr` let go of; the
 * document then stands as it would have with none. `closing`, written once
 * the comment is made, says it once however many passes GitHub's failures
 * take, and one a person closed or merged first is left for settling. GitHub
 * failing a close for now holds up that document alone. A mapping's removal,
 * or its connection's, closes its pull requests the same way first, waiting
 * for GitHub unless it can never be asked (`closeRemoved`, ruling 5a-R23). A
 * mapping this pass doesn't serve, paused say, has its pull requests left as
 * they are.
 *
 * **Refused**: GitHub refusing the branch, the tree, the commit, the move
 * or the pull request for good, or a read any of them needs, or every name
 * to `-20` in use, holds the document `changed-on-github` (or
 * `taken-on-github`, for one never sent), remembered as `pull:<docId>` so it
 * isn't asked again within the hour; its `pr` goes, and a branch that is
 * still its own is deleted. Each document's status says how it came out, a
 * pull request's number with it.
 */

import type { DocumentData } from "firebase-admin/firestore";
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { isPurged, isTrashed } from "../acl";
import { asDocId, docRef } from "../address";
import { kindOf } from "../folders";
import { credentialIn, isAgentInstructions } from "../credentials";
import { versionStoragePrefix } from "../storage";
import { GithubError, installationApi, type GithubApi } from "./client";
import { descendsFrom, Paused, readHead, readMappingTrees, type TreeEntry } from "./branch";
import { branchName, closingComment, closingPull, openPull as pullIsOpen, PULL_LABEL, pullBody, pullKey, pullRecordOf, pullRefusedLately, PULLS_PER_LOOP, pullTitle, type Owed, type PullRecord } from "./conflicts";
import { gitBlobSha, isUtf8Text } from "./gitsha";
import { rememberUnreadable } from "./ingest";
import { connectionRef, ours } from "./lease";
import { directoryOf } from "./layout";
import type { Plan, PlannedItem } from "./outbound";
import { addLabel, closePull, commentOn, createBranch, deleteBranch, findOpenPull, getPull, openPull, readCommit, requestReview, setPullBody } from "./pullio";
import { buildTree, checkedCommit, checkedMove, forgetBlobs, guard, HandOver, INLINE_FILE_BYTES, LeaseLost, MAX_INLINE_BYTES, pace, TreeFault, type TreeWrite } from "./commit";
import { conventional, MAX_COMMIT_BLOB_BYTES, MAX_PATHS, pageOfVersion, patchConnection, Reader, recordOf, repoRoute, visibilityBlocks, type Gathered, type Send, type SendPass } from "./send";

const DELETE = FieldValue.delete();
const byString = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
const baseName = (p: string) => p.slice(p.lastIndexOf("/") + 1);
const refused = (error: unknown): error is GithubError => error instanceof GithubError && error.permanent;
/** GitHub refusing for good anything a pull request needs, a read of the branch or of a tree included: that document's alone. */
const lasting = (error: unknown): boolean => refused(error) || error instanceof Paused;
const missing = (error: unknown) => (error as { code?: unknown } | null)?.code === 404;
/** GitHub asking Bikeshed to wait: a 429, or a transient refusal naming how long. */
const rateLimited = (error: unknown): boolean => error instanceof GithubError && !error.permanent && (error.status === 429 || error.retryAfter !== undefined);
const millisOf = (v: unknown): number | null => {
  const ms = (v as { toMillis?: () => number } | null | undefined)?.toMillis?.();
  return typeof ms === "number" && Number.isFinite(ms) ? ms : null;
};
const sameMap = (a: Record<string, string>, b: Record<string, string>) => {
  const ka = Object.keys(a);
  return ka.length === Object.keys(b).length && ka.every((k) => Object.hasOwn(b, k) && b[k] === a[k]);
};
const sorted = (m: Iterable<[string, string]>) => Object.fromEntries([...m].sort(([a], [b]) => byString(a, b)));

/** What one document's pull request came to: its number, a hold or refusal in its place, closed, nothing yet, or the loop stopped for now. */
type Carried =
  | { opened: number; wrote: boolean }
  | { stands: { state: "held" | "refused"; reason: string; detail?: string[] }; wrote: boolean }
  | { closed: true; wrote: true }
  | { skip: true; wrote: boolean }
  | { stop: true };

/** What a request about one pull request needs: the pass, GitHub as the App, the repository, and the connected branch's name. */
interface Gh {
  p: SendPass;
  api: GithubApi;
  repoId: number | string;
  branch: string;
}

/** Where a record for a document never sent goes: its mapping's root and the path the plan has for it. */
type Place = Pick<PlannedItem, "root" | "path">;

/** One loop's pulls step: what it reads once and shares across its conflicts. */
interface Run {
  s: Send;
  g: Gathered;
  gh: Gh;
  api: GithubApi;
  repo: string;
  reader: Reader;
  /**
   * The connected branch's head after the send: its own commit, when it made one. `where` holds the head the loop read, with that
   * head's tree and its entries under the mappings, read before any commit of the send's, which never touches a conflict's paths.
   */
  head: string;
  where: NonNullable<Send["planned"]>;
  /**
   * Every git SHA the branch holds under the mappings, and every blob a commit of this loop uploaded since (lib/github/commit.ts
   * `buildTree`): a blob GitHub has, named in a tree rather than sent, and counted for nothing against a commit's budgets.
   */
  onGithub: Set<string>;
  /** Each branch a record's pull request names, and each found in use this loop. */
  taken: Set<string>;
  /** Whether the branch writes conventional subjects, asked once a loop. */
  prefix?: boolean;
}

/** A live document as the send gathered it. */
type Live = NonNullable<ReturnType<Gathered["live"]["get"]>>;

/** What one document's pull request needs this loop. */
interface Todo {
  docId: string;
  planned: PlannedItem;
  /** `open` a pull request, or go on opening one; `keep` an open one carried; `close` one the document no longer needs. */
  act: "open" | "keep" | "close";
  pr?: PullRecord;
}

/**
 * Open, carry further or close each pull request of Bikeshed's the loop's plan calls for (see the top of this file), saying what
 * came of each in the plan's items, which the send's statuses, attention lists and commit status then read. It runs as the send
 * settles a loop, its records written and its statuses not yet (`Send.pulls`), so each document's status is written once a loop.
 */
export async function runPulls(s: Send, g: Gathered, plan: Plan): Promise<{ wait?: GithubError }> {
  const where = s.planned;
  if (!where) throw new Error("the pulls step runs after a send that settled");
  const { p, conn } = s;
  const todo: Todo[] = [];
  for (const [docId, planned] of Object.entries(plan.items)) {
    const rec = g.records.get(docId);
    // A record of a mapping this pass doesn't serve, a paused one's say, is left as it is, its pull request with it.
    const served = rec !== undefined && g.roots.has(rec.root);
    const pr = rec && pullIsOpen(rec.pr) ? rec.pr : undefined;
    // A close a pass began and didn't finish is finished first, whatever its document is now.
    if (served && closingPull(rec.pr)) todo.push({ docId, planned, act: "close", pr: rec.pr });
    else if (planned.state === "conflict" && planned.pull !== undefined) todo.push({ docId, planned, act: pr?.number !== undefined ? "keep" : "open", ...(pr ? { pr } : {}) });
    // Open while its document no longer stands in a conflict: in the Trash, or no longer syncing.
    else if (pr && served) todo.push({ docId, planned, act: "close", pr });
  }
  if (todo.length === 0) return {};
  todo.sort((x, y) => byString(x.planned.path, y.planned.path) || byString(x.docId, y.docId));
  const api = installationApi(Number(conn.installationId), Number(conn.repoId));
  const run: Run = {
    s,
    g,
    gh: { p, api, repoId: conn.repoId, branch: String(conn.branch) },
    api,
    repo: repoRoute(conn),
    reader: new Reader(s.bucket),
    head: where.commit ?? where.head,
    where,
    onGithub: new Set([...where.github.values()].map((e) => e.sha)),
    taken: new Set([...g.records.values()].flatMap((r) => (r.pr ? [r.pr.branch] : []))),
  };
  let made = 0;
  /** A wait GitHub asked for: nothing more is asked of it, and the send keeps the wait once its statuses are written. */
  let wait: GithubError | undefined;
  for (const { docId, planned, act, pr } of todo) {
    // At most ten opened or carried further a loop; and nothing starts once the pass's deadline has come. The rest wait for the next.
    if (made >= PULLS_PER_LOOP || (p.worked && p.now() >= p.deadline)) {
      if (!(await patchConnection(p, { dirty: true }))) throw new LeaseLost();
      break;
    }
    let got: Carried;
    try {
      if (act === "open") got = await carry(run, docId, planned);
      else if (act === "keep") got = await keep(run, docId, planned, pr!);
      else got = await close(run, docId, planned, pr!);
    } catch (error) {
      if (rateLimited(error)) {
        wait = error as GithubError;
        break;
      }
      if (act === "close") {
        // GitHub failing a close for now holds up that document alone: a later pass goes on from where it got to, never saying it
        // twice, and the rest of the step and the settle go on now. A close refuses nothing.
        if (!(error instanceof GithubError) || error.permanent) throw error;
        console.warn(`[github] a pull request's close waits: ${p.connId} ${error.status}`);
        continue;
      }
      // GitHub refusing anything of it for good, a read included, is its pull request's refusal, never the connection's pause. One
      // not opened yet lets go of whatever its record has written ahead, and a branch still its own is deleted; an open one stays
      // as it is, carried no further for the hour.
      if (!lasting(error)) throw error;
      if (act === "open") {
        const now = recordOf((await connectionRef(p.db, p.connId).collection("items").doc(docId).get()).data())?.pr;
        got = await refuse(run, docId, planned, now, true);
      } else got = await holdOn(run, docId, pr!);
    }
    // While its pull request is open, the document says its number, whatever stopped this loop's update.
    if (act === "keep" && !("stands" in got)) planned.pr = pr!.number;
    if ("stop" in got) break;
    if (got.wrote) {
      if (act !== "close") made += 1;
      p.worked = true;
    }
    if ("opened" in got) planned.pr = got.opened;
    else if ("stands" in got) {
      const { pull: _pull, pr: _pr, reason: _reason, detail: _detail, ...rest } = planned;
      plan.items[docId] = { ...rest, state: got.stands.state, reason: got.stands.reason as PlannedItem["reason"], ...(got.stands.detail && got.stands.detail.length > 0 ? { detail: got.stands.detail } : {}) };
    }
  }
  return wait ? { wait } : {};
}

/**
 * A request that makes something on GitHub: paced as the send's are, at least a second after the last ended and never past the hard
 * stop, the lease checked just before it.
 */
async function paced<T>(p: SendPass, bytes: number, call: () => Promise<T>): Promise<T> {
  await pace(p, bytes);
  await guard(p);
  try {
    return await call();
  } finally {
    p.lastPostAt = p.now();
  }
}

/**
 * Write a document's `pr` ahead of a request, or with `next` null let it go, under the lease and only while its record still holds
 * `expect`, or whatever it holds (`any`): a record changed since leaves the document for the next loop. A document never sent gets a
 * record for it alone, naming no file, at `at`; one let go of with nothing else in it goes.
 */
async function keepPr(p: SendPass, docId: string, at: Place, expect: PullRecord | undefined | "any", next: PullRecord | null): Promise<boolean> {
  const connRef = connectionRef(p.db, p.connId);
  const ref = connRef.collection("items").doc(docId);
  const same = (a: PullRecord | undefined, b: PullRecord | undefined) =>
    a?.branch === b?.branch && a?.base === b?.base && a?.head === b?.head && a?.next === b?.next && a?.number === b?.number && a?.kind === b?.kind;
  const kept = await p.db.runTransaction(async (tx) => {
    const c = await tx.get(connRef);
    if (!c.exists || !ours(p, c.data()?.lease)) return "lost" as const;
    const snap = await tx.get(ref);
    const had = recordOf(snap.data());
    if (expect !== "any" && !same(had?.pr, expect)) return "moved" as const;
    if (next !== null && !had) tx.set(ref, { root: at.root, path: at.path, paths: {}, version: null, gitOf: {}, pr: next });
    else if (next !== null) tx.update(ref, { pr: next });
    else if (had && Object.keys(had.paths).length === 0 && had.version === null) tx.delete(ref);
    else if (had) tx.update(ref, { pr: DELETE });
    return "kept" as const;
  });
  if (kept === "lost") throw new LeaseLost();
  return kept === "kept";
}

/** A draft of the version the document is at now, which the working copy holds; none for a draft of an older one. */
function draftOf(data: DocumentData): { storagePrefix: string } | undefined {
  const d = data.draft as { baseVersion?: unknown; storagePrefix?: unknown } | null | undefined;
  return d && typeof d.storagePrefix === "string" && d.storagePrefix !== "" && d.baseVersion === data.currentVersion ? { storagePrefix: d.storagePrefix } : undefined;
}

/**
 * The stem a branch is named from: the document's file name without its extension, which is also a directory document's directory,
 * or a template's or design's directory, its name as it is (lib/github/layout.ts `directoryOf`). Its name in Bikeshed, wherever its
 * record has it, so one renamed or moved in Bikeshed is named as it goes now.
 */
function stemOf(data: DocumentData, fileName: string): string {
  return directoryOf(kindOf(data), fileName);
}

/** The name a pull request says a document by: its file name, or the last part of its path when it has none. */
const fileNameOf = (data: DocumentData | undefined, path: string): string => (typeof data?.fileName === "string" && data.fileName !== "" ? data.fileName : baseName(path));

/** A document's working copy (call 3), as one pass reads it. */
interface Copy {
  /** Each path it would write, with its git SHA. */
  files: Map<string, string>;
  /** The bytes read for it that the version's own sources don't hold: a draft's page. */
  inHand: Map<string, Buffer>;
  /** A draft of its current version, whether or not its bytes could be read. */
  draft?: { storagePrefix: string };
  /** The draft's storage prefix when its page was read and laid over the version's: only then does the copy carry it. */
  laid?: string;
  /** A path it would write as an AGENTS.md, CLAUDE.md or GEMINI.md holding a credential: never carried. */
  credential?: string;
}

/**
 * The working copy: what the send would write (`pull.files`), with a draft of the current version laid over the page it holds, as
 * publishing the draft would assemble it. A draft whose page Storage doesn't have is laid over nothing, and carried by nothing.
 * Judged by where it lands, as the send judges every file: the version's files were read for a credential already, the draft's page now.
 */
async function workingCopy(run: Run, docId: string, live: Live, data: DocumentData, pull: NonNullable<PlannedItem["pull"]>): Promise<Copy> {
  const files = new Map(Object.entries(pull.files));
  const inHand = new Map<string, Buffer>();
  const draft = draftOf(data);
  let laid: string | undefined;
  if (draft && files.has(live.page)) {
    try {
      const bytes = await run.reader.bytes(`${versionStoragePrefix(asDocId(docId), "draft", draft)}/${pageOfVersion(live.version)}`);
      inHand.set(live.page, bytes);
      files.set(live.page, gitBlobSha(bytes));
      laid = draft.storagePrefix;
    } catch (error) {
      if (!missing(error)) throw error;
    }
  }
  const credential = [...inHand].find(([path, bytes]) => isAgentInstructions(path) && credentialIn(bytes.toString("utf8")))?.[0];
  return { files, inHand, ...(draft ? { draft } : {}), ...(laid !== undefined ? { laid } : {}), ...(credential !== undefined ? { credential } : {}) };
}

/** What a working copy carries, as its record says it: the version, and the draft laid over it, when one was. */
const carriedOf = (data: DocumentData, copy: Copy): NonNullable<PullRecord["carried"]> => ({ version: String(data.currentVersion), ...(copy.laid !== undefined ? { draft: copy.laid } : {}) });

/** Whether one commit of `puts` and `dels` is past the send's per-commit budgets, a file GitHub has already counting for nothing. */
function overBudget(run: Run, live: Live, inHand: ReadonlyMap<string, Buffer>, puts: [string, string][], dels: string[]): boolean {
  const sizeOf = (path: string) => inHand.get(path)?.length ?? live.sources.get(path)?.size ?? 0;
  const textOf = (path: string) => (inHand.has(path) ? isUtf8Text(inHand.get(path)!) : live.sources.get(path)?.text === true);
  let inline = 0;
  let blobs = 0;
  for (const [path, sha] of puts) {
    if (run.onGithub.has(sha)) continue;
    if (textOf(path) && sizeOf(path) <= INLINE_FILE_BYTES) inline += sizeOf(path);
    else blobs += sizeOf(path);
  }
  return puts.length + dels.length > MAX_PATHS || inline > MAX_INLINE_BYTES || blobs > MAX_COMMIT_BLOB_BYTES;
}

/** The entries beneath a mapping's path in the tree of `tree`, read whole. */
async function entriesAt(run: Run, tree: string, mappingPath: string): Promise<ReadonlyMap<string, TreeEntry>> {
  return new Map([...(await readMappingTrees(run.api, run.s.conn.repoId, tree, [mappingPath])).values()].flatMap((v) => [...v.entries]));
}

/** Carry one conflict in a pull request, or say why it waits (see the top of this file). */
async function carry(run: Run, docId: string, planned: PlannedItem): Promise<Carried> {
  const { s, g, api } = run;
  const { p, conn } = s;
  const live = g.live.get(docId);
  const data = g.listed.get(docId);
  const rec = g.records.get(docId);
  const pull = planned.pull!;
  // Only a conflict of a document laid out this loop is carried; one whose pull request was seen closed waits to be settled.
  if (!live || !data || (rec?.pr && !pullIsOpen(rec.pr))) return { skip: true, wrote: false };
  const resume = rec?.pr;
  const fileName = fileNameOf(data, planned.path);
  const held = (wrote: boolean): Carried => ({ stands: { state: "held", reason: planned.reason ?? "changed-on-github", ...(planned.detail ? { detail: planned.detail } : {}) }, wrote });

  const copy = await workingCopy(run, docId, live, data, pull);
  if (copy.credential !== undefined) {
    // Never carried: whatever was written ahead for it goes, and a branch still its own with it.
    if (resume) await drop(run.gh, docId, planned, resume, true);
    return { stands: { state: "refused", reason: "credential", detail: [copy.credential] }, wrote: false };
  }

  // Where its branch starts: what its record agrees, while GitHub's head descends from it; otherwise, and for one never sent, the head.
  const repoId = conn.repoId;
  let base: string;
  if (resume) base = resume.base;
  else if (pull.kind === "changed" && rec?.commit !== undefined && (rec.commit === run.head || (await descendsFrom(api, repoId, rec.commit, run.head)))) base = rec.commit;
  else base = run.head;
  const atHead = base === run.where.head || base === run.where.commit;
  const start = base === run.where.head ? { sha: base, tree: run.where.tree } : await readCommit(api, repoId, base);
  if (!start) {
    // A commit GitHub no longer has: the pull request starts again from the head next loop.
    if (resume) await drop(run.gh, docId, planned, resume, false);
    if (!(await patchConnection(p, { dirty: true }))) throw new LeaseLost();
    return { skip: true, wrote: false };
  }
  const mappingPath = g.roots.get(planned.root) ?? "";
  const entries: ReadonlyMap<string, TreeEntry> = atHead ? run.where.github : await entriesAt(run, start.tree, mappingPath);
  const puts = [...copy.files].filter(([path, sha]) => entries.get(path)?.sha !== sha).sort(([a], [b]) => byString(a, b));
  const dels = pull.drop.filter((path) => entries.has(path)).sort(byString);
  if (!resume?.head && puts.length === 0 && dels.length === 0) {
    // Nothing to carry: with a draft, it waits for the draft to go, as an edit in Bikeshed does; with none, a version that sends
    // nothing new (a loose page letting go of a file it wrote, say), as it would have waited without a pull request.
    if (resume) await drop(run.gh, docId, planned, resume, true);
    if (!copy.draft) return held(resume !== undefined);
    return { stands: { state: "held", reason: "editing", ...(planned.detail ? { detail: planned.detail } : {}) }, wrote: resume !== undefined };
  }

  // One commit's budgets, as the send's.
  if (!resume?.head && overBudget(run, live, copy.inHand, puts, dels)) {
    if (resume) await drop(run.gh, docId, planned, resume, true);
    return held(resume !== undefined);
  }

  // Its branch, written ahead, and made at its start: a name in use by a branch not its own takes the next.
  const stem = stemOf(data, fileName);
  let pr: PullRecord;
  if (resume) pr = resume;
  else {
    const name = branchName(stem, run.taken);
    if (name === null) return refuse(run, docId, planned, undefined, false);
    pr = { branch: name, base, kind: pull.kind, at: Timestamp.fromMillis(p.now()) };
    if (!(await keepPr(p, docId, planned, undefined, pr))) return { skip: true, wrote: false };
    run.taken.add(name);
  }
  if (pr.head === undefined) {
    for (;;) {
      let got: "made" | "exists";
      try {
        got = await paced(p, 256, () => createBranch(api, repoId, pr.branch, pr.base));
      } catch (error) {
        if (!refused(error)) throw error;
        return refuse(run, docId, planned, pr, false);
      }
      if (got === "made") break;
      // Its own, made before a pass stopped, which its write-ahead names: it goes on from there, still at its start.
      if (resume?.branch === pr.branch && (await readHead(api, repoId, pr.branch))?.sha === pr.base) break;
      run.taken.add(pr.branch);
      const name = branchName(stem, run.taken);
      if (name === null) return refuse(run, docId, planned, pr, false);
      const next = { ...pr, branch: name, at: Timestamp.fromMillis(p.now()) };
      if (!(await keepPr(p, docId, planned, pr, next))) return { skip: true, wrote: true };
      run.taken.add(name);
      pr = next;
    }
    const built = await commitOn(run, docId, planned, pr, pr, start, entries, puts, dels, copy.inHand, fileName, { ...pr, paths: sorted(copy.files), carried: carriedOf(data, copy) });
    if (!("pr" in built)) return built;
    pr = built.pr;
  } else {
    // Its commit is made: the branch is moved to it, unless a pass did so before it stopped.
    const there = await readHead(api, repoId, pr.branch);
    if (there?.sha !== pr.head) {
      if (there?.sha !== pr.base) {
        // Gone, or moved by somebody else: it starts again next loop, and a branch not its own is left as it is.
        await drop(run.gh, docId, planned, pr, false);
        if (!(await patchConnection(p, { dirty: true }))) throw new LeaseLost();
        return { skip: true, wrote: false };
      }
      const moved = await moveBranch(run, docId, planned, pr);
      if (moved !== "moved") return moved;
    }
  }

  // The pull request: one already open for the branch, made before a pass stopped, is that one.
  const base_ = String(conn.branch);
  let number: number;
  const owner = String(conn.repoFullName ?? "").split("/")[0];
  const open = resume?.head !== undefined ? await findOpenPull(api, repoId, owner, pr.branch) : null;
  if (open) number = open.number;
  else {
    run.prefix ??= await conventional(s, api, run.repo, base_);
    const title = pullTitle(fileName, run.prefix);
    const body = pullBody({ fileName, branch: base_, kind: pr.kind, draft: pr.carried?.draft !== undefined });
    try {
      number = (await paced(p, Buffer.byteLength(title) + Buffer.byteLength(body) + 256, () => openPull(api, repoId, { title, head: pr.branch, base: base_, body }))).number;
    } catch (error) {
      if (!refused(error)) throw error;
      return refuse(run, docId, planned, pr, true);
    }
  }
  // Its label and the review asked for are owed from here: best effort, each asked again on a later pass until GitHub answers.
  const numbered: PullRecord = { ...pr, number, owed: ["label", "review"] };
  if (!(await keepPr(p, docId, planned, pr, numbered))) return { skip: true, wrote: true };
  await payOwed(run, docId, planned, numbered, fileName);
  return { opened: number, wrote: true };
}

/**
 * An open pull request: the working copy carried further when it changed since the pull request last carried it, and what it still
 * owes asked again. A draft that would land as an AGENTS.md holding a credential refuses the document, which no longer syncs, so its
 * pull request is closed.
 */
async function keep(run: Run, docId: string, planned: PlannedItem, pr: PullRecord): Promise<Carried> {
  const { s, g } = run;
  const { p, conn } = s;
  const number = pr.number!;
  const live = g.live.get(docId);
  const data = g.listed.get(docId);
  if (!live || !data) return { opened: number, wrote: false };
  const fileName = fileNameOf(data, planned.path);
  const copy = await workingCopy(run, docId, live, data, planned.pull!);
  if (copy.credential !== undefined) {
    await closeOne(run.gh, docId, planned, pr, "stopped", fileName);
    return { stands: { state: "refused", reason: "credential", detail: [copy.credential] }, wrote: true };
  }
  const files = sorted(copy.files);
  const carried = carriedOf(data, copy);
  let now = pr;
  let wrote = false;
  // A commit written ahead whose fate the record doesn't know (`next`) is read from the branch, whatever the copy is.
  const same = pr.next === undefined && sameMap(files, pr.paths ?? {}) && pr.carried?.version === carried.version && pr.carried?.draft === carried.draft;
  // GitHub refused to carry it further within the hour: the pull request stays as it is meanwhile.
  if (!same && !pullRefusedLately(conn, docId, p.now())) {
    const got = await carryOn(run, docId, planned, pr, live, copy, files, carried, fileName);
    if (!("pr" in got)) return got;
    now = got.pr;
    wrote = got.wrote;
  }
  await payOwed(run, docId, planned, now, fileName);
  return { opened: number, wrote };
}

/**
 * Carry a working copy that changed since its open pull request last carried it (call 5): onto its branch as GitHub has it now, as
 * one commit on the branch's head, never forced, writing only the files Bikeshed changed since and deleting those it gave up, so a
 * person's commits there stay, and a file a person changed that Bikeshed didn't stays theirs. A copy whose files the branch holds
 * already is recorded as carried, with no commit. A draft carried or let go of since asks for the body to be said again.
 */
async function carryOn(
  run: Run,
  docId: string,
  planned: PlannedItem,
  pr: PullRecord,
  live: Live,
  copy: Copy,
  files: Record<string, string>,
  carried: NonNullable<PullRecord["carried"]>,
  fileName: string,
): Promise<{ pr: PullRecord; wrote: boolean } | Carried> {
  const { s, g, api } = run;
  const { p, conn } = s;
  const repoId = conn.repoId;
  const owed = (pr.carried?.draft !== undefined) !== (carried.draft !== undefined) ? [...new Set<Owed>([...(pr.owed ?? []), "body"])] : pr.owed;
  /** `from`, carrying the copy: no commit written ahead, and the body owed when the draft it carries changed. */
  const settled = (from: PullRecord): PullRecord => {
    const { owed: _owed, next: _next, ...rest } = from;
    return { ...rest, paths: files, carried, ...(owed && owed.length > 0 ? { owed } : {}) };
  };
  /** The record says it carries the copy, the branch holding it already. */
  const recorded = async (base: PullRecord): Promise<{ pr: PullRecord; wrote: boolean } | Carried> => {
    const next = settled(base);
    return (await keepPr(p, docId, planned, pr, next)) ? { pr: next, wrote: false } : { skip: true, wrote: false };
  };
  if (pr.next === undefined && sameMap(files, pr.paths ?? {})) return recorded(pr);

  // Where the branch is now: a person's commits on it stay, and Bikeshed's goes on top of them.
  const there = await readHead(api, repoId, pr.branch);
  // Gone: GitHub closed its pull request with it, which settling reads; nothing is made again here.
  if (!there) return { skip: true, wrote: false };
  const mappingPath = g.roots.get(planned.root) ?? "";
  // What Bikeshed's copy on the branch is: what the record says it carried, or, for a commit written ahead, what that came to.
  let base: PullRecord = pr;
  let on = there;
  let entries: ReadonlyMap<string, TreeEntry> | undefined;
  if (pr.next !== undefined) {
    const landed = await landing(run, docId, planned, pr, there, files, mappingPath);
    if (!("base" in landed)) return landed;
    ({ base, on } = landed);
    entries = landed.entries;
  }
  const was = base.paths ?? {};
  if (sameMap(files, was)) return recorded(base);
  entries ??= await entriesAt(run, on.tree, mappingPath);
  // What Bikeshed changed since it last carried the copy, and only that, where the branch doesn't hold it already.
  const puts = Object.entries(files).filter(([path, sha]) => was[path] !== sha && entries.get(path)?.sha !== sha);
  const dels = Object.keys(was).filter((path) => !Object.hasOwn(files, path) && entries.has(path)).sort(byString);
  if (puts.length === 0 && dels.length === 0) return recorded(base);
  if (overBudget(run, live, copy.inHand, puts, dels)) {
    // Past one commit's budgets: the pull request stays as it is, and the document in it, its number said, until the copy fits.
    console.warn(`[github] a pull request's copy is past one commit's budgets: ${p.connId}`);
    return { opened: pr.number!, wrote: false };
  }
  return commitOn(run, docId, planned, pr, base, on, entries, puts, dels, copy.inHand, fileName, settled(base));
}

/**
 * What a commit written ahead for an open pull request (`pr.next`) came to, read from the branch (`there`):
 * - on the branch, at its head or beneath a person's pushes since, a pass having stopped before its record caught up: Bikeshed's
 *   copy there is what the record says it carried with what that commit changed beneath the mapping;
 * - never moved, the branch still at its parent: moved there now only while every path it changed is what Bikeshed's copy needs, a
 *   file at the copy's SHA or a path the copy gave up, so nothing Bikeshed no longer has reaches the branch;
 * - otherwise left aside, never on the branch.
 * Answers the record as it then stands, without `next`, with the branch's head and its entries beneath the mapping when they were
 * read, or what stopped it.
 */
async function landing(
  run: Run,
  docId: string,
  planned: PlannedItem,
  pr: PullRecord,
  there: { sha: string; tree: string },
  files: Record<string, string>,
  mappingPath: string,
): Promise<{ base: PullRecord; on: { sha: string; tree: string }; entries?: ReadonlyMap<string, TreeEntry> } | Carried> {
  const { api, s } = run;
  const repoId = s.conn.repoId;
  const { next, ...rest } = pr;
  const aside = { base: rest, on: there };
  const mine = await readCommit(api, repoId, next!);
  const parent = mine?.parents[0];
  if (!mine || parent === undefined) return aside;
  const landed = there.sha === mine.sha || (there.sha !== parent && (await descendsFrom(api, repoId, mine.sha, there.sha)));
  if (!landed && there.sha !== parent) return aside;
  // What it changed beneath the mapping: each path whose entry differs from its parent's.
  const made = await entriesAt(run, mine.tree, mappingPath);
  const parentTree = parent === there.sha ? there.tree : (await readCommit(api, repoId, parent))?.tree;
  if (parentTree === undefined) return aside;
  const before = await entriesAt(run, parentTree, mappingPath);
  const changed = [...new Set([...made.keys(), ...before.keys()])].filter((path) => made.get(path)?.sha !== before.get(path)?.sha);
  const carriedThere = { ...(rest.paths ?? {}) };
  for (const path of changed) {
    if (made.has(path)) carriedThere[path] = made.get(path)!.sha;
    else delete carriedThere[path];
  }
  const after: PullRecord = { ...rest, head: mine.sha, paths: sorted(Object.entries(carriedThere)) };
  if (landed) return { base: after, on: there, ...(there.sha === mine.sha ? { entries: made } : {}) };
  const was = rest.paths ?? {};
  const exact = changed.every((path) => (made.has(path) ? files[path] === made.get(path)!.sha : Object.hasOwn(was, path) && !Object.hasOwn(files, path)));
  if (!exact) return aside;
  const moved = await moveOn(run, docId, planned, pr, there.sha, mine.sha);
  if (moved !== "moved") return moved;
  return { base: after, on: { sha: mine.sha, tree: mine.tree }, entries: made };
}

/**
 * The commit a pull request carries, on `on`, made as the send makes its own (lib/github/commit.ts): the tree, the commit read live
 * first, its write-ahead, and the branch moved to it read live again. Before its pull request is open, the commit is written ahead
 * with all `then` says it carries, which the opening goes on from; once open, only as `next`, and the rest once the branch has
 * moved to it, so a pass that stops between reads the branch to learn what it came to (`landing`). `held` is the record as it is,
 * and `pr` the one the commit builds on. A refusal for good is the document's: one not opened yet lets go of its branch, and an
 * open one stays as it is.
 */
async function commitOn(
  run: Run,
  docId: string,
  planned: PlannedItem,
  held: PullRecord,
  pr: PullRecord,
  on: { sha: string; tree: string },
  entries: ReadonlyMap<string, TreeEntry>,
  puts: [string, string][],
  dels: string[],
  inHand: ReadonlyMap<string, Buffer>,
  fileName: string,
  then: PullRecord,
): Promise<{ pr: PullRecord; wrote: true } | Carried> {
  const { s, g, api, repo } = run;
  const { p } = s;
  const open = pr.number !== undefined;
  const live = g.live.get(docId)!;
  const modeOf = (path: string) => (entries.get(path)?.mode === "100755" ? "100755" : "100644");
  const writes: TreeWrite[] = [
    ...dels.map((path): TreeWrite => ({ path, gitSha: null, mode: modeOf(path) })),
    ...puts.map(([path, sha]): TreeWrite => {
      const src = live.sources.get(path);
      return { path, gitSha: sha, mode: modeOf(path), bytes: async () => inHand.get(path) ?? (src ? await run.reader.bytes(src.key) : undefined) };
    }),
  ];
  const blocks = () => visibilityBlocks(s, api, repo, new Set([planned.root]), [docId], g.placed);
  try {
    // Each blob it uploads joins the loop's `onGithub`, so a later conflict's commit names it rather than sending it again.
    const built = await buildTree(p, api, repo, on.tree, writes, run.onGithub);
    // GitHub may no longer hold a blob remembered for it: forgotten, they go again next loop.
    if (built === "forgotten") return { stop: true };
    const message = pullTitle(fileName, (run.prefix ??= await conventional(s, api, repo, String(s.conn.branch))));
    const commit = await checkedCommit(p, api, repo, { message, tree: built.tree, parents: [on.sha] }, blocks);
    if (commit === null) return { stop: true };
    // An open pull request's commit is written ahead as `next`, `head` staying the branch's; one not opened yet with all it carries.
    const ahead: PullRecord = open ? { ...pr, next: commit } : { ...then, head: commit };
    if (!(await keepPr(p, docId, planned, held, ahead))) return { skip: true, wrote: true };
    const moved = open ? await moveOn(run, docId, planned, ahead, on.sha, commit) : await moveBranch(run, docId, planned, ahead);
    if (moved !== "moved") {
      // The branch never moved to it: the record no longer names it, so no later pass, nor a close, takes it for Bikeshed's.
      if (open) await keepPr(p, docId, planned, ahead, pr);
      return moved;
    }
    let done = ahead;
    if (open) {
      done = { ...then, head: commit };
      if (!(await keepPr(p, docId, planned, ahead, done))) return { skip: true, wrote: true };
    }
    await forgetBlobs(p, [...built.usedRemembered.keys(), ...built.uploaded]);
    return { pr: done, wrote: true };
  } catch (error) {
    // Bikeshed's bytes moved on since the loop read them: the next loop carries what is there then.
    if (error instanceof TreeFault && error.reason !== "blob-sha") return { skip: true, wrote: true };
    if (error instanceof TreeFault || (error instanceof Paused && error.reason === "write-refused")) return open ? holdOn(run, docId, held) : refuse(run, docId, planned, pr, true);
    throw error;
  }
}

/** Move a branch not opened yet to the commit its `pr` names, read live just before, as the send moves its own (lib/github/commit.ts). */
async function moveBranch(run: Run, docId: string, planned: PlannedItem, pr: PullRecord): Promise<"moved" | Carried> {
  const { s, api, repo, g } = run;
  const moved = await checkedMove(s.p, api, s.conn.repoId, repo, pr.branch, pr.head!, () => visibilityBlocks(s, api, repo, new Set([planned.root]), [docId], g.placed));
  if (moved === "blocked") return { stop: true };
  if (moved !== "moved") return refuse(run, docId, planned, pr, moved.refused?.sha === pr.base);
  return "moved";
}

/**
 * Move an open pull request's branch from `from` to `commit`, forward only and read live just before (lib/github/commit.ts). Moved
 * meanwhile, by a person's push, or gone: the next loop builds on what is there. Still at `from`, GitHub refusing the move for good:
 * the document's refusal, its pull request left as it is.
 */
async function moveOn(run: Run, docId: string, planned: PlannedItem, pr: PullRecord, from: string, commit: string): Promise<"moved" | Carried> {
  const { s, api, repo, g } = run;
  const moved = await checkedMove(s.p, api, s.conn.repoId, repo, pr.branch, commit, () => visibilityBlocks(s, api, repo, new Set([planned.root]), [docId], g.placed));
  if (moved === "blocked") return { stop: true };
  if (moved === "moved") return "moved";
  if (moved.refused?.sha !== from) {
    if (!(await patchConnection(s.p, { dirty: true }))) throw new LeaseLost();
    return { skip: true, wrote: true };
  }
  return holdOn(run, docId, pr);
}

/**
 * GitHub refused this document's pull request, or every name for its branch is in use: it is remembered for an hour, whatever `pr`
 * its record holds goes, a branch still its own (`ours`) is deleted, and it waits as it would have without one.
 */
async function refuse(run: Run, docId: string, planned: PlannedItem, pr: PullRecord | undefined, ours_: boolean): Promise<Carried> {
  await rememberUnreadable(run.s.p, [pullKey(docId)]);
  if (pr) await drop(run.gh, docId, planned, pr, ours_);
  else await keepPr(run.s.p, docId, planned, "any", null);
  console.warn(`[github] pull request refused: ${run.s.p.connId}`);
  return { stands: { state: "held", reason: planned.reason ?? "changed-on-github", ...(planned.detail ? { detail: planned.detail } : {}) }, wrote: true };
}

/**
 * GitHub refused for good what carrying an open pull request further needs: remembered for an hour, in which its copy is carried no
 * further, and the pull request stays open as it is, for a person to merge or close.
 */
async function holdOn(run: Run, docId: string, pr: PullRecord): Promise<Carried> {
  await rememberUnreadable(run.s.p, [pullKey(docId)]);
  console.warn(`[github] pull request not carried further: ${run.s.p.connId}`);
  return { opened: pr.number!, wrote: true };
}

/**
 * Delete `pr`'s branch while it is still Bikeshed's own, its head one of `heads`: a branch a person pushed to stays. A branch GitHub
 * won't show or delete is left as it is. Whether it was deleted.
 */
async function deleteOwn(gh: Gh, pr: PullRecord, heads: (string | undefined)[]): Promise<boolean> {
  let there: { sha: string } | null;
  try {
    there = await readHead(gh.api, gh.repoId, pr.branch);
  } catch (error) {
    if (error instanceof Paused) return false;
    throw error;
  }
  if (!there || !heads.includes(there.sha)) return false;
  try {
    await paced(gh.p, 256, () => deleteBranch(gh.api, gh.repoId, pr.branch));
    return true;
  } catch (error) {
    if (!refused(error)) throw error;
    return false;
  }
}

/** Let a document's `pr` go, whatever its record holds, deleting `pr`'s branch when that is still its own: at its start or at its commit. */
async function drop(gh: Gh, docId: string, at: Place, pr: PullRecord, ours_: boolean): Promise<void> {
  if (ours_) await deleteOwn(gh, pr, [pr.base, pr.head, pr.next]);
  await keepPr(gh.p, docId, at, "any", null);
}

/**
 * Close a pull request of Bikeshed's that its document no longer needs (call 7), from as far as a pass got before. It is read
 * first: one a person or GitHub closed or merged meanwhile is not Bikeshed's to close, and is left as it is, `pr` and all, for
 * settling to read (`settles`); a removal, which leaves nothing to settle, lets it go. A read GitHub refuses for good says nothing,
 * and the close goes on. Otherwise a comment says why, then `closing` is written, so a pass that stops part way finishes without
 * saying it again and settling knows the close for Bikeshed's own; then the close, the branch deleted while its head is Bikeshed's
 * own (`head`, or a commit written ahead, `next`), so a branch a person pushed to stays, and `pr` let go of, under the lease. GitHub
 * refusing the comment, the close or the deletion for good does what else it can, and failing the deletion for now leaves the
 * branch: either way the record lets go. A wait GitHub asks for is thrown, `closing` kept. One not opened yet is let go of as a
 * refusal lets go: its branch deleted while still its own. `left` when nothing was closed and `pr` stays; `refused` when GitHub
 * refused the close for good and the branch is still there, so the pull request may still be open.
 */
async function closeOne(gh: Gh, docId: string, at: Place, pr: PullRecord, why: "trash" | "stopped", fileName: string, settles = true): Promise<"closed" | "left" | "refused"> {
  const { p, api, repoId } = gh;
  const n = pr.number;
  if (n === undefined) {
    await drop(gh, docId, at, pr, true);
    return "closed";
  }
  let now = pr;
  let closing = pr.closing === true;
  if (!closing) {
    let seen: Awaited<ReturnType<typeof getPull>> | "unknown";
    try {
      seen = await getPull(api, repoId, n);
    } catch (error) {
      if (!refused(error)) throw error;
      seen = "unknown";
    }
    if (seen !== "unknown" && seen?.state === "closed" && settles) return "left";
    closing = seen === "unknown" || seen?.state === "open";
    if (closing) {
      const comment = closingComment(fileName, why, gh.branch);
      await paced(p, Buffer.byteLength(comment) + 256, () => commentOn(api, repoId, n, comment));
      now = { ...pr, closing: true };
      if (!(await keepPr(p, docId, at, pr, now))) return "left";
    }
  }
  let refusedClose = false;
  if (closing) {
    try {
      await paced(p, 256, () => closePull(api, repoId, n));
    } catch (error) {
      if (!refused(error)) throw error;
      refusedClose = true;
      console.warn(`[github] pull request #${n} wasn't closed: ${p.connId} ${error.status}`);
    }
  }
  let deleted = false;
  try {
    deleted = await deleteOwn(gh, now, [now.head ?? now.base, now.next]);
  } catch (error) {
    if (!(error instanceof GithubError) || rateLimited(error)) throw error;
    console.warn(`[github] a closed pull request's branch is left: ${p.connId} ${error.status}`);
  }
  await keepPr(p, docId, at, "any", null);
  return refusedClose && !deleted ? "refused" : "closed";
}

/** Close the pull request of a document in the Trash, or no longer syncing, saying which. */
async function close(run: Run, docId: string, planned: PlannedItem, pr: PullRecord): Promise<Carried> {
  const { s, g } = run;
  const data = g.listed.get(docId) ?? (await docRef(s.p.db, asDocId(docId)).get()).data();
  const why = data && isTrashed(data) && !isPurged(data) ? "trash" : "stopped";
  if ((await closeOne(run.gh, docId, planned, pr, why, fileNameOf(data, planned.path))) === "left") return { skip: true, wrote: false };
  return { closed: true, wrote: true };
}

/**
 * Ask what an open pull request still owes (`owed`), each best effort: its label, the review of its mapping's owner, and its body said
 * again. GitHub answering either way settles one; failing for now, it stays owed, for a later pass, and never stops the step.
 */
async function payOwed(run: Run, docId: string, at: Place, pr: PullRecord, fileName: string): Promise<void> {
  const { s, gh } = run;
  const n = pr.number;
  if (n === undefined || !pr.owed || pr.owed.length === 0) return;
  const login = s.mappings.find(([id]) => id === at.root)?.[1]?.githubLogin;
  const left: Owed[] = [];
  for (const [i, owed] of pr.owed.entries()) {
    let ask: (() => Promise<boolean>) | null;
    if (owed === "label") ask = () => addLabel(gh.api, gh.repoId, n, PULL_LABEL);
    else if (owed === "review") ask = typeof login === "string" && login !== "" ? () => requestReview(gh.api, gh.repoId, n, login) : null;
    else ask = () => setPullBody(gh.api, gh.repoId, n, pullBody({ fileName, branch: gh.branch, kind: pr.kind, draft: pr.carried?.draft !== undefined }));
    if (ask === null) continue;
    try {
      await paced(s.p, 1024, ask);
    } catch (error) {
      // Out of time: the rest stays owed. GitHub failing for now: this one does.
      if (error instanceof HandOver) {
        left.push(...pr.owed.slice(i));
        break;
      }
      if (!(error instanceof GithubError) || rateLimited(error)) throw error;
      left.push(owed);
      console.warn(`[github] a pull request's ${owed} is owed: ${s.p.connId} ${error.status}`);
    }
  }
  // Nothing answered: the record says so already.
  if (left.length === pr.owed.length) return;
  const { owed: _owed, ...rest } = pr;
  await keepPr(s.p, docId, at, pr, { ...rest, ...(left.length > 0 ? { owed: left } : {}) });
}

/** The pauses under which GitHub can never be asked about the repository again: the App removed, or the repository gone. */
const UNASKABLE: readonly string[] = ["app-removed", "repo-gone"];

/**
 * A mapping removed, or its connection disconnected (lib/github/reconcile.ts): each pull request of Bikeshed's its records name is
 * closed as a document that no longer syncs closes its own (call 7), its `pr` let go of, before the records go, and nothing in
 * Bikeshed is touched. The removal waits for it (ruling 5a-R23): `waiting`, nothing asked, while GitHub asks for a wait; and GitHub
 * failing a close for now is `retry`, with that failure, for this mapping alone, the rest of the pass going on before it is tried
 * again. A wait GitHub asks for meanwhile is thrown, for the pass to keep. It goes ahead without closing them only when GitHub can
 * never be asked about the repository, the App removed or the repository gone, or refuses one's close for good, and then logs each
 * pull request it leaves open, by its number. `deadline` when the pass's time ran out first.
 */
export async function closeRemoved(p: SendPass, folderId: string): Promise<"done" | "deadline" | "waiting" | { retry: GithubError }> {
  const connRef = connectionRef(p.db, p.connId);
  const conn = (await connRef.get()).data();
  if (!conn) return "done";
  const open: [string, Place, PullRecord][] = [];
  for (const d of (await connRef.collection("items").where("root", "==", folderId).get()).docs) {
    const pr = pullRecordOf(d.data().pr);
    if (pullIsOpen(pr) || closingPull(pr)) open.push([d.id, { root: folderId, path: typeof d.data().path === "string" ? d.data().path : "" }, pr]);
  }
  if (open.length === 0) return "done";
  open.sort(([a], [b]) => byString(a, b));
  const leave = (prs: PullRecord[]) => {
    const said = prs.map((pr) => (pr.number !== undefined ? `#${pr.number}` : pr.branch)).join(", ");
    console.warn(`[github] a removed mapping left ${prs.length} pull request${prs.length === 1 ? "" : "s"} open: ${said}, ${p.connId}`);
  };
  if (conn.state === "paused" && UNASKABLE.includes(String(conn.reason))) {
    leave(open.map(([, , pr]) => pr));
    return "done";
  }
  if ((millisOf(conn.retryAt) ?? 0) > p.now()) return "waiting";
  const gh: Gh = { p, api: installationApi(Number(conn.installationId), Number(conn.repoId)), repoId: conn.repoId, branch: String(conn.branch) };
  const left: PullRecord[] = [];
  for (const [docId, at, pr] of open) {
    if (p.worked && p.now() >= p.deadline) return "deadline";
    try {
      const data = (await docRef(p.db, asDocId(docId)).get()).data();
      if ((await closeOne(gh, docId, at, pr, "stopped", fileNameOf(data, at.path), false)) === "refused") left.push(pr);
      p.worked = true;
    } catch (error) {
      if (error instanceof HandOver) return "deadline";
      if (rateLimited(error)) throw error;
      // GitHub failing it for now: this mapping waits, and the rest of the pass goes on.
      if (error instanceof GithubError && !error.permanent) {
        console.warn(`[github] a removed mapping's pull request waits: ${p.connId} ${error.status}`);
        if (left.length > 0) leave(left);
        return { retry: error };
      }
      // Refused for good, the token say: GitHub will never close it for Bikeshed.
      if (!refused(error)) throw error;
      left.push(pr);
    }
  }
  if (left.length > 0) leave(left);
  return "done";
}
