// SPDX-License-Identifier: Apache-2.0
// Pure sharing algebra: parse and apply a grant delta (SPEC §2, §18).

import { isAllowedEmail } from "../generated/policy";

/**
 * A grant names a PRINCIPAL, which is either a lowercased email or a
 * `team:{teamId}` reference.
 *
 * Grants record intent and stay legible — "the Design team can view this".
 * Effective membership records reality and stays a flat array of emails, because
 * `members` is simultaneously the read gate and the workspace query key, and the
 * Firestore `list` rule is only valid because it is statically provable from an
 * array-contains filter (SPEC §5). Expansion happens server-side, in
 * `teams.ts`; nothing in this module touches the database.
 */
export const TEAM_PREFIX = "team:";

/**
 * A grant to the people of a folder somebody filed this document in (SPEC
 * §13, ADR 0055): each of them gets the lower of their role in that folder
 * and the role granted here. It names a folder the document is placed in,
 * never its home, and is added only by filing it there.
 */
export const FOLDER_PREFIX = "folder:";

/**
 * Every grantable role, lowest first. A principal holds exactly one, and each
 * role can do everything the ones below it can (SPEC §13):
 *
 *   viewer     read, comment
 *   suggester  + propose a text change for someone else to decide on
 *   editor     + edit live, publish a version
 *   approver   + accept or reject suggestions
 *
 * Approver sits ABOVE editor because accepting a suggestion IS an edit: it is
 * replayed in the approver's own editing session, so only someone who may edit
 * can be trusted to do it.
 */
export const ROLES = ["viewer", "suggester", "editor", "approver"] as const;

export type Role = (typeof ROLES)[number];

/**
 * The field each role's direct grants are stored in, on a document and on a
 * folder alike. Every reader of grants goes through `grantsOf`, so a field
 * added here is a compile error at every place that builds a `RoleGrants` by
 * hand, rather than a list that one recompute path silently drops — which
 * revokes everyone it held (ADR 0006).
 */
export const GRANT_LIST = {
  viewer: "viewers",
  suggester: "suggesters",
  editor: "editors",
  approver: "approvers",
} as const satisfies Record<Role, string>;

export type GrantList = (typeof GRANT_LIST)[Role];

/** A node's direct grants, one list per role. */
export type RoleGrants = Record<GrantList, string[]>;

function asStrings(v: unknown): string[] {
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
}

/** The direct grants stored on a document or folder record. A missing list is empty. */
export function grantsOf(data: object | null | undefined): RoleGrants {
  const record = (data ?? {}) as Record<string, unknown>;
  const out = {} as RoleGrants;
  for (const role of ROLES) out[GRANT_LIST[role]] = asStrings(record[GRANT_LIST[role]]);
  return out;
}

/** No grants at all: what a new document or folder starts with. */
export function emptyGrants(): RoleGrants {
  return grantsOf(undefined);
}

/** Every list in a grants record, for the team lookup that spans them all. */
export function grantLists(grants: RoleGrants): string[][] {
  return ROLES.map((role) => grants[GRANT_LIST[role]]);
}

export interface AddEntry {
  principal: string;
  role: Role;
}

export interface AccessDelta {
  add: AddEntry[];
  remove: string[];
}

export type AccessState = RoleGrants;

export function isRole(v: unknown): v is Role {
  return typeof v === "string" && (ROLES as readonly string[]).includes(v);
}

export function isTeamRef(principal: string): boolean {
  return principal.startsWith(TEAM_PREFIX);
}

export function teamIdOf(principal: string): string | null {
  return isTeamRef(principal) ? principal.slice(TEAM_PREFIX.length) : null;
}

export function isFolderRef(principal: string): boolean {
  return principal.startsWith(FOLDER_PREFIX);
}

export function folderIdOf(principal: string): string | null {
  return isFolderRef(principal) ? principal.slice(FOLDER_PREFIX.length) : null;
}

/** The principal a placement's grant is stored under. */
export function folderRef(folderId: string): string {
  return `${FOLDER_PREFIX}${folderId}`;
}

/** Every grant list without one principal. */
export function withoutPrincipal(grants: RoleGrants, principal: string): RoleGrants {
  const out = { ...grants };
  for (const role of ROLES) out[GRANT_LIST[role]] = grants[GRANT_LIST[role]].filter((p) => p !== principal);
  return out;
}

/**
 * Lowercase emails; leave a team's or a folder's id alone (Firestore ids are
 * case-sensitive, so lowercasing one would name another record, or none).
 */
export function normalizePrincipal(principal: string): string {
  const p = String(principal ?? "").trim();
  return isTeamRef(p) || isFolderRef(p) ? p : p.toLowerCase();
}

export function normalizeEmail(email: string): string {
  return String(email ?? "").trim().toLowerCase();
}

/** A team id must be a usable Firestore document id: opaque and bounded. */
const TEAM_ID_RE = /^[A-Za-z0-9_-]{1,64}$/;

/** A Firestore auto-id or a script's: opaque and bounded, as a team's is. */
const FOLDER_ID_RE = /^[A-Za-z0-9_-]{1,128}$/;

export function isValidPrincipal(principal: string): boolean {
  const p = normalizePrincipal(principal);
  const teamId = teamIdOf(p);
  if (teamId !== null) return TEAM_ID_RE.test(teamId);
  const folderId = folderIdOf(p);
  if (folderId !== null) return FOLDER_ID_RE.test(folderId);
  return isAllowedEmail(p);
}

/** Each role's place on the ladder: a role can do everything below it. */
export function roleRank(role: Role): number {
  return ROLES.indexOf(role);
}

/** The role this principal holds directly, or null. */
export function grantedRole(grants: RoleGrants, principal: string): Role | null {
  const p = normalizePrincipal(principal);
  for (const role of ROLES) {
    if ((grants[GRANT_LIST[role]] ?? []).map(normalizePrincipal).includes(p)) return role;
  }
  return null;
}

/**
 * Who is changing the grants: the owner, or a sharer holding this role
 * (SPEC §2 `POST /access`). A sharer is an editor or approver of a document
 * whose owner lets them share it (`reshare`, ADR 0017).
 */
export type ShareCap = "owner" | Role;

/**
 * May this caller apply this delta, or why not?
 *
 * The owner may change every grant. A sharer may change any grant but the
 * owner, and only where both the grant's current role and its new one are at
 * or below their own: an editor never gives approver, and never touches an
 * approver's grant. Removing a grant nobody holds changes nothing, and is let
 * through for anyone, as the set semantics converge it.
 *
 * A `folder:` grant is ADDED only by filing the document in that folder
 * (`lib/placements.ts`), because it lists the document there as well. Here it
 * may only change role or go, like any grant.
 */
export function checkShareDelta(
  current: RoleGrants,
  ownerEmail: string,
  delta: AccessDelta,
  cap: ShareCap,
): string | null {
  const owner = normalizeEmail(ownerEmail);
  const within = (role: Role | null) => cap === "owner" || role === null || roleRank(role) <= roleRank(cap);
  for (const { principal, role } of delta.add) {
    const p = normalizePrincipal(principal);
    if (p === owner) continue;
    const held = grantedRole(current, p);
    if (isFolderRef(p) && held === null) {
      return "a folder is given access by filing the document in it, not here";
    }
    if (!within(role)) return `you can give access only up to your own: ${ROLE_WORDS[cap as Role]}`;
    if (!within(held)) return `you cannot change the access of someone who can do more than you: ${p}`;
  }
  for (const raw of delta.remove) {
    const p = normalizePrincipal(raw);
    if (p === owner) continue;
    if (!within(grantedRole(current, p))) return `you cannot remove someone who can do more than you: ${p}`;
  }
  return null;
}

/** A role in the words the interface uses for it (`roles.ts`). */
export const ROLE_WORDS: Record<Role, string> = {
  viewer: "can read",
  suggester: "can suggest",
  editor: "can edit",
  approver: "can approve",
};

/** Principals in a delta's `add` list that this deployment will not accept. */
export function invalidPrincipals(delta: AccessDelta): string[] {
  return delta.add.map((a) => a.principal).filter((p) => !isValidPrincipal(p));
}

/**
 * Apply add/remove with set semantics.
 *
 * A principal holds a SINGLE role: adding them to one removes them from the
 * other, which is what makes repeated calls converge instead of accumulating.
 * The owner is never removed and is never written into a role — ownership is
 * implicit in membership, and storing it twice creates two places to get it
 * wrong.
 */
export function applyAccessDelta(
  current: AccessState,
  ownerEmail: string,
  delta: AccessDelta,
): AccessState {
  const owner = normalizeEmail(ownerEmail);
  const sets = new Map(
    // A list absent from `current` reads as empty: the result always carries
    // every list, so nothing a caller left out can be written back as missing.
    ROLES.map((role) => [role, new Set((current[GRANT_LIST[role]] ?? []).map(normalizePrincipal))]),
  );
  const drop = (p: string) => {
    for (const set of sets.values()) set.delete(p);
  };

  for (const raw of delta.remove) {
    const p = normalizePrincipal(raw);
    if (p === owner) continue; // never drop the owner
    drop(p);
  }
  for (const { principal, role } of delta.add) {
    const p = normalizePrincipal(principal);
    if (p === owner) continue; // implicit; do not duplicate into a role
    drop(p);
    sets.get(role)?.add(p);
  }

  const out = {} as AccessState;
  for (const role of ROLES) out[GRANT_LIST[role]] = [...(sets.get(role) ?? [])].sort();
  return out;
}

/**
 * Validate and normalize a raw request body into a delta, or produce the message
 * for a 400. Unknown fields are ignored; `add` entries need a principal and a
 * valid role.
 *
 * `email` is accepted as an alias for `principal` so the wire shape stays
 * compatible with the obvious `{ email, role }` a caller would reach for.
 */
export function parseAccessDelta(
  body: unknown,
): { delta: AccessDelta; reshare?: boolean } | { error: string } {
  if (body == null || typeof body !== "object") {
    return { error: "request body must be a JSON object" };
  }
  const b = body as { add?: unknown; remove?: unknown; reshare?: unknown };
  // Whether its editors and approvers may share it: the owner's setting,
  // sent alone or with a delta (SPEC §2).
  if (b.reshare !== undefined && typeof b.reshare !== "boolean") {
    return { error: "`reshare` must be true or false" };
  }
  const reshare = typeof b.reshare === "boolean" ? b.reshare : undefined;

  const add: AddEntry[] = [];
  if (b.add !== undefined) {
    if (!Array.isArray(b.add)) return { error: "`add` must be an array" };
    for (const raw of b.add) {
      if (raw == null || typeof raw !== "object") {
        return { error: "each `add` entry must be an object" };
      }
      const entry = raw as { email?: unknown; principal?: unknown; role?: unknown };
      const value =
        typeof entry.principal === "string" ? entry.principal : entry.email;
      if (typeof value !== "string" || value.trim() === "") {
        return { error: "each `add` entry needs a non-empty email or team reference" };
      }
      if (!isRole(entry.role)) {
        return { error: `\`role\` must be one of ${ROLES.map((r) => `"${r}"`).join(", ")}` };
      }
      add.push({ principal: value, role: entry.role });
    }
  }

  const remove: string[] = [];
  if (b.remove !== undefined) {
    if (!Array.isArray(b.remove)) return { error: "`remove` must be an array" };
    for (const e of b.remove) {
      if (typeof e !== "string" || e.trim() === "") {
        return { error: "each `remove` entry must be a non-empty string" };
      }
      remove.push(e);
    }
  }

  if (add.length === 0 && remove.length === 0 && reshare === undefined) {
    return { error: "nothing to change (provide `add`, `remove` and/or `reshare`)" };
  }
  return reshare === undefined ? { delta: { add, remove } } : { delta: { add, remove }, reshare };
}

/**
 * Read an expiry off a request body: epoch milliseconds, or null to clear it.
 *
 * A date in the PAST is refused rather than accepted. Accepting one would make
 * "expire this now" a side effect of a typo in a year, and the intended way to
 * take a document down immediately is to make it private — which is
 * reversible in a way an accidental expiry, silently applied, is not.
 *
 * The far bound is arbitrary but not decorative: a value in milliseconds pasted
 * where seconds were meant lands tens of thousands of years out, and a
 * document that "expires" in the year 55000 has no expiry at all while looking
 * like it has one.
 */
const MAX_EXPIRY_MS = 100 * 365 * 24 * 60 * 60 * 1000;

export function parseExpiry(
  raw: unknown,
): { value: number | null } | { error: string } {
  if (raw === undefined || raw === null || raw === "") return { value: null };
  const ms = typeof raw === "number" ? raw : Number(raw);
  if (!Number.isFinite(ms) || !Number.isInteger(ms)) {
    return { error: "expiresAt must be a time in epoch milliseconds, or null" };
  }
  const nowMs = Date.now();
  if (ms <= nowMs) return { error: "an expiry must be in the future" };
  if (ms > nowMs + MAX_EXPIRY_MS) {
    return { error: "an expiry must be within a hundred years" };
  }
  return { value: ms };
}
