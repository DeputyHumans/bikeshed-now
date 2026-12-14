// SPDX-License-Identifier: Apache-2.0
// The document ids of GitHub sync's records: a connection, a claimed repository path and a kick (SPEC §27).

/**
 * Each id is the hex SHA-256 of its parts, one to a line. A branch is often
 * `release/1.0` and a path `docs/handbook`, and a slash cannot be part of a
 * Firestore document id, so the parts are never joined into one. The line
 * break cannot be forged: a repository id is a number, a branch name holds no
 * control character (git refuses one), and the path is last.
 *
 * The parts are kept on each record as fields (`repoId`, `branch`, `path`,
 * `conn`), so a query or the nesting check reads fields and never takes an id
 * apart. A connection id is also every marker's `conn`, so whoever can read a
 * synced item sees only this opaque value, not the repository or the branch.
 * It is stored, so it never changes: `github-ids.test.js` pins it by value.
 */

import { createHash } from "node:crypto";

const hashOf = (...parts: string[]): string => createHash("sha256").update(parts.join("\n"), "utf8").digest("hex");

/** One repository and branch: the `githubConnections` id, and the marker's `conn`. */
export function connectionId(repoId: number | string, branch: string): string {
  return hashOf(String(repoId), branch);
}

/** The claim that keeps two mappings off one repository path: the `githubPaths` id. */
export function pathId(repoId: number | string, branch: string, path: string): string {
  return hashOf(String(repoId), branch, path);
}

/** One kick per event and connection, so a redelivered event names the same record. */
export function kickId(eventId: string, conn: string): string {
  return hashOf(eventId, conn);
}
