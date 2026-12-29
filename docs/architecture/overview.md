# Architecture

`docs/architecture/spec.md` says what the system does and is normative. This file says why it is shaped this way, and — more usefully — what it deliberately is not.

The individual decisions, with their costs and their reversal conditions, are in [`adr/`](adr/) — fifty-six records of about thirty lines each.

## The one-paragraph version

A document is a series of immutable versions, each a list of files stored once in a private bucket. One Cloud Function decides who may read them: it authenticates the caller, checks an ACL, and streams — or, for video and audio, hands the reader a Storage link that lives ten minutes, because Storage answers the byte ranges a player asks for ([ADR 0037](adr/0037-a-pages-files-sit-beside-it.md)). The browser renders them in a **same-origin** iframe, which is what makes highlight-anchored commenting possible at all: the parent app can drive annotation directly on `contentDocument` without injecting anything into the document. Everything else — versions, folders, teams, presence, provenance — exists to make that one arrangement safe and useful.

## Five load-bearing decisions

### 1. Same-origin iframe, nothing injected

The alternative is a sandboxed cross-origin frame with an injected `annotator.js` and a `postMessage` protocol. That buys isolation and costs a message protocol for every DOM operation, plus a script inside the user's document that must never be serialized back.

We keep same-origin and pay for it with an explicit **trust model** (SPEC §6c): a document that did not come from a trusted publisher renders with `sandbox="allow-same-origin"` and no `allow-scripts`, so its JS cannot read the app origin's auth token. Annotation and editing keep working because they are parent-driven — `contentEditable` and `execCommand`, not iframe scripts.

See `adr/0001-same-origin-iframe.md`. Another site may frame a document too, but only through the embed page, `/embed/<id>`, which frames the bytes the same way and is not the app (`adr/0031-a-document-can-be-embedded-in-another-site.md`).

### 2. `execCommand`, not a schema editor

ProseMirror, Slate and Lexical all normalize a document into their own schema. For hand-authored HTML — a deck with inline SVG, a `<details>` tree, a scroll observer — normalizing is destruction. The editor here edits the **actual authored DOM**, which is why `serializeCleanHtml` can guarantee a round trip.

`execCommand` is deprecated and awkward. It is also the only API that edits a document in place without first deciding what a document is allowed to contain.

See `adr/0007-execcommand-over-schema-editor.md`.

### 3. Denormalized `members`, one query, one provable rule

`members` is a flat array of lowercased emails: the owner, direct grants, grants inherited from the parent folder chain, and team grants expanded to the people in them. It is simultaneously the read gate and the workspace query key.

This is the single most constraining fact in the system. Firestore `list` rules must be **statically provable from the query constraints** — they are not filters — so the rule can only be `request.auth.token.email in resource.data.members`. That forbids a transformed expression like `email.lower()`, which is why emails are stored lowercased as an invariant, and it is why teams expand server-side into emails rather than appearing in `members` as ids.

The cost is write fan-out: sharing a folder, or removing someone from a team, recomputes every affected document. A single BFS visits parents before children; each node's transaction reads its current grants, parent and teams so concurrent changes cannot overwrite one another from stale snapshots. **A 50-person team granted on 200 documents is 200 writes.** A folder's documents are written 16 at a time, since each needs only its folder: one at a time, a move of 300 documents took 47 of the 60 seconds a request has. A folder somebody filed documents in with a grant recomputes those documents as well, and each such grant is one more read in every recompute of the document, which is why a document gives access through at most 20 of them ([ADR 0055](adr/0055-a-shared-document-can-be-filed-in-its-readers-folders.md)). For a small-team tool that is the right trade. At 10,000 documents it would not be, and the fix would be a job queue — stated here so nobody discovers it in production.

See `adr/0006-denormalized-members.md` and `adr/0004-email-keyed-acl.md`.

### 4. Content-hash idempotency, with two implementations held together by a fixture

Re-publishing identical bytes is a no-op. That makes `publish` safe to run in a loop, safe in CI, and safe for an agent that cannot remember what it already did. A version lists its files and each file is stored once per document, so the hash is taken over that list, and a version that changes one file reads and writes only that file ([ADR 0036](adr/0036-a-version-lists-its-files-each-stored-once.md)).

The hash has two implementations — ESM for the scripts, CommonJS for the functions — because those runtimes cannot share a module. They are pinned to a **shared golden-vector fixture**, not to each other: a port-vs-port comparison drifts together, a fixture does not. Both framings, v2 over the file list and v1 over the bytes for older versions, are frozen in SPEC §9.1.

### 5. Generated security rules

`.rules` files cannot import and the Firebase toolchain has no preprocessor, so the identity gate would otherwise be hand-copied into four places that drift silently. It is written once in `config/access-policy.json` and rendered by pure functions into four **committed** artifacts, byte-compared in CI.

Committed rather than gitignored because a security boundary that is not in git is not reviewable and has no diff history.

See `adr/0005-generated-rules.md`.

## Shape

```
config/          the identity gate, and the templates it renders
tools/           the renderer
firestore.rules  database.rules.json     GENERATED, committed
functions/       Cloud Functions v2 (CommonJS) — every server-side decision
scripts/         operator CLIs (ESM) — provision, publish, withdraw, tear down
cli/             the end-user `bikeshed` CLI — PAT auth, HTTPS only
app/             React 18 + Vite 6 + TypeScript strict
content/         the guides at /docs and /docs/developers, sample bundles, and the
                 built-in templates and design systems
rules-tests/     the rules suite, against the emulator
```

**The ESM/CommonJS split is deliberate.** Functions are CommonJS because that is what the Cloud Functions Node runtime wants; scripts are ESM because `node:util parseArgs` and top-level await make small CLIs pleasant. Four pairs of modules are duplicated across the boundary on purpose — `hash`, `membership`, `policy`, `transaction-receipts` — with parity tests and shared expected results. The receipt pair bounds native retry bookkeeping consistently in both runtimes.

## What this is not

Each line below is a decision, not a gap. If you want to change one, the bar is a written argument in a pull request, not a dependency.

- **No operational transform.** Document state IS merged: several people may type into one document at once, by a Yjs CRDT bound to the DOM without a schema ([ADR 0010](adr/0010-crdt-for-shared-document-state.md)). OT is the alternative that was not taken — it needs a central server to order operations, which this architecture does not have and does not want. The single-holder edit lock this replaces is withdrawn; ADR 0010 records both why it was chosen and why it was reversed.
- **No suggesting mode in the editor, and no structural suggestions.** A suggestion is one text replacement, proposed from a selection and accepted as an ordinary edit in the approver's own session, and nothing is merged ([ADR 0013](adr/0013-suggestions-applied-as-an-edit.md)). An agent's accept is the one the server makes, in the source, only where it is certain, and refused otherwise ([ADR 0015](adr/0015-agents-decide-as-approvers.md)).
- **No plugin system.** Nothing has asked for an extension point twice.
- **No theming engine.** One palette, swapped by editing twelve tokens. A document's design is not a theme of the app: it is compiled into the document's own files ([ADR 0044](adr/0044-a-document-design-is-content.md)). The built-in designs are ordinary design systems, filed in ordinary folders that superadmins keep ([ADR 0046](adr/0046-built-ins-live-in-platform-folders.md)), and the app's own look never changes with them.
- **No i18n.** No second locale is in sight, and retrofitting is mechanical.
- **No multi-tenancy.** One deployment is one workspace; folders already group.
- **No SSO or SCIM.** This is a self-hosted tool for small teams. If you need directory sync, you need a different product, and the README says so. One narrow exception: an operator may trust an organisation's issuer, such as a Claude workspace's, to connect an app for people who already have accounts here, and each person can turn that off for good ([ADR 0026](adr/0026-an-organisation-may-connect-its-people.md)). It never creates an account and never signs anyone in to the web app.
- **No search index.** The workspace filter is client-side over a set that fits in memory. Finding a template or a design is the same: words matched over lists of a few hundred items, and facets derived from each design's own tokens when it is published, so nothing is tagged by hand and no index has to be kept in step (SPEC §25).
- **No mobile app.** The web app is responsive to 320px and touch-parity-tested, in Chrome and in WebKit, whose sandboxed frames deliver no events (SPEC §6).
- **No admin console.** The CLIs are the admin surface, and they are auditable. The built-in catalogue is kept the same way: published from `content/` by `publish-catalogue.mjs`, opened by its keepers' own tokens through the deployment, and edited in the browser as any folder is.
- **No catalogue of strangers' templates.** Built in is what the deployment's superadmins keep. A stranger's public template is never listed, so nobody's work reaches every account by being made public (SPEC §26).
- **No image rendering on the server.** An artboard downloads as an image drawn in the reader's own browser, as covers and image exports are ([ADR 0047](adr/0047-artboards-download-as-images.md)); a function never runs a browser. The built-ins' covers are drawn the same way, by the operator's script in a headless Chrome outside the deployment, and uploaded as an editor's browser uploads one (SPEC §6d).
- **No rate limiter.** CDN caching is the cost defence for public documents; App Check is the named hook if abuse appears. Large uploads are bounded without one: an upload session holds at most 200 MB of one account's, under that account's own prefix, and the bucket deletes it after a day ([ADR 0038](adr/0038-large-media-go-straight-to-storage.md)).
- **No deletion without a way back first.** Deleting moves a document, or a folder with everything in it, to the owner's Trash, where it is theirs alone and frozen until they restore it ([ADR 0024](adr/0024-deletion-goes-through-a-trash.md), SPEC §4). It is deleted forever 30 days later, or sooner by its owner in the browser with a code emailed to them, never by an agent; a deleted document leaves a tombstone so its id is never reused ([ADR 0025](adr/0025-the-trash-empties-on-one-daily-job.md)). A single version can still be withdrawn through a guarded CLI. A document's optional **expiry** is not a deletion date: when it passes the document becomes private, and the people it was shared with by name keep it (SPEC §17).
- **Two scheduled jobs, and no scheduler.** Once a day `purgeExpiredTrash` deletes forever what has been in the Trash for 30 days, because nothing reads a Trash nobody opens ([ADR 0025](adr/0025-the-trash-empties-on-one-daily-job.md)). Once an hour `applyExpiries` makes private whatever has passed its date and clears the date, so the change is on the record and in its history ([ADR 0029](adr/0029-expiry-makes-it-private-on-an-hourly-job.md)). Neither is a queue. Until the hourly job runs, a passed date is still enforced when the document is READ, owner-only, so the job can be late without letting anyone in. Everything else that happens "at" a time is decided when something is read. The two GitHub triggers (`githubDocEvents`, `githubFolderWrites`) are neither a job nor a scheduler: each reacts to a write that has already happened and leaves a record that expires after a day, and while the flag is off each returns before it reads anything ([ADR 0054](adr/0054-a-folder-can-be-kept-in-step-with-github.md)). `githubReconcile` acts on each such record, and a pass that runs out of time leaves one more for the next pass to carry on from: a record reacting to a record, never a timer.
- **No scopes on the agent surface.** An app connects by signing in, and a person can still mint a personal access token for a script. Either way the credential is exactly its owner, and it is revoked from one list by someone who has never heard of OAuth. This line used to say "no OAuth"; ADR 0014 records why that changed and what it cost.
- **Agent management uses the person's role.** Owners can manage document and folder grants, visibility and expiry; a document's editors and approvers change its grants too, up to their own role, unless its owner turns that off ([ADR 0055](adr/0055-a-shared-document-can-be-filed-in-its-readers-folders.md)). Folder editors can rename; only owners can move a document's home and folders, because moving changes who can read them, and anyone a document is shared with files it in a folder of their own, giving that folder's people no more than they could share themselves; owners can move documents and folders to the Trash and restore them, and no agent can delete anything forever: only a person can, in the browser, with a code emailed to them. Shared HTTP/MCP handlers enforce these gates ([ADR 0017](adr/0017-agent-management-with-owner-permissions.md), [ADR 0024](adr/0024-deletion-goes-through-a-trash.md)).
- **No service accounts.** A token is exactly its owner, with exactly their ACL. The one place a credential is held for someone who is not present is a folder connected to GitHub: what GitHub writes into it is made as the person who connected it, on a channel of its own, checked again every time, and ending when they disconnect. It is no account of its own and has no scopes ([ADR 0054](adr/0054-a-folder-can-be-kept-in-step-with-github.md)).
- **No unique-visitor estimation.** Anonymous sessions are counted; people are not.
- **No session replay.** An owner sees how each part of a document was read: time, reach, selections, a mouse's clicks and a finger's taps with their rage and dead counts, swipes, pinches and long presses, each kept apart, and where a mouse rested, presses landed and fingers moved, on a coarse grid. No cursor or finger path, keystroke or selected word is kept, so nothing can be played back, and a session is never linked to another visit ([ADR 0062](adr/0062-an-owner-sees-how-each-part-was-read.md)).

## Dependency budget

| Surface | Budget | Why |
|---|---|---|
| `app/` runtime | **13** | Markdown renders server-side; email renders server-side. The eighth is `yjs`, argued for in [ADR 0010](adr/0010-crdt-for-shared-document-state.md) — no CRDT can be hand-written at a defensible size. The ninth is `@sentry/browser`, loaded after first paint and only with a DSN ([ADR 0059](adr/0059-errors-traces-and-releases-go-to-sentry-scrubbed.md)). Raised by four on 2026-12-15 as headroom: nine are in use, and a package that takes a slot still needs its written reason and its line in this table |
| `functions/` eager | **15** | `@sentry/node`, `@sentry/profiling-node`, `adm-zip`, `cookie`, `firebase-admin`, `firebase-functions`, `markdown-it`, `mime-types`, `resend`, `turndown`, `turndown-plugin-gfm`. The two Sentry packages raised it from 10, because Sentry must start before `firebase-functions` loads ([0059](adr/0059-errors-traces-and-releases-go-to-sentry-scrubbed.md)); `wiring.test.js` fails if a cold start loads Sentry's command-line tool. Raised by four on 2026-12-15 as headroom: eleven are in use, and a package that takes a slot still needs its written reason and its line in this table |
| `functions/` lazy | 4 | `react`, `react-dom`, `@react-email/components`, `@react-email/render` — loaded only inside the email path ([0008](adr/0008-runtime-email-rendering.md)): the endpoint modules under `functions/src/endpoints/` import `email/notify` where they send, and `wiring.test.js` fails if a cold start loads them |
| `functions/` lazy, designs | 2 | `@google/design.md` (built from an upstream commit and kept in `functions/vendor/design-md/` until an npm release covers it) and `yaml` — loaded only where a design is read or compiled, through `lib/design/load.ts`; `wiring.test.js` fails if a cold start resolves either ([ADR 0044](adr/0044-a-document-design-is-content.md)) |
| `cli/` | its own package | nothing it pulls in reaches the app or the functions |
| root | dev only | |

The app ships with **no UI kit, no CSS framework, no icon library, no state manager, no PDF library and no zip library.** That discipline is the most valuable structural property this codebase has, and the budget exists to keep it from being traded away one convenient package at a time.

The functions side came in **one under** its budget rather than at it, until Sentry (ADR 0059). Since 2026-12-15 each side has four slots of headroom, which is not a reason to fill them: a package still has to argue for its slot. The MCP endpoint was planned around `@modelcontextprotocol/sdk`, which requires `zod` as a peer; the server half of streamable HTTP turned out to be ~200 lines of JSON-RPC, so it is hand-written and the two packages were never added. That is a deliberate deviation from the plan and is recorded in [ADR 0009](adr/0009-hand-written-mcp.md).

Three markdown-related packages are load-bearing and **pinned to exact versions**, not ranges: the rendered bytes are part of the content hash, so a patch release would mint new versions of every Markdown document ([0003](adr/0003-server-side-markdown.md)).
