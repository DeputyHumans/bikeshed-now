// SPDX-License-Identifier: Apache-2.0
// The catalogue's platform folders: a "Built in" root per space and its category folders, found or made (SPEC §26, ADR 0046).

import { computeMembership, membershipOf, normalizeEmail } from './membership.mjs';

const EMPTY = () => ({ viewers: [], suggesters: [], editors: [], approvers: [] });

/** The slug a folder record carries: slugify in functions/src/lib/folders.ts, to the character. */
function slugify(name) {
  return String(name).trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'untitled';
}

/**
 * Find a folder by its name under its parent in one space, or make it.
 *
 * A folder made here is private, as every new folder is: what it opens to,
 * and who keeps it beyond the superadmins named when it is made, is decided
 * afterwards like any folder's, in the browser or with `bikeshed visibility`
 * (§13). So a second run finds every folder and writes nothing.
 */
async function findOrMake(db, { name, kind, parent, owner, grants, platform, timestamp, dry }) {
  const parentId = parent?.id ?? null;
  const found = await db.collection('folders').where('parentId', '==', parentId).where('name', '==', name).get();
  const same = found.docs.find((s) => (s.data().kind ?? 'document') === kind && !s.data().trashed && (!platform || s.data().platform === true));
  if (same) return { id: same.id, data: same.data(), made: false };
  if (dry) return { id: `(new ${name})`, data: { ancestors: [], reach: [], ...(parent ? membershipOf(parent.data) : {}) }, made: true };
  const ref = db.collection('folders').doc();
  const ancestors = parent ? [...(parent.data.ancestors ?? []), parent.id] : [];
  const data = {
    folderId: ref.id,
    name,
    slug: slugify(name),
    kind,
    parentId,
    ...(platform ? { platform: true } : {}),
    ownerUid: null,
    ownerEmail: owner,
    ...grants,
    ...computeMembership(owner, grants, parent ? membershipOf(parent.data) : null),
    ancestors,
    depth: ancestors.length,
    // Private, so its reach is exactly its parent's.
    reach: parent ? (parent.data.reach ?? []) : [],
    createdAt: timestamp,
    updatedAt: timestamp,
  };
  await ref.set(data);
  return { id: ref.id, data, made: true };
}

/**
 * The platform root of one space and a folder for each category beneath it.
 * `superadmins` are made approvers of a root when it is made, so they keep
 * what is in it as editors do; managing the folders themselves is theirs by
 * the server's rule for platform folders, whoever owns them (§26).
 */
export async function ensurePlatformTree(db, { kind, owner, superadmins = [], categories, timestamp = null, dry = false }) {
  const ownerEmail = normalizeEmail(owner);
  const grants = { ...EMPTY(), approvers: [...new Set(superadmins.map(normalizeEmail).filter((e) => e && e !== ownerEmail))].sort() };
  const root = await findOrMake(db, { name: 'Built in', kind, parent: null, owner: ownerEmail, grants, platform: true, timestamp, dry });
  // A category is a name, or a path of names for one inside another; each is
  // found or made under its parent, so a deeper one follows its parent's.
  const folders = new Map();
  for (const category of categories) {
    const path = Array.isArray(category) ? category : [category];
    let parent = root;
    for (let i = 0; i < path.length; i++) {
      const key = path.slice(0, i + 1).join(' ▸ ');
      if (!folders.has(key)) folders.set(key, await findOrMake(db, { name: path[i], kind, parent, owner: ownerEmail, grants: EMPTY(), platform: false, timestamp, dry }));
      parent = folders.get(key);
    }
  }
  return { root, folders };
}
