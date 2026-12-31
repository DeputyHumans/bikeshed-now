// SPDX-License-Identifier: Apache-2.0
// Global and personal trust (SPEC §6c).

import {
  deleteDoc,
  doc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  type Unsubscribe,
} from "firebase/firestore";
import { db } from "./firebase";
import { get, post } from "./api";

/**
 * Three scopes, split by WHO BEARS THE RISK.
 *
 *   GLOBAL   docs/{docId}.trusted — the bundle's JavaScript then runs
 *            same-origin for EVERY reader. A decision made on other people's
 *            behalf, so it is a superadmin's, on a document they own, and
 *            server-mediated (ADR 0021).
 *
 *   TEAM     docs/{docId}.trustedTeams — runs it for its owner, and for the
 *            members of a team who agreed, once and in the team's own record,
 *            to run what that team's owner and admins turn on. Both halves are
 *            needed, because being put in a team is somebody else's act
 *            (ADR 0066). The document's owner turns it on, for a team they own
 *            or administer.
 *
 *   PERSONAL docs/{docId}/trust/{uid} — un-sandboxes the document only in the
 *            granting user's own browser. The sole session exposed to that
 *            bundle's JavaScript is theirs, so any reader may grant it to
 *            themselves. Written directly under an own-uid rule.
 *
 * Effective trust in the viewer is any one of the three (`isEffectivelyTrusted`).
 * Personal trust never writes the global flag, so one reader's choice cannot
 * change what anybody else sees.
 */

/** Run the document's scripts for everyone. `versionId` is the one on screen: a newer one is refused, unseen. */
export function trustForEveryone(docId: string, versionId: string): Promise<{ trusted: boolean }> {
  return post<{ trusted: boolean }>(
    "/trust",
    { docId, versionId, trusted: true },
    {
      forbidden:
        "Only this deployment's administrators can run a document's code for everyone. You can still run it for yourself.",
    },
  );
}

/** Run the document's scripts for a team, or stop. `versionId` as above. */
export function setTrustedForTeam(docId: string, team: string, versionId: string, trusted: boolean): Promise<{ trusted: boolean }> {
  return post<{ trusted: boolean }>("/trust", { docId, team, versionId, trusted });
}

/** Whom this owner may run the document's scripts for. */
export interface TrustChoices {
  /** Everyone: a superadmin of this deployment, on a document they own (ADR 0021). Who they are is never sent, only this answer. */
  everyone: boolean;
  /** The teams it is shared with that they own or administer (ADR 0066). */
  teams: { teamId: string; name: string }[];
}

export async function trustChoices(docId: string): Promise<TrustChoices> {
  const answer = await get<{ canTrustForEveryone?: unknown; teams?: TrustChoices["teams"] }>("/trust", { docId });
  return { everyone: answer.canTrustForEveryone === true, teams: Array.isArray(answer.teams) ? answer.teams : [] };
}

/**
 * Live subscription to whether THIS account has personally trusted the document.
 *
 * An error resolves to `false` — stay sandboxed. Failing closed is the only
 * defensible default for a security toggle, and it is why this does not surface
 * the error: the safe state and the error state look identical on purpose.
 *
 * A grant counts only once the server has it. The frame that then loads asks
 * the server whether this reader consented (ADR 0021), and a grant still
 * pending here would load a frame the server answers locked. A withdrawal
 * counts at once: the safe direction never waits.
 */
export function watchPersonalTrust(
  docId: string,
  uid: string,
  onData: (trusted: boolean) => void,
): Unsubscribe {
  return onSnapshot(
    doc(db, "docs", docId, "trust", uid),
    { includeMetadataChanges: true },
    (snap) => {
      if (snap.exists() && snap.metadata.hasPendingWrites) return;
      onData(snap.exists());
    },
    () => onData(false),
  );
}

export async function setPersonalTrust(
  docId: string,
  uid: string,
  emailLower: string,
  trusted: boolean,
): Promise<void> {
  const ref = doc(db, "docs", docId, "trust", uid);
  if (!trusted) {
    await deleteDoc(ref);
    return;
  }
  await setDoc(ref, {
    uid,
    email: emailLower.toLowerCase(),
    trustedAt: serverTimestamp(),
  });
}
