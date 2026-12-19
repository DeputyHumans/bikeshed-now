// SPDX-License-Identifier: Apache-2.0
// Readers who are not members are counted for the members, never named (SPEC §16, ADR 0061).

const test = require('node:test');
const assert = require('node:assert/strict');
const admin = require('firebase-admin');
const { fakeFirestore, withFakeAdmin, fakeToken, invoke } = require('./fakes.js');
const { recordView } = require('../lib/index.js');
const { READER_WINDOW_MS } = require('../lib/lib/presence.js');

/**
 * The realtime database, as flat paths. Enough of the Admin SDK for the count:
 * set and remove a child, remove several by `update`, and the one query the
 * pruning makes, entries ordered by value up to a time.
 */
const paths = new Map();
let failing = false;
const node = (path) => ({
  child: (key) => node(`${path}/${key}`),
  set: async (value) => { if (failing) throw new Error('unavailable'); paths.set(path, value); },
  remove: async () => { if (failing) throw new Error('unavailable'); paths.delete(path); },
  update: async (changes) => {
    for (const [key, value] of Object.entries(changes)) {
      if (value === null) paths.delete(`${path}/${key}`); else paths.set(`${path}/${key}`, value);
    }
  },
  orderByValue: () => ({
    endAt: (until) => ({
      limitToFirst: (n) => ({
        once: async () => {
          const rows = [...paths.entries()]
            .filter(([p, v]) => p.startsWith(`${path}/`) && typeof v === 'number' && v <= until)
            .sort((a, b) => a[1] - b[1])
            .slice(0, n);
          const val = rows.length ? Object.fromEntries(rows.map(([p, v]) => [p.slice(path.length + 1), v])) : null;
          return { val: () => val };
        },
      }),
    }),
  }),
});
// One stable handle, as the runtime caches it.
Object.defineProperty(admin, 'database', { configurable: true, value: () => ({ ref: node }) });

const OWNER = { uid: 'u-owner', email: 'owner@example.com' };
const STRANGER = { uid: 'u-stranger', email: 'stranger@example.com' };
const KEY = 'tok_0123456789abcdefghijk';
const sessions = {
  owner: { uid: OWNER.uid, email: OWNER.email, email_verified: true },
  stranger: { uid: STRANGER.uid, email: STRANGER.email, email_verified: true },
};
const agent = fakeToken({ uid: STRANGER.uid, email: STRANGER.email, channel: 'mcp' });
// The account behind the agent's token, as Auth holds it: a token is checked against it on every use.
const users = { [STRANGER.uid]: { uid: STRANGER.uid, email: STRANGER.email, emailVerified: true, disabled: false } };
const doc = (visibility) => ({
  ownerUid: OWNER.uid, ownerEmail: OWNER.email, members: [OWNER.email], visibility, currentVersion: 'v1', stats: {},
  ...(visibility === 'unlisted' ? { linkToken: KEY } : {}),
});

function world() {
  paths.clear(); failing = false;
  const { db } = fakeFirestore({
    'docs/pub': doc('public'),
    'docs/link': doc('unlisted'),
    'docs/priv': doc('private'),
    [agent.path]: agent.record,
  });
  /** One view beat, as a tab sends it. */
  const beat = (docId, { as = null, k, sessionId = 'session-0001', final, bearer } = {}) => withFakeAdmin({ db, sessions, users }, () => invoke(recordView, {
    headers: { ...(as ? { cookie: `__session=${as}` } : {}), ...(bearer ? { authorization: `Bearer ${bearer}` } : {}) },
    body: { docId, versionId: 'v1', sessionId, ms: 1000, ...(k ? { k } : {}), ...(final ? { final: true } : {}) },
  }));
  return { beat };
}

const readers = (docId) => [...paths.keys()].filter((p) => p.startsWith(`status/${docId}/readers/`)).map((p) => p.split('/').pop()).sort();

test('a signed-in reader who is not a member, and one who is signed out, are each counted', async () => {
  const { beat } = world();
  assert.equal((await beat('pub', { as: 'stranger', sessionId: 'stranger-tab' })).status, 200);
  assert.equal((await beat('pub', { sessionId: 'anonymous-tab' })).status, 200);
  assert.deepEqual(readers('pub'), ['anonymous-tab', 'stranger-tab']);
  // What is stored is when, and nothing about who.
  assert.equal(typeof paths.get('status/pub/readers/stranger-tab'), 'number');
});

test('a link holder is counted; a beat without the key counts nobody', async () => {
  const { beat } = world();
  assert.equal((await beat('link', { sessionId: 'no-key-tab' })).status, 404);
  assert.deepEqual(readers('link'), []);
  assert.equal((await beat('link', { k: KEY, sessionId: 'link-tab' })).status, 200);
  assert.deepEqual(readers('link'), ['link-tab']);
});

test('a member is in presence by name, so is never counted, and nor is an agent', async () => {
  const { beat } = world();
  assert.equal((await beat('pub', { as: 'owner', sessionId: 'owner-tab' })).status, 200);
  assert.equal((await beat('priv', { as: 'owner', sessionId: 'owner-tab' })).status, 200);
  assert.equal((await beat('pub', { bearer: agent.bearer, sessionId: 'agent-run' })).status, 200);
  assert.deepEqual(readers('pub'), []);
  assert.deepEqual(readers('priv'), []);
});

test('a session\'s last beat takes it off the count', async () => {
  const { beat } = world();
  await beat('pub', { sessionId: 'leaving-tab' });
  await beat('pub', { sessionId: 'staying-tab' });
  await beat('pub', { sessionId: 'leaving-tab', final: true });
  assert.deepEqual(readers('pub'), ['staying-tab']);
});

test('a session that stopped without saying so is pruned by the next beat after its window', async () => {
  const { beat } = world();
  const old = Date.now() - READER_WINDOW_MS - 1_000;
  paths.set('status/pub/readers/gone-quiet', old);
  paths.set('status/pub/readers/still-here', Date.now() - 10_000);
  await beat('pub', { sessionId: 'fresh-tab' });
  assert.deepEqual(readers('pub'), ['fresh-tab', 'still-here']);
});

test('a database that fails costs the count, never the beat', async () => {
  const { beat } = world();
  failing = true;
  assert.equal((await beat('pub', { sessionId: 'other-tab' })).status, 200);
});
