// SPDX-License-Identifier: Apache-2.0
// Owned monitoring definitions and repeatable provisioning without application credentials (SPEC §12).
import { matchesShape } from "./ops-cloud.mjs";

export const OWNER = "bikeshed-ops-v1";
export const HEARTBEAT = "bikeshed_ops_audit_heartbeat";
const labels = (key) => ({ managed_by: OWNER, ops_key: key });
export const owned = (row, key) => row.userLabels?.managed_by === OWNER && (!key || row.userLabels.ops_key === key);
const title = (key) => `Bikeshed: ${key.replaceAll("_", " ")}`;
const metric = (name, resource, extra = "") => `metric.type="${name}" AND resource.type="${resource}"${extra ? ` AND ${extra}` : ""}`;
const sum = (seconds = 300) => [{ alignmentPeriod: `${seconds}s`, perSeriesAligner: "ALIGN_SUM", crossSeriesReducer: "REDUCE_SUM" }];
const threshold = (filter, value, duration = "0s", aggregations = sum()) => ({ filter, comparison: "COMPARISON_GT", thresholdValue: value, duration, aggregations, trigger: { count: 1 } });
const REGIONS = ["USA_OREGON", "USA_VIRGINIA", "EUROPE"];

/**
 * Availability is the hosted health probe passing: Hosting, the route to Cloud Run, the function, Firestore and
 * Storage, the path every reader takes. 2026-11-30 failed only there. A windows-based SLI counts a minute good if
 * ANY series its filter matches passed, so one SLO across the three regions would have scored that incident 100%:
 * each region gets its own. Google's EUROPE region reports a checker location per city, so it is matched by prefix.
 */
export const AVAILABILITY_GOAL = 0.999;
export const SERVICE_ID = "bikeshed";
const SLO_REGIONS = {
  USA_OREGON: { key: "usa-oregon", place: "Oregon", location: 'metric.labels.checker_location="usa-oregon"' },
  USA_VIRGINIA: { key: "usa-virginia", place: "Virginia", location: 'metric.labels.checker_location="usa-virginia"' },
  EUROPE: { key: "europe", place: "Europe", location: 'metric.labels.checker_location=monitoring.regex.full_match("eur-.*")' },
};
/** Fixed ids, so the selectors the dashboard and the alert read are known before anything exists. */
export function availabilitySlos(project) {
  return REGIONS.map((region) => {
    const { key, place, location } = SLO_REGIONS[region];
    const id = `hosted-health-${key}`;
    return { id, key: `slo_${key.replaceAll("-", "_")}`, place, location, name: `projects/${project}/services/${SERVICE_ID}/serviceLevelObjectives/${id}` };
  });
}

/**
 * Two bad minutes from one region within an hour. A minute is 1/60 of the hour, so one bad minute is a burn of
 * 16.7 and two are 33.3 at 99.9%; 25 sits between them. Replayed over the 30 days to 2026-12-01, it fired on
 * 2026-11-11 and 2026-11-30, both Hosting incidents, and nothing else. One bad minute alone fired nine times.
 */
export const BURN = { lookback: "3600s", threshold: 25 };

export function serviceDefinition() {
  return { displayName: "Bikeshed", custom: {}, userLabels: labels("service") };
}

export function sloDefinitions({ project, check }) {
  const checkId = check.name.split("/").at(-1);
  return availabilitySlos(project).map(({ id, key, place, location }) => ({ id, desired: {
    displayName: `Availability from ${place}: hosted health`, goal: AVAILABILITY_GOAL, rollingPeriod: "2592000s",
    serviceLevelIndicator: { windowsBased: { windowPeriod: "60s",
      goodBadMetricFilter: metric("monitoring.googleapis.com/uptime_check/check_passed", "uptime_url", `metric.labels.check_id="${checkId}" AND ${location}`) } },
    userLabels: labels(key),
  } }));
}

export function uptimeDefinitions({ origin, directOrigin }) {
  return [
    ["landing", origin, "/", 'id="root"'],
    ["health_hosted", origin, "/health", '"status":"ok"'],
    ["health_direct", directOrigin, "/health", '"status":"ok"'],
  ].map(([key, base, path, content]) => ({
    displayName: title(key), userLabels: labels(key), disabled: false,
    monitoredResource: { type: "uptime_url", labels: { host: new URL(base).hostname, project_id: "" } },
    httpCheck: { path, port: 443, useSsl: true, validateSsl: true, requestMethod: "GET", acceptedResponseStatusCodes: [{ statusValue: 200 }] },
    contentMatchers: [{ content, matcher: "CONTAINS_STRING" }],
    period: "60s", timeout: "10s", selectedRegions: [...REGIONS],
  }));
}

export function alertDefinitions({ project, channel, checks }) {
  const docs = `Environment: production. Inspect the operations dashboard and the service logs before changing production.\n\n` +
    `Logs: https://console.cloud.google.com/logs/query?project=${encodeURIComponent(project)}\n\n` +
    `Runbook: https://github.com/DeputyHumans/bikeshed-now/blob/main/docs/operations/monitoring.md\n\n` +
    `Recovery is manual. Closure of a log-only alert does not prove recovery; confirm fresh health probes and ready revisions.`;
  const base = (key, conditions, isLog = false) => ({ displayName: title(key), userLabels: labels(key), enabled: true,
    combiner: "OR", conditions, notificationChannels: [channel], documentation: { content: docs, mimeType: "text/markdown" },
    alertStrategy: isLog ? { notificationRateLimit: { period: "1800s" }, autoClose: "1800s" }
      : { autoClose: "86400s", notificationPrompts: ["OPENED", "CLOSED"], notificationChannelStrategy: [{ notificationChannelNames: [channel], renotifyInterval: "1800s" }] },
  });
  const availability = checks.map((check) => base(`availability_${check.userLabels.ops_key}`, [{
    displayName: "Two regions fail for two minutes",
    conditionThreshold: threshold(metric("monitoring.googleapis.com/uptime_check/check_passed", "uptime_url", `metric.labels.check_id="${check.name.split("/").at(-1)}"`), 1, "120s",
      [{ alignmentPeriod: "60s", perSeriesAligner: "ALIGN_NEXT_OLDER", crossSeriesReducer: "REDUCE_COUNT_FALSE", groupByFields: ["resource.label.host"] }]),
  }]));
  const burn = base("availability_budget_burn", availabilitySlos(project).map(({ name, place }) => ({
    displayName: `Error budget burning from ${place}`,
    // No aggregations: a selector is already one series, and the API echoes no empty list back to compare.
    conditionThreshold: { filter: `select_slo_burn_rate("${name}", "${BURN.lookback}")`, comparison: "COMPARISON_GT", thresholdValue: BURN.threshold, duration: "0s", trigger: { count: 1 } },
  })));
  burn.documentation = { mimeType: "text/markdown", content: `The hosted health probe failed in every attempt from one region for two minutes within an hour. ` +
    `Availability is held to ${AVAILABILITY_GOAL * 100}% per region over 30 days, about 43 bad minutes, and this spends it more than ${BURN.threshold} times faster than that allows. ` +
    `The alert closes about an hour after the last bad minute, when that minute leaves the window. ` +
    `A hosted-only failure, with direct health and the landing page passing, points at Hosting's route to Cloud Run (docs/operations/incidents/2026-11-30-hosting-routing.md).\n\n${docs}` };
  return [...availability, burn,
    base("backend_errors", [{ displayName: "Five server errors in five minutes", conditionThreshold: threshold(metric("run.googleapis.com/request_count", "cloud_run_revision", 'metric.labels.response_code_class="5xx"'), 4) }]),
    base("startup_failed", [{ displayName: "A revision or service became unready", conditionMatchedLog: {
      filter: 'resource.type="cloud_run_revision" AND protoPayload.serviceName="run.googleapis.com" AND severity>=ERROR AND protoPayload.status.message:"Ready condition status changed to False"',
    } }], true),
    // Twenty minutes: an event stays unacknowledged while its function runs, and a GitHub sync pass may run nine (githubReconcile's
    // timeout), so a threshold below that fired on every long first upload. Past twenty, a pass and its retry have both outlived it.
    base("event_backlog", [{ displayName: "Event processing has stalled", conditionThreshold: threshold(metric("pubsub.googleapis.com/subscription/oldest_unacked_message_age", "pubsub_subscription", 'resource.labels.subscription_id=monitoring.regex.full_match("eventarc-.*")'), 1200, "120s",
      [{ alignmentPeriod: "60s", perSeriesAligner: "ALIGN_MAX", crossSeriesReducer: "REDUCE_MAX" }]) }]),
    base("operations_attention", [{ displayName: "Deployment, audit or runtime maintenance needs attention", conditionMatchedLog: {
      filter: 'log_id("bikeshed-ops") AND (jsonPayload.event="deployment_failed" OR (jsonPayload.event="ops_audit" AND jsonPayload.result="failed") OR jsonPayload.event="runtime_patch_due")',
    } }], true),
    { ...base("provider_incident", [{ displayName: "Active confirmed provider incident affecting this project", conditionMatchedLog: {
      // Service Health emits description updates and resolutions as INCIDENT logs too.
      filter: 'log_id("servicehealth.googleapis.com/activity") AND jsonPayload.category="INCIDENT"' +
        ' AND jsonPayload.state="ACTIVE" AND jsonPayload.detailedState="CONFIRMED"' +
        ' AND jsonPayload.relevance=("IMPACTED" OR "RELATED")' +
        ' AND (labels."servicehealth.googleapis.com/new_event"="true" OR labels."servicehealth.googleapis.com/updated_fields":("state" OR "relevance"))',
    } }], true), severity: "WARNING",
      documentation: { mimeType: "text/markdown", content: `Google reports a new or materially changed, active confirmed incident affecting this project or a product and location it uses. Check Service Health for the affected product, location, and mitigation. A provider warning alone does not establish a Bikeshed outage.\n\n` +
        `Description-only updates, resolved incidents, and unrelated locations do not send new alerts. Follow the existing provider incident for progress; use fresh availability checks to establish application impact.\n\n${docs}` },
    },
  ];
}

export function dashboardDefinition(project) {
  const chart = (heading, filter, aligner, reducer, groupByFields = []) => ({ title: heading, xyChart: { dataSets: [{ timeSeriesQuery: {
    timeSeriesFilter: { filter, aggregation: { alignmentPeriod: "60s", perSeriesAligner: aligner, crossSeriesReducer: reducer, groupByFields } },
  }, plotType: "LINE" }] } });
  const slos = availabilitySlos(project);
  const sloChart = (heading, selector, line) => ({ title: heading, xyChart: {
    dataSets: slos.map(({ name, place }) => ({ timeSeriesQuery: { timeSeriesFilter: { filter: `${selector}("${name}")` } }, plotType: "LINE", legendTemplate: place })),
    thresholds: [line],
  } });
  const widgets = [
    { title: "Manual recovery", text: { format: "MARKDOWN", content: `Project: ${project}. Alerts do not trigger deployments or rollbacks. [Runbook](https://github.com/DeputyHumans/bikeshed-now/blob/main/docs/operations/monitoring.md)` } },
    sloChart("Availability, rolling 30 days (target 99.9%)", "select_slo_compliance", { label: "99.9% target", value: AVAILABILITY_GOAL }),
    sloChart("Error budget remaining", "select_slo_budget_fraction", { label: "Budget spent", value: 0 }),
    chart("Uptime check success", metric("monitoring.googleapis.com/uptime_check/check_passed", "uptime_url"), "ALIGN_FRACTION_TRUE", "REDUCE_MEAN", ["metric.label.check_id"]),
    chart("5xx by service", metric("run.googleapis.com/request_count", "cloud_run_revision", 'metric.labels.response_code_class="5xx"'), "ALIGN_RATE", "REDUCE_SUM", ["resource.label.service_name"]),
    chart("Request latency p95", metric("run.googleapis.com/request_latencies", "cloud_run_revision"), "ALIGN_PERCENTILE_95", "REDUCE_MAX", ["resource.label.service_name"]),
    chart("Oldest unacknowledged event", metric("pubsub.googleapis.com/subscription/oldest_unacked_message_age", "pubsub_subscription"), "ALIGN_MAX", "REDUCE_MAX", ["resource.label.subscription_id"]),
  ];
  return { displayName: "Bikeshed operations", labels: { managed_by: OWNER }, gridLayout: { columns: "2", widgets } };
}

/**
 * `create` names the id a create sets (`?serviceId=`), for resources whose names the dashboard and alerts must know
 * in advance; `updateMask` is the fields an update replaces; `rows` stands in for a list that cannot be made yet,
 * the SLOs of a service that is only planned.
 */
export async function reconcileResource({ client, collection, field, desired, key, apply, changes, create, updateMask, rows: known }) {
  const rows = known ?? await client.list(collection, field);
  const found = rows.filter((row) => owned(row, key));
  if (found.length > 1) throw new Error(`Duplicate managed resource: ${key}`);
  const existing = found[0];
  if (existing && matchesShape(existing, desired)) return existing;
  changes.push(`${existing ? "update" : "create"}: ${key}`);
  if (!apply) return existing ?? { ...desired, name: `planned/${key}` };
  if (existing && desired.conditions) desired = { ...desired, conditions: desired.conditions.map((condition) => {
    const prior = existing.conditions?.find((x) => x.displayName === condition.displayName);
    return prior?.name ? { ...condition, name: prior.name } : condition;
  }) };
  const target = existing
    ? `${collection}/${existing.name.split("/").at(-1)}${updateMask ? `?updateMask=${encodeURIComponent(updateMask)}` : ""}`
    : `${collection}${create ? `?${create.param}=${encodeURIComponent(create.id)}` : ""}`;
  return client.request(target, { method: existing ? "PATCH" : "POST", body: { ...desired, ...(existing ? { name: existing.name } : {}) } });
}

export async function provisionMonitoring(client, options) {
  const { project, email, origin, directOrigin, apply = false } = options;
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("A notification email is required");
  for (const base of [origin, directOrigin]) if (new URL(base).protocol !== "https:") throw new Error("HTTPS origins are required");
  const prefix = `https://monitoring.googleapis.com/v3/projects/${project}`;
  const changes = [];
  const channel = await reconcileResource({ client, collection: `${prefix}/notificationChannels`, field: "notificationChannels", key: "email", apply, changes,
    desired: { displayName: "Bikeshed incident email", type: "email", labels: { email_address: email }, userLabels: labels("email"), enabled: true } });
  const checks = [];
  for (const check of uptimeDefinitions({ origin, directOrigin })) {
    check.monitoredResource.labels.project_id = project;
    checks.push(await reconcileResource({ client, collection: `${prefix}/uptimeCheckConfigs`, field: "uptimeCheckConfigs", desired: check, key: check.userLabels.ops_key, apply, changes }));
  }
  // The SLOs read the hosted check, and the burn alert reads the SLOs, so they come between the two.
  const service = await reconcileResource({ client, collection: `${prefix}/services`, field: "services", desired: serviceDefinition(), key: "service",
    create: { param: "serviceId", id: SERVICE_ID }, updateMask: "displayName,userLabels", apply, changes });
  const hosted = checks.find((check) => check.userLabels.ops_key === "health_hosted");
  const sloUrl = `${prefix}/services/${SERVICE_ID}/serviceLevelObjectives`;
  const sloRows = service.name.startsWith("planned/") ? [] : await client.list(sloUrl, "serviceLevelObjectives");
  for (const { id, desired } of sloDefinitions({ project, check: hosted })) {
    await reconcileResource({ client, collection: sloUrl, field: "serviceLevelObjectives", desired, key: desired.userLabels.ops_key, rows: sloRows,
      create: { param: "serviceLevelObjectiveId", id }, updateMask: "displayName,goal,rollingPeriod,serviceLevelIndicator,userLabels", apply, changes });
  }
  const policies = alertDefinitions({ project, channel: channel.name, checks });
  for (const desired of policies) {
    await reconcileResource({ client, collection: `${prefix}/alertPolicies`, field: "alertPolicies", desired, key: desired.userLabels.ops_key, apply, changes });
  }
  // A definition removed here must leave production too, or its policy keeps alerting.
  const keys = new Set(policies.map((x) => x.userLabels.ops_key));
  for (const retired of (await client.list(`${prefix}/alertPolicies`, "alertPolicies")).filter((x) => owned(x) && !keys.has(x.userLabels.ops_key))) {
    changes.push(`delete: ${retired.userLabels.ops_key}`);
    if (apply) await client.request(`${prefix}/alertPolicies/${retired.name.split("/").at(-1)}`, { method: "DELETE" });
  }
  // The audit heartbeat fed only the retired missing-audit policy, so it goes after the policies.
  const metricsUrl = `https://logging.googleapis.com/v2/projects/${project}/metrics`;
  if ((await client.list(metricsUrl, "metrics")).some((x) => x.name === HEARTBEAT && x.description?.startsWith(`Managed by ${OWNER}.`))) {
    changes.push("delete: audit heartbeat metric");
    if (apply) await client.request(`${metricsUrl}/${HEARTBEAT}`, { method: "DELETE" });
  }
  const dashUrl = `https://monitoring.googleapis.com/v1/projects/${project}/dashboards`;
  const dashboards = (await client.list(dashUrl, "dashboards")).filter((x) => x.labels?.managed_by === OWNER);
  if (dashboards.length > 1) throw new Error("Duplicate managed dashboard");
  const desired = dashboardDefinition(project), current = dashboards[0];
  if (!current || !matchesShape(current, desired)) {
    changes.push("ensure: operations dashboard");
    if (apply) await client.request(current ? `https://monitoring.googleapis.com/v1/${current.name}` : dashUrl,
      { method: current ? "PATCH" : "POST", body: { ...desired, ...(current ? { name: current.name, etag: current.etag } : {}) } });
  }
  return { changes, checkNames: checks.map((x) => x.name), channel: channel.name };
}
