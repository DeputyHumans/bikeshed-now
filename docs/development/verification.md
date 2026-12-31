# Verification

`npm run verify` proves the code is self-consistent. It does not prove the product works, because the most valuable properties here are *integration* properties: a highlight surviving a reload, a script not running until somebody vouches for it, generated DOM not being baked into the next version.

This is the walkthrough that proves those, against the emulators, with no cloud account. It found four real defects the unit suites could not, each recorded in the commit that fixed it. Most of it now runs as the opt-in end-to-end suite; [Automated](#automated-npm-run-teste2e) maps each step to its specs and says what is still walked by hand.

---

## Running it

```bash
npm run install:all && npm run build:policy
cp app/.env.example app/.env.local
npm run emulators                                  # terminal 1
npm --prefix app run dev                           # terminal 2

export FIRESTORE_EMULATOR_HOST=127.0.0.1:8088
export FIREBASE_STORAGE_EMULATOR_HOST=127.0.0.1:9199
export FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099
export FIREBASE_DATABASE_EMULATOR_HOST=127.0.0.1:9000
export GCLOUD_PROJECT=demo-bikeshed BIKESHED_BUCKET=demo-bikeshed-content

node scripts/publish.mjs --doc bikeshed-tour            --account you@example.com
node scripts/publish.mjs --doc design-review-shortener  --account you@example.com
node scripts/publish.mjs --doc markdown-reference       --account you@example.com
node scripts/publish.mjs --doc deck-animated            --account you@example.com
```

The three samples are not decoration: **A is scripted HTML, B is script-free HTML, C is Markdown**, and that is exactly what makes the trust observations below possible. `npm run check:content` keeps them that way. The fourth, `deck-animated`, is a stacked deck whose slides reveal only once shown — trust it, and its slide thumbnails are what show whether a preview reaches a slide's final state.

Four prerequisites for the document page, which the Hosting emulator serves through `docShell` exactly as production does:

- **`functions/.env.local` containing `BIKESHED_PUBLIC_ORIGIN=http://127.0.0.1:5050`.** That file is loaded last and only by the emulator. Without it, one of two things happens. On a deployer's machine, where `functions/.env` carries the production origin, the emulator **silently fetches the production shell**: every document page boots the live site's assets and nothing warns. With no origin configured anywhere, the fallback is `demo-bikeshed`'s default site, which does not exist: opening the first document page prints a warning from the running function (`docShell: BIKESHED_PUBLIC_ORIGIN is unset — /d/** will answer 503 …` — not at emulator start-up, where firebase-tools' brief discovery pass would print the same line spuriously) and every `/d/**` answers 503. Either way the console prints `shell origin: http://127.0.0.1:5050` on the first document page once the override is in place; if it prints anything else, it is missing.
- **`functions/.env.local` also containing `BIKESHED_BUCKET=demo-bikeshed-content`.** `functions/.env` may name the real content bucket on a deployer's machine; without the `.local` override `contentProxy` reads a bucket `publish.mjs` never wrote to, and every document asset 404s.
- **`env $(grep -v '^#' app/.env.example | xargs) npm run build:app`.** The Hosting emulator serves `app/dist`, not the Vite dev server, and `app/.env.local` may hold a real web config: building with plain `VITE_USE_EMULATORS=1 npm run build:app` on a deployer's machine inlines that real project id, so the built app queries the emulator under the wrong project and every document page sits at "Opening the document…" forever. Building from `app/.env.example` instead uses the demo values it pins (`demo-bikeshed`, `demo-api-key`, `demo-bikeshed-content`, `http://127.0.0.1:9000?ns=demo-bikeshed`) regardless of what `app/.env.local` holds.
- **`config/deploy.json` stamps the emulator's `/llms.txt` too.** The same build writes this deployment's real address into `app/dist/llms.txt` and `app/dist/skills/**`, so on a deployer's machine the instructions you read at `http://127.0.0.1:5050/llms.txt` point an agent at **production**. Add `BIKESHED_PUBLIC_ORIGIN=http://127.0.0.1:5050` to the build above — the same origin `functions/.env.local` already gives `docShell` — and the local instructions describe the local deployment:

  ```bash
  env $(grep -v '^#' app/.env.example | xargs) \
    BIKESHED_PUBLIC_ORIGIN=http://127.0.0.1:5050 npm run build:app
  ```

---

## What to observe, and what it proves

### 1 · Publishing the same bytes twice is a no-op

Re-run any publish. It prints `already published as v1 (contentHash match) — NO-OP` and mints no version. This is what makes publishing safe in a loop, in CI, and in front of an agent that cannot remember what it already did.

### 2 · A Markdown document stores both files

`docs/markdown-reference/versions/v1` records `format: "markdown"`, `entry: "index.html"`, `sourceEntry: "index.md"` and the pinned `rendererVersion`, and both files exist under the version prefix. Every ACL and export path sees an ordinary HTML bundle ([ADR 0003](../architecture/adr/0003-server-side-markdown.md)).

The operator script's actor is recorded as `uid: null, channel: "cli"` — the one case in the system where an actor has no account, because Admin credentials are not one (SPEC §17).

### 3 · A stranger cannot tell a forbidden document from an absent one

| caller | a document they can read | one they cannot | one that does not exist |
|---|---|---|---|
| owner / member | 200 | — | 404 |
| signed-in stranger | — | **404** | 404 |
| anonymous | — | **404** | 404 |

403 would say "this exists and is not yours", which is an enumeration oracle on a slug space that often contains the confidential part.

### 4 · Visibility changes what the proxy will serve, never what the bucket holds

| | anonymous | cache-control | X-Robots-Tag |
|---|---|---|---|
| `private` | 404 | `private, no-store` | — |
| `unlisted`, no token | 404 | | |
| `unlisted`, wrong token | 404 | | |
| `unlisted`, correct token | 200 | `public, max-age=300` | `noindex` |
| `public` | 200 | `public, max-age=300` | — |

Then check `public/{docId}` for the PUBLIC row: it carries `docId, title, slug, currentVersion, entry, format, visibility, publicEdit, trusted, expiresAt, forked, publishedAt` and **no** `members`, `viewers`, `ownerEmail` or `stats`. There is no row at all for the private and unlisted documents, and an anonymous `GET` of `public/<unlisted>` and of `public/<absent>` both come back `PERMISSION_DENIED`, as does listing `public`. Make the public document private again and its row is gone — that is the revocation path, with the five minutes of CDN latency documented in `operations.md`.

An unlisted document's readers get those fields from `POST /unlock` instead (`curl -si -X POST http://127.0.0.1:5050/unlock -H 'content-type: application/json' -d '{"docId":"<slug>","k":"<token>"}'`):

| | anonymous | signed-in stranger | cache-control |
|---|---|---|---|
| unlisted, no token | 404 | 404 | `private, no-store` |
| unlisted, wrong token | 404 | 404 | `private, no-store` |
| unlisted, correct token | 200 | 200, and a grant at `docs/<slug>/linkGrants/<uid>` | `private, no-store` |
| private, or absent | 404 | 404 | `private, no-store` |

After that 200, the stranger reads the unlisted document's threads and can comment without the token in the URL, and `/content/**` answers them `private, no-store`, never `public` — their URL carries no key. Make the document private and unlisted again, and the old token and the grant both stop working. `POST /view` without the token is the same 404 as an absent id.

The document page follows the same five rows. `curl -sI http://127.0.0.1:5050/d/<slug>` (with `?k=…` for the unlisted rows), and `curl -s` for the body:

| | status | cache-control | X-Robots-Tag | `<title>` is the document's |
|---|---|---|---|---|
| `private` | 200 | `private, no-store` | — | no |
| `unlisted`, no token | 200 | `private, no-store` | — | no |
| `unlisted`, wrong token | 200 | `private, no-store` | — | no |
| `unlisted`, correct token | 200 | `public, max-age=300` | `noindex` | **yes** |
| `public` | 200 | `public, max-age=300` | — | **yes** |

A slug that does not exist and a private one must return **byte-identical header sets**, `Date` aside — the generic shell is the same response for every refusal, so the page cannot confirm that a slug exists. One difference from production to know about: the Hosting emulator forwards every cookie to the function where production forwards only `__session`; the function reads none, so the rows above do not depend on it, but it is why a cookie-based bug can hide here.

### 5 · Both halves of the trust condition

Fork each HTML sample, which resets `trusted` to false, and open all three:

| | sandbox | script ran | prompt |
|---|---|---|---|
| scripted, untrusted | `allow-same-origin` | no | **yes** |
| script-free, untrusted | `allow-same-origin` | — | **no** |
| scripted, trusted (operator script) | none | yes | no |

Then the third scope, for a team (ADR 0066). Make a team of two other accounts, share the scripted, untrusted document with it, and as its owner choose **Review**, then **Run it for** the team. The owner's copy runs. The first member to open it is asked to **Agree for** the team, and it runs for them once they do and stays blocked for the other. Publish a new version: it is blocked for all three, and the owner's banner offers to run it for the team again, which it does for the member who agreed without asking them. On the team's page, that member's **Stop running them** blocks it at once. The headers of the run address prove nothing here beyond the emulator's own answer; check them on a real deployment, with one member who agreed and one who didn't.

The prompt appears only when the document is sandboxed **and** actually contains a `<script>`. That AND is why the two HTML samples differ the way they do, and it is what keeps the prompt meaningful when it appears.

The sandbox is also in the bytes (SPEC §2 "The script lock"). Open the scripted fork's own address, `/content/<id>/v1/index.html`, in a tab: the page renders and `#dot-nav` stays empty, and `curl -sI` shows `content-security-policy: sandbox allow-same-origin allow-popups allow-popups-to-escape-sandbox`. Its run address, `/content/!run/<id>/v1/index.html`, is unlocked (`frame-ancestors 'self'` alone) only once you have chosen *Run it for me*.

### 6 · A highlight opens every collapsed ancestor it needs — and only those

The most important observation here. Select text inside the **nested** `<details>` in `#s5-sections`, comment, and reload.

- The anchor records `elementId: "s5-sections"` — the nearest `id`-bearing ancestor, not `<body>`. That scope is what makes it survive edits elsewhere.
- On reload the highlight is redrawn, the nested `<details>` is open, **and so is its ancestor**.
- The other eight `<details>` are still closed. It opened what it needed and nothing else.

### 7 · Committing an edit publishes the document, not the app

Resolve the open threads (a commit is refused while any remain — the button is disabled and says why), edit a heading, and commit. Compare v1 and v2:

```
v1: bshd-artifacts=0  data-bshd=0  contenteditable=0  <script>=1  <style>=1  dot-nav-children=0
v2: bshd-artifacts=0  data-bshd=0  contenteditable=0  <script>=1  <style>=1  dot-nav-children=0
```

Both have 15 sections, 10 `<details>`, 6 SVG, 29 ids and **no duplicate id**. `#dot-nav` is still empty in the saved bytes although the script filled it with fifteen children at read time — the generated DOM was not baked in, which is what would otherwise accumulate one copy per save. v1 stays readable at `/d/bikeshed-tour/v1`.

### 8 · Markdown editing is restricted, visibly

Open the editor on each format and compare the toolbar:

| | HTML document | Markdown document |
|---|---|---|
| Underline, Font, Text colour, Align | enabled | **disabled**, with a tooltip |

The tooltip says *"Markdown cannot express this, so it would be lost the next time you save."* Disabled beats hidden: a control that appears to work and then loses your formatting is worse than one that is visibly unavailable.

The download menu is format-aware too — the Markdown document offers the rendered HTML, **the Markdown source**, and a zip; the single-file HTML document offers the HTML.

### 9 · Editing a Markdown document does not degrade it

Commit an edit, then commit a **no-op** edit. The second prints `deduped: true` and returns the same `versionId` — it mints nothing at all, which is idempotence observed end to end rather than only in a unit test. Diff v2's `index.md` against v3's: the only difference is your edit. The paragraphs, lists and headings you did not touch keep their exact lines ([ADR 0052](../architecture/adr/0052-a-save-changes-only-what-was-edited.md)), and comments — including the SPDX header — are still there.

### 10 · The agent loop closes, and stays traceable

Mint a token in account settings, then:

```
tools/list      → list_documents, get_document, publish_document,
                  update_document, get_comments, add_comment, reply_to_comment, …
get_comments    → each thread with the exact passage it is anchored to
add_comment     → a new thread on a quoted passage, highlighted exactly in the viewer
reply_to_comment → posts, and is stamped via: "mcp"
```

A human's comment reads `via: "web"` beside the agent's `via: "mcp"` in the same thread. `get_document` returns a Markdown document's **source**, and an HTML document as a Markdown **reading** that opens with front matter saying so; `as: "source"` returns the HTML as published, and `curl -s http://127.0.0.1:5050/d/<id>.md` answers the same reading to a public document's address, or `404` to a private one.

Then check the document's stats: the agent's read landed in `stats.apiReads` with `ms: 0`, and `stats.views` and `totalMs` are untouched. Reading *time* is a human concept; a machine fetch has none.

### 11 · A fork remembers its original, and says so only to who could open it

Three accounts: **A** owns a public document, **B** and **C** do not.

1. Signed out, open A's document and press **Fork**. Sign in as B: you land back on the document and the fork opens — same title, `v1`, private, a "Fork" chip beside the version. The chip's panel says "Forked from" A's document, linked.
2. As C, open B's fork after B shares it, and fork it again. The panel shows two hops. Have B make their fork private: C's panel now stops at "a document you can't open", and does not name A's document behind it.
3. As A, publish v2. B's fork shows the dot, and its panel says the original has changed. A's card and toolbar say `2`, and A's panel lists B's fork only while A can open it.
4. In the Firestore emulator UI, `docs/{fork}` holds `forked: true` and nothing naming its parent; the pointer is in `forks/{fork}`, which the rules suite proves no client can read.

### 12 · A thumbnail is captured once, shows the slide's last frame, and is kept

Publish `deck-animated` and sign in as its owner.

1. Open it. Within a few seconds the network panel shows two `POST /thumb` requests, `kind=cover` then `kind=slides`, both `200`. `docs/deck-animated` now holds `thumb` with a cover key and `slides.count: 6`, and its `updatedAt` has not moved. In the Storage emulator the images sit under `docs/deck-animated/thumbs/v1/{key}/`, beside the document's files, never among them.
2. The rail's thumbnails are `<img src="/thumb/…">`, not preview frames. Every slide shows its final state: the badge on the first, every bar on the third at its value.
3. Back on Documents, the card leads with the first slide. Reload: the cover comes from the browser's cache, with no request reaching the function.
4. As `reviewer@example.com`, the cover and rail load, and opening the deck sends no `POST /thumb`. A non-member asking for the same image URL gets the same `404` as for one that does not exist.
5. Publish `deck-quarter-review` and `markdown-reference` and open only Documents, as their owner. Within a few seconds each sends one `POST /thumb … kind=cover` from the workspace itself, and both cards show their first screen. `deck-animated`, trusted and scripted, keeps its placeholder until it is opened. A document whose expiry has passed gets a cover in its owner's workspace, and stays a placeholder for its editors.

### 12b · Recent lists what you read and what changed, and says which

1. Sign in as `owner@example.com`: the page is Recent, at `/`, in rows. Every sample published in the last 30 days is listed by its new version; one you have opened says "You read it …" and sits by the time you read it.
2. As `reviewer@example.com`, open a document shared with you, then, as its owner, publish a new version. Back on the reviewer's Recent the row reads "New version … by owner@example.com" with "New since you read it"; opening it and coming back clears the mark.
3. Turn on "Opened by me", then "New since I read": each narrows the list, and a reload keeps them. With both on and nothing left, "Clear filters" brings everything back.
4. In the Firestore emulator's request log, the visit made one query on the `viewers` collection group, filtered to the reader's uid. A read of someone else's rows the same way is refused.
5. Shared with me, in the rail, lists the documents the owner shared with the reviewer, each with its folder; Documents is at `/everything`, and a document's trail leads there.
6. Cmd-click a document you have not read, so it opens in a background tab, wait a few seconds and reload Recent: it is still listed by its version. Switch to that tab for two seconds, come back and reload: it says "You read it just now". Leave the tab behind for two minutes and reload again: the time reads "2m ago" and does not catch up.

What this cannot show: the collection-group index, which the emulator never enforces. After a deploy, confirm it is READY, and until it is, that Recent says it is showing new versions only rather than an error (ADR 0027).

### 13 · A suggestion is decided by an approver, as an edit everyone sees

Publish `markdown-reference`. As its owner, share it with `sug@example.com` ("Can suggest"), `ed@example.com` ("Can edit") and `appr@example.com` ("Can approve"), creating the three accounts first as in step 0.

1. As `sug@example.com`, select a few words of one paragraph. The selection toolbar shows **Suggest edit** beside Comment. Select across two paragraphs and press it: it explains why, and opens nothing. Select within one, press it, type a replacement, press Enter. The words are struck through with the replacement after them, and the thread opens, waiting.
2. In the thread, **Edit** the replacement and save it: the struck text and the inline replacement both follow.
3. As `ed@example.com`, open the editor. The bar under the toolbar says one suggested edit is waiting and that only the owner or an approver can decide it; "Save as new version" is greyed out with the same reason, and `POST /commit` answers `409` with `pendingSuggestions: 1`. Stay in the editor.
4. As `appr@example.com`, choose **Review** on the thread. The editor opens on the suggestion, its text marked (in Chrome by the highlight API: no attribute appears on it in the Elements panel). **Accept**. The network panel shows `claim`, then `POST /draft`, then `accept`, in that order. In `ed@example.com`'s editor, the replacement appears once.
5. Suggest a second edit as `sug@example.com`; as the approver, **Reject…** it with a reason. The suggester's thread shows "Accepted." on the first and "Rejected: …" on the second.
6. As either editor, "Save as new version" now publishes. The new version's bytes contain the accepted replacement and no `data-bshd`.
7. Tab through the suggest form and the review bar with the keyboard alone: every control is reachable and works.

### 14 · An app connects by signing in, and the account screen can disconnect it

Run this step through Hosting at `:5050`, not Vite at `:5173`. The Vite proxy rewrites `Host`, so in development the issuer would name `:5050` while the page and its sign-in belong to `:5173`. In the emulator the issuer is the request's own origin (SPEC §23).

1. `curl -si -X POST http://127.0.0.1:5050/mcp` answers `401`. Its `WWW-Authenticate` names `resource_metadata="http://127.0.0.1:5050/.well-known/oauth-protected-resource/mcp"`, and it sends `Cache-Control: private, no-store`.
2. Fetch both metadata documents with `curl -s`. The protected resource's `authorization_servers[0]` equals the server metadata's `issuer` exactly. `/.well-known/mcp.json` still comes from Hosting.
3. Point the MCP Inspector at `http://127.0.0.1:5050/mcp`, in direct mode. It registers, opens `/connect`, and the consent page shows the redirect host with the app's name marked as not checked. The address bar shows `/connect` with no query. **Approve**. The Inspector lists forty-one tools.
4. On the account screen the app appears under Access tokens as connected. **Revoke** it. The Inspector's next call answers `401` and offers to sign in again.
5. `bikeshed login --origin http://127.0.0.1:5050` prints the address, opens the browser, and shows the "program on this computer" warning. **Approve**. The terminal says it is signed in, and `bikeshed list` works.
6. Download the plugin from the account screen. `unzip -l` lists `.claude-plugin/plugin.json`, `.claude-plugin/icon.png` and each `skills/<name>/SKILL.md`, with `skills/bs-design/references/design-rules.md` beside its skill, and nothing else. Open **On Claude's Free plan?** and download a skill: `unzip -l` lists `<name>/SKILL.md`, and for `bs-design` its `references/`, and nothing else.

---

### 15 · An agent decides a review, and publishes it as one version

Use the document from step 13, with the CLI signed in as `appr@example.com` (`bikeshed login`, or `BIKESHED_TOKEN` from the account screen), and three new suggestions from `sug@example.com`: two to accept, one to reject.

1. `bikeshed comments <id>` lists the three, `[pending]`.
2. `bikeshed accept <id> <t1>`, then `<t2>`. `bikeshed get <id>` still prints the old text, because accepting mints no version; in the app, as an editor, the draft banner shows, and the draft has both changes.
3. `bikeshed reject <id> <t3> --reason "Not this one"`. As `sug@example.com`, the three threads read "Accepted.", "Accepted." and "Rejected: Not this one", each marked as an agent's.
4. Open the editor in a second window as `ed@example.com` and leave it open. `bikeshed accept` on a fourth suggestion answers that somebody has the document open in the editor, and writes nothing; so does `bikeshed commit`. Close it.
5. Open a comment thread as anybody. `bikeshed commit <id>` is refused until `bikeshed resolve <id> <thread>`, which leaves a "Resolved." note in the thread that its author is told of; `bikeshed reopen` leaves "Reopened.".
6. `bikeshed commit <id>` publishes one version with both accepted changes. Open the editor: it seeds from the new version, not from a stale log.
7. `bikeshed rename <id> New title`: the workspace list shows it, and `/d/<id>` still opens.

What this proves: the change is made where the page shows the quote, a review lands as one version, and the live log cannot silently undo an accept. What it cannot prove: that a real deployment's runtime account may read and clear the Realtime Database (operations overview, "When something is wrong").

### 16 · An agent watching a document hears what people say, and only once

1. Over MCP (or `curl` to `/mcp`), `publish_document` a short Markdown document. Keep the `cursor` it returns.
2. In the browser, comment on a passage, then resolve the thread.
3. `get_changes` with that cursor: `thread.opened`, `comment.added` with your words and the passage, and `thread.resolved` with your address. Keep the new cursor.
4. `get_changes` again with the new cursor: no events, and the same cursor back.
5. Share the document with a second account from the share panel, and call `get_changes` with that account's token: `access.changed` is not there. That event reaches editors only.

What this proves: the three triggers fire in the emulator and the feed reads them in order, once each. What it cannot prove: that Eventarc may invoke the triggers on a real deployment, or that a failed one is retried. Both show only there (operations overview).

### 17 · A file uploaded as the next version replaces the draft, and nobody's typing

Use any document you own at `v1`.

1. Open the editor, type a word you will recognise, and close the window without publishing. The document now has a draft and a live log.
2. In another window, **More → Upload a new version…**, choose a different `.html`, and **Publish**. The toast says `Published v2.`; the frame shows the new file. The version doc in the emulator UI says `publishedVia: "upload"`, and scripts the owner had trusted are blocked again.
3. Open the editor. It shows `v2`, not the word from step 1: the update dropped the draft's files and its log. Before 0.16.0 it brought the old draft back, and the first keystroke saved it over the new version.
4. Drag a file from the desktop onto the open document. A dashed target covers the page and the dialog opens with the file in it; nothing is published until **Publish**. The frame is never replaced by the file.
5. Open the dialog, then `bikeshed update <id> other.html` from a terminal. The dialog says `v3 was published while this was open` and will not publish.
6. Open the editor in a second window as another editor and leave it open. The dialog names them and will not publish; `bikeshed update` answers that somebody has the document open in the editor. Close it, and both work.
7. Upload the same file again: `No changes — the file is identical to v…`. The workspace card's **Actions → Upload a new version…** does the same as the viewer's menu.

What this proves: every update path refuses under an open editor and drops what the replaced draft left behind, and the dialog never publishes over a version its user has not seen. What it cannot prove: that a real deployment's runtime account may read and clear the Realtime Database. If it cannot read it, every update is refused as "could not tell whether anybody is editing" (operations overview, "When something is wrong").

### 18 · In Safari's engine, an untrusted document still answers

Chrome delivers every event from the document's frame, so nothing above can fail there for the reason this checks. Open an untrusted document with a thread on it in **Safari** (or on an iPhone, or in any iPhone browser):

1. In the console, on the parent page: dispatch an event into `document.querySelector("iframe.doc-frame").contentDocument` with a listener of your own on it. It is never called: the condition SPEC §6 describes.
2. Select a word. **Comment** appears, within a moment (the selection is sampled, not heard). On a touch screen it is docked at the bottom.
3. Tap or click the highlight. Its thread is selected in the panel.
4. A link to another site opens in a new tab, and the document stays.
5. **Edit**, type a word: the toolbar says `Saved` within a few seconds, and the draft holds the word.
6. Known and accepted: arrow keys pressed after clicking inside a deck's slide do nothing until you click outside it.

The same steps can be driven from a script with the system WebKit: a `WKWebView` signed in through the sign-in form, the gestures replaced by the parent selecting, focusing and clicking inside the frame. That is how 0.26.2 was checked, and it found every step above but one: a link clicked from script opened no tab, because a click from script is not a user's gesture, so step 4 with a real tap is checked by hand on a phone. It has no committed harness yet.

### 19 · On a phone, in Safari

`a28-phone-layout` measures fourteen sizes in Chromium. What only WebKit can tell you is below, on an iOS Simulator with Safari (`xcodebuild -downloadPlatform iOS`) or an iPhone, in portrait and then on its side. The Simulator shares this machine's network, so `http://127.0.0.1:<hosting port>` reaches a kept stack. Realistic flicks need real gestures: an XCUITest driving `XCUIApplication(bundleIdentifier: "com.apple.mobilesafari")` with `swipeUp(velocity: .fast)` produces them, in a throwaway project in a scratch directory.

1. A long untrusted document: about 105 px of bars, the title and the menu button in the first row.
2. Flick down: the bars go and the page keeps moving. Flick up: they come back. Nudge at the very bottom: nothing flickers.
3. Press and hold a word: the buttons dock at the bottom. Drag the handles: nothing moves under them.
4. Comment and reply: the page does not zoom, and the box stays visible above the keyboard.
5. Suggest edit: the form is at the top, and Suggest can be reached with the keyboard up.
6. Tap a highlight, then Document: back on the passage.
7. Signed out: select, Comment, Sign in, sign in. You are back on the document, with your thread on the passage.
8. A deck: the slide list starts closed, Slides opens it, a tap beside it closes it, and the bars never hide.
9. A short document: the bars stay. Then Documents, Folders, pick a folder: the drawer closes.
10. Share, Trash, Account: nothing cut off.
11. A comment posted with a token: tap `agent`. A toast says what it came through, and the thread stays as it was.


### 20 · Another site's page embeds a document, and the read is counted

The embed page is for a page on another site, so check it from one. `localhost` and `127.0.0.1` are different sites to a browser even on one machine, while two ports of one host are the same site, and would carry the session cookie the real thing never sees. Serve a one-line page from a scratch directory (`python3 -m http.server 8901`) holding `<iframe src="http://127.0.0.1:<hosting port>/embed/<public id>" style="width:100%;height:600px;border:0">`, and open it at `http://localhost:8901/`.

1. The document shows at its current version, and `curl -sI http://127.0.0.1:<hosting port>/embed/<public id>` has no `x-frame-options` and no `frame-ancestors`, but `cache-control: public, max-age=300` and `x-robots-tag: noindex`.
2. Make the host page tall enough that the embed starts below the fold. Wait: the document's Stats panel counts nothing. Scroll to it and wait two seconds: one more visit, and the label says how many came through embeds. The Activity panel says *read it in an embed*.
3. A link that leaves the document opens a new tab, and the host page stays.
4. Make the document private and reload after five minutes: *This document isn’t available here*, the same page an id that does not exist gets.
5. `curl -sI` for `/EMBED/<id>`, `/d/<id>` and `/signup`: the first is the embed page, the other two carry `x-frame-options: DENY`. On the emulator this is a smoke test only; Hosting's header globs are checked on a deployment (SPEC §2 "GET /embed/…").

### 21 · A folder publishes as one document, and the next version sends only what changed

Make a folder `talk/` holding `index.html` with `<link rel="stylesheet" href="style.css">`, `<img src="img/chart.png">` and `<video controls src="clip.mp4"></video>`, those three files (a clip of a few MB), and a `.env`.

1. Drop the folder on Documents. The dialog says it opens with `index.html` and that it left `.env` out. Publish. In the Storage emulator the document's files sit under `docs/<id>/blobs/`, one object per distinct file named by its SHA-256, and the version's record lists `files`, `hashes` and `sizes` (SPEC §4).
2. Open it: the style applies, the chart shows and the clip plays. The emulator cannot sign, so the clip is streamed; its `302` is checked on a deployment (SPEC §24).
3. Drop a new `chart.png` on the open document. The dialog says `chart.png` replaces `img/chart.png` and every other file stays as it is. Publish: *Published v2 — 1 file changed, 3 unchanged.* Only one new object appears under `blobs/`.
4. Drop the same picture again: *No changes — it’s identical to v2.*
5. Delete `img/chart.png` from the folder and drop the folder on the open document. Before anything is sent, the dialog warns that the folder becomes the whole next version and removes `img/chart.png`. Publish: the message counts 3 unchanged and 1 removed.

Large media are not proven here. A film over 25 MB goes up through a Storage session, and its link, its download and the bucket's lifecycle rule are Storage's and IAM's; the emulator is not evidence for any of them ([ADR 0038](../architecture/adr/0038-large-media-go-straight-to-storage.md)). The same goes for a picture of any size an agent sends through `open_uploads` ([ADR 0063](../architecture/adr/0063-an-agent-sends-its-pictures-as-files.md)). Unit tests stand in for Storage (`functions/test/large-media.test.js`, `functions/test/agent-uploads.test.js`, `cli/test/media.test.mjs`), and the checks after a deploy are in `docs/operations/overview.md`, "Upgrading".

### 22 · GitHub sync answers per caller, and a folder connects to a fake GitHub and is sent there

Nothing here may reach the real GitHub, so this comes in parts. The first needs only the emulators and checks who is told sync is on. The rest run against the fake GitHub the e2e harness runs: connecting a folder end to end, sending one, what people see, changes and new files coming home, and a change on both sides going in a pull request (SPEC §27).

**Who is told it is on.** Put `BIKESHED_GITHUB_SYNC=superadmins` and `BIKESHED_SUPERADMINS=you@example.com` in `functions/.env.local`, with the App's three values in the example shapes `functions/.env.example` gives (`BIKESHED_GITHUB_APP_ID=123456`, `BIKESHED_GITHUB_CLIENT_ID=Iv1.example`, `BIKESHED_GITHUB_APP_SLUG=example-app`). Sync also needs the App's three secrets to hold a value, and the emulator reads secrets from `functions/.secret.local`: write `GITHUB_APP_PRIVATE_KEY=x`, `GITHUB_WEBHOOK_SECRET=x` and `GITHUB_CLIENT_SECRET=x` there, one to a line. Nothing in this part calls GitHub, so any text will do. Git ignores that file, as it does `functions/.env.local`, but keep it to throwaway values all the same: nothing here needs a real one. Restart the emulators, then ask the endpoint as two accounts, each with its own personal access token:

```bash
curl -s -H "authorization: Bearer $TOKEN" http://127.0.0.1:5050/github
```

1. The superadmin's token answers `{"available":true,"web":"https://github.com"}`, and any other account's, and a request with no credential, `{"available":false,"web":"https://github.com"}`: `web` is GitHub's address, whoever asks. Every answer carries `Cache-Control: private, no-store`.
2. Set `everyone` and restart: the second account now gets `true`, and still the unauthenticated request does not. Set `off`, or misspell the value, and nobody does.
3. `POST` with either token, from `curl`, answers 403 `{"error":"This request has to come from Bikeshed's own page."}`, because `curl` sends neither `Sec-Fetch-Site` nor `Origin`. Add `-H 'sec-fetch-site: same-origin'`, as a browser does on Bikeshed's own page, and it answers 401 `{"error":"Sign in to continue."}`: an op takes only the account's ID token, as the consent page's decisions do, never a personal access token or the session cookie.
4. Set `superadmins` again, take any one of the three App values out, or empty one of the secrets, and restart: the superadmin's token now answers `{"available":false,"web":"https://github.com"}` too, because the deployment cannot connect.
5. With the flag on, move a document between two folders in the app, or with MCP `move_document`, never by editing its `folderId` in the emulator UI, which skips the membership cascade and the change log, so no trigger would see the move. In the Firestore emulator UI (4040) no `githubKicks` record appears, because neither folder is in a synced tree, and no record gains a `sync` field.

A marker can also be written by hand in the emulator UI on a folder's record (`sync: { root: <its id>, conn: "c1", isRoot: true }`; a real `conn` is a 64-character hash, and any text stands in for one here): its children, moved in through the app or MCP as above, or created there, take `root` and `conn`, and a `githubKicks` record whose `conn` is `c1` appears for each change, its id a hash of the event and the connection, to be deleted by the TTL on a deployment (the emulator does not run it). `githubReconcile` runs for each and changes nothing, since `c1` names no connection.

**Connecting, against a fake GitHub.** Connecting goes through GitHub's sign-in and API, as the person and as the App, and the e2e harness never lets a stack reach github.com. Its `--github-fake` option runs a stand-in beside the stack, and `a43-github-connect` drives the whole flow through it in a real browser:

```bash
npm run test:e2e -- stack up --tree HEAD --github-fake
npm run test:e2e -- run --attach <runId> --suite functional --spec e2e/specs/functional/a43-github-connect.spec.mjs
```

`stack up --github-fake` makes the stack a GitHub App of its own, its key pair, ids and secrets random and made at start. It writes them, with `BIKESHED_GITHUB_SYNC=superadmins`, or `everyone` with `--github-sync everyone`, and the two addresses the client honours only under the emulator, `BIKESHED_GITHUB_API_BASE` and `BIKESHED_GITHUB_WEB_BASE`, into `functions/.env.local` and `functions/.secret.local` in the stack's own copy of the tree, never in yours. The stack is ready only once a `ping` signed with its webhook secret answers 200, which proves the `github` function holds the App; the start log says `ready: the github function holds the fake GitHub's App (signed ping 200; …)`. `e2e/README.md` ("github-fake") says what the fake serves and how a case drives it. The spec's three cases:

1. **A43.1.** The stack's superadmin opens a folder holding a document, finds Connect to GitHub… in its menu, goes to the fake GitHub and back, its browser asking for the folder's page with no query, because the state and the code come back in the fragment, which no server is sent, is refused a public repository for a folder that isn't public, connects a private one, and sees the folder connected once the reconciler has marked the tree; the document then carries the marker and the folder its status. A push signed over its exact bytes makes one kick, its redelivery none, a tampered body a 401 and none, and a push to another branch none. Disconnect clears every marker and the records. GitHub was asked as SPEC §27 says: one sign-in, its code exchanged once, no `redirect_uri`, installation tokens only for that one repository, each with the four permissions, every request as `bikeshed`, and nothing tried to reach the real GitHub.
2. **A43.2.** An account that isn't a superadmin is told sync is off, and is offered no Connect to GitHub… on a folder it owns. A stack made with `--github-sync everyone`, as a deployment is once sync is open to every folder owner, runs A43.2's other half instead: the same account is told sync is on, `available: true`, and its folder's menu offers exactly one GitHub item, Connect to GitHub…. Each stack runs the half its flag asks for and skips the other, by the `github-everyone` capability, so the functional and concurrency suites can run on a stack at either flag:

```bash
npm run test:e2e -- stack up --tree HEAD --github-fake --github-sync everyone
```

3. **A43.3.** Account A starts a flow and stops at GitHub's sign-in; account B, a superadmin too, finishes GitHub's sign-in with A's link and lands on A's folder. B's `finish` is refused, its code is never exchanged, and A's flow is left unclaimed.

The stack's own address answers the operator's checks too (operations/overview.md, "Keeping folders in step with GitHub"): `/github/callback` sends a browser with no flow home with a `302`, and an unsigned delivery to `/github/webhook` is a `401`, which the function logs as `[github] webhook ? refused: bad signature`.

**Sending, against the same fake.** The fake takes commits too, as GitHub's Git Data API does: blobs named as git names them, trees on a `base_tree` with text inline, commits that record whether an author or a committer was sent, a branch that only moves forward and refuses while a case says so, and the branch's recent commits. It keeps every commit with its tree and its files' bytes, so a case reads back exactly what each commit changed. The fake holds nothing until a case gives it a scenario, so the walk is the spec `a44-github-outbound`, on a stack built the same way, beside `a43` in one invocation, as this stage ran them at its head:

```bash
npm run test:e2e -- stack up --tree HEAD --github-fake
npm run test:e2e -- run --attach <runId> --suite functional --spec a44 --spec a43
```

Its one case, **A44.1**, drives one folder as the stack's superadmin through the real pages, and waits before each read until the connection holds still: no pass holding it or asked to loop, no write-ahead record, and the branch and every document unchanged for 8 seconds.

1. The folder holds a Markdown document, an HTML page with an image, an empty subfolder, and a document whose `AGENTS.md` holds a token-shaped string made at run time, planted through the Admin SDK as a version stored before publishing checked for one would hold it. It is connected to `handbook` on `main` through the fake's round trip.
2. Connected, the branch has exactly one new commit, sent with no author and no committer, changing exactly the Markdown file and the page's two files, with their bytes, under names seeded from the titles. The token never reached GitHub, and its document reads refused, `credential`.
3. The Markdown document's title and address change in the Rename dialog, and Sync now runs a pass: nothing on GitHub moves.
4. A new version of it is one commit, changing that file alone.
5. Moved into the subfolder from its menu, it is one commit that moves the file.
6. GitHub changes the page through the fake's control port, as a person's push would, and Bikeshed publishes a new version of it: the document is a conflict, `changed-on-github`, no commit is made on main, nothing of it is written there, its picture included, and GitHub's file keeps the pushed bytes. Bikeshed's copy goes in one pull request instead, from `bikeshed/` and the page's name into main, labelled `bikeshed`, whose branch holds the new version and whose number the document's marker names.
7. The branch refuses updates and a new version goes up: the connection pauses `protected`, the head stays, and the folder's **GitHub…** dialog says so. The branch takes updates again, Sync now, and the pause clears and the commit lands.

Every request the functions made said `User-Agent: bikeshed`, and none tried to reach the real GitHub. Three negative controls plant the bugs those oracles exist for, each on a `--github-fake` stack (`e2e/patches/controls-a44-*`): a plan that ignores what GitHub holds at a recorded path fails step 6, a layout that names a document by its address fails step 3, and an `AGENTS.md` never read for a credential fails step 2.

**What people see, against the same fake.** `a45-github-surfaces` reads every screen a synced folder shows, as its owner and as a second account that reads it, on a stack built the same way, beside `a44` and `a43`:

```bash
npm run test:e2e -- stack up --tree HEAD --github-fake
npm run test:e2e -- run --attach <runId> --suite functional --spec a45 --spec a44 --spec a43
```

Its one case, **A45.1**, waits as A44.1 does before each read of a record:

1. A folder kept in a folder of its own holds three Markdown documents, one of them with an `AGENTS.md` holding a token-shaped string made at run time and planted through the Admin SDK, and a subfolder holding a fourth. It is shared with the second account as a viewer, and connected to a private repository on the fake. The first pass sends three, and refuses the fourth `credential`.
2. GitHub changes one document's file through the fake's control port, and Bikeshed publishes a new version of it, so it is a conflict, `changed-on-github`, and a pass opens its pull request into main. The records hold what the screens read: two documents synced at `v1`, the conflict at `v1` naming its file, the refused one naming its `AGENTS.md` and holding no version, and the root `private`, with 2 needing attention. In the folder's parent, the root's card says GitHub, then "2 need attention". Inside the folder, the synced card and the subfolder wear no chip, the conflict ⑂ and its pull request's number, named "Changed on both sides, in pull request #n", and the refused one Refused, each with its fact, the refused one's naming no file, since every member sees it. In Recent, the synced document says GitHub.
3. The owner opens the conflict: ⑂ and its number in the toolbar, and a banner that gives the conflict's fact, then the fix, then Open pull request #n, which goes to the pull request at the fake's address, the one `GET /github` gave, and Open on GitHub ↗ beside it, to GitHub's copy, its file on main, which the conflict's `there` names. On a phone 390 wide, where a touch screen's 44 px floor applies, each of the banner's two buttons keeps its words whole, inside it and the banner, clear of the sentence and of the other.
4. The reader opens it: the chip and its fact, and no banner.
5. A new version of the synced document goes up while the reader has it open: the chip reads GitHub, then Syncing, then GitHub again, drawn only after the fake had the commit holding that version.
6. Share on the synced document has the GitHub row: the repository, and who reads it there, in the private words.
7. Move, with a folder outside the tree chosen, says the document leaves GitHub and its history stays there; Cancel moves nothing.
8. The subfolder goes to the Trash from its card. Its document leaves GitHub, and its `sync` holds only `root` and `conn` (M-7). The Trash says, on the subfolder's row and on its document's, that each left GitHub with it.

Five negative controls plant the bugs those checks exist for, each on a `--github-fake` stack (`e2e/patches/controls-a45-*`): chips that ignore a quiet list fail step 2, a banner's button that shrinks with its sentence again fails step 3 on the phone, a banner for every reader fails step 4, a chip that says GitHub whatever version GitHub holds fails step 5, and a server that again writes only the documents its walk listed fails step 8. What a45 does not read: the chips at a phone's width, where the label is hidden and only the accessible name says it, the banner in WebKit, the Share row in dark mode, and the Paused, Connecting and Disconnecting chips.

**Changes coming home, against the same fake.** The fake serves blobs and compares as GitHub does, and a case can rename a file with an edit and delete a branch on it, so `a47-github-inbound` makes changes on GitHub and follows each one home through the pages, on a stack built the same way, beside the other GitHub specs and `a46`, the people-and-folders spec, whose filing goes through the move path ingest uses too:

```bash
npm run test:e2e -- stack up --tree HEAD --github-fake
npm run test:e2e -- run --attach <runId> --suite functional --spec a47 --spec a46 --spec a45 --spec a44 --spec a43
```

Each change is made through the fake's control port and its push delivered to the webhook, signed as GitHub signs one, so a pass is kicked and knows who pushed. Its first case, **A47.1**, works on a folder of seven Markdown documents of the superadmin's and one a second account published there, connected to a private repository:

1. Connected, all eight are synced.
2. GitHub edits a document with an open comment that its owner has read. Its next version has GitHub's bytes. Recent says it is new since the owner read it, Details lists the version with the GitHub badge, titled with who pushed it, and a link to the commit on the fake, and the comments banner says "1 open comment stays on v1".
3. The owner opens a document in the editor, and GitHub edits it. It waits, `editing`, and nothing of the change is taken; another window shows the chip and the banner's `editing` fact and fix. Closing the editor brings nothing in by itself. Opening the document again asks for a pass, which brings GitHub's version.
4. GitHub renames a document with an edit into `notes/`. It moves into a folder `notes` made with GitHub's name, under its new file name, with GitHub's edit as a new version. It is never trashed, and its comment stays open on v1.
5. GitHub edits a document, and Bikeshed publishes a new version of it before any pass reads the push. Neither change is written over the other: the document is a conflict, `changed-on-github`, one pull request labelled `bikeshed` carries its new version into main, and its card wears ⑂ and that pull request's number.
6. GitHub removes a document, which goes to the Trash.
7. GitHub removes five more, the second account's among them. The breaker trips on the owner's four, nothing goes to the Trash, and the mapping is paused `deletes`. Its manage view says how many, from where and in which commit, and offers Put them in the Trash and Put them back on GitHub in Sync now's place. On a phone 390 wide, both answers and Remove… lie wholly on the screen, and the sheet never scrolls sideways. Put them back on GitHub returns the four on the fake and clears the pause, and the second account's document waits, `removed-on-github`, for its owner. The superadmin, who edits it through the folder, opens it: its banner gives that reason's fact and fix, and Open on GitHub ↗ goes to the folder it left on the fake, since its file is gone there.
8. The branch is deleted. The folder is paused, `branch-gone`, in the words of its card and its manage view, and nothing is removed.

Its second case, **A47.2**, takes a document the second account keeps in a folder of its own, outside every synced tree, and shared as an editor with a third account, the filer, who can edit the superadmin's synced folder too. The filer adds it there with Add to my folder…, giving that folder's people Can edit, and the preview says it also goes to the repository. It lands at the folder's path in a commit naming the filer as the person who added it, and its chip says it is on GitHub through that folder. The superadmin, who connected the folder, edits it only through the folder's grant, and GitHub's edit comes in as a new version of the owner's document, badged GitHub. In Share, the folder's people drop to Can view. GitHub's next edit then waits, `no-access`, and Share still says the document is on GitHub through the folder. GitHub deletes the file, and the document is taken out of the folder, never trashed, and stays in its home with its version.

Nine negative controls plant the bugs those checks exist for, each on a `--github-fake` stack (`e2e/patches/controls-a47-*`): ingest that ignores what Bikeshed changed fails step 5, a change from GitHub let through an open editor fails step 3, a compare whose renames are never read fails step 4, a breaker that never trips fails step 7, a row of answers that never wraps fails step 7 on the phone, a held document's banner that links nowhere (`controls-a47-held-link`) fails step 7 on Open on GitHub ↗, and a Recent that counts a version by its address alone fails step 2; in A47.2, a commit that names whoever published the filed document fails on who added it, and a deletion never read as a listing to take out fails on its leaving the folder. What a47 does not read: the comments banner at a phone's width, the manage view's two answers in WebKit, Put them in the Trash, a pause `path-gone` or `read-refused`, and holds for a suggestion, an expiry, a credential, an LFS pointer or a file too large.

The waits in a47 are on conditions, never on a fixed time: GitHub's edit to the document open in the editor is made only once the owner's editing session is in the Realtime Database, where a pass looks for it, and an opening meant to bring a change in waits for the minute after the last opening's nudge, on the clock that nudge was stamped with. The two accounts a commit names in A47.2 are cast for the case, so the superadmin every spec on the stack shares keeps its own name. A47.2 also lets the connection hold still after opening the document, before GitHub's edit is pushed: a pass the opening started could otherwise read the new head before the push's delivery says who pushed it. That is by design, since GitHub's change is badged with its pusher only when the head a pass brings in is the head a delivery named (ruling 4b-R6), so a document opened between a push and its delivery brings the change in badged GitHub, without the pusher.

**New files coming home, against the same fake.** `a48-github-arrivals` seeds a repository with the fake's first push, so every file has its bytes, and connects a new folder to a path that holds pages, on a stack built the same way, beside the other GitHub specs:

```bash
npm run test:e2e -- stack up --tree HEAD --github-fake
npm run test:e2e -- run --attach <runId> --suite functional --spec a48 --spec a47 --spec a46 --spec a45 --spec a44 --spec a43
```

Its one case, **A48.1**, works on a private repository whose `docs/` holds `README.md`, a Markdown bundle `guide` with its picture, an HTML bundle `site` with a second page and a stylesheet, a folder `notes` of two pages, `policies/travel.md` showing `../img/map.png`, `drafts/x.md`, which the root's `.bikeshedignore` leaves out, `report.pdf`, and `Plan.md` beside `plan.md`:

1. From a folder of the superadmin's, the connect dialog makes a new empty folder with New folder in Documents, named after the path, and previews what it brings in, in its counts and words: five Markdown documents, a Markdown and an HTML bundle, two folders, one page that won't sync, named, two other files that come in only with a page that shows them, and one left alone. Then it connects.
2. Everything counted comes in, each synced at its path: the two pages, both bundles with their files, the two folders and their pages, and travel.md with the map it shows. The viewer draws guide's picture and travel.md's map. Neither drafts nor report.pdf comes in. plan.md waits, `taken-in-bikeshed`, naming Plan.md, and the manage view lists it with its fact and fix.
3. Recent says "New from GitHub" to the owner.
4. The commit status on the seeded head is `failure`, "Bikeshed: 1 not synced", linking to the folder, and no commit follows the seed: the import wrote nothing back.
5. GitHub pushes `notes/c.md`. It comes in, and the status on the new head stays `failure` while plan.md waits.
6. GitHub renames plan.md to plan-old.md. It comes in, and the status turns `success`, "Synced with Bikeshed".
7. A new Templates folder, made in the same dialog, is connected to `brand/templates/`. The template `invoice` comes in, and the loose README is not synced, `not-a-template`, which the manage view says in its words.
8. The owner replaces the map in travel.md through MCP `update_document`. GitHub gains one commit, which writes `docs/img/map.png` and nothing else.

Five negative controls plant the bugs those checks exist for, each on a `--github-fake` stack (`e2e/patches/controls-a48-*`): a mapping that never finds the root's ignore file fails step 2 on drafts, a Markdown bundle read as a folder fails step 1's preview, a loose page that brings none of what it shows fails step 2 on the map, a twin weighed by its spelling rather than its keys fails step 2 when it comes in beside the other, and a status never posted fails step 4. What a48 does not read: a design system coming in, a unit over the caps, a credential, an LFS pointer or a link on GitHub, an ignore file over 1 MiB, the arriving line while an import waits for a later loop, and a picture two pages show.

**A change on both sides, and connecting with content, against the same fake.** The fake serves pull requests as GitHub does, opened from a branch, merged by a merge commit, a squash or a rebase with a person's resolution, closed as a person or a bot, its branch deleted, each with when it closed, and a case delivers each `pull_request` event to the webhook signed as GitHub signs one. `a49-github-conflicts` follows a conflict through its pull request, and connects a folder that holds documents to a path that holds pages, on a stack built the same way, beside the other GitHub specs:

```bash
npm run test:e2e -- stack up --tree HEAD --github-fake
npm run test:e2e -- run --attach <runId> --suite functional --spec a49 --spec a48 --spec a47 --spec a46 --spec a45 --spec a44 --spec a43
```

Its first case, **A49.1**, takes one Markdown document connected to a private repository:

1. GitHub edits its file, and Bikeshed publishes v2 before any pass reads the push. GitHub's change is never overwritten: no commit follows it on main, and its file keeps the pushed bytes. The document is a conflict, `changed-on-github`, naming its pull request: one, open, from `bikeshed/` and its name into main, labelled `bikeshed`, the connector's review asked, its title and body word for word, its record carrying v2, and its branch one commit on the commit both sides last agreed, holding v2's bytes. The commit status on GitHub's head is `failure`, "Bikeshed: 1 in pull requests".
2. The viewer's chip is ⑂ and the number, named "Changed on both sides, in pull request #n" to a screen reader; the banner reads the fact, the fix and Open pull request #n, to the pull request on the fake, then Open on GitHub ↗, its second link, to GitHub's copy, the file on main; and the manage view lists it with the pull request's link.
3. v3 goes up while the pull request is open: the branch gains exactly one commit, on its head, changing only the file, and main is untouched.
4. Update branch is pressed on the fake, as a person resolves a conflicting pull request on GitHub, merging main into the branch with a resolution for the file, then the pull request is merged and its event delivered. v4 holds the resolved bytes, made on v3, the version the pull request carried, naming the merge commit; the document is synced with no pull request, nothing is written back, the branch, whose head is Update branch's merge and no longer Bikeshed's commit, is deleted at the head GitHub merged and the record lets the pull request go, the status on the merge commit is `success`, and the chip goes quiet in the folder.

Its second case, **A49.2**, takes another document whose owner types in the editor, leaving a draft, before GitHub edits its file and the push is delivered. One pull request opens, its body saying closing drops the edits not yet published that it carries, its record carrying v1 and the draft, and its branch holding the draft's page. A bot, sender type `Bot`, closes it: nothing changes in Bikeshed, version, draft and main alike, and a new pull request carries the same. A person closes that one: v2 is GitHub's copy, made on v1, the draft is gone from the document and from Storage, nothing goes back to GitHub, and the branch is deleted.

Its third case, **A49.3**, seeds `docs/README.md` and `docs/guide.md` and makes a folder holding a README with other words and a roadmap. Connecting it to `docs` through the dialog is refused by name, "docs/README.md is in Manual … and on main, and they differ. Make them the same, rename one, or connect an empty folder.", with Connect disabled and nothing marked. Once the README holds GitHub's words, as v2, the preview says "Brings in 1 Markdown document from docs.", "1 document is the same on both sides." and "Sends 1 document to docs.", and connecting leaves exactly three documents, the README still v2 at its own path, guide.md in from GitHub and the roadmap, with one commit after the seed changing only the roadmap's path: no twin.

Five negative controls plant the bugs those checks exist for, each on a `--github-fake` stack (`e2e/patches/controls-a49-*`): a change on both sides sent over GitHub's copy fails A49.1 step 1, a person's close let go of as a bot's is and a settled version that keeps the draft each fail A49.2's person's close, a bot's close settled as a person's fails A49.2's bot's close, and a compare that takes a page that differs for the same fails A49.3's refusal. What a49 does not read: a squash or a rebase in a browser, a `taken` pull request, a close whose delivery is lost, a removal from GitHub while a pull request is open, Bikeshed's own close on the Trash, and the chip and banner at a phone's width or in WebKit, checked in a real browser on a kept stack.

**A synced folder read as its repository reads, against the same fake.** `a50-github-readers` reads what a synced folder shows its readers through the real pages, its README, its header, its rows and the links between its pages, for its owner and for a second account who reads it but not every page a link names, on a stack built the same way, beside the other GitHub specs:

```bash
npm run test:e2e -- stack up --tree HEAD --github-fake
npm run test:e2e -- run --attach <runId> --suite functional --spec a50 --spec a49 --spec a48 --spec a47 --spec a46 --spec a45 --spec a44 --spec a43
```

Its first case, **A50.1**, seeds the repository with the fake's first push, waits as the others do until the connection holds still before each read of a record, and builds each step on the one before:

1. `docs/handbook` holds `README.md`, linking `./travel.md#costs` and `../elsewhere/x.md`, `travel.md`, whose Costs section is far down its page, and `visas.md`, with `docs/elsewhere/x.md` beside it. A new folder connected to `docs/handbook` brings the three pages in. The folder shows the README below its list, in a frame that runs no script; its header's Open on GitHub ↗ is the tree link to `docs/handbook`, named "Open on GitHub: docs/handbook"; and each row shows its page's file name.
2. The owner opens the README: the travel link goes to travel.md's page here, in the same tab, with the Costs section in view, and the other, to a path with no page here, is GitHub's blob link, which opens beside the viewer. A second folder connected to `docs/elsewhere` brings x.md in, and for the owner the same link now opens x.md's page here. The second account, who reads the handbook folder and not the other one, opens the README: travel.md opens here for them too, and x.md, which they can't read, goes to its file on GitHub, never to its page here, so it is the read check on a link's target that decides, not whether a page is there.
3. The owner renames travel.md to trips.md in the Rename dialog's File name: the name changes in Bikeshed with no new version and the address it had, the next pass moves the file on GitHub in one commit, and its row says trips.md.
4. GitHub removes visas.md, and Bikeshed publishes a new version of it before any pass reads the push. It waits, `changed-on-github`, its status's `detail` naming the path GitHub removed and its `there` empty, and nothing is put back on GitHub; its banner says it was removed, and its Open on GitHub ↗ is the tree link to the mapping's folder, never the path GitHub removed.

Its second case, **A50.2**, makes a folder holding a subfolder named "Notes: old", whose colon won't work on every computer. Connecting it, the preview refuses it by name and offers a box to rename it where it stands; renamed "Notes old" there, the preview is asked again and gives way to what the folder sends, and it connects, its document reaching GitHub under the new name.

Each opening that follows a link first waits until the viewer has applied the server's answer: the `links` request is held at the route until the page is watched, then the case waits for its response and for the frame's link listener to be attached again after it, never for a fixed time and with no click before it.

Five negative controls plant the bugs those checks exist for, each on a `--github-fake` stack (`e2e/patches/controls-a50-*`): a links op that opens every live record of the connection with no read check on its target fails step 2 on the second account, a pass that never writes a folder's README pointer fails step 1, a file name op that keeps the name the file had whatever was typed fails step 3, a banner that links the path the hold's `detail` names rather than one in `there` fails step 4, and a dialog that never asks the preview again after a folder is renamed in it fails A50.2. What a50 does not read: a link, an anchor or a README in WebKit, where the frame gives the viewer no clicks and the links are rewritten instead; GitHub's own slug of a heading, against a page GitHub rendered; a README pointer a pass hasn't caught up with, Add a README, and a README past its date; the document menu's Open on GitHub ↗; a reader the flag leaves out; and Move's words for a folder the person's list doesn't hold. The app's unit tests hold each of those in jsdom; WebKit and GitHub's own slugs want a real browser and a real repository.

**What stage 6a changed, against the same fake.** `a51-github-hardening` drives through the real pages what hardening GitHub sync changed for people, on a stack built the same way, beside the other GitHub specs:

```bash
npm run test:e2e -- stack up --tree HEAD --github-fake
npm run test:e2e -- run --attach <runId> --suite functional --spec a51 --spec a50 --spec a49 --spec a48 --spec a47 --spec a46 --spec a45 --spec a44 --spec a43
```

1. **A51.1.** The superadmin's folder, which a second account can edit, holds a document that account published there, and is connected. A push renames its file where it is: the superadmin, who connected the folder and can edit the document, takes the new name with no new version, its title, address, home and owner as they were, and its row shows the new file name. A second push moves it to another directory: it waits `moved-on-github`, nothing moves it back on GitHub, and its Open on GitHub ↗ goes to the file where GitHub has it now, never the place it left.
2. **A51.2.** The owner of a connected Markdown document saves a draft in the editor, and GitHub edits the file, so a pull request opens carrying the version and the draft. A person merges it on the fake: the merged file is the next version, the draft is gone, and the document's Activity reads "dropped the draft when pull request #n was merged by @…", its "#n" linking to the pull request on the fake.
3. **A51.3.** Three folders are connected to three paths of one repository, Guides with seven documents, Recipes with one and Notes with one. A push removes six of the Guides, which trips the breaker, and nothing goes to the Trash; a push removes Recipes' only file, its folder gone with it, which pauses Recipes `path-gone`; then main refuses updates and Notes gets a new version, which pauses the connection `protected` over all three. The manage view says every row in the connection's words, Guides listing the six paths GitHub removed under how many and keeping both its answers, Recipes keeping Put them back on GitHub, Notes Sync now. Put them back on GitHub on Recipes, pressed while the connection is paused, ends Recipes' own pause and writes nothing to GitHub; once main takes updates again and Sync now is pressed, the connection resumes, Recipes' file is back on GitHub beside Notes' new version, and Guides' question still waits for its answer.
4. **A51.4.** A push whose sender is `mona-cat_octo` edits a connected document: History's GitHub badge is titled "GitHub, pushed by @mona-cat_octo (…)", as the version records.

Four negative controls plant the bugs those checks exist for, each on a `--github-fake` stack (`e2e/patches/controls-a51-*`): a plan that follows GitHub's rename of a document at home only when it is the folder's owner's own fails A51.1's rename, a settle that never writes `draft.dropped` fails A51.2's Activity, a manage view line that never sends the breaker's paths fails A51.3's list, and the login pattern without `_` fails A51.4. What a51 does not read: Activity's "#n" as text for an editor whose list lacks the root, a rename held `no-access` for a folder's owner who can't edit the document, a connect refused at its deadline, and the paused read's fallback while the index builds; the unit tests hold each of those, and the last wants a real deployment, since neither the emulator nor the tests' fake refuses a query for a missing index.

What the fake cannot show: GitHub's own pages and their wording, the App's registered addresses, a real delivery and its retries, and that Hosting forwards only `__session` to a function, which is why no cookie carries the flow. Nor can it show what only GitHub decides about a commit: the Verified badge, the routes by repository id, a branch protection's own answer, the time a large write takes, its rate limits and how long a large first export runs; or about a pull request: the label made on first use, whom it lets be asked to review, the sender a real bot's close names, and a ruleset over `bikeshed/` branches. Each is checked on a real deployment after the release, in the operator's runbook ("Keeping folders in step with GitHub", step 9).

## Automated: `npm run test:e2e`

The suite in `e2e/` runs most of this walkthrough by itself. It builds a copy of the product from the tree and starts it on its own ports, with its own emulators, a local Mailpit for mail and its own `functions/.env.local`. It builds the app from `app/.env.example` with the copy's own origin, so none of "Running it" applies to it and nothing in it can reach a deployment. It is **opt-in**, and neither `npm run verify` nor CI runs it. One run takes minutes and gigabytes, and it needs Java, Mailpit and system Chrome on the machine. Its concurrency tier is a measurement that wants the machine to itself. [`e2e/README.md`](../../e2e/README.md) is the full guide.

```bash
npm run test:e2e -- --self-test          # the harness's own tests, no stack
npm run test:e2e -- run --suite smoke    # a stack from HEAD, canaries, a functional smoke, stack down
npm run test:e2e -- stack up --tree worktree                       # keep a stack; prints its runId
npm run test:e2e -- run --attach <runId> --suite functional        # every functional spec against it
```

Specs are under `e2e/specs/`; the `A` cases are `functional/`, the `C` cases `concurrency/`.

| # | Specs | Cases | What runs by itself | Still by hand |
|---|---|---|---|---|
| 1 | a12-versions, a20-mcp, a20-cli | A12.1, A20.2 `update_document`, A20.7e, A20.7s | identical bytes mint nothing on `/publish?update=`, `update_document`, an editor's commit and `publish --watch` | the operator script's `NO-OP` line |
| 2 | a10-markdown | A10.2 | `format`, `entry`, `sourceEntry`, `rendererVersion`; both files stored and zipped | the operator script's actor, `uid: null, channel: "cli"` |
| 3 | a02-matrix-http | A2.X, A2.AN | a stranger's and an anonymous 404 are byte-equal to an absent id's: status, body and headers | — |
| 4 | a03-visibility, a02-matrix-http, a18-stats | A3.1–A3.7, A3.9, A2.LK, A2.LKw, A18.5 | every proxy, `/unlock` and `/d` row; private and absent byte-identical; the `public/{id}` keys; link grants and rotation; `POST /view` without the token | production's own headers (below) |
| 5 | a05-reading-trust, a15-forks | A5.1, A5.8, A15.2 | the three trust rows; a fork resets `trusted`; the plain address locked for everyone, the run address unlocked only for the reader who consented, a worker's fetch refused | — (A5.1 uploads the samples rather than forking them) |
| 6 | a05-reading-trust | A5.7 | `elementId: "s5-sections"`, the highlight redrawn, both ancestors open, the other eight closed | — |
| 7 | a09-editing | A9.7, A9.11 | the commit refused with its reason; every v1 and v2 count; no duplicate id; `#dot-nav` empty in the bytes and filled when read; v2 clean and its hash right | — |
| 8 | a10-markdown | A10.1, A10.5 | the disabled controls and their tooltip; the format-aware download menu | — |
| 9 | a10-markdown | A10.3, A10.4 | the diff is the edit alone, untouched blocks, comments and SPDX kept; a no-op commit is `deduped: true`; an edited block the serializer wrote, raw text and comments included, comes back unchanged when edited again | — |
| 10 | a20-mcp, a06-comments, a18-stats, a19-account | A20.1, A20.2, A6.1, A6.9, A18.3, A19.5 | 41 tools; each thread's quote; the agent's thread highlighted in the viewer; `via` mcp beside web; Markdown source from `get_document`; `apiReads` with `ms: 0`, the human stats untouched | — |
| 11 | a15-forks | A15.1, A15.1b, A15.2, A15.3, A15.3b | signed-out Fork → sign-in → one fork; the record and the server-only `forks/{id}`; two hops, `changed`, the walk stopping at a hidden parent | the Fork chip, the "Forked from" panel, the dot and the card's count (lineage is checked through its API) |
| 12 | a16-decks, a14-workspace, a02-matrix-http | A16.4, A16.5, A14.6 | cover then slides, once each; the `thumb` record, `updatedAt` untouched; the rail as `<img src="/thumb/…">`; a viewer posts nothing; a non-member's 404; the workspace's own covers | each slide's final state, and the reload served from the browser's cache (only the `immutable` header is checked) |
| 13 | a07-suggestions, a08-review, a24-responsive-a11y | A7.1, A7.2, A7.4, A8.1–A8.3, A8.9, A24.2c, A24.2d | Suggest refused across paragraphs; `409` with `pendingSuggestions`; the highlight API with no mutation; `claim` → `POST /draft` → `accept`; the reject note; the co-editor sees the change once; clean committed bytes; the keyboard walk | the struck text and inline replacement redrawn after an Edit |
| 14 | a20-mcp, a22-oauth, a20-cli, a19-account | A20.4, A22.1, A22.2, A22.6, A22.7, A20.7p, A19.6 | the `401` challenge with `no-store`; the issuer equal to `authorization_servers[0]`; registration, consent, 41 tools; Revoke → `invalid_token`; CLI login; a skill zip holding `<name>/SKILL.md` alone | the MCP Inspector itself (a scripted OAuth client stands in), and the CLI's own browser (stubbed) |
| 15 | a20-cli, a20-mcp, c06-leave-commit, c12-agent-vs-editors | A20.7h, A20.7i, A20.7k, A20.2 `commit_draft`, C11, C12d | accept, reject and commit from the CLI, with only the commit minting; the resolve and reopen notes; an agent's accept and commit refused while an editor is open | the CLI's own wording of that refusal |
| 16 | a21-changes, a20-mcp, a20-cli | A21.1–A21.3, A20.2 `get_changes`, A20.7j | the three events once each, in order; a quiet cursor comes back unchanged; `access.changed` reaches editors only | Eventarc on a real deployment |
| 17 | c12-agent-vs-editors, a12-versions, a20-cli | C12a–C12c, A12.5, A12.6, A20.7e | an update refused `409` naming the editors and leaving draft and log alone; an update dropping both, the next editor seeing the new version; `publishedVia: "upload"`; a stale base; identical bytes | **the whole dialog**: Upload a new version…, its toast, dropping onto an open document, "vN was published while this was open", the editors it names, "No changes", the card's entry |
| 18 | a25-folder-links | A25.1–A25.4 | a folder's key opens a private document two levels down to read: `/unlock` in both forms, keyed bytes `public, max-age=300` and noindex, the folder's `/folder/**` shell named; every refusal one empty 404 or the generic no-store shell; no grant and no write for a signed-in stranger, over HTTP or MCP; rotation, a document moved out, a folder's date ending its link and nothing else; the signed-out walk, with no comments offered | the Share dialog's folder section, and production's own headers on `/folder/**` and keyed `/content/**` |
| 19 | a01-identity | A1.10 | an account Google renamed, over the Auth emulator's Google sign-in: the old address still in Firebase's token, `moving` with no cookie, the `moveAccount` job `done`, the next Google sign-in the new address, which reads what was shared with it and shares its own document; its ACL log says `address-moved`; the old address's `__session` and personal token refused | the browser's "Moving your account to …" screen and the drift notice (unit-tested in `app/src/auth.test.tsx`), a real Google token's signature (unit-tested in `functions/test/accountmove.test.js`), and a real account's move in production |
| 20 | a26-trash, a14-workspace | A26.1–A26.5, A14.5, A14.5b | a trashed document refused as an absent id to a viewer, its key, a link grant, a folder's link, MCP and a direct Firestore read, and every one open again on Restore; every write refused with the Trash's 409, the owner's too; a team change while it is trashed handing it to nobody; the owner's banner with Restore and no Edit; another owner's document in a trashed folder restored at their own root; Move to Trash with Undo, a folder's question, and Trash restoring a whole subtree | how the Trash page reads on a phone, and Undo reached from a screen reader |
| 21 | a27-purge | A27.1–A27.5 | the emailed code deleting a trashed document forever: a tombstone with only `purgedAt`, no version, no log entry written after, no object under `docs/{id}/`, its link the absent id's 404, its id never given again; a CLI and an MCP token refused; five wrong codes burning the code; a folder's early purge leaving another owner's document in their Trash, restored at their root; email off refusing with its reason and sending nothing; the Trash page's day, dialog and code | the daily job, which the Functions emulator loads and never runs (purge.test.js calls it as a library); the deploy's Cloud Scheduler role, which only a real deploy can show |
| 22 | a28-phone-layout | A28.0–A28.19 | fourteen sizes, every surface: no sideways scroll, overlap, clipped control, squeezed icon, cut word or target under 44 px, and no text field under 16 px on touch; two rows of bars, gone on the way down and back on the way up; a comment started signed out on its passage after signing in; a deck and the folder drawer out of the way | what WebKit alone decides: momentum, the keyboard, selection handles |
| 23 | a43-github-connect (`--github-fake` stack) | A43.1–A43.3 | connecting through the real dialog and the fake GitHub's sign-in, the way back's code kept out of the folder page's request, a public repository refused for a folder that isn't public, the markers the reconciler writes and Disconnect clears; one kick per signed push, none for a redelivery, a tampered body or another branch; GitHub asked once, with no `redirect_uri` and one repository's token; no Connect to GitHub… for an account sync is off for, and, on a stack at `everyone`, Connect to GitHub… for any folder's owner; a flow another account cannot finish | GitHub's own pages and the App's settings, a real delivery, and Hosting's cookie handling, on a real deployment after the release |
| 24 | a44-github-outbound (`--github-fake` stack) | A44.1 | one commit with no author or committer for a connected folder, its files' bytes under names seeded from titles; nothing of a document whose `AGENTS.md` holds a credential, refused `credential`; nothing moved by a new title and address; one commit each for a version and a move; a page GitHub changed and Bikeshed changed too a conflict, `changed-on-github`, its file left as GitHub has it and Bikeshed's copy in a labelled pull request from a branch of its own; a refused push pausing `protected` with the head unmoved, and Sync now landing it once the branch takes updates | the Verified badge, the routes by repository id, a real protection's answer, large writes, rate limits and a large first export's time, on a real deployment after the release |
| 25 | a45-github-surfaces (`--github-fake` stack) | A45.1 | a synced folder's chips wherever it is listed: the root's card counting what needs attention, only what isn't on GitHub marked inside it, GitHub in Recent; a conflict's ⑂ and pull request number; the fact then the fix told to the owner, with Open pull request #n to the pull request at the fake's address and Open on GitHub ↗ to GitHub's copy, and on a phone each button whole beside or beneath the sentence and clear of the other, and the fact alone to a reader; Syncing until GitHub has the version; Share's GitHub row and Move's hint; a document trashed with its subfolder keeping its marker and no status, and the Trash saying it left GitHub | the chips at a phone's width, the banner in WebKit and the Share row in dark mode, in a real browser on a kept stack; the Paused, Connecting and Disconnecting chips |
| 26 | a47-github-inbound (`--github-fake` stack) | A47.1, A47.2 | an edit from GitHub as a new version, new in Recent for its owner, badged GitHub in Details with its commit linked, and the comments banner naming the version its comment stayed on; an edit held `editing` while the editor is open and brought in by the next opening; a rename with an edit into a folder made with GitHub's name; a change on both sides written over neither, Bikeshed's copy in a pull request; a removal to the Trash; five removals stopped at the breaker, put back on the fake, the second account's waiting for its owner, its banner's Open on GitHub ↗ going to the folder it left; a deleted branch pausing `branch-gone`; a filed document's commit naming who added it, GitHub's edit coming in while the folder's people can edit it and waiting `no-access` once they can only view it, and GitHub's deletion taking it out of the folder | the comments banner at a phone's width, the manage view's two answers in WebKit, Put them in the Trash, a pause `path-gone` or `read-refused`, and the holds for a suggestion, an expiry, a credential, an LFS pointer or a file too large |
| 27 | a48-github-arrivals (`--github-fake` stack) | A48.1 | a new folder made and previewed in the connect dialog, in its counts and words; pages, bundles with their files, folders, and a loose page with the picture it shows coming in synced, drawn in the viewer; what .bikeshedignore leaves out, a file no page shows and a twin kept out, the twin waiting `taken-in-bikeshed` in the manage view's words; New from GitHub in Recent; the commit status `failure` while a page waits and `success` once a rename lets it in, with no commit after the import; a Templates folder taking only its template; a loose page's picture changed in Bikeshed sent alone | a design system, the caps, a credential, LFS or a link on GitHub, an ignore file over 1 MiB, the arriving line, and a picture two pages show |
| 28 | a49-github-conflicts (`--github-fake` stack) | A49.1–A49.3 | a change on both sides never written over GitHub's, its copy in one labelled pull request from `bikeshed/<name>` with the connector's review asked, its title and body word for word and the commit status counting it in pull requests; ⑂ and the number, the banner's and the manage view's Open pull request #n; a new version one commit on the branch; a merge with a resolution as the next version on the carried one, the branch deleted and the status `success`; a draft carried, a bot's close changing nothing and opening a new one, a person's close making GitHub's copy the next version and dropping the draft; a README that differs refused by name in the connect dialog, and once it matches, the preview's same and sent counts and no twin | a resolution committed to the branch before the merge, a `taken` pull request, a lost close delivery, Bikeshed's own close, and the chip and banner in WebKit, in a real browser on a kept stack |
| 29 | a50-github-readers (`--github-fake` stack) | A50.1, A50.2 | a synced folder's README below its list in a frame that runs no script, its header's Open on GitHub ↗ to the folder's path and named for it, and each row's file name; the README's links to a page here, in the same tab and landing on its heading, or to GitHub's blob link where no page is, and, for a second account who can't read the page a link names, to its file on GitHub; a file renamed in the Rename dialog moved on GitHub in one commit, with no version and the same address; a document GitHub removed after it changed here waiting with `there` empty, its banner going to the mapping's folder; a folder whose name won't work in a clone renamed in the connect dialog and connected | links, anchors and the README in WebKit, and GitHub's own slug of a heading, in a real browser against a real repository; Add a README, a stale or expired README pointer, the menu's Open on GitHub ↗, and a reader the flag leaves out, in jsdom alone |
| 30 | a51-github-hardening (`--github-fake` stack) | A51.1–A51.4 | somebody else's document renamed on GitHub where it is taking the new file name for the folder's owner who can edit it, with no version and its title, address and home as they were, and moved to another directory waiting `moved-on-github`, its Open on GitHub ↗ where GitHub has it; a merged pull request's dropped draft in Activity, its "#n" linking to the pull request; the breaker's list of removed paths, and Put them back on GitHub kept and taken under a paused connection, sent once it resumes; a pusher's login with an underscore in History's badge | Activity's "#n" as text, a rename held `no-access` and a connect past its deadline, in the unit tests; the paused read while its index builds, on a real deployment |

**What stays by hand, and why.**

- **The upload dialog (17).** It arrived in 0.16.0, after the specs were written. The specs send its request raw, so the server's answers are covered, but no spec opens the dialog.
- **Third-party and system UI (14).** The MCP Inspector, and the browser `bikeshed login` opens, are other people's programs. The specs drive the same protocol with a scripted client and a stubbed opener.
- **The operator scripts' own output (1, 2).** The specs publish over HTTP, MCP and the CLI. The operator script runs once, in the smoke tier, so its console line and its account-less actor are read only here.
- **What only a deployment shows.** Eventarc invoking the triggers and retrying them (16), the runtime account's access to the Realtime Database (15, 17), and real Hosting's caching are production properties. The emulator cannot show them (CLAUDE.md), and the suite's production tier is refused in this build.
- **Pixels and a few UI words (11, 12, 13).** Where a step is judged by eye, the specs check the record or the API behind it instead.

A case tagged `defect:` reports TODO, not a pass. It is a known product defect, or a SPEC question under triage, and some rows above contain one. A green `run` therefore does not say every row holds. **Known weaknesses** in `e2e/README.md` says how to read those cases. It also lists the cases that need a specially built stack, and the gaps in the functional specs that were deliberately left open.

## What this walkthrough found

Four defects, none of which the 344 unit and rules tests could have caught, because each needed a real runtime:

| | Found because |
|---|---|
| `admin.firestore.FieldValue` is `undefined` inside the Functions emulator, so every write that stamps a timestamp threw | the unit tests call these modules in a plain Node process, where the emulator's proxy does not exist |
| the peer-presence overlay survived into edit mode | the invariant harness mirrored a hook declaration order it did not contain |
| `list_documents` reported `format: "html"` for every document | `format` lives on the version; nothing read it from a real one |
| editing a Markdown document deleted every HTML comment in it | turndown never visits comment nodes, and no fixture had a comment |

The peer-overlay one is worth dwelling on: it was caught by the project's own dev-only assertion, which crashed the viewer with an exact diagnosis rather than letting the overlay reach the serializer. That assertion earned its place.
