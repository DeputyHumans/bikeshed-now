// SPDX-License-Identifier: Apache-2.0
// Who may do what to a team, and what a team knows about the people in it (SPEC §18).
const test = require("node:test");
const assert = require("node:assert/strict");
const { fakeFirestore, withFakeAdmin, invoke } = require("./fakes.js");
const { manageTeam, manageTeamMembers } = require("../lib/index.js");
const { peopleAfter, teamPeople, MAX_TEAM_ADD } = require("../lib/lib/teams.js");

const OWNER = "owner@example.com", ADMIN = "admin@example.com", MEMBER = "member@example.com", STRANGER = "stranger@example.com";
const sessions = Object.fromEntries(
  [["o", OWNER], ["a", ADMIN], ["m", MEMBER], ["s", STRANGER]].map(([uid, email]) => [uid, { uid, email, email_verified: true }]),
);
const as = (who) => ({ cookie: `__session=${who}` });

/** A team with everybody arrived but the plain member, who was only added. */
const team = (over = {}) => ({
  teamId: "t", name: "Design", ownerEmail: OWNER,
  admins: [ADMIN, OWNER], members: [ADMIN, MEMBER, OWNER],
  people: [{ email: ADMIN, uid: "a" }, { email: MEMBER, uid: null }, { email: OWNER, uid: "o" }],
  ...over,
});
const DOC = { ownerUid: "o", ownerEmail: OWNER, visibility: "private", folderId: null, viewers: ["team:t"], suggesters: [], editors: [], approvers: [], members: [ADMIN, MEMBER, OWNER], editorMembers: [OWNER], suggesterMembers: [OWNER], approverMembers: [OWNER] };

async function run(rows, fn) {
  const { db, store } = fakeFirestore(rows);
  const sent = [];
  require("../lib/email/notify.js").sendInvitations = async (from, targets, subject) => void sent.push({ from, to: targets.map((t) => t.email), subject });
  await withFakeAdmin({ db, sessions }, () => fn({
    team: (who, body) => invoke(manageTeam, { headers: as(who), body: { teamId: "t", ...body } }),
    members: (who, body) => invoke(manageTeamMembers, { headers: as(who), body: { teamId: "t", ...body } }),
    store, sent,
  }));
}

test("a new team knows its owner has been here", async () => {
  await run({}, async ({ team: call, store }) => {
    const made = await call("o", { op: "create", name: "Design" });
    assert.equal(made.status, 200);
    const record = [...store.entries()].find(([path]) => path.startsWith("teams/"))[1];
    assert.deepEqual(record.people, [{ email: OWNER, uid: "o" }]);
  });
});

test("a member agrees to the team's scripts for themselves only, and takes it back", async () => {
  await run({ "teams/t": team({ scripts: [ADMIN] }) }, async ({ team: call, store }) => {
    assert.equal((await call("m", { op: "scripts", agree: true, email: OWNER })).status, 200);
    assert.deepEqual(store.get("teams/t").scripts, [ADMIN, MEMBER], "their own address, whatever they sent");
    assert.equal((await call("s", { op: "scripts", agree: true })).status, 403, "nobody outside the team");
    assert.equal((await call("m", { op: "scripts" })).status, 400, "and never by leaving it out");
    assert.deepEqual(store.get("teams/t").scripts, [ADMIN, MEMBER]);
    assert.equal((await call("m", { op: "scripts", agree: false })).status, 200);
    assert.deepEqual(store.get("teams/t").scripts, [ADMIN]);
  });
});

test("a token cannot agree to scripts for its person, and can take it back", async () => {
  const { fakeToken } = require("./fakes.js");
  for (const channel of ["cli", "mcp", "api"]) {
    const token = fakeToken({ uid: "m", email: MEMBER, channel });
    const { db, store } = fakeFirestore({ "teams/t": team({ scripts: [ADMIN] }), [token.path]: token.record });
    const users = { m: { uid: "m", email: MEMBER, emailVerified: true, disabled: false } };
    const say = (agree) => withFakeAdmin({ db, sessions, users }, () =>
      invoke(manageTeam, { headers: { authorization: `Bearer ${token.bearer}` }, body: { teamId: "t", op: "scripts", agree } }));
    assert.equal((await say(true)).status, 403, channel);
    assert.deepEqual(store.get("teams/t").scripts, [ADMIN], channel);
    store.set("teams/t", { ...store.get("teams/t"), scripts: [ADMIN, MEMBER] });
    assert.equal((await say(false)).status, 200, channel);
    assert.deepEqual(store.get("teams/t").scripts, [ADMIN], channel);
  }
});

test("leaving, or being taken out, ends the agreement, so being added again asks again", async () => {
  for (const out of [(c) => c("m", { leave: true }), (c) => c("o", { remove: [MEMBER] })]) {
    await run({ "teams/t": team({ scripts: [ADMIN, MEMBER] }) }, async ({ members, store }) => {
      assert.equal((await out(members)).status, 200);
      assert.deepEqual(store.get("teams/t").scripts, [ADMIN]);
      assert.equal((await members("o", { add: [MEMBER] })).status, 200);
      assert.deepEqual(store.get("teams/t").scripts, [ADMIN]);
    });
  }
});

test("only the owner deletes a team; an admin still renames it", async () => {
  await run({ "teams/t": team() }, async ({ team: call, store }) => {
    assert.equal((await call("a", { op: "delete" })).status, 403);
    assert.ok(store.get("teams/t"), "an admin's delete leaves the team");
    assert.equal((await call("a", { op: "rename", name: "Design crew" })).status, 200);
    assert.equal(store.get("teams/t").name, "Design crew");
    assert.equal((await call("o", { op: "delete" })).status, 200);
    assert.equal(store.get("teams/t"), undefined);
  });
});

test("arriving fills in the caller's own entry, and nobody else's", async () => {
  await run({ "teams/t": team() }, async ({ team: call, store }) => {
    assert.equal((await call("m", { op: "arrive", email: OWNER, uid: "forged" })).status, 200);
    assert.deepEqual(store.get("teams/t").people, [{ email: ADMIN, uid: "a" }, { email: MEMBER, uid: "m" }, { email: OWNER, uid: "o" }]);
    assert.equal((await call("s", { op: "arrive" })).status, 403, "somebody not in the team never enters its list");
    assert.equal(store.get("teams/t").people.length, 3);
  });
});

test("a member from before the list existed gets an entry when they arrive, and no other entry appears", async () => {
  const before = team();
  delete before.people;
  await run({ "teams/t": before }, async ({ team: call, store }) => {
    assert.equal((await call("m", { op: "arrive" })).status, 200);
    assert.deepEqual(store.get("teams/t").people, [{ email: MEMBER, uid: "m" }]);
  });
});

test("the owner hands the team to a member who has been here, and stays on as an admin", async () => {
  await run({ "teams/t": team() }, async ({ team: call, store }) => {
    assert.equal((await call("a", { op: "handover", to: ADMIN })).status, 403, "an admin cannot take it");
    const outside = await call("o", { op: "handover", to: STRANGER });
    assert.equal(outside.status, 409, "not to somebody outside it");
    assert.match(JSON.stringify(outside.body), /is not in this team/);
    const early = await call("o", { op: "handover", to: MEMBER });
    assert.equal(early.status, 409, "not to somebody who has never opened Bikeshed");
    assert.match(JSON.stringify(early.body), /has to open Bikeshed/);
    assert.equal(store.get("teams/t").ownerEmail, OWNER);

    await call("m", { op: "arrive" });
    assert.equal((await call("o", { op: "handover", to: MEMBER })).status, 200);
    const after = store.get("teams/t");
    assert.equal(after.ownerEmail, MEMBER);
    assert.deepEqual(after.admins, [ADMIN, MEMBER, OWNER]);
    // A second try, as after a lost answer, is told it worked.
    assert.equal((await call("o", { op: "handover", to: MEMBER })).status, 200);
    assert.equal((await call("o", { op: "delete" })).status, 403, "the old owner no longer deletes it");
  });
});

test("any member but the owner leaves, losing what the team gave them", async () => {
  await run({ "teams/t": team(), "docs/d": DOC }, async ({ members: call, store }) => {
    const refused = await call("o", { leave: true });
    assert.equal(refused.status, 409);
    assert.match(JSON.stringify(refused.body), /Hand it over/);
    assert.equal((await call("s", { leave: true })).status, 403);

    // A plain member may not change anybody else, whatever rides along with leaving.
    assert.equal((await call("m", { remove: [ADMIN] })).status, 403);
    assert.equal((await call("m", { leave: true, remove: [ADMIN], add: [STRANGER], admin: { email: MEMBER, isAdmin: true } })).status, 200);
    const after = store.get("teams/t");
    assert.deepEqual(after.members, [ADMIN, OWNER]);
    assert.deepEqual(after.admins, [ADMIN, OWNER]);
    assert.deepEqual(after.people.map((p) => p.email), [ADMIN, OWNER]);
    assert.deepEqual(store.get("docs/d").members, [ADMIN, OWNER], "the team's document closes to them");
  });
});

test("somebody added has not been here yet, and being added again starts over", async () => {
  await run({ "teams/t": team() }, async ({ members, team: call, store, sent }) => {
    await call("m", { op: "arrive" });
    assert.equal((await members("a", { remove: [MEMBER] })).status, 200);
    assert.equal((await members("a", { add: [MEMBER, STRANGER] })).status, 200);
    assert.deepEqual(store.get("teams/t").people, [
      { email: ADMIN, uid: "a" }, { email: MEMBER, uid: null }, { email: OWNER, uid: "o" }, { email: STRANGER, uid: null },
    ]);
    assert.equal(sent.length, 1);
    assert.match(sent[0].subject.url, /\/teams\/t$/, "the email opens the team's page");
  });
});

test("one call adds a bounded number of people", async () => {
  await run({ "teams/t": team() }, async ({ members, store }) => {
    const many = Array.from({ length: MAX_TEAM_ADD + 1 }, (_, i) => `p${i}@example.com`);
    assert.equal((await members("o", { add: many })).status, 400);
    assert.equal(store.get("teams/t").members.length, 3);
    assert.equal((await members("o", { add: many.slice(1) })).status, 200);
  });
});

test("the list keeps each address once, a known uid over none, and only members", () => {
  assert.deepEqual(teamPeople([{ email: "A@x.com", uid: null }, { email: "a@x.com", uid: "1" }, { uid: "2" }, null, { email: "b@x.com", uid: 7 }]), [
    { email: "a@x.com", uid: "1" }, { email: "b@x.com", uid: null },
  ]);
  assert.deepEqual(peopleAfter(undefined, { before: ["a@x.com"], members: ["a@x.com", "b@x.com"] }), [{ email: "b@x.com", uid: null }], "nothing is claimed about somebody who was already there");
});
