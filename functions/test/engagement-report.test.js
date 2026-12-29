// SPDX-License-Identifier: Apache-2.0
// What the owner is told of how each part was read, and that nobody else is told it (SPEC §4 "Engagement", ADR 0062).

const test = require("node:test");
const assert = require("node:assert/strict");
const { Timestamp } = require("firebase-admin/firestore");
const { fakeFirestore, withFakeAdmin, invoke } = require("./fakes.js");
const { recordView } = require("../lib/index.js");
const { mostAt, paceOf, placeOf, summarize, SESSIONS_PAGE, WORDS_PER_MINUTE } = require("../lib/lib/engagementReport.js");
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
    // Clicks and taps from pages that could not tell them apart (`clicks`,
    // `rage`, `dead`), then each kind since, every one a different number.
    s1: {
      kind: "heading", label: "Pricing", words: 230, id: "pricing", ms: 60_000, reached: 2, selections: 3, exits: 1,
      clicks: 5, rage: 1, dead: 2,
      mouseClicks: 7, rageClicks: 3, deadClicks: 4, heat: { c0: 500, c63: 250 }, clickHeat: { c9: 7 },
      taps: 11, rageTaps: 6, deadTaps: 8, swipes: 13, sideSwipes: 12, pinches: 14, longPresses: 15, tapHeat: { c56: 11 }, touchHeat: { c62: 800 },
    },
    s2: { kind: "heading", label: "Appendix", words: 460, ms: 3_000, reached: 1, exits: 3 },
  },
  // The same reading, by each session's main pointer: numbers only.
  byInput: {
    mouse: {
      sessions: 3, pointerSessions: 2, copySessions: 2, ms: 70_000, devices: { desktop: 3 }, depth: { d10: 3 }, prints: 1,
      sections: { s0: { ms: 15_000, reached: 3, entries: 3 }, s1: { ms: 54_000, reached: 1, selections: 3 }, s2: { ms: 1_000, reached: 1, exits: 3 } },
    },
    touch: {
      sessions: 1, pointerSessions: 1, copySessions: 0, ms: 13_000, devices: { phone: 1 }, depth: { d3: 1 }, interruptions: 2, idles: 1,
      sections: { s0: { ms: 5_000, reached: 1, entries: 1 }, s1: { ms: 6_000, reached: 1, exits: 1 }, s2: { ms: 2_000 } },
    },
  },
  targets: {
    t1: { d: "img#chart", s: 1, clicks: 4, rage: 1, dead: 2, mouseClicks: 2, hoverMs: 900 },
    t2: { d: "#pricing p", s: 1, clicks: 9, rage: 0, dead: 0, hoverMs: 100 },
    t3: { d: "button#buy", s: 1, taps: 6, rageTaps: 2 },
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
  assert.equal(r.input, "all");
  assert.equal(r.sig, "3-abc", "for a map to tell it is drawing over the page these were measured on");
  assert.deepEqual(r.coverage, {
    sessions: 4, pointer: 3, copy: 3, byInput: 4,
    mouse: { sessions: 3, pointer: 2, copy: 2 },
    touch: { sessions: 1, pointer: 1, copy: 0 },
  });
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
  assert.equal(pricing.mouseOver.length, 64);
  assert.equal(pricing.mouseOver[0], 500);
  assert.equal(pricing.mouseOver[63], 250);
  assert.equal(opening.mouseOver, null);
  assert.equal(appendix.pace, "skimmed", "three seconds for two minutes of words");

  assert.deepEqual(r.targets.map((t) => t.d), ["img#chart", "button#buy", "#pricing p"], "what frustrated readers first");
  assert.deepEqual(r.links.map((l) => l.href), ["#pricing", "https://example.com/terms"]);
  assert.equal(r.media[0].label, "film");
});

test("every kind of pointer is reported by its own name, and none is added to another", () => {
  const pricing = summarize(TOTALS).sections[1];
  assert.deepEqual(
    {
      clicks: pricing.clicks, rageClicks: pricing.rageClicks, deadClicks: pricing.deadClicks,
      taps: pricing.taps, rageTaps: pricing.rageTaps, deadTaps: pricing.deadTaps,
      swipes: pricing.swipes, sideSwipes: pricing.sideSwipes, pinches: pricing.pinches, longPresses: pricing.longPresses,
      clicksOrTaps: pricing.clicksOrTaps, rageClicksOrTaps: pricing.rageClicksOrTaps, deadClicksOrTaps: pricing.deadClicksOrTaps,
    },
    {
      clicks: 7, rageClicks: 3, deadClicks: 4,
      taps: 11, rageTaps: 6, deadTaps: 8,
      swipes: 13, sideSwipes: 12, pinches: 14, longPresses: 15,
      clicksOrTaps: 5, rageClicksOrTaps: 1, deadClicksOrTaps: 2,
    },
    "a mouse's, a finger's, and those no page could tell apart",
  );
  assert.equal(pricing.clickHeat[9], 7);
  assert.equal(pricing.tapHeat[56], 11);
  assert.equal(pricing.touchHeat[62], 800);
  assert.equal(pricing.mouseOver[62], 0, "where fingers moved is not where the mouse rested");
  assert.deepEqual(
    [pricing.restedMost, pricing.clickedMost, pricing.tappedMost, pricing.movedMost],
    ["top left", "top left", "bottom left", "bottom right"],
  );
  const target = (d) => summarize(TOTALS).targets.find((t) => t.d === d);
  assert.deepEqual(target("img#chart"), { d: "img#chart", section: 1, hoverMs: 900, clicks: 2, rageClicks: 0, deadClicks: 0, taps: 0, rageTaps: 0, deadTaps: 0, clicksOrTaps: 4, rageClicksOrTaps: 1, deadClicksOrTaps: 2 });
  assert.equal(target("button#buy").taps, 6);
  assert.equal(target("button#buy").clicks, 0);
});

test("a mouse's report is mouse readers' reading and a mouse's kinds, and nothing of a finger's", () => {
  const r = summarize(TOTALS, "mouse");
  assert.equal(r.input, "mouse");
  assert.equal(r.sessions, 3);
  assert.equal(r.ms, 70_000);
  assert.deepEqual(r.depth, [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 3]);
  assert.deepEqual(r.devices, { phone: 0, tablet: 0, desktop: 3 });
  assert.equal(r.prints, 1);
  assert.equal(r.interruptions, 0, "the touch reader's interruptions are theirs");
  assert.deepEqual({ sessions: r.coverage.sessions, pointer: r.coverage.pointer }, { sessions: 3, pointer: 2 });
  const pricing = r.sections[1];
  assert.equal(pricing.label, "Pricing", "a section's words come from the totals");
  assert.equal(pricing.ms, 54_000);
  assert.equal(pricing.reached, 1);
  assert.equal(pricing.reach, 0.33);
  assert.equal(pricing.clicks, 7);
  assert.equal(pricing.clickHeat[9], 7);
  for (const k of ["taps", "rageTaps", "deadTaps", "swipes", "sideSwipes", "pinches", "longPresses", "tapHeat", "touchHeat", "tappedMost", "movedMost", "clicksOrTaps", "rageClicksOrTaps", "deadClicksOrTaps"]) {
    assert.equal(k in pricing, false, `no ${k} in a mouse's report`);
  }
  assert.deepEqual(r.targets.map((t) => t.d), ["img#chart", "#pricing p"], "only what a mouse touched");
  assert.equal("taps" in r.targets[0], false);
  assert.equal(r.links.length, 2, "links stay everyone's");
});

test("a finger's report is touch readers' reading and a finger's kinds, and nothing of a mouse's", () => {
  const r = summarize(TOTALS, "touch");
  assert.equal(r.sessions, 1);
  assert.equal(r.ms, 13_000);
  assert.deepEqual(r.depth, [0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0]);
  assert.equal(r.reachedEnd, 0);
  assert.deepEqual(r.devices, { phone: 1, tablet: 0, desktop: 0 });
  assert.equal(r.interruptions, 2);
  const [opening, pricing] = r.sections;
  assert.equal(opening.entries, 1);
  assert.equal(pricing.ms, 6_000);
  assert.equal(pricing.taps, 11);
  assert.equal(pricing.swipes, 13);
  assert.equal(pricing.movedMost, "bottom right");
  for (const k of ["clicks", "rageClicks", "deadClicks", "mouseOver", "clickHeat", "restedMost", "clickedMost", "clicksOrTaps"]) {
    assert.equal(k in pricing, false, `no ${k} in a finger's report`);
  }
  assert.deepEqual(r.targets.map((t) => t.d), ["button#buy"]);
  assert.equal("hoverMs" in r.targets[0], false, "a finger does not hover");
});

test("a version measured before readers were told apart by input says so, and reports nothing by input", () => {
  const { byInput: _b, ...before } = TOTALS;
  const all = summarize(before);
  assert.equal(all.coverage.byInput, 0);
  assert.equal(all.sessions, 4, "every session is still in the whole");
  const mouse = summarize(before, "mouse");
  assert.equal(mouse.measured, false);
  assert.equal(mouse.sessions, 0);
  assert.equal(mouse.sections.length, 3, "its sections are still named");
  assert.equal(mouse.sections[1].ms, 0);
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
  assert.equal(anonymous.clicksOrTaps, 3, "a session kept before clicks and taps were told apart");
  assert.equal(anonymous.rageClicksOrTaps, 1);
  assert.equal(anonymous.clicks, 0);
  assert.equal(anonymous.taps, 0);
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

test("a session since tells its clicks and taps apart", async () => {
  const split = (s) => ({ ...s, clicks: 0, rage: 0, dead: 0, mouseClicks: 2, rageClicks: 1, deadClicks: 0, taps: 5, rageTaps: 0, deadTaps: 3 });
  const s = session(1);
  const { db } = world({ "docs/d/engagement/v2/sessions/s001": { ...s, sections: s.sections.map(split) } });
  const [row] = (await ask(db, "own", { sessions: "1" })).body.sessionList.items;
  assert.deepEqual(
    [row.clicks, row.rageClicks, row.deadClicks, row.taps, row.rageTaps, row.deadTaps, row.clicksOrTaps],
    [6, 3, 0, 15, 0, 9, 0],
  );
});

test("the owner may ask for one input's reading, and nothing else", async () => {
  const { db } = world();
  const touch = await ask(db, "own", { input: "touch" });
  assert.equal(touch.status, 200);
  assert.equal(touch.body.input, "touch");
  assert.equal(touch.body.sessions, 1);
  assert.equal((await ask(db, "own", { input: "all" })).body.sessions, 4);
  assert.equal((await ask(db, "own", { input: "pen" })).status, 400);
  assert.equal((await ask(db, "vi", { input: "touch" })).status, 403, "a filter is no way round the owner's gate");
});

test("where something was most on a grid is said in words, the grid in thirds", () => {
  const at = (cell) => Array.from({ length: 64 }, (_, i) => (i === cell ? 5 : i === 63 - cell ? 1 : 0));
  assert.equal(mostAt(at(0)), "top left");
  assert.equal(mostAt(at(7)), "top right");
  assert.equal(mostAt(at(8 * 7)), "bottom left");
  assert.equal(mostAt(at(8 * 3 + 3)), "middle");
  assert.equal(mostAt(at(8 * 3)), "middle left");
  assert.equal(mostAt(new Array(64).fill(0)), null);
  assert.equal(mostAt(null), null);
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
  assert.equal(pricing.movedMost, "bottom right");
  for (const grid of ["mouseOver", "clickHeat", "tapHeat", "touchHeat"]) assert.equal(grid in pricing, false, `no ${grid} in an agent's context`);
  assert.equal("sig" in out, false, "the signature is for the map");
  assert.equal(pricing.clicks, 7);
  assert.equal(pricing.taps, 11);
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

test("get_engagement gives one input's reading when asked, and refuses an input it does not know", async () => {
  const { db } = world();
  const touch = await tool(db, "own", { input: "touch" });
  assert.equal(touch.input, "touch");
  assert.equal(touch.sessions, 1);
  assert.equal("clicks" in touch.sections[1], false);
  await assert.rejects(tool(db, "own", { input: "pen" }), /input is all, mouse or touch/);
  await assert.rejects(tool(db, "vi", { input: "touch" }), new RegExp(OWNER_ONLY));
});

test("get_engagement asks only for the document, and says it is the owner's", () => {
  const t = toolByName("get_engagement");
  assert.deepEqual(t.inputSchema.required, ["id"]);
  assert.deepEqual(Object.keys(t.inputSchema.properties), ["id", "version", "input", "sessions", "cursor"]);
  assert.deepEqual(t.inputSchema.properties.input.enum, ["all", "mouse", "touch"]);
  assert.match(t.description, /Only its owner may ask/);
  assert.match(t.description, /coverage/);
  assert.match(t.description, /never added to another/);
});
