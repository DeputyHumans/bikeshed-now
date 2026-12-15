// SPDX-License-Identifier: Apache-2.0
// Bringing new files on GitHub home: each unit the arrivals plan lets in made as a document, a bundle, a template or a design, in folders made as needed, as the mapping's owner on channel github, or said not to sync and why (SPEC §27).

/**
 * Ingest brings new files in for a mapping only in a loop where its inbound
 * plan has nothing left to do (lib/github/ingest.ts), from the arrivals plan
 * (lib/github/arrivals.ts): its reservations no unit needs are dropped, then
 * each unit is made, in path order, within the loop's budget, a unit the
 * loop has no room for waiting for the next (`waiting`, which its mapping
 * keeps as `arriving`). For each, in this order, and all or nothing:
 *
 * 1. **Read** every file before anything is written, the page first, read
 *    and judged as a revise's are, by the one reader ingest has for both
 *    (`readWhole`): an AGENTS.md, CLAUDE.md or GEMINI.md, judged by its path
 *    on the branch, holding a credential is not synced `credential-on-github`;
 *    then an LFS pointer `lfs-on-github`; then a file over 25 MB, or 100 MB for
 *    a picture, a film or a recording, `too-large-on-github`, and so is a unit
 *    over what a version holds, by the sizes GitHub lists before any is read.
 *    One GitHub fails to give is `unreadable-on-github`, and remembered as a
 *    revise's is, so within the hour it is said so at once, unread.
 * 2. **Compile** as an upload compiles it (`compileUpload`), its page given:
 *    a loose page is `index.md` or `index.html`, whatever its name, and a
 *    bundle's files sit at their paths in its directory. A template must load
 *    nothing from another site (`templateRefusal`). It must also come back to
 *    GitHub exactly as GitHub has it: every file it would send at the path
 *    and with the bytes GitHub has, and every file of it in its version, or
 *    the next pass would change one side. Any refusal is `invalid-on-github`,
 *    with its words.
 * 3. **Title** from front matter, the first heading, an HTML page's
 *    `<title>`, or a design's name, else its file's name without its
 *    extension, or its directory's.
 * 4. **Reserve** its id on its item record (`reserved`) before any byte is
 *    stored: a reservation's, else one from its title no document holds.
 * 5. **Folders** found by directory, or made, then the folder checked as an
 *    upload's is: one the owner may not add to is `no-access`.
 * 6. **Design**: its folder's, worn as an upload's would be.
 * 7. **Publish** under exactly that id, with GitHub's file name and head,
 *    and the record of what it agrees with GitHub in the document's own
 *    batch, so a pass that dies never makes a twin: one that landed is found
 *    by its record, whose paths the classifier then leaves alone. An id a
 *    document or a Storage claim holds already, a claim a pass that died
 *    left among them, drops the reservation, and the unit is made under an
 *    id neither holds, with a suffix (ruling 4b-R22).
 *
 * A unit refused after its reservation leaves nothing: the reservation is
 * dropped and a folder made only for it deleted, and so is one made for a
 * unit that waits for a later loop, which makes it again. Trust starts withdrawn, and
 * nobody is emailed. A page that came loose keeps one file at its path from
 * the start (`shown`, ruling 4b-R19), and brings what it shows
 * (lib/github/shown.ts): its page read first, then what it shows, two levels
 * deep and 200 files at most, each read and judged as the page is, one that
 * can't be carried skipped and the page coming in without it. Its version
 * sits at the lowest directory they share, each file at its path from there.
 * Each file it shows is its to write unless a record writes it already or a
 * page before it by path shows it too, in which case it holds a copy, kept in
 * its record's `shown.copies`, never sent. What a unit came to is kept for
 * the rest of the pass at this head, so a later loop goes on to the rest.
 *
 * What doesn't come in is said as the next pass will find it: once a unit
 * came in, the mapping is planned again with it, so a page its twin on
 * GitHub kept out is said to wait for the document that twin became
 * (`taken-in-bikeshed`), as a pass that finds the document there says, and
 * the list the send writes stays as it is, each page counted in the folder
 * at its directory as the loop leaves the folders, one a later unit made
 * included. No file or address is logged.
 */

import type { DocumentData, Firestore } from "firebase-admin/firestore";
import { Timestamp } from "firebase-admin/firestore";
import { createHash } from "node:crypto";
import { MAX_BUNDLE_FILES, MAX_VERSION_BYTES } from "../../config";
import { asDocId, docRef } from "../address";
import { inHand } from "../blobs";
import { isAgentInstructions } from "../credentials";
import { compileUpload } from "../design/bundle";
import { externalFetches } from "../design/fetches";
import { designForNew } from "../design/restyle";
import { resolveFolderTarget, slugify, uniqueDocId } from "../folders";
import { ManagementError, type ManagementContext } from "../management";
import { NameTaken, PublishRefusal, publishNewDocument } from "../publish";
import { templateRefusal } from "../templates";
import type { ArrivalPlan } from "./arrivals";
import { fileNameOf, type Space, type Unit } from "./classify";
import { gitBlobSha, isBlob, isUtf8Text } from "./gitsha";
import { IMPORTED_MODES } from "./inbound";
import { directoryOf, layoutOf } from "./layout";
import { connectionRef, ours, stillOurs } from "./lease";
import type { PageEntry } from "./outbound";
import { LeaseLost, type BranchRead, type SendBucket, type SendPass } from "./send";
import { assignWriters, pageRelIn, relIn, scanShown, versionRoot, versionRoom } from "./shown";

export type { PageEntry } from "./outbound";

/** One file of a unit as ingest reads it: where it is on the branch, its path in the version, and its git SHA. */
export interface ReadFile {
  repoPath: string;
  rel: string;
  sha: string;
}

/**
 * What reading a unit's files whole came to (lib/github/ingest.ts, `readWhole`): every one of them by its repository path, or
 * the hold the first that refuses it names, or no time left to read; with the bytes read, by the sizes GitHub lists.
 */
export type WholeRead =
  | { bytes: number; got: Map<string, Buffer> }
  | { bytes: number; hold: { reason: "unreadable-on-github" | "credential-on-github" | "lfs-on-github" | "too-large-on-github"; detail: string[] } }
  | { bytes: number; late: true };

/**
 * What ingest's loop holds that bringing a mapping's new files in needs: the
 * pass, the branch as it read it, the mapping and its owner acting through
 * GitHub, how to read a blob and make a folder as it does, and what the loop
 * has spent so far.
 */
export interface ArriveContext {
  p: SendPass;
  db: Firestore;
  conn: DocumentData;
  head: { sha: string; tree: string };
  read: BranchRead;
  /** The mapping's root folder, and the mapping. */
  root: string;
  mapping: { path: string; space: Space; ownerUid: string; ownerEmail: string };
  /** The mapping's owner, acting through GitHub (`githubActor`). */
  ctx: ManagementContext;
  /** The head the mapping compares from, which an import's record keeps (`over`, ruling R73). */
  over: string | null;
  bucket: () => SendBucket;
  /** Past the pass's deadline, once it has done some work. */
  past(): boolean;
  /** A unit's files read whole and judged in the order given, as a revise's are, by the one reader ingest has. */
  readWhole(files: ReadFile[]): Promise<WholeRead>;
  /** The folder at a directory of the mapping, made under the lease where missing; each folder made is added to `made`. */
  folderAt(dir: string, made: string[]): Promise<string>;
  /** The folders made for a unit that then didn't come in, deleted while nothing has reached them. */
  unmake(made: string[]): Promise<void>;
  /** The Bikeshed folder at a directory, or the nearest one above, the mapping's root at the least. */
  nearest(dir: string): string;
  /** A file brought in: its git SHA kept under the SHA-256 of its bytes, so the send reads none of it back. */
  hashed(sha256: string, value: { gitSha: string; text: boolean }): void;
  /** Bikeshed was written: the send lists the tree again. */
  wrote(): void;
  /**
   * What the loop has spent, across mappings and revises: bytes read by the sizes GitHub lists, units tried, and units taken
   * from the loop's documents. The first unit of a loop goes however large, and only a loop that tried none hands over.
   */
  spent: { bytes: number; tried: number; units: number };
  /** What each unit tried in this pass came to, at this head: a later loop says it again rather than trying it again. */
  memory: Map<string, PageEntry>;
  /**
   * What a unit refused for its bytes alone came to, as the connection remembers it across passes (`refusedUnits`, ruling 4b-R53):
   * `blobs` names its kind and every file's path and git SHA, so a head that changes any of them weighs it again, and so does the
   * hour passing, or Sync now.
   */
  lasting: { get(key: string, blobs: string): PageEntry | undefined; set(key: string, blobs: string, entry: PageEntry): void };
  /** The mapping's arrivals planned again, with the documents just made in it, each named in its folder and its paths claimed. */
  replan(made: Made[]): ArrivalPlan;
  /** Whether a loose page may show a file (lib/github/shown.ts `eligibility`). */
  eligible(path: string): boolean;
  /** The most bytes a file at this path may have, as the reader caps it: a picture's, a film's or a recording's, or any other file's. */
  fileCap(path: string): number;
  /**
   * Who writes what loose pages show, as this loop knows it: each repository path a record writes, by its docId, and each loose
   * page's own path and what it shows, by docId. A loose page made here adds its own, so a later one in the loop finds it.
   */
  owners: { writing: Map<string, string>; shows: Map<string, { page: string; shown: string[] }> };
}

/** A document a unit became: its folder, its file name, and every path its record accounts for on the branch. */
export interface Made {
  docId: string;
  folderId: string;
  fileName: string;
  claims: string[];
}

const byString = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
const join = (...parts: string[]) => parts.flatMap((p) => p.split("/")).filter((p) => p !== "").join("/");
const dirOf = (p: string) => p.slice(0, Math.max(p.lastIndexOf("/"), 0));
const MARKDOWN = /\.(md|markdown)$/i;
const imported = (e: { type: string; mode: string } | undefined) => !!e && e.type === "blob" && IMPORTED_MODES.includes(e.mode);

/**
 * Bring a mapping's new files in, as its arrivals plan says, within `budget`:
 * the documents and bytes the loop has left. Answers every page of the
 * mapping that doesn't come in, in path order, how many units wait for a
 * later loop, and `deadline` when the pass must hand over, `lost` when
 * another attempt holds the lease.
 */
export async function bringIn(
  run: ArriveContext,
  plan: ArrivalPlan,
  budget: { documents: number; bytes: number },
): Promise<{ notSynced: PageEntry[]; waiting: number; outcome: "done" | "deadline" | "lost" }> {
  const said = (p: ArrivalPlan): PageEntry[] =>
    p.notSynced.map((n) => ({
      root: run.root,
      path: n.path,
      state: "refused",
      reason: n.reason,
      ...(n.detail ? { detail: [...n.detail] } : {}),
      ...(n.folder !== undefined ? { folder: n.folder } : {}),
    }));
  /** The units this loop tried that didn't come in, each with what it came to. */
  const refused: PageEntry[] = [];
  const made: Made[] = [];
  const done = (waiting: number, outcome: "done" | "deadline" | "lost" = "done") => {
    // Said as the next pass finds it: with what came in, a refused unit still to come in, and the plan's own words for the rest.
    const again = made.length > 0 && outcome === "done" ? run.replan(made) : plan;
    const coming = new Set(again.actions.flatMap((a) => (a.kind === "create" ? [a.unit.path] : [])));
    // Each counted in the folder at its directory, or the nearest above, as the loop leaves them: a page refused before a later
    // unit made its folder is that folder's, as the next pass finds it. A unit's path is its own directory's or file's, so the
    // folder it would go in is at the directory above it.
    const notSynced = [...said(again), ...refused.filter((e) => coming.has(e.path))].map((e) => ({ ...e, folder: run.nearest(dirOf(e.path)) }));
    return { notSynced: notSynced.sort((a, b) => byString(a.path, b.path)), waiting, outcome };
  };
  try {
    for (const a of plan.actions) if (a.kind === "drop") await drop(run, a.docId);
    const startBytes = run.spent.bytes;
    let taken = 0;
    let waiting = 0;
    let full = false;
    for (const a of plan.actions) {
      if (a.kind !== "create") continue;
      const { unit } = a;
      const key = `${run.root}\n${unit.path}`;
      const known = run.memory.get(key);
      if (known) {
        refused.push(known);
        continue;
      }
      // Refused for what its files are, at these very blobs, by a pass before: said again, none of it read.
      const blobs = [unit.kind, ...unit.files.map((path) => `${path} ${run.read.github.get(path)?.sha ?? ""}`)].join("\n");
      const kept = run.lasting.get(key, blobs);
      if (kept) {
        refused.push(kept);
        run.memory.set(key, kept);
        continue;
      }
      if (full || taken >= budget.documents) {
        waiting += 1;
        continue;
      }
      if (run.past()) return done(waiting, "deadline");
      taken += 1;
      run.spent.units += 1;
      const refuse = (entry: PageEntry) => {
        refused.push(entry);
        run.memory.set(key, entry);
        run.spent.tried += 1;
      };
      // What needs nothing read: a unit over what a version holds.
      const early = before(run, unit);
      if (early) {
        refuse(early);
        continue;
      }
      const listed = unit.files.reduce((n, p) => n + (run.read.github.get(p)?.size ?? 0), 0);
      // The first unit of a loop goes however large; a later one waits for a loop of its own, and so does every unit after it.
      if (run.spent.bytes > 0 && run.spent.bytes - startBytes + listed > budget.bytes) {
        full = true;
        taken -= 1;
        run.spent.units -= 1;
        waiting += 1;
        continue;
      }
      // What is left of the loop's bytes for what a loose page shows, by the sizes GitHub lists; the first unit of a loop has no limit.
      const room = run.spent.bytes > 0 ? budget.bytes - (run.spent.bytes - startBytes) : null;
      const got = await bringOne(run, unit, a.docId, room);
      if ("full" in got) {
        // What it shows doesn't fit what is left of the loop: it and every unit after it wait for a loop of their own.
        full = true;
        taken -= 1;
        run.spent.units -= 1;
        waiting += 1;
        continue;
      }
      if ("late" in got) {
        // No time left to read it: with nothing tried yet the pass hands over; otherwise it and the rest wait for the next loop.
        if (run.spent.tried === 0) return done(waiting, "deadline");
        full = true;
        waiting += 1;
        continue;
      }
      if ("entry" in got) {
        refuse(got.entry);
        if (got.lasting) run.lasting.set(key, blobs, got.entry);
      } else {
        run.spent.tried += 1;
        if ("waits" in got) waiting += 1;
        else made.push(got.made);
      }
    }
    return done(waiting);
  } catch (error) {
    if (error instanceof LeaseLost) return done(0, "lost");
    throw error;
  }
}

/** `lasting`: refused for what its files are, which the same blobs always come to again; anything Bikeshed decides is not. */
type One = { made: Made } | { entry: PageEntry; lasting?: true } | { waits: true } | { late: true } | { full: true };

/** A page entry for a unit that doesn't come in, in the folder at its directory or the nearest above. */
const entryOf = (run: ArriveContext, unit: Unit, reason: PageEntry["reason"], detail?: string[], state: PageEntry["state"] = "refused"): PageEntry => ({
  root: run.root,
  path: unit.path,
  state,
  reason,
  ...(detail ? { detail } : {}),
  folder: run.nearest(unit.dir),
});

/** What refuses a unit before anything of it is read: more than a version holds. A file GitHub couldn't give within the hour is the reader's. */
function before(run: ArriveContext, unit: Unit): PageEntry | null {
  const listed = unit.files.map((p) => ({ path: p, size: run.read.github.get(p)?.size ?? 0 }));
  if (listed.length > MAX_BUNDLE_FILES) return entryOf(run, unit, "too-large-on-github", [unit.path]);
  if (listed.reduce((n, f) => n + f.size, 0) > MAX_VERSION_BYTES) {
    const largest = [...listed].sort((x, y) => y.size - x.size || byString(x.path, y.path))[0];
    return entryOf(run, unit, "too-large-on-github", [largest.path]);
  }
  return null;
}

/** One unit, read, compiled, reserved, filed and published, in that order; refused at any step, nothing of it is left. */
async function bringOne(run: ArriveContext, unit: Unit, reserved: string | undefined, room: number | null): Promise<One> {
  const loose = unit.path === unit.page;
  const kind = unit.kind === "template" ? "template" : unit.kind === "design" ? "design" : "document";
  const said = (reason: PageEntry["reason"], detail?: string[], state?: PageEntry["state"]): One => ({ entry: entryOf(run, unit, reason, detail, state) });
  /** Refused for what its files are: the same blobs come to it again. */
  const lasting = (one: One): One => ({ ...one, lasting: true }) as One;
  const invalid = (message: string) => said("invalid-on-github", [unit.page, message]);
  // A file GitHub didn't give is remembered by its blob already (`unreadable`); a credential, LFS or a size is the bytes' own.
  const heldFor = (hold: { reason: PageEntry["reason"]; detail: string[] }) =>
    hold.reason === "unreadable-on-github" ? said(hold.reason, hold.detail, "held") : lasting(said(hold.reason, hold.detail, "refused"));

  // 1. Read, the page first, every file before anything is written, and judged as a revise's are; a loose page's, then what it shows.
  let read: Exclude<Loose, { late: true } | { hold: unknown } | { full: true }>;
  if (loose) {
    const got = await readLoose(run, unit, reserved, kind, room);
    if ("late" in got) return { late: true };
    if ("full" in got) return { full: true };
    if ("hold" in got) return heldFor(got.hold);
    read = got;
  } else {
    const relOf = (path: string) => path.slice(unit.path.length + 1);
    const order = [unit.page, ...unit.files.filter((p) => p !== unit.page)];
    const whole = await run.readWhole(order.map((path) => ({ repoPath: path, rel: relOf(path), sha: run.read.github.get(path)!.sha })));
    run.spent.bytes += whole.bytes;
    if ("late" in whole) return { late: true };
    if ("hold" in whole) return heldFor(whole.hold);
    read = { files: unit.files.map((path) => ({ repoPath: path, rel: relOf(path), data: whole.got.get(path)! })), pageRel: relOf(unit.page), base: unit.dir, copies: [], shown: [] };
  }
  const { pageRel, base } = read;

  // 2. Compile, as an upload of these files with this page compiles.
  const fallback = loose ? unit.name.replace(/\.[^.]+$/, "") : unit.name;
  const files = read.files.map((f) => ({ rel: f.rel, data: f.data }));
  const compiled = await compileUpload(
    { files, entry: pageRel, format: kind === "design" ? "design" : MARKDOWN.test(pageRel) ? "markdown" : "html", archive: !loose },
    fallback,
    { entry: pageRel, ...(kind === "design" ? { asDesign: true } : {}) },
  );
  if ("error" in compiled) return lasting(invalid(compiled.error));
  if (kind === "template") {
    const loads = templateRefusal(compiled.files, externalFetches);
    if (loads) return lasting(invalid(loads));
  }

  // It must come back to GitHub exactly as GitHub has it, or the next pass would change one side of it. A copy is never sent.
  const fileName = fileNameOf(unit);
  const recordPath = join(unit.dir, loose ? fileName : directoryOf(kind, fileName));
  const inHandAt = new Map(compiled.files.filter(inHand).map((f) => [f.rel, f.data]));
  const layout = layoutOf({
    kind,
    format: compiled.format,
    fileName,
    dir: unit.dir,
    files: compiled.files.map((f) => ({ rel: f.rel, size: inHand(f) ? f.data.length : f.size })),
    entry: compiled.entry,
    sourceEntry: compiled.sourceEntry ?? null,
    ...(loose ? { loose: { base, copies: read.copies.map((p) => relIn(base, p)), at: {} } } : { shape: "directory" as const }),
  });
  if (recordPath !== unit.path) return lasting(invalid(`It would sit at ${recordPath} here, not where GitHub has it.`));
  for (const f of read.files) if (!inHandAt.has(f.rel)) return lasting(invalid(`It would leave ${f.repoPath} out.`));
  const gitOf: Record<string, { gitSha: string; text: boolean }> = {};
  for (const { repoPath, rel } of layout.paths) {
    const data = inHandAt.get(rel);
    const e = run.read.github.get(repoPath);
    if (!data || !imported(e) || !isBlob(data, e!.sha)) return lasting(invalid(`It would send ${repoPath} back to GitHub changed.`));
    gitOf[createHash("sha256").update(data).digest("hex")] = { gitSha: e!.sha, text: isUtf8Text(data) };
  }
  // A copy's bytes are known as the send keys them too, so it reads none of them back to compare.
  const copies: Record<string, string> = {};
  for (const path of read.copies) {
    const data = inHandAt.get(relIn(base, path))!;
    copies[path] = run.read.github.get(path)!.sha;
    gitOf[createHash("sha256").update(data).digest("hex")] = { gitSha: copies[path], text: isUtf8Text(data) };
  }

  // 3. Its title, as an upload's.
  const title = compiled.title;

  // 4. Its id, reserved before any byte is stored.
  let docId = reserved ?? (await choose(run, title, false));
  if (!(await reserve(run, docId, unit.page))) {
    docId = await choose(run, title, true);
    if (!(await reserve(run, docId, unit.page))) return { waits: true };
  }

  // 5. Its folders, found or made, and the folder it goes in checked as an upload's is.
  const made: string[] = [];
  const undo = async () => {
    await run.unmake(made);
    await drop(run, docId);
  };
  const waitsFor = async (): Promise<One> => {
    await run.unmake(made);
    return { waits: true };
  };
  const target = await (async () => {
    try {
      const folderId = await run.folderAt(unit.dir, made);
      const resolved = await resolveFolderTarget(run.db, folderId, run.ctx.caller, kind);
      if (!resolved.ok) throw new ManagementError(resolved.status, resolved.error);
      return resolved;
    } catch (error) {
      if (!(error instanceof ManagementError)) throw error;
      return error;
    }
  })();
  if (target instanceof ManagementError) {
    console.warn(`[github] arrive refused: ${run.p.connId} ${target.status}`);
    await undo();
    return target.status === 403 || target.status === 404 ? said("no-access") : invalid(target.message);
  }

  // 6. Its folder's design, worn as an upload's would be.
  const dressed = await designForNew(run.db, run.ctx.caller, compiled, { folderId: target.id, title });
  if ("status" in dressed) {
    await undo();
    return invalid(dressed.error);
  }

  // 7. Made under exactly that id, its record in its own batch: what it writes in its paths, what it holds as a copy beside them.
  const writes = read.files.map((f) => f.repoPath).filter((path) => !Object.hasOwn(copies, path));
  const paths = Object.fromEntries(writes.map((path) => [path, run.read.github.get(path)!.sha]));
  const items = connectionRef(run.db, run.p.connId).collection("items");
  for (let attempt = 0; ; attempt++) {
    await guard(run);
    const id = docId;
    try {
      await publishNewDocument({
        db: run.db,
        actor: run.ctx.actor,
        ownerEmail: run.mapping.ownerEmail,
        ownerUid: run.mapping.ownerUid,
        compiled: dressed.compiled,
        copies: dressed.copies,
        binding: dressed.binding,
        ...(kind === "template" ? { kind: "template" as const } : {}),
        title,
        folderId: target.id,
        parentMembership: target.membership,
        parentMarker: target.marker,
        docId: id,
        exact: true,
        fileName,
        versionFields: { github: { commit: run.head.sha, conn: run.p.connId } },
        // What it agrees with GitHub, over its reservation, in the batch that makes it: never one without the other.
        together: (batch, versionId) => {
          batch.set(items.doc(id), {
            root: run.root,
            path: recordPath,
            paths,
            version: versionId,
            commit: run.head.sha,
            at: Timestamp.fromMillis(run.p.now()),
            gitOf,
            ...(run.over !== null ? { over: run.over } : {}),
            // A page that came loose stays one file at its path (ruling 4b-R19), its version's root where it was laid out from.
            ...(loose ? { shown: { base, copies } } : {}),
          });
          // And its marker keeps that root, so back from the Trash, its record gone, it is laid out loose again (ruling 4b-R47).
          if (loose) batch.set(docRef(run.db, asDocId(id)), { sync: { base } }, { merge: true });
        },
      });
    } catch (error) {
      if (error instanceof NameTaken) {
        // Its id is held, by a document or by the Storage claim of a pass that died: the reservation goes, and one neither
        // holds is reserved in its place (ruling 4b-R22).
        await drop(run, id);
        // Waiting for a later loop, which makes its folders again: none is left made only for it meanwhile.
        if (attempt > 0) return waitsFor();
        docId = await choose(run, title, true);
        if (!(await reserve(run, docId, unit.page))) return waitsFor();
        continue;
      }
      if (!(error instanceof PublishRefusal)) throw error;
      console.warn(`[github] arrive refused: ${run.p.connId} ${error.code}`);
      await undo();
      if (error.code === "too-large") {
        const largest = [...unit.files].sort((x, y) => (run.read.github.get(y)?.size ?? 0) - (run.read.github.get(x)?.size ?? 0) || byString(x, y))[0];
        return lasting(said("too-large-on-github", [largest]));
      }
      if (error.code === "credential") return lasting(said("credential-on-github", [unit.files.find((p) => isAgentInstructions(p)) ?? unit.page]));
      return invalid(error.message);
    }
    run.wrote();
    for (const rel of [...layout.paths.map((x) => x.rel), ...read.copies.map((path) => relIn(base, path))]) {
      const data = inHandAt.get(rel)!;
      run.hashed(createHash("sha256").update(data).digest("hex"), { gitSha: gitBlobSha(data, run.p.format), text: isUtf8Text(data) });
    }
    if (loose) {
      // A later page in the loop finds what this one writes and shows.
      for (const path of writes) if (!run.owners.writing.has(path)) run.owners.writing.set(path, id);
      run.owners.shows.set(id, { page: unit.page, shown: read.shown });
    }
    return { made: { docId: id, folderId: target.id ?? run.root, fileName, claims: loose ? [unit.page, ...read.shown] : [unit.path, ...unit.files] } };
  }
}

/** A unit's files as read: each with its path in the version, the page's, where its version's root sits, and a loose page's copies and what it shows. */
type Loose =
  | { late: true }
  | { full: true }
  | { hold: { reason: "unreadable-on-github" | "credential-on-github" | "lfs-on-github" | "too-large-on-github"; detail: string[] } }
  | { files: { repoPath: string; rel: string; data: Buffer }[]; pageRel: string; base: string; copies: string[]; shown: string[] };

/**
 * A loose page and what it shows, read before anything is written: the page
 * first, judged as a revise's is, then what it shows (lib/github/shown.ts
 * `scanShown`), best effort (ruling 4b-R34). By the sizes GitHub lists,
 * before any is read, a file over its own cap, or one that would take the
 * version past what a version holds, files or bytes, is left out, in the
 * order the page shows them, and never read; and when what is left fits
 * none of the loop's remaining bytes (`room`, null for the loop's first
 * unit), the page waits for a loop of its own (`full`), only its page and
 * stylesheets read. Each file is then read and judged on its own, so one in
 * LFS, a link or not given by GitHub is skipped and the page comes in
 * without it, as is one the layout couldn't send back where it is. Its
 * version's root is the lowest directory the page and what it carries share.
 * Each file it carries is its to write but where `assignWriters` gives it to
 * another page: that one is a copy. Nothing it leaves out is kept.
 */
async function readLoose(run: ArriveContext, unit: Unit, reserved: string | undefined, kind: "document" | "template" | "design", room: number | null): Promise<Loose> {
  const markdown = MARKDOWN.test(unit.name);
  const shaOf = (path: string) => run.read.github.get(path)!.sha;
  const page = await run.readWhole([{ repoPath: unit.page, rel: markdown ? "index.md" : "index.html", sha: shaOf(unit.page) }]);
  run.spent.bytes += page.bytes;
  if ("late" in page) return { late: true };
  if ("hold" in page) return { hold: page.hold };
  const pageData = page.got.get(unit.page)!;
  const got = new Map<string, Buffer>();
  const failed = new Set<string>();
  let late = false;
  const one = async (path: string): Promise<Buffer | null> => {
    if (got.has(path)) return got.get(path)!;
    if (late || failed.has(path)) return null;
    const each = await run.readWhole([{ repoPath: path, rel: path, sha: shaOf(path) }]);
    run.spent.bytes += each.bytes;
    if ("late" in each) {
      late = true;
      return null;
    }
    if (!("got" in each)) {
      failed.add(path);
      return null;
    }
    got.set(path, each.got.get(path)!);
    return got.get(path)!;
  };
  const sizeOf = (path: string) => run.read.github.get(path)?.size ?? 0;
  const room_ = versionRoom(1, run.read.github.get(unit.page)?.size ?? pageData.length, { files: MAX_BUNDLE_FILES, bytes: MAX_VERSION_BYTES, fileCap: run.fileCap }, sizeOf);
  const shown = await scanShown(unit.page, pageData.toString("utf8"), async (path) => (await one(path))?.toString("utf8") ?? null, run.read.github, run.mapping.path, run.eligible, room_.admit);
  if (late) return { late: true };
  if (room !== null && room_.bytes() > room) return { full: true };
  let carried: string[] = [];
  for (const path of shown) {
    const data = await one(path);
    if (late) return { late: true };
    if (data !== null) carried.push(path);
  }
  const key = reserved ?? `\u0000${unit.page}`;
  const writers = assignWriters(Object.fromEntries([...run.owners.shows, [key, { page: unit.page, shown: carried }]]), Object.fromEntries(run.owners.writing));
  for (;;) {
    const base = versionRoot(unit.page, carried);
    const pageRel = pageRelIn(unit.page, base);
    const files = [{ repoPath: unit.page, rel: pageRel, data: pageData }, ...carried.map((path) => ({ repoPath: path, rel: relIn(base, path), data: got.get(path)! }))];
    const copies = carried.filter((path) => writers[path] !== key);
    // What the layout couldn't send back where it is, a name a clone can't hold say, can't be carried either.
    const out = layoutOf({
      kind,
      format: markdown ? "markdown" : "html",
      fileName: unit.name,
      dir: unit.dir,
      files: files.map((f) => ({ rel: f.rel, size: f.data.length })),
      entry: markdown ? null : pageRel,
      sourceEntry: markdown ? pageRel : null,
      loose: { base, copies: copies.map((path) => relIn(base, path)), at: {} },
    });
    const left = new Set(out.left.filter((l) => l.why !== "copy" && l.why !== "rendered").map((l) => l.rel));
    const drop = files.filter((f) => f.repoPath !== unit.page && left.has(f.rel)).map((f) => f.repoPath);
    if (drop.length === 0) return { files, pageRel, base, copies, shown: carried };
    carried = carried.filter((path) => !drop.includes(path));
  }
}

/**
 * An id for a new document from its title: the one no document holds, as an
 * upload gets; `suffixed`, one with a suffix that neither a document nor a
 * Storage claim holds, for a unit whose own id was taken (ruling 4b-R22).
 */
async function choose(run: ArriveContext, title: string, suffixed: boolean): Promise<string> {
  if (!suffixed) return uniqueDocId(run.db, slugify(title));
  for (let i = 0; i < 5; i++) {
    const id = await uniqueDocId(run.db, slugify(title), true);
    const claim = `docs/${id}/claim`;
    const [found] = await run.bucket().getFiles({ prefix: claim });
    if (!found.some((f) => f.name === claim)) return id;
  }
  throw new Error("could not allocate a document id");
}

/**
 * Reserve `docId` for the unit whose page is `page`, under the lease: false
 * when another record holds that id, a reservation for another page or a
 * document's record. A reservation for this page already is kept as it is.
 */
async function reserve(run: ArriveContext, docId: string, page: string): Promise<boolean> {
  const ref = connectionRef(run.db, run.p.connId).collection("items").doc(docId);
  const got = await run.db.runTransaction(async (tx) => {
    const c = await tx.get(connectionRef(run.db, run.p.connId));
    if (!c.exists || !ours(run.p, c.data()?.lease)) return "lost" as const;
    const snap = await tx.get(ref);
    const had = snap.data();
    if (snap.exists) return had?.reserved !== undefined && had.paths === undefined && had.root === run.root && had.path === page;
    tx.set(ref, { root: run.root, path: page, reserved: { at: Timestamp.fromMillis(run.p.now()) } });
    return true;
  });
  if (got === "lost") throw new LeaseLost();
  if (got) run.wrote();
  return got;
}

/** A reservation dropped, under the lease, only while it is still one. */
async function drop(run: ArriveContext, docId: string): Promise<void> {
  const ref = connectionRef(run.db, run.p.connId).collection("items").doc(docId);
  const got = await run.db.runTransaction(async (tx) => {
    const c = await tx.get(connectionRef(run.db, run.p.connId));
    if (!c.exists || !ours(run.p, c.data()?.lease)) return "lost" as const;
    const snap = await tx.get(ref);
    const had = snap.data();
    if (!snap.exists || had?.reserved === undefined || had.paths !== undefined) return false;
    tx.delete(ref);
    return true;
  });
  if (got === "lost") throw new LeaseLost();
  if (got) run.wrote();
}

async function guard(run: ArriveContext): Promise<void> {
  if (!(await stillOurs(run.db, run.p.connId, run.p))) throw new LeaseLost();
}
