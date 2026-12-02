# Monitoring and manual recovery

The hourly audit and Cloud Monitoring report problems; neither pauses, rolls back nor redeploys production. The normal all-functions deployment remains. `/health` reads Firestore and a fixed private Storage marker on every request. The exact path `/healthz` returned a front-end 404 on the real deployment, while `/health` reached the handler; the production route is therefore `/health`. It returns only a status, within five seconds, with `private, no-store` on success, failure, HEAD and unsupported methods (SPEC §2). A missing Firestore operational document is acceptable; a missing or different Storage marker is not. This proves dependency access, not a signed-in user's document workflow.

## Bootstrap

Use an explicit operator account and deployment values from gitignored config. The operator needs Monitoring administration, log-metric management and Storage object creation/read. Enable the Monitoring, Logging and Personalized Service Health APIs. Deploy the health function before creating the uptime checks.

```sh
node scripts/ops.mjs marker --project "$PROJECT" --account "$OPERATOR" --bucket "$BUCKET" --apply
node scripts/ops.mjs provision --project "$PROJECT" --account "$OPERATOR" --origin "$ORIGIN" --email "$INCIDENT_EMAIL"
node scripts/ops.mjs provision --project "$PROJECT" --account "$OPERATOR" --origin "$ORIGIN" --email "$INCIDENT_EMAIL" --apply
```

Provisioning first shows the diff, then reconciles only resources labeled `managed_by=bikeshed-ops-v1`. It refuses duplicates, and deletes a labeled alert policy that is no longer defined, so removing a definition removes the live alert. Run it a second time: `changes` must be empty. Marker creation uses a create-only precondition and never overwrites a different object.

Use a dedicated operations service account with Cloud Functions Viewer, Cloud Run Viewer, Cloud Build Builds Viewer, Monitoring Viewer, Logging Viewer, Service Usage Viewer and Logs Writer. Its sole write permission is log output; it has no deployment, IAM or document-data permissions. Reuse the deployment's Workload Identity provider with a separate service-account binding restricted to this repository's main branch. Add `PRODUCTION_OPS_SERVICE_ACCOUNT`, `PRODUCTION_PUBLIC_ORIGIN` and `PRODUCTION_INCIDENT_EMAIL` as repository secrets. Existing project and provider secrets are reused. No JSON service-account keys are needed.

**A public repository's schedule can stop.** GitHub disables scheduled workflows in a public repository after 60 days without repository activity, and nothing alerts when the hourly audit stops running. `gh workflow enable operations` turns it back on. The Cloud Monitoring uptime checks run on Google's side and do not depend on it.

The deployer also needs Cloud Build Builds Viewer for evidence and Logs Writer for the post-deploy audit. Create the marker once with the operator identity; the deployer needs no new private-bucket write access.

Enable GitHub notification settings → Actions → Email → failed workflows only for the operator. It is the only path when Google authentication or Logging fails. The audit is requested hourly, not guaranteed hourly, and nothing alerts when its schedule stops without failing; the workflow's run history is where to look. Minute-by-minute uptime checks run independently in Cloud Monitoring and remain the application availability signal.

Every read the deploy evidence and the audit make (one Cloud Run read per function, among others) is retried after 1, 2 and 4 s when Google answers 429 or a 5xx. Writes are never repeated. Without the retry, a single 503 among those reads failed the deploy before anything deployed. That happened three times on 2026-10-28. So a failure that still reads "HTTP 503" has outlasted four tries, about 7 s.

## Signals

| Signal | Trigger |
|---|---|
| Landing, hosted health, direct health | Every minute from Oregon, Virginia and Europe; two locations failing for two minutes |
| Availability budget | One region's hosted health probe failing for two minutes within an hour: a burn rate over 25 across 3600 s against its 99.9% objective |
| Backend errors | At least five server errors in five minutes |
| Startup/readiness | Ready condition changes to false in Cloud Run system-event logs |
| Event delivery | Eventarc subscription oldest unacknowledged message over five minutes for two minutes |
| Deployment/audit | Failed production workflow or failed/drifting audit |
| Provider | New or materially changed, active confirmed incident with `IMPACTED` or `RELATED` relevance |
| Runtime maintenance | Monday 16 UTC: actual function build older than fourteen days |

All notifications go to the configured email. Availability incidents send recovery notifications and repeat after thirty minutes while unresolved. Provider warnings exclude resolved/emerging incidents, unrelated locations and description-only updates. They alert on a new event or a state/relevance change; follow the provider incident for subsequent updates. A provider warning does not by itself establish an application outage. The provider filter uses the [documented Service Health log fields](https://docs.cloud.google.com/service-health/docs/logs). Log-based alerts throttle to thirty minutes; their automatic closure is **not** evidence of recovery. The dashboard shows each region's availability against the 99.9% line, the error budget left, uptime, backend errors, p95 latency and event backlog. The audit checks the desired monitoring definitions, enabled channel, Service Health API, ready revisions, traffic and runtime policy.

Runtime security updates apply on deployment. `preserveExternalChanges` keeps the operator-set policy; the deployment explicitly sets it on new or drifting functions. A metadata-only policy patch can rebuild a function, so only the deployment/operator identity runs it. The audit never does. A Firebase "Skipped (No changes detected)" is not a runtime refresh. When reminded, plan and execute an actual rebuild, verify its Cloud Build completion time, and observe production. No scheduled production refresh is enabled.

There is no missing-audit alert. GitHub delivered the hourly schedule about six times a day, every run successful, with gaps up to 6.9 hours, so a two-hour and then a six-hour absence alert each fired on normal delivery. If reliably hourly metadata inspection becomes necessary, move the trigger to a scheduler with a delivery guarantee instead of alerting on GitHub scheduling delays.

### Availability

Availability is the hosted health probe passing, because that probe takes a reader's path: Hosting, the route to Cloud Run, the function, Firestore and Storage. It is held to 99.9% of minutes over a rolling 30 days, about 43 bad minutes, in **each** region on its own, under the service `bikeshed` in Cloud Monitoring's SLO pages. A minute counts as good if any probe in it passed. That is the windows-based rule, and it is why there is one objective per region: one across all three would count a minute good whenever any region passed, and scored the [2026-11-30 incident](incidents/2026-11-30-hosting-routing.md) 100%. Real-traffic 5xx are not the measure, because a failure in front of Cloud Run never reaches its counts. The budget alert fires on two bad minutes from one region within an hour. Replayed over the 30 days before it was added, that fired on 2026-11-11 and 2026-11-30, both Hosting incidents, and on nothing else. It closes about an hour after the last bad minute, when that minute leaves its window. `provision` keeps the objectives, the alert and the dashboard's two charts, and the audit reports any drift from them. Change the target or the threshold in `scripts/lib/ops-monitoring.mjs` and nowhere else.

### GitHub sync's function and triggers

Four functions belong to GitHub sync ([ADR 0054](../architecture/adr/0054-a-folder-can-be-kept-in-step-with-github.md), SPEC §27): the HTTP function `github`, which answers `/github` and its ops, GitHub's way back to `/github/callback`, and GitHub's deliveries to `/github/webhook`; the two Firestore triggers `githubDocEvents` and `githubFolderWrites`, which write a short-lived note, a kick, when something changes inside a synced folder; and `githubReconcile`, which runs a pass for each kick, holding the connection's lease. They are in the endpoint table like every other function, so the fleet audit already checks them and nothing in `scripts/ops.mjs` needed to learn their names: `functionNames()` in `scripts/lib/endpoints.mjs` supplies the list, and for each name the audit reports `missing function`, `revision not ready`, `runtime policy drift` or `traffic not on latest ready revision`. An audit that passes has found all four, each on its latest ready revision.

**A healthy deployment** looks like this. The audit is clean. `curl -si https://<deployment>/github` answers `200` with `{"available":false}` and `cache-control: private, no-store` for a caller who is not signed in, whatever the switch says. While `BIKESHED_GITHUB_SYNC` is `off` the triggers run on every document event and every folder write and return at once, so they show up in the invocation counts of a busy deployment and do nothing. Nothing is logged about them in normal running, and `githubKicks` stays empty until a folder is connected. After that, a handful of fresh kicks is normal: each change inside a connected folder, each push to its branch and each op writes one, marking or unmarking a tree writes one for each folder in it, and each expires after about a day. A trigger that throws is retried, and its error is in that function's own log (`gcloud logging read 'resource.labels.service_name="githubdocevents"' --project <id> --limit 20`, or `githubfolderwrites`, `github` and `githubreconcile` in place of the name); no alert is defined for any of them, so look there if kicks are missing from a folder that is synced, or a folder stays at "Connecting".

**What the logs say.** GitHub sync writes only these lines, each a warning, and none names a code, a token, a payload or a signature:

| Line | From | What it means |
|---|---|---|
| `[github] webhook <event> refused: <reason>` | `github` | a delivery was refused: `bad signature` (401), `too large` (413, over 2 MB), `no body` or `not json` (400). `<event>` is the `X-GitHub-Event` it named, or `?`. One now and then is a stranger knocking; every `push` refused means `GITHUB_WEBHOOK_SECRET` is not the App's webhook secret |
| `[github] connect failed: <cause>` | `github` | GitHub did not answer a connect as the App. `GitHub answered 401` is GitHub refusing the App's own credential, a private key or App id that is wrong; a cause ending `(transient)` is GitHub not answering |
| `[github] finish failed: <cause>` | `github` | the sign-in code could not be exchanged, or the person's repositories read. `GitHub refused the code: incorrect_client_credentials` is a wrong `GITHUB_CLIENT_SECRET`; `GitHub refused the code: bad_verification_code` is a code spent or too old; GitHub's word is logged as it gives it only when it is lower-case letters and underscores, and as `unknown` otherwise. A cause ending `(transient)` is GitHub not answering |
| `[github] connect: the kick failed: <cause>` | `github` | a connect stood, but its kick was not written; each root's new marker kicks the connection anyway |
| `[github] not configured` | `githubReconcile` | a kick arrived while the reconciler has no private key or App id; nothing was changed |
| `[github] reconcile: the lease was not released: <name>` | `githubReconcile` | a pass that failed could not let its lease go; the lease ends by itself ten minutes after it was taken |

A `<cause>` is GitHub's status, an error's name, or GitHub's refusal word, never its message. Against a local stack, an empty `POST`, a `ping` sent with no signature, and the e2e spec's `push` with its body changed after signing logged these, in the emulator's log:

```
[github] webhook ? refused: no body
[github] webhook ping refused: bad signature
[github] webhook push refused: bad signature
```

`githubReconcile` also fails, and is retried, whenever a pass meets a transient answer from GitHub or Firestore. An occasional `LeaseHeldElsewhere: another attempt for this event holds the connection's lease` is a second delivery of a kick waiting for the first. The same failure over and over for one connection, with a folder at "Connecting" or "Disconnecting" for more than ten minutes, is a pass that dies every time it runs; the operator runbook says what to do ([When a connection goes wrong](overview.md#8-when-a-connection-goes-wrong)). The log lines and the service names above are checked on a real deployment after the release. `gcloud firestore fields ttls list --project=<id>` shows the two expiry policies ([overview](overview.md#7-what-the-automatic-deletions-remove)).

### The Trash's daily job

`purgeExpiredTrash` runs once a day at 03:17 UTC and logs one entry to its own function log, `trash_purge`, with what it did: `documents` and `folders` deleted forever, `finished` (purges an earlier run left part way), `more` (it stopped at its deadline with more to do, which the next run carries on) and `ms`. Read it with `gcloud logging read 'resource.labels.service_name="purgeexpiredtrash" AND jsonPayload.event="trash_purge"' --project <id> --limit 7`. A `more: true` several days running means the Trash fills faster than a run empties it. No entry for a day means the job did not run: Cloud Scheduler's job for the function shows its last attempt (docs/operations/overview.md, "When something is wrong"). It writes to its own log rather than `bikeshed-ops` because that log is written from GitHub's runners, and giving the runtime identity a logging role for one line a day is a grant nobody needs. The fleet audit already checks the function itself, as it checks every one in the endpoint table.

`applyExpiries` runs every hour and logs one entry the same way, `expiry_applied`: `documents` and `folders` made private, `trashed` (past their date but in the Trash, left until a Restore), `skipped` (cleared, moved or gone between the query and the transaction), `more` and `ms`. Read it with `gcloud logging read 'resource.labels.service_name="applyexpiries" AND jsonPayload.event="expiry_applied"' --project <id> --limit 24`. Its first run after the release that added it converts every document and folder already past its date, so a large count then is expected. An hour with no entry means it did not run, and every document past its date stays frozen and its owner's alone until it does.

## Incident response

1. Check the dashboard's availability by region and error budget, then the three probes. A healthy landing with failing health probes points to backend/dependencies. Hosted-only failure suggests routing; direct failure removes Hosting from the path. Inspect affected revisions and provider health before deciding the cause.
2. Preserve the previous successful workflow's evidence and the failing run's `deployment-evidence` artifact. These allowlisted metadata snapshots contain revision, build, runtime, source-reference/config hashes and traffic, plus the checked-out commit and file hashes. Compare the previous successful deployment's manifest with the new one; a source-reference hash alone does not establish equal archive contents. Artifacts contain no environment values, credentials, user content or raw request logs. Artifacts expire in thirty days; retain selected incident evidence privately before expiry.
3. If deployment is worsening the incident, an operator may set `DEPLOY_PAUSED=true`. Record its prior value and restore that value afterward. No alert changes this switch. A traffic rollback helps only when its target revision can actually start; test it before routing users to it.
4. Compare application source and actual build/runtime evidence. Shared startup failure across unchanged old and new revisions can be a platform/runtime failure. Do not call that hypothesis a confirmed provider root cause without provider evidence. Preserve logs and operation IDs for escalation.
5. Apply a reviewed fix, runtime rebuild or known-good release manually. Verify every function active, latest revision ready, traffic at 100%, and on-deploy runtime policy. Verify fresh public and direct health and one authenticated private document in a normal browser. Observe at least fifteen clean minutes (startup errors, backend errors, health and event backlog) before closure.

## Delivery drill

Create a temporary copy of an uptime check with a deliberately impossible body matcher and a dedicated alert pointing to the real email channel. Do not break an application dependency. Wait for the incident and confirm the email actually arrives. Restore the correct matcher; wait for recovery and its email. Delete only the temporary check and policy. A successful API response alone does not prove email delivery. Repeat after changing recipients and periodically.
