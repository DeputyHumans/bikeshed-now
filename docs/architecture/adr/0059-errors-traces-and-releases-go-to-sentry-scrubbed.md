# 0059 — Errors, traces and releases go to Sentry, scrubbed

**Status** Accepted · **Spec** §8, §12, §15

## Context

Nothing reported a failure that happened in a reader's browser. The app had no error listener and no error boundary, so a broken page was known only if somebody wrote to say so. Function errors went to Cloud Logging, as a line with no release, no commit and no TypeScript, and a handler that caught an error and answered 500 left nothing to find but that line.

Any reporter here has three constraints the usual setup ignores. The app renders private documents in a same-origin frame. A document's address is often the confidential thing (§15). And consent is already a per-visitor decision with an account opt-out beside it.

## Decision

1. **Sentry, for the browser app (the app and the embed page) and for every function.** Not the `bikeshed` CLI. A deployment without a DSN loads nothing and sends nothing, and neither does the emulator.
2. **Errors need no consent; everything that records the visit does.** An error report and an anonymous release-health session are sent for every visitor, because they say what broke, not who was there. Tracing, profiling, console logs, metrics and Replay start in the browser only once the visitor allows them in the consent card or the embed's bar, including partway through a page. A signed-in person's analytics opt-out stops every report, errors included: until their account's answer is read, reports are held, up to thirty, and an opt-out drops them.
3. **Nothing names a person, a document or the deployment.** One scrubber, in the browser and its twin in the functions, runs in every hook Sentry has, for events, spans, logs, metrics, breadcrumbs and replay events. It keeps the words of this app's own routes and replaces every other path segment with `:id`, every address with `[email]`, and drops the person, as a `user` object or as the flat `user.*` attributes a log or a metric carries, along with cookies, query strings and the cloud project id. The SDKs are told to collect no user, no cookies, no bodies, no query parameters, no database queries and no stack-frame variables. The scrubber returns a copy, because a payload can hold the caller's own objects. The two twins are held together by shared vectors, `functions/test/fixtures/scrub-vectors.json`, never by comparing one with the other.
4. **A replay shows no words and no document.** It records only a session that had an error, never a sample of ordinary ones. Every text node and input is masked, every picture and video blocked, every frame blocked whole, so a document is never in it, and attributes that carry words or addresses are masked too.
5. **Every request is traced, and profiled.** Sampled in full while the traffic is a small team's. In the browser, page loads, navigations and same-origin API calls, joined to the function's spans by trace headers that go only to this origin. The server continues a trace only from its own organisation's client. A browser profile needs `Document-Policy: js-profiling`, which Hosting sends on every path.
6. **Source maps and releases.** A release is `bikeshed@<version>`. Every build puts a debug id in each file and its map, the same id for the same bytes, so a frame finds its TypeScript whichever build made it, and names its sources from the repository's root, `app/src/…` and `functions/src/…`, so a frame reads as the file it is and links to GitHub. The deploy job, given a token, uploads both surfaces' maps, sets the release's commits, and, once production answers, finalizes it with a deploy. The token is given only to the steps that use it, and a Sentry failure never fails a deploy.
7. **Errors a handler catches are reported.** Where a handler answers 500 or 503 for an error it caught, it reports it and waits up to two seconds for the report to leave first. The two scheduled jobs check in as cron monitors.
8. **The budgets move.** `@sentry/browser` is the app's ninth runtime dependency, loaded after first paint in its own chunk, with Replay and tracing in a second chunk only consent loads. `@sentry/node` and `@sentry/profiling-node` make the functions' eager budget eleven: `instrument.ts` must run before `firebase-functions` loads, so it cannot be lazy.
9. **FSL, for Sentry's own packages only.** Sentry's command-line tool, which `@sentry/node` itself depends on, is FSL-1.1-Apache-2.0. `check:licenses` accepts that licence for `sentry`, `@sentry/*` and `@sentry-internal/*` and for nothing else. No function loads the tool; `wiring.test.js` fails if a cold start does.
10. **Metrics count what the server did, in words from a list.** The functions send the runtime's memory, CPU and event-loop gauges every 30 s, and count publishes by outcome and channel with each new version's size, MCP tool calls by tool, protocol revision and outcome with how long each ran, requests `/mcp` refused before any method ran, Markdown readings by what came of them with their time and length, and each scheduled run with its report's counts. One module, `functions/src/lib/metrics.ts`, names every metric and is the only caller of Sentry's metrics API. Every attribute is a word from a closed list, never a value taken from a request, and the scrubber sees them anyway. The browser sends none.

## Consequences

- A broken page and a failed request are reported with their release, their TypeScript and, with consent, the steps before them.
- Error reports are sent before a signed-out visitor answers the consent card. That is a choice, and the privacy notice says it.
- A route word added to the app and not to the scrubber's list is reported as `:id`. That loses detail, never privacy.
- A document's words in prose, such as a slug quoted in an error message without a slash, are not recognised. The scrubber is a backstop, and code still must not put a title or slug into a message.
- A cold start loads Sentry: measured locally at 124 ms before, 203 ms after with a DSN. The functions' deploy grows by the CLI package, about 20 MB, which nothing loads.
- Ad blockers drop some browser reports. No tunnel is built.
- Sentry's quota bounds the full sampling.
- Sentry holds counts a log would need a query to add up: how often a publish is identical bytes, which revision MCP clients speak, how many readings are cut short. The runtime gauges add a few data points per instance every 30 s to the quota.

## What would change this

- A cold start in production more than 300 ms slower than before. Then the functions report errors only, loading Sentry when one happens.
- A slug, title, address or project id found in anything Sentry stored. Then the event type that carried it stops until the scrubber is fixed, and Replay stops for good if it was a replay.
- The quota spent before the month ends. Then traces and profiles are sampled.
- Sentry relicensing its SDKs away from a permissive licence. Then the scoped exception goes, and the SDK with it.
- An attribute of a metric found holding an id, a name or an address. Then that metric stops until its list is fixed.
