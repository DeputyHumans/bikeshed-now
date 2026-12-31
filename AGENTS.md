<!-- GENERATED from CLAUDE.md by tools/build-agents.mjs — DO NOT EDIT. Edit CLAUDE.md and run `npm run build:agents`.

     This file exists because AGENTS.md is the cross-tool convention, and an agent that reads it should get exactly what Claude Code reads, not a paraphrase that fell behind. -->

# Working in this repository

For an agent changing this **source**. `AGENTS.md` is generated from this file, so either name reaches the same instructions — edit this one.

If you are an agent *using* a deployment through its API rather than changing its code, you want `docs/agents/agent-guide.md` instead, which a deployment serves at `/llms.txt`. Different job, different document.

Read `docs/architecture/overview.md` first — especially **"What this is not"**. Most bad changes here are additions nobody argued for. `docs/architecture/spec.md` is normative; cite it as `(SPEC §N)`.

```bash
npm run install:all && npm run build:policy   # no Firebase account needed
cp app/.env.example app/.env.local            # already points at the emulators
npm run emulators                             # one terminal
npm --prefix app run dev                      # another → http://localhost:5173
```

It needs Node 24 (`.nvmrc`), the Firebase CLI (`npm i -g firebase-tools`) and a JRE, because the emulators are a Java process, not a Node one. It costs nothing: `demo-` project ids are emulator-only, and Firebase refuses to point one at a real backend.

## How it fits together

```
        browser / CLI / agent
                 │
         Cloud Functions ──── Firestore          metadata, ACL, comments
                 │                               Realtime Database   presence
                 └────────── Storage             document bytes, private
```

The bucket is private and has public access prevented. **One function decides every read of a document's bytes**: it authenticates the caller, checks an ACL, and streams — or, for video and audio, answers with a signed Storage link that lives ten minutes, because a player needs byte ranges and Hosting cuts a function at 60 s ([ADR 0037](docs/architecture/adr/0037-a-pages-files-sit-beside-it.md)). The browser renders them in a **same-origin iframe**, which is what makes passage-anchored commenting possible without injecting anything into the document — and is why an untrusted document's scripts are blocked until somebody vouches for them.

- **The editor works on the authored markup**, not a normalized model of it, so a deck with inline SVG, a folded tree and a scroll observer survives a round trip ([ADR 0007](docs/architecture/adr/0007-execcommand-over-schema-editor.md)).
- **Identical bytes mint no version.** A version's file list is hashed (SPEC §9.1), so publishing is safe in a loop, in CI, and in front of an agent that cannot remember what it already did. Each file is stored once per document, so changing one file writes one object and reads none of the rest ([ADR 0036](docs/architecture/adr/0036-a-version-lists-its-files-each-stored-once.md)).
- **An agent's channel is derived from the credential, not claimed.** Everything an agent does is stamped with it, so a reviewer can always tell which feedback came from a person. Agent reads are counted separately so they do not distort anybody's statistics.
- **Large media never pass through a function.** A picture, film or recording up to 200 MB goes straight to Storage through a session `POST /media` opens on an object of the uploader's own, and the publish that names it checks and hashes it before the version holds it. An MCP agent sends any picture it has on disk the same way, with `open_uploads`, never as base64 it writes itself ([ADR 0063](docs/architecture/adr/0063-an-agent-sends-its-pictures-as-files.md)). Over 25 MB, a version downloads by a link to a zip built once ([ADR 0038](docs/architecture/adr/0038-large-media-go-straight-to-storage.md)).
- **Agents come in three ways:** the deployment's `/mcp` address (SPEC §19), the `bikeshed` terminal client, which signs in through the browser, and personal access tokens for scripts. The five skills a deployment serves live in `claude-plugin/skills/`; `/mcp` hands them to a host that loads skills from a server, over MCP 2026-07-28, which it answers beside 2025-06-18 ([ADR 0051](docs/architecture/adr/0051-mcp-answers-both-revisions-and-serves-its-skills.md)).

## Before you say it works

```bash
npm run verify               # policy, agents, build, tests, secrets, headers, content, licences
npm run test:rules:emulated  # rules — needs emulators, and starts them
```

Run both. Show the output. **Never describe a check as passing that you did not run**, and never report a fix as verified when you only reasoned about it.

`npm run test:e2e` is the opt-in end-to-end suite (`e2e/README.md`), outside `verify` and CI. If a change touches the editor, live editing, sharing, publishing, MCP, the CLI, OAuth or email, also run `-- --self-test`, then `-- run --suite smoke`, then that area's specs on a kept stack. It starts its own stack on spare ports, never on yours. A `defect:` case's TODO is not a pass. A change to documentation alone does not run it, even when the document describes one of those areas: if a selftest reads what you changed, run that one file with `node --test`.

## The emulator cannot tell you everything

Four classes of defect are **invisible locally** and have all shipped:

| Invisible locally | Because |
|---|---|
| Response cache headers | Hosting adds `max-age=600` to any function response that sets none; the emulator adds nothing. A cacheable 404 got served to members |
| `admin.firestore.FieldValue` | The Functions emulator proxies firebase-admin and drops static namespace properties, so it is `undefined` there and fine in production. Import from `firebase-admin/firestore` |
| Anything IAM | A fresh project grants its runtime identity almost nothing. Symptoms are remote from causes; `docs/operations/overview.md` has the table |
| `defineSecret` | Mandatory at deploy time, whatever the runtime does with it |

Storage's upload sessions and the length they enforce, the bucket's CORS and lifecycle rule, and signed links are the same: the emulator has no signer, and nothing here takes its word for the rest. Media links, large uploads and large downloads are proven by unit tests standing in for Storage, then on a real deployment (ADR 0037, 0038).

So: **if you touch a response header, an admin-SDK call, the sign-in path, upload sessions or signed links, or anything about deployment, a green local suite is not evidence.** Assert it structurally (see `noStore` in `functions/src/lib/http.ts` and the test pinning it) or verify against a real deployment.

## How tests pass while the bug is live

This has happened repeatedly here, so assume it until disproven.

- **Write a negative control for every new assertion.** Reintroduce the bug, watch the test fail, restore. A test you have not seen fail is a test you have not written. Several tests in this repo passed with their bug put back.
- **Fresh module registry per case hides sequences.** The consent test checked each state in isolation and so never exercised *unset → granted in one page*, which is the only sequence a real visitor performs — and the only one broken.
- **Vitest loads `app/.env.local`**, so ambient config leaks into tests. Stub the module instead of asserting against whatever env happens to exist.

## Five things most likely to bite

**1. Four files are generated. Do not edit them.** `firestore.rules`, `database.rules.json`, `functions/src/generated/policy.ts`, `app/src/generated/policy.ts` come from `config/access-policy.json` via `config/policy.mjs`. Edit the source or `config/templates/`, then `npm run build:policy`. `check:policy` byte-compares and runs as `pretest`. The skills' copies are generated too, by `npm run build:agents` from `claude-plugin/skills/`: `app/public/skills/` and `functions/src/generated/skills.ts`, the one `/mcp` serves; so is `app/public/llms.txt`, a byte copy of `docs/agents/agent-guide.md`. Edit the skill or the guide, never a copy; `check:agents` byte-compares them.

**2. Four module pairs are duplicated on purpose.** `hash`, `membership`, `policy`, `transaction-receipts` exist in ESM (`scripts/`) and CommonJS (`functions/`) because the runtimes differ. Parity tests hold them together, and the hash pair is pinned by a **shared golden vector** — never by comparing the two implementations, which lets them drift together. Change one, change both.

**3. Decoration must never reach serialized bytes.** Highlights in SVG text, suggestion labels, placeholder marks and the peer overlay all go into the document being edited; a highlight in HTML text is painted with the highlight API and puts nothing in it ([ADR 0043](docs/architecture/adr/0043-a-highlight-is-painted-not-wrapped.md)). Four legs keep them out: the `FrameMode` tagged union, effect-cleanup ordering, an unconditional strip plus a dev-only assertion, and `serializeCleanHtml`. **Every hook that puts something in the document must be declared before `useInlineEditor`** — and must be in `viewer/invariant.test.tsx`'s harness. Presence was in neither, and reached edit mode in a real browser. The one hook declared after it, `useSuggestionReview`, edits rather than decorates, and marks its target with the highlight API — no node, no attribute — which the harness checks by counting mutations.

**4. `[data-bshd]` is stripped by VALUE, not presence.** Someone's document may legitimately contain `data-bshd="whatever"`. Only values listed in `brand/dom.ts` are removed. Weakening that to an attribute check is silent data loss in a document you do not own.

**5. Use tokens that exist.** The spacing scale is `--s-1`…`--s-8` — there is no `--space-N`. An unresolved `var()` invalidates the whole declaration, so an invented name silently becomes no padding at all. The rule, enforced by `brand/tokens.test.ts`:

```
var(--x)            must resolve to a token a stylesheet defines
var(--x, fallback)  may be injected at runtime from JS
```

## Version history is a read-only archive

Use `docs/agents/agent-guide.md`, and the `bs-publish` and `bs-comment` skills it sends an agent to, for the CLI/MCP history workflow (SPEC §19). Historical content and existing feedback remain readable under current access rules; only the current version accepts version-scoped writes (SPEC §4, §22). Enforce this in Firestore rules and in the transaction that writes through the Admin SDK, including idempotent actions. A stale base must never silently become the latest version. A version names its files, each stored once per document and create-only, and every reader finds them through `lib/storage.ts`, never by joining a prefix; versions from before that keep a prefix of their own. Nothing stored is deleted on a refusal, because another version may name it; withdrawal deletes only what no other version names. Cleanup touches only the observed superseded draft. Test head changes during saves, feedback writes and publishing.

## Every file needs a two-line header

```
// SPDX-License-Identifier: Apache-2.0
// <what this file owns> (SPEC §N)
```

`check:headers` enforces both lines. The two hash implementations carry the full Apache notice instead, because they are a wire format someone may copy out alone.

## Prose is not hard-wrapped

In Markdown, a paragraph or a list item is one line, and only a blank line separates paragraphs. The same goes for commit bodies, release notes and pull request text. Code blocks and tables keep their own lines. `docs/acf/` follows its upstream, and `functions/test/fixtures/markdown/` and `content/markdown-reference/` stay wrapped on purpose, because they exercise the join.

## Commits

Conventional, lower case, imperative, no trailing period.

**Stage explicit paths.** Not `git add -A` or `.` — that is how a credential enters history. **No attribution trailers**; the secrets guard fails the build on them, and an author field cannot be fixed without a rewrite.

Write the body for someone reading `git log` in two years: what was wrong and why this fixes it, not what the diff already shows.

## Every change ships a version

A fix, a feature, or **any** change that touches more than documentation is not finished until it is released. Release it in a `chore: release X.Y.Z` commit after the change's own commits. Changes only to `docs/` or other `*.md` files are the one exception. The number is what an MCP client is told it is talking to, so a change without one is running under someone else's version.

- **Which number.** Semver, as `CHANGELOG.md` states it. A fix, a refactor or a test is a patch. A feature is a minor. Anything the changelog lists as breaking is a minor while we are below 1.0.
- **What moves, together.** `version` in `package.json`, `app/package.json` and `functions/package.json`, plus their three lockfiles. Running `npm version X.Y.Z --no-git-tag-version` in each directory changes both. Also move `SERVER_INFO` in `functions/src/mcp/server.ts`.
- **The changelog.** The change's own commit adds its entry under `## Unreleased`, and the release commit renames that heading to `## X.Y.Z — YYYY-MM-DD`.
- **The CLI versions on its own**, and only when `cli/` changed: bump `cli/package.json` and commit `chore(cli): release bikeshed-now X.Y.Z`.
- **Tag the release commit** `vX.Y.Z` (`cli-vX.Y.Z` for the CLI). **Pushing `main` is deploying production**: `.github/workflows/deploy.yml` ships every push that passes CI, unless nothing production serves has changed since the last deploy (`tools/deploy-needed.mjs`). A push of documents can still ship code an earlier run left behind, so ask for any push as you would for a deploy. `npm publish` stays a separate decision, also asked for.
- **A changed alert is applied by hand.** When `scripts/lib/ops-monitoring.mjs` changed, run `scripts/ops.mjs provision` after the deploy, preview first (`docs/operations/monitoring.md`), and ask for it as you would for a push. A deploy does not touch production's alerts, and the hourly audit fails until it is done.

## Deployment facts stay out of the tree

No tracked file may name the real project, account, bucket, SDK config or measurement id. They live in gitignored files and Secret Manager (`docs/operations/overview.md`). Everything committed uses `demo-bikeshed`, which Firebase refuses to point at a real backend.

`scripts/check-secrets.sh` matches **by shape** — `*.web.app`, `gs://`, `AIza…`, app ids, measurement ids, non-`demo-` project blocks — so a rename cannot quietly reintroduce a leak. It matches on form rather than spelling for a reason: a list of forbidden words has to be committed to be useful, and committing it publishes the very strings it exists to suppress. The slug `bikeshed-now` is a legitimate package name; the binding is what must never be committed.

**It will fire on your own comments.** Describing a forbidden shape means *describing* it, not spelling it. That has caught this project twice.

## Dependencies have a budget

13 runtime in `app/` (it is at 9), 15 eager in `functions/` (it is at 11, two of them Sentry's, [ADR 0059](docs/architecture/adr/0059-errors-traces-and-releases-go-to-sentry-scrubbed.md)), each raised by four on 2026-12-15 as headroom, plus 4 lazily imported inside the email path only and 2 inside the design path only (`@google/design.md`, kept in `functions/vendor/design-md/` with how to rebuild it, and `yaml`). A package that takes a slot needs a written justification in the pull request and its line in the table in `docs/architecture/overview.md`, not just a line in `package.json`, and past the budget it needs the budget changed first. `check:licenses` separately hard-fails anything outside the permissive allowlist, and accepts FSL for Sentry's own packages and no one else's; `THIRD_PARTY_LICENSES.md` records the result.

Five kinds of third-party material ship in the tree, all recorded in `NOTICE`. `app/public/fonts/*.woff2` is a renamed subset of an upstream typeface under the SIL Open Font License 1.1, which covers the font files and nothing else; the README's SVGs embed a further subset of it. The built-in designs' fonts, `content/designs/*/*/bundle/fonts/`, are renamed OFL subsets too, each `OFL.txt` giving the line that rebuilds its files byte for byte. `functions/vendor/design-md/` is `@google/design.md` built from an upstream commit, Apache-2.0, with the packages its bundle carries. `docs/acf/**` and `.claude/scripts/status-line.py` are copies of [ACF Tools](https://github.com/fib7/acf-tools) files, © Fibonacci Seven, LLC, under Apache-2.0; no build step and no runtime reads them. `app/src/agent/marks.tsx` draws the agent apps' marks, trademarks of their owners and licensed by nothing here, beside each app's name; Anthropic's and OpenAI's are used without the approval their guidelines ask for, by decision, and come out if they ask ([ADR 0050](docs/architecture/adr/0050-a-hand-off-opens-the-agent-the-person-chose.md)).

## Two command-line tools, and they are not the same

Conflating them is how somebody runs a teardown against production, so they are named differently and say so in their own help.

| | `scripts/*.mjs` | `bikeshed` (`cli/`) |
|---|---|---|
| Who | whoever owns the deployment | any signed-up user |
| Credential | Admin SDK, `--account` required on every real run | a personal access token, from `bikeshed login` in the browser |
| Talks to | Firestore and Storage directly | the deployment over HTTPS |
| Purpose | provision, publish, withdraw, tear down | publish and revise documents |

```bash
node scripts/setup.mjs --account you@example.com --dry-run     # operator
bikeshed publish proposal.md --title "Storage migration"        # user or agent
```

`setup`, `teardown`, `publish` and `set-access` all have a `--dry-run` that needs **no credentials at all**, because firebase-admin is initialized lazily. That is what makes "run the dry run first" advice anybody can actually follow. `delete-version` is the exception, and deliberately so: its dry run reads Firestore and Storage, because a destructive preview that cannot show you what it would destroy is worthless. It still performs no writes.

## Deliberately not built

Each is a decision with a reason in `docs/architecture/overview.md`, not a gap: no operational transform · no plugin system · no theming engine · no i18n · no multi-tenancy · no SSO or SCIM · no search index · no mobile app · no admin console · no rate limiter · no deletion without a way back first · no scopes on the agent surface · no service accounts of their own (a folder connected to GitHub is written as the person who connected it, [ADR 0054](docs/architecture/adr/0054-a-folder-can-be-kept-in-step-with-github.md)) · no unique-visitor tracking.

## Known limits

- **A membership change fans out one write per affected document.** Bounded and batched, fine for a small team, and stated in `docs/architecture/overview.md` so nobody is surprised at ten thousand documents.
- **Presence needs a Realtime Database.** Without one it degrades to a clean no-op: no peer cursors, everything else unchanged.
- **Email needs a Resend key.** Without one every send is a logged no-op, which is the path CI exercises.

## Where things are

| | |
|---|---|
| `config/policy.mjs` | the identity gate, rendered four ways |
| `functions/src/index.ts`, `functions/src/endpoints/` | every deployed function, in the module of its area and re-exported from `index.ts`; mirrored by `scripts/lib/endpoints.mjs` |
| `app/src/viewer/` | the hooks `DocViewer` decomposes into, plus `frameMode.ts` |
| `app/src/viewer/deck.ts` | what counts as a slide, artboards first (`viewer/artboards.ts`), defined once for the rail, the overview and the keys |
| `app/src/viewer/preview.ts` | the separate document a thumbnail renders, and the only thing allowed to force anything on a slide |
| `app/src/brand/dom.ts` | every `bshd-` identifier, defined once |
| `app/src/workspace/sync.ts` | every word GitHub sync says about an item, defined once: its chips and which one wins, what each reason says and what to do, the pauses, and who reads it on GitHub. The server sends a pause or a document's state as a code, never a sentence, so a new one is worded here and nowhere else (SPEC §27) |
| `functions/src/lib/agentsRule.ts`, `functions/src/lib/conventions.ts` | the paragraphs every agent-facing text states word for word: AGENTS.md comes first, a page's files beside it, how speaker notes are written, how a deck's slides are marked up and sized, a design system or template that works anywhere and says what its own files are for, placeholders in square brackets. `agents-rule.test.js` and `conventions.test.js` find each in every surface that must carry it, so change the source and every copy together; the app's twin is `app/src/viewer/notes.ts`. A hand-off states none of them: it says its task and links the item and the procedure it asks for, and nothing the channel says (ADR 0065) |
| `content/templates/`, `content/designs/` | the built-in catalogue, in category folders that nest; decks written by `tools/build-decks.mjs` from their `deck.json`, and every item held to `claude-plugin/skills/bs-design/references/design-rules.md` by `scripts/check-design-quality.mjs`. `docs/development/authoring-templates.md` is the guide |
| `functions/src/lib/github/`, `app/src/components/GitHubDialog.tsx`, `scripts/github-app.mjs`, `e2e/lib/github-fake.mjs` | GitHub sync, off unless `BIKESHED_GITHUB_SYNC` is set (SPEC §27): the flag, the marker every item inside a synced tree carries and how a move carries it, and the kicks the two central triggers write; the client, the webhook, connecting, bound to the Bikeshed account that started it and keeping no GitHub token of the person's, and the reconciler, one pass per branch under a lease; the folder's Connect to GitHub… dialog; the operator's one-command App registration; and the fake GitHub an e2e stack connects against (`--github-fake`). An item outside every synced tree costs its request paths nothing more and carries no `sync` key; with the flag on, a trigger makes one read per sync event, or two for a move or a first version (O3) |
| `scripts/` vs `cli/` | operator tools with Admin credentials vs the end-user CLI over HTTPS |
| `docs/architecture/adr/` | sixty-five decisions, each with its reversal condition |
| `docs/development/verification.md` | the emulator walkthrough, and what it proves |
| `docs/README.md` | every document, by what you want to do |
| `README.md`, `docs/assets/readme/` | the page for people deciding whether to use Bikeshed, and its images. The SVGs are the source, each in a light and a dark file, with Basic Latin of Bikeshed Sans embedded so a wording change needs no new subset. The screenshots come from a kept e2e stack with the sample documents, made-up names and `example.com` addresses; retake them when the screens they show change. A new PNG there must be added to `EXPECTED_BINARIES` in `scripts/check-secrets.sh`, which reads tracked files only, so it passes `verify` until the commit and then fails CI |

## Looks like a bug, is not

- **`execCommand` is deprecated.** It was when it was chosen, and it is the only API that edits a document in place without first deciding what a document may contain ([ADR 0007](docs/architecture/adr/0007-execcommand-over-schema-editor.md)).
- **The MCP server is hand-written.** The SDK needs `zod`; the server half of streamable HTTP is ~200 lines ([ADR 0009](docs/architecture/adr/0009-hand-written-mcp.md)).
- **Firestore is 8088, Hosting 5050, emulator UI 4040.** Not the defaults: 8080, 5000 and 4000 are all commonly taken (AirPlay, Docker).
- **`zoom` is locked in the export stamp but untestable in jsdom.** It is a real hiding vector in Blink and WebKit, named in `UNREPRESENTABLE_IN_JSDOM`, with a test asserting that list is exactly right.
- **Slide detection is a list of rules, not a selector.** Measured against real decks, `section[id]` and `section.slide` each match under half of them and their coverage does not overlap. Reading order is DOM order: some decks number sections out of order, and some use bare numerals whose `#id` form is not a valid selector at all.
- **A thumbnail keeps the slide's ancestors, and `paged` is latched.** Rendering a slide alone throws away the container rules its own stylesheet is written against, so it renders unstyled in a box measured from the styled frame — all whitespace. And the navigator is gated on `paged`, which the rail's own width can change: re-deciding it on resize makes the viewer oscillate.
- **A suggestion's replacement is not in the document's text.** It is a label in a layer of ours beside the passage, its words generated content read from an attribute (`annotation/labels.ts`). A text node would shift `textContent`, which every anchor is measured against.
- **A highlight is not an element.** HTML text is painted with the CSS Custom Highlight API, so devtools show no mark and a click finds its thread by where it lands (`paintedAt`). Only SVG text keeps a `<tspan>`, because WebKit paints no highlight inside `<text>` ([ADR 0043](docs/architecture/adr/0043-a-highlight-is-painted-not-wrapped.md)).
- **The landing video's `<track>` arrives one render late.** An iPhone refuses a video whose track was attached before its `src`, with `error code=4` and correct bytes and CORS, and React attaches an element's children before its attributes. The HTML parser does the opposite, so a static copy plays, and the iOS Simulator plays both, so neither says anything about a device. `LandingVideo.test.tsx` pins the order.
- **The skills name `bikeshed.now`, and the agent guide says `<deployment>`.** A marketplace reads `claude-plugin/` straight from GitHub with no build in between, so it has to hold an address that works. `tools/build-agents.mjs` swaps it back on the way into `app/public/skills/`, because a real address served by another deployment would send that deployment's token here.
- **A public document's shell holds its words, hidden.** They are for a crawler that runs no JavaScript ([ADR 0028](docs/architecture/adr/0028-what-a-crawler-can-read.md)). The stylesheet hides them and the app replaces them on mount; an attribute or inline style would read to a parser as a page choosing not to say them.
- **A design's page has tabs and runs no script.** Its tabs, like its Light and Dark switch, are radio buttons and CSS, and its panels are `div`s, because a run of sibling `section`s is what the viewer pages through as slides (SPEC §25 "Its page"). The built-in landing pages use `div`s for the same reason.
- **A design's poster frame has no `sandbox` attribute.** It is the author's `poster.html`, and the missing attribute is what puts its scripts under the design document's own trust: the frame inherits the reading frame's sandbox, its response carries the script lock, and `!run` reaches it through its relative address. An attribute of its own would be a second trust, and would stop the scripts of a poster a superadmin has trusted for everyone ([ADR 0060](docs/architecture/adr/0060-a-design-may-bring-its-own-poster.md)).
- **`robots.txt` names no bot.** A bot obeys only the group that names it, so naming one would lift every other rule for it.
- **`/embed/**` is left out of the `DENY` glob, and its prefix ignores case.** It is the one page any site may frame ([ADR 0031](docs/architecture/adr/0031-a-document-can-be-embedded-in-another-site.md)), and it is safe only because it is not the app: `app/src/embed/graph.test.ts` holds its imports away from the router, sign-in and Firestore. `docShell` matches the prefix decoded and in any case, so no spelling Hosting routes there can come back as a frameable app shell.
- **A staged upload is not deleted when it is published.** `staging/{uid}/…` keeps it for a day, and the bucket's lifecycle rule deletes it, so a publish whose acknowledgement was lost retries into `deduped` instead of finding its film gone ([ADR 0038](docs/architecture/adr/0038-large-media-go-straight-to-storage.md)).
- **A video's address answers `302` to `storage.googleapis.com`.** That is the proxy, after it has decided the caller may read, handing over a signed link to that one object for ten minutes: Storage answers the ranges a player asks for and a function cannot outlast 60 s. The redirect is `private, no-store`, and the emulator streams instead, because it cannot sign ([ADR 0037](docs/architecture/adr/0037-a-pages-files-sit-beside-it.md)).
- **The email secret holds a single space.** `defineSecret` demands a version; Secret Manager refuses an empty payload. Whitespace is how a deployment says "email off", and `apiKey()` trims.

## Agentic Continuous Flow (ACF)

**ACF is software development for a world where intelligence exists in silicon as well as carbon.** Humans shift from writing code to governing intelligent agent swarms. Knowledge (ontologies, policies, constraints) becomes the product; code is ephemeral output regenerated on demand.

## Conventions

- **Organization**: `docs/acf/organization.md` (naming, directory structure, documentation standards)
- **Git**: `docs/acf/git/commit-conventions.md` (conventional commits, atomic commits)
- **Audit**: `/audit-acf-conventions` checks compliance and `--fix` repairs it. It is a slash command from the `acf-librarian` Claude Code plugin in [ACF Tools](https://github.com/fib7/acf-tools), which is not vendored here — without that plugin installed, the command does not exist. The `docs/acf/` files are copies of ACF Tools files, Apache-2.0 like the rest (`NOTICE`).
