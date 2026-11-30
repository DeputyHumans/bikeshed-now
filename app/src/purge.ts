// SPDX-License-Identifier: Apache-2.0
// Deleting from the Trash forever: whether it is possible here, the emailed code, and what goes (SPEC §4).

import { get, post } from "./api";
import type { OrganizeKind } from "./folders";
import { KINDS, SPACE, type Kind } from "./workspace/spaces";

/** One item, or everything in the Trash: what a code is for. */
export type PurgeTarget = { all: true } | { kind: "document" | "folder"; id: string };

/** How many of each kind a purge takes (functions/src/lib/purge.ts KindCounts). */
export type KindCounts = Record<Kind, number>;

/**
 * What a purge will take, as the server counts it before sending the code.
 * `documents` is every kind together; `item`, `items` and `theirItems` say
 * which kinds, and a server from before they were counted sends none of
 * them, when everything is a document.
 */
export type PurgeSummary =
  | { kind: "document"; item?: Kind; title: string; versions: number; builtIn?: boolean }
  | { kind: "folder"; title: string; documents: number; folders: number; theirs: number; items?: KindCounts; theirItems?: KindCounts; builtIn?: boolean }
  | { kind: "all"; documents: number; folders: number; items?: KindCounts };

export interface PurgeAvailability {
  /** Only where email is on: the code has to arrive. */
  available: boolean;
  /** How long the Trash keeps something before deleting it itself. */
  retentionDays: number;
}

/** What a page assumes until the server says: the Trash empties itself, and nothing more. */
export const UNKNOWN_AVAILABILITY: PurgeAvailability = { available: false, retentionDays: 30 };

export function purgeAvailability(): Promise<PurgeAvailability> {
  return get<PurgeAvailability>("/purge", {});
}

export function targetFor(kind: OrganizeKind, id: string): PurgeTarget {
  return { kind: kind === "folder" ? "folder" : "document", id };
}

export function requestPurgeCode(target: PurgeTarget): Promise<{ sentTo: string; expiresInMinutes: number; summary: PurgeSummary }> {
  return post("/purge", { op: "code", target });
}

export function confirmPurge(target: PurgeTarget, code: string): Promise<{ documents: number; folders: number }> {
  return post("/purge", { op: "confirm", target, code });
}

/** All of them documents: what a server that counted no kinds meant. */
const allDocuments = (n: number): KindCounts => ({ document: n, template: 0, design: 0 });

/**
 * "1 template, 1 design system and 1 folder": each kind counted in the words
 * the Trash's rows use (SPACE's noun, and its space's name for more than
 * one), in the order the spaces are listed, folders last, and none there is
 * none of. Empty when there is nothing at all.
 */
export function countedByKind(items: KindCounts, folders = 0): string {
  const rows: Array<readonly [number, string, string]> = [
    ...KINDS.map((k) => [items[k] ?? 0, SPACE[k].noun.toLowerCase(), SPACE[k].name.toLowerCase()] as const),
    [folders, "folder", "folders"],
  ];
  const parts = rows.filter(([n]) => n > 0).map(([n, one, many]) => `${n} ${n === 1 ? one : many}`);
  return parts.length <= 1 ? parts.join("") : `${parts.slice(0, -1).join(", ")} and ${parts[parts.length - 1]}`;
}

/**
 * What goes, as the dialog says it before the code is sent: one sentence,
 * each thing named by what it is (SPEC §4), and a built-in as one, since it
 * is everyone's catalogue and not the reader's own (§26).
 */
export function purgeSentence(s: PurgeSummary): string {
  const built = s.kind !== "all" && s.builtIn ? "built-in " : "";
  if (s.kind === "document") {
    const what = `The ${built}${SPACE[s.item ?? "document"].noun.toLowerCase()} “${s.title}”`;
    return s.versions > 1
      ? `${what} and all ${s.versions} of its versions, with their comments, will be deleted for good.`
      : `${what} will be deleted for good, with its comments.`;
  }
  if (s.kind === "folder") {
    const inside = countedByKind(s.items ?? allDocuments(s.documents));
    const theirs = countedByKind(s.theirItems ?? allDocuments(s.theirs));
    const whose = s.builtIn ? "" : " of yours";
    return `The ${built}folder “${s.title}”${inside ? ` and ${inside}${whose} in it` : ""} will be deleted for good.${theirs ? ` ${theirs} that other people own will stay in their Trash.` : ""}`;
  }
  return `Everything in your Trash, ${countedByKind(s.items ?? allDocuments(s.documents), s.folders)}, will be deleted for good.`;
}
