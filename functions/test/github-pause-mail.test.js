// SPDX-License-Identifier: Apache-2.0
// The "sync paused" email: which pauses mail a folder's owner, how often, and what it says (SPEC §14, §27).

const { test, beforeEach, afterEach } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { fakeFirestore, withFakeAdmin } = require("./fakes.js");
const { countOps } = require("./opcount.js");
const { connectionId } = require("../lib/lib/github/ids.js");
const send = require("../lib/email/send.js");
const notify = require("../lib/email/notify.js");
const { claimPauseMail } = notify;
const { PAUSE_WHY, pauseWhy } = require("../lib/email/templates/SyncPaused.js");
const { PAUSE_MAIL_WINDOW_MS } = require("../lib/config.js");
const triggers = require("../lib/index.js");

const DAY = 24 * 60 * 60 * 1000;
const ORIGIN = "https://bikeshed.example.test";
const saved = {
  flag: process.env.BIKESHED_GITHUB_SYNC,
  key: process.env.RESEND_API_KEY,
  origin: process.env.BIKESHED_PUBLIC_ORIGIN,
  sendEmail: send.sendEmail,
};
const restore = (name, value) => { if (value === undefined) delete process.env[name]; else process.env[name] = value; };
let mailed;
beforeEach(() => {
  process.env.BIKESHED_GITHUB_SYNC = "everyone";
  process.env.RESEND_API_KEY = "re_test";
  process.env.BIKESHED_PUBLIC_ORIGIN = ORIGIN;
  mailed = [];
  send.sendEmail = async (message) => (mailed.push(message), { sent: true });
});
afterEach(() => {
  restore("BIKESHED_GITHUB_SYNC", saved.flag);
  restore("RESEND_API_KEY", saved.key);
  restore("BIKESHED_PUBLIC_ORIGIN", saved.origin);
  send.sendEmail = saved.sendEmail;
});

const C1 = connectionId(101, "main");
const C2 = connectionId(202, "main");
/** A mapping root's marker and status, as `rootStatus` writes it (lib/github/reconcile.ts). */
const rootSync = (conn, root, extra = {}) => ({ root, conn, isRoot: true, repo: "acme/handbook", branch: "main", path: "docs/policies", visibility: "private", ...extra });
const root = (owner, conn, id, extra = {}) => ({ name: id === "f1" ? "Handbook" : "Runbooks", ownerUid: `u-${owner}`, ownerEmail: `${owner}@example.com`, sync: rootSync(conn, id, extra) });
const connected = (owner, conn, id) => root(owner, conn, id, { state: "connected" });
const paused = (owner, conn, id, reason) => root(owner, conn, id, { state: "paused", reason });

function world(extra = {}) {
  const { db, store } = fakeFirestore({
    "users/u-ana": { uid: "u-ana", email: "ana@example.com" },
    "users/u-bo": { uid: "u-bo", email: "bo@example.com" },
    "users/u-connector": { uid: "u-connector", email: "connector@example.com" },
    "folders/f1": connected("ana", C1, "f1"),
    "folders/f2": connected("bo", C1, "f2"),
    [`githubConnections/${C1}`]: { uid: "u-connector", repoFullName: "acme/handbook", branch: "main", state: "paused", reason: "repo-gone" },
    "docs/secret": { title: "Secret acquisition plan", folderId: "f1", sync: { root: "f1", conn: C1, state: "held", path: "docs/policies/secret-plan.md" } },
    ...extra,
  });
  const ops = countOps(db);
  const write = (folderId, before, after, id = "fw1") =>
    withFakeAdmin({ db: ops.db }, () =>
      triggers.githubFolderWrites.run({ id, params: { folderId }, data: { before: { data: () => before }, after: { data: () => after } } }));
  return { db, store, ops, write };
}

/** Every string a message carries, its HTML rendered, so nothing it says is missed. */
async function wholly(message) {
  const { render } = await import("@react-email/render");
  return [message.to, message.subject, message.text, await render(message.body)].join("\n");
}

test("a mapping root going from connected to paused deletes mails the folder's owner once, naming the folder, the repository and the branch, and no path or title", async () => {
  const w = world();
  await w.write("f1", connected("ana", C1, "f1"), paused("ana", C1, "f1", "deletes"));
  assert.equal(mailed.length, 1);
  const [m] = mailed;
  assert.equal(m.to, "ana@example.com");
  assert.equal(m.subject, "Syncing Handbook with GitHub is paused");
  assert.match(m.text, /^Bikeshed paused syncing Handbook with acme\/handbook on main\. /);
  assert.ok(m.text.includes(PAUSE_WHY.deletes({ folder: "Handbook", repo: "acme/handbook", branch: "main" })), m.text);
  assert.ok(m.text.includes("so the latest weren't removed here."), "what was left alone, as the app says it of this pause");
  assert.ok(m.text.includes(`${ORIGIN}/folder/f1`));
  const all = await wholly(m);
  for (const secret of ["docs/policies", "policies", "secret-plan", "Secret acquisition plan", "connector@example.com", "u-ana", C1]) {
    assert.ok(!all.includes(secret), `the message names ${secret}`);
  }
});

test("a root already paused whose reason changes mails nothing", async () => {
  const w = world();
  await w.write("f1", paused("ana", C1, "f1", "write-refused"), paused("ana", C1, "f1", "repo-gone"));
  assert.deepEqual(mailed, []);
});

for (const reason of ["by-owner", "trashed"]) {
  test(`a ${reason} pause mails nothing`, async () => {
    const w = world();
    await w.write("f1", connected("ana", C1, "f1"), paused("ana", C1, "f1", reason));
    assert.deepEqual(mailed, []);
    assert.equal(w.store.get("users/u-ana").githubPauseMailedAt, undefined, "nothing is claimed");
  });
}

test("a second pause of the same mapping within 24 hours mails nothing; one after mails again", async () => {
  const w = world();
  await w.write("f1", connected("ana", C1, "f1"), paused("ana", C1, "f1", "repo-gone"), "e1");
  // Resumed, then paused again the same afternoon: the window holds it back.
  await w.write("f1", paused("ana", C1, "f1", "repo-gone"), connected("ana", C1, "f1"), "e2");
  await w.write("f1", connected("ana", C1, "f1"), paused("ana", C1, "f1", "repo-gone"), "e3");
  assert.equal(mailed.length, 1);
  // A day and a minute later, it is a new day's message.
  const claimed = w.store.get("users/u-ana").githubPauseMailedAt.f1;
  w.store.set("users/u-ana", { ...w.store.get("users/u-ana"), githubPauseMailedAt: { f1: claimed - DAY - 60_000 } });
  await w.write("f1", connected("ana", C1, "f1"), paused("ana", C1, "f1", "repo-gone"), "e4");
  assert.equal(mailed.length, 2);
});

test("the claim is a day long, per folder, and prunes what has passed", async () => {
  assert.equal(PAUSE_MAIL_WINDOW_MS, DAY);
  const T = 1_800_000_000_000;
  const { db, store } = fakeFirestore({ "users/u-ana": { uid: "u-ana", email: "Ana@Example.com", githubPauseMailedAt: { old: T - 2 * DAY, other: T - 1000 } } });
  assert.equal(await claimPauseMail(db, "u-ana", "f1", T), "Ana@Example.com");
  assert.deepEqual(store.get("users/u-ana").githubPauseMailedAt, { f1: T, other: T - 1000 });
  assert.equal(await claimPauseMail(db, "u-ana", "f1", T + DAY - 1), null);
  assert.equal(await claimPauseMail(db, "u-ana", "f2", T + 1), "Ana@Example.com", "another folder has its own day");
  assert.equal(await claimPauseMail(db, "u-ana", "f1", T + DAY), "Ana@Example.com");
});

test("no account, or an account with no address, is claimed nothing", async () => {
  const { db, store } = fakeFirestore({ "users/u-none": { uid: "u-none" } });
  assert.equal(await claimPauseMail(db, "u-gone", "f1", 1), null);
  assert.equal(await claimPauseMail(db, "u-none", "f1", 1), null);
  assert.equal(store.get("users/u-none").githubPauseMailedAt, undefined);
  assert.equal(store.has("users/u-gone"), false);
});

test("the trigger delivered twice mails once", async () => {
  const w = world();
  await w.write("f1", connected("ana", C1, "f1"), paused("ana", C1, "f1", "archived"), "same");
  await w.write("f1", connected("ana", C1, "f1"), paused("ana", C1, "f1", "archived"), "same");
  assert.equal(mailed.length, 1);
});

test("a connection's pause over two mappings of two owners mails each owner once", async () => {
  const w = world();
  // refreshRoots writes each root in turn, so each is its own folder write.
  await w.write("f1", connected("ana", C1, "f1"), paused("ana", C1, "f1", "repo-gone"), "r1");
  await w.write("f2", connected("bo", C1, "f2"), paused("bo", C1, "f2", "repo-gone"), "r2");
  assert.deepEqual(mailed.map((m) => [m.to, m.subject]).sort(), [
    ["ana@example.com", "Syncing Handbook with GitHub is paused"],
    ["bo@example.com", "Syncing Runbooks with GitHub is paused"],
  ]);
});

test("the folder's owner is mailed at the address their account has now, and nobody else is", async () => {
  const w = world({ "users/u-ana": { uid: "u-ana", email: "ana.new@example.com" } });
  // The folder still names the old address; the connection names its connector.
  await w.write("f1", connected("ana", C1, "f1"), paused("ana", C1, "f1", "owner"));
  assert.deepEqual(mailed.map((m) => m.to), ["ana.new@example.com"]);
  assert.ok(!w.ops.log().some((l) => l.includes("githubConnections") || l.includes("u-connector")), w.ops.log().join("\n"));
});

test("with email off, nothing is claimed and nothing is sent", async () => {
  process.env.RESEND_API_KEY = " ";
  const w = world();
  await w.write("f1", connected("ana", C1, "f1"), paused("ana", C1, "f1", "repo-gone"));
  assert.deepEqual(mailed, []);
  assert.equal(w.store.get("users/u-ana").githubPauseMailedAt, undefined);
  assert.ok(!w.ops.log().some((l) => l.includes("users/")), w.ops.log().join("\n"));
});

test("with the flag off, the trigger reads nothing and mails nothing", async () => {
  process.env.BIKESHED_GITHUB_SYNC = "off";
  const w = world();
  await w.write("f1", connected("ana", C1, "f1"), paused("ana", C1, "f1", "repo-gone"));
  assert.deepEqual(mailed, []);
  assert.deepEqual(w.ops.counts(), { reads: 0, writes: 0, transactions: 0, batches: 0 });
});

test("a folder with no marker before or after costs no read", async () => {
  const w = world();
  await w.write("plain", { name: "Plain", ownerUid: "u-ana" }, { name: "Plain", ownerUid: "u-ana", sync: { state: "paused", reason: "repo-gone" } });
  assert.deepEqual(mailed, []);
  assert.deepEqual(w.ops.counts(), { reads: 0, writes: 0, transactions: 0, batches: 0 });
});

test("a folder beneath a root, which carries no status of its own, mails nothing", async () => {
  const w = world();
  const sub = (state) => ({ name: "Sub", ownerUid: "u-ana", sync: { root: "f1", conn: C1, state, reason: "repo-gone" } });
  await w.write("sub", sub("connected"), sub("paused"));
  assert.deepEqual(mailed, []);
});

/** A reason union's members, read from its declaration in the source. */
function union(file, name) {
  const src = readFileSync(join(__dirname, "..", "src", "lib", "github", file), "utf8");
  const m = src.match(new RegExp(`export type ${name} = ([^;]+);`));
  assert.ok(m, `${name} is declared in ${file}`);
  return [...m[1].matchAll(/"([a-z-]+)"/g)].map((x) => x[1]);
}

test("every reason the server can write has a sentence in PAUSE_WHY, or the generic one", async () => {
  const conn = union("reconcile.ts", "ConnectionReason");
  const mapping = union("reconcile.ts", "MappingReason");
  // Sending's own pauses are written to the connection, so they are among its reasons.
  for (const r of union("branch.ts", "PauseReason")) assert.ok(conn.includes(r), `${r} is a ConnectionReason`);
  const all = [...conn, ...mapping];
  assert.ok(all.length >= 16, "the unions were read");
  const unmailed = ["by-owner", "trashed", "flag-off"];
  const mails = all.filter((r) => !unmailed.includes(r)).sort();
  assert.deepEqual(Object.keys(PAUSE_WHY).sort(), mails, "PAUSE_WHY holds exactly the reasons that are mailed");
  const p = { folder: "Handbook", repo: "acme/handbook", branch: "main" };
  const generic = pauseWhy("a-reason-added-later", p);
  assert.ok(generic.length > 0);
  for (const reason of all) {
    mailed = [];
    const w = world();
    await w.write("f1", connected("ana", C1, "f1"), paused("ana", C1, "f1", reason), `e-${reason}`);
    if (unmailed.includes(reason)) {
      assert.deepEqual(mailed, [], `${reason} is not mailed`);
      continue;
    }
    assert.equal(mailed.length, 1, `${reason} is mailed`);
    assert.notEqual(pauseWhy(reason, p), generic, `${reason} has its own sentence`);
    assert.ok(mailed[0].text.includes(pauseWhy(reason, p)), `${reason}'s sentence is in the message`);
    assert.ok(!mailed[0].text.includes("docs/policies"), `${reason}'s message names no path`);
  }
  // A reason added later, or a record that holds none, is mailed with the generic sentence.
  for (const reason of ["a-reason-added-later", undefined]) {
    mailed = [];
    const w = world();
    await w.write("f1", connected("ana", C1, "f1"), paused("ana", C1, "f1", reason), `e-${reason}`);
    assert.equal(mailed.length, 1);
    assert.ok(mailed[0].text.includes(generic), mailed[0].text);
  }
});

for (const [what, fail] of [
  ["a send", () => { send.sendEmail = async () => { throw new Error("provider down"); }; }],
  ["a claim", () => { notify.claimPauseMail = async () => { throw new Error("contention"); }; }],
]) {
  test(`${what} that throws is logged, the trigger resolves, and the folder's kicks still go`, async () => {
    const claim = notify.claimPauseMail;
    const warn = console.warn;
    const warned = [];
    console.warn = (line) => warned.push(line);
    fail();
    try {
      const w = world();
      const moved = { ...paused("ana", C1, "f1", "repo-gone"), name: "Handbook 2" };
      await w.write("f1", connected("ana", C1, "f1"), moved);
      assert.ok([...w.store.keys()].some((k) => k.startsWith("githubKicks/")), "the rename's kick was written");
      assert.deepEqual(warned, [`[email] sync paused notice failed: ${what === "a send" ? "provider down" : "contention"}`]);
    } finally {
      console.warn = warn;
      notify.claimPauseMail = claim;
    }
  });
}

test("a folder newly connected to a connection already paused is mailed: it is its first pause", async () => {
  const w = world();
  // Connecting marks the root with no status; the pass's first status write says the connection's pause.
  const marked = { ...connected("ana", C1, "f1") };
  marked.sync = { root: "f1", conn: C1, isRoot: true };
  await w.write("f1", marked, paused("ana", C1, "f1", "repo-gone"));
  assert.equal(mailed.length, 1);
});

test("a folder's name is one line in the email, whatever is in it: a name from GitHub is kept as it came", async () => {
  const w = world();
  const named = (f) => ({ ...f, name: "Hand\r\nBcc: x@y.example\u2028book\t 2" });
  await w.write("f1", named(connected("ana", C1, "f1")), named(paused("ana", C1, "f1", "deletes")));
  assert.equal(mailed[0].subject, "Syncing Hand Bcc: x@y.example book 2 with GitHub is paused");
  assert.ok(mailed[0].text.startsWith("Bikeshed paused syncing Hand Bcc: x@y.example book 2 with "), mailed[0].text);
});

test("no mailed reason claims nothing was deleted on GitHub, and only the app's own clauses say what was left alone", async () => {
  const p = { folder: "Handbook", repo: "acme/handbook", branch: "main" };
  const SAID = { deletes: "so the latest weren't removed here.", "path-gone": "Nothing was removed here.", "branch-gone": "Nothing was removed here.", "ignore-too-large": "Nothing was changed." };
  for (const reason of Object.keys(PAUSE_WHY)) {
    mailed = [];
    const w = world();
    await w.write("f1", connected("ana", C1, "f1"), paused("ana", C1, "f1", reason), `n-${reason}`);
    const text = mailed[0].text;
    assert.doesNotMatch(text, /either side|on GitHub was (deleted|removed)|nothing was (deleted|removed|changed) (on|in) GitHub/i, `${reason}: claims GitHub's side was left alone`);
    assert.equal((text.match(/[Nn]othing was|weren't removed/g) ?? []).length, SAID[reason] ? 1 : 0, `${reason}: says what was left alone only where the app does`);
    if (SAID[reason]) assert.ok(text.includes(SAID[reason]), `${reason}: ${SAID[reason]}`);
  }
});

test("every button a pause's sentence names is in double quotation marks, in the HTML as in the plain text", async () => {
  const BUTTONS = ["Put them in the Trash", "Put them back on GitHub", "Sync now", "GitHub…"];
  const { render } = await import("@react-email/render");
  for (const reason of [...Object.keys(PAUSE_WHY), "a-reason-added-later"]) {
    mailed = [];
    const w = world();
    await w.write("f1", connected("ana", C1, "f1"), paused("ana", C1, "f1", reason), `q-${reason}`);
    const [m] = mailed;
    const opening = m.text.split("\n")[0];
    for (const name of BUTTONS) assert.equal(opening.split(name).length, opening.split(`"${name}"`).length, `${reason}: ${name} without its marks in: ${opening}`);
    assert.ok(opening.endsWith(' To see the pause and what you can choose, open Handbook and choose "GitHub…" from its menu.'), opening);
    const html = (await render(m.body)).replace(/<!-- -->/g, "").replace(/&quot;/g, '"').replace(/&#x27;/g, "'");
    assert.ok(html.includes(`>${opening}<`), `${reason}: the HTML says the plain text's words`);
  }
  assert.match(pauseWhy("deletes", {}), /Choose "Put them in the Trash" to remove them here too, or "Put them back on GitHub"\.$/);
});

test("the branch-gone sentence starts with a capital when the root names no branch", () => {
  assert.match(pauseWhy("branch-gone", { folder: "Handbook", repo: "acme/handbook" }), /^The branch is gone from acme\/handbook\. /);
  assert.match(pauseWhy("branch-gone", { folder: "Handbook", repo: "acme/handbook", branch: "main" }), /^main is gone from acme\/handbook\. /);
});

test("the sync paused email links no email preferences, which don't govern it, and a comment's notice, which they do, still links them", async () => {
  const { render } = await import("@react-email/render");
  const React = require("react");
  const { SyncPaused } = require("../lib/email/templates/SyncPaused.js");
  const { CommentNotice } = require("../lib/email/templates/CommentNotice.js");
  const paused = await render(React.createElement(SyncPaused, { origin: ORIGIN, folder: "Handbook", repo: "acme/handbook", branch: "main", reason: "archived", url: `${ORIGIN}/folder/f1` }));
  assert.ok(!paused.includes("Manage email preferences"), "the sync paused email links preferences");
  assert.ok(!paused.includes(`${ORIGIN}/account`));
  assert.ok(paused.includes("Bikeshed sends at most one a day for each folder."));
  const notice = await render(React.createElement(CommentNotice, { origin: ORIGIN, authorEmail: "bo@example.com", docTitle: "Plan", quote: "Plan", body: "Hm.", url: `${ORIGIN}/d/plan` }));
  assert.ok(notice.includes("Manage email preferences"), "the layout still links them by default");
});

test("an invitation, a verification code and a Trash deletion code link no email preferences, since none govern them", async () => {
  const { render } = await import("@react-email/render");
  const React = require("react");
  const { Invite, inviteText } = require("../lib/email/templates/Invite.js");
  const { Verify } = require("../lib/email/templates/Verify.js");
  const { PurgeCode } = require("../lib/email/templates/PurgeCode.js");
  const invite = { origin: ORIGIN, inviterEmail: "bo@example.com", subjectTitle: "Plan", kind: "document", role: "viewer", url: `${ORIGIN}/d/plan` };
  const sent = {
    invite: await render(React.createElement(Invite, invite)),
    inviteText: inviteText(invite),
    verify: await render(React.createElement(Verify, { origin: ORIGIN, code: "123456", minutes: 15 })),
    purge: await render(React.createElement(PurgeCode, { origin: ORIGIN, code: "123456", minutes: 15, what: "Plan" })),
  };
  for (const [name, body] of Object.entries(sent)) {
    assert.ok(!body.includes("Manage email preferences"), `${name} links email preferences`);
    assert.ok(!body.includes(`${ORIGIN}/account`), `${name} links the account page`);
  }
});

test("githubFolderWrites binds the email key, or a deployed pause could never mail", () => {
  // defineSecret's value() throws in a function that does not bind it, which emailEnabled() reads as email off.
  const bound = (triggers.githubFolderWrites.__endpoint.secretEnvironmentVariables ?? []).map((s) => s.key);
  assert.deepEqual(bound, ["RESEND_API_KEY"]);
});
