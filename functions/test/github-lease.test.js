// SPDX-License-Identifier: Apache-2.0
// The reconciler's lease: only the attempt whose holder and run it names keeps it, hands it over or lets it go (SPEC §27).

const { test } = require("node:test");
const assert = require("node:assert/strict");
const { Timestamp } = require("firebase-admin/firestore");
const { fakeFirestore } = require("./fakes.js");
const { connectionId } = require("../lib/lib/github/ids.js");

/** Required when a test runs, so a missing module fails the tests that use it and not the whole file. */
const lease = () => require("../lib/lib/github/lease.js");

const C = connectionId(101, "main");
const CONN = `githubConnections/${C}`;
const T = 1_700_000_000_000;
const TERM = 10 * 60 * 1000;
const live = (holder, run) => ({ holder, run, until: Timestamp.fromMillis(T + 5 * 60_000) });

/** A connection holding `held` (or no lease), and this attempt: holder `e1`, run `mine`. */
function world(held, extra = {}) {
  const { db, store } = fakeFirestore({ [CONN]: { repoId: 101, branch: "main", state: "active", ...(held ? { lease: held } : {}), ...extra } });
  const p = { db, connId: C, holder: "e1", run: "mine", now: () => T, leaseMs: TERM };
  return { db, store, p, conn: () => store.get(CONN), kicks: () => [...store.keys()].filter((k) => k.startsWith("githubKicks/")) };
}
const leaseText = (w) => JSON.stringify(w.conn().lease);

test("loopOrRelease never loops on, nor lets go of, a lease its holder holds in another run", async () => {
  const { loopOrRelease } = lease();
  // Another attempt for the same event holds it: its dirty is that attempt's to loop on.
  const other = world(live("e1", "other"), { dirty: true });
  const before = leaseText(other);
  assert.equal(await loopOrRelease(other.p), "released", "this run stops: the lease is not its own");
  assert.equal(leaseText(other), before, "the other run's lease is untouched");
  assert.equal(other.conn().dirty, true, "and so is the dirty it will loop on");

  // Its own: dirty loops again, for longer, and clears dirty; clean lets it go.
  const dirty = world(live("e1", "mine"), { dirty: true });
  assert.equal(await loopOrRelease(dirty.p), "again");
  assert.equal(dirty.conn().dirty, undefined);
  assert.equal(dirty.conn().lease.until.toMillis(), T + TERM, "kept for another term");
  const clean = world(live("e1", "mine"));
  assert.equal(await loopOrRelease(clean.p), "released");
  assert.equal(clean.conn().lease, undefined);
});

test("handOver writes its continuation but never lets go of a lease its holder holds in another run", async () => {
  const { handOver } = lease();
  const other = world(live("e1", "other"));
  const before = leaseText(other);
  await handOver(other.p, 2);
  assert.equal(other.kicks().length, 1, "the continuation is written");
  assert.deepEqual((({ conn, source, type }) => ({ conn, source, type }))(other.store.get(other.kicks()[0])), { conn: C, source: "continue", type: "continue" });
  assert.equal(leaseText(other), before, "the other run's lease is untouched");

  const mine = world(live("e1", "mine"));
  await handOver(mine.p, 2);
  assert.equal(mine.kicks().length, 1);
  assert.equal(mine.conn().lease, undefined, "its own is let go with the hand-over");
});

test("release lets go only of this run's own lease, never one its holder holds in another run", async () => {
  const { release } = lease();
  const other = world(live("e1", "other"));
  const before = leaseText(other);
  await release(other.p);
  assert.equal(leaseText(other), before, "the other run's lease is untouched");

  const someone = world(live("e2", "mine"));
  const theirs = leaseText(someone);
  await release(someone.p);
  assert.equal(leaseText(someone), theirs, "another holder's lease is untouched");

  const mine = world(live("e1", "mine"));
  await release(mine.p);
  assert.equal(mine.conn().lease, undefined);

  // A connection that is gone has nothing to let go.
  const gone = world(null);
  gone.store.delete(CONN);
  await release(gone.p);
  assert.equal(gone.conn(), undefined);
});

test("stillOurs answers whether this run holds the lease, and extends it only when it does", async () => {
  const { stillOurs } = lease();
  const mine = world(live("e1", "mine"));
  assert.equal(await stillOurs(mine.db, C, mine.p), true);
  assert.equal(mine.conn().lease.until.toMillis(), T + TERM, "extended to a full term from now");
  assert.deepEqual([mine.conn().lease.holder, mine.conn().lease.run], ["e1", "mine"]);

  // Past its term but still naming this run: nothing took it, so it is still this run's, and the extension says so.
  const lapsed = world({ holder: "e1", run: "mine", until: Timestamp.fromMillis(T - 1) });
  assert.equal(await stillOurs(lapsed.db, C, lapsed.p), true);
  assert.equal(lapsed.conn().lease.until.toMillis(), T + TERM);

  for (const [label, held] of [["the same holder's other run", live("e1", "other")], ["another holder", live("e2", "mine")]]) {
    const w = world(held);
    const before = leaseText(w);
    assert.equal(await stillOurs(w.db, C, w.p), false, label);
    assert.equal(leaseText(w), before, `${label}: untouched`);
  }
  const none = world(null);
  assert.equal(await stillOurs(none.db, C, none.p), false, "no lease");
  assert.equal(none.conn().lease, undefined, "and none is taken");
  const gone = world(null);
  gone.store.delete(CONN);
  assert.equal(await stillOurs(gone.db, C, gone.p), false, "no connection");
  assert.equal(gone.conn(), undefined);
});

test("takeLease takes a free or expired lease, holds its own, and tells another holder's from another run's", async () => {
  const { takeLease, LeaseHeldElsewhere } = lease();
  const free = world(null, { dirty: true });
  assert.equal(await takeLease(free.p), "taken");
  assert.deepEqual([free.conn().lease.holder, free.conn().lease.run, free.conn().lease.until.toMillis()], ["e1", "mine", T + TERM]);
  assert.equal(free.conn().dirty, undefined, "this pass is the loop a kick asked for");

  const expired = world({ holder: "e2", run: "x", until: Timestamp.fromMillis(T - 1) });
  assert.equal(await takeLease(expired.p), "taken");

  // Live and its own: held already, and taken again for a full term from now.
  const own = world(live("e1", "mine"));
  assert.equal(await takeLease(own.p), "taken");
  assert.deepEqual([own.conn().lease.holder, own.conn().lease.run, own.conn().lease.until.toMillis()], ["e1", "mine", T + TERM], "extended");

  const busy = world(live("e2", "x"));
  assert.equal(await takeLease(busy.p), "busy");
  assert.equal(busy.conn().dirty, true);
  assert.equal(busy.conn().lease.holder, "e2");

  const elsewhere = world(live("e1", "other"));
  const before = leaseText(elsewhere);
  await assert.rejects(takeLease(elsewhere.p), (e) => e instanceof LeaseHeldElsewhere);
  assert.equal(leaseText(elsewhere), before);
});
