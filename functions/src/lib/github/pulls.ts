// SPDX-License-Identifier: Apache-2.0
// The pulls step: each conflict a loop planned, carried in a pull request of Bikeshed's on a branch of its own (SPEC §27).

/**
 * After the send settles a loop, under the same lease and pacing, each
 * conflict it planned (lib/github/outbound.ts) that no pull request carries
 * yet gets one, at most ten a loop (`PULLS_PER_LOOP`), the rest asking for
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
 *
 * **How** (call 4): the record's `pr` is written ahead of each request
 * that makes something, and the lease is checked before each one, every one
 * paced as the send's are. The branch `bikeshed/<stem>` is made at its
 * start, a name another branch has taking `-2`, `-3`…; then blobs, a tree on
 * the start's, the repository's visibility read live and every carried
 * document again, the commit, its write-ahead, the same reads again, and
 * the branch moved to it; then the pull request into the connected branch,
 * labelled `bikeshed` and the mapping owner's review asked for, both best
 * effort. A pass that dies part way finds its branch at its start or at its
 * commit, or its pull request open, and goes on from there: never a second
 * branch, commit or pull request.
 *
 * **Refused**: GitHub refusing the branch, the tree, the commit, the move
 * or the pull request for good, or every name to `-20` in use, holds the
 * document `changed-on-github` (or `taken-on-github`, for one never sent),
 * remembered as `pull:<docId>` so it isn't asked again within the hour; its
 * `pr` goes, and a branch that is still its own is deleted. Each document's
 * status says how it came out, a pull request's number with it.
 */

import type { DocumentData } from "firebase-admin/firestore";
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { asDocId } from "../address";
import { credentialIn, isAgentInstructions } from "../credentials";
import { versionStoragePrefix } from "../storage";
import { GithubError, installationApi, type GithubApi } from "./client";
import { descendsFrom, Paused, readHead, readMappingTrees, type TreeEntry } from "./branch";
import { branchPath } from "./connect";
import { branchName, openPull as pullIsOpen, PULL_LABEL, pullBody, pullKey, PULLS_PER_LOOP, pullTitle, type PullRecord } from "./conflicts";
import { gitBlobSha, isUtf8Text } from "./gitsha";
import { rememberUnreadable } from "./ingest";
import { connectionRef, ours } from "./lease";
import { directoryForm } from "./names";
import type { Plan, PlannedItem } from "./outbound";
import { addLabel, createBranch, deleteBranch, findOpenPull, openPull, readCommit, requestReview } from "./pullio";
import {
  conventional,
  forgetBlobs,
  forgetsRemembered,
  guard,
  HandOver,
  INLINE_FILE_BYTES,
  LeaseLost,
  MAX_COMMIT_BLOB_BYTES,
  MAX_INLINE_BYTES,
  MAX_PATHS,
  pace,
  pageOfVersion,
  patchConnection,
  Reader,
  recordOf,
  rememberBlob,
  rememberedBlobs,
  repoRoute,
  visibilityBlocks,
  within,
  write,
  writeTimeoutMs,
  type Gathered,
  type Send,
  type SendPass,
} from "./send";

const DELETE = FieldValue.delete();
const byString = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
const baseName = (p: string) => p.slice(p.lastIndexOf("/") + 1);
const refused = (error: unknown): error is GithubError => error instanceof GithubError && error.permanent;
const missing = (error: unknown) => (error as { code?: unknown } | null)?.code === 404;

/** What one conflict came to: a pull request's number, a hold or refusal in its place, nothing yet, or the loop stopped for now. */
type Carried =
  | { opened: number; wrote: true }
  | { stands: { state: "held" | "refused"; reason: string; detail?: string[] }; wrote: boolean }
  | { skip: true; wrote: boolean }
  | { stop: true };

/** One loop's pulls step: what it reads once and shares across its conflicts. */
interface Run {
  s: Send;
  g: Gathered;
  api: GithubApi;
  repo: string;
  reader: Reader;
  /** The connected branch's head after the send, its tree, and its entries under the mappings, the loop's own commit's included. */
  head: string;
  where: NonNullable<Send["planned"]>;
  /** Every git SHA the branch holds under the mappings: a blob GitHub has, named in a tree rather than sent. */
  onGithub: Set<string>;
  /** Each branch a record's pull request names, and each found in use this loop. */
  taken: Set<string>;
  /** Whether the branch writes conventional subjects, asked once a loop. */
  prefix?: boolean;
}

/**
 * Carry each conflict the plan holds that no pull request carries yet (see the top of this file), saying what came of each in the
 * plan's items, which the send's statuses, attention lists and commit status then read. It runs as the send settles a loop, its
 * records written and its statuses not yet (`Send.pulls`), so each document's status is written once a loop.
 */
export async function runPulls(s: Send, g: Gathered, plan: Plan): Promise<void> {
  const where = s.planned;
  if (!where) throw new Error("the pulls step runs after a send that settled");
  const { p, conn } = s;
  const todo = Object.entries(plan.items)
    .filter(([, it]) => it.state === "conflict" && it.pull !== undefined && it.pr === undefined)
    .sort(([a, x], [b, y]) => byString(x.path, y.path) || byString(a, b));
  if (todo.length === 0) return;
  const run: Run = {
    s,
    g,
    api: installationApi(Number(conn.installationId), Number(conn.repoId)),
    repo: repoRoute(conn),
    reader: new Reader(s.bucket),
    head: where.commit ?? where.head,
    where,
    onGithub: new Set([...where.github.values()].map((e) => e.sha)),
    taken: new Set([...g.records.values()].flatMap((r) => (r.pr ? [r.pr.branch] : []))),
  };
  let made = 0;
  for (const [docId, planned] of todo) {
    // At most ten a loop; and none starts once the pass's deadline has come. The rest wait for the next loop.
    if (made >= PULLS_PER_LOOP || (p.worked && p.now() >= p.deadline)) {
      if (!(await patchConnection(p, { dirty: true }))) throw new LeaseLost();
      break;
    }
    let got: Carried;
    try {
      got = await carry(run, docId, planned);
    } catch (error) {
      // GitHub refusing anything else of it for good, a read included, is its pull request refused, never the connection's pause:
      // whatever its record has written ahead goes, and a branch still its own is deleted.
      if (!refused(error)) throw error;
      const now = recordOf((await connectionRef(p.db, p.connId).collection("items").doc(docId).get()).data())?.pr;
      got = await refuse(run, docId, planned, now, true);
    }
    if ("stop" in got) break;
    if (got.wrote) {
      made += 1;
      p.worked = true;
    }
    if ("opened" in got) planned.pr = got.opened;
    else if ("stands" in got) {
      const { pull: _pull, pr: _pr, reason: _reason, detail: _detail, ...rest } = planned;
      plan.items[docId] = { ...rest, state: got.stands.state, reason: got.stands.reason as PlannedItem["reason"], ...(got.stands.detail && got.stands.detail.length > 0 ? { detail: got.stands.detail } : {}) };
    }
  }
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
 * record for it alone, naming no file; one let go of with nothing else in it goes.
 */
async function keepPr(p: SendPass, docId: string, planned: PlannedItem, expect: PullRecord | undefined | "any", next: PullRecord | null): Promise<boolean> {
  const connRef = connectionRef(p.db, p.connId);
  const ref = connRef.collection("items").doc(docId);
  const same = (a: PullRecord | undefined, b: PullRecord | undefined) =>
    a?.branch === b?.branch && a?.base === b?.base && a?.head === b?.head && a?.number === b?.number && a?.kind === b?.kind;
  const kept = await p.db.runTransaction(async (tx) => {
    const c = await tx.get(connRef);
    if (!c.exists || !ours(p, c.data()?.lease)) return "lost" as const;
    const snap = await tx.get(ref);
    const had = recordOf(snap.data());
    if (expect !== "any" && !same(had?.pr, expect)) return "moved" as const;
    if (next !== null && !had) tx.set(ref, { root: planned.root, path: planned.path, paths: {}, version: null, gitOf: {}, pr: next });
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

/** The stem a branch is named from: a file's name without its extension, or a directory document's directory's name. */
function stemOf(planned: PlannedItem): string {
  const name = baseName(planned.path);
  return planned.pull && Object.hasOwn(planned.pull.files, planned.path) ? directoryForm(name) : name;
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
  const fileName = typeof data.fileName === "string" && data.fileName !== "" ? data.fileName : baseName(planned.path);
  const held = (wrote: boolean): Carried => ({ stands: { state: "held", reason: planned.reason ?? "changed-on-github", ...(planned.detail ? { detail: planned.detail } : {}) }, wrote });

  // The working copy: what the send would write, with a draft of the current version laid over the page it holds.
  const files = new Map(Object.entries(pull.files));
  const inHand = new Map<string, Buffer>();
  const draft = draftOf(data);
  if (draft && files.has(live.page)) {
    try {
      const bytes = await run.reader.bytes(`${versionStoragePrefix(asDocId(docId), "draft", draft)}/${pageOfVersion(live.version)}`);
      inHand.set(live.page, bytes);
      files.set(live.page, gitBlobSha(bytes));
    } catch (error) {
      if (!missing(error)) throw error;
    }
  }
  // Judged by where it lands, as the send judges every file: the version's were read for a credential already, the draft's page now.
  for (const [path, bytes] of inHand) {
    if (isAgentInstructions(path) && credentialIn(bytes.toString("utf8"))) {
      if (resume) await drop(run, docId, planned, resume, false);
      return { stands: { state: "refused", reason: "credential", detail: [path] }, wrote: false };
    }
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
    if (resume) await drop(run, docId, planned, resume, false);
    if (!(await patchConnection(p, { dirty: true }))) throw new LeaseLost();
    return { skip: true, wrote: false };
  }
  const mappingPath = g.roots.get(planned.root) ?? "";
  const entries: ReadonlyMap<string, TreeEntry> = atHead ? run.where.github : new Map([...(await readMappingTrees(api, repoId, start.tree, [mappingPath])).values()].flatMap((v) => [...v.entries]));
  const puts = [...files].filter(([path, sha]) => entries.get(path)?.sha !== sha).sort(([a], [b]) => byString(a, b));
  const dels = pull.drop.filter((path) => entries.has(path)).sort(byString);
  if (!resume?.head && puts.length === 0 && dels.length === 0) {
    // Nothing to carry: with a draft, it waits for the draft to go, as an edit in Bikeshed does; with none, a version that sends
    // nothing new (a loose page letting go of a file it wrote, say), as it would have waited without a pull request.
    if (resume) await drop(run, docId, planned, resume, true);
    if (!draft) return held(resume !== undefined);
    return { stands: { state: "held", reason: "editing", ...(planned.detail ? { detail: planned.detail } : {}) }, wrote: resume !== undefined };
  }

  // One commit's budgets, as the send's: a file GitHub has already counts for nothing.
  const sizeOf = (path: string) => inHand.get(path)?.length ?? live.sources.get(path)?.size ?? 0;
  const textOf = (path: string) => (inHand.has(path) ? isUtf8Text(inHand.get(path)!) : live.sources.get(path)?.text === true);
  let inline = 0;
  let blobs = 0;
  for (const [path, sha] of puts) {
    if (run.onGithub.has(sha)) continue;
    if (textOf(path) && sizeOf(path) <= INLINE_FILE_BYTES) inline += sizeOf(path);
    else blobs += sizeOf(path);
  }
  if (!resume?.head && (puts.length + dels.length > MAX_PATHS || inline > MAX_INLINE_BYTES || blobs > MAX_COMMIT_BLOB_BYTES)) {
    if (resume) await drop(run, docId, planned, resume, true);
    return held(resume !== undefined);
  }

  // Its branch, written ahead, and made at its start: a name in use by a branch not its own takes the next.
  const stem = stemOf(planned);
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
    const built = await commitOn(run, docId, planned, pr, start, entries, puts, dels, inHand, fileName);
    if (!("pr" in built)) return built;
    pr = built.pr;
  } else {
    // Its commit is made: the branch is moved to it, unless a pass did so before it stopped.
    const there = await readHead(api, repoId, pr.branch);
    if (there?.sha !== pr.head) {
      if (there?.sha !== pr.base) {
        // Gone, or moved by somebody else: it starts again next loop, and a branch not its own is left as it is.
        await drop(run, docId, planned, pr, false);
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
    const body = pullBody({ fileName, branch: base_, kind: pr.kind, draft: draft !== undefined });
    try {
      number = (await paced(p, Buffer.byteLength(title) + Buffer.byteLength(body) + 256, () => openPull(api, repoId, { title, head: pr.branch, base: base_, body }))).number;
    } catch (error) {
      if (!refused(error)) throw error;
      return refuse(run, docId, planned, pr, true);
    }
  }
  const numbered = { ...pr, number };
  if (!(await keepPr(p, docId, planned, pr, numbered))) return { skip: true, wrote: true };
  // Best effort, both: a refusal still leaves the pull request recorded.
  await paced(p, 256, () => addLabel(api, repoId, number, PULL_LABEL));
  const login = s.mappings.find(([id]) => id === planned.root)?.[1]?.githubLogin;
  if (typeof login === "string" && login !== "") await paced(p, 256, () => requestReview(api, repoId, number, login));
  return { opened: number, wrote: true };
}

/**
 * The commit a pull request carries, on its branch's start: blobs GitHub hasn't got, a tree on the start's with the deletions first,
 * the visibility read live, the commit, written ahead, and the branch moved to it.
 */
async function commitOn(
  run: Run,
  docId: string,
  planned: PlannedItem,
  pr: PullRecord,
  start: { sha: string; tree: string },
  entries: ReadonlyMap<string, TreeEntry>,
  puts: [string, string][],
  dels: string[],
  inHand: ReadonlyMap<string, Buffer>,
  fileName: string,
): Promise<{ pr: PullRecord } | Carried> {
  const { s, g, api, repo } = run;
  const { p } = s;
  const live = g.live.get(docId)!;
  const modeOf = (path: string) => (entries.get(path)?.mode === "100755" ? "100755" : "100644");
  const remembered = await rememberedBlobs(p, puts.filter(([, sha]) => !run.onGithub.has(sha)).map(([, sha]) => sha));
  const usedRemembered = new Map<string, number>();
  const uploaded = new Set<string>();
  const tree: Record<string, unknown>[] = dels.map((path) => ({ path, mode: modeOf(path), type: "blob", sha: null }));
  let inline = 0;
  for (const [path, sha] of puts) {
    const at = { path, mode: modeOf(path), type: "blob" };
    if (run.onGithub.has(sha) || uploaded.has(sha)) {
      tree.push({ ...at, sha });
      continue;
    }
    if (remembered.has(sha)) {
      usedRemembered.set(sha, remembered.get(sha)!);
      tree.push({ ...at, sha });
      continue;
    }
    const src = live.sources.get(path);
    const bytes = inHand.get(path) ?? (src ? await run.reader.bytes(src.key) : undefined);
    // Bikeshed's bytes moved on since the loop read them: the next loop carries what is there then.
    if (!bytes || gitBlobSha(bytes) !== sha) return { skip: true, wrote: true };
    if (bytes.length <= INLINE_FILE_BYTES && inline + bytes.length <= MAX_INLINE_BYTES && isUtf8Text(bytes)) {
      inline += bytes.length;
      tree.push({ ...at, content: bytes.toString("utf8") });
      continue;
    }
    if (p.now() >= p.deadline) throw new HandOver();
    await guard(p);
    const content = bytes.toString("base64");
    let made: { sha?: unknown } | null;
    try {
      made = await write(p, api, `${repo}/git/blobs`, { content, encoding: "base64" }, content.length + 64);
    } catch (error) {
      if (error instanceof Paused && error.reason === "write-refused") return refuse(run, docId, planned, pr, true);
      throw error;
    }
    if (made?.sha !== sha) return refuse(run, docId, planned, pr, true);
    await rememberBlob(p, sha);
    uploaded.add(sha);
    tree.push({ ...at, sha });
  }
  await guard(p);
  const treeBody = { base_tree: start.tree, tree };
  let madeTree: { sha?: unknown } | null;
  try {
    madeTree = await write(p, api, `${repo}/git/trees`, treeBody, Buffer.byteLength(JSON.stringify(treeBody)));
  } catch (error) {
    if (!(error instanceof Paused && error.reason === "write-refused")) throw error;
    // As the send does: GitHub may no longer hold a blob remembered for it. Forgotten, they go again next loop.
    if (error.status === 422 && usedRemembered.size > 0) {
      const last = (await connectionRef(p.db, p.connId).get()).data()?.blobsForgottenAt as { toMillis?: () => number } | undefined;
      if (forgetsRemembered(last?.toMillis?.() ?? null, usedRemembered.values(), p.now())) {
        await forgetBlobs(p, undefined, { blobsForgottenAt: Timestamp.fromMillis(p.now()), dirty: true });
        return { stop: true };
      }
    }
    return refuse(run, docId, planned, pr, true);
  }
  if (typeof madeTree?.sha !== "string" || madeTree.sha === "") throw new GithubError("GitHub named no tree", 0, false);
  const message = pullTitle(fileName, (run.prefix ??= await conventional(s, api, repo, String(s.conn.branch))));
  const commitBytes = Buffer.byteLength(message) + 256;
  // Read live right before the commit is made, as the send does: a commit GitHub serves by its SHA is never made where it mustn't be.
  await pace(p, commitBytes);
  p.lastPostAt = undefined;
  if (await visibilityBlocks(s, api, repo, new Set([planned.root]), [docId], g.placed)) return { stop: true };
  await guard(p);
  let commit: unknown;
  try {
    commit = (await write(p, api, `${repo}/git/commits`, { message, tree: madeTree.sha, parents: [start.sha] }, commitBytes))?.sha;
  } catch (error) {
    if (error instanceof Paused && error.reason === "write-refused") return refuse(run, docId, planned, pr, true);
    throw error;
  }
  if (typeof commit !== "string" || commit === "") throw new GithubError("GitHub named no commit", 0, false);
  const data = g.listed.get(docId)!;
  const draft = draftOf(data);
  const paths = Object.fromEntries([...new Map([...Object.entries(planned.pull!.files), ...puts])].sort(([a], [b]) => byString(a, b)));
  const next: PullRecord = { ...pr, head: commit, paths, carried: { version: String(data.currentVersion), ...(draft ? { draft: draft.storagePrefix } : {}) } };
  if (!(await keepPr(p, docId, planned, pr, next))) return { skip: true, wrote: true };
  const moved = await moveBranch(run, docId, planned, next);
  if (moved !== "moved") return moved;
  await forgetBlobs(p, [...usedRemembered.keys(), ...uploaded]);
  return { pr: next };
}

/** Move the branch to the commit its `pr` names, the visibility read live just before, as the send moves its own. */
async function moveBranch(run: Run, docId: string, planned: PlannedItem, pr: PullRecord): Promise<"moved" | Carried> {
  const { s, api, repo, g } = run;
  const { p } = s;
  await pace(p, 256);
  if (await visibilityBlocks(s, api, repo, new Set([planned.root]), [docId], g.placed)) return { stop: true };
  await guard(p);
  try {
    await api.patch(`${repo}/git/refs/heads/${branchPath(pr.branch)}`, { sha: pr.head, force: false }, { timeoutMs: within(p, writeTimeoutMs(256)) }).finally(() => (p.lastPostAt = p.now()));
  } catch (error) {
    if (!refused(error)) throw error;
    // GitHub's words are undocumented: the branch alone says what happened.
    const after = await readHead(api, s.conn.repoId, pr.branch);
    if (after?.sha !== pr.head) return refuse(run, docId, planned, pr, after?.sha === pr.base);
  }
  return "moved";
}

/**
 * GitHub refused this document's pull request, or every name for its branch is in use: it is remembered for an hour, whatever `pr`
 * its record holds goes, a branch still its own (`ours`) is deleted, and it waits as it would have without one.
 */
async function refuse(run: Run, docId: string, planned: PlannedItem, pr: PullRecord | undefined, ours_: boolean): Promise<Carried> {
  await rememberUnreadable(run.s.p, [pullKey(docId)]);
  if (pr) await drop(run, docId, planned, pr, ours_);
  else await keepPr(run.s.p, docId, planned, "any", null);
  console.warn(`[github] pull request refused: ${run.s.p.connId}`);
  return { stands: { state: "held", reason: planned.reason ?? "changed-on-github", ...(planned.detail ? { detail: planned.detail } : {}) }, wrote: true };
}

/** Let a document's `pr` go, whatever its record holds, deleting `pr`'s branch when that is still its own: at its start or at its commit. */
async function drop(run: Run, docId: string, planned: PlannedItem, pr: PullRecord, ours_: boolean): Promise<void> {
  const { s, api } = run;
  if (ours_) {
    const there = await readHead(api, s.conn.repoId, pr.branch);
    if (there && (there.sha === pr.base || there.sha === pr.head)) {
      try {
        await paced(s.p, 256, () => deleteBranch(api, s.conn.repoId, pr.branch));
      } catch (error) {
        if (!refused(error)) throw error;
      }
    }
  }
  await keepPr(s.p, docId, planned, "any", null);
}
