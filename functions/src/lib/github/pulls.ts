// SPDX-License-Identifier: Apache-2.0
// The pulls step: each conflict a loop planned, carried in a pull request of Bikeshed's on a branch of its own, each one Bikeshed no longer needs closed, and each one GitHub closed seen (SPEC §27).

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
 * reads the branch, and what the branch holds decides what it carried,
 * never its history (decision 7): each path the commit changed counts where
 * the branch holds what it put there, a rebase's copy of it included, and
 * every one counts while the branch descends from it, which the next commit
 * puts right; never moved, it goes on the branch only while every path it
 * changed is what Bikeshed's copy needs (`landing`). A draft carried or let go of since
 * asks for the body to be said again. GitHub refusing any of it for good
 * leaves the pull request as it is, its document's copy not carried further
 * for an hour (`pull:<docId>`), and a copy past one commit's budgets waits
 * until it fits: while the pull request is open, its number is said.
 *
 * **Closed** (call 7): one whose document is in the Trash, or stops syncing,
 * withheld, refused, left alone by .bikeshedignore or moved out of the tree,
 * is closed with a comment saying why (lib/github/closes.ts). GitHub failing
 * a close for now holds up that document alone. A mapping this pass doesn't
 * serve, paused say, has its pull requests left as they are.
 *
 * **Merged or closed on GitHub** (call 6): before anything else, while any
 * is open, what GitHub made of each is read (lib/github/closes.ts
 * `seeClosed`): merged, or closed by a person, it says its number until the
 * next loop's ingest settles it (lib/github/ingest.ts), and a record still
 * holding `next` says it carried the working copy as it is now only when
 * the head GitHub closed it at holds exactly that (`carriedAtClose`); closed
 * by a bot, or answered 404 or refused for good, closed by nobody, it is let
 * go of, and the document gets a new one. One settled, or let go of,
 * has its branch deleted while Bikeshed's commit is still its head, and its
 * `pr` let go.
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
import { Timestamp } from "firebase-admin/firestore";
import { isPurged, isTrashed } from "../acl";
import { asDocId, docRef } from "../address";
import { kindOf } from "../folders";
import { credentialIn, isAgentInstructions } from "../credentials";
import { versionStoragePrefix } from "../storage";
import { GithubError, installationApi, type GithubApi } from "./client";
import { descendsFrom, Paused, readHead, readMappingTrees, type TreeEntry } from "./branch";
import { branchName, closedPull, closingPull, currentDraftOf, openPull as pullIsOpen, PULL_LABEL, pullBody, pullKey, pullRefusedLately, PULLS_PER_LOOP, pullTitle, settledPull, type Owed, type PullRecord } from "./conflicts";
import { closeOne, drop, fileNameOf, finishSettled, keepPr, paced, rateLimited, refused, seeClosed, type Gh, type Place } from "./closes";
import { gitBlobSha, isUtf8Text } from "./gitsha";
import { rememberUnreadable } from "./ingest";
import { connectionRef } from "./lease";
import { directoryOf } from "./layout";
import type { Plan, PlannedItem } from "./outbound";
import { addLabel, createBranch, findOpenPull, openPull, readCommit, requestReview, setPullBody } from "./pullio";
import { buildTree, checkedCommit, checkedMove, forgetBlobs, HandOver, INLINE_FILE_BYTES, LeaseLost, MAX_INLINE_BYTES, TreeFault, type TreeWrite } from "./commit";
import { conventional, MAX_COMMIT_BLOB_BYTES, MAX_PATHS, pageOfVersion, patchConnection, Reader, recordOf, repoRoute, visibilityBlocks, type Gathered, type Send } from "./send";

const byString = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
/** GitHub refusing for good anything a pull request needs, a read of the branch or of a tree included: that document's alone. */
const lasting = (error: unknown): boolean => refused(error) || error instanceof Paused;
const missing = (error: unknown) => (error as { code?: unknown } | null)?.code === 404;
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
  /**
   * `open` a pull request, or go on opening one; `keep` an open one carried; `close` one the document no longer needs; `finish` one
   * settled or let go of, its branch deleted and `pr` let go.
   */
  act: "open" | "keep" | "close" | "finish";
  pr?: PullRecord;
}

/**
 * Open, carry further or close each pull request of Bikeshed's the loop's plan calls for (see the top of this file), saying what
 * came of each in the plan's items, which the send's statuses, attention lists and commit status then read. First, what GitHub made
 * of each one open: merged or closed by a person, it is marked for the next loop's ingest to settle, and closed by a bot it is let go
 * of, for a new one (lib/github/closes.ts). It runs as the send settles a loop, its records written and its statuses not yet
 * (`Send.pulls`), so each document's status is written once a loop.
 */
export async function runPulls(s: Send, g: Gathered, plan: Plan): Promise<{ wait?: GithubError }> {
  const where = s.planned;
  if (!where) throw new Error("the pulls step runs after a send that settled");
  const { p, conn } = s;
  // A record of a mapping this pass doesn't serve, a paused one's say, is left as it is, its pull request with it.
  const served = (docId: string) => g.roots.has(g.records.get(docId)?.root ?? "");
  const placeOf = (docId: string): Place => ({ root: g.records.get(docId)!.root, path: plan.items[docId]?.path ?? g.records.get(docId)!.path ?? "" });
  const api = installationApi(Number(conn.installationId), Number(conn.repoId));
  const gh: Gh = { p, api, repoId: conn.repoId, branch: String(conn.branch) };
  const run: Run = {
    s,
    g,
    gh,
    api,
    repo: repoRoute(conn),
    reader: new Reader(s.bucket),
    head: where.commit ?? where.head,
    where,
    onGithub: new Set([...where.github.values()].map((e) => e.sha)),
    taken: new Set([...g.records.values()].flatMap((r) => (r.pr ? [r.pr.branch] : []))),
  };
  // What GitHub made of each pull request open, while any is (call 6): merged or closed, it settles from the next loop on, what it
  // carried read from the head GitHub closed it at when its record holds a commit written ahead.
  const watched = [...g.records]
    .filter(([docId, rec]) => served(docId) && pullIsOpen(rec.pr) && rec.pr.number !== undefined)
    .sort(([a], [b]) => byString(a, b))
    .map(([docId, rec]): [string, Place, PullRecord] => [docId, placeOf(docId), rec.pr!]);
  const { seen, wait: early, blind } = await seeClosed(gh, conn, watched, (docId, pr, head) => carriedAtClose(run, plan, docId, pr, head));
  if (early) return { wait: early };
  if (seen.size > 0 && !(await patchConnection(p, { dirty: true }))) throw new LeaseLost();
  const prOf = (docId: string) => (seen.has(docId) ? seen.get(docId) ?? undefined : g.records.get(docId)?.pr);
  const todo: Todo[] = [];
  for (const [docId, planned] of Object.entries(plan.items)) {
    const now = prOf(docId);
    // Where its pull request stands, read without narrowing `now`: each of these is one state among several.
    const is = { open: pullIsOpen(now), closed: closedPull(now), settled: settledPull(now), closing: closingPull(now) };
    // Closed on GitHub before this loop, its document no longer syncing, refused, withheld or left alone by .bikeshedignore: nothing
    // will settle it, so it is let go of as one settled is, its branch deleted while still Bikeshed's own, nothing in Bikeshed dropped
    // (call 7).
    if (!seen.has(docId) && is.closed && served(docId) && (planned.state === "refused" || (planned.state === "held" && planned.reason === "public-repo"))) {
      todo.push({ docId, planned, act: "finish", pr: now });
      continue;
    }
    // Seen closed this loop: its number is said until ingest settles it; let go of, a bot having closed it, a new one opens next loop.
    if (seen.has(docId) || is.closed) {
      if (planned.state === "conflict" && now?.number !== undefined) planned.pr = now.number;
      else delete planned.pr;
      continue;
    }
    if (served(docId) && is.settled) {
      todo.push({ docId, planned, act: "finish", pr: now });
      continue;
    }
    const pr = is.open ? now : undefined;
    // A close a pass began and didn't finish is finished first, whatever its document is now.
    if (served(docId) && is.closing) todo.push({ docId, planned, act: "close", pr: now });
    else if (planned.state === "conflict" && planned.pull !== undefined) {
      // GitHub couldn't say this loop whether an open one is still open: it is carried no further, since it may have closed, and
      // what it carries must stay what it held when it did. It says its number meanwhile.
      if (blind && pr?.number !== undefined) planned.pr = pr.number;
      else todo.push({ docId, planned, act: pr?.number !== undefined ? "keep" : "open", ...(pr ? { pr } : {}) });
    }
    // Open while its document no longer stands in a conflict: in the Trash, or no longer syncing.
    else if (pr && served(docId)) todo.push({ docId, planned, act: "close", pr });
  }
  // One settled or let go of whose document the plan no longer has, gone from its tree say, is finished all the same.
  for (const [docId, rec] of g.records) {
    if (Object.hasOwn(plan.items, docId) || !served(docId) || !settledPull(rec.pr)) continue;
    todo.push({ docId, planned: { root: rec.root, path: rec.path ?? "", state: "synced", paths: {}, version: null }, act: "finish", pr: rec.pr });
  }
  if (todo.length === 0) return {};
  todo.sort((x, y) => byString(x.planned.path, y.planned.path) || byString(x.docId, y.docId));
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
      else if (act === "finish") got = await finish(run, docId, planned, pr!);
      else got = await close(run, docId, planned, pr!);
    } catch (error) {
      if (rateLimited(error)) {
        wait = error as GithubError;
        break;
      }
      if (act === "close" || act === "finish") {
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
      if (act === "open" || act === "keep") made += 1;
      p.worked = true;
    }
    // Let go of while its document still stands in a conflict, changed in Bikeshed since it was carried: a new one opens next loop.
    if (act === "finish" && planned.state === "conflict" && !(await patchConnection(p, { dirty: true }))) throw new LeaseLost();
    if ("opened" in got) planned.pr = got.opened;
    else if ("stands" in got) {
      const { pull: _pull, pr: _pr, reason: _reason, detail: _detail, ...rest } = planned;
      plan.items[docId] = { ...rest, state: got.stands.state, reason: got.stands.reason as PlannedItem["reason"], ...(got.stands.detail && got.stands.detail.length > 0 ? { detail: got.stands.detail } : {}) };
    }
  }
  return wait ? { wait } : {};
}

/** A draft of the version the document is at now, which the working copy holds; none for a draft of an older one (`currentDraftOf`). */
function draftOf(data: DocumentData): { storagePrefix: string } | undefined {
  const storagePrefix = currentDraftOf(data);
  return storagePrefix !== undefined ? { storagePrefix } : undefined;
}

/**
 * The stem a branch is named from: the document's file name without its extension, which is also a directory document's directory,
 * or a template's or design's directory, its name as it is (lib/github/layout.ts `directoryOf`). Its name in Bikeshed, wherever its
 * record has it, so one renamed or moved in Bikeshed is named as it goes now.
 */
function stemOf(data: DocumentData, fileName: string): string {
  return directoryOf(kindOf(data), fileName);
}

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
      files.set(live.page, gitBlobSha(bytes, run.s.p.format));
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

/**
 * The directory a document is carried as, when it is a directory document: its main path, which its files lie beneath. What a `taken`
 * pull request's body names as the folder there that differs (ruling 5a-R33).
 */
function carriedFolder(planned: PlannedItem): string | undefined {
  const beneath = `${planned.path}/`;
  return Object.keys(planned.pull?.files ?? planned.paths).some((p) => p.startsWith(beneath)) ? planned.path : undefined;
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
    const body = pullBody({ fileName, branch: base_, kind: pr.kind, draft: pr.carried?.draft !== undefined, folder: carriedFolder(planned) });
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
  let dels = Object.keys(was).filter((path) => !Object.hasOwn(files, path) && entries.has(path)).sort(byString);
  let modes = entries;
  if (pr.kind === "taken") {
    const back = await givenBack(run, pr, planned.path, g.records.get(docId)?.path, was, files, entries, mappingPath);
    if (back === null) {
      // Where its branch started is unreadable, so what GitHub had there is unknown: the pull request stays as it is.
      console.warn(`[github] a pull request's start is unreadable: ${p.connId}`);
      return { opened: pr.number!, wrote: false };
    }
    puts.push(...back.puts);
    dels = back.dels;
    modes = back.modes;
  }
  if (puts.length === 0 && dels.length === 0) return recorded(base);
  if (overBudget(run, live, copy.inHand, puts, dels)) {
    // Past one commit's budgets: the pull request stays as it is, and the document in it, its number said, until the copy fits.
    console.warn(`[github] a pull request's copy is past one commit's budgets: ${p.connId}`);
    return { opened: pr.number!, wrote: false };
  }
  return commitOn(run, docId, planned, pr, base, on, modes, puts, dels, copy.inHand, fileName, settled(base));
}

/**
 * A taken pull request's paths given up, where its branch started at GitHub's own file or directory. Within the place its
 * document has now, one is deleted, as any carry deletes it: the pull request takes that place, which merged is exactly Bikeshed's
 * copy. Anywhere else, renamed or moved away from, or left by a change of shape, it goes back to what the start had there, never
 * deleted: GitHub's file there was GitHub's, never Bikeshed's, so merging leaves it as it was, to come in as a document of its own,
 * and so does what the opening deleted beneath the directory it took (`origin`, where its record says it opened), that directory
 * left too, but only where the branch still holds what Bikeshed put there, so a person's edit of it on the branch stays. A path the
 * start had nothing at is deleted, as before. Read from the start only when a path given up lies elsewhere.
 * Answers the restores to put, every deletion, and the modes the tree writes them with; `null` when the start can't be read.
 */
async function givenBack(
  run: Run,
  pr: PullRecord,
  place: string,
  origin: string | undefined,
  was: Record<string, string>,
  files: Record<string, string>,
  entries: ReadonlyMap<string, TreeEntry>,
  mappingPath: string,
): Promise<{ puts: [string, string][]; dels: string[]; modes: ReadonlyMap<string, TreeEntry> } | null> {
  const within = (at: string) => (path: string) => path === at || path.startsWith(`${at}/`);
  const here = within(place);
  const gave = Object.keys(was).filter((path) => !Object.hasOwn(files, path));
  const elsewhere = gave.filter((path) => !here(path));
  const dels = gave.filter((path) => here(path) && entries.has(path));
  if (elsewhere.length === 0) return { puts: [], dels: dels.sort(byString), modes: entries };
  const start = await readCommit(run.api, run.s.conn.repoId, pr.base);
  if (!start) return null;
  const started = await entriesAt(run, start.tree, mappingPath);
  const left = origin !== undefined && origin !== "" && !here(origin) && !Object.keys(files).some(within(origin));
  const opened = left ? [...started.keys()].filter((path) => within(origin)(path) && !Object.hasOwn(was, path) && !Object.hasOwn(files, path) && !entries.has(path)) : [];
  const puts: [string, string][] = [];
  const modes = new Map(entries);
  for (const path of [...new Set([...elsewhere, ...opened])].sort(byString)) {
    const had = started.get(path);
    if (had && had.type === "blob" && (had.mode === "100644" || had.mode === "100755")) {
      if (entries.get(path)?.sha === had.sha) continue;
      // Only where the branch still holds what Bikeshed put there: a person's edit of it on the branch stays theirs (ruling 5a-R42).
      if (Object.hasOwn(was, path) && entries.get(path)?.sha !== was[path]) continue;
      puts.push([path, had.sha]);
      modes.set(path, had);
      // GitHub has it: its start holds it, so the tree names it rather than sending it.
      run.onGithub.add(had.sha);
    } else if (entries.has(path)) dels.push(path);
  }
  return { puts, dels: dels.sort(byString), modes };
}

/**
 * What of a commit written ahead for a pull request (`pr.next`) a branch whose head is `there` holds, by what it holds rather than by
 * its history (decision 7):
 * - `branch`: each path the commit changed beneath the mapping counts as carried where the branch holds what the commit put there,
 *   whatever commits lie between, so a rebase or a force-push that kept its change keeps it counted; and every one counts while the
 *   branch's head is that commit or descends from it, so a person's change on top of one of them stays theirs. Answers the record as
 *   Bikeshed's copy on the branch then stands, without `next`, its `head` that commit once any of it counts, and what the branch holds
 *   beneath the mapping;
 * - `parent`: the branch is still at the commit's parent, so it never moved: the commit, what it holds and changed beneath the mapping,
 *   and the record as it would stand were the branch moved to it;
 * - `unknown`: GitHub can't show the commit or its parent, so nothing of it counts.
 */
async function onBranch(
  run: Run,
  pr: PullRecord,
  there: { sha: string; tree: string },
  mappingPath: string,
): Promise<
  | { at: "branch"; base: PullRecord; holds: ReadonlyMap<string, TreeEntry> }
  | { at: "parent"; mine: { sha: string; tree: string }; made: ReadonlyMap<string, TreeEntry>; changed: string[]; after: PullRecord }
  | { at: "unknown" }
> {
  const { api, s } = run;
  const repoId = s.conn.repoId;
  const { next, ...rest } = pr;
  const mine = await readCommit(api, repoId, next!);
  const parent = mine?.parents[0];
  if (!mine || parent === undefined) return { at: "unknown" };
  // What it changed beneath the mapping: each path whose entry differs from its parent's.
  const made = await entriesAt(run, mine.tree, mappingPath);
  const parentTree = parent === there.sha ? there.tree : (await readCommit(api, repoId, parent))?.tree;
  if (parentTree === undefined) return { at: "unknown" };
  const before = await entriesAt(run, parentTree, mappingPath);
  const changed = [...new Set([...made.keys(), ...before.keys()])].filter((path) => made.get(path)?.sha !== before.get(path)?.sha);
  const carriedThere = (counts: (path: string) => boolean) => {
    const out = { ...(rest.paths ?? {}) };
    for (const path of changed.filter(counts)) {
      if (made.has(path)) out[path] = made.get(path)!.sha;
      else delete out[path];
    }
    return sorted(Object.entries(out));
  };
  if (there.sha === parent) return { at: "parent", mine, made, changed, after: { ...rest, head: mine.sha, paths: carriedThere(() => true) } };
  const holds = there.sha === mine.sha ? made : await entriesAt(run, there.tree, mappingPath);
  const beneath = there.sha === mine.sha || (await descendsFrom(api, repoId, mine.sha, there.sha));
  const counts = (path: string) => beneath || holds.get(path)?.sha === made.get(path)?.sha;
  if (!beneath && !changed.some(counts)) return { at: "branch", base: rest, holds };
  return { at: "branch", base: { ...rest, head: mine.sha, paths: carriedThere(counts) }, holds };
}

/**
 * What a commit written ahead for an open pull request (`pr.next`) came to, read from the branch (`there`, `onBranch`):
 * - on the branch, a pass having stopped before its record caught up: Bikeshed's copy there is what the record says it carried with
 *   what the branch holds of that commit's changes beneath the mapping, so the next commit puts right whatever of it Bikeshed has
 *   since let go of, a draft discarded say, rebased or not;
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
  const { next: _next, ...rest } = pr;
  const aside = { base: rest, on: there };
  const read = await onBranch(run, pr, there, mappingPath);
  if (read.at === "unknown") return aside;
  if (read.at === "branch") return { base: read.base, on: there, entries: read.holds };
  const was = rest.paths ?? {};
  const exact = read.changed.every((path) => (read.made.has(path) ? files[path] === read.made.get(path)!.sha : Object.hasOwn(was, path) && !Object.hasOwn(files, path)));
  if (!exact) return aside;
  const moved = await moveOn(run, docId, planned, pr, there.sha, read.mine.sha);
  if (moved !== "moved") return moved;
  return { base: read.after, on: read.mine, entries: read.made };
}

/**
 * A pull request seen merged or closed whose record holds a commit written ahead (`next`), its record never having caught up (call
 * 6): the head GitHub closed it at (`head`) decides what it carried, as `onBranch` reckons Bikeshed's copy on a branch (decision 7).
 * That copy is the record's `paths`, with each path `next` changed taken as `next` put it where the head holds exactly that, or every
 * such path while the head is `next` or descends from it, its history standing in for its content there; with the head still at
 * `next`'s parent, it is the record's `paths` alone. Paths `next` didn't change are the record's, never read from the head. Only when
 * that copy is exactly the document's working copy now does the record say it carried the working copy, the draft laid over it
 * included, `next` folded in, so a merge or a close of exactly it settles, and drops that draft. Otherwise, a draft discarded since
 * say, or a head GitHub can't show, the record stays as it was, `next` and all, and ingest lets the pull request go as stale, never
 * settled on what the record said before it (lib/github/ingest.ts).
 */
async function carriedAtClose(run: Run, plan: Plan, docId: string, pr: PullRecord, head: string): Promise<PullRecord> {
  const planned = plan.items[docId];
  const live = run.g.live.get(docId);
  const data = run.g.listed.get(docId);
  if (!planned?.pull || !live || !data || head === "") return pr;
  try {
    const at = await readCommit(run.api, run.s.conn.repoId, head);
    if (!at) return pr;
    const read = await onBranch(run, pr, at, run.g.roots.get(planned.root) ?? "");
    if (read.at === "unknown") return pr;
    const { next: _next, ...rest } = pr;
    const base = read.at === "branch" ? read.base : rest;
    const copy = await workingCopy(run, docId, live, data, planned.pull);
    const files = sorted(copy.files);
    if (!sameMap(files, base.paths ?? {})) return pr;
    return { ...base, paths: files, carried: carriedOf(data, copy) };
  } catch (error) {
    // GitHub refusing for good what it needs can't say: the record stays as it was, which lets it go. A 401, a credential GitHub no
    // longer takes, says nothing of the pull request, and is thrown: that loop can't say what any closed, and the next pass's reach of
    // the repository pauses the connection for it (ruling 6a-R15).
    if (lasting(error) && !(error instanceof GithubError && error.status === 401)) return pr;
    throw error;
  }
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
    const built = await buildTree(p, api, repo, on.tree, writes, run.onGithub, blocks);
    // GitHub may no longer hold a blob remembered for it: forgotten, they go again next loop. Blocked, a live read stopped it.
    if (built === "forgotten" || built === "blocked") return { stop: true };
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

/** Let go of a pull request settled, or let go of, in Bikeshed (call 6): its branch deleted while still Bikeshed's own, and `pr` dropped. */
async function finish(run: Run, docId: string, planned: PlannedItem, pr: PullRecord): Promise<Carried> {
  await finishSettled(run.gh, docId, planned, pr);
  return { closed: true, wrote: true };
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
async function payOwed(run: Run, docId: string, at: PlannedItem, pr: PullRecord, fileName: string): Promise<void> {
  const { s, gh } = run;
  const n = pr.number;
  if (n === undefined || !pr.owed || pr.owed.length === 0) return;
  const login = s.mappings.find(([id]) => id === at.root)?.[1]?.githubLogin;
  const left: Owed[] = [];
  for (const [i, owed] of pr.owed.entries()) {
    let ask: (() => Promise<boolean>) | null;
    if (owed === "label") ask = () => addLabel(gh.api, gh.repoId, n, PULL_LABEL);
    else if (owed === "review") ask = typeof login === "string" && login !== "" ? () => requestReview(gh.api, gh.repoId, n, login) : null;
    else ask = () => setPullBody(gh.api, gh.repoId, n, pullBody({ fileName, branch: gh.branch, kind: pr.kind, draft: pr.carried?.draft !== undefined, folder: carriedFolder(at) }));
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
