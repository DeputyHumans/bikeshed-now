// SPDX-License-Identifier: Apache-2.0
// The counts and timings the functions send Sentry as metrics, every name and attribute from a closed list (SPEC §15, ADR 0059).

import { metrics } from "@sentry/node";
import type { Actor } from "./actor";
import type { DailyReport } from "./purge";
import type { ExpiryReport } from "./expire";
import type { ToolDefinition } from "../mcp/tools/shared";

/**
 * Every metric this deployment sends is named here, and nowhere else calls
 * Sentry's metrics API (`metrics.test.js` fails if a file does). A metric's
 * attributes are what Sentry groups and filters it by, so each one is a word
 * from a list below, never a value from a request: no id, uid, email, title,
 * slug, folder or path, whatever the caller has in hand. `instrument.ts`
 * scrubs what leaves anyway; this is why there is nothing to scrub.
 *
 * Without a DSN, and under the emulator, Sentry has no client and each call
 * here does nothing. Recording never throws: a count that cannot be made is
 * not the caller's failure, and never changes an answer, a reading or a run.
 */

export const METRIC = {
  publish: "bikeshed.publish",
  publishBytes: "bikeshed.publish.bytes",
  toolCall: "bikeshed.mcp.tool_call",
  toolCallDuration: "bikeshed.mcp.tool_call.duration",
  mcpRefused: "bikeshed.mcp.refused",
  reading: "bikeshed.reading",
  readingDuration: "bikeshed.reading.duration",
  readingChars: "bikeshed.reading.chars",
  readingOverBudget: "bikeshed.reading.over_budget",
  jobRun: "bikeshed.job.run",
  jobItems: "bikeshed.job.items",
} as const;

function safely(record: () => void): void {
  try {
    record();
  } catch {
    /* A metric that cannot be recorded is not the caller's failure. */
  }
}

// ---------------------------------------------------------------------------
// Publishing (lib/publish.ts)
// ---------------------------------------------------------------------------

export type PublishOutcome = "new-document" | "new-version" | "identical" | "refused";

/**
 * Why a version was refused. The caps and the credential check are
 * `PublishRefusal`'s codes; the rest are what `commitNewVersion` answers 403
 * or 409 for. A caller's malformed request, such as an update that would
 * drop the page, is not counted: it is a 400 its span already shows.
 */
export type PublishRefusalReason =
  | "too-large"
  | "credential"
  | "editing"
  | "pending"
  | "accepted"
  | "drafted"
  | "withdrawing"
  | "authority"
  | "stale"
  | "other";

/**
 * One publish: a new document, a new version, an identical one that minted
 * nothing, or a refusal and why. `channel` keeps an agent's publishing apart
 * from a person's (SPEC §15). `bytes` is the version's size, for a new one.
 */
export function recordPublish(
  outcome: PublishOutcome,
  channel: Actor["channel"],
  detail: { reason?: PublishRefusalReason; bytes?: number } = {},
): void {
  safely(() => {
    const attributes = { outcome, channel, ...(outcome === "refused" ? { reason: detail.reason ?? "other" } : {}) };
    metrics.count(METRIC.publish, 1, { attributes });
    if (detail.bytes !== undefined && (outcome === "new-document" || outcome === "new-version")) {
      metrics.distribution(METRIC.publishBytes, detail.bytes, { unit: "byte", attributes: { outcome, channel } });
    }
  });
}

// ---------------------------------------------------------------------------
// MCP (mcp/server.ts)
// ---------------------------------------------------------------------------

/** The two revisions `mcp/server.ts` answers; a third must be named here before it is counted. */
export type McpRevision = "2025-06-18" | "2026-07-28";
export type ToolCallOutcome = "ok" | "error" | "missing-arguments" | "unknown-tool";
export type McpRefusalReason = "header-mismatch" | "unsupported-version";

/**
 * One `tools/call`. The tool is the one the server found, so its name is one
 * of the server's own; a name nobody defined is counted as `unknown`, never
 * echoed. `revision` is the protocol revision the call was answered in.
 * `ms` is how long the tool ran, for a call that ran.
 */
export function recordToolCall(
  tool: Pick<ToolDefinition, "name"> | undefined,
  revision: McpRevision,
  outcome: ToolCallOutcome,
  ms?: number,
): void {
  safely(() => {
    const attributes = { tool: tool?.name ?? "unknown", revision, outcome };
    metrics.count(METRIC.toolCall, 1, { attributes });
    if (ms !== undefined) metrics.distribution(METRIC.toolCallDuration, ms, { unit: "millisecond", attributes });
  });
}

/** A request refused before any method ran, for its headers or its revision. */
export function recordMcpRefused(reason: McpRefusalReason): void {
  safely(() => metrics.count(METRIC.mcpRefused, 1, { attributes: { reason } }));
}

// ---------------------------------------------------------------------------
// Markdown reading (lib/markdown/budget.ts, ADR 0034)
// ---------------------------------------------------------------------------

/** Read whole, read in part on a shorter rung, or not read at all. */
export type ReadingResult = "whole" | "shortened" | "unreadable";
export type OverBudget = "time" | "memory" | "error";

/** One reading: what came of it, how long it took, and how long the page was. */
export function recordReading(result: ReadingResult, ms: number, chars: number): void {
  safely(() => {
    const attributes = { result };
    metrics.count(METRIC.reading, 1, { attributes });
    metrics.distribution(METRIC.readingDuration, ms, { unit: "millisecond", attributes });
    metrics.distribution(METRIC.readingChars, chars, { attributes });
  });
}

/** One rung of a reading that went over its budget, and which budget. */
export function recordOverBudget(why: OverBudget): void {
  safely(() => metrics.count(METRIC.readingOverBudget, 1, { attributes: { why } }));
}

// ---------------------------------------------------------------------------
// The two scheduled jobs (endpoints/triggers.ts)
// ---------------------------------------------------------------------------

export type Job = "apply-expiries" | "purge-expired-trash";

/**
 * One run of a scheduled job: whether it finished or stopped at its deadline
 * with more to do, and each of its report's counts by the field's name.
 */
function recordRun(job: Job, counts: Record<string, number>, more: boolean): void {
  safely(() => {
    metrics.count(METRIC.jobRun, 1, { attributes: { job, result: more ? "unfinished" : "done" } });
    for (const [kind, n] of Object.entries(counts)) metrics.count(METRIC.jobItems, n, { attributes: { job, kind } });
  });
}

/** The hourly expiry's run: documents and folders made private, and what it left. */
export function recordExpiries(report: ExpiryReport): void {
  const { documents, folders, trashed, skipped, more } = report;
  recordRun("apply-expiries", { documents, folders, trashed, skipped }, more);
}

/** The daily purge's run: documents and folders deleted for good, and purges it finished. */
export function recordPurge(report: DailyReport): void {
  const { documents, folders, finished, more } = report;
  recordRun("purge-expired-trash", { documents, folders, finished }, more);
}
