// SPDX-License-Identifier: Apache-2.0
// The engagement tool: how each part of a document was read, for its owner alone (SPEC §19, §17 "How each part was read", ADR 0062).

import { canManageSharing } from "../../lib/acl";
import { docUrl, type DocRecord } from "../../lib/address";
import { publicOrigin } from "../../config";
import { decodeSessionCursor, engagementReport, versionAsked, type EngagementReport } from "../../lib/engagementReport";
import { safeSegment } from "../../lib/http";
import { loadDoc, str, withReaderAddress, type ToolDefinition } from "./shared";

/** The refusal any caller but the owner gets: the same words the panel and the endpoint use. */
export const OWNER_ONLY = "only the document's owner can see how it was read";

/**
 * The report as an agent reads it. A section's 64-cell heat grid becomes the
 * words for where the pointer rested most, because a hundred grids would cost
 * the agent's context and say nothing it can act on; each section that can be
 * found again carries the address that opens the document there. Pure, so the
 * shape is pinned.
 */
export function engagementForAgent(report: EngagementReport, record: DocRecord) {
  const { docId, sections, ...rest } = report;
  const origin = publicOrigin();
  const version = report.version !== report.current ? report.version : undefined;
  const base = origin ? docUrl(origin, record, { version }) : null;
  return withReaderAddress(
    {
      id: docId,
      ...rest,
      sections: sections.map(({ heat: _heat, ...s }) => (base && s.place ? { ...s, url: `${base}${s.place}` } : s)),
    },
    record,
    version,
  );
}

export const ENGAGEMENT_TOOLS: ToolDefinition[] = [
  {
    name: "get_engagement",
    description:
      "How each part of a document your person owns was read, for one version, the current one unless `version` names another. Only its owner may ask. " +
      "Per section, in document order: its share of the time, time per reader who reached it, `pace` (skimmed, read or lingered, against its words at 230 a minute; null under 25 words), how many reached it, selections, clicks, rage and dead clicks, and where the mouse rested most. " +
      "Also how far down readers got (`depth`, in tenths), what was clicked by its structure, links followed, media played, devices, and `coverage`: clicks and the mouse are heard only in some browsers, so a count of 0 outside `coverage.pointer` sessions is not none. " +
      "`sessions: true` adds a page of 50 sessions, newest first, each with its reader's address where they were signed in and allow it; pass `next` back as `cursor` for the page before. No text a reader selected, copied or typed is kept. Asking does not count as a read.",
    inputSchema: {
      type: "object",
      required: ["id"],
      properties: {
        id: { type: "string", description: "The document id or address." },
        version: { type: "string", description: "A version id such as v2. Default: the current version. `versions` in the answer lists those measured." },
        sessions: { type: "boolean", description: "Also list the sessions, 50 at a time, newest first. Default false." },
        cursor: { type: "string", description: "`sessionList.next` from an earlier answer, for the page of sessions before it." },
      },
    },
    async run(ctx, args) {
      const slug = str(args, "id");
      const named = str(args, "version") || null;
      if (named && !safeSegment(named)) throw new Error(`no version ${named}`);
      const after = decodeSessionCursor(str(args, "cursor"));
      if (after && "error" in after) throw new Error(after.error);
      const { id, ref, data } = await loadDoc(ctx, slug);
      if (!canManageSharing(data, ctx.caller.emailLower)) throw new Error(OWNER_ONLY);
      const current = typeof data.currentVersion === "string" && data.currentVersion ? data.currentVersion : null;
      const asked = await versionAsked(ref, current, named);
      if ("error" in asked) throw new Error(asked.error);
      const report = await engagementReport(ctx.db, ref, current, asked.version, {
        sessions: args.sessions === true,
        after: after as [number, number, string] | null,
      });
      return engagementForAgent(report, { id, data });
    },
  },
];
