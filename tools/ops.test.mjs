// SPDX-License-Identifier: Apache-2.0
// Negative-path coverage for cloud credentials, ownership, runtime audits and health (SPEC §12).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { cloudClient, READ_RETRY_DELAYS_MS } from "../scripts/lib/ops-cloud.mjs";
import { alertDefinitions, availabilitySlos, dashboardDefinition, owned, provisionMonitoring, reconcileResource, sloDefinitions, uptimeDefinitions, AVAILABILITY_GOAL, BURN, HEARTBEAT, OWNER, SERVICE_ID } from "../scripts/lib/ops-monitoring.mjs";
import { matchesShape } from "../scripts/lib/ops-cloud.mjs";
import { ENDPOINTS } from "../scripts/lib/endpoints.mjs";
import { fleetFindings, snapshot, probe, ensureMarker, ensureRuntimePolicy, healthConfig } from "../scripts/lib/ops-runtime.mjs";

test("refresh an expired credential once and refuse non-Google forwarding", async () => {
  const tokens = [], calls = [];
  const client = cloudClient({ mint: () => `token-${tokens.push(1)}`, fetcher: async (url, opts) => {
    calls.push(opts.headers.Authorization); return new Response(calls.length === 1 ? "expired" : '{"ok":true}', { status: calls.length === 1 ? 401 : 200 });
  } });
  assert.deepEqual(await client.request("https://logging.googleapis.com/v2/test"), { ok: true });
  assert.deepEqual(calls, ["Bearer token-1", "Bearer token-2"]);
  await assert.rejects(client.request("https://googleapis.com.evil.invalid/"), /Refusing/);
  assert.equal(calls.length, 2);
});

/** A client whose responses are scripted per call, recording methods and pauses. */
function scripted(statuses) {
  const methods = [], waits = [];
  const client = cloudClient({ mint: () => "token", wait: async (ms) => { waits.push(ms); }, fetcher: async (url, opts) => {
    methods.push(opts.method); const status = statuses[Math.min(methods.length, statuses.length) - 1];
    return new Response(status === 200 ? '{"ok":true}' : "unavailable", { status });
  } });
  return { client, methods, waits };
}

test("read through Google's transient errors, backing off, and stop after the last retry", async () => {
  // The 2026-10-28 deploys: one 503 among the snapshot's reads, and nothing deployed.
  const once = scripted([503, 429, 200]);
  assert.deepEqual(await once.client.request("https://us-central1-run.googleapis.com/apis/x"), { ok: true });
  assert.deepEqual(once.waits, READ_RETRY_DELAYS_MS.slice(0, 2));

  const always = scripted([503]);
  await assert.rejects(always.client.request("https://us-central1-run.googleapis.com/apis/x"), (error) => error.status === 503);
  assert.equal(always.methods.length, READ_RETRY_DELAYS_MS.length + 1);
  assert.deepEqual(always.waits, READ_RETRY_DELAYS_MS);

  const listed = scripted([502, 200]);
  assert.deepEqual(await listed.client.list("https://cloudfunctions.googleapis.com/v2/f", "functions"), []);
  assert.equal(listed.methods.length, 2);
});

test("never repeat a write, and never retry a read the API refused", async () => {
  // A write that answered 503 may still have landed; sending it again could apply it twice.
  for (const method of ["POST", "PATCH", "DELETE"]) {
    const write = scripted([503, 200]);
    await assert.rejects(write.client.request("https://logging.googleapis.com/v2/entries:write", { method, body: {} }), (error) => error.status === 503);
    assert.deepEqual([write.methods.length, write.waits], [1, []], method);
  }
  for (const status of [400, 403, 404]) {
    const refused = scripted([status, 200]);
    await assert.rejects(refused.client.request("https://us-central1-run.googleapis.com/apis/x"), (error) => error.status === status);
    assert.deepEqual([refused.methods.length, refused.waits], [1, []], String(status));
  }
});

test("reconcile only owned resources, detect drift, and make a second application a no-op", async () => {
  const rows = [{ name: "resources/other", displayName: "same name" }], writes = [];
  const desired = { displayName: "same name", enabled: true, userLabels: { managed_by: OWNER, ops_key: "test" } };
  const client = { list: async () => rows, request: async (url, options) => {
    writes.push(options); const row = { ...options.body, name: "resources/managed" };
    const prior = rows.findIndex((x) => x.name === row.name); if (prior < 0) rows.push(row); else rows[prior] = row; return row;
  } };
  const run = (apply) => reconcileResource({ client, collection: "resources", field: "items", desired, key: "test", apply, changes: [] });
  await run(false); assert.equal(writes.length, 0);
  await run(true); await run(true); assert.equal(writes.length, 1); assert.equal(rows[0].name, "resources/other");
  rows[1].enabled = false; await run(true); assert.equal(writes.length, 2);
  rows.push({ ...rows[1] }); await assert.rejects(run(true), /Duplicate/);
});

test("fleet audit rejects policy, readiness, missing-function and traffic drift; snapshots exclude secrets", () => {
  const raw = { fn: { name: "projects/demo-bikeshed/locations/region/functions/health", state: "ACTIVE", buildConfig: { onDeployUpdatePolicy: {}, environmentVariables: { KEY: "private-value" } }, serviceConfig: { environmentVariables: { SECRET: "private-value" } } },
    run: { status: { conditions: [{ type: "Ready", status: "True" }], latestCreatedRevisionName: "r1", latestReadyRevisionName: "r1", traffic: [{ revisionName: "r1", percent: 100 }] } }, build: {} };
  const good = snapshot([raw]); assert.deepEqual(fleetFindings(good, ["health"]), []);
  assert.ok(!JSON.stringify(good).includes("private-value"));
  for (const mutation of [{ onDeploy: false }, { ready: false }, { latestCreated: "r2" }, { traffic: [{ revisionName: "r0", percent: 100 }] }]) {
    assert.ok(fleetFindings([{ ...good[0], ...mutation }], ["health"]).length);
  }
  assert.deepEqual(fleetFindings([], ["health"]), ["health: missing function"]);
});

test("a cached response, wrong body, error status or network failure cannot satisfy health", async () => {
  const origin = "https://example.invalid";
  const good = () => new Response('{"status":"ok"}', { headers: { "cache-control": "private, no-store" } });
  assert.equal(await probe(origin, async (url) => {
    assert.equal(url.pathname, ENDPOINTS.find((x) => x.fn === "health").path);
    return good();
  }), true);
  for (const response of [new Response('{"status":"ok"}'), new Response('{}', { headers: { "cache-control": "private, no-store" } }), new Response('{"status":"ok"}', { status: 503, headers: { "cache-control": "private, no-store" } })]) {
    assert.equal(await probe(origin, async () => response), false);
  }
  assert.equal(await probe(origin, async () => { throw Error("network"); }), false);
});

test("marker provisioning is create-only, verifies existing bytes and refuses mismatches", async () => {
  let bytes = healthConfig.marker; const calls = [];
  const client = { request: async (url, options) => { calls.push({ url, options }); if (options.method === "POST") throw Object.assign(Error("exists"), { status: 412 }); return bytes; } };
  await ensureMarker(client, "private-test-bucket");
  assert.match(calls[0].url, /ifGenerationMatch=0/); assert.equal(calls[0].options.raw, healthConfig.marker);
  bytes = "different"; await assert.rejects(ensureMarker(client, "private-test-bucket"), /refusing to overwrite/);
});

test("availability requires two failing regions for two minutes and includes repeat notifications", () => {
  const checks = uptimeDefinitions({ origin: "https://example.invalid", directOrigin: "https://direct.invalid" }).map((x, i) => ({ ...x, name: `projects/demo-bikeshed/uptimeCheckConfigs/${i}` }));
  assert.equal(checks.length, 3);
  for (const check of checks.slice(1)) assert.equal(check.httpCheck.path, ENDPOINTS.find((x) => x.fn === "health").path);
  for (const check of checks) { assert.equal(check.disabled, false); assert.equal(check.period, "60s"); assert.equal(check.selectedRegions.length, 3); assert.equal(check.timeout, "10s"); }
  const policies = alertDefinitions({ project: "demo-bikeshed", channel: "channels/test", checks });
  assert.equal(policies.length, 9);
  for (const policy of policies.slice(0, 3)) {
    assert.equal(policy.conditions[0].conditionThreshold.thresholdValue, 1);
    assert.equal(policy.conditions[0].conditionThreshold.duration, "120s");
    assert.equal(policy.alertStrategy.notificationChannelStrategy[0].renotifyInterval, "1800s");
    assert.deepEqual(policy.alertStrategy.notificationPrompts, ["OPENED", "CLOSED"]);
  }
});

test("the stalled-events alert waits out the longest event trigger twice, a run and its retry, so a long run is no stall", () => {
  const triggers = readFileSync(new URL("../functions/src/endpoints/triggers.ts", import.meta.url), "utf8");
  const longest = Math.max(...[...triggers.matchAll(/timeoutSeconds:\s*(\d+)/g)].map((m) => Number(m[1])));
  assert.ok(longest >= 540, `githubReconcile's 540 s at least: ${longest}`);
  const policies = alertDefinitions({ project: "demo-bikeshed", channel: "channels/test", checks: [] });
  const stalled = policies.flatMap((p) => p.conditions).find((c) => c.displayName === "Event processing has stalled");
  assert.ok(stalled.conditionThreshold.thresholdValue >= 2 * longest, `${stalled.conditionThreshold.thresholdValue} s against ${longest} s`);
});

test("runtime maintenance patches only the policy and skips functions already using it", async () => {
  const calls = [];
  const client = { list: async () => [
    { name: "projects/demo-bikeshed/locations/region/functions/health", buildConfig: { automaticUpdatePolicy: {} }, serviceConfig: { environmentVariables: { SECRET: "untouched" } } },
    { name: "projects/demo-bikeshed/locations/region/functions/session", buildConfig: { onDeployUpdatePolicy: {} } },
  ], request: async (url, options) => { calls.push({ url, ...options }); return { done: true }; } };
  assert.deepEqual(await ensureRuntimePolicy(client, { project: "demo-bikeshed", region: "region" }), ["health"]);
  assert.equal(calls.length, 1);
  assert.equal(new URL(calls[0].url).searchParams.get("updateMask"), "buildConfig.automaticUpdatePolicy,buildConfig.onDeployUpdatePolicy");
  assert.deepEqual(calls[0].body, { name: "projects/demo-bikeshed/locations/region/functions/health", buildConfig: { onDeployUpdatePolicy: {} } });
});

test("a delayed audit schedule is not an alert", () => {
  // GitHub delivered the hourly audit about six times a day, up to 6.9 hours apart, so any absence threshold was noise.
  const keys = alertDefinitions({ project: "demo-bikeshed", channel: "channels/test", checks: [] }).map((x) => x.userLabels.ops_key);
  assert.equal(keys.includes("audit_missing"), false);
  assert.equal(keys.some((key) => /audit/.test(key)), false);
});

test("provisioning deletes only owned policies it no longer defines, then the owned heartbeat metric", async () => {
  // serviceLevelObjectives before services: an SLO's address contains "/services" too.
  const fields = ["notificationChannels", "uptimeCheckConfigs", "alertPolicies", "dashboards", "metrics", "serviceLevelObjectives", "services"];
  const store = Object.fromEntries(fields.map((field) => [field, []])), requests = [];
  store.alertPolicies.push({ name: "projects/demo-bikeshed/alertPolicies/retired", userLabels: { managed_by: OWNER, ops_key: "audit_missing" } },
    { name: "projects/demo-bikeshed/alertPolicies/theirs", userLabels: { ops_key: "audit_missing" } });
  store.metrics.push({ name: HEARTBEAT, description: `Managed by ${OWNER}. Hourly audit completed (success or failure).` });
  const client = { list: async (_url, field) => [...store[field]], request: async (url, { method, body }) => {
    requests.push({ url, method });
    const path = url.split("?")[0], field = fields.find((x) => path.includes(`/${x}`)), rows = store[field];
    const index = rows.findIndex((x) => path.endsWith(`/${x.name.split("/").at(-1)}`));
    if (method === "DELETE") { rows.splice(index, 1); return {}; }
    const row = { ...body, name: body.name ?? `projects/demo-bikeshed/${field}/${requests.length}` };
    if (method === "PATCH") rows[index] = row; else rows.push(row);
    return row;
  } };
  const run = (apply) => provisionMonitoring(client, { project: "demo-bikeshed", email: "ops@example.invalid",
    origin: "https://example.invalid", directOrigin: "https://direct.invalid", apply });
  const dry = await run(false);
  assert.deepEqual(dry.changes.filter((x) => x.startsWith("delete:")), ["delete: audit_missing", "delete: audit heartbeat metric"]);
  assert.equal(requests.length, 0);
  await run(true);
  assert.deepEqual(requests.filter((x) => x.method === "DELETE").map((x) => x.url), [
    "https://monitoring.googleapis.com/v3/projects/demo-bikeshed/alertPolicies/retired",
    `https://logging.googleapis.com/v2/projects/demo-bikeshed/metrics/${HEARTBEAT}`,
  ]);
  assert.deepEqual(store.alertPolicies.filter((x) => !owned(x)).map((x) => x.name), ["projects/demo-bikeshed/alertPolicies/theirs"]);
  assert.deepEqual((await run(true)).changes, []);
  store.metrics.push({ name: HEARTBEAT, description: "Someone else's audit counter." });
  assert.deepEqual((await run(true)).changes, []);
  assert.equal(requests.filter((x) => x.method === "DELETE").length, 2);
});

test("provider notifications exclude resolutions, unrelated incidents and routine description updates", () => {
  const policy = alertDefinitions({ project: "demo-bikeshed", channel: "channels/test", checks: [] }).find((x) => x.userLabels.ops_key === "provider_incident");
  // Pin the API filter, rather than a local reimplementation of Cloud Logging matching.
  assert.equal(policy.conditions[0].conditionMatchedLog.filter,
    'log_id("servicehealth.googleapis.com/activity") AND jsonPayload.category="INCIDENT"' +
    ' AND jsonPayload.state="ACTIVE" AND jsonPayload.detailedState="CONFIRMED"' +
    ' AND jsonPayload.relevance=("IMPACTED" OR "RELATED")' +
    ' AND (labels."servicehealth.googleapis.com/new_event"="true" OR labels."servicehealth.googleapis.com/updated_fields":("state" OR "relevance"))');
  assert.equal(policy.severity, "WARNING");
});

test("dashboard reconciliation tolerates the API omitting default empty scalar fields", () => {
  const desired = dashboardDefinition("demo-bikeshed");
  // Protobuf JSON leaves out a scalar at its default. The error-budget chart's threshold at 0 came back with no value,
  // and every audit would have reported the dashboard as drift.
  const api = JSON.parse(JSON.stringify(desired, (_key, value) => value === "" || value === 0 || value === false ? undefined : value));
  assert.equal(api.gridLayout.widgets.find((x) => x.title === "Error budget remaining").xyChart.thresholds[0].value, undefined);
  assert.ok(matchesShape(api, desired));
  api.gridLayout.widgets[1].xyChart.dataSets[0].timeSeriesQuery.timeSeriesFilter.filter = "wrong metric";
  assert.equal(matchesShape(api, desired), false);
});

test("availability is held to 99.9% per region of the hosted probe, each SLO reading only its own region", () => {
  const hosted = uptimeDefinitions({ origin: "https://example.invalid", directOrigin: "https://direct.invalid" }).find((x) => x.userLabels.ops_key === "health_hosted");
  const slos = sloDefinitions({ project: "demo-bikeshed", check: { ...hosted, name: "projects/demo-bikeshed/uptimeCheckConfigs/hosted-id" } });
  // One per region the probe runs from: a region added without its SLO would go unmeasured.
  assert.equal(slos.length, hosted.selectedRegions.length);
  // Pin the API filters. A filter matching two regions counts a minute good if either passed, which scored 2026-11-30 at 100%.
  const probe = 'metric.type="monitoring.googleapis.com/uptime_check/check_passed" AND resource.type="uptime_url" AND metric.labels.check_id="hosted-id" AND ';
  assert.deepEqual(slos.map((x) => x.desired.serviceLevelIndicator.windowsBased.goodBadMetricFilter), [
    probe + 'metric.labels.checker_location="usa-oregon"',
    probe + 'metric.labels.checker_location="usa-virginia"',
    probe + 'metric.labels.checker_location=monitoring.regex.full_match("eur-.*")',
  ]);
  for (const { desired } of slos) {
    assert.equal(desired.goal, 0.999);
    assert.equal(desired.rollingPeriod, "2592000s");
    assert.equal(desired.serviceLevelIndicator.windowsBased.windowPeriod, "60s");
    assert.ok(owned(desired));
  }
  assert.deepEqual(slos.map((x) => x.id), ["hosted-health-usa-oregon", "hosted-health-usa-virginia", "hosted-health-europe"]);
});

test("the budget alert fires on two bad minutes from one region within an hour, and not on one", () => {
  const policy = alertDefinitions({ project: "demo-bikeshed", channel: "channels/test", checks: [] }).find((x) => x.userLabels.ops_key === "availability_budget_burn");
  assert.deepEqual(policy.notificationChannels, ["channels/test"]);
  assert.deepEqual(policy.conditions.map((x) => x.conditionThreshold.filter),
    availabilitySlos("demo-bikeshed").map(({ name }) => `select_slo_burn_rate("${name}", "3600s")`));
  // A 60 s window is 1/60 of the lookback, so this is the whole rule in the SLO's own units.
  const burn = (badMinutes) => badMinutes / 60 / (1 - AVAILABILITY_GOAL);
  for (const { conditionThreshold: condition } of policy.conditions) {
    assert.equal(condition.comparison, "COMPARISON_GT");
    assert.equal(condition.duration, "0s");
    assert.equal(condition.aggregations, undefined);
    assert.ok(burn(1) < condition.thresholdValue, "one bad minute is a blip, and fired nine times in thirty days");
    assert.ok(burn(2) > condition.thresholdValue, "two in an hour is how both Hosting incidents looked");
  }
  assert.deepEqual(policy.alertStrategy.notificationPrompts, ["OPENED", "CLOSED"]);
  assert.equal(BURN.lookback, "3600s");
});

test("the dashboard shows each region's availability against 99.9% and its remaining budget", () => {
  const widgets = dashboardDefinition("demo-bikeshed").gridLayout.widgets;
  const names = availabilitySlos("demo-bikeshed").map((x) => x.name);
  const chart = (heading) => widgets.find((x) => x.title === heading).xyChart;
  const filters = (heading) => chart(heading).dataSets.map((x) => x.timeSeriesQuery.timeSeriesFilter.filter);
  assert.deepEqual(filters("Availability, rolling 30 days (target 99.9%)"), names.map((name) => `select_slo_compliance("${name}")`));
  assert.equal(chart("Availability, rolling 30 days (target 99.9%)").thresholds[0].value, 0.999);
  assert.deepEqual(filters("Error budget remaining"), names.map((name) => `select_slo_budget_fraction("${name}")`));
  assert.equal(chart("Error budget remaining").thresholds[0].value, 0);
});

test("provisioning creates the service, then its SLOs by fixed id, then the alert, and repairs SLO drift with a mask", async () => {
  // serviceLevelObjectives before services: an SLO's address contains "/services" too.
  const fields = ["notificationChannels", "uptimeCheckConfigs", "alertPolicies", "dashboards", "metrics", "serviceLevelObjectives", "services"];
  const store = Object.fromEntries(fields.map((field) => [field, []])), lists = [], writes = [];
  const client = {
    list: async (url, field) => { lists.push(url); return [...store[field]]; },
    request: async (url, { method, body }) => {
      const [path, search = ""] = url.split("?"), query = new URLSearchParams(search);
      writes.push({ method, path, query });
      const rows = store[fields.find((x) => path.includes(`/${x}`))];
      if (method === "PATCH") {
        const index = rows.findIndex((x) => path.endsWith(`/${x.name.split("/").at(-1)}`));
        rows[index] = { ...body }; return rows[index];
      }
      const id = query.get("serviceId") ?? query.get("serviceLevelObjectiveId") ?? String(writes.length);
      const row = { ...body, name: `${path.replace(/^https:\/\/[^/]+\/v\d\//, "")}/${id}` };
      rows.push(row); return row;
    },
  };
  const run = (apply) => provisionMonitoring(client, { project: "demo-bikeshed", email: "ops@example.invalid",
    origin: "https://example.invalid", directOrigin: "https://direct.invalid", apply });
  const dry = await run(false);
  assert.deepEqual(dry.changes.filter((x) => /service|slo_/.test(x)), ["create: service", "create: slo_usa_oregon", "create: slo_usa_virginia", "create: slo_europe"]);
  assert.equal(lists.some((url) => url.includes("/serviceLevelObjectives")), false, "a planned service has no SLOs to list");
  assert.equal(writes.length, 0);
  await run(true);
  const at = (match) => writes.findIndex(match);
  const service = at((x) => x.query.get("serviceId") === SERVICE_ID);
  const slo = at((x) => x.query.has("serviceLevelObjectiveId"));
  const policy = at((x) => x.path.endsWith("/alertPolicies"));
  assert.ok(service >= 0 && service < slo && slo < policy, "each thing exists before what reads it");
  // The dashboard and the alert name these before they exist, so the ids must be the fixed ones.
  assert.deepEqual(store.serviceLevelObjectives.map((x) => x.name), availabilitySlos("demo-bikeshed").map((x) => x.name));
  assert.deepEqual((await run(true)).changes, []);
  const before = writes.length;
  store.serviceLevelObjectives[1].goal = 0.99;
  assert.deepEqual((await run(false)).changes, ["update: slo_usa_virginia"]);
  await run(true);
  const patch = writes.slice(before).find((x) => x.method === "PATCH");
  assert.match(patch.path, /\/serviceLevelObjectives\/hosted-health-usa-virginia$/);
  assert.equal(patch.query.get("updateMask"), "displayName,goal,rollingPeriod,serviceLevelIndicator,userLabels");
  assert.equal(store.serviceLevelObjectives[1].goal, 0.999);
  assert.deepEqual((await run(true)).changes, []);
});
