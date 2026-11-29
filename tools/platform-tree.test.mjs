// SPDX-License-Identifier: Apache-2.0
// The catalogue's platform folders are found or made once, private, kept by the superadmins named (SPEC §26, ADR 0046).

import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { ensurePlatformTree } from '../scripts/lib/platform-tree.mjs';
import { FieldValue } from '../scripts/lib/firebase.mjs';

const require = createRequire(import.meta.url);
const { fakeFirestore } = require('../functions/test/fakes.js');
const { computeMembership } = require('../functions/lib/lib/folders.js');

const OWNER = 'op@example.com';
const SUPER = 'super@example.com';

test('a run makes a private Built in root and its categories, and a second run makes nothing', async () => {
  const { db, store } = fakeFirestore({}, { FieldValue });
  const first = await ensurePlatformTree(db, { kind: 'template', owner: OWNER, superadmins: [SUPER, OWNER], categories: ['Career', 'Sell and bill'] });
  const root = store.get(`folders/${first.root.id}`);
  assert.deepEqual([root.name, root.kind, root.parentId, root.platform, root.reach], ['Built in', 'template', null, true, []]);
  assert.equal(root.visibility, undefined, 'private until someone decides otherwise');
  assert.deepEqual(root.approvers, [SUPER], 'the superadmins keep it; its owner is its owner already');
  // Its membership is the server's computation, not a copy of it.
  const grants = { viewers: [], suggesters: [], editors: [], approvers: [SUPER] };
  for (const set of ['members', 'suggesterMembers', 'editorMembers', 'approverMembers']) {
    assert.deepEqual(root[set], computeMembership(OWNER, grants, null)[set], set);
  }
  const career = store.get(`folders/${first.folders.get('Career').id}`);
  assert.deepEqual([career.parentId, career.ancestors, career.kind, career.platform, career.slug], [first.root.id, [first.root.id], 'template', undefined, 'career']);
  assert.deepEqual(career.approverMembers, [OWNER, SUPER].sort(), 'a category inherits who keeps the root');

  const count = [...store.keys()].length;
  const again = await ensurePlatformTree(db, { kind: 'template', owner: OWNER, superadmins: [SUPER], categories: ['Career', 'Sell and bill'] });
  assert.equal([...store.keys()].length, count, 'a second run writes nothing');
  assert.equal(again.root.id, first.root.id);
  assert.ok(!again.root.made && !again.folders.get('Career').made);
});

test('each space has its own root, and a same-named folder of someone else is not taken for it', async () => {
  const { db, store } = fakeFirestore({
    // A person's own root folder that happens to be called Built in, without the flag.
    'folders/mine': { name: 'Built in', kind: 'template', parentId: null, ownerEmail: 'ana@example.com' },
  }, { FieldValue });
  const templates = await ensurePlatformTree(db, { kind: 'template', owner: OWNER, categories: [] });
  const designs = await ensurePlatformTree(db, { kind: 'design', owner: OWNER, categories: ['Calm'] });
  assert.notEqual(templates.root.id, 'mine');
  assert.notEqual(templates.root.id, designs.root.id);
  assert.equal(store.get(`folders/${designs.root.id}`).kind, 'design');
});

test('a dry run writes nothing', async () => {
  const { db, store } = fakeFirestore({}, { FieldValue });
  const plan = await ensurePlatformTree(db, { kind: 'template', owner: OWNER, categories: ['Career'], dry: true });
  assert.equal([...store.keys()].length, 0);
  assert.ok(plan.root.made && plan.folders.get('Career').made);
});

test('a category inside another is made under it, once, and found again by its path', async () => {
  const { db } = fakeFirestore({}, { FieldValue });
  const paths = [['Pitch and present', 'Fundraising'], ['Pitch and present', 'Sales'], ['Career']];
  const first = await ensurePlatformTree(db, { kind: 'template', owner: OWNER, categories: paths });
  const parent = first.folders.get('Pitch and present');
  const fundraising = first.folders.get('Pitch and present ▸ Fundraising');
  assert.ok(parent && fundraising && first.folders.get('Pitch and present ▸ Sales'));
  assert.equal(fundraising.data.parentId, parent.id);
  assert.deepEqual(fundraising.data.ancestors, [first.root.id, parent.id]);
  assert.equal([...first.folders.values()].filter((f) => f.made).length, 4, 'Pitch and present is made once for both of its children');
  const again = await ensurePlatformTree(db, { kind: 'template', owner: OWNER, categories: paths });
  assert.ok([...again.folders.values()].every((f) => !f.made));
  assert.equal(again.folders.get('Pitch and present ▸ Fundraising').id, fundraising.id);
});
