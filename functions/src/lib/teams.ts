// SPDX-License-Identifier: Apache-2.0
// Team records and the expansion of `team:{id}` grants into emails (SPEC §18).

import * as admin from "firebase-admin";
import { GRANT_LIST, ROLES, normalizeEmail, teamIdOf } from "./access";

type Db = admin.firestore.Firestore;

/** teamId → the team's member emails, lowercased. */
export type TeamIndex = ReadonlyMap<string, string[]>;

export const EMPTY_TEAM_INDEX: TeamIndex = new Map();

/** Every distinct team id referenced by these grant lists. */
export function referencedTeamIds(...lists: readonly string[][]): string[] {
  const ids = new Set<string>();
  for (const list of lists) {
    for (const principal of list) {
      const id = teamIdOf(principal);
      if (id) ids.add(id);
    }
  }
  return [...ids];
}

/**
 * Load the membership of every team these grants reference.
 *
 * A team that has been deleted expands to nothing rather than failing the write.
 * That is the safe direction: a dangling grant then denies access, where
 * throwing would leave the document's effective membership stale and still
 * granting it.
 */
export async function loadTeamIndex(
  db: Db,
  ...lists: readonly string[][]
): Promise<TeamIndex> {
  const ids = referencedTeamIds(...lists);
  if (ids.length === 0) return EMPTY_TEAM_INDEX;
  const snaps = await db.getAll(...ids.map((id) => db.collection("teams").doc(id)));
  const index = new Map<string, string[]>();
  for (const snap of snaps) {
    if (!snap.exists) continue;
    const members = snap.data()?.members;
    index.set(
      snap.id,
      Array.isArray(members) ? members.map(normalizeEmail).filter(Boolean) : [],
    );
  }
  return index;
}

/**
 * Every document and folder whose grants name this team.
 *
 * Both are `array-contains` queries on a single field, which Firestore indexes
 * automatically — no composite index, and no second copy of the grant to keep in
 * sync. This is what lets a membership change re-use the folder cascade instead
 * of needing a job queue: the affected set is a query, not a traversal.
 */
export async function findGrantsForTeam(
  db: Db,
  teamId: string,
): Promise<{ docIds: string[]; folderIds: string[] }> {
  const ref = `team:${teamId}`;
  const lists = ROLES.map((role) => GRANT_LIST[role]);
  const query = (collection: string) =>
    Promise.all(
      lists.map((list) => db.collection(collection).where(list, "array-contains", ref).get()),
    );
  const [docSnaps, folderSnaps] = await Promise.all([query("docs"), query("folders")]);
  const ids = (snaps: admin.firestore.QuerySnapshot[]) =>
    [...new Set(snaps.flatMap((s) => s.docs.map((d) => d.id)))];
  return { docIds: ids(docSnaps), folderIds: ids(folderSnaps) };
}

export interface TeamRecord {
  teamId: string;
  name: string;
  slug: string;
  ownerEmail: string;
  admins: string[];
  members: string[];
  people?: TeamPerson[];
  /** The members who agreed to run the scripts its owner and admins turn on (ADR 0066). */
  scripts?: string[];
}

/** The most addresses one call may add: each new one is sent an email, and Hosting ends a request at 60 s. */
export const MAX_TEAM_ADD = 50;

/**
 * Somebody in a team, as far as the team knows them (SPEC §18).
 *
 * `uid` is null until they open Bikeshed as a member, and only their own
 * browser session fills it in: a name is looked up by uid and never by address
 * (ADR 0040), so putting an address in a team must not be a way to learn who
 * it belongs to, or whether it has an account at all.
 *
 * A member with no entry was in the team before entries existed, which says
 * nothing about whether they have been here.
 */
export interface TeamPerson {
  email: string;
  uid: string | null;
}

/** The stored entries, each address once, and anything malformed dropped. */
export function teamPeople(value: unknown): TeamPerson[] {
  const byEmail = new Map<string, TeamPerson>();
  for (const entry of Array.isArray(value) ? value : []) {
    const { email, uid } = (entry ?? {}) as { email?: unknown; uid?: unknown };
    const e = normalizeEmail(typeof email === "string" ? email : "");
    if (!e) continue;
    const known = typeof uid === "string" && uid !== "" ? uid : null;
    byEmail.set(e, { email: e, uid: known ?? byEmail.get(e)?.uid ?? null });
  }
  return [...byEmail.values()].sort((a, b) => (a.email < b.email ? -1 : a.email > b.email ? 1 : 0));
}

/**
 * The entries after a change of members: whoever left is forgotten, so being
 * added again starts over, and whoever was just added has not been here yet.
 */
export function peopleAfter(
  people: unknown,
  change: { before: readonly string[]; members: readonly string[] },
): TeamPerson[] {
  const members = new Set(change.members);
  const before = new Set(change.before);
  const kept = teamPeople(people).filter((p) => members.has(p.email));
  const known = new Set(kept.map((p) => p.email));
  const added = change.members.filter((e) => !before.has(e) && !known.has(e));
  return teamPeople([...kept, ...added.map((email) => ({ email, uid: null }))]);
}

/** The team's own membership set, always including the owner. */
export function computeTeamMembers(
  ownerEmail: string,
  members: readonly string[],
): string[] {
  const set = new Set<string>();
  const owner = normalizeEmail(ownerEmail);
  if (owner) set.add(owner);
  for (const m of members) {
    const n = normalizeEmail(m);
    if (n) set.add(n);
  }
  return [...set].sort();
}
