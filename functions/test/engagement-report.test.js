// SPDX-License-Identifier: Apache-2.0
// What the owner is told of how each part was read, and that nobody else is told it (SPEC §4 "Engagement", ADR 0062).

const test = require("node:test");
const assert = require("node:assert/strict");
const { Timestamp } = require("firebase-admin/firestore");
const { fakeFirestore, withFakeAdmin, invoke } = require("./fakes.js");
const { recordView } = require("../lib/index.js");
const { paceOf, placeOf, restedMost, summarize, SESSIONS_PAGE, WORDS_PER_MINUTE } = require("../lib/lib/engagementReport.js");
const { toolByName } = require("../lib/mcp/tools.js");
const { OWNER_ONLY } = require("../lib/mcp/tools/engagement.js");

const OWNER = { uid: "u-own", email: "own@example.com", email_verified: true };
const EDITOR = { uid: "u-ed", email: "ed@example.com", email_verified: true };
const VIEWER = { uid: "u-vi", email: "vi@example.com", email_verified: true };
const STRANGER = { uid: "u-st", email: "st@example.com", email_verified: true };
const SESSIONS = { own: OWNER, ed: EDITOR, vi: VIEWER, st: STRANGER };

const at = (minute) => Timestamp.fromMillis(Date.UTC(2026, 11, 18, 12, minute));
const DOC = {
  title: "Plan", ownerUid: OWNER.uid, ownerEmail: OWNER.email, currentVersion: "v2",
  editors: [EDITOR.email], viewers: [VIEWER.email],
  members: [OWNER.email, EDITOR.email, VIEWER.email], editorMembers: [OWNER.email, EDITOR.email],
};

const TOTALS = {
  sig: "3-abc", layout: "headings", versionId: "v2", sessions: 4, pointerSessions: 3, copySessions: 3,
  devices: { desktop: 3, phone: 1 }, inputs: { mouse: 3, touch: 1 },
  depth: { d3: 1, d10: 3 }, interruptions: 2, idles: 1, prints: 1, downloads: 0,
  sections: {
    s0: { kind: "opening", label: "Opening", words: 10, ms: 20_000, reached: 4, entries: 4 },
    // 230 words take a minute; two readers spent half a minute each: read.
    s1: { kind: "heading", label: "Pricing", words: 230, id: "pricing", ms: 60_000, reached: 2, selections: 3, clicks: 5, rage: 1, dead: 2, heat: { c0: 500, c63: 250 }, exits: 1 },
    s2: { kind: "heading", label: "Appendix", words: 460, ms: 3_000, reached: 1, exits: 3 },
  },
  targets: {
    t1: { d: "img#chart", s: 1, clicks: 4, rage: 1, dead: 2, hoverMs: 900 },
    t2: { d: "#pricing p", s: 1, clicks: 9, rage: 0, dead: 0, hoverMs: 100 },
  },
  links: { l1: { href: "https://example.com/terms", s: 2, n: 2, out: true }, l2: { href: "#pricing", s: 0, n: 5, out: false } },
  media: { m1: { key: "video#film", label: "film", kind: "video", s: 1, plays: 2, ms: 30_000, ended: 1 } },
};

function world(extra = {}) {
  return fakeFirestore({
    "docs/d": DOC,
    "docs/d/versions/v1": { publishedAt: at(0) },
    "docs/d/versions/v2": { publishedAt: at(1) },
    "docs/d/engagement/v2": TOTALS,
    "docs/d/engagement/v1": { sig: "2-old", sessions: 1, sections: { s0: { kind: "band", label: "Part 1 of 10", words: 50, ms: 1000, reached: 1 } } },
    [`users/${VIEWER.uid}`]: { email: "vi-new@example.com" },
    ...extra,
  });
}

function ask(db, as, query = {}) {
  return withFakeAdmin({ db, sessions: SESSIONS }, () =>
    invoke(recordView, { method: "GET", path: "/engagement", headers: as ? { cookie: `__session=${as}` } : {}, query: { docId: "d", ...query } }),
  );
}

// ---------------------------------------------------------------------------
// The words
// ---------------------------------------------------------------------------

test("a section's pace is its time per reader against what its words take", () => {
  const minute = 60_000;
  assert.deepEqual(paceOf(minute, WORDS_PER_MINUTE), { readRatio: 1, pace: "read" });
  assert.equal(paceOf(minute / 5, WORDS_PER_MINUTE).pace, "skimmed");
  assert.equal(paceOf(2 * minute, WORDS_PER_MINUTE).pace, "lingered");
  assert.deepEqual(paceOf(minute, 10), { readRatio: null, pace: null }, "a title says nothing about pace");
  assert.deepEqual(paceOf(0, 500), { readRatio: null, pace: null }, "nor does a section nobody spent time in");
});

test("a section's place is the link that finds it again", () => {
  assert.equal(placeOf({ kind: "heading", id: "pricing" }), "#pricing");
  assert.equal(placeOf({ kind: "slide", slide: 3 }), "#slide=3", "numbered from 1, as sent");
  assert.equal(placeOf({ kind: "slide", id: "intro", slide: 1 }), "#intro", "its own id first");
  assert.equal(placeOf({ kind: "heading", id: "a b/c" }), "#a%20b%2Fc");
  assert.equal(placeOf({ kind: "band" }), null);
});

test("the totals read as sections, depth, hotspots and coverage", () => {
  const r = summarize(TOTALS);
  assert.equal(r.measured, true);
  assert.equal(r.sessions, 4);
  assert.equal(r.ms, 83_000);
  assert.equal(r.msPerSession, 20_750);
  assert.deepEqual(r.coverage, { sessions: 4, pointer: 3, copy: 3 });
  assert.deepEqual(r.depth, [0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 3]);
  assert.equal(r.reachedEnd, 3);
  assert.deepEqual(r.devices, { phone: 1, tablet: 0, desktop: 3 });

  const [opening, pricing, appendix] = r.sections;
  assert.equal(opening.pace, null, "ten words");
  assert.equal(pricing.msPerReader, 30_000);
  assert.equal(pricing.readRatio, 0.5);
  assert.equal(pricing.pace, "read");
  assert.equal(pricing.place, "#pricing");
  assert.equal(pricing.reach, 0.5);
  assert.equal(pricing.heat.length, 64);
  assert.equal(pricing.heat[0], 500);
  assert.equal(pricing.heat[63], 250);
  assert.equal(opening.heat, null);
  assert.equal(appendix.pace, "skimmed", "three seconds for two minutes of words");

  assert.deepEqual(r.targets.map((t) => t.d), ["img#chart", "#pricing p"], "what frustrated readers first");
  assert.deepEqual(r.links.map((l) => l.href), ["#pricing", "https://example.com/terms"]);
  assert.equal(r.media[0].label, "film");
});

test("nothing measured reads as nothing, not as zeros that look like a result", () => {
  const r = summarize(undefined);
  assert.equal(r.measured, false);
  assert.deepEqual(r.sections, []);
  assert.equal(r.layout, null);
});

// ---------------------------------------------------------------------------
// Who is told
// ---------------------------------------------------------------------------

test("the owner is told, and nothing of it is kept anywhere on the way", async () => {
  const { db } = world();
  const r = await ask(db, "own");
  assert.equal(r.status, 200);
  assert.match(r.headers["cache-control"], /no-store/, "how a document was read is never cached");
  assert.equal(r.body.version, "v2");
  assert.equal(r.body.current, "v2");
  assert.deepEqual(r.body.versions, ["v2", "v1"]);
  assert.equal(r.body.sections[1].label, "Pricing");
  assert.equal(r.body.sessionList, undefined, "sessions only when asked for");
});

test("nobody else is told: editors and readers are refused, strangers find nothing, and signing in comes first", async () => {
  const { db } = world();
  assert.equal((await ask(db, "ed")).status, 403, "an editor");
  assert.equal((await ask(db, "vi")).status, 403, "a reader");
  assert.equal((await ask(db, "st")).status, 404, "someone who cannot read it");
  assert.equal((await ask(db, null)).status, 401);
  for (const as of ["ed", "vi", "st", null]) {
    const r = await ask(db, as);
    assert.match(r.headers["cache-control"] ?? "", /no-store/, `a refusal is not cached either (${as})`);
    assert.equal(r.body?.sections, undefined);
  }
});

test("a public document's readers are refused all the same", async () => {
  const { db } = world({ "docs/d": { ...DOC, visibility: "public" } });
  assert.equal((await ask(db, "st")).status, 403);
  assert.equal((await ask(db, null)).status, 401);
});

test("an older version is reported when named, and one that does not exist is not found", async () => {
  const { db } = world();
  const old = await ask(db, "own", { version: "v1" });
  assert.equal(old.status, 200);
  assert.equal(old.body.layout, null);
  assert.equal(old.body.sections[0].label, "Part 1 of 10");
  assert.equal((await ask(db, "own", { version: "v9" })).status, 404);
  assert.equal((await ask(db, "own", { version: "../x" })).status, 400);
  assert.equal((await ask(db, "own", { docId: "" })).status, 400);
});

test("a version nobody has read yet is reported as not measured", async () => {
  const { db } = world({ "docs/d": { ...DOC, currentVersion: "v3" }, "docs/d/versions/v3": { publishedAt: at(2) } });
  const r = await ask(db, "own");
  assert.equal(r.status, 200);
  assert.equal(r.body.version, "v3");
  assert.equal(r.body.measured, false);
});

// ---------------------------------------------------------------------------
// Sessions
// ---------------------------------------------------------------------------

function session(i, extra = {}) {
  return {
    v: 1, sessionId: `s${String(i).padStart(3, "0")}`, versionId: "v2", sig: "3-abc", layout: "headings",
    uid: null, device: "desktop", input: "mouse", observed: { pointer: true, copy: true },
    depth: 10, entry: 0, exit: 2, ms: 6000, interruptions: 0, idles: 0, prints: 0, downloads: 0,
    sections: [
      { kind: "opening", label: "Opening", words: 10, ms: 1000, reached: 1, returns: 0, selections: 0, folds: 0, clicks: 0, rage: 0, dead: 0, copies: 0, heat: {} },
      { kind: "heading", label: "Pricing", words: 230, ms: 4000, reached: 1, returns: 1, selections: 2, folds: 0, clicks: 3, rage: 1, dead: 1, copies: 0, heat: {} },
      { kind: "heading", label: "Appendix", words: 460, ms: 1000, reached: 1, returns: 0, selections: 0, folds: 0, clicks: 0, rage: 0, dead: 0, copies: 0, heat: {} },
    ],
    targets: {}, links: {}, media: {},
    startedAt: at(10 + i), lastBeatAt: at(11 + i),
    ...extra,
  };
}

test("sessions come newest first, each reader's address read now, anonymous ones unnamed and unlisted ones never", async () => {
  const { db } = world({
    "docs/d/engagement/v2/sessions/s001": session(1),
    "docs/d/engagement/v2/sessions/s002": session(2, { uid: VIEWER.uid, embedded: true, device: "phone", input: "touch", observed: { pointer: false, copy: false } }),
    "docs/d/engagement/v2/sessions/s003": session(3, { uid: "u-gone" }),
    "docs/d/engagement/v2/unlisted/s004": session(4),
  });
  const r = await ask(db, "own", { sessions: "1" });
  assert.equal(r.status, 200);
  const items = r.body.sessionList.items;
  assert.deepEqual(items.map((s) => s.id), ["s003", "s002", "s001"]);
  const [gone, viewer, anonymous] = items;
  assert.equal(viewer.reader, "vi-new@example.com", "the address the account has now");
  assert.equal(viewer.signedIn, true);
  assert.equal(viewer.embedded, true);
  assert.deepEqual(viewer.observed, { pointer: false, copy: false });
  assert.equal(anonymous.reader, null);
  assert.equal(anonymous.signedIn, false);
  assert.equal(gone.reader, null, "an account no longer here names nobody");
  assert.equal(gone.signedIn, true);
  assert.deepEqual(anonymous.sections, [1000, 4000, 1000]);
  assert.equal(anonymous.rage, 1);
  assert.equal(anonymous.selections, 2);
  assert.equal(anonymous.startedAt, at(11).toDate().toISOString());
  assert.equal(r.body.sessionList.next, null);
});

test("sessions come a page at a time, and the cursor carries on where the page stopped", async () => {
  const extra = {};
  for (let i = 0; i < SESSIONS_PAGE + 5; i++) extra[`docs/d/engagement/v2/sessions/s${String(i).padStart(3, "0")}`] = session(i);
  const { db } = world(extra);
  const first = await ask(db, "own", { sessions: "1" });
  assert.equal(first.body.sessionList.items.length, SESSIONS_PAGE);
  assert.ok(first.body.sessionList.next);
  const second = await ask(db, "own", { sessions: "1", before: first.body.sessionList.next });
  assert.equal(second.body.sessionList.items.length, 5);
  assert.equal(second.body.sessionList.next, null);
  const ids = [...first.body.sessionList.items, ...second.body.sessionList.items].map((s) => s.id);
  assert.equal(new Set(ids).size, SESSIONS_PAGE + 5, "none twice, none missed");
  assert.equal((await ask(db, "own", { sessions: "1", before: "not-a-cursor" })).status, 400);
});

test("where the mouse rested most is said in words, the grid in thirds", () => {
  const at = (cell) => Array.from({ length: 64 }, (_, i) => (i === cell ? 5 : i === 63 - cell ? 1 : 0));
  assert.equal(restedMost(at(0)), "top left");
  assert.equal(restedMost(at(7)), "top right");
  assert.equal(restedMost(at(8 * 7)), "bottom left");
  assert.equal(restedMost(at(8 * 3 + 3)), "middle");
  assert.equal(restedMost(at(8 * 3)), "middle left");
  assert.equal(restedMost(new Array(64).fill(0)), null);
  assert.equal(restedMost(null), null);
});

// --- get_engagement --------------------------------------------------------------

const AS = {
  own: { uid: OWNER.uid, emailLower: OWNER.email, channel: "mcp" },
  ed: { uid: EDITOR.uid, emailLower: EDITOR.email, channel: "mcp" },
  vi: { uid: VIEWER.uid, emailLower: VIEWER.email, channel: "mcp" },
  st: { uid: STRANGER.uid, emailLower: STRANGER.email, channel: "mcp" },
};

async function tool(db, as, args) {
  const previous = process.env.BIKESHED_PUBLIC_ORIGIN;
  process.env.BIKESHED_PUBLIC_ORIGIN = "https://example.test";
  try {
    return await toolByName("get_engagement").run({ db, caller: AS[as], actor: { ...AS[as], email: AS[as].emailLower } }, { id: "d", ...args });
  } finally {
    if (previous === undefined) delete process.env.BIKESHED_PUBLIC_ORIGIN;
    else process.env.BIKESHED_PUBLIC_ORIGIN = previous;
  }
}

test("get_engagement tells the owner, in words an agent can use, and opens each section where it is", async () => {
  const { db, store } = world();
  const before = JSON.stringify([...store.keys()].sort());
  const out = await tool(db, "own");
  assert.equal(out.id, "d");
  assert.equal(out.version, "v2");
  assert.equal(out.url, "https://example.test/d/d");
  assert.equal(out.sessions, 4);
  const pricing = out.sections[1];
  assert.equal(pricing.label, "Pricing");
  assert.equal(pricing.pace, "read");
  assert.equal(pricing.restedMost, "top left");
  assert.equal("heat" in pricing, false, "no grid of numbers in an agent's context");
  assert.equal(pricing.url, "https://example.test/d/d#pricing");
  assert.equal("url" in out.sections[0], false, "a section nothing finds again has no address");
  assert.equal(out.sessionList, undefined, "sessions only when asked for");
  assert.equal(JSON.stringify([...store.keys()].sort()), before, "asking is not a read and writes nothing");
});

test("get_engagement is the owner's alone, and says so only to those who may read the document", async () => {
  const { db } = world();
  for (const as of ["ed", "vi"]) await assert.rejects(tool(db, as), new RegExp(OWNER_ONLY), as);
  await assert.rejects(tool(db, "st"), /no document with id "d"/);
});

test("get_engagement reads another version only when it exists, and keeps that version in its addresses", async () => {
  const { db } = world();
  const v1 = await tool(db, "own", { version: "v1" });
  assert.equal(v1.version, "v1");
  assert.equal(v1.url, "https://example.test/d/d/v1");
  await assert.rejects(tool(db, "own", { version: "v9" }), /no version v9/);
  await assert.rejects(tool(db, "own", { version: "../x" }), /no version/);
});

test("get_engagement lists sessions a page at a time, and refuses a cursor it did not give", async () => {
  const extra = {};
  for (let i = 0; i < SESSIONS_PAGE + 5; i++) extra[`docs/d/engagement/v2/sessions/s${String(i).padStart(3, "0")}`] = session(i);
  const { db } = world(extra);
  const first = await tool(db, "own", { sessions: true });
  assert.equal(first.sessionList.items.length, SESSIONS_PAGE);
  const second = await tool(db, "own", { sessions: true, cursor: first.sessionList.next });
  assert.equal(second.sessionList.items.length, 5);
  assert.equal(second.sessionList.next, null);
  await assert.rejects(tool(db, "own", { sessions: true, cursor: "not-a-cursor" }), /not a cursor this list gave out/);
});

test("get_engagement asks only for the document, and says it is the owner's", () => {
  const t = toolByName("get_engagement");
  assert.deepEqual(t.inputSchema.required, ["id"]);
  assert.deepEqual(Object.keys(t.inputSchema.properties), ["id", "version", "sessions", "cursor"]);
  assert.match(t.description, /Only its owner may ask/);
  assert.match(t.description, /coverage/);
});
