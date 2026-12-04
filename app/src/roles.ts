// SPDX-License-Identifier: Apache-2.0
// The four roles and what a record says each person may do (SPEC §13).

import { isExpired } from "./expiry";
import { isTrashed } from "./trash";
import type { DocMeta, Role } from "./types";
import type { FrameMode } from "./viewer/frameMode";

/**
 * Lowest first, each able to do everything below it. The server owns the
 * decision; this is what the interface reads to decide what to OFFER, so it
 * must agree with `functions/src/lib/acl.ts` or a button appears that the
 * server then refuses.
 */
export const ROLES: readonly Role[] = ["viewer", "suggester", "editor", "approver"];

/** The field each role's direct grants are stored in. */
export const GRANT_LIST = {
  viewer: "viewers",
  suggester: "suggesters",
  editor: "editors",
  approver: "approvers",
} as const satisfies Record<Role, string>;

export type RoleGrants = Record<(typeof GRANT_LIST)[Role], string[]>;

/** What the share dialog calls each role, and the one line that says what it adds. */
export const ROLE_LABEL: Record<Role, string> = {
  viewer: "Can read",
  suggester: "Can suggest",
  editor: "Can edit",
  approver: "Can approve",
};

export const ROLE_HINT: Record<Role, string> = {
  viewer: "Reads it and comments.",
  suggester: "Comments, and suggests edits for an approver to accept or reject.",
  editor: "Edits it directly and publishes new versions.",
  approver: "Edits it, and accepts or rejects what other people suggest.",
};

/** The direct grants on a document or folder record. A list it lacks is empty. */
export function grantsOf(record: object | null | undefined): RoleGrants {
  const fields = (record ?? {}) as Record<string, unknown>;
  const out = {} as RoleGrants;
  for (const role of ROLES) {
    const list = fields[GRANT_LIST[role]];
    out[GRANT_LIST[role]] = Array.isArray(list) ? list.filter((x) => typeof x === "string") : [];
  }
  return out;
}

/** The access fields of a document record that the checks below read. */
export interface RoleRecord {
  ownerEmail?: string;
  /** Whether its editors and approvers may share it: absent means they may (ADR 0055). */
  reshare?: boolean;
  editors?: string[];
  approvers?: string[];
  editorMembers?: string[];
  suggesters?: string[];
  suggesterMembers?: string[];
  approverMembers?: string[];
}

const has = (list: string[] | undefined, emailLower: string) =>
  Boolean(emailLower && list?.includes(emailLower));

/**
 * The real editor set, mirroring `isDocEditor` in acl.ts: the owner, direct
 * editors and approvers, and everyone the server expanded into editorMembers.
 * An approver edits, because accepting a suggestion is an edit.
 */
export function isDocEditor(record: RoleRecord | null | undefined, emailLower: string): boolean {
  if (!record || !emailLower) return false;
  return (
    record.ownerEmail === emailLower ||
    has(record.editors, emailLower) ||
    has(record.approvers, emailLower) ||
    has(record.editorMembers, emailLower)
  );
}

/**
 * Whether to offer "Upload a new version…" (SPEC §2). The server takes the
 * real editor set for an upload, not open editing — sending a whole file is a
 * re-upload in all but name — so a public document's open editors are not
 * offered it. An expired document takes no new version from anybody.
 */
export function offersVersionUpload(
  record: (RoleRecord & { expiresAt?: Parameters<typeof isExpired>[0] }) | null | undefined,
  emailLower: string,
  nowMs: number = Date.now(),
): boolean {
  return isDocEditor(record, emailLower) && !isExpired(record?.expiresAt, nowMs);
}

/**
 * Whether to offer Rename… and the title as a button (SPEC §13). The real
 * editor set, as `POST /thumb` asks, not open editing: the server takes a
 * rename from an open editor too, but a passer-by on a public document is not
 * somebody who names it. In the Trash or past its date nobody writes it, so
 * nobody is offered it.
 */
export function offersRename(
  record: (RoleRecord & { expiresAt?: Parameters<typeof isExpired>[0] } & Pick<DocMeta, "trashed">) | null | undefined,
  emailLower: string,
  nowMs: number = Date.now(),
): boolean {
  return isDocEditor(record, emailLower) && !isExpired(record?.expiresAt, nowMs) && !isTrashed(record);
}

/**
 * May this person decide on a suggestion? The owner and approvers, direct or
 * inherited — never anyone reached through open editing or a link, mirroring
 * `isDocApprover` in acl.ts.
 */
export function isApprover(record: RoleRecord | null | undefined, emailLower: string): boolean {
  if (!record || !emailLower) return false;
  return (
    record.ownerEmail === emailLower ||
    has(record.approvers, emailLower) ||
    has(record.approverMembers, emailLower)
  );
}

/**
 * May this person propose an edit? Suggesters, and everyone who may edit —
 * including an open editor, who could have made the change outright. Mirrors
 * `canSuggest` in acl.ts; `canEdit` is the viewer's own answer to "may edit",
 * which already folds in open editing.
 */
export function canSuggestDoc(
  record: RoleRecord | null | undefined,
  emailLower: string,
  canEdit: boolean,
): boolean {
  if (canEdit) return true;
  if (!record || !emailLower) return false;
  return has(record.suggesters, emailLower) || has(record.suggesterMembers, emailLower);
}

/**
 * Whether the selection toolbar offers "Suggest edit" (SPEC §22).
 *
 * While reading, on the published head — the version a suggestion is recorded
 * against and the server takes it on — and not once the document has expired.
 * An editor reading the draft is offered it like anybody else: suggesting is
 * how someone who could edit proposes a change for somebody else to decide
 * instead, and the review pass judges every suggestion against that draft.
 */
export function offersSuggest(r: {
  signedIn: boolean;
  /** `canSuggestDoc` for this reader. */
  maySuggest: boolean;
  mode: FrameMode;
  shownVersion: string;
  headVersion: string;
  expired: boolean;
}): boolean {
  return (
    r.signedIn &&
    r.maySuggest &&
    r.mode.kind === "reading" &&
    r.headVersion !== "" &&
    r.shownVersion === r.headVersion &&
    !r.expired
  );
}

// --- Who may change who has access (SPEC §2, ADR 0017, ADR 0055) ----------

/**
 * Who is changing the grants: its owner, or an editor or approver while its
 * owner lets them. Mirrors `shareCap` in acl.ts, which decides; this decides
 * only what the share dialog offers.
 */
export type ShareCap = "owner" | "approver" | "editor";

/** The rank of a role on the ladder, lowest first. */
export const roleRank = (role: Role): number => ROLES.indexOf(role);

/** A grant as the server stores it: a team's or a folder's id keeps its case, an address is lowercased. */
export function normalizePrincipal(principal: string): string {
  const p = String(principal ?? "").trim();
  return p.startsWith("team:") || p.startsWith("folder:") ? p : p.toLowerCase();
}

/** The role this principal holds directly, or null. */
function grantedRole(grants: RoleGrants, principal: string): Role | null {
  const p = normalizePrincipal(principal);
  for (const role of ROLES) {
    if ((grants[GRANT_LIST[role]] ?? []).map(normalizePrincipal).includes(p)) return role;
  }
  return null;
}

/** The share dialog's words for a role, lowercased mid-sentence, as the server says them. */
const ROLE_WORDS: Record<Role, string> = {
  viewer: "can read",
  suggester: "can suggest",
  editor: "can edit",
  approver: "can approve",
};

/** What this person may share it up to, or null: the owner anything, an editor or approver up to their own role while its owner lets them. */
export function shareCapOf(record: RoleRecord | null | undefined, emailLower: string): ShareCap | null {
  if (!record || !emailLower) return null;
  if (record.ownerEmail === emailLower) return "owner";
  if (record.reshare === false) return null;
  if (isApprover(record, emailLower)) return "approver";
  if (isDocEditor(record, emailLower)) return "editor";
  return null;
}

/**
 * Why this change to the grants would be refused, or null when it would not:
 * the server's `checkShareDelta` again, held to the same golden cases
 * (`functions/test/fixtures/share-caps.json`), never to the server itself.
 * The owner's own entry is passed over; nobody adds a folder here, because a
 * folder is given access by filing the document in it.
 */
export function shareRefusal(
  current: RoleGrants,
  ownerEmail: string,
  change: { add?: { principal: string; role: Role }[]; remove?: string[] },
  cap: ShareCap,
): string | null {
  const owner = String(ownerEmail ?? "").trim().toLowerCase();
  const within = (role: Role | null) => cap === "owner" || role === null || roleRank(role) <= roleRank(cap);
  for (const { principal, role } of change.add ?? []) {
    const p = normalizePrincipal(principal);
    if (p === owner) continue;
    const held = grantedRole(current, p);
    if (p.startsWith("folder:") && held === null) return "a folder is given access by filing the document in it, not here";
    if (!within(role)) return `you can give access only up to your own: ${ROLE_WORDS[cap as Role]}`;
    if (!within(held)) return `you cannot change the access of someone who can do more than you: ${p}`;
  }
  for (const raw of change.remove ?? []) {
    const p = normalizePrincipal(raw);
    if (p === owner) continue;
    if (!within(grantedRole(current, p))) return `you cannot remove someone who can do more than you: ${p}`;
  }
  return null;
}
