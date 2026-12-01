// SPDX-License-Identifier: Apache-2.0
// Which document a /d/ address names, worked out before the viewer mounts: its docId, its address now, and what was learned on the way (SPEC §2, §4, ADR 0048).

import { useCallback, useEffect, useRef, useState } from "react";
import { addressOf } from "../address";
import { findMyDocByAddress, getPublicDoc, watchDoc } from "../firestore";
import { unlockDoc } from "../visibility";
import { mirrorIsCurrent, type Arrival } from "./useDocument";
import type { DocMeta, PublicDoc } from "../types";

/**
 * An address may be a document's id, the address its owner gave it, or one it
 * had before. The viewer works on the id alone, so the route value is turned
 * into one first, the cheapest way that can answer for this reader:
 *
 *   1. `docs/{value}`, read directly. Every link inside the app names an id,
 *      and a member reading by id pays nothing more: the viewer's own listener
 *      on the same record attaches to this one while it is still open.
 *   2. Signed in, the reader's own documents whose address is the value.
 *   3. For anyone else, or an old address: the public mirror by id, and then
 *      `POST /unlock`, which also takes an address and answers only someone who
 *      may read the document now. A key holder asks it at once, as the viewer
 *      always has (useDocument says why).
 *
 * Whatever the viewer would only ask again is handed on as an `Arrival`, so a
 * reader who is not a member costs no more round trips than before. Nothing
 * found is "Not here", as an absent id always was.
 */

/** Who is asking. */
export interface RouteAccess {
  /** `?k=`, or "". */
  k: string;
  /** A signed-in, admitted account, or null. */
  uid: string | null;
  emailLower: string | null;
  /** False until auth has decided who is asking. */
  settled: boolean;
}

export interface Found {
  docId: string;
  /** Its address now. */
  address: string;
  /** Every route value known to name it: what was asked, its id, its addresses. */
  names: string[];
  /** For the viewer's first mount only. */
  arrival?: Arrival;
}

export type Resolved = { state: "resolving" } | { state: "absent" } | ({ state: "found" } & Found);

type Hit = Omit<Found, "names">;

/** A projection, as opposed to the bare `{ docId, address }` /unlock gives a member at an old address. */
function projectionOf(answer: PublicDoc | null): PublicDoc | null {
  return answer && typeof answer.currentVersion === "string" ? answer : null;
}

/** What an /unlock answer says: which document, at what address, and what it showed this reader. */
function fromUnlock(answer: PublicDoc, value: string, base: Omit<Arrival, "reader">): Hit {
  const docId = answer.docId || value;
  return {
    docId,
    address: addressOf({ docId, address: answer.address }),
    arrival: { ...base, denied: base.denied && docId === value, reader: Promise.resolve(projectionOf(answer)) },
  };
}

/** The first of these to find it, or null once none has. */
function firstHit(tries: Promise<Hit | null>[]): Promise<Hit | null> {
  return new Promise((resolve) => {
    let left = tries.length;
    if (left === 0) resolve(null);
    const miss = () => {
      left -= 1;
      if (left === 0) resolve(null);
    };
    for (const attempt of tries) attempt.then((hit) => (hit ? resolve(hit) : miss()), miss);
  });
}

export function useResolvedAddress(
  value: string,
  access: RouteAccess,
): { resolved: Resolved; moveTo: (address: string) => void; dropArrival: () => void } {
  const { k, uid, emailLower, settled } = access;
  const who = uid ?? "";
  const [found, setFound] = useState<Found | null>(null);
  const [absent, setAbsent] = useState<{ value: string; for: string } | null>(null);
  const known = found?.names.includes(value) ? found : null;
  const missing = !known && absent?.value === value && absent.for === who;
  // Read inside the effect without being a reason to run it again: an answer
  // must not close the listener the viewer is about to share.
  const settledFor = useRef({ known, missing });
  settledFor.current = { known, missing };
  // A key holder's unlock, asked once per address, key and reader, however
  // often the rest is asked again while auth decides.
  const keyed = useRef<{ for: string; answer: Promise<PublicDoc | null> } | null>(null);

  useEffect(() => {
    if (settledFor.current.known || settledFor.current.missing) return;
    let live = true;
    const settle = (hit: Hit) => {
      if (!live) return;
      setFound((prev) => (prev?.names.includes(value) ? prev : { ...hit, names: [...new Set([value, hit.docId, hit.address])] }));
    };

    let unlocked: Promise<PublicDoc | null> | null = null;
    if (k) {
      const id = `${value}\n${k}\n${who}`;
      if (keyed.current?.for !== id) keyed.current = { for: id, answer: unlockDoc(value, k).catch(() => null) };
      unlocked = keyed.current.answer;
      void unlocked.then((answer) => {
        if (answer) settle(fromUnlock(answer, value, { for: who, k, denied: false }));
      });
    }
    if (!settled) {
      return () => {
        live = false;
      };
    }

    let stop = () => {};
    const record = new Promise<DocMeta | null>((resolve) => {
      stop = watchDoc(value, resolve, () => resolve(null));
    });
    void (async () => {
      const meta = await record;
      if (!live) return;
      const reader = unlocked ? { reader: unlocked.then(projectionOf) } : {};
      if (meta) {
        settle({ docId: meta.docId, address: addressOf(meta), arrival: { for: who, k, denied: false, ...reader } });
        return;
      }
      const tries: Promise<Hit | null>[] = [];
      if (uid && emailLower) {
        tries.push(
          findMyDocByAddress(emailLower, value).then(
            (mine) => mine && { docId: mine.docId, address: addressOf(mine), arrival: { for: who, k, denied: false, ...reader } },
            () => null,
          ),
        );
      }
      // Whether the mirror's refresh already asked /unlock by this id, and was refused.
      let refreshed = false;
      if (unlocked) {
        tries.push(unlocked.then((answer) => answer && fromUnlock(answer, value, { for: who, k, denied: true })));
      } else {
        tries.push(
          getPublicDoc(value)
            .catch(() => null)
            .then(async (mirror) => {
              if (!mirror) return null;
              let projection: PublicDoc | null = mirror;
              if (!mirrorIsCurrent(mirror)) {
                refreshed = true;
                projection = projectionOf(await unlockDoc(value, null).catch(() => null));
              }
              return projection && {
                docId: value,
                address: addressOf({ docId: value, address: projection.address }),
                arrival: { for: who, k: "", denied: true, reader: Promise.resolve(projection) },
              };
            }),
        );
      }
      const hit = await firstHit(tries);
      if (!live) return;
      if (hit) {
        settle(hit);
        return;
      }
      if (!unlocked && !refreshed) {
        const answer = await unlockDoc(value, null).catch(() => null);
        if (!live) return;
        if (answer) {
          settle(fromUnlock(answer, value, { for: who, k: "", denied: true }));
          return;
        }
      }
      setAbsent({ value, for: who });
    })();

    return () => {
      live = false;
      stop();
    };
  }, [value, k, who, uid, emailLower, settled]);

  /** The document is at another address now: the bar follows. */
  const moveTo = useCallback((address: string) => {
    setFound((prev) =>
      prev && prev.address !== address
        ? { ...prev, address, names: prev.names.includes(address) ? prev.names : [...prev.names, address] }
        : prev,
    );
  }, []);

  /** Once the viewer has taken it: a later mount, for another version, asks for itself. */
  const dropArrival = useCallback(() => {
    setFound((prev) => (prev?.arrival ? { ...prev, arrival: undefined } : prev));
  }, []);

  const resolved: Resolved = known ? { state: "found", ...known } : missing ? { state: "absent" } : { state: "resolving" };
  return { resolved, moveTo, dropArrival };
}

/**
 * A member's record is live: when its address changes, from Rename here or
 * in another tab, the bar follows. Said only when it changes, so a record
 * a moment behind a save cannot send the bar back.
 */
export function useFollowAddress(
  record: { docId: string; address?: string } | null,
  onAddress?: (address: string) => void,
): void {
  const live = record ? addressOf(record) : null;
  useEffect(() => {
    if (live) onAddress?.(live);
  }, [live, onAddress]);
}
