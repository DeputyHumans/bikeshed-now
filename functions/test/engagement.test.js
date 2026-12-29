// SPDX-License-Identifier: Apache-2.0
// A beat's engagement: only an exact detail is taken, a repeat adds nothing, time bounds every count, and only the owner's records hold it (SPEC §4 "Engagement", ADR 0062).

const test = require('node:test');
const assert = require('node:assert/strict');
const { FieldValue } = require('firebase-admin/firestore');
const { fakeFirestore, withFakeAdmin, invoke } = require('./fakes.js');
const { recordView } = require('../lib/index.js');
const {
  parseDetail, applyBeat, totalsWrite, heldTotals, allowance, keyOf, TOTAL_TARGETS,
} = require('../lib/lib/engagement.js');
const { prepareToken } = require('../lib/lib/tokens.js');

const OWNER = 'owner@example.com';
const SESSION = '0123456789abcdef0123456789abcdef';
const OTHER_SESSION = 'fedcba9876543210fedcba9876543210';

const section = (label, extra = {}) => ({
  kind: 'heading', label, words: 100, ms: 0, reached: 0,
  returns: 0, selections: 0, folds: 0, clicks: 0, rage: 0, dead: 0, copies: 0, ...extra,
});

/** What the app's collector sends (app/src/engagement/detail.ts), so far in a session. */
function detail(over = {}) {
  return {
    v: 1, sig: '3-abc123', layout: 'headings',
    sections: [section('One'), section('Two'), section('Three')],
    depth: -1, entry: -1, exit: -1, device: 'desktop', input: 'mouse',
    observed: { pointer: true, copy: true },
    interruptions: 0, idles: 0, prints: 0, downloads: 0,
    targets: [], links: [], media: [],
    ...over,
  };
}

const ids = { sessionId: SESSION, versionId: 'v1' };

// ---------------------------------------------------------------------------
// What a beat may carry
// ---------------------------------------------------------------------------

test('an exact detail is taken, with its lists keyed and its unknown keys left behind', () => {
  const d = parseDetail(detail({
    sections: [section('One', { heat: { 12: 500 } }), section('Two', { id: 'two', slide: 2 })],
    targets: [{ d: 'p#x', s: 1, clicks: 2, rage: 0, dead: 1, hoverMs: 250 }],
    links: [{ href: 'https://example.com', s: 0, n: 1, out: true }],
    media: [{ key: 'video#film', label: 'film', kind: 'video', s: 1, plays: 1, ms: 3000, ended: 0 }],
    later: 'a field a newer client sends',
  }));
  assert.ok(d);
  assert.deepEqual(d.sections[0].heat, { c12: 500 });
  assert.equal(d.sections[1].id, 'two');
  assert.equal(d.later, undefined);
  assert.deepEqual(Object.keys(d.targets), [keyOf('t', 1, 'p#x')]);
  assert.deepEqual(Object.keys(d.links), [keyOf('l', 'https://example.com')]);
  assert.match(Object.keys(d.media)[0], /^m[0-9a-f]{16}$/);
});

test('anything that is not exactly a detail is refused whole', () => {
  const refused = {
    'another version': detail({ v: 2 }),
    'no sections': detail({ sections: [] }),
    'too many sections': detail({ sections: Array.from({ length: 101 }, (_, i) => section(`S${i}`)) }),
    'a negative count': detail({ sections: [section('One', { clicks: -1 })] }),
    'a fractional count': detail({ sections: [section('One', { clicks: 1.5 })] }),
    'a heat cell off the grid': detail({ sections: [section('One', { heat: { 64: 1 } })] }),
    'a heat cell by any other name': detail({ sections: [section('One', { heat: { c1: 1 } })] }),
    'a label with a control character': detail({ sections: [section('One\u0007')] }),
    'a label too long': detail({ sections: [section('x'.repeat(81))] }),
    'an id with a space': detail({ sections: [section('One', { id: 'a b' })] }),
    'an entry past the sections': detail({ entry: 3 }),
    'a target in no section': detail({ targets: [{ d: 'p', s: 9, clicks: 1, rage: 0, dead: 0, hoverMs: 0 }] }),
    'too many targets': detail({ targets: Array.from({ length: 31 }, () => ({ d: 'p', s: 0, clicks: 1, rage: 0, dead: 0, hoverMs: 0 })) }),
    'a made-up device': detail({ device: 'fridge' }),
    'a signature with odd characters': detail({ sig: 'ABC/../x' }),
  };
  for (const [what, raw] of Object.entries(refused)) assert.equal(parseDetail(raw), null, what);
  assert.equal(parseDetail(null), null);
  assert.equal(parseDetail('detail'), null);
});

// ---------------------------------------------------------------------------
// What a beat adds
// ---------------------------------------------------------------------------

test('a first beat adds what it says, within the time it reports', () => {
  const sent = parseDetail(detail({
    sections: [section('One', { ms: 30_000, reached: 1, clicks: 3 }), section('Two', { ms: 30_000 }), section('Three')],
    entry: 0, exit: 1, depth: 4,
  }));
  const { session, inc } = applyBeat(null, sent, 60_000, ids);
  assert.equal(inc.first, true);
  assert.deepEqual(inc.sections.map((s) => s.ms), [30_000, 30_000, 0]);
  assert.equal(session.ms, 60_000);
  assert.deepEqual(inc.depth, { from: -1, to: 4 });
  assert.equal(inc.entry, 0);
  assert.deepEqual(inc.exit, { from: -1, to: 1 });
  assert.equal(session.sections[0].clicks, 3);
});

test('a repeated beat adds nothing, and a late one with less adds nothing and takes nothing away', () => {
  const sent = parseDetail(detail({ sections: [section('One', { ms: 5000, clicks: 4, reached: 1 }), section('Two'), section('Three')], exit: 0 }));
  const first = applyBeat(null, sent, 5000, ids);
  const again = applyBeat(first.session, sent, 0, ids);
  assert.deepEqual(again.inc.sections.map((s) => [s.ms, s.reached, Object.keys(s.counters).length]), [[0, 0, 0], [0, 0, 0], [0, 0, 0]]);
  assert.equal(again.inc.first, false);
  assert.equal(again.inc.exit, null);

  const older = parseDetail(detail({ sections: [section('One', { ms: 1000, clicks: 1 }), section('Two'), section('Three')] }));
  const late = applyBeat(first.session, older, 0, ids);
  assert.equal(late.session.sections[0].ms, 5000);
  assert.equal(late.session.sections[0].clicks, 4);
  assert.equal(late.inc.scalars.ms, 0);
});

test('sections never hold more time than the beat added, whatever a client claims', () => {
  const sent = parseDetail(detail({ sections: [section('One', { ms: 8 * 3600_000 }), section('Two', { ms: 8 * 3600_000 }), section('Three')] }));
  const { session, inc } = applyBeat(null, sent, 60_000, ids);
  assert.ok(inc.scalars.ms <= 60_000, `added ${inc.scalars.ms}`);
  assert.equal(inc.sections[0].ms, inc.sections[1].ms, 'scaled down together, in proportion');
  assert.ok(session.ms <= 60_000);
});

test('every count is bounded by the time the beat added, and the rest can come later', () => {
  const lots = parseDetail(detail({ sections: [section('One', { clicks: 100_000, rage: 500 }), section('Two'), section('Three')] }));
  const zero = applyBeat(null, lots, 0, ids);
  assert.equal(zero.session.sections[0].clicks, allowance('clicks', 0));
  assert.equal(zero.session.sections[0].rage, allowance('rage', 0));
  const minute = applyBeat(zero.session, lots, 60_000, ids);
  assert.equal(minute.inc.sections[0].counters.clicks, allowance('clicks', 60_000));
});

test('a beat for another layout than the session\'s adds nothing', () => {
  const first = applyBeat(null, parseDetail(detail()), 1000, ids);
  assert.equal(applyBeat(first.session, parseDetail(detail({ sig: '3-other' })), 1000, ids), null);
});

test('a section is reached once, however many beats say so', () => {
  const sent = parseDetail(detail({ sections: [section('One', { reached: 1 }), section('Two'), section('Three')] }));
  const first = applyBeat(null, sent, 1000, ids);
  assert.equal(first.inc.sections[0].reached, 1);
  assert.equal(applyBeat(first.session, sent, 1000, ids).inc.sections[0].reached, 0);
});

// ---------------------------------------------------------------------------
// Told apart by input
// ---------------------------------------------------------------------------

const KINDS = ['mouseClicks', 'rageClicks', 'deadClicks', 'taps', 'rageTaps', 'deadTaps', 'swipes', 'sideSwipes', 'pinches', 'longPresses'];

/** A section as a page that tells clicks from taps sends it: each kind its own, and no mixed count. */
const told = (label, extra = {}) => {
  const { clicks: _c, rage: _r, dead: _d, ...rest } = section(label);
  return { ...rest, ...Object.fromEntries(KINDS.map((k) => [k, 0])), ...extra };
};
const toldDetail = (over = {}) => detail({ sections: [told('One'), told('Two'), told('Three')], ...over });
const toldTarget = (d, extra = {}) => ({ d, s: 0, hoverMs: 0, mouseClicks: 0, rageClicks: 0, deadClicks: 0, taps: 0, rageTaps: 0, deadTaps: 0, ...extra });

test('a beat that tells inputs apart is taken, each kind and each grid by its own name', () => {
  const d = parseDetail(toldDetail({
    sections: [
      told('One', { mouseClicks: 3, taps: 2, swipes: 1, sideSwipes: 1, pinches: 1, longPresses: 1, heat: { 0: 100 }, clickHeat: { 9: 3 }, tapHeat: { 56: 2 }, touchHeat: { 62: 400 } }),
      told('Two'), told('Three'),
    ],
    targets: [toldTarget('button#buy', { taps: 2, rageTaps: 1 })],
  }));
  assert.ok(d);
  const [one] = d.sections;
  assert.deepEqual([one.mouseClicks, one.taps, one.swipes, one.clicks], [3, 2, 1, 0], 'no mixed count from a beat that tells them apart');
  assert.deepEqual([one.heat, one.clickHeat, one.tapHeat, one.touchHeat], [{ c0: 100 }, { c9: 3 }, { c56: 2 }, { c62: 400 }]);
  const [target] = Object.values(d.targets);
  assert.deepEqual([target.taps, target.rageTaps, target.clicks], [2, 1, 0]);
});

test('a beat that tells inputs apart never adds to the mixed counts, and one that cannot never adds to the kinds', () => {
  const told1 = parseDetail(toldDetail({ sections: [told('One', { mouseClicks: 3, taps: 4, clicks: 9, rage: 9, dead: 9 }), told('Two'), told('Three')] }));
  const a = applyBeat(null, told1, 60_000, ids).session.sections[0];
  assert.deepEqual([a.mouseClicks, a.taps, a.clicks, a.rage, a.dead], [3, 4, 0, 0, 0]);

  // A page that cannot tell them apart never sends taps: that is how a beat says which it is.
  const mixed = parseDetail(detail({ sections: [section('One', { clicks: 2, mouseClicks: 9, swipes: 4, tapHeat: { 1: 3 }, clickHeat: { 1: 3 } }), section('Two'), section('Three')] }));
  const b = applyBeat(null, mixed, 60_000, ids).session.sections[0];
  assert.deepEqual([b.clicks, b.mouseClicks, b.taps, b.swipes], [2, 0, 0, 0], 'a page that cannot tell them apart says only clicks');
  assert.deepEqual([b.tapHeat, b.clickHeat], [{}, {}]);
});

test('a beat that tells inputs apart but leaves a kind out is refused whole', () => {
  const { pinches: _p, ...noPinches } = told('One');
  assert.equal(parseDetail(toldDetail({ sections: [noPinches, told('Two'), told('Three')] })), null);
  assert.equal(parseDetail(toldDetail({ sections: [told('One'), section('Two'), told('Three')] })), null, 'one shape for the whole beat');
  assert.equal(parseDetail(toldDetail({ sections: [told('One', { taps: -1 }), told('Two'), told('Three')] })), null);
  assert.equal(parseDetail(toldDetail({ sections: [told('One', { tapHeat: { 64: 1 } }), told('Two'), told('Three')] })), null);
  assert.equal(parseDetail(toldDetail({ targets: [{ d: 'p', s: 0, hoverMs: 0, taps: 1 }] })), null);
});

test('every kind and every grid is bounded by the time the beat added', () => {
  const lots = Object.fromEntries(KINDS.map((k) => [k, 100_000]));
  const grids = { heat: { 0: 9_000_000 }, touchHeat: { 0: 9_000_000 }, clickHeat: { 0: 100_000 }, tapHeat: { 0: 100_000 } };
  const sent = parseDetail(toldDetail({ sections: [told('One', { ...lots, ...grids }), told('Two'), told('Three')] }));
  const { session } = applyBeat(null, sent, 0, ids);
  const one = session.sections[0];
  for (const k of KINDS) assert.equal(one[k], allowance(k, 0), k);
  assert.equal(one.clickHeat.c0, allowance('mouseClicks', 0));
  assert.equal(one.tapHeat.c0, allowance('taps', 0));
  assert.ok(one.touchHeat.c0 <= 2000, `finger time ${one.touchHeat.c0}`);
  assert.ok(one.heat.c0 <= 2000, `mouse time ${one.heat.c0}`);
  const minute = applyBeat(session, sent, 60_000, ids);
  assert.equal(minute.inc.sections[0].counters.taps, allowance('taps', 60_000));
  assert.equal(minute.inc.sections[0].grids.tapHeat.c0, allowance('taps', 60_000));
});

test('a session counted by input from its first beat adds its reading to that input, and nothing of its pointer', () => {
  const sent = parseDetail(toldDetail({
    device: 'phone', input: 'touch', entry: 0, exit: 1, depth: 4, idles: 1,
    sections: [told('One', { ms: 30_000, reached: 1, selections: 2, taps: 3 }), told('Two', { ms: 10_000 }), told('Three')],
  }));
  const { session, inc: d } = applyBeat(null, sent, 60_000, ids);
  assert.equal(session.countedByInput, true);
  assert.equal(d.input, 'touch');
  const w = totalsWrite(heldTotals(undefined), session, d, inc, 'now');
  assert.deepEqual(Object.keys(w.byInput), ['touch'], 'only its own input');
  const mine = w.byInput.touch;
  assert.deepEqual([mine.sessions, mine.ms, mine.idles, mine.devices, mine.depth], [inc(1), inc(40_000), inc(1), { phone: inc(1) }, { d4: inc(1) }]);
  assert.deepEqual(mine.sections.s0, { ms: inc(30_000), reached: inc(1), selections: inc(2), entries: inc(1) });
  assert.deepEqual(mine.sections.s1, { ms: inc(10_000), exits: inc(1) });
  assert.equal(w.sections.s0.taps.inc, 3, 'the taps are in the sections, by their name');
  assert.equal(w.sections.s0.clicks, undefined);
});

test('a session kept before readers were told apart by input never adds to an input', () => {
  const sent = parseDetail(detail({ input: 'touch', sections: [section('One', { ms: 30_000, reached: 1 }), section('Two'), section('Three')] }));
  const { session } = applyBeat(null, sent, 30_000, ids);
  const { countedByInput: _c, ...before } = session;
  const later = parseDetail(detail({ input: 'touch', sections: [section('One', { ms: 50_000, reached: 1 }), section('Two'), section('Three')] }));
  const { session: now, inc: d } = applyBeat(before, later, 20_000, ids);
  assert.equal(d.input, null);
  assert.equal(now.countedByInput, undefined);
  assert.equal(totalsWrite(heldTotals({ sig: '3-abc123' }), now, d, inc, 'now').byInput, undefined, 'its later minutes would join an input it was never counted in');
});

test('a session kept before a kind was counted holds it at zero, and takes it from there', () => {
  const sent = parseDetail(detail({ sections: [section('One', { clicks: 2 }), section('Two'), section('Three')] }));
  const { session } = applyBeat(null, sent, 10_000, ids);
  const before = JSON.parse(JSON.stringify(session));
  for (const s of before.sections) {
    for (const k of [...KINDS, 'clickHeat', 'tapHeat', 'touchHeat']) delete s[k];
  }
  const again = applyBeat(before, sent, 10_000, ids);
  assert.ok(again, 'a session stored without the new kinds still takes beats');
  assert.equal(again.session.sections[0].taps, 0);
  assert.deepEqual(again.session.sections[0].tapHeat, {});
  assert.equal(again.session.sections[0].clicks, 2);
});

// ---------------------------------------------------------------------------
// The version's totals
// ---------------------------------------------------------------------------

const inc = (n) => ({ inc: n });

test('the first session writes the layout and counts itself; the next adds only numbers', () => {
  const { session, inc: d } = applyBeat(null, parseDetail(detail({ sections: [section('One', { ms: 1000 }), section('Two'), section('Three')], exit: 0 })), 1000, ids);
  const first = totalsWrite(heldTotals(undefined), session, d, inc, 'now');
  assert.equal(first.sig, '3-abc123');
  assert.deepEqual(first.sessions, inc(1));
  assert.deepEqual(first.devices, { desktop: inc(1) });
  assert.deepEqual(first.sections.s0, { kind: 'heading', label: 'One', words: 100, ms: inc(1000), exits: inc(1) });
  assert.deepEqual(first.sections.s2, { kind: 'heading', label: 'Three', words: 100 });

  const next = totalsWrite(heldTotals({ sig: '3-abc123' }), session, d, inc, 'now');
  assert.equal(next.sig, undefined);
  assert.deepEqual(next.sections.s0, { ms: inc(1000), exits: inc(1) });
  assert.equal(next.sections.s2, undefined);
});

test('totals take one layout per version', () => {
  const { session, inc: d } = applyBeat(null, parseDetail(detail()), 1000, ids);
  assert.equal(totalsWrite(heldTotals({ sig: '3-first' }), session, d, inc, 'now'), null);
});

test('a session that reads on moves its depth and its exit, never counting itself twice', () => {
  const a = applyBeat(null, parseDetail(detail({ depth: 3, exit: 0 })), 1000, ids);
  const b = applyBeat(a.session, parseDetail(detail({ depth: 7, exit: 2 })), 1000, ids);
  const w = totalsWrite(heldTotals({ sig: '3-abc123' }), b.session, b.inc, inc, 'now');
  assert.deepEqual(w.depth, { d3: inc(-1), d7: inc(1) });
  assert.deepEqual(w.sections.s0, { exits: inc(-1) });
  assert.deepEqual(w.sections.s2, { exits: inc(1) });
  assert.equal(w.sessions, undefined);
});

test('a list in the totals takes a new entry only while it has room', () => {
  const targets = Array.from({ length: 3 }, (_, i) => ({ d: `p#t${i}`, s: 0, clicks: 1, rage: 0, dead: 0, hoverMs: 0 }));
  const { session, inc: d } = applyBeat(null, parseDetail(detail({ targets })), 1000, ids);
  const known = keyOf('t', 0, 'p#t0');
  const full = { sig: '3-abc123', targets: Object.fromEntries(Array.from({ length: TOTAL_TARGETS }, (_, i) => [i === 0 ? known : `t${i}`, {}])) };
  const w = totalsWrite(heldTotals(full), session, d, inc, 'now');
  assert.deepEqual(Object.keys(w.targets), [known], 'only the one it already holds');
  assert.deepEqual(w.targets[known], { clicks: inc(1) });
});

// ---------------------------------------------------------------------------
// Through the beat
// ---------------------------------------------------------------------------

const READER = { uid: 'reader', email: 'reader@example.com', email_verified: true };
const sessions = { r: READER, o: { uid: 'owner', email: OWNER, email_verified: true } };

function fixture(extra = {}) {
  return fakeFirestore({
    'docs/d': { ownerEmail: OWNER, ownerUid: 'owner', members: [OWNER], visibility: 'public', currentVersion: 'v2', stats: {} },
    'docs/d/versions/v1': { publishedAt: 1 },
    'docs/d/versions/v2': { publishedAt: 2 },
    ...extra,
  });
}

function beatWith(db, { cookie, authorization, body = {} } = {}, users = {}) {
  return withFakeAdmin({ db, sessions, users }, () => invoke(recordView, {
    headers: { ...(cookie ? { cookie: `__session=${cookie}` } : {}), ...(authorization ? { authorization } : {}) },
    body: { docId: 'd', versionId: 'v2', sessionId: SESSION, ms: 60_000, ...body },
  }));
}

const reading = (over) => detail({ sections: [section('One', { ms: 40_000, reached: 1, clicks: 2 }), section('Two', { ms: 20_000 }), section('Three')], entry: 0, exit: 1, depth: 6, ...over });

test('an anonymous reader\'s session is kept unnamed, and the totals count it', async () => {
  const { db, store } = fixture();
  const r = await beatWith(db, { body: { detail: reading() } });
  assert.equal(r.status, 200);
  const s = store.get(`docs/d/engagement/v2/sessions/${SESSION}`);
  assert.equal(s.uid, null);
  assert.equal('email' in s, false, 'no address is kept for anyone');
  assert.equal(s.sections[0].ms, 40_000);
  const t = store.get('docs/d/engagement/v2');
  assert.equal(t.sessions, 1);
  assert.equal(t.sections.s0.ms, 40_000);
  assert.equal(t.sections.s0.label, 'One');
  assert.equal(t.depth.d6, 1);
  assert.equal(t.pointerSessions, 1);
});

test('a signed-in reader is named in their session, and a beat sent twice adds nothing', async () => {
  const { db, store } = fixture();
  await beatWith(db, { cookie: 'r', body: { detail: reading() } });
  await beatWith(db, { cookie: 'r', body: { detail: reading() } });
  const s = store.get(`docs/d/engagement/v2/sessions/${SESSION}`);
  assert.equal(s.uid, READER.uid);
  assert.equal('email' in s, false, 'the address is read when the owner asks, never kept');
  const t = store.get('docs/d/engagement/v2');
  assert.equal(t.sessions, 1);
  assert.equal(t.sections.s0.ms, 40_000);
  assert.equal(t.sections.s0.clicks, 2);
});

test('a reader with analytics off is counted and never listed, and leaves the list when they turn it off', async () => {
  const { db, store } = fixture({ 'users/reader': { analyticsOptOut: false } });
  await beatWith(db, { cookie: 'r', body: { detail: reading() } });
  assert.ok(store.get(`docs/d/engagement/v2/sessions/${SESSION}`));
  store.get('users/reader').analyticsOptOut = true;
  await beatWith(db, { cookie: 'r', body: { ms: 120_000, aggregateOnly: false, detail: reading({ sections: [section('One', { ms: 100_000, reached: 1, clicks: 2 }), section('Two', { ms: 20_000 }), section('Three')] }) } });
  assert.equal(store.get(`docs/d/engagement/v2/sessions/${SESSION}`), undefined, 'gone from the list');
  const hidden = store.get(`docs/d/engagement/v2/unlisted/${SESSION}`);
  assert.equal(hidden.uid, null);
  assert.equal('email' in hidden, false);
  const t = store.get('docs/d/engagement/v2');
  assert.equal(t.sessions, 1, 'still one session');
  assert.equal(t.sections.s0.ms, 100_000, 'its new time counted once');

  store.get('users/reader').analyticsOptOut = false;
  await beatWith(db, { cookie: 'r', body: { ms: 180_000, detail: reading({ sections: [section('One', { ms: 160_000, reached: 1, clicks: 2 }), section('Two', { ms: 20_000 }), section('Three')] }) } });
  assert.equal(store.get(`docs/d/engagement/v2/unlisted/${SESSION}`), undefined, 'and back on the list when they turn it on');
  assert.equal(store.get(`docs/d/engagement/v2/sessions/${SESSION}`).uid, READER.uid);
  assert.equal(store.get('docs/d/engagement/v2').sessions, 1, 'still one session');
});

test('a beat cannot ask to be listed or unlisted: only the account says', async () => {
  const { db, store } = fixture({ 'users/reader': { analyticsOptOut: true } });
  await beatWith(db, { cookie: 'r', body: { aggregateOnly: false, listed: true, detail: reading() } });
  assert.equal(store.get(`docs/d/engagement/v2/sessions/${SESSION}`), undefined);
  assert.ok(store.get(`docs/d/engagement/v2/unlisted/${SESSION}`));
});

test('the owner\'s own reading is not their readers\' engagement', async () => {
  const { db, store } = fixture();
  const r = await beatWith(db, { cookie: 'o', body: { detail: reading() } });
  assert.equal(r.status, 200);
  assert.equal(store.get('docs/d/engagement/v2'), undefined);
  assert.equal(store.get(`docs/d/engagement/v2/sessions/${SESSION}`), undefined);
  assert.ok(store.get(`docs/d/views/${SESSION}`), 'the visit itself still counts as before');
});

test('an agent\'s read carries no engagement', async () => {
  const { db, store } = fixture();
  const token = prepareToken(READER.uid, READER.email, 'agent', 'cli');
  store.set(`tokens/${token.tokenId}`, { ...token.record, createdAt: 1 });
  const r = await beatWith(db, { authorization: `Bearer ${token.plaintext}`, body: { detail: reading() } }, { [READER.uid]: { uid: READER.uid, email: READER.email, emailVerified: true } });
  assert.equal(r.status, 200);
  assert.equal(store.get(`docs/d/views/${SESSION}`)?.automated, true, 'it was read as an agent');
  assert.equal(store.get('docs/d/engagement/v2'), undefined);
});

test('the detail never reaches the records editors can read', async () => {
  const { db, store } = fixture();
  await beatWith(db, { cookie: 'r', body: { detail: reading() } });
  const view = store.get(`docs/d/views/${SESSION}`);
  const viewer = store.get('docs/d/viewers/reader');
  for (const record of [view, viewer]) {
    for (const key of ['detail', 'sections', 'targets', 'links', 'media', 'heat', 'byInput', 'taps']) assert.equal(record[key], undefined, key);
  }
  assert.equal(JSON.stringify(store.get('docs/d').stats).includes('sections'), false);
});

test('a detail that is not one is dropped and the time still counts', async () => {
  const { db, store } = fixture();
  const r = await beatWith(db, { cookie: 'r', body: { detail: { v: 1, sig: 'x' } } });
  assert.equal(r.status, 200);
  assert.equal(store.get(`docs/d/views/${SESSION}`).ms, 60_000);
  assert.equal(store.get('docs/d/engagement/v2'), undefined);
});

test('an older version is measured, and one that does not exist is not', async () => {
  const { db, store } = fixture();
  await beatWith(db, { cookie: 'r', body: { versionId: 'v1', detail: reading() } });
  assert.ok(store.get('docs/d/engagement/v1'));
  await beatWith(db, { cookie: 'r', body: { versionId: 'v9', sessionId: OTHER_SESSION, detail: reading() } });
  assert.equal(store.get('docs/d/engagement/v9'), undefined);
});

test('a touch reader\'s beat keeps their taps by name, and their reading under touch', async () => {
  const { db, store } = fixture();
  const sent = toldDetail({
    device: 'phone', input: 'touch', entry: 0, exit: 1, depth: 6,
    sections: [told('One', { ms: 40_000, reached: 1, taps: 2, rageTaps: 1, swipes: 1, tapHeat: { 56: 2 } }), told('Two', { ms: 20_000 }), told('Three')],
  });
  assert.equal((await beatWith(db, { body: { detail: sent } })).status, 200);
  const t = store.get('docs/d/engagement/v2');
  assert.deepEqual([t.sections.s0.taps, t.sections.s0.rageTaps, t.sections.s0.swipes, t.sections.s0.tapHeat.c56], [2, 1, 1, 2]);
  assert.equal(t.sections.s0.clicks, undefined, 'nothing mixed');
  assert.equal(t.byInput.touch.sessions, 1);
  assert.equal(t.byInput.touch.sections.s0.ms, 40_000);
  assert.equal(t.byInput.mouse, undefined);
  assert.equal(store.get(`docs/d/engagement/v2/sessions/${SESSION}`).countedByInput, true);
});

test('a made-up beat holds no more section time than the beat itself counted', async () => {
  const { db, store } = fixture();
  await beatWith(db, { body: { ms: 30_000, detail: reading({ sections: [section('One', { ms: 9_000_000 }), section('Two'), section('Three')] }) } });
  const counted = store.get(`docs/d/views/${SESSION}`).ms;
  assert.ok(store.get('docs/d/engagement/v2').sections.s0.ms <= counted);
});

// ---------------------------------------------------------------------------
// A failed detail never costs the visit
// ---------------------------------------------------------------------------

/**
 * Wrap the fake's transactions so each attempt goes through `around(tx, fn)`,
 * and collect what the beat warned, so a case can say what failed and the run
 * stays quiet.
 */
function intercept(db, around) {
  const run = db.runTransaction.bind(db);
  db.runTransaction = (fn, opts) => run((tx) => around(tx, fn), opts);
}

async function quietly(fn) {
  const saved = console.warn;
  const warned = [];
  console.warn = (...args) => warned.push(args.join(' '));
  try {
    return { result: await fn(), warned };
  } finally {
    console.warn = saved;
  }
}

test('a detail whose records cannot be read costs that beat its detail, never the visit', async () => {
  const { db, store } = fixture();
  intercept(db, (tx, fn) => {
    const get = tx.get.bind(tx);
    tx.get = async (target) => {
      if (String(target.path).includes('/engagement/')) throw new Error('a defect in the engagement path');
      return get(target);
    };
    return fn(tx);
  });
  const { result: r, warned } = await quietly(() => beatWith(db, { cookie: 'r', body: { detail: reading() } }));
  assert.equal(r.status, 200);
  assert.equal(store.get(`docs/d/views/${SESSION}`).ms, 60_000, 'the session is counted');
  assert.equal(store.get('docs/d').stats.views, 1, 'the visit is counted');
  assert.equal(store.get('docs/d').stats.totalMs, 60_000, 'and its time');
  assert.equal(store.get('docs/d/viewers/reader').views, 1, 'the reader too');
  assert.equal(store.get('docs/d/engagement/v2'), undefined, 'and no detail is written');
  assert.ok(warned.some((w) => w.includes('beat kept without its engagement detail')), warned.join('\n'));
});

test('a totals record too contended to take the beat costs the detail, never the visit', async () => {
  const { db, store } = fixture();
  const totals = db.collection('docs').doc('d').collection('engagement').doc('v2');
  let pokes = 0;
  // Another reader's beat lands on the totals inside every attempt that reads them.
  intercept(db, async (tx, fn) => {
    let readTotals = false;
    const get = tx.get.bind(tx);
    tx.get = async (target) => {
      if (target.path === totals.path) readTotals = true;
      return get(target);
    };
    const out = await fn(tx);
    if (readTotals) await totals.set({ poke: ++pokes }, { merge: true });
    return out;
  });
  const { result: r, warned } = await quietly(() => beatWith(db, { body: { detail: reading() } }));
  assert.equal(r.status, 200);
  assert.ok(pokes >= 5, `every attempt with the detail was contended: ${pokes}`);
  assert.equal(store.get('docs/d').stats.views, 1, 'the visit is counted');
  assert.equal(store.get('docs/d').stats.totalMs, 60_000);
  assert.equal(store.get('docs/d/engagement/v2').sessions, undefined, 'the contended beat added nothing to the totals');
  assert.ok(warned.some((w) => w.includes('beat kept without its engagement detail') && w.includes('10')), warned.join('\n'));
});

test('a beat whose first run committed with its answer lost adds no time twice', async () => {
  const { db, store } = fixture();
  let calls = 0;
  const run = db.runTransaction.bind(db);
  db.runTransaction = async (fn, opts) => {
    const out = await run(fn, opts);
    if (++calls === 1) throw Object.assign(new Error('deadline exceeded after the commit'), { code: 4 });
    return out;
  };
  // Claimed past one beat's ceiling: a second run measured against a ceiling
  // of its own would add another beat's worth.
  const { result: r } = await quietly(() => beatWith(db, { cookie: 'r', body: { ms: 20 * 60_000, detail: reading() } }));
  assert.equal(r.status, 200);
  assert.equal(calls, 2, 'the beat ran again without its detail');
  const once = 5 * 60_000;
  assert.equal(store.get(`docs/d/views/${SESSION}`).ms, once, 'one beat\'s ceiling, once');
  assert.equal(store.get('docs/d').stats.totalMs, once);
  assert.equal(store.get('docs/d').stats.views, 1);
});

test('a detail that throws as it is read is dropped and the time still counts', async () => {
  const { db, store } = fixture();
  const hostile = { get v() { throw new Error('a getter that throws'); } };
  const { result: r } = await quietly(() => beatWith(db, { cookie: 'r', body: { detail: hostile } }));
  assert.equal(r.status, 200);
  assert.equal(store.get(`docs/d/views/${SESSION}`).ms, 60_000);
  assert.equal(store.get('docs/d/engagement/v2'), undefined);
});

test('a beat without a detail that fails is not run twice', async () => {
  const { db } = fixture();
  let calls = 0;
  intercept(db, () => {
    calls++;
    throw new Error('Firestore is down');
  });
  // It fails as it always has: thrown, which the runtime answers with a 500.
  await quietly(() => assert.rejects(() => beatWith(db, { cookie: 'r' }), /Firestore is down/));
  assert.equal(calls, 1, 'nothing was left out, so there is nothing to run again without');
});

test('the increments are the Admin SDK\'s own', () => {
  // totalsWrite is handed FieldValue.increment by recordView; nothing else may stand in for it there.
  const { session, inc: d } = applyBeat(null, parseDetail(reading()), 60_000, ids);
  const w = totalsWrite(heldTotals(undefined), session, d, (n) => FieldValue.increment(n), 'now');
  assert.ok(w.sessions instanceof FieldValue);
});
