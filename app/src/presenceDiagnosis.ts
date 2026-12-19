// SPDX-License-Identifier: Apache-2.0
// Why a member's presence write was refused, told without naming anyone, until the cause is known (SPEC §16).

import { onIdTokenChanged, type User } from "firebase/auth";
import { auth } from "./firebase";

/**
 * Production logs a member's presence record refused now and then, though the
 * rules accept every record a tab can send (rules-tests). Refusals come one
 * per tab, several tabs in the same second, while those tabs renew their
 * sign-in together, which points at the credential on the database's
 * connection rather than at the record. These lines carry the facts that would
 * show it: how long the connection and the sign-in token had been in place
 * when the write went out, and whether the token had run out. Numbers and
 * words only: no address, account or document.
 *
 * Remove this module once the cause is known and fixed.
 */

let tokenChangedAt: number | null = null;
let tokenExpiresAt: number | null = null;
let watching = false;

/** Start noting when this tab's sign-in token changes. Once per page. */
export function watchSignInToken(): void {
  if (watching) return;
  watching = true;
  onIdTokenChanged(auth, (user) => {
    tokenChangedAt = Date.now();
    tokenExpiresAt = heldExpiry(user);
  });
}

/**
 * When the token the SDK holds runs out. Read from the SDK's own record, not
 * asked for: asking can refresh the token, which would change the very timing
 * being measured.
 */
function heldExpiry(user: User | null): number | null {
  const held = (user as unknown as { stsTokenManager?: { expirationTime?: unknown } } | null)
    ?.stsTokenManager?.expirationTime;
  return typeof held === "number" ? held : null;
}

/** The optional parts of a record, by name: what was sent, never what it said. */
const OPTIONAL = ["focus", "viewport", "place", "slide", "following", "composing"] as const;

export interface WriteFacts {
  sentAt: number;
  connectedAt: number;
  tokenChangedAt: number | null;
  tokenExpiresAt: number | null;
  visibility: string;
  mode: string;
  first: boolean;
  fields: string;
}

/** What was true when a write went out, kept until its answer comes back. */
export function factsAtSend(connectedAt: number, mode: string, first: boolean, payload: Record<string, unknown>): WriteFacts {
  return {
    sentAt: Date.now(),
    connectedAt,
    tokenChangedAt,
    tokenExpiresAt,
    visibility: typeof document === "undefined" ? "none" : document.visibilityState,
    mode,
    first,
    fields: OPTIONAL.filter((name) => payload[name] !== undefined).join(",") || "none",
  };
}

const ms = (value: number | null) => (value === null ? "unknown" : `${Math.round(value)}ms`);

/** One line for the first refusal of a run of them. */
export function refusedLine(facts: WriteFacts, now = Date.now()): string {
  const since = (at: number | null) => (at === null ? null : facts.sentAt - at);
  return [
    "presence: refused",
    `connected=${ms(since(facts.connectedAt))}`,
    `token=${ms(since(facts.tokenChangedAt))}`,
    `tokenLeft=${ms(facts.tokenExpiresAt === null ? null : facts.tokenExpiresAt - facts.sentAt)}`,
    `visibility=${facts.visibility}`,
    `mode=${facts.mode}`,
    `first=${facts.first ? "yes" : "no"}`,
    `fields=${facts.fields}`,
    `answered=${ms(now - facts.sentAt)}`,
  ].join(" ");
}

/** One line when a later write of the same tab goes through: how long it was missing. */
export function recoveredLine(refusedAt: number, refusals: number, now = Date.now()): string {
  return `presence: recovered after=${ms(now - refusedAt)} refused=${refusals}`;
}
