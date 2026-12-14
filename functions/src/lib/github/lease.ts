// SPDX-License-Identifier: Apache-2.0
// The lease a reconciler pass holds on its connection: taking it, keeping it, handing it over and letting it go (SPEC §27).

/**
 * One pass runs per connection at a time (lib/github/reconcile.ts), and the
 * lease on the connection's record says which: `{ holder, run, until }`. The
 * holder is the kick event's id, which a retry keeps, and the run is each
 * attempt's own, so only the run tells an attempt from its retry. Every
 * helper here reads the lease in the transaction that changes it, and only
 * the attempt whose holder and run it names keeps it, hands it over or lets
 * it go.
 */

import type { DocumentReference, Firestore } from "firebase-admin/firestore";
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { kickRecord } from "./kicks";

/** How long a pass holds its connection. */
export const LEASE_MS = 10 * 60 * 1000;

const DELETE = FieldValue.delete();

export const connectionRef = (db: Firestore, connId: string): DocumentReference => db.collection("githubConnections").doc(connId);

/** Who an attempt is, and the clock and term it holds a lease by. */
export interface LeaseRun {
  holder: string;
  /** This attempt's own id, in the lease beside the holder: a retry keeps its holder, so only this tells two attempts apart, and names each one's continuation. */
  run: string;
  now: () => number;
  leaseMs: number;
}

/** An attempt on its connection. */
export interface LeasePass extends LeaseRun {
  db: Firestore;
  connId: string;
}

/** Is this lease this attempt's own: the same holder and the same run. */
export const ours = (p: LeaseRun, lease: unknown): boolean => {
  const l = lease as { holder?: unknown; run?: unknown } | null | undefined;
  return !!l && l.holder === p.holder && l.run === p.run;
};
export const leaseOf = (p: LeaseRun) => ({ holder: p.holder, run: p.run, until: Timestamp.fromMillis(p.now() + p.leaseMs) });

/**
 * Another attempt for the same event holds the lease: a second delivery of the
 * event, or an instance that timed out still running beside its retry. Thrown,
 * so the platform delivers again with backoff, and the retry takes the lease
 * once it is let go or has expired; the lease outlasts the trigger's timeout,
 * so a killed instance can never hold it longer.
 */
export class LeaseHeldElsewhere extends Error {
  constructor() {
    super("another attempt for this event holds the connection's lease");
    this.name = "LeaseHeldElsewhere";
  }
}

export const untilOf = (lease: unknown): number => {
  const until = (lease as { until?: { toMillis?: () => number } } | null | undefined)?.until;
  return typeof until?.toMillis === "function" ? until.toMillis() : 0;
};

/**
 * The lease is `{ holder, run, until }`: the holder is the event's id, the run
 * this attempt's own. Free or expired, it is taken, and taking it clears
 * `dirty`: this pass is the loop a kick asked for. Live and this run's, it is
 * held already. Live and the same holder's in another run, it is another
 * attempt for this event, still running: `LeaseHeldElsewhere` is thrown, for a
 * retry. Live and another holder's, `dirty` is left for that pass to loop on.
 */
export async function takeLease(p: LeasePass): Promise<"taken" | "busy" | "gone"> {
  const ref = connectionRef(p.db, p.connId);
  return p.db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) return "gone";
    const data = snap.data() ?? {};
    const lease = data.lease as { holder?: unknown; run?: unknown } | undefined;
    if (lease && untilOf(lease) > p.now() && !ours(p, lease)) {
      if (lease.holder === p.holder) throw new LeaseHeldElsewhere();
      if (data.dirty !== true) tx.update(ref, { dirty: true });
      return "busy";
    }
    tx.update(ref, { lease: leaseOf(p), dirty: DELETE });
    return "taken";
  });
}

/**
 * After a loop: when a kick came meanwhile, keep the lease, for longer, and
 * loop again; otherwise let it go. Both in one transaction, so a kick either
 * sees the lease and sets `dirty` before this reads it, or finds it gone and
 * runs a pass of its own.
 */
export async function loopOrRelease(p: LeasePass): Promise<"again" | "released"> {
  const ref = connectionRef(p.db, p.connId);
  return p.db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) return "released";
    const data = snap.data() ?? {};
    if (!ours(p, data.lease)) return "released";
    if (data.dirty) {
      tx.update(ref, { dirty: DELETE, lease: leaseOf(p) });
      return "again";
    }
    tx.update(ref, { lease: DELETE });
    return "released";
  });
}

/** Out of time: a continuation kick, unique to this pass, and the lease let go, in one transaction, so the next pass never finds it held. */
export async function handOver(p: LeasePass, loops: number): Promise<void> {
  const ref = connectionRef(p.db, p.connId);
  await p.db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) return;
    const data = snap.data() ?? {};
    const next = kickRecord(p.db, `continue:${p.holder}:${p.run}:${loops}`, {
      conn: p.connId, source: "continue", ref: String(data.repoId ?? ""), type: "continue", at: Timestamp.now(),
    });
    tx.create(next.ref, next.data);
    if (ours(p, data.lease)) tx.update(ref, { lease: DELETE });
  });
}

/** Let the lease go if this pass still holds it: after a failure, so the retry need not wait ten minutes. */
export async function release(p: LeasePass): Promise<void> {
  const ref = connectionRef(p.db, p.connId);
  await p.db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (snap.exists && ours(p, snap.data()?.lease)) tx.update(ref, { lease: DELETE });
  });
}

/**
 * Does this attempt still hold the lease? Asked just before a step that must
 * not be taken twice at once, such as moving a branch. When it does, the lease
 * is extended to a full term from now in the same transaction, so the step
 * that follows has the time. A lease past `until` that still names this run
 * is still its own: nothing took it, and anything that did would have changed
 * what this transaction read. Never takes a lease it does not hold.
 */
export async function stillOurs(db: Firestore, connId: string, p: LeaseRun): Promise<boolean> {
  const ref = connectionRef(db, connId);
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists || !ours(p, snap.data()?.lease)) return false;
    tx.update(ref, { lease: leaseOf(p) });
    return true;
  });
}
