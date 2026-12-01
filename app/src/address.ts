// SPDX-License-Identifier: Apache-2.0
// A document's address: the one it is reached at now, how one is written, and the calls that check, change and retire one (SPEC §2, §4, §13, ADR 0048).

import { ApiError, ConflictError, post } from "./api";

/**
 * A document has an id that never changes and an address its owner may
 * change. Until the owner does, the address is the id. Links inside the app
 * keep the id, which always resolves first; what is copied or sent out names
 * the address (ADR 0048).
 */

/** The address a document is reached at now: the one its owner gave it, or its id. */
export function addressOf(item: { docId: string; address?: string | null }): string {
  return item.address || item.docId;
}

/** A title as an id: `slugify` in functions/src/lib/folders.ts, to the character. */
export function slugify(name: string): string {
  const base = String(name)
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return base || "untitled";
}

/** Whether an address is written as one may be: `isValidDocId` in functions/src/lib/folders.ts. */
export function isValidAddress(value: string): boolean {
  return value.length <= 60 && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(value);
}

/** The address a title suggests: `slugify`'s, less a hyphen its cut at 60 characters can leave at the end. */
export function suggestAddress(title: string): string {
  return slugify(title).replace(/-+$/, "") || "untitled";
}

/** How an address must be written, in the words a refused one is told. */
export const ADDRESS_RULE = "Lowercase letters, digits and single hyphens";

/** Said to anyone else who may rename a document. */
export const OWNER_ONLY = "Only its owner can change the address.";

/** What `POST /address` says of a candidate. */
export type AddressStatus = "available" | "taken" | "yours" | "reserved" | "invalid";

export interface AddressCheck {
  status: AddressStatus;
  /** With `yours`: an old address of its own that no longer reaches it. */
  retired?: boolean;
  /** A free address close to the candidate. */
  suggestion?: string;
}

/** A document's address now, and every other it has had. */
export interface AddressBook {
  /** The current one, or the docId when it has none. */
  address: string;
  /** Never the docId itself. */
  aliases: { address: string; retired: boolean }[];
}

/** A status in the words the dialogs say it. */
export function addressWords(check: AddressCheck): string {
  switch (check.status) {
    case "available":
      return "Available";
    case "taken":
      return "Taken";
    case "yours":
      return check.retired ? "Retired, one of its own" : "One of its own";
    case "reserved":
      return "Reserved";
    case "invalid":
      return ADDRESS_RULE;
  }
}

/** Whether a document may go to an address with this status. */
export function addressFree(check: AddressCheck): boolean {
  return check.status === "available" || check.status === "yours";
}

/**
 * Is this address free, or one of document `id`'s own? Signed in, and counted
 * against the account's checks for the day: past them, a 429.
 */
export function checkAddress(candidate: string, id?: string): Promise<AddressCheck> {
  return post<AddressCheck>("/address", id ? { candidate, id } : { candidate }, { forbidden: OWNER_ONLY });
}

/** The owner's list of a document's addresses. Not counted. */
export function listAddresses(id: string): Promise<AddressBook> {
  return post<AddressBook>("/address", { id }, { forbidden: OWNER_ONLY });
}

/**
 * Move a document to an address: free, one of its own, or its id. `kind` is
 * what every `POST /organize` body names.
 */
export function changeAddress(id: string, address: string): Promise<AddressBook> {
  return post<AddressBook>("/organize", { kind: "doc", op: "address", id, address }, { forbidden: OWNER_ONLY });
}

/** Stop an old address reaching it. It stays the document's, so nobody else can take it. */
export function retireAddress(id: string, retire: string): Promise<AddressBook> {
  return post<AddressBook>("/organize", { kind: "doc", op: "address", id, retire }, { forbidden: OWNER_ONLY });
}

/** A 409 saying the address is somebody else's, not a frozen document's 409. */
export function isTaken(error: unknown): boolean {
  return error instanceof ConflictError && error.detail.error === "taken";
}

/** The account has used its checks for the day. */
export function isOverBudget(error: unknown): boolean {
  return error instanceof ApiError && error.status === 429;
}
