// SPDX-License-Identifier: Apache-2.0
// The Activity panel's feed: one page from GET /activity, and each row in words (SPEC §17, ADR 0023).

import { get } from "./api";
import { formatDay } from "./expiry";

/** One row as GET /activity answers it: a change-log event or a reading session. */
export interface ActivityItem {
  id: string;
  type: string;
  /** ISO time; a day alone for a fork, whose time is not its author's to know. */
  at: string | null;
  by?: string | null;
  channel?: string;
  via?: string;
  automated?: boolean;
  version?: string;
  threadId?: string;
  quote?: string;
  body?: string;
  replacement?: string;
  origin?: "upload" | "edit" | "fork";
  ms?: number;
  reads?: number;
  /** A read through the embed page another site framed (SPEC §17). */
  embedded?: boolean;
  from?: unknown;
  to?: unknown;
  added?: string[];
  removed?: string[];
  reason?: string;
  trusted?: boolean;
  /** `doc.trust` for teams rather than everyone: their ids, since a team is named only to its members (ADR 0066). */
  teams?: string[];
  publicEdit?: boolean;
  /** `doc.expired`: the date that passed, in epoch milliseconds. */
  expiresAt?: number;
  /** `doc.expired`: open editing was on until then. */
  endedOpenEditing?: boolean;
  /** A document that went to the Trash with a folder: that folder, as it was named then. */
  with?: { folderId?: string; name?: string } | null;
  /** `doc.placed`: what that folder's people get, or null when it is only listed there (ADR 0055). */
  role?: string | null;
  /** `draft.dropped`: the pull request whose settle let the unpublished draft go, how it ended, its connection, and who closed it (SPEC §27). */
  pr?: number;
  merged?: boolean;
  conn?: string;
  login?: string;
}

/**
 * What a dropped draft says, in the three runs its words fall into so a row can make "#n" a link: the pull request's number is the
 * middle. The repository is never named here; the link is the row's to make, and only where the reader may follow it.
 */
export function droppedWords(item: ActivityItem): { lead: string; pr: number; tail: string } {
  // The server always names the pull request (`draft.dropped` is written with it or not at all).
  const how = item.merged ? "merged" : "closed";
  return { lead: "dropped the draft when pull request ", pr: item.pr as number, tail: ` was ${how}${item.login ? ` by @${item.login}` : ""}` };
}

export interface ActivityPage {
  items: ActivityItem[];
  next: string | null;
}

export function fetchActivity(docId: string, before?: string | null): Promise<ActivityPage> {
  return get<ActivityPage>("/activity", { docId, ...(before ? { before } : {}) }, {
    forbidden: "Only the owner and its editors can see this document's activity.",
  });
}

const quoted = (s: unknown, max = 60) => {
  const t = String(s ?? "").replace(/\s+/g, " ").trim();
  return `“${t.length > max ? `${t.slice(0, max - 1)}…` : t}”`;
};

const LEVEL: Record<string, string> = { private: "private", unlisted: "readable by link", public: "public" };

/** What a folder's people get through a filing, mid-sentence. */
const PEOPLE_GET: Record<string, string> = { viewer: "can read it", suggester: "can suggest", editor: "can edit it", approver: "can approve" };

/** The folder a move went to or came from, as get_changes reports it; none is the root. */
const place = (p: unknown) => (p && typeof p === "object" && "path" in p ? String((p as { path: unknown }).path) : "Documents");

/**
 * What happened, after the name of whoever did it.
 *
 * The subject is the row's own `by`, shown before this (subjectOf); the version
 * is the row's link, shown after it, so neither is repeated here.
 */
export function describeActivity(item: ActivityItem): string {
  switch (item.type) {
    case "read":
      if (item.automated && item.reads && item.reads > 1) return `read it ${item.reads} times`;
      return item.embedded ? "read it in an embed" : "read it";
    case "version.published":
      return item.origin === "edit"
        ? "published a version from the editor"
        : item.origin === "fork"
          ? "made this document, as a fork"
          : "uploaded a version";
    case "version.withdrawn":
      return "withdrew a version";
    case "thread.opened":
      return `commented on ${quoted(item.quote)}`;
    case "comment.added":
      return `replied: ${quoted(item.body, 80)}`;
    case "thread.resolved":
      return `resolved the thread on ${quoted(item.quote)}`;
    case "thread.reopened":
      return `reopened the thread on ${quoted(item.quote)}`;
    case "suggestion.opened":
      return `suggested replacing ${quoted(item.quote)} with ${quoted(item.replacement)}`;
    case "suggestion.revised":
      return `revised a suggestion to ${quoted(item.replacement)}`;
    case "suggestion.accepted":
      return `accepted the suggestion on ${quoted(item.quote)}`;
    case "suggestion.rejected":
      return `declined the suggestion on ${quoted(item.quote)}`;
    case "suggestion.withdrawn":
      return `withdrew the suggestion on ${quoted(item.quote)}`;
    case "doc.renamed":
      return `renamed it to ${quoted(item.to)}`;
    case "file.renamed":
      // Its name in its folder and on GitHub, not its title (SPEC §27, ADR 0053).
      return `renamed its file to ${String(item.to ?? "")}`;
    case "draft.dropped": {
      const w = droppedWords(item);
      return `${w.lead}#${w.pr}${w.tail}`;
    }
    case "doc.moved":
      return `moved it from ${place(item.from)} to ${place(item.to)}`;
    case "doc.placed": {
      // Filed in somebody's own folder, its home unchanged (ADR 0055).
      const gives = item.role && item.role in PEOPLE_GET ? `, where its people ${PEOPLE_GET[item.role]}` : "";
      if (!item.to) return `took it out of ${place(item.from)}`;
      return item.from ? `filed it in ${place(item.to)} instead of ${place(item.from)}${gives}` : `filed it in ${place(item.to)}${gives}`;
    }
    case "doc.addressed":
      // Its address, not its folder: what a link names (SPEC §4, ADR 0048).
      return `changed its address from /d/${String(item.from)} to /d/${String(item.to)}`;
    case "doc.visibility":
      return `made it ${LEVEL[String(item.to)] ?? String(item.to)}${item.publicEdit ? ", open for anyone to edit" : ""}`;
    case "doc.expiry":
      return typeof item.to === "number"
        ? `set it to go private on ${formatDay(item.to)}`
        : "removed its end date";
    case "doc.expired": {
      // Its subject is "Its end date" (subjectOf): nobody did this, the date did.
      if (item.from === "private" && !item.endedOpenEditing) return "passed, and was cleared";
      const also = [
        ...(item.from === "unlisted" ? ["its link stopped working"] : []),
        ...(item.endedOpenEditing ? ["open editing is off"] : []),
      ];
      if (also.length === 0) return "passed: it is now private";
      return `passed: it is now private, ${also.length === 2 ? `${also[0]}, and ${also[1]}` : `and ${also[0]}`}`;
    }
    case "doc.trust":
      if (item.teams?.length) {
        const whom = item.teams.length === 1 ? "a team" : `${item.teams.length} teams`;
        return item.trusted ? `let its scripts run for ${whom}` : `stopped its scripts running for ${whom}`;
      }
      return item.trusted ? "let its scripts run for everyone" : "stopped its scripts running for everyone";
    case "doc.trashed":
      return item.with?.name ? `moved it to the Trash with the folder ${quoted(item.with.name)}` : "moved it to the Trash";
    case "doc.restored":
      return "restored it from the Trash";
    case "access.changed": {
      if (item.reason === "address-moved") return `moved to ${item.added?.[0] ?? "a new address"}`;
      const parts: string[] = [];
      if (item.added?.length) parts.push(`gave ${item.added.join(", ")} access`);
      if (item.removed?.length) parts.push(`removed ${item.removed.join(", ")}`);
      return parts.join(" and ") || "changed who has access";
    }
    case "fork.created":
      return "forked a version";
    default:
      return item.type;
  }
}

/** Who the row is about, as its subject. */
export function subjectOf(item: ActivityItem): string {
  if (item.type === "fork.created") return "Someone";
  if (item.channel === "system") return "Its end date";
  // Only an operator script withdraws a version, and one withdrawn before its
  // actor was stored carries no channel to say so.
  if (item.channel === "operator" || item.type === "version.withdrawn") return "An operator";
  if (item.type === "access.changed" && item.reason === "address-moved") return item.removed?.[0] ?? "An account";
  return item.by ?? (item.type === "read" ? "Somebody without an account" : "Somebody");
}
