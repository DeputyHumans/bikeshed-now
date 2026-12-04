// SPDX-License-Identifier: Apache-2.0
// Effective-membership math, ESM twin of functions/src/lib/folders.ts (SPEC §13, §18).

/**
 * Why this is duplicated rather than shared
 * -----------------------------------------
 * Cloud Functions is CommonJS and these scripts are ESM; neither can import the
 * other. The alternative — a build artifact copied between them — is more
 * machinery and one more thing to be stale.
 *
 * So it is duplicated on purpose and TESTED into agreement:
 * `functions/test/parity.test.js` dynamic-imports this module from the CommonJS
 * suite and asserts both implementations agree across a fixture table.
 *
 * This is the fix for a real defect in the design being rebuilt: the original
 * `set-access.mjs` recomputed `members` WITHOUT the parent folder's members, so
 * `--add` on a document inside a shared folder silently revoked every
 * folder-inherited reader. The script had its own arithmetic; now it has this.
 */

export function normalizeEmail(email) {
  return String(email ?? "").trim().toLowerCase();
}

export const TEAM_PREFIX = "team:";

/** A grant to the people of a folder this document is filed in by someone else. Must equal FOLDER_PREFIX in access.ts. */
export const FOLDER_PREFIX = "folder:";

/** Every grantable role, lowest first. Must equal ROLES in access.ts. */
export const ROLES = ["viewer", "suggester", "editor", "approver"];

/** The field each role's direct grants are stored in. Must equal GRANT_LIST in access.ts. */
export const GRANT_LIST = {
  viewer: "viewers",
  suggester: "suggesters",
  editor: "editors",
  approver: "approvers",
};

function asStrings(v) {
  return Array.isArray(v) ? v.filter((x) => typeof x === "string") : [];
}

/** The direct grants stored on a document or folder record. A missing list is empty. */
export function grantsOf(data) {
  const out = {};
  for (const role of ROLES) out[GRANT_LIST[role]] = asStrings(data?.[GRANT_LIST[role]]);
  return out;
}

/** Every list in a grants record, for the team lookup that spans them all. */
export function grantLists(grants) {
  return ROLES.map((role) => grants[GRANT_LIST[role]]);
}

/** In the Trash (SPEC §4); must agree with isTrashed in functions/src/lib/acl.ts. */
export function isTrashed(data) {
  const t = data?.trashed;
  return t != null && typeof t === "object" && !Array.isArray(t);
}

/** Its owner's alone: in the Trash, or a template's copy not published yet (SPEC §4, §26); must agree with ownerAlone in functions/src/lib/acl.ts. */
export function ownerAlone(data) {
  const u = data?.unpublished;
  return isTrashed(data) || (u != null && typeof u === "object" && !Array.isArray(u));
}

/** The effective membership stored on a document or folder. A missing set is empty. */
export function membershipOf(data) {
  return {
    members: asStrings(data?.members),
    suggesterMembers: asStrings(data?.suggesterMembers),
    editorMembers: asStrings(data?.editorMembers),
    approverMembers: asStrings(data?.approverMembers),
  };
}

export function isTeamRef(principal) {
  return String(principal ?? "").startsWith(TEAM_PREFIX);
}

export function teamIdOf(principal) {
  return isTeamRef(principal) ? String(principal).slice(TEAM_PREFIX.length) : null;
}

export function isFolderRef(principal) {
  return String(principal ?? "").startsWith(FOLDER_PREFIX);
}

export function folderIdOf(principal) {
  return isFolderRef(principal) ? String(principal).slice(FOLDER_PREFIX.length) : null;
}

const SETS = ["members", "suggesterMembers", "editorMembers", "approverMembers"];

/**
 * What a `folder:` grant at each role adds to each rung: the lower of a
 * person's role in the folder and the role granted. Must agree with
 * folderRungs in functions/src/lib/folders.ts.
 */
function folderRungs(grants, folders) {
  const out = { members: [], suggesterMembers: [], editorMembers: [], approverMembers: [] };
  ROLES.forEach((granted, rank) => {
    for (const principal of grants[GRANT_LIST[granted]] ?? []) {
      const id = folderIdOf(principal);
      const folder = id ? (folders.get?.(id) ?? folders[id]) : undefined;
      if (!folder) continue;
      const atOrAbove = (from) => SETS.slice(from).flatMap((k) => folder[k] ?? []);
      if (rank >= 3) out.approverMembers.push(...atOrAbove(3));
      if (rank >= 2) out.editorMembers.push(...atOrAbove(2));
      if (rank >= 1) out.suggesterMembers.push(...atOrAbove(1));
      out.members.push(...atOrAbove(0));
    }
  });
  return out;
}

/** Expand a grant list into the emails it names, using a teamId -> emails map. */
function expand(principals, teams) {
  const out = [];
  for (const principal of principals ?? []) {
    // A folder's people come in rung by rung, never as an address.
    if (isFolderRef(principal)) continue;
    if (isTeamRef(principal)) {
      const id = teamIdOf(principal);
      // A grant naming a deleted team expands to nothing, so it denies rather
      // than leaving stale access in place.
      if (id) out.push(...(teams.get?.(id) ?? teams[id] ?? []));
      continue;
    }
    const e = normalizeEmail(principal);
    if (e) out.push(e);
  }
  return out;
}

/**
 * Every effective set from a node's own grants unioned with its parent's.
 * Must stay byte-for-byte equivalent to computeMembership in folders.ts.
 *
 * It THROWS on a missing grant list, where the TypeScript twin cannot be
 * called with one at all. A script that builds its grants by hand and forgets
 * a role would otherwise write that role's people out of every derived set —
 * a silent revocation, which is the defect ADR 0006 records.
 */
export function computeMembership(ownerEmail, grants, parent = null, teams = new Map(), trashed = false, folders = new Map()) {
  for (const role of ROLES) {
    if (!Array.isArray(grants?.[GRANT_LIST[role]])) {
      throw new Error(`computeMembership: grants.${GRANT_LIST[role]} is missing`);
    }
  }
  const owner = normalizeEmail(ownerEmail);
  // In the Trash: its owner's alone, its grants kept for Restore (SPEC §4).
  if (trashed) {
    const alone = owner ? [owner] : [];
    return { members: alone, suggesterMembers: [...alone], editorMembers: [...alone], approverMembers: [...alone] };
  }
  const rung = (above, own, inherited, filed) =>
    new Set([...above, ...expand(own, teams), ...(inherited ?? []), ...filed]);
  const placed = folderRungs(grants, folders);

  const approverSet = rung(owner ? [owner] : [], grants.approvers, parent?.approverMembers, placed.approverMembers);
  const editorSet = rung(approverSet, grants.editors, parent?.editorMembers, placed.editorMembers);
  const suggesterSet = rung(editorSet, grants.suggesters, parent?.suggesterMembers, placed.suggesterMembers);
  const memberSet = rung(suggesterSet, grants.viewers, parent?.members, placed.members);
  return {
    members: [...memberSet].sort(),
    suggesterMembers: [...suggesterSet].sort(),
    editorMembers: [...editorSet].sort(),
    approverMembers: [...approverSet].sort(),
  };
}

/** Read a folder's stored effective membership, or null. */
export async function loadFolderMembership(db, folderId) {
  if (!folderId) return null;
  const snap = await db.collection("folders").doc(folderId).get();
  if (!snap.exists) return null;
  return membershipOf(snap.data());
}

/** Load the membership of every team these grant lists reference. */
export async function loadTeamIndex(db, ...lists) {
  const ids = new Set();
  for (const list of lists) {
    for (const p of list ?? []) {
      const id = teamIdOf(p);
      if (id) ids.add(id);
    }
  }
  const index = new Map();
  for (const id of ids) {
    const snap = await db.collection("teams").doc(id).get();
    if (!snap.exists) continue;
    const members = snap.data()?.members;
    index.set(id, Array.isArray(members) ? members.map(normalizeEmail) : []);
  }
  return index;
}

/**
 * The effective sets of every folder these grant lists name as `folder:{id}`.
 * A missing folder, and one in the Trash, gives nothing (SPEC §4, §13).
 */
export async function loadFolderIndex(db, ...lists) {
  const ids = new Set();
  for (const list of lists) {
    for (const p of list ?? []) {
      const id = folderIdOf(p);
      if (id) ids.add(id);
    }
  }
  const index = new Map();
  for (const id of ids) {
    const snap = await db.collection("folders").doc(id).get();
    if (!snap.exists || isTrashed(snap.data())) continue;
    index.set(id, membershipOf(snap.data()));
  }
  return index;
}
