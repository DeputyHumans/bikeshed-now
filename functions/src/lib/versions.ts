// SPDX-License-Identifier: Apache-2.0
// Version selection and the transactional boundary between current work and archives (SPEC §4, §19).

import { safeSegment } from "./http";
import type { Actor } from "./actor";

/**
 * How a version's content arrived, kept apart from who sent it and through
 * what (the version's `publishedBy`, SPEC §17). The two used to share one
 * field, `publishedVia`, which therefore could not say both: an agent's commit
 * of an edit read "mcp", a fork lost its channel, and `bikeshed publish`
 * read "upload".
 */
export type VersionOrigin = "upload" | "edit" | "fork";

/**
 * The single field the two replaced, still written for whoever reads it,
 * derived here so it can no longer disagree with them: the channel for
 * anything automated, else how a person did it.
 */
export function publishedViaOf(origin: VersionOrigin, actor: Pick<Actor, "channel">): string {
  if (origin === "fork") return "fork";
  if (actor.channel !== "web") return actor.channel;
  return origin === "edit" ? "editor" : "upload";
}

/**
 * What a version brought in from GitHub records beside its own fields (SPEC
 * §27): the commit it came from, as the full SHA, with the connection it came
 * through, and how many open threads stayed on the version it replaced. Only
 * the server writes them, when the version is minted.
 */
export interface VersionFields {
  github?: VersionCommit;
  threadsLeftBehind?: number;
}

/**
 * A GitHub commit a version names (SPEC §27): the one it came from, or the
 * first that carried it there, with the connection it went through or came
 * from as its opaque id, the marker's `conn`, never the repository's name:
 * every reader of a version reads it, after the document leaves the tree
 * too, so it says no more than the marker did (ruling 5a-R9). History links
 * the commit only while the document still syncs through that connection.
 * A version named before the connection was kept has no `conn`.
 */
export interface VersionCommit {
  commit: string;
  conn?: string;
}

const FULL_SHA = /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/;
/** A connection's id (lib/github/ids.ts `connectionId`): the hex SHA-256 of the repository's id and the branch. */
const CONNECTION_ID = /^[0-9a-f]{64}$/;

/** A commit and its connection as a version records them: the connection only in an id's shape, so nothing else rides in on it. */
export function versionCommit(commit: string, conn: unknown): VersionCommit {
  return { commit, ...(typeof conn === "string" && CONNECTION_ID.test(conn) ? { conn } : {}) };
}

/**
 * Those two, in their shapes and nothing else, so nothing a caller passes can
 * stand in for a field the record owns. No threads left behind is no field.
 */
export function versionFieldsOf(fields: VersionFields | undefined): VersionFields {
  const commit = fields?.github?.commit;
  const left = fields?.threadsLeftBehind;
  return {
    ...(typeof commit === "string" && FULL_SHA.test(commit) ? { github: versionCommit(commit, fields?.github?.conn) } : {}),
    ...(typeof left === "number" && Number.isSafeInteger(left) && left > 0 ? { threadsLeftBehind: left } : {}),
  };
}

/**
 * How a version arrived, read back: `origin`, or for one written before it was
 * stored, the single field's answer. "duplicate" is the older name of a fork,
 * on copies made before lineage was recorded.
 */
export function originOf(version: Record<string, unknown> | undefined): VersionOrigin | null {
  if (!version) return null;
  if (version.origin === "upload" || version.origin === "edit" || version.origin === "fork") return version.origin;
  if (version.publishedVia === "fork" || version.publishedVia === "duplicate") return "fork";
  if (version.publishedVia === "editor") return "edit";
  return typeof version.publishedVia === "string" ? "upload" : null;
}

export type VersionConflict = { status: 409; error: string; currentVersion: string };

export function versionConflict(currentVersion: string): VersionConflict {
  return {
    status: 409,
    error: `Historical versions are read-only. Read the latest version (${currentVersion}) before making changes.`,
    currentVersion,
  };
}

/** Call inside the transaction that writes feedback or adopts a draft. */
export function currentVersionRefusal(data: Record<string, unknown> | undefined, version: string): VersionConflict | null {
  const current = String(data?.currentVersion ?? "");
  return !current || current !== version ? versionConflict(current) : null;
}

/** Missing means current; malformed or empty selections never mean current. */
export function selectedVersion(raw: unknown, current: unknown): string {
  const version = raw === undefined ? String(current ?? "") : raw;
  if (typeof version !== "string" || !safeSegment(version)) throw new Error("invalid or missing version");
  return version;
}

/** Optional guards preserve old clients while allowing callers to pin every write. */
export function mutationVersion(raw: unknown, data: Record<string, unknown>): string {
  const version = selectedVersion(raw, data.currentVersion);
  const refusal = currentVersionRefusal(data, version);
  if (refusal) throw new Error(refusal.error);
  return version;
}

export class StaleVersionError extends Error {
  readonly status = 409;
  constructor(readonly currentVersion: string) {
    super(versionConflict(currentVersion).error);
  }
}
