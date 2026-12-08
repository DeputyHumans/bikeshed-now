// SPDX-License-Identifier: Apache-2.0
// Which units new on GitHub come into Bikeshed, and where, and which wait and why, weighed against the names Bikeshed holds (SPEC §27).

import { fileNameOf, type Classified, type PageReason, type Space, type Unit } from "./classify";
import { fileKeys, nameKey } from "./names";

/**
 * The arrivals plan reads what the classifier made of a mapping's files on
 * GitHub (lib/github/classify.ts) against the mapping's folders in Bikeshed as
 * they are now. It is pure: no read, no clock, the same answer however its
 * input is ordered. Ingest brings in what it plans.
 *
 * A unit comes into the Bikeshed folder at its directory, any folders on the
 * way there that Bikeshed hasn't got to be made beneath the nearest one it
 * has. A folder of exactly a directory's name is that directory's folder.
 * Otherwise a name Bikeshed holds is in the way when its keys meet the keys
 * of the item that would sit beside it, as Bikeshed judges names beside each
 * other (N5, ruling 4b-R17): a document's file name and its directory form, a
 * folder's name alone, each by `nameKey`, so in any letter case and normal
 * form. It is weighed in two places: the first folder the unit needs made,
 * against the folder that would hold it, and the unit itself, by the keys of
 * the file name it would have (`fileNameOf`), in the folder it lands in.
 * A path a record holds on the branch holds its name in its directory too
 * (`claimed`), whatever Bikeshed has done with its document since: one in
 * the Trash with GitHub's change kept (ruling R69), one Bikeshed moved or
 * renamed before the send has moved its file, or the place a record keeps
 * for GitHub's rename while its document waits. It is weighed at every
 * directory on the way, beneath a folder still to be made too, since what
 * came in beside it would be a second document for one path in a clone, and
 * the rename it waits on would read as a removal; so it waits as a name in
 * Bikeshed's way does.
 *
 * A page GitHub has at exactly the path of a document never sent, a file of
 * exactly its file name in exactly its folder, is that document's, not a
 * twin of it (call 11): it doesn't come in, and it is no page entry either,
 * since the send meets GitHub's file there and adopts it when it is the
 * same, or carries the document's copy in a pull request instead
 * (lib/github/outbound.ts). So is every unit, and every page that won't
 * sync, at or beneath the directory a document never sent is laid out at,
 * when GitHub's directory is that document's (`unsentDirs`,
 * lib/github/classify.ts `directoryReading`, rulings 5a-R31, 5a-R37,
 * 5a-R39): every page there one it writes, however the classifier reads it,
 * a bundle, a folder of pages, or a page whose name isn't `index`, or the
 * unit it comes back as holding pages more; and the send adopts it or
 * carries the document's copy in a pull request. Unless something else is in
 * its way too: the document's directory then waits as a directory in the way
 * does. A directory holding a page that document doesn't write, no such
 * unit, is the other kind (ruling 5a-R36), and one holding a file of it in
 * another letter case waits as letter case does: what is there is in its way
 * as any name is.
 *
 * A unit in the way doesn't come in: it is not synced `taken-in-bikeshed`,
 * naming the first name in its way. A directory in the way is one entry, and
 * accounts for everything beneath it, as a directory the classifier reports
 * does: what the classifier says of anything beneath it, a link or a case
 * twin, is not said as well, so each problem counts once, and so is what it
 * says beneath a directory it reports as a twin (ruling 4b-R24). Neither side
 * is renamed or written over, and once either is renamed the unit comes in. A page or a unit beside a directory a record claims
 * comes out of the classifier whatever its name, so it is here, against the
 * name the record's document holds in Bikeshed and the record's own path,
 * that it waits.
 *
 * Pages the classifier says won't sync keep its reasons. Every page that
 * isn't synced names the Bikeshed folder at its directory, or the nearest one
 * above (`folder`), so its folder's rollup can count it.
 *
 * A reservation is the id a unit's document is made under, written before any
 * of its bytes are stored: one for a page that comes in is reused for it, the
 * first by id when there are two, and every other is dropped, since no unit
 * needs it.
 */

export interface ArrivalInput {
  /** The mapping, with its space as the classifier read it. */
  mapping: { folderId: string; path: string; space: Space };
  classified: Classified;
  /** Every live folder in the mapping's tree, its root included, with its directory on the branch. */
  folders: Record<string, { parentId: string | null; name: string; dir: string }>;
  /**
   * Per folder id, the names it holds: its live documents' file names, and its live subfolders' names. `unsent` are those of its
   * documents never sent, no record naming a file of theirs: a page at exactly one's path is that document's. `unsentDirs` are those
   * of them laid out as a directory GitHub holds as theirs (`directoryReading` reads it `own`), each by that directory's name, with
   * its file name: all there is that document's (rulings 5a-R31, 5a-R37, 5a-R39).
   */
  names: Record<string, { documents: string[]; folders: string[]; unsent?: string[]; unsentDirs?: Record<string, string> }>;
  /** Each reserved id, with the page path it was reserved for. */
  reservations: Record<string, { path: string }>;
  /**
   * Every path on the branch a record accounts for (ruling 4b-R20), but what .bikeshedignore leaves alone: each holds its name in
   * its directory as a document holds its file name in its folder, whatever Bikeshed has done with its document since.
   */
  claimed?: string[];
}

export type ArrivalAction =
  /** `docId` is its reservation's. */
  | { kind: "create"; unit: Unit; docId?: string }
  /** A reservation no unit needs. */
  | { kind: "drop"; docId: string };

export interface ArrivalPlan {
  /** Drops first, by id, then creates in unit path order. */
  actions: ArrivalAction[];
  /** In path order. */
  notSynced: { path: string; reason: PageReason | "taken-in-bikeshed"; detail?: string[]; folder?: string }[];
}

/** Code-unit order, never the locale's, so a plan is the same on every machine. */
const byString = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
const join = (...parts: string[]) => parts.filter((p) => p !== "").join("/");
const dirOf = (p: string) => p.slice(0, Math.max(p.lastIndexOf("/"), 0));
const meets = (a: ReadonlySet<string>, b: ReadonlySet<string>) => [...a].some((k) => b.has(k));

export function planArrivals(input: ArrivalInput): ArrivalPlan {
  const { mapping } = input;
  const prefix = mapping.path === "" ? "" : mapping.path + "/";
  /** Each Bikeshed folder by its directory, the mapping's own root at the mapping's path. */
  const atDir = new Map<string, string>();
  for (const id of Object.keys(input.folders).sort(byString)) if (!atDir.has(input.folders[id].dir)) atDir.set(input.folders[id].dir, id);
  atDir.set(mapping.path, mapping.folderId);
  const namesOf = (folderId: string): ArrivalInput["names"][string] => (Object.hasOwn(input.names, folderId) ? input.names[folderId] : { documents: [], folders: [] });

  /** The Bikeshed folder at `dir`, or the nearest one above it. */
  const nearest = (dir: string): string => {
    for (let d = dir; d.startsWith(prefix) && d.length > mapping.path.length; d = dirOf(d)) {
      const id = atDir.get(d);
      if (id !== undefined) return id;
    }
    return mapping.folderId;
  };

  /** Each name a record holds on the branch, by its directory. */
  const claimedIn = new Map<string, string[]>();
  for (const p of input.claimed ?? []) {
    const d = dirOf(p);
    (claimedIn.get(d) ?? claimedIn.set(d, []).get(d)!).push(d === "" ? p : p.slice(d.length + 1));
  }

  /**
   * The first name, in code-unit order, in the way of `keys` at `dir`: each document's file name and its directory form, and each
   * folder's name alone, that the folder there holds (none, `null`, for one still to be made), and each name a record holds there.
   */
  const inTheWay = (folderId: string | null, dir: string, keys: ReadonlySet<string>, joins?: string): string | undefined => {
    const held = folderId === null ? { documents: [], folders: [] } : namesOf(folderId);
    const met = [
      ...held.documents.filter((n) => n !== joins && meets(fileKeys(n), keys)),
      ...held.folders.filter((n) => keys.has(nameKey(n))),
      ...(claimedIn.get(dir) ?? []).filter((n) => meets(fileKeys(n), keys)),
    ];
    return met.sort(byString)[0];
  };

  /**
   * Each directory GitHub holds as a never-sent document's own shape (`unsentDirs`): the folder that document is in, its file name,
   * and the first name in its way there but its own, if any.
   */
  const own = new Map<string, { folder: string; fileName: string; inWay?: string }>();
  for (const id of Object.keys(input.names).sort(byString)) {
    const dirs = input.names[id].unsentDirs ?? {};
    const at = id === mapping.folderId ? mapping.path : Object.hasOwn(input.folders, id) ? input.folders[id].dir : undefined;
    if (at === undefined) continue;
    for (const name of Object.keys(dirs).sort(byString)) {
      const inWay = inTheWay(id, at, fileKeys(dirs[name]), dirs[name]);
      own.set(join(at, name), { folder: id, fileName: dirs[name], ...(inWay !== undefined ? { inWay } : {}) });
    }
  }
  /** The never-sent document's own directory a path lies at or beneath, if any. */
  const ownAt = (path: string): { dir: string; folder: string; inWay?: string } | undefined => {
    for (let d = path; d.length > mapping.path.length && d.startsWith(prefix); d = dirOf(d)) {
      const o = own.get(d);
      if (o) return { dir: d, ...o };
    }
    return undefined;
  };

  /**
   * Where a unit stands: it comes in, it is the never-sent document's whose exact path it is (`joins`), or the directory or unit in
   * the way, the name in its way, and the folder it would be in.
   */
  const weigh = (unit: Unit): { path: string; name: string; folder: string } | "joins" | null => {
    // At or beneath a never-sent document's own directory: that document's, unless something else is in its way (rulings 5a-R37, 5a-R39).
    const mine = ownAt(unit.path);
    if (mine) return mine.inWay === undefined ? "joins" : { path: mine.dir, name: mine.inWay, folder: mine.folder };
    let at = mapping.folderId;
    let dir = mapping.path;
    /** Past the first folder to be made: the folders beneath it are new, and hold nothing in Bikeshed yet. */
    let making = false;
    for (const part of unit.dir.slice(prefix.length).split("/").filter((p) => p !== "")) {
      const parent = dir;
      dir = join(dir, part);
      const sub = making ? undefined : atDir.get(dir);
      if (sub !== undefined) {
        at = sub;
        continue;
      }
      // A folder to be made: weighed where it would go, against the folder there and what records hold beside it on the branch.
      const name = inTheWay(making ? null : at, parent, new Set([nameKey(part)]));
      if (name !== undefined) return { path: dir, name, folder: at };
      making = true;
    }
    // A page of exactly a never-sent document's name beside it: that document's, unless something else is in its way too (call 11).
    const exact = !making && unit.path === unit.page && (unit.kind === "markdown" || unit.kind === "html") && (namesOf(at).unsent ?? []).includes(unit.name) ? unit.name : undefined;
    const name = inTheWay(making ? null : at, unit.dir, fileKeys(fileNameOf(unit)), exact);
    if (name === undefined) return exact !== undefined ? "joins" : null;
    return { path: unit.path, name, folder: at };
  };

  const notSynced = new Map<string, ArrivalPlan["notSynced"][number]>();
  for (const n of input.classified.notSynced) {
    // In a never-sent document's own directory, a twin of another of its pages say: that document's, never an entry of its own. One
    // in its way waits as the directory, which accounts for everything beneath it.
    const mine = ownAt(n.path);
    if (mine && mine.inWay === undefined) continue;
    notSynced.set(n.path, { path: n.path, reason: n.reason, ...(n.detail ? { detail: [...n.detail] } : {}), folder: nearest(dirOf(n.path)) });
  }
  const coming: Unit[] = [];
  for (const unit of [...input.classified.units].sort((a, b) => byString(a.path, b.path))) {
    const taken = weigh(unit);
    if (taken === null) coming.push(unit);
    else if (taken === "joins") continue;
    else notSynced.set(taken.path, { path: taken.path, reason: "taken-in-bikeshed", detail: [taken.name], folder: taken.folder });
  }

  // A directory reported whole accounts for everything beneath it: nothing else is said there (ruling 4b-R24).
  const whole = [...notSynced.values()].filter((n) => n.reason === "taken-in-bikeshed" || n.reason === "name-clash-on-github").map((n) => n.path);
  for (const path of [...notSynced.keys()]) if (whole.some((dir) => path.startsWith(`${dir}/`))) notSynced.delete(path);

  // A reservation is the id its page's document is made under: the first by id for a page that comes in, and no other.
  const reserved = new Map<string, string>();
  for (const docId of Object.keys(input.reservations).sort(byString)) {
    const page = input.reservations[docId].path;
    if (!reserved.has(page)) reserved.set(page, docId);
  }
  const reused = new Set<string>();
  const creates: ArrivalAction[] = coming.map((unit) => {
    const docId = reserved.get(unit.page);
    if (docId === undefined) return { kind: "create", unit };
    reused.add(docId);
    return { kind: "create", unit, docId };
  });
  const drops: ArrivalAction[] = Object.keys(input.reservations)
    .filter((docId) => !reused.has(docId))
    .sort(byString)
    .map((docId) => ({ kind: "drop", docId }));

  return { actions: [...drops, ...creates], notSynced: [...notSynced.values()].sort((a, b) => byString(a.path, b.path)) };
}
