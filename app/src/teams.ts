// SPDX-License-Identifier: Apache-2.0
// Teams: the calls that change one, and what the records already in hand say about it (SPEC §18).

import { post } from "./api";
import { isEmailShapeValid } from "./generated/policy";
import { GRANT_LIST, grantsOf, ROLES } from "./roles";
import type { DocMeta, FolderMeta, Role, TeamMeta } from "./types";

/**
 * A team is an access GRANT, never a principal: a document always has a person
 * as owner. Granting to `team:{id}` records the intent; the server expands it
 * into the flat `members` array, so the Firestore list rule and the workspace
 * query are untouched by teams existing at all.
 */

export function createTeam(name: string): Promise<{ teamId: string; name: string }> {
  return post("/team", { op: "create", name });
}

export function renameTeam(teamId: string, name: string): Promise<{ ok: true }> {
  return post("/team", { op: "rename", teamId, name });
}

/**
 * Deleting a team revokes its access everywhere it was granted, immediately.
 * Its owner's alone.
 */
export function deleteTeam(teamId: string): Promise<{ ok: true; affected: number }> {
  return post("/team", { op: "delete", teamId }, { forbidden: "Only the team’s owner can delete it." });
}

/** Give the team to another member, who has to have opened Bikeshed as one. The old owner stays on as an admin. */
export function handTeamOver(teamId: string, to: string): Promise<{ ok: true }> {
  return post("/team", { op: "handover", teamId, to }, { forbidden: "Only the team’s owner can hand it over." });
}

/** Say this account has opened Bikeshed as a member, so the others see its name (ADR 0040). */
export function arriveInTeam(teamId: string): Promise<{ ok: true }> {
  return post("/team", { op: "arrive", teamId });
}

/** Agree to run the scripts this team's owner and admins turn on, or take that back (ADR 0066). */
export function answerTeamScripts(teamId: string, agree: boolean): Promise<{ ok: true }> {
  return post("/team", { op: "scripts", teamId, agree });
}

export interface TeamMembership {
  members: string[];
  admins: string[];
  affected: number;
}

export function updateTeamMembers(
  teamId: string,
  change: { add?: string[]; remove?: string[]; admin?: { email: string; isAdmin: boolean } },
): Promise<TeamMembership> {
  return post(
    "/team-members",
    { teamId, ...change },
    { forbidden: "Only a team’s owner or an admin can change who is in it." },
  );
}

/** Leave a team. Anybody in it may, but its owner, who hands it over first. */
export function leaveTeam(teamId: string): Promise<TeamMembership> {
  return post("/team-members", { teamId, leave: true });
}

// --- What the records say ----------------------------------------------------

export type TeamRole = "owner" | "admin" | "member";

export function teamRoleOf(team: Pick<TeamMeta, "ownerEmail" | "admins">, email: string): TeamRole {
  if (team.ownerEmail === email) return "owner";
  return team.admins.includes(email) ? "admin" : "member";
}

/** Owner first, then admins, then everybody else, each group alphabetical. */
export function orderedMembers(team: TeamMeta): string[] {
  const rank: Record<TeamRole, number> = { owner: 0, admin: 1, member: 2 };
  return [...team.members].sort((a, b) => rank[teamRoleOf(team, a)] - rank[teamRoleOf(team, b)] || a.localeCompare(b));
}

/**
 * What a team knows about somebody in it: their uid once they have been here,
 * `waiting` when they were added and have not, and neither for a member from
 * before the team kept count, about whom it says nothing.
 */
export function memberState(team: Pick<TeamMeta, "people">, email: string): { uid: string | null; waiting: boolean } {
  const entry = team.people?.find((p) => p.email === email);
  return { uid: entry?.uid ?? null, waiting: entry !== undefined && entry.uid === null };
}

export interface TeamShares {
  docs: { item: DocMeta; role: Role }[];
  folders: { item: FolderMeta; role: Role }[];
}

/**
 * What a team has been given, read off the grants on records already loaded.
 *
 * Every member can read everything the team is granted, because a grant to it
 * expands to them, so this account's own listings hold all of it and nothing
 * has to be asked for. A document inside a folder the team has is reached
 * through the folder and is not listed again.
 */
export function sharedWithTeam(teamId: string, docs: readonly DocMeta[], folders: readonly FolderMeta[]): TeamShares {
  const principal = `team:${teamId}`;
  const role = (record: object): Role | null => {
    const grants = grantsOf(record);
    return [...ROLES].reverse().find((r) => grants[GRANT_LIST[r]].includes(principal)) ?? null;
  };
  const given = <T extends object>(items: readonly T[], name: (item: T) => string) =>
    items
      .flatMap((item) => {
        const r = role(item);
        return r ? [{ item, role: r }] : [];
      })
      .sort((a, b) => name(a.item).localeCompare(name(b.item)));
  return { docs: given(docs, (d) => d.title), folders: given(folders, (f) => f.name) };
}

const some = (n: number, one: string, many: string) => (n === 0 ? "" : `${n} ${n === 1 ? one : many}`);

/** "12 documents and 3 folders", or an empty string for nothing. */
export function countShares(shares: TeamShares, joiner = " and "): string {
  return [some(shares.docs.length, "document", "documents"), some(shares.folders.length, "folder", "folders")].filter(Boolean).join(joiner);
}

export const countPeople = (n: number) => `${n} ${n === 1 ? "person" : "people"}`;

/**
 * What each team is called where one is picked by name, no two alike.
 *
 * Two teams may share a name: they are made by different people who never see
 * each other's. The picker used to keep one of them, whichever loaded last, so
 * a document could go to the wrong team without a word. The owner's address
 * tells them apart, then the size, then a number.
 */
export function teamLabels(teams: readonly TeamMeta[]): Map<string, TeamMeta> {
  const key = (label: string) => label.trim().toLowerCase();
  const forms: ((t: TeamMeta) => string)[] = [
    (t) => t.name.trim(),
    (t) => `${t.name.trim()} (${t.ownerEmail})`,
    (t) => `${t.name.trim()} (${t.ownerEmail}, ${countPeople(t.members.length)})`,
  ];
  const out = new Map<string, TeamMeta>();
  let left = [...teams];
  for (const form of forms) {
    const uses = new Map<string, number>();
    for (const t of left) uses.set(key(form(t)), (uses.get(key(form(t))) ?? 0) + 1);
    const again: TeamMeta[] = [];
    for (const t of left) {
      if (uses.get(key(form(t))) === 1 && !out.has(form(t))) out.set(form(t), t);
      else again.push(t);
    }
    left = again;
  }
  left.forEach((t, i) => out.set(`${forms[2](t)} ${i + 1}`, t));
  return out;
}

/** What somebody typed where a person or a team goes. */
export type Picked =
  | { kind: "principal"; principal: string }
  /** More than one team has this name: said, never guessed. */
  | { kind: "ambiguous"; labels: string[] }
  | { kind: "unknown" };

/**
 * A stored `team:{id}` is taken as it is, because the CLI and the agent surface
 * document it. A team's label comes next, before the address test, since the
 * label of a team that shares its name has its owner's address in it.
 */
export function pickPrincipal(typed: string, teams: readonly TeamMeta[]): Picked {
  const value = typed.trim();
  if (value.startsWith("team:")) return { kind: "principal", principal: value };
  const wanted = value.toLowerCase();
  const labels = [...teamLabels(teams)];
  const exact = labels.find(([label]) => label.toLowerCase() === wanted);
  if (exact) return { kind: "principal", principal: `team:${exact[1].teamId}` };
  const named = labels.filter(([, t]) => t.name.trim().toLowerCase() === wanted);
  if (named.length > 0) return { kind: "ambiguous", labels: named.map(([label]) => label) };
  return value.includes("@") ? { kind: "principal", principal: wanted } : { kind: "unknown" };
}

// --- Typed or pasted people --------------------------------------------------

/** The most the server adds in one call (`MAX_TEAM_ADD` in functions/src/lib/teams.ts). */
export const MAX_TEAM_ADD = 50;

/**
 * The addresses in what somebody typed or pasted, each once, and the parts that
 * are not one.
 *
 * Takes what mail apps copy: `Ana Kim <ana@example.com>, bo@example.com`, one a
 * line, or separated by semicolons with the names the wrong way round. Where
 * addresses stand in angle brackets the words around them are names. A word
 * with no address near it is named back rather than dropped, because it is
 * usually an address with its end missing.
 */
export function parsePeople(text: string): { emails: string[]; bad: string[] } {
  const emails = new Set<string>();
  const bad = new Set<string>();
  const take = (raw: string) => {
    const address = raw.replace(/^["'(<\s]+|["')>.\s]+$/g, "").toLowerCase();
    if (address) (isEmailShapeValid(address) ? emails : bad).add(address);
  };
  const bracketed = /<[^<>]*@[^<>]*>/.test(text);
  // Each address where it stood, apart from the name beside it.
  const apart = text.replace(/<([^<>]*@[^<>]*)>/g, ",$1,");
  for (const part of apart.split(/[,;\n\r]+/)) {
    const words = part.trim().split(/\s+/).filter(Boolean);
    const addresses = words.filter((w) => w.includes("@"));
    if (addresses.length > 0) addresses.forEach(take);
    else if (words.length > 0 && !bracketed) bad.add(words.join(" "));
  }
  return { emails: [...emails], bad: [...bad] };
}

/** Everybody on the documents and teams in hand, for suggesting who to add: people this account can already see. */
export function knownPeople(records: readonly { members?: readonly string[] }[], except: readonly string[]): string[] {
  const out = new Set(records.flatMap((r) => r.members ?? []));
  for (const email of except) out.delete(email);
  return [...out].sort();
}
