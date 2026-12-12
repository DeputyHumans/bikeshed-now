// SPDX-License-Identifier: Apache-2.0
// O4: what every agent tool answers for an item outside every synced tree, pinned as it was before agents learnt of sync (SPEC §19, §27).

/**
 * Why a fixture
 * -------------
 * Agents learn where a synced document or folder stands from fields that
 * appear only on an item carrying a sync marker. Everything else must answer
 * exactly as it did before: no `github: null`, no `fileName` key, no empty
 * object, no new read. The surest way to know an answer is unchanged is to
 * keep the answer, so `fixtures/mcp-o4.json` holds each tool's answer for a
 * workspace with no marker anywhere, captured before any of those fields
 * existed, and this test asserts every answer deep-equal to it, key order
 * included, since an agent reads a result as JSON text in key order.
 *
 * Only what varies from run to run is normalised: times, link keys, cursors
 * and the ids a refusal of a taken id makes up. `O4_WRITE=1` writes the
 * fixture afresh; that is a change to what agents are told, and is reviewed
 * as one.
 */

const test = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync, writeFileSync } = require("node:fs");
const { join } = require("node:path");
const admin = require("firebase-admin");
const { Timestamp } = require("firebase-admin/firestore");

const { fakeFirestore, withFakeAdmin } = require("./fakes.js");
const { toolByName } = require("../lib/mcp/tools.js");
const { emptyGrants } = require("../lib/lib/access.js");
const { computeMembership } = require("../lib/lib/folders.js");
const presence = require("../lib/lib/presence.js");
const notify = require("../lib/email/notify.js");

const FIXTURE = join(__dirname, "fixtures", "mcp-o4.json");

const OWNER = { uid: "u-owner", emailLower: "owner@example.com" };
const ANA = { uid: "u-ana", emailLower: "ana@example.com" };
const STRANGER = { uid: "u-stranger", emailLower: "stranger@example.com" };
const T0 = Timestamp.fromMillis(1_700_000_000_000);

/** A record `who` owns, with `grants` on it and the membership it inherits from `parent`. */
const own = (who, extra = {}, grants = emptyGrants(), parent = null) => ({
  ownerUid: who.uid,
  ownerEmail: who.emailLower,
  ...grants,
  ...computeMembership(who.emailLower, grants, parent, new Map()),
  createdAt: T0,
  updatedAt: T0,
  ...extra,
});

/**
 * Owner's Team, shared with Ana to read, holds Plans; Linked is the owner's
 * too, opened to anyone holding its link; Ana's Desk is hers. Nothing carries
 * a `sync` field.
 */
function seed() {
  const folder = (who, id, name, parentId = null, ancestors = [], grants, parent) =>
    own(who, { folderId: id, name, slug: name.toLowerCase(), parentId, ancestors, depth: ancestors.length, reach: {} }, grants, parent);
  const team = folder(OWNER, "team", "Team", null, [], { ...emptyGrants(), viewers: [ANA.emailLower] });
  const membership = ({ members, suggesterMembers, editorMembers, approverMembers }) => ({ members, suggesterMembers, editorMembers, approverMembers });
  return {
    "users/u-owner": { uid: OWNER.uid, email: OWNER.emailLower },
    "users/u-ana": { uid: ANA.uid, email: ANA.emailLower },
    "users/u-stranger": { uid: STRANGER.uid, email: STRANGER.emailLower },
    "folders/team": team,
    "folders/plans": folder(OWNER, "plans", "Plans", "team", ["team"], emptyGrants(), membership(team)),
    "folders/linked": folder(OWNER, "linked", "Linked"),
    "folders/desk": folder(ANA, "desk", "Desk"),
  };
}

/** Storage that keeps what is saved, as Storage does, and no Realtime Database. */
function bucketOf(objects) {
  const object = (name) => ({
    name,
    download: async () => {
      if (!objects.has(name)) throw Object.assign(new Error(`no object ${name}`), { code: 404 });
      return [objects.get(name)];
    },
    save: async (data, opts) => {
      if (opts?.preconditionOpts?.ifGenerationMatch === 0 && objects.has(name)) throw Object.assign(new Error("exists"), { code: 412 });
      objects.set(name, Buffer.from(data));
    },
    copy: async (to, opts) => {
      if (opts?.preconditionOpts?.ifGenerationMatch === 0 && objects.has(to)) throw Object.assign(new Error("exists"), { code: 412 });
      objects.set(to, objects.get(name));
    },
    exists: async () => [objects.has(name)],
    delete: async () => void objects.delete(name),
  });
  return {
    file: object,
    getFiles: async ({ prefix }) => [[...objects.keys()].filter((k) => k.startsWith(prefix)).map(object)],
    deleteFiles: async ({ prefix }) => {
      for (const k of [...objects.keys()]) if (k.startsWith(prefix)) objects.delete(k);
    },
  };
}

async function withWorld(fn) {
  const { db, store } = fakeFirestore(seed());
  const objects = new Map();
  const bucket = bucketOf(objects);
  const saved = ["storage", "database"].map((k) => [k, Object.getOwnPropertyDescriptor(admin, k)]);
  const env = { bucket: process.env.BIKESHED_BUCKET, origin: process.env.BIKESHED_PUBLIC_ORIGIN };
  const hooks = { presence: presence.syncPresenceAccess, invite: notify.sendInvitations };
  process.env.BIKESHED_BUCKET = "test-bucket";
  process.env.BIKESHED_PUBLIC_ORIGIN = "https://example.test";
  Object.defineProperty(admin, "storage", { configurable: true, value: () => ({ bucket: () => bucket }) });
  Object.defineProperty(admin, "database", { configurable: true, value: () => { throw new Error("no Realtime Database configured"); } });
  presence.syncPresenceAccess = async () => {};
  notify.sendInvitations = async () => {};
  const as = (who) => ({
    db,
    caller: { ...who, channel: "mcp", tokenId: `t-${who.uid}` },
    actor: { uid: who.uid, email: who.emailLower, channel: "mcp", tokenId: `t-${who.uid}` },
  });
  const call = (name, who, args) => withFakeAdmin({ db }, () => toolByName(name).run(as(who), args));
  try {
    return await fn({ db, store, call });
  } finally {
    for (const [k, d] of saved) if (d) Object.defineProperty(admin, k, d); else delete admin[k];
    for (const [key, value] of [["BIKESHED_BUCKET", env.bucket], ["BIKESHED_PUBLIC_ORIGIN", env.origin]]) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
    presence.syncPresenceAccess = hooks.presence;
    notify.sendInvitations = hooks.invite;
  }
}

const ISO = /\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z/g;
/** Keys whose values are a moment, a cursor or a key, which no two runs share. */
const VOLATILE = new Set(["cursor", "nextCursor", "linkToken", "at", "createdAt", "updatedAt", "publishedAt", "forkedAt", "expiresAt", "since"]);

/**
 * An answer with what differs between runs named instead: every string in
 * `swaps` (link keys, ids made up at random) by its placeholder, every ISO
 * time as `<time>`, and the values of `VOLATILE` keys as `<key>` when set.
 */
function normalised(answer, swaps) {
  const walk = (v, key) => {
    if (key !== undefined && VOLATILE.has(key) && v !== null && v !== undefined) return `<${key}>`;
    if (typeof v === "string") {
      let s = v;
      for (const [from, to] of swaps) s = s.split(from).join(to);
      return s.replace(ISO, "<time>");
    }
    if (Array.isArray(v)) return v.map((x) => walk(x));
    if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, walk(x, k)]));
    return v;
  };
  return walk(answer);
}

/**
 * Every answer, in order, from a run over a workspace with no marker: reads
 * first, then each write, each read after it where a later read would see it.
 */
async function answers() {
  return withWorld(async ({ call }) => {
    const out = {};
    const swaps = [];
    const keep = async (label, promise) => {
      out[label] = await promise;
      return out[label];
    };

    // Documents: one loose at the owner's root, one filed in a folder, Ana's shared with the owner, one in the linked folder.
    await keep("publish_document new, at the root", call("publish_document", OWNER, { title: "Loose notes", id: "loose", content: "# Loose notes\n\nCut over in two weekends.\n" }));
    await keep("publish_document new, into a folder", call("publish_document", OWNER, { title: "Plan", id: "plan", folder: "plans", format: "html", content: "<!DOCTYPE html><html><head><title>Plan</title></head><body><h1>Plan</h1><p>Cut over in two weekends.</p></body></html>" }));
    await keep("publish_document new, into the linked folder", call("publish_document", OWNER, { title: "Memo", id: "memo", folder: "linked", content: "# Memo\n\nRead by link.\n" }));
    await keep("publish_document new, Ana's", call("publish_document", ANA, { title: "Ana's draft", id: "anas", folder: "desk", content: "# Ana's draft\n\nShared with the owner.\n" }));
    const taken = await keep("publish_document new, its id taken", call("publish_document", OWNER, { title: "Plan again", id: "plan", content: "# Plan again\n" }));
    swaps.push([taken.docId, "<taken-id>"]);
    await call("set_document_access", ANA, { id: "anas", add: [{ principal: OWNER.emailLower, role: "editor" }] });
    const linked = await call("set_folder_visibility", OWNER, { id: "linked", visibility: "unlisted" });
    swaps.push([linked.linkToken, "<folder-key>"]);
    const key = linked.linkToken;

    // Reads.
    await keep("get_document loose, as markdown", call("get_document", OWNER, { id: "loose" }));
    await keep("get_document plan, as markdown", call("get_document", OWNER, { id: "plan" }));
    await keep("get_document plan, as source", call("get_document", OWNER, { id: "plan", as: "source" }));
    await keep("get_document Ana's, shared with the caller", call("get_document", OWNER, { id: "anas" }));
    await keep("get_document memo, through the folder's link", call("get_document", STRANGER, { id: "memo", k: key }));
    await keep("get_document memo, through the folder's link, as source", call("get_document", STRANGER, { id: "memo", k: key, as: "source" }));
    await keep("get_folder team, a member", call("get_folder", OWNER, { id: "team" }));
    await keep("get_folder plans, a member of a subfolder", call("get_folder", OWNER, { id: "plans" }));
    await keep("get_folder linked, by its link", call("get_folder", STRANGER, { id: "linked", k: key }));
    await keep("list_documents", call("list_documents", OWNER, {}));
    await keep("list_folders", call("list_folders", OWNER, {}));

    // Writes, and what each one answers.
    await keep("move_document dry run, the owner's", call("move_document", OWNER, { id: "loose", folder: "team", dryRun: true }));
    await keep("move_document, the owner's", call("move_document", OWNER, { id: "loose", folder: "team" }));
    await keep("move_document dry run, a listing", call("move_document", OWNER, { id: "anas", folder: "team", role: "none", dryRun: true }));
    await keep("move_document, a listing", call("move_document", OWNER, { id: "anas", folder: "team", role: "none" }));
    await keep("get_document Ana's, listed in a folder of the caller's", call("get_document", OWNER, { id: "anas" }));
    await keep("rename_document, its title", call("rename_document", OWNER, { id: "plan", title: "The plan" }));
    await keep("rename_document, its address", call("rename_document", OWNER, { id: "plan", address: "the-plan" }));
    await keep("fork_document", call("fork_document", OWNER, { id: "plan", title: "Plan, forked", folder: "plans" }));
    await keep("update_document", call("update_document", OWNER, { id: "loose", baseVersion: "v1", content: "# Loose notes\n\nCut over in one weekend.\n" }));

    // A draft: a suggestion accepted into it, then published.
    const suggested = await call("suggest_edit", ANA, { id: "anas", exact: "Shared with the owner.", replacement: "Shared with the owner, who edits it." });
    await call("accept_suggestion", ANA, { id: "anas", threadId: suggested.threadId });
    await keep("commit_draft, a draft", call("commit_draft", ANA, { id: "anas" }));

    // A template's copy, published for the first time.
    const template = await call("publish_document", OWNER, { title: "Invoice", id: "invoice", kind: "template", content: "# Invoice\n\n[Client]\n" });
    assert.equal(template.docId, "invoice");
    await call("publish_document", OWNER, { title: "INV-1", id: "inv-1", template: "invoice", folder: "plans" });
    await keep("commit_draft, a template's copy", call("commit_draft", OWNER, { id: "inv-1" }));

    // And the reads again, after every write.
    await keep("get_document loose, after its move and update", call("get_document", OWNER, { id: "loose" }));
    await keep("get_folder team, after the moves", call("get_folder", OWNER, { id: "team" }));
    await keep("list_documents, after every write", call("list_documents", OWNER, {}));

    return normalised(out, swaps);
  });
}

test("every agent tool answers for an item outside sync exactly as it did before agents learnt of sync (O4)", async () => {
  const got = await answers();
  if (process.env.O4_WRITE === "1") writeFileSync(FIXTURE, `${JSON.stringify(got, null, 2)}\n`);
  const want = JSON.parse(readFileSync(FIXTURE, "utf8"));
  assert.deepEqual(Object.keys(got), Object.keys(want), "the same answers, in the same order");
  for (const label of Object.keys(want)) {
    // As JSON text, so a key that moved is a change too: an agent reads the answer in key order.
    assert.equal(JSON.stringify(got[label]), JSON.stringify(want[label]), label);
  }
});

test("the fixture holds no sync field anywhere, so it pins answers outside sync", () => {
  const text = readFileSync(FIXTURE, "utf8");
  for (const key of ['"github"', '"fileName"', '"sync"']) assert.ok(!text.includes(key), `the fixture names ${key}`);
});
