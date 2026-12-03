# Bikeshed — implementation spec (normative)

Every module MUST conform to this file. It supersedes prose elsewhere, including `README.md` and `docs/architecture/overview.md`. Field names, endpoint shapes, and the auth flow are FIXED here. If something is underspecified, prefer the simplest choice consistent with the rest of this document.

**Section numbers are a public API.** Roughly a hundred source files cite `(SPEC §N)` in their header. Append, never renumber. A withdrawn section becomes `§N. (withdrawn — see §M)` and keeps its number forever.

---

## 0. What this is

Versioned document publishing with highlight-anchored feedback.

People publish HTML pages with the files they use, or Markdown sources, share them with named reviewers, teams, or the public, and collect threaded comments anchored to highlighted passages. Documents are immutable versions; content lives in a private bucket, and every read of it is decided by an authorizing proxy, which streams it or, for video and audio, hands the reader a link to that one file that lives ten minutes (§24). Publishing and infrastructure are driven by idempotent scripts, a terminal CLI and an MCP endpoint, so agents are first-class publishers alongside people.

The optional landing-page explainer is operator-reviewed public marketing media, not a published document. It MAY be served directly from a separate public bucket, never the private document-content bucket. A media revision is immutable; its MP4, captions and poster MUST agree before the landing page references it.

---

## 1. Identity gate

A request is valid only if it is signed in with a **verified** email address:

```
request.auth != null && email_verified == true && email is string
```

`email is string` is a real conjunct, not decoration: a custom token can carry `email_verified: true` with no `email` claim, and without this the principal reaches the member checks and denies only by accident.

There is **no built-in domain restriction**. The per-document owner+member ACL is the access control. A deployment MAY add a domain allowlist; it is empty by default, which means open.

**All emails are stored and compared LOWERCASED.** This is what makes the `array-contains` list rule in §5 exact rather than merely close.

### 1.1 Single source of truth

`config/access-policy.json` is the only place the policy is written. It is rendered by `tools/build-policy.mjs` into four **committed** artifacts, each carrying a `GENERATED — DO NOT EDIT` banner and the source sha256:

| Artifact | Why it exists separately |
|---|---|
| `firestore.rules` | `.rules` files cannot import |
| `database.rules.json` | same |
| `functions/src/generated/policy.ts` | Cloud Functions uploads only `functions/`, and tsconfig pins `rootDir: "src"` |
| `app/src/generated/policy.ts` | Vite bundles only what it can import from `app/src` |

`npm run check:policy` re-renders in memory and byte-compares. It runs as `pretest` and as the first step of `npm run build`. The artifacts are committed, not gitignored: a security boundary that is not in git is not reviewable and has no diff history.

The renderers in `config/policy.mjs` are **pure functions**, so the rules tests render allowlist mode in memory and feed the string straight to `initializeTestEnvironment` — no temp file, no second fixture that can drift.

### 1.2 The client never receives the allowlist

Vite inlines everything it imports into the public bundle, so `app/src/generated/ policy.ts` carries the email SHAPE rules and one boolean (`POLICY_IS_OPEN`) and never the domain list. The client learns policy outcomes from `POST /session`, which returns exactly five typed outcomes: `ok`, `unverified`, `not_allowed`, `session_failed`, and `moving` when Google has renamed the account (§14).

### 1.3 Email validity

Two separate questions, never conflated:

- `isEmailShapeValid(email)` — structural. Always applies. Rejects whitespace, control characters, `..`, leading/trailing dots, and **`$ # [ ] /`**. The last five are illegal RTDB key characters, and the presence mirror (§16) keys on email — so this validator is what guarantees every stored address is representable as a key.
- `isAllowedEmail(email, policy)` — policy. Applies only when an allowlist is configured. Matching is **anchored**: `example.com` does not match `a@evil.example.com`. A leading dot (`.example.com`) is the explicit subdomain opt-in.

Two distinct 400s so the UI can explain: `invalid email address` versus `email not permitted by policy`.

### 1.4 Two consequences of an open gate

**(a) Presence is gated by a server-maintained mirror, not by the identity gate.** See §16. Without it, any signed-in account could enumerate the slug space and learn who reads what.

**(b) Read-only endpoints collapse 403 into 404.** `/content/**`, `/download/**`, `/unlock` and `/view` return `404` for "you may not read this" and for "this does not exist" alike. Mutation endpoints answer `403` only to a caller who may READ the document, who already knows the id; everyone else gets the same `404` as an absent id, or every write endpoint would be the existence check the read paths closed. This drops no feature and closes the existence oracle that an open gate would otherwise open. "May read" includes an unlisted document's key or link grant (§17), and nothing less: without them an unlisted document answers exactly as a private one. The viewer's not-found page offers to sign in, or to switch account, from the reader's own sign-in state alone; it is never given the document, so it says no more than the `404` does. Owner-only refusals and thumbnail-write refusals resolve the caller's current stored link grant before choosing that status, including GET `/access`; this changes no authority. A rotated, missing, or private-document grant proves nothing. Expiry freezes content access and writes as §17 specifies; it does not erase an already known id from the refusal's ACL check.

---

## 2. HTTP endpoints

Hosting rewrites → Cloud Functions v2, region **`us-central1`** (FIXED; Hosting rewrites require it). Export names are FIXED and are asserted to match `firebase.json` and `scripts/lib/endpoints.mjs` by `functions/test/wiring.test.js`, which also holds this table to them.

| Rewrite | Function |
|---|---|
| `/session` | `session` |
| `/address` | `session` |
| `/config` | `appConfig` |
| `/health` | `health` |
| `/access` | `setAccess` |
| `/publish` | `createDoc` |
| `/media` | `createDoc` |
| `/design` | `createDoc` |
| `/template` | `createDoc` |
| `/templates.md` | `createDoc` |
| `/folder` | `createFolder` |
| `/folder-access` | `setFolderAccess` |
| `/organize` | `organize` |
| `/purge` | `purgeTrash` |
| `/github` | `github` |
| `/github/callback` | `github` |
| `/github/webhook` | `github` |
| `/fork` | `forkDoc` |
| `/trust` | `trustDoc` |
| `/marking` | `setMarking` |
| `/visibility` | `setVisibility` |
| `/team` | `manageTeam` |
| `/team-members` | `manageTeamMembers` |
| `/tokens` | `manageTokens` |
| `/view` | `recordView` |
| `/activity` | `recordView` |
| `/unlock` | `unlockDoc` |
| `/draft` | `saveDraft` |
| `/commit` | `commitVersion` |
| `/suggestion` | `manageSuggestion` |
| `/thumb` | `saveThumbs` |
| `/mcp` | `mcp` |
| `/.well-known/oauth-protected-resource` | `oauth` |
| `/.well-known/oauth-protected-resource/mcp` | `oauth` |
| `/.well-known/oauth-authorization-server` | `oauth` |
| `/.well-known/openid-configuration` | `oauth` |
| `/oauth/register` | `oauth` |
| `/oauth/token` | `oauth` |
| `/oauth/consent` | `oauthConsent` |
| `/sitemap.xml` | `sitemap` |
| `/templates` | `docShell` |
| `/designs` | `docShell` |
| `/d/*.md` | `docMarkdown` |
| `/d/*/*.md` | `docMarkdown` |
| `/verify/**` | `verifyEmail` |
| `/download/**` | `downloadBundle` |
| `/draft/**` | `getDraft` |
| `/content/**` | `contentProxy` |
| `/thumb/**` | `contentProxy` |
| `/d/**` | `docShell` |
| `/folder/**` | `docShell` |
| `/embed/**` | `docShell` |
| — (Firestore trigger) | `onCommentCreated` |
| — (Firestore trigger) | `recordVersionEvent` |
| — (Firestore trigger) | `recordThreadEvent` |
| — (Firestore trigger) | `recordCommentEvent` |
| — (Firestore trigger) | `moveAccount` |
| — (Firestore trigger) | `githubDocEvents` |
| — (Firestore trigger) | `githubFolderWrites` |
| — (Firestore trigger) | `githubReconcile` |
| — (daily schedule) | `purgeExpiredTrash` |
| — (hourly schedule) | `applyExpiries` |

Rewrite order matters: exact paths precede wildcards, which precede the SPA catch-all. The two `.md` globs, whose `*` is part of one segment, come before every `/**` prefix, or `/d/**` would take them. `/folder` is an exact rewrite to `createFolder`, which the `/folder/**` glob does not match. `/d/**` and `/folder/**` are the two rewrites that serve a **client route**: `docShell` answers with the app shell itself, not an API (§17 "Link previews"). `/embed/**` goes to the same function and is not a client route: it is the embed page, which is not the app (`GET /embed/…` below). `/templates` and `/designs` are client routes too: their shells carry what Built in holds, one line an item, as words a crawler that runs no script can read, the same for everybody and `public, max-age=300` (§26 "The public galleries").

**`/docs` and `/docs/developers` are redirects, not rewrites.** Hosting answers `/docs` and `/docs/` with `302` to `/d/docs`, and `/docs/developers` with `302` to `/d/docs-developers`; redirects are applied before static files and rewrites. Each guide is an ordinary published document whose source is `content/<id>/bundle/index.html`, so it is read in the viewer and takes comments like any other. The user guide names no command; the developer guide holds the command line, the agent tools and the loop an agent runs. Temporary rather than `301`, because a browser keeps a `301` for good. A deployment that has not published a guide answers its shortcut with the document page's "Not here", and under Vite dev there is no redirect at all.

**`Cache-Control` for `/content/**` and `/thumb/**` is set by the function, not by Hosting.** A Hosting `headers` entry would override the function and force one policy on both gated and public content; §17 needs them to differ.

Every endpoint is **auth-first**: authentication is checked before anything that could reveal whether a document exists. The one exception is `GET /d/**`, which never authenticates at all, apart from its `.md` addresses, which are `docMarkdown` and authenticate like `/content/**`: it decides from the document record and `k` alone, and answers a private slug and an absent one with the same bytes (§17 "Link previews"). `GET /folder/**` is the same function, deciding from the folder record and `k`, and so is `GET /embed/**`, deciding as `/d/**` does.

### `POST /session`
Body `{ idToken }`. Verifies with `verifyIdToken(idToken, true)` and applies §1. Mints a session cookie (`createSessionCookie`, 5 days) and sets `__session` — the only cookie Firebase Hosting forwards to functions — as `HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=<expiresIn s>`. It also merges `{ uid, email }` into `users/{uid}`, the record every email finds a person by (§14), so an account whose address arrived verified has one from its first sign-in; a preference already saved there is kept, and a failed write is logged rather than refusing the sign-in.

Response `200 { status: "ok" }`, or `200 { status: "unverified" }`, `403 { status: "not_allowed", message }`, `401 { status: "session_failed" }`. The status is a typed outcome, not an error string, so the UI can explain rejection as a *state* rather than a failure.

The body may also carry `googleIdToken`, Google's own ID token from the sign-in that just happened. The browser sends it only when Google's address for the account differs from the account's. When Google's signature, `sub` and `email_verified` all hold (§14 "An address Google renames"), the response is `200 { status: "moving", jobId, to }`. No cookie is minted, because the presented token names the address the account is leaving. In all other cases it is the ordinary outcome as if the field were absent.

### `DELETE /session`
Clears `__session` (Max-Age=0). `204`.

### `GET /health`, `HEAD /health`

Public operational status, never user data: read an operational Firestore path (absence is acceptable) and validate the private Storage health marker. Perform no writes and bound the dependency checks to five seconds. Return `200` with `{"status":"ok"}` or `503` with `{"status":"degraded"}`; HEAD has no body. All responses, including method refusals, MUST be `private, no-store`. Dependency identities and errors MUST NOT appear in the response. An operator provisions the marker before deploying the endpoint. This is dependency availability, not proof of private sign-in or document writes.

### `GET /config`
Public. Returns `{ signInHint?: string }` — a deployment-authored sentence for the rejection screen. **Never the allowlist.**

### `GET /content/[~<k>/][!run/]:docId/:versionId/*`
Path after `versionId` is the relative file path; default `index.html`.

An unlisted document's key may come as a first path segment `~<k>`, ahead of the document, as well as `?k=`. The viewer puts it in the path: a query string belongs to one URL, so the entry got it and every file the entry names by relative path was requested without it, and a signed-out reader of the link got the text and none of its images or stylesheets. A path segment is inherited by every relative reference. A document id never starts with `~`, so the segment is unambiguous (`contentPath` in `lib/http.ts`).

After the key may come `!run`, the **run variant**: the only address at which a document's own script may run (§6c, [ADR 0021](adr/0021-a-documents-script-runs-only-with-consent.md)). It is a path segment for the same reason the key is, and `!` never begins a document id. Asking is not being granted.

1. Resolve the caller: `__session` cookie, else anonymous.
2. Load `docs/{docId}`. If absent → `404`.
3. Decide the caller's `readBasis` (§17): member, public, link (the path's or the query's `k` matches the document's token) or grant (a signed-in caller's current link grant). None → **`404`** (§1.4b).
4. Version must exist → else `404`.
5. Find the object the committed version record names for `<relPath>` (`lib/storage.ts versionObjectKey`, §4): the stored file `docs/{docId}/blobs/{sha256}` for a version that lists its files, `<storagePrefix>/<relPath>` for one from before that, and `docs/{docId}/{versionId}` for the oldest. A path the version does not list is a `404`, without a Storage call.
6. **Video and audio** — a file whose extension serves it as `video/*` or `audio/*` — answer `302` to a V4 signed read link for that one object (`lib/medialink.ts`, §24): it lives ten minutes, pins `response-content-type` to the type by extension and `response-content-disposition` to `inline`, and is never logged. The redirect is `private, no-store`, set over anything set before it, because a cached redirect would outlive its link. Where the runtime has no signer, the emulator's case, the file streams as in step 7.
7. Otherwise stream it with the Admin SDK.

Headers: `Content-Type` from the extension; `X-Content-Type-Options: nosniff`; `Content-Length` when the version's list gives the size; `Cache-Control` for a read the URL alone decides — public, or unlisted with `k` — `public, max-age=300`, because a grant's URL carries no key and a shared cache keys on the URL; for a member's or a grant's read, `private, max-age` of at most an hour, capped as below, for a picture other than SVG, a stylesheet or a font, and `private, no-store` for everything else (§17 "Caching"); `X-Robots-Tag: noindex` when visibility is `unlisted`.

A `HEAD` answers what a `GET` would: from the version's list when it knows the size, at no Storage cost, otherwise by asking Storage for the object's metadata, and a `404` when it is not there. **Every refusal is `private, no-store`**, whatever was set for the bytes, so a `404` at a public address is never cached for the file that comes to be there.

**The script lock** (`lib/scriptlock.ts`). Every response carries `Content-Security-Policy: sandbox allow-same-origin`, whatever the document's trust, unless its type is one a browser never renders as a scripted document: raster pictures, sound, video, fonts, CSS, JavaScript, JSON, plain text, CSV, Markdown, PDF, zip, wasm and `application/octet-stream`. Every HTML and every XML type is locked (a browser may render a `+xml` type as an XML document, where an element in the XHTML namespace runs: WebKit does with `.atom` and `.rss`), and so is any type not on that list. The list is of what is harmless because a list of what is dangerous has to be complete to be safe: until 0.32.0 it named five types, and `.atom` and `.rss` ran on this origin in Safari and every browser on iOS, with about a hundred more `+xml` types left unlocked. A lock on a subresource is ignored, so it costs nothing there. So a document's bytes opened any way but the app's frame (a pasted address, a popup, an `<object>`, another site's frame) render inert. Inside the frame it is the frame's own sandbox, and changes nothing. The run variant lifts it only for the document's current version, and only when the document is globally trusted or the caller's own `docs/{docId}/trust/{uid}` exists; a scriptable answer there is always `private, no-store`, because it depends on who asked, and the run variant always carries `frame-ancestors 'self'`. A request carrying `Service-Worker: script` is a `404`: a worker would outlive the page and serve without the lock.

Never send `X-Frame-Options`, nor `frame-ancestors` other than the run variant's `'self'` — the content must embed same-origin in the app's iframe, and in the embed page's (`GET /embed/…`). Another site may frame this address directly too; nothing stops it, and nothing counts it. The embed page is the supported way ([ADR 0031](adr/0031-a-document-can-be-embedded-in-another-site.md)).

Streamed with `file.createReadStream()`; large files are never buffered whole.

### `POST /thumb`, `GET /thumb/[~<k>/]:docId/:versionId/:key/:slot.jpg`

A version's **thumbnails**: a cover for its workspace card and, for a deck, one image per slide for the rail. Nothing here renders a document, so they are captured in an editor's browser from the previews §6d builds, and stored so every member sees them without anybody rendering them again.

- **`POST /thumb?doc=&v=&kind=cover|slides&sizes=<n>,…&r=<revision>`** — the body is the JPEGs back to back, in slot order. `r` is the capture revision, raised whenever capture changes what an image of the same bytes looks like; any but the deployment's own is a `409`, so a page left open from an older release cannot store what a newer capture exists to replace. Editors only: `isDocEditor`, not open editing's wider `canEdit`, because a stored image is shown to every member. `409` once expired to the caller — to everyone but its owner, who alone still reads an expired document and so may store its cover — or when `v` is not `currentVersion`. Each image must be a JPEG by its own markers, at most 160 KiB and 1280 px a side; a cover is one image, slides at most 100. The objects go in under a key minted per upload, and a transaction makes that key the record's only if this kind is not yet stored for `v` by this revision and the uploader is still an editor in its fresh document snapshot. A downgrade or removal during upload is refused with the same reader-aware `403`/`404` as an initial refusal; it changes no thumbnail metadata and deletes only this upload's candidate key. A loser deletes what it wrote. A newer revision replaces an older one's images for the same version and deletes their keys, so a capture that got an image wrong is not stuck with it until the next version. Moving the record to a new version deletes the old version's thumbnails. Never touches `updatedAt`.
- **`GET /thumb/…`** — `contentProxy`, through the same gate as `/content`: an expired document's thumbnails are a `404` to everyone but its owner. Serves only what `docs/{docId}.thumb` names. `Cache-Control: private, max-age=min(86400, seconds to expiry), immutable` for a member's or a grant's read — the key in the URL means the bytes there never change, and the window bounds what a removed member's browser keeps — and the `/content` policy for a read the URL alone decides.

### `GET /d/:docId[/:versionId]`
Serves the app shell — the same bytes Hosting would serve for any client route — and, when the document is readable **anonymously** (§17), with the document's own `<head>` spliced in for crawlers. The rules are `contentProxy`'s for an anonymous caller: private, expired, and unlisted without the exact `k` all get the generic shell, the owner included.

**It never authenticates.** The response may be cached at a public URL, so whatever it carries is what a stranger may see; a member's tab title comes from the client. Headers: `Content-Type: text/html`, `nosniff`; `Cache-Control: private, no-store` for the generic shell, `public, max-age=min(300, seconds to expiry)` for a document, plus `X-Robots-Tag: noindex` when it is unlisted. **200 in every case** — a private slug and an absent one are byte-identical (§1.4b). The function's only other answers are `405` for a method other than `GET`/`HEAD` and `503` when no shell has ever been adopted from Hosting (§17); a `403` with an HTML body is the platform refusing the invocation, not the function answering (`docs/operations/overview.md`). Accepts `?k=` exactly as `/content/**` does.

Where `decideShell` opens a document without an account or a key, `og:url`, `<link rel="canonical">` (only on a page that is not `noindex`) and the Markdown alternate name the current address. `<meta name="bikeshed:doc-id">` carries the docId on every document page the shell renders. A keyed page keeps the address it was asked at. Nothing redirects. `.md`'s canonical names the current address for a public read, a public folder's read or a public document, and the address asked at otherwise. The embed's Open link does the same, while its frame keeps the docId.

In the app, the address is turned into a docId before the viewer mounts (`viewer/resolve.ts`, ADR 0048). The route value may be a docId, the address its owner gave it, or one it had. The client reads `docs/{value}` first, which answers every docId a member reads and every link inside the app at no extra cost, since the viewer's own listener attaches to the route's while it is open. Signed in, it then asks the reader's own documents for `address == value` (the workspace's `members array-contains` filter plus `address`, behind a composite index), reading `public/{value}` beside it as the viewer always did for a public docId. Anyone else, or an old address, asks `POST /unlock { docId: value, k? }`; a key holder asks it at once, before auth decides. What the route learned, the refused record and the projection, is handed to the viewer so neither is asked twice, and nothing found is "Not here", as an absent id is. The viewer is keyed on the docId, and the router replaces the bar with `/d/{address}[/{version}]`, keeping the query and the `#` place, with no second page view (§15).

### `GET /d/:docId.md`, `GET /d/:docId/:versionId.md`
The document as an agent with only its address reads it. An HTML document answers the Markdown **reading** of the version's HTML entry, made by `lib/markdown/reading.ts` once for the version's bytes, in a worker within a budget, and kept (§19 "Reading a document", ADR 0030, ADR 0033, ADR 0034). A Markdown document answers its own **source**, the version's `sourceEntry` byte for byte, under front matter that says what it is (`lib/markdown/source.ts`, ADR 0042): `source` (a fixed sentence: the Markdown the document is written in, the front matter not part of it, to revise send only what follows it, and quote its words rather than its Markdown), `title`, `document`, `version` and `original`, then a blank line. A Markdown version that names no source answers the reading. Unlike the shell beside it, this path **authenticates and refuses**, because its body is the document's content: `readGate`, the same single `404` for every refusal and for an absent document or version (§1.4b), and the same cache policy as `/content/**` (§17), with `noStore` before anything can answer. A session cookie or a bearer token reads as a member; `?k=` opens an unlisted document or a folder's reach, and only then do the answer's own addresses carry the key, as `~<k>` in a `/content` path. A source's relative links stay as written; `original` is the address they resolve against. Headers on the `200`: `Content-Type: text/markdown; charset=utf-8`, `nosniff`, and `Link: <reader page>; rel="canonical", <original>; rel="alternate"; type=…`, where the original is the HTML entry, or a Markdown document's `.md` source. `Bikeshed-Cut: 1` when the reading stops before the end of the page, because it was too long or too complex to read whole; a source is never cut. Any other failure after the gate is a `500` with `private, no-store` and none of those headers. Its own function rather than a branch of the warm ones, because a conversion takes seconds of the instance's one CPU, even in its worker, and with 1 GiB, as `mcp` has, because a reading of a 2 MB page did not fit beside the bundle at the 256 MiB default.

### `GET /folder/:folderId`
The same shell, from the same function, for a folder's page. When the folder's own public level, or its key in `?k=`, opens it and its reach has not ended (§17 "A folder's reach"), the head says the folder's name with the default card, and nothing read from inside it; `public, max-age=min(300, seconds to the reach's end)`, plus `X-Robots-Tag: noindex` and the meta form when a key opened it. Every other folder, absent and private alike, is the generic shell with `private, no-store`. A member's workspace at the same URL is the client's; the shell does not authenticate.

### `GET /embed/:docId[/:versionId]`
The **embed page**: what another site puts in an `<iframe>` to show a document ([ADR 0031](adr/0031-a-document-can-be-embedded-in-another-site.md)). Served by `docShell`, from the template `app/embed.html` that Hosting serves at `/embed.html`, fetched and adopted as the app shell is (§17 "Link previews"). It is **not the app**: its bundle holds no router, no sign-in and no Firestore, and a test holds its imports to that, because the app shell's reason for refusing to be framed is the routes to sign-up and consent it can reach without another request (§23).

- **The decision is `decideShell`'s**, anonymous, exactly as `/d/**`: public, unlisted with the exact `?k=`, or a folder's reach, and not expired or in the Trash. The version is the one the path pins, else `currentVersion`, and it must exist. The session cookie is `SameSite=Strict`, so another site's frame presents no caller in any case.
- **A document** is `200`, the template with the document's title and a frame of `/content/[~<k>/]<docId>/<versionId>/<entry>` with the reading sandbox (§6), and a link to `/d/<docId>` that opens in a new tab. `Cache-Control: public, max-age=min(300, seconds to expiry)` and always `X-Robots-Tag: noindex`, because the page repeats one a crawler is meant to cite at `/d/`. The key, when one opened it, is in the frame's path and the link, as on `/d/`.
- **Every other answer** is one neutral page that says the document is not available here, with the same link: `404`, `private, no-store`, `noindex`. A private document and an absent one get the same bytes (§1.4b). So does a malformed path.
- **No `X-Frame-Options` and no `frame-ancestors`**, on either answer: any site may frame it. `nosniff`. Every answer sets `Cache-Control` itself, because Hosting gives a function response that sets none `max-age=600`.
- **The prefix is matched without regard to case.** Whatever Hosting rewrites here is answered by the embed page or its refusal, never the app shell, so no casing of `/embed` can become a frameable copy of the app (§23).
- `405` for a method other than `GET`/`HEAD`, and `503` when no template has ever been adopted.

The page's script frames nothing itself. It opens a link that leaves the document in a new tab, as the viewer does (§6), runs the reading clock with `surface: "embed"` (§4), and asks for analytics consent in the embed (§15 "Consent"). The address `/content/…` a site may also frame directly does none of this.

### `POST /unlock`
Body `{ docId, k? }`, where `docId` is the document's id or any address it has had and not retired (§4). What a reader who is not a member may know about a document, the one place an unlisted document's key is exchanged for access, and where the viewer turns an address it cannot read for itself into the document it names.

`200` with the reader projection — `public/{docId}`'s fields (§17), which carry `docId` and `address`, the current one or the id when it has none — when the caller's `readBasis` is `public`, `link` or `grant`, or `member` of a non-private document. A signed-in caller whose basis is `link` gets a link grant first (§4, §17). A caller whose basis is `member` of a private document, or of one in the Trash, who named it by an address is told `200 { docId, address }` and nothing else; named by its id, that member gets the `404`, since they read `docs/{docId}` directly. Everything else is **one identical `404`** with an empty body: absent, a retired address, private, unlisted without the key or with a wrong one, and a grant from before the link was rotated. `400` only for a missing or malformed `docId`, which says nothing about any document. Expiry is not checked, as in the projection: the reader is told a document expired rather than shown nothing.

The key travels in the body, never the query, so it stays out of request logs, and an old address keeps working with its key. `Cache-Control: private, no-store` on every answer. The grant is read in the same round trip as the document whether or not either exists, and an id, an absent name and a private document take one round trip alike; an address takes one more, to read the document it names.

A document a folder's reach opens (§17 "A folder's reach") is answered with `viaFolder: true`, the level that reached it, `publicEdit: false` and `expiresAt` the end of that reader's access, and never mints a grant.

Body `{ folderId, k? }` instead answers one level of a folder its reach opens: `200 { folderId, name, visibility, expiresAt, path, folders, documents, truncated }`, where `path` runs from the outermost folder the request opens down to this one, `documents` carries `{ docId, address, title, currentVersion, updatedAt, words, cover }`, where `updatedAt` is when its current version was published, in epoch milliseconds, and `words` its count (§4), and leaves out documents whose own expiry has passed, and each list stops at 500 with `truncated` saying so. A key that matched, or a public level, whose date has passed is `200 { folderId, name, expiresAt, expired: true }` with nothing listed. Absent, private, a wrong key and a rotated one are the same empty `404`.

### `POST /address`
Signed in, on the warm `session` function (ADR 0018), `private, no-store` on every answer.
- `{ candidate, id? }` answers `200 { status, retired?, suggestion? }`. `status` is one of:
  - `available`
  - `taken`: a record, a tombstone, another document's registry entry or a claim holds it
  - `yours`: with `id`, one of its own addresses or its id, with `retired`
  - `reserved`
  - `invalid`
- `suggestion` is a free address close by: the slug when that differs, else the slug plus six random characters.
- With `id`, the caller must own the document: a reader who does not gets `403`, anyone else the absent id's `404`. This is checked before the budget.
- Each check counts against 300 a day; past that, `429 { error }`.
- `{ id }` alone answers the owner `200 { address, aliases: [{ address, retired }] }`, unbudgeted. `aliases` never includes the id. Anonymous: `401`.


### `POST /access`
Body `{ docId, add?: [{ email, role }], remove?: string[] }`, where `role` is `"viewer"`, `"suggester"`, `"editor"` or `"approver"` (§13). `add` entries accept a plain email or a `team:{teamId}` grant (§18).

Owner-only. Applies deltas with set semantics (one role per principal; the owner is never removed and never stored in a role), expands team grants, folds in the parent folder chain, and writes the four grant lists `{ viewers, suggesters, editors, approvers }`, the four effective sets `{ members, suggesterMembers, editorMembers, approverMembers }` and `updatedAt` via the Admin SDK. The delta, current document, parent membership and referenced teams are read in the same Firestore transaction as the grant and effective-set write, so concurrent successful deltas compose. Records an entry in `docs/{docId}/acl` with the acting `Actor` (§17). Syncs the presence mirror (§16) and the public projection (§17).

`200 { viewers, suggesters, editors, approvers, members }`.

`GET /access?docId=` answers the owner's share panel: which grants the document inherits, and from which folder (§13). Owner-only, refused as a read is. `200 { inherited: [{ folderId, path, principal, role }], inheritedReach: [{ folderId, path, visibility, expiresAt }] }`: every grant on the document's folder and on each folder above it, nearest folder first and highest role first within each, and every folder above whose link or public level reaches it (§17), ended ones included so the panel can say so. `path` names only the levels the caller can open and writes `…` for the rest, as `filedIn` does. `Cache-Control: private, no-store` on every answer, the refusals included.

### `POST /draft`, `GET /draft/**`, `POST /commit`
Editor-gated (`canEdit`, which on an unlisted open-editing document accepts the caller's link grant), Admin-SDK only, versions immutable — a commit always mints a NEW `vN+1`. A refused caller gets `404` unless they may read (§1.4b).

- **`POST /draft`** — `{ docId, baseVersion, entry?, html, liveEpoch?, causal? }`. `409 { currentVersion }` when `baseVersion !== currentVersion`. Uploads an isolated immutable snapshot and transactionally selects it in `docs/{docId}.draft.storagePrefix`, checking the current base, edit authority and expiry again after the upload. A browser captures `liveEpoch` at edit entry; a retired epoch returns `409 { liveReset }`. Shared saves carry a bounded `causal` history: the elected seed's SHA-256, Yjs insertion vector and deletion intervals. An older or equal history is an idempotent `200` retaining the current draft; concurrent histories return `409 { draftChanged }` until merged, and different seed generations refuse with `liveReset`. The server stores deletion intervals as JSON to avoid Firestore's nested-array restriction. For a Markdown-sourced document the edited HTML is converted to Markdown server-side and `index.md` is what is stored (§11). It runs with 1 GiB (`SAVES_DRAFTS`), because laying a large Markdown save over its base takes more than the 256 MiB default.
- **`GET /draft/:docId/*`** — serves the draft prefix, **falling back** to the current version's file at that path (§4) for non-entry assets the draft does not carry. An absent selected draft entry refuses with `409 { draftChanged }`, rather than silently serving older published content. Legacy drafts without a storage pointer retain their historical prefix. Video and audio answer with a short-lived link as `/content` does (step 6 above), so a film plays in the editor too. `private, no-store`.
- **`POST /commit`** — `{ docId, baseVersion, note? }`; `note` is the version's one line of history (§25 "Version notes"). `409` if stale, if there is no draft, or if any annotation on the current version is unresolved (`{ unresolvedCount, pendingSuggestions }`; the message says which kind holds it, since only an approver can clear a pending suggestion, §6a). Assembles base assets + edited entry, re-renders Markdown if applicable, hashes with the §9 framing, **dedups against the current version's `contentHash`** (identical current bytes → no-op, clear the draft, `deduped: true`). Matching an older version is a restoration, not a no-op. Changed current content uploads and, in one transaction, creates `versions/{vN+1}`, bumps `currentVersion` and clears `draft`. Both the mint and dedup transactions require the exact snapshot originally read; a newer save returns `409 { draftChanged }` and stays intact. Cleanup deletes only the replaced snapshot's own files. Every retirement, including an identical-byte draft commit, advances the document's opaque `liveEpoch` atomically. Access mirrors and public reader metadata refresh before cleanup removes only that retired epoch's live log. Unknown transaction errors retain uploaded candidates: a lost response may hide a successful commit, whose referenced bytes must survive.

### `POST /suggestion`
Every change to a suggested edit (§22), `{ op, docId, versionId, k?, … }`, and the only writer of an annotation's `suggestion` field. `private, no-store`. Anonymous `401`; a caller who may not read `404` (§1.4b); an expired document `409`.

| `op` | Body | Who | Refused with |
|---|---|---|---|
| `create` | `anchor, replacement, note?` | `canSuggest`, any channel | `403` a reader who may not suggest; `409 { currentVersion }` not the current version; `409` twenty pending by this author; `400` a bad anchor, a replacement with a line break or control character, or one equal to its quote |
| `revise` | `annId, replacement, note?` | its author, any channel | `403` anyone else; `409` decided or claimed, or changed twenty times |
| `withdraw` | `annId` | its author, any channel | the same; idempotent once withdrawn, and the thread stays |
| `claim` | `annId` | an approver, in the app | `409 { claimedBy }` another approver's live claim |
| `accept` | `annId` | an approver, in the app | `409` no draft of this version; idempotent once accepted |
| `reject` | `annId, reason?` | an approver, in the app | idempotent once rejected |

`claim`, `accept` and `reject` refuse a token with `403`: here an accept records what the approver's browser has already applied, which a token cannot have done. An agent decides through its tools instead, which check the same role (§19). `revise` and `withdraw` take one: each changes only the caller's own pending proposal, and neither destroys anything. `create` answers `{ annId, versionId }`; the others `{ state }`.

### Workspace endpoints
- **`POST /publish` (`createDoc`)** — raw body is the uploaded file; metadata in the query string (`?filename=&title=&id=&folderId=&marking=`). Accepts a single `.html`, a `.md`/`.markdown`, or a `.zip`; the browser and the CLI send a folder, or several files picked together, as one stored zip (§24). A zip leaves out what a folder upload does — any file or folder whose name starts with a dot, `__MACOSX/`, `node_modules/` and `Thumbs.db` — refuses an unsafe path before leaving anything out, and refuses a path longer than 256 bytes. Mints `v1`, `trusted: false`. `title` is optional: for HTML the document's own `<title>` (read by the §17 head scanner, else `og:title`) is the default, then the file name without its extension; for Markdown, the first level-one heading. The browser upload dialog and file-drop paths leave `title` absent unless the uploader enters one, so both use these defaults. `id` is optional too: the docId to publish at, refused with a `400` before anything is stored if it breaks the rules in §4. A taken `id` is not refused; see §4. `note` is the version's one line of history (§25 "Version notes"). A root `DESIGN.md` with front matter makes a design system, whose page Bikeshed writes (§25). `design=<id>` dresses the new document in a design system, `design=none` in none, and without it the folder's design applies (§25 "Applying a design"). `template=<id>` makes it from a template, the uploaded page in place of the template's own (§26). `space=templates` publishes it as a template, and `space=designs` refuses anything that is not a design system.

  **`?update=<docId>[&k=]`** publishes a new version of that document instead, through the same `reviseDocument` as `update_document` (§19). It is how the app's "Upload a new version…" publishes from disk — a page, a zip, a folder, or loose files with `merge=1`, from the viewer's menu, a drop on the open document, or the workspace card — and the one way to revise with a `.zip` or a folder, which the tools' `files` do not stand in for: they take a page's files at exact paths, up to 10 MB (§24). It takes `isDocEditor`, not `canEdit`: uploading a bundle into a document is a re-upload in all but name, which open editing does not extend to. `id`, `folderId` and `title` with it are a `400`; a refused caller gets the usual `404`/`403` (§1.4b); an expired document a `409`. Given `baseVersion`, the version the file was revised from, another version being current is a `409 { error, currentVersion }`. A pending suggestion on the current version is a `409 { error, pendingSuggestions }`, a draft holding an accepted suggestion a `409 { error, acceptedInDraft }`, and anybody having the document open in the editor a `409 { error, editors }` (§6a). A new version withdraws trust, as every update through a token does (§6c), and drops the draft it replaced (§16). Answers `{ docId, versionId, contentHash, fileCount, bytes, deduped, changes? }`, `changes` being `{ changed, unchanged, removed }` against the version it replaced whenever a new version is minted over one that lists its files (§4); a `deduped` answer has none, since nothing changed.

  **`?update=<docId>&merge=1`** lays loose files over the current version instead of replacing the bundle: what dropping a new screenshot on a document means. The body is a zip of them, at the paths they were sent with, and no shared folder is stripped. A bare name replaces the one file of that name, wherever it is; a path with a folder in it is taken exactly when the version has it, and otherwise lands on the longest of the version's paths it ends with, since that is a file named from the folder above (`site/img/chart.png` replaces `img/chart.png`), and is added where it says only when it ends with none; a name the version has nowhere is added at the top, except that one page alone replaces the page, as a page upload does. A name two files share is a `409 { error, matches }` naming both, rather than a guess, and a page of the other format a `400`. A Markdown document's rendered HTML cannot be laid over, since it is made from the Markdown. Every guard of `?update=` applies. The answer adds `placed`, `[{ sent, at, added? }]`: where each file went, with `added: true` for one that replaced nothing. `merge` without `update` is a `400`.

  **`media=<stagingId>`** (repeatable, at most 20) names large files sent through `POST /media` sessions, and **`have=<path>:<sha256>`** (repeatable, `update` only) a file the document already stores that the client did not send again (§24, [ADR 0038](adr/0038-large-media-go-straight-to-storage.md)). They join the body: a new document's films beside its page, an update's beside its folder, and with `merge=1` they are loose files like the rest, matched by name, so a film can be laid over a version with an empty body. Any other publish needs a body. A staging id is looked up only under the caller's own uid, and its object must have been made for this document (none, for a new one), hold a stageable path and exactly the size its session declared, and be under a day old; it is read once at its pinned generation to hash it, then copied create-only into the document's stored files (§4). Anything else is a `409 { error, staging }` naming the id. A `have` that is not a stored file of this document is a `400`. The version is then held to §24's limits: 500 MB and 2,000 files in all, nothing over 25 MB but a picture, a film or a recording. Staged objects are not deleted when they are published, so a retry after a lost acknowledgement is `deduped`. `createDoc` runs with a 300 s timeout (`MINTING`): a publish past Hosting's 60 s answers the caller `504` and still lands.
- **`POST /design` (`createDoc`)** — a design applied (§25). An exact rewrite to `createDoc`, answered `private, no-store`. `401` without a credential. Body `{ op, … }`:
  - `op: "restyle"`, `{ docId, baseVersion, design, note?, k? }`: a new version with only the design changed, `design` a design system's id or `null` to take a Markdown document's design off. Editor-gated (`canEdit`); `409` when frozen, when `baseVersion` is not current, and while threads on the current version are open or suggestions undecided, as `POST /commit` is (`{ error, unresolvedCount, pendingSuggestions }`), for a design system, for an HTML page that does not link `_design/design.css`, and for a design with errors. A design the caller cannot read is a `404`, as an absent one is. Answers the update's result and `design: { id, version, title, reason }`.
  - `op: "folder"`, `{ folderId, design }`: a Documents folder's design, or `null` to clear it; owners and editors of the folder (`canEditFolder`). `409` for a folder of templates or design systems.
  - `op: "binding"`, `{ docId, k? }`: which design a document wears and why, whether it is still available, the design's current version and its note, so an out-of-date design can be offered as a restyle; for the document's editors. The template it was made from, for its owner alone (§26).
  - `op: "preview"`, `{ docId, design, k? }`: the current version as it would look wearing `design` (`null` for none, a Markdown document's choice), rendered as a restyle would render it and stored nowhere, for the Design… dialog and the Use panel. Read-gated, `404` before anything else is said; a design the caller cannot read is a `404` too, and one that cannot apply a `409` with the reason. Answers `{ html, design }`: a page with a `<base>` at the document's own `/content/` address and the design's stylesheet linked at the design's, for a script-free `srcdoc`.
  - `op: "file-preview"`, `{ docId, path, html }`: a design system's page with its `DESIGN.md` or `VOICE.md` edited and not saved, compiled whole as a save would compile it and stored nowhere, for the source editor's Preview. Editor-gated. Answers `{ html, checks }`, the new stylesheet inside the page, or `{ error, findings? }` when the edit leaves no design to show.
  - `op: "file"`, `{ docId, path, k? }`: one source file of the current version for the source editor, `path` one of `DESIGN.md`, `VOICE.md` (a design system's) or `AGENTS.md` (anyone's). Read-gated, and refused as an absent document is (`404`) before anything else is said. Answers `{ path, version, exists, markdown, html }`: the file, or for an `AGENTS.md` not there yet its lean starting shape, a template's in its two tagged parts (§26), and the page the editor works on, its front matter shown as a fenced YAML block.
  - `op: "file-save"`, `{ docId, path, baseVersion, html, note? }`: the edited page as that file again, saved as a new version with nothing else changed (`lib/design/sourcefile.ts`). Editor-gated (`isDocEditor`), and a stranger is answered as `op: "file"` answers one. A part of the file the edit left alone is kept as written, so a save with no change is `deduped`. `409` when frozen, for a copy of a template not published yet, when `baseVersion` is not current (the error says the edit is kept), and while threads on the current version are open or suggestions undecided, as a restyle is. A design system's new version is compiled as any is (§25 "Revising one").
- **`GET /template`, `POST /template`, `GET /templates.md` (`createDoc`)** — the catalogue and using a template (§26), asked before `createDoc`'s POST-only and sign-in checks. `GET /template?space=templates|designs&q=&facets=` answers `{ yours, shared, usedBefore, recent, builtIn, folders, maintains, sources }` for a signed-in caller, `private, no-store`, and `{ builtIn, folders, maintains: false }` signed out, `public, max-age=300`, the same for everybody: `builtIn` is what the platform folders hold that the caller may read, `folders` the platform folders they may see (§26 "Built in"), `maintains` whether the caller is a superadmin who keeps them, and `sources` how many each list holds in all, since each is cut at 50 (§26 "Listing"). With `source` (`recent`, `team`, `yours`, `builtin`, `builtin:<folderId>` or `all`) and `cursor` it answers one page of that list instead, `{ items, next, total, sources, folders, maintains }`, counted and paged to the list's end, for a picker among hundreds (§25 "Choosing one among hundreds"). `POST /template` `{ op: "use", templateId, title?, folderId?, design?, k? }` makes a copy of the template only its owner can open, at version 0, and answers the new document; `401` without a credential, `404` for a template the caller cannot read, `409` for a folder of another space. `GET /templates.md` is what the public platform folders hold, as Markdown, `public, max-age=300`, for an agent with no connection yet.
- **`POST /media` (`createDoc`)** — a session to send one large picture, film or recording straight to Storage (§24, [ADR 0038](adr/0038-large-media-go-straight-to-storage.md)). An exact rewrite to `createDoc`, which answers it `private, no-store` from the start. Body `{ docId?, k?, path, size, sha256? }`. `401` without a credential. `400` for a path that is not relative, longer than 256 bytes or left out (§24), for anything but a picture, film or recording by extension (`png jpg jpeg gif webp avif mp4 m4v webm mov ogv mp3 m4a aac wav ogg oga opus flac`, never SVG), for a `size` outside 1 byte to 200 MB, and for a `sha256` that is not 64 lowercase hex digits. With `docId`: `404` when it is absent or unreadable, `403` for a reader who is not one of its editors (`isDocEditor`), `409` when it is frozen; and a `sha256` the document already stores answers `{ have: true }` and opens nothing. Otherwise it opens a resumable session on `staging/{uid}/{uuid}`, the caller's own, with the type and length declared and `ifGenerationMatch: 0`, so Storage refuses a byte more and a second object there, and answers `{ stagingId, uploadUrl, expiresAt, chunkBytes }` (`chunkBytes` is 8 MiB, and 200 MB in the emulator, which finishes a session at its first `PUT`, so there a file goes in one). For a session cookie, the session names the origin of the deployment address the request came through, so Storage answers that address's CORS check: the forwarded host if it is one of the deployment's own (the configured origin, `<project>.web.app`, `<project>.firebaseapp.com`), and `publicOrigin()` otherwise, as `resourceOrigin` decides for OAuth. A token's session names none. `uploadUrl` is a bearer secret and is never logged.
- **`POST /folder` (`createFolder`)** — `{ name, parentId? }`.
- **`POST /folder-access` (`setFolderAccess`)** — same delta shape as `/access`; owner-only; cascade-recomputes the whole subtree. `GET /folder-access?folderId=` answers as `GET /access` does, `inheritedReach` included, from the folder's parent up: a folder's own grants are already its direct ones.
- **`GET /organize`** — the caller's Trash, `{ documents, folders }`, as `list_trash` answers it (§4 "The built-ins in the Trash"), `private, no-store`; `401` without a credential.
- **`POST /organize`** — `{ kind, id, op, targetFolderId?, name? }`. Document deletion is deliberately unsupported (`400`). Renaming a document takes `canEdit`; **moving it is its owner's alone** (`canManageSharing`, `403` with a reason otherwise), because filing a document into a folder makes that folder's members its members and lets its link and public level reach it: whoever moves a document decides who may read it, as sharing does. Until 0.32.0 any editor could, so an editor could file the owner's private document into a folder of their own, then share or publish that folder, and became an approver of it besides. **Moving a folder** to a new parent is likewise its owner's (`canManageFolder`): the new parent's readers reach the whole subtree. Renaming a folder takes `canEditFolder`. `{ op: "address", id, address }`, with `kind` optional, is the owner's alone and answers `200 { address, aliases }`. A taken name is `409 { error: "taken" }`. Invalid, reserved and the cap are `400`. A reader who is not the owner gets `403`, anyone else the bare `404`. A built-in, the Trash and expiry are `409` in the words every write uses. The document's own id moves it back. `{ op: "address", id, retire }` retires an old address; the current one or the id is `400`.
- **`POST /fork` (`forkDoc`)** — `{ op: "create" | "lineage", docId, k?, ... }` (§21). `create` is `canRead`-gated on the source (a link grant or `k` counts; `404` otherwise) and takes `versionId?`, `folderId?`, `title?`; the fork is owner-only, private and `trusted: false`. `lineage` answers where a document came from, as far as the caller may see, and its forks for its owner. Both answer per caller, so the handler sets `noStore` first.
- **`POST /trust`** — global trust (§6c): lifting the sandbox takes a superadmin owner in the browser's session, and a token is refused (`403`) whoever holds it; any owner, by any credential, may restore the sandbox.
- **`POST /marking`** — owner-only export marking (§20).
- **`POST /visibility`** — owner-only `{ docId, visibility, publicEdit?, expiresAt? }` (§17). `{ folderId, visibility, expiresAt? }` sets a folder's own level and expiry, recomputes its subtree, and answers `{ visibility, linkToken, expiresAt }`; a folder has no open editing. Omitting `expiresAt` preserves the current deadline; explicit `null` clears it. Only a date that is sent is parsed, so a level change that leaves out a stored date which has since passed is not refused for it; the Share dialog sends a date only when the date is what changed.
- **`POST /view` (`recordView`)** — reading heartbeat; see §4. Carries `k` in the body for an unlisted document, and `surface: "embed"` from the embed page (`400` for any other `surface`); without a read basis it is the `404` an absent id gets, and nothing is counted. A beat that reports no new time is answered and moves no read time.
- **`GET /activity?docId=…&before=…` (`recordView`)** — one page of a document's Activity panel, newest first: `{ items, next }`, editors only, `private, no-store`. See §17.
- **`GET /download/:docId/:versionId`** — `canRead`-gated zip of the version; accepts `?k=` as `/content/**` does. Up to 25 MB it is built in memory and sent. Over that, it is built once as a stored zip into `downloads/{docId}/{contentHash}.zip` (create-only; one already there is used) and the answer is a `302` to a ten-minute signed link with `attachment` disposition, `private, no-store`, as a video's is (§24); where there is no signer, as in the emulator, the built zip is streamed. It runs with a 300 s timeout (`MINTING`).

### Account, team and token endpoints
- **`POST /verify/start`**, **`POST /verify/complete`** — §14.
- **`POST /team`**, **`POST /team-members`** — §18.
- **`POST /tokens`** — `{ op: "create"|"revoke"|"list", ... }` — §19. A browser session for all three; a personal token as its own bearer may `revoke` itself and nothing else (§23).
- **`POST /mcp`** — streamable HTTP MCP endpoint; a personal access token or a connected app's access token — §19, §23.
- **`GET /.well-known/oauth-protected-resource[/mcp]`**, **`GET /.well-known/oauth-authorization-server`**, **`POST /oauth/register`**, **`POST /oauth/token`** — the `oauth` function — §23. The token endpoint takes a code, a refresh token, or, where the deployment trusts an issuer, an organisation's identity assertion (§23, ADR 0026).
- **`POST /oauth/consent`** — the `oauthConsent` function, signed-in account's ID token only — §23.
- **`GET /sitemap.xml`** — the site's own public pages (`/`, `/terms`, `/privacy`, undated), then public documents.
- **`GET /robots.txt`** — not a function. A static file at `app/public/robots.txt`, because a crawler that gets a 5xx here stops crawling the site, and the build fills in the deployment's address (`tools/stamp-deployment.mjs`). One group for every bot: everything public is open, and a named group would lift every rule for the bots it names. `/content/` stays open, or no crawler could read a document, and a keyed link stays open, because a crawler must fetch it to see its `noindex`.

---

## 3. Auth flow (web app)

1. Sign in with Google or GitHub (`signInWithPopup`). The Google provider sets `prompt: "select_account"` — without it, a rejected account is silently reused on the next attempt and the screen appears dead.
2. GitHub requests the `user:email` scope explicitly. Without it Firebase receives no email for users who keep theirs private, and an email-keyed ACL cannot grant anything to a user with no email.
3. `auth/account-exists-with-different-credential` triggers the linking flow (§14). One account per email is the intended invariant, not a limitation.
4. Get the ID token and `POST /session` to set `__session` — required so the same-origin iframe can load gated `/content/**`. After a popup the sign-in makes this call itself, and the listener leaves it alone. After a Google popup it includes `googleIdToken` when Google's address differs from the account's (§14 "An address Google renames"). Only the newest of two overlapping calls decides the gate.
5. Re-`POST /session` on every `onIdTokenChanged`.
6. Sign out: `DELETE /session`, then `auth.signOut()`.
7. On `moving`, wait on `accountMoves/{jobId}` while the gate stays `loading`, showing the address being moved to, and ignore the listener meanwhile. On `done`, run `signInWithCredential` with the same Google token, which is a fresh sign-in past the move's revocation. On `blocked`, say why and sync as before. A signed-in account whose Google `providerData` address differs from its own is offered the move, through `reauthenticateWithPopup`.

The app talks to Firestore directly for doc lists, annotations and comments (gated by `firestore.rules`). It loads document CONTENT only through the `/content/**` proxy.

---

## 4. Firestore data model

`app/src/types.ts` is the typed source of truth; this section is normative about meaning.

```
docs/{docId}                                   DocMeta
docs/{docId}/versions/{versionId}              DocVersion       (immutable but for `words`, added once by the trigger)
.../annotations/{annId}                        Annotation
.../annotations/{annId}/comments/{commentId}   Comment
docs/{docId}/trust/{uid}                       PersonalTrust
docs/{docId}/viewers/{uid}                     ViewerStat       (editors get it; its own reader lists theirs, §5)
docs/{docId}/views/{sessionId}                 ViewSession
docs/{docId}/acl/{entryId}                     AclChange        (append-only)
docs/{docId}/events/{eventId}                  ChangeEvent      (append-only, server-only, ADR 0016)
docs/{docId}/linkGrants/{uid}                  LinkGrant        (server-written)
forks/{forkDocId}                              ForkRecord       (server-only, §21)
addresses/{address}                            AddressRecord    (server-only: every address a document has had besides its id, §4)
folders/{folderId}                             FolderMeta
teams/{teamId}                                 TeamMeta
users/{uid}                                    UserRecord       (self-only; `explorerOpen` and `view` are the account's view choices, §13)
profiles/{uid}                                 ProfileRecord    (the short name shown for a person: read by uid past the gate, never listed, self-written, §16)
users/{uid}/tokens/{tokenId}                   TokenRecord
users/{uid}/cursors/{tokenId}~{docId}          SavedCursor      (server-only, §19)
public/{docId}                                 PublicDoc        (projection, public only — its own level or a folder's, §17)
purgeCodes/{uid}                               PurgeCode        (server-only, §4 "Deleted forever")
accountMoves/{jobId}                           AccountMove      (server-written; its own account may read, §14)
verifications/{uid}                            Verification     (server-only, §14)
githubConnections/{connId}                     GithubConnection (server-only, §27; with mappings/{folderId} and items/{key} beneath)
githubPaths/{pathId}                           GithubPath       (server-only, §27)
githubKicks/{id}                               GithubKick       (server-only, expires after a day, §27)
githubLinks/{state}                            GithubLink       (server-only, expires, §27)
```

**An `Annotation` with a `suggestion` field is a suggested edit** (§22): `suggestion: { replacement, state: "pending" | "accepted" | "rejected" | "withdrawn", claim?, decidedBy?, decidedAt?, revisions? }`, where `decidedBy` and `decidedAt` say who closed it — an approver deciding, or its author withdrawing — and when, and `revisions` holds, oldest first, what each change its author made replaced: `{ replacement, note?, at, actor, operationId? }`, the note only when a new one replaced the author's own. Its `resolved` is `false` while pending and `true` once closed, so it counts as an open thread everywhere one is counted. Only `POST /suggestion` writes the field. A **`Comment`** may carry `opensSuggestion` (the thread's first comment) and `generated` (text the server wrote rather than the author), and no client may write either.

A browser writes feedback with **exactly** the fields the app sends, and the rules list them: an `Annotation` is `{ annId, anchor, authorUid, authorEmail, actor, color, resolved, createdAt }`, created with `resolved: false`, and a `Comment` is `{ commentId, body, authorUid, authorEmail, actor, createdAt }`. `createdAt` is the server's clock (`request.time`), never the client's. After that a reader may change an annotation's `resolved`, together with `resolvedBy: { uid, email, channel: "web" }`, which must be the reader. The change log reports it as who resolved or reopened the thread, and an agent's resolve writes the same field with its own actor. A comment's author may change its `body` and nothing else. Everything else on these records is written by the server, through the Admin SDK.

**`events/{eventId}`** is the change log an agent reads through `get_changes` (§19, ADR 0016). Its fields:
- `at`: when the event was written, by the server's clock;
- `type`: what changed, for example `comment.added`, `thread.resolved`, `suggestion.accepted`, `version.withdrawn`, `doc.renamed` or `access.changed`;
- `audience`: `readers`, `editors` or `owner`;
- optionally `version`, `threadId` and `commentId`;
- `actor`: `{ uid, channel, tokenId?, via? }`, with no email (`via` is the credential in words, §17; a withdrawal's actor is `operator`, and a `doc.expired`'s is `system`, the hourly job acting on a date its owner set);
- `data`: small values, never a body.

How events are written:
- **Triggers** (`recordVersionEvent`, `recordThreadEvent`, `recordCommentEvent`) create them under the CloudEvent's id, so a redelivery writes nothing.
- **Endpoints** that change the document record create them in the same batch as the change.
- **Never:** no client reads or writes the log, and nothing deletes from it.

A saved cursor, `users/{uid}/cursors/{tokenId}~{docId}`, is `{ cursor, docId, tokenId, updatedAt }`: the last cursor `get_changes` gave that credential for that document. It is server-only.

**`accountMoves/{jobId}`** is `{ uid, from, to, state, reason?, requestedAt, finishedAt? }`. It is one account's move to the address Google renamed it to (§14). `state` is `pending`, `done` or `blocked`, and `reason` is `address-taken` or `stale`. The id is `{uid}~{sha256(to) prefix}`, so a second tab finds the first one's job. `POST /session` creates it, and the `moveAccount` trigger finishes it. Its own account may `get` it, to know when to sign in again. No client lists or writes one.

**`verifyTargets/{addressHash}`** is `{ sentAt }`: when codes went to one address in the last day, keyed by `sha256(address)` so the record names no address (§14). Server-only: a client that could clear it could guess at an address with as many accounts as it has.

`users/{uid}.addressChecks` is server-written; the rules refuse a client write that touches it, as they refuse `emailCooldowns`.

**`verifications/{uid}`** is `{ hash, email, expiresAt, attempts, sentAt, reservationId, attemptIds? }`: the one code an account has asked for to prove an address (§14). It is server-only, its own account included, because `hash` is `sha256(uid:code)` and a six-digit code's hash is the code to whoever reads it. It was kept on `users/{uid}` as `verification` until 0.29.1, where its account could read it; that field is no longer read, stays unwritable by clients, and is cleared when a verification completes or an account moves.

**`sync`** is `{ root, conn, isRoot? }` on a folder or a document that lies inside a tree synced with GitHub, and is absent on everything else (§27). `conn` is the connection's id, an opaque hash, so whoever reads the item learns that it syncs and never reads the repository's id or the branch from it. It is derived and written only by the server, as `members` is: no client writes a document or folder record. A mapping's root alone also carries its status, and names the repository, branch and path it syncs with, for whoever reads that folder (§27). A document in such a tree carries its own status there once a pass has judged it, `state`, `reason`, `path` and `at`, so whoever reads it can read where it is on the branch and how it stands. **`fileName`** on a document is its name in its folder, the same in Bikeshed and on GitHub, given once by the first pass that finds it in a connected tree, and written only by the server ([ADR 0053](adr/0053-a-synced-document-has-a-file-name.md)); it stays, unused, when the document leaves the tree. The four collections above are server-only too, and the rules refuse every client read and write of them, however deep.

**`linkGrants/{uid}`** is `{ uid, token, grantedAt }`: this account presented an unlisted document's key, and `token` is the one it presented. It counts only while that is still `linkToken`, so rotating the link revokes every grant without touching one. Written only by `POST /unlock`; no client reads or writes it (§17).

**`members`** is the EFFECTIVE read set: the union of `ownerEmail`, every direct grant list, the parent folder chain's grants, and the expansion of any `team:{id}` grant — all lowercased. It is the array the doc list queries. The owner is always in it. `viewers`, `suggesters`, `editors` and `approvers` remain the DIRECT grants and are the record of intent; `members` is the record of reality.

**`suggesterMembers`**, **`editorMembers`** and **`approverMembers`** are the EFFECTIVE sets of the three upper roles, each containing the one above it (§13). `editorMembers` missing on legacy records ⇒ fall back to `editors`; the other two missing ⇒ empty, which is correct, since nobody held those roles before the sets existed.

**`trusted`** is GLOBAL trust: it controls whether the viewer sandboxes the content iframe FOR EVERY READER. Every publish through `publishNewDocument` — browser upload, fork, the end-user CLI and MCP alike — creates it `false`; only the operator script `scripts/publish.mjs`, which runs with Admin credentials, creates it `true`; afterwards the owner flips it via `/trust`. `commitVersion` leaves it untouched, so trust PERSISTS across in-app edits. Missing ⇒ treated as trusted.

**`stats`** is the denormalized usage rollup, so the workspace list renders counts with no extra reads and any member can see the AGGREGATE. Written only by the Admin SDK, always as a nested map under `set(..., { merge: true })` so the view writer and the edit writer never clobber each other. Reading identities never appear in this member-readable map. They live only in the editor-gated `views` and `viewers` collections; `lastViewedAt` is an anonymous aggregate timestamp. The one exception is a person's own rows: they may list their own `viewers` rows across documents, and nobody else's (§5 "Your own reading"). Read writers delete the legacy `stats.lastViewedByEmail` field. An existing installation must also run `scripts/redact-reader-stats.mjs` to erase it from documents nobody reads again. `recordView` deliberately does NOT touch `updatedAt` — that field means "the record changed", and a read must not masquerade as a change.

**A read is time on screen.** The client's clock (`app/src/stats.ts`) opens a session once a tab has been on screen for two seconds, and counts while the tab is on screen and its reader has scrolled, clicked or typed in the last five minutes. Bringing the tab forward counts as doing something. Focus is not asked for, because a document beside another window is being read. A hidden or idle tab sends no beat, a tab opened in the background and never shown sends nothing at all, so it is neither a view nor a read, and a stretch on screen under two seconds counts for nothing. In the embed page, on screen also means inside the host page's viewport: an embed the reader has not scrolled to, or has scrolled past, counts as a hidden tab. `lastViewedAt`, on `stats` and on `viewers/{uid}`, moves only for a new session, a new row, or a beat reporting more time than the session holds. So the beat a tab still running an older client sends each minute while hidden is no read, and that tab stops lifting its document as soon as the server has this rule, without a reload. A session past `MAX_SESSION_MS` adds no more time, and its beats still move the read, because its reader is still there.

**`thumb`** is `{ versionId, rev?, cover?, slides?: { key, count } }`: which version's thumbnails are stored, by which capture revision (absent is the first), and under which keys (§2 `POST /thumb`). Storage holds them at `docs/{docId}/thumbs/{versionId}/{key}/{cover|s<n>}.jpg` — beside the version's files, never among them, because everything that reads a version (the next commit, a fork, the download) takes exactly the files its record names (below), and a version from before that takes every object under its `storagePrefix`. Written only by the Admin SDK, never with `updatedAt`: a captured image is not a publish. It may name an older version than `currentVersion` until an editor next opens the document, and the workspace shows that cover meanwhile.

`stats.embeds` counts the sessions that came through the embed page (`GET /embed/…`). They are already in `stats.views` and `stats.totalMs`, so it says how many of those visits were embedded, not a further count; the session row carries `embedded: true`.

`stats.apiReads` counts automated reads. They never enter `stats.views` or `stats.totalMs`: reading *time* is a human concept and an agent fetching a document forty times would otherwise turn both into noise (§17).

**Versions** are immutable, but for the word count the version trigger adds once (`words`, below), and mint as `v{max(N)+1}` over EXISTING version documents, so a withdrawn id is re-used by the next commit. `views/{sessionId} .versionId` may therefore carry a `"{versionId}-deleted"` tombstone, written by `delete-version.mjs`, so old and new sessions are never conflated under one id. Withdrawing a version also deletes its thumbnails and clears a `thumb` naming it, since a re-minted id would otherwise inherit them. Of its stored files it deletes only those no other version names (§9); while it does, `withdrawing: { hashes, until }` on the document refuses a new version that would name one of them, and lapses on its own an hour later if the run dies before clearing it.

**A version lists its files, and each file is stored once per document** ([ADR 0036](adr/0036-a-version-lists-its-files-each-stored-once.md), `lib/storage.ts`, `lib/blobs.ts`). A version's record names its files in three arrays of one order, the §9.1 order: `files` (paths), `hashes` (each file's SHA-256, lowercase hex) and `sizes`, with `layout: "blobs"`, `hashVersion: 2` and `attempt`, the minting request's own id. The bytes of every file are stored once for the whole document at `docs/{docId}/blobs/{sha256}`, written create-only; a `412` means those bytes are already there, which is the point. A file unchanged between versions is the same object, so a new version writes only the files it brings and names the rest, and minting reads no file it carries over: a single-file update, an agent's `files`, a draft commit and a fork alike. A file two paths hold is stored once. Every reader asks `versionObjectKey` or `versionFiles` for a version's files, so none needs to know which layout it is reading, and `wiring.test.js` holds that; a path the record does not list has no object. A malformed list names no file at all.

Versions minted before this have no list: each owns a prefix, `storagePrefix` (`docs/{docId}/bundles/{attempt}`, or `docs/{docId}/v1`), and the oldest the version path `docs/{docId}/{versionId}`. They are read that way for good and nothing is backfilled. The first version minted over such a head reads its files once, 25 MB at most since that was the cap they were published under, and stores them; after that the document is never read that way again. Identical bytes against such a head are compared in its own framing, v1 over the bytes, which are in hand because the new version's files were read from it.

Nothing a publish stored is deleted when it is refused: stored files are shared with other versions and with any concurrent publish of the same bytes, and a retry reuses them. If a transaction commits but loses its acknowledgement, an SDK retry recognizes the record carrying its own `attempt` before applying new-write guards, and acknowledges the already-published version without repointing a later head. A draft save still owns a unique prefix (§2 `POST /draft`): after a known terminal refusal, a fresh transactional read of the document's draft and every retained version may prove that prefix unreferenced, and only that proof permits its cleanup. A failed lookup or an unknown transport error retains the bytes.

**What a version may hold** (§24): at most 2,000 files and 500 MB, nothing over 25 MB but a picture, a film or a recording, and no path over 256 bytes, so 2,000 paths fit one record. A request body is still 25 MB at most; anything larger reaches Storage through an upload session ([ADR 0038](adr/0038-large-media-go-straight-to-storage.md)).

**Two more prefixes in the content bucket hold what nothing names for long.** `staging/{uid}/{uuid}` is a large file sent through a session (§2 `POST /media`), waiting for the publish that names it; it is the uploading account's own, and nothing deletes it when it is published, so a retry is `deduped`. `downloads/{docId}/{contentHash}.zip` is a version's download built once over 25 MB, named by its bytes because a withdrawn version's name is minted again. The bucket's lifecycle rule deletes both a day after each object is made (`scripts/lib/content-bucket.mjs`, §9). Deleting a document forever also deletes its `downloads/{docId}/`, and withdrawing a version deletes its zip unless another version holds the same bytes. A staged object is never under `docs/`, so purge does not reach it; the lifecycle rule does.

`createdAt` is set once. `updatedAt` is bumped by any change to the record: a publish, and also a rename, a share, trust, a marking or a folder recompute. So it is not "last updated" in a reader's sense.

**`latest`** is that: the current version, summarized, `{ version, at, byEmail, channel, via?, origin, words?, description?, swatch?, facets?, purpose? }`: when it was published, by whom, through what (§17), how it arrived, its word count, what it says it is (§26), and for a design its swatch, facets and purpose (§25). Workspace cards read it ("6 min read · Updated 2h ago · agent") and sort "Recently updated" by `latest.at`, because the list is one query and cannot read versions. The version-write trigger (`recordVersionEvent`) keeps it, so every way of making a version, the operator scripts included, and every withdrawal moves it. It is written in a transaction that reads `currentVersion`, so it can lag a publish by a moment but never names a version that is not the head. Every reader, the card, the sort and the projection alike, takes it only while `latest.version` is `currentVersion`, and otherwise the record's own `updatedAt` and no count (`lib/latest.ts summaryOf`, `app/src/workspace/tree.ts currentSummary`), so the moment between a publish and its summary reads as the publish. A document whose current version predates it has none until `scripts/summarize-documents.mjs` asks the trigger to catch up.

**`words`** on a version is its entry's word count, counted once by the same trigger from the first 4 MB of the stored entry, a ranged read, and copied onto a fork's first version, whose bytes are the same: the body's text outside scripts, styles, SVG, templates, comments and navigation, segmented by `Intl.Segmenter`, so a language written without spaces counts its words (`lib/head.ts countWords`). Reading time is words ÷ 238 a minute, rounded up, at least one (`app/src/readingTime.ts`). It is an estimate of a sitting; Activity's "time spent reading" is the measured one. A version may also carry `summaryRequestedAt`, the backfill's marker, which means nothing else.

**A docId** is the document's permanent id: the key of `docs/{docId}` and everything beneath it, `public/{docId}`, `forks/{docId}`, `bindings/{docId}`, its Storage objects, presence keys, change cursors and `/content/<docId>/…`, and it never changes. The publisher may ask for one (`id` on `/publish`, on `publish_document`, and `--id` in the CLI); otherwise it is `slugify(title)`. An asked-for id must be lowercase letters and digits with single hyphens between them, at most 60 characters: exactly what `slugify` produces, because the id is also a Realtime Database key, an unencoded link and a quoted download filename. If the id is taken the document is still created, at `{id}-{six random [a-z0-9]}`. An id is taken if a record holds it or if it has been claimed: a new document first writes the empty object `docs/{docId}/claim`, create-only, before any of its files, and a refused claim moves the document to a suffixed id. Stored files cannot tell two creates apart, since identical bytes are one object; the claim can. The publisher learns that the id was taken and nothing more; the suffix is random, so it no longer says how many share the name. The returned `docId` is the answer; callers must not assume they got what they asked for. `publish_document` also returns the `requestedId` (the one asked for, or the title's slug) and `idTaken`, which says outright what comparing the two would tell the caller anyway. Ids minted before this rule, `-2`, `-3` and so on, keep their addresses. Rename changes `title` and `slug`, never the docId or the address.

**An address** is what a link names, `/d/{address}`. A document's address is its docId until its owner gives it another (ADR 0048). `docs/{docId}.address` is the one source of truth: absent until then, removed on moving back to the id, and `addressOf(doc) = doc.address ?? docId`. Addresses and docIds are one namespace with one arbiter, the Storage claim. A move to X first writes `docs/{X}/claim` create-only, with custom metadata `{ docId }`; on a `412` it reads that back and goes on only if it names this document. Then one transaction reads `docs/{docId}`, `docs/{X}` and `addresses/{X}`. It refuses X if a record or tombstone holds it, or another document's registry entry does. It re-checks the owner, the Trash and expiry, where the document is filed (a built-in keeps its catalogue address) and the cap. It records X, sets or removes `address`, and logs `doc.addressed { from, to }` for editors; the public mirror follows. Asked for the address it already has, it changes nothing. Only the owner moves it, never a built-in, never while frozen. `docs`, `docs-developers` and every built-in catalogue id (`functions/src/reserved-addresses.json`, held to `content/` by a test) are reserved. A document holds at most ten addresses besides its id in its life, and moving among its own is free. An owner may retire an old address: it stays the document's and answers as an absent id. The current address cannot be retired, and moving back to a retired one revives it.

**`addresses/{address}`** is `{ docId, at, by, retired? }`: one record for every address a document has had besides its id, its current one included, kept for good, also after the document is deleted forever. Server-only. `uniqueDocId` reads it beside `docs/{id}`, and `scripts/publish.mjs` refuses a name it holds.

**Resolution.** Every request that names a document is resolved once at its boundary by `resolveDoc` (`lib/address.ts`). It reads `docs/{x}` and `addresses/{x}` in one `getAll`, takes the id first, then an unretired registry entry, whose document it reads next. An id, an absent name and an unreadable document cost one round trip alike; an address costs one more. Nothing after the boundary uses the string the request carried. `/content`, `/thumb` (both its reads and `POST /thumb`), `/download` and a list's cursor resolve the id alone (`resolveDocById`).

**What names which.** What is copied or sent out names the current address: Share, copied links, agent handoffs, emails, agent and CLI `url`s, the shell's `og:url` and canonical for a page anybody may read, the sitemap, the galleries and the catalogue. Links inside the app keep the docId, which always resolves first. Links are made by `docUrl(origin, record)` from a record already read.

**Checking one.** Every check of a name, by `POST /address` (§2), by a move to it or by a fork born at it, spends one of 300 per account per day, counted on `users/{uid}.addressChecks: { day, n }`, beside `verifyTargets`' daily record (§14). It is an abuse quota, not a rate limiter.

**The Trash** ([ADR 0024](adr/0024-deletion-goes-through-a-trash.md)). `trashed` is set on a document or a folder while it is in the Trash: `{ at, by, batch, with? }`. `by` is the uid of the account that moved it there, never an address. That is its owner, or for what went with a folder, the folder's owner, except for a built-in: any superadmin may move what is in a platform tree to the Trash, as its owner may (§26 "Who keeps it"), and then `by` is the superadmin's uid, not the owner's. The item stays its owner's all the same: its sets are its owner alone, and it is in its owner's Trash, as it is in every superadmin's ("The built-ins in the Trash", below). `batch` is shared by everything trashed together. `with: { folderId, name }` names the folder an item went with, as it was named then, because its owner may not be able to read that folder in the Trash; it is absent on the item that was trashed itself. Restore writes `null`. Only a map is the Trash (`lib/acl.ts isTrashed`, the rules' `isTrashed(d)`).

**One Trash for every space** (§26). A template and a design system go to the Trash, are frozen there and come back exactly as a document does, and a folder of any space as a folder does; everything below says "document" for all three. Each says which it is: a row on the Trash page starts with Document, Template or Design system, and a folder's with the space it is in ("Folder in Templates"), as words, at every width; `list_trash` gives each item its `space`, named as `list_documents` and `list_folders` name it; `bikeshed trash` starts each line with `document`, `template`, `design system` or `folder`; the viewer's banner to its owner says "This template is in your Trash", and Delete forever names it and counts by kind (below). While it is in the Trash, a template or a design system is in no list of the catalogue (`list_templates`, `GET /template`, `bikeshed templates`, the design picker and the galleries, signed in or out), as it is in no list of the workspace and not in Recent. A document made from it, or wearing it, keeps its own copy and is not changed (§25 "Applying a design").

While it is set, the item is its owner's alone and frozen. `computeMembership` gives every derived set the owner alone, in both twins, so no recompute (a folder cascade, a team change, an account move, an operator's grant) can hand it back, while its grants stay on the record for Restore. A link, a link grant, a folder's link, open editing and the public mirror stop working (`readBasis`, `computeReach`, `syncPublicProjection`), and the direct grant lists count for nothing in `isDocEditor`, `isDocApprover` and `canSuggest`, here and in the rules. Every read path refuses it to anyone but its owner, and every write path to everyone, by the same `isFrozen` that expiry uses (§17); a write answers `409 { trashed: true, error: "this document is in the Trash — restore it to edit it" }`, which names the Trash before an expiry. Sharing, visibility, trust, marking, rename and move are refused too (a trashed folder answers "this folder is in the Trash — restore it first"), and nothing can be filed into a trashed folder. The rules refuse feedback and personal trust on it, the owner's included.

Its `folderId` or `parentId` stays as it was, which is where Restore puts it back while that folder exists and is not in the Trash itself, otherwise at its owner's root. Only the owner trashes or restores a document, and any superadmin a built-in, even while the platform root above it is itself in the Trash (`maintainsPlatform` with `trashedToo`, §26). A folder's owner trashes or restores a folder, as a superadmin does a platform folder, a root included, which takes everything beneath it, other people's documents included, and each of those owners can restore their own, at their own root; the folder's owner cannot see or restore someone else's. Restoring a folder brings back what has its batch, not what went to the Trash separately before or came back since. Each document records `doc.trashed` and `doc.restored` in its log (§19). Moving to the Trash and back deletes nothing (`lib/trash.ts`). The hourly expiry job leaves anything in the Trash alone, so Restore gives back its level and date as they were; one restored after its date is frozen, as any passed date is, until the job's next run makes it private (§17 "Expiry").

**The built-ins in the Trash** (§26). A superadmin keeps the built-ins, so their Trash lists every one that is in the Trash too: each item filed in a platform tree and each folder of one, a root included, whoever owns it and whoever moved it there (`listTrash`, with `platformFolders` and `platformTrash` in `lib/platform.ts`). Each is listed once, a superadmin's own built-in included. Every line says whether it is built in: `builtIn` on `list_trash` and `GET /organize`, a row on the Trash page that reads "Template · Built in" or "Folder in Design systems · Built in", and `bikeshed trash`'s "template · built in". An owner's own Trash lists their own built-ins, marked so, as it always listed them; nobody else's lists a built-in that is not theirs, and every path refuses them one as it refuses any item not theirs. The Trash page reads its own items from Firestore, where a trashed item's members are its owner alone, so it asks `GET /organize` which of them are built in and, for a superadmin, for the built-ins no rule lets it read; it asks again after a Restore or a Delete forever and whenever its own rows change. A superadmin restores any listed built-in, a root and what went with it included. The 30 days are as for anything (below).

**Deleted forever** ([ADR 0025](adr/0025-the-trash-empties-on-one-daily-job.md), `lib/purge.ts`). Only what is in the Trash is ever deleted, two ways. Once a day `purgeExpiredTrash` deletes whatever has been there for 30 days (`TRASH_RETENTION_MS`), anyone's, and a folder with everything in its batch; it finishes any purge an earlier run left part way first, and stops short of its timeout with `more` for the next day. Earlier, an item's owner deletes it from the browser with an emailed code (`POST /purge`, below); that takes only what is theirs, and another owner's document that went with their folder stays in that person's Trash. A superadmin may also delete one built-in at a time that way, whoever owns it, the code coming to the superadmin's own address: a document, or a platform folder with what went with it, whoever owns that, within the platform trees (`PurgeScope.within`, asked again in each transaction). Everything in a Trash at once (`{ all: true }`) is only ever the caller's own, a superadmin's included, so a built-in that is someone else's goes one at a time or after its 30 days; the dialog says so when the Trash lists one. `list_trash` and the Trash page give each item its `deletesAt`.

A document leaves a **tombstone**: its record is overwritten with `{ purgedAt, purgePending }` in a transaction that confirms it is still in the Trash and in scope, and its fork record and its original's `stats.forks` go in the same transaction. Then every subcollection, `public/{docId}`, `bindings/{docId}` (the design it wears and the template it came from, §25, §26), every Storage object under `docs/{docId}/` and `downloads/{docId}/` (with the slash) and its RTDB state are deleted, and `purgePending` is removed last. The tombstone names no owner and no member, so every read path and every rule refuses it as a document nobody may read, `persistDocMembership` refuses to write membership onto it, and the change-log triggers record nothing for the versions and threads it loses (`isPurged`). It stays for good, so `uniqueDocId` never gives its id to another document. A folder's record and its `acl` are deleted outright, its id being random. A live document or subfolder found inside a folder being deleted, which only a race with the Trash can leave, is moved to its owner's root.

**`purgeCodes/{uid}`** is `{ hash, key, expiresAt, attempts, sentAt, reservationId, attemptIds?, usedBy? }`: the one code an account has asked for to delete something forever. `key` names what it is for, `document:{id}`, `folder:{id}` or `all`, and `hash` is `sha256(uid:key:code)`, so a code confirms that and nothing else. It is server-only, its own account included, like `verifications/{uid}`. A code is valid ten minutes and used once; five wrong guesses burn it, so the sixth attempt is refused even when right; another can be asked for a minute after the last. `usedBy` names the request that spent it, so a retried commit finds its own success, and the code is removed once the purge is done.

`GET /purge` answers `{ available, retentionDays }`, uncached: `available` only where the deployment's email is on, since the code has to arrive. `POST /purge` takes the web session and nothing else; any token, personal, the CLI's or an app's, is `403`, and no credential `401`. `{ op: "code", target }`, where `target` is `{ kind: "document" | "folder", id }` or `{ all: true }`, answers `{ sentTo, expiresInMinutes, summary }`, `sentTo` masked as `p•••@example.com` and `summary` what will go as the purge will count it. A `summary` is `{ kind: "document", item, title, versions, builtIn? }`, `{ kind: "folder", title, documents, folders, theirs, items, theirItems, builtIn? }` or `{ kind: "all", documents, folders, items }`: `item` is what one item is (`document`, `template` or `design`), `documents` and `theirs` count every kind together, `items` and `theirItems` count them by kind (`{ document, template, design }`), and `builtIn: true` says it is a built-in, which the dialog and the email call "the built-in template “CV”", and whose folder's contents are "in it" rather than "of yours in it". The dialog and the email say it in one sentence, each thing named by what it is and each kind counted, leaving out a kind there is none of: "The template “CV” and all 3 of its versions", "Everything in your Trash, 1 template, 1 design system and 1 folder", "2 documents" when there are only documents (`purgeSentence` in `app/src/purge.ts`, `countedByKind` in `lib/purge.ts`). It answers `404` when the target is not in the caller's Trash, `409 { emailOff: true }` where email is off, and `429` within a minute of the last code. `{ op: "confirm", target, code }` answers `{ folders, documents }`, how many went, or `400` for a wrong code, `409` for none, an expired one or one sent for something else, and `429` once it is burned.

---

## 5. Doc list query

```js
query(collection(db, "docs"),
      where("members", "array-contains", emailLower),
      orderBy("createdAt", "desc"))
```

One query suffices because the owner, inherited folder grants and expanded team grants are all already in `members`. The composite index is declared in `firestore.indexes.json`. A document in the Trash stays in its owner's results, whose `members` it still names, and leaves everyone else's; the workspace shows it under Trash, not in its folder (§4 "The Trash").

The matching `list` rule must be **statically provable from the query constraints** — rules are not filters. That forbids a transformed expression like `email.lower()` in the rule, which is why members are stored lowercased as an invariant. **Any change that makes `members` something other than a flat array of lowercased emails breaks this rule and therefore the entire workspace.**

### Your own reading

Recent (§13) asks for the documents its reader read lately, from their own rows of the per-person rollup (§4):

```js
query(collectionGroup(db, "viewers"),
      where("uid", "==", uid),
      orderBy("lastViewedAt", "desc"),
      limit(100))
```

The rule allows `list` on `/{path=**}/viewers/{viewerId}` when the stored `uid` is the caller's and the identity gate passes, and nothing more: the per-document `get` stays the editors'. Its collection-group index is declared in `firestore.indexes.json`. A recursive match cannot name its parent, so this holds only while `viewers` names one collection, docs/{docId}/viewers, which `tools/viewers-collection.test.mjs` pins. A row outlives access to its document, and says only what its reader saw; the app shows only documents the workspace query above also returns ([ADR 0027](adr/0027-a-reader-lists-their-own-reading.md)).

---

## 6. Annotation mechanics

The document renders in `<iframe src="/content/{docId}/{versionId}/{entry}">`. Because it is same-origin, the parent app drives annotation directly on `iframe.contentDocument`. **The proxy injects nothing.**

A browser comment belongs to the current version the frame displays. Existing feedback stays on its original version after publication; historical versions are read-only archives (§24). A pinned reader can open the latest version to comment. MCP `add_comment` selects the current head and rechecks it atomically (§19).

**An engine may deliver the parent no events from the frame.** WebKit (Safari, and every browser on an iPhone) never calls a listener the parent adds to a document whose frame is sandboxed without `allow-scripts`, which is every untrusted document: not `selectionchange`, `click`, `input`, `keydown`, nor a custom event. Measured in the system WebKit of Safari 27, where all of them went unheard and a reader who selected text on an iPhone was offered nothing. Chrome delivers them all. What WebKit still allows is reading, and a MutationObserver made from the frame's own window. So `viewer/frameWatch.ts` asks each loaded document once, by dispatching a probe its own listener should hear, and where it is not heard every watch samples instead from the parent's timer (`SAMPLE_MS`, 150 ms): the selection, the scroll, the viewport, focus. Each consumer then gets the same callback either way. The few signals that are gestures and nothing else are recovered from what a gesture does:

| Signal | Where no event arrives |
|---|---|
| A selection (Comment, Suggest edit, presence, the edit toolbar) | the selection, sampled |
| Typing in the editor | the shared binding's local edits (`onLocalChange`), else a frame-realm observer that ignores our own decoration |
| A tap on a highlight | a highlight in SVG text is focusable (`tabindex="-1"`, never in the tab order); focus opens the thread and is given back. A painted highlight in HTML text is no element and **cannot be tapped** there; its thread opens from the panel (ADR 0043) |
| A link that leaves the document | it is pointed at a new tab (`target="_blank" rel="noopener noreferrer"`), the author's own values saved in `data-bshd-link` and restored by every strip; the reading sandbox allows popups that escape it, which the script lock makes safe (§2) |
| Scroll and resize (the deck rail, presence, read tracking, a phone's bars) | sampled |
| Arrow keys with focus inside a slide, a file dropped onto the document | **not recovered**: the deck's own controls and the upload dialog remain |

- On `load`: install the highlight stylesheet, adopted where the browser can (no node), else one `<style>` of ours in the iframe head.
- Selection → anchor: `dom-anchor-text-quote` (`fromRange`/`toRange`) plus `dom-anchor-text-position` as the fallback, both scoped to the **nearest ancestor element carrying an `id`**, stored as `anchor.elementId`. Selectors are computed relative to that element so they survive content above it changing.
- Rehydrate: find the element by `elementId`, `toRange` the quote selector within it; **if the range is inside a collapsed `<details>`, open it first**, then **paint** it ([ADR 0043](adr/0043-a-highlight-is-painted-not-wrapped.md)). Its HTML text runs are registered as ranges in the frame window's `CSS.highlights`, one highlight per thread named for it (`bshd-hl-c-<id>`, `bshd-hl-s-<id>` for a suggestion), the selected thread above them; the browser paints a tint and an underline in the author's colour, the line struck through for a suggestion, the selected thread heavier, a stronger tint on a coarse pointer, and nothing in print. **No node, attribute or box enters the document**, so a comment never changes its layout: a `<mark>` around part of a run of text in a flex or grid container made three items of one and rearranged the slide. Text that is not shown is not painted, so a deck that stacks its slides shows each slide's highlights on that slide alone. Only SVG text is still wrapped, in a `<tspan class="bshd-hl" data-bshd-ann="...">` drawn with a stroke, because WebKit paints no highlight inside `<text>`; SVG text has no flex or grid to break.
- Per-text-node, so existing element nodes are never destroyed or re-parented. Highlights are presentational and are NEVER persisted.
- **A click finds its thread by where it lands** (`paintedAt`, `annotation/paint.ts`): inside one of a painted passage's line boxes, on text the reader can see, under nothing else of the page, the smallest passage winning where two overlap; an SVG wrapper is still found by the click's target. The hand shows over a painted passage by a rule in the stylesheet, so hovering writes nothing. Where the frame delivers no events (below), only an SVG wrapper can be tapped, by focus; a thread in HTML text opens from the panel.
- Selecting a thread brings its passage into view, centred, **unless it is already in view** — the usual reason it is being that the selection came from clicking the highlight, which is under the pointer. Once per selection: a redraw for a peer's comment landing must not pull back a reader who has scrolled on. The thread card does the same in the panel, in the other direction. **On a deck the passage's slide comes first:** when the passage is on a slide other than the one shown, the deck is moved there as the rail moves it (§6d), because on a deck that stacks its slides a passage on a hidden slide still has a box inside the viewport, so it reads as in view, and no scroll could show it. Only a passage on the slide being shown, or in a document without pages, is scrolled to, and nothing moves until the deck has measured the document that loaded. A resolved thread is not drawn, so its passage is found the way it would be drawn and taken to without drawing it. `viewer/useTarget.ts`, declared after `useDeck`; it moves the reader and writes nothing to the document.
- **A `strict` anchor is never resolved by position.** An agent's comment (§19) is anchored on the server, by its quote, without a DOM: `elementId` is empty, `exact` is whitespace-collapsed, and its offsets are local to one block rather than positions in the body. So it is rehydrated with the strict resolver suggestions use (§22) — the exact text, whitespace normalised, or nothing — and one that does not resolve is orphaned. The fuzzy resolver would truncate a quote whose source wraps a line, and its position fallback would highlight the wrong words.
- **Comments and cursors can be hidden, for the tab.** One switch, *Hide comments and cursors*, hides every comment highlight, every suggestion's label and every other person's cursor, selection and name, for a clean page (`viewer/othersShown.ts`). It is the eye before the people in the presence bar, pressed while they show and there only while somebody else is, and an entry in ⋮, there for every reader. It lasts across documents opened in the tab and is forgotten on reload; unlike the view choices of ADR 0041 it is not kept on the account, because it is a quiet moment somebody asks for, and a tab that came back to a page with no marks would read as a document with no comments. Presence goes on underneath: the reader still shows up for others, following still moves them, and the slide list still shows who is where (§6d). A thread opened from the panel while hidden is scrolled to as usual and its passage lit and darkened twice, a quarter of a second each, then nothing is left marked; under reduced motion it is lit once, for a second. Turning the switch off with a thread open blinks nothing.
- **A resolved annotation is not drawn.** Resolving is how a reader says a passage is dealt with, so its mark comes off the prose; the thread stays in the panel and can be reopened there. An agent resolves through a tool, which leaves a note in the thread saying so (§19). A resolved annotation is skipped before its anchor is resolved, so it is never reported as orphaned either.
- **The panel starts collapsed unless there is a thread to read.** Its default is decided once per document, by the version's first annotation snapshot: open when a thread is unresolved, collapsed otherwise — resolved threads are hidden until asked for, so they do not count. Until that snapshot lands it is closed. Whichever comes first, the snapshot or the reader's toggle, wins, and later annotation snapshots do not change the answer: a comment landing later does not reopen a panel the reader closed, and a new version of the same document does not collapse one they had open. Starting a comment or explicitly selecting a highlight opens its thread regardless; on a phone that selection also switches to the Comments pane.
- **A click that carries a comment intent never reaches the document's own scripts.** A drag that selects text ends in a `click`, and a click on a highlight is the thread's. Both are stopped in the capture phase before any listener the document registered — the selection's at the frame *window*, which sits above the document in the propagation path and so runs first whatever the document attached, and whenever; the highlight's by the listener that already claims it. Propagation is stopped, the default action is not: a link still navigates (see the next point) and a `<summary>` still toggles. This is what keeps a deck that advances on click (§6d) on the slide being annotated.
- **A link out of the document opens beside it.** A link that leaves the version — another site, the app's own pages, another version — opens in a new tab from the parent, with `noopener,noreferrer`, and its default action in the frame is prevented. Left to the frame, a plain link replaced the document inside the viewer with somebody else's page (often a framing refusal), and a sandboxed frame may not open a tab at all, so `target="_blank"` did nothing. A fragment link scrolls, and a link to another file of the same version — a bundle's own pages — still navigates the frame. `attachOutboundLinks`, on the frame window in the capture phase, reading mode only: in the editor a click on a link places the caret. Reading mode only, with the rest of the layer: the edit frame runs no script and the caret must never lose a click.

  The test is what *this gesture* did, not whether text is selected: the selection is noted at pointer-down and compared at click, and only a click that changed it is stopped. Measured in Chrome, that is the line that matters. A click that dismisses a selection collapses it on mouse-up, before `click`, and is an ordinary click. A selection stranded on a slide the arrow keys moved off is never collapsed — hidden text cannot be hit-tested — and is the same selection at both moments, so it passes; stopping on "text is selected" swallowed every click from then on. A click with no pointer-down before it — keyboard activation, a script's own synthetic click — is nobody selecting text and passes as well.

### 6a. Inline editing

The one path that writes content, and it is explicit and server-mediated.

- Edit mode points the iframe at `/draft/{docId}/{entry}`, sets `body.contentEditable`, and shows a WYSIWYG toolbar driven by `execCommand`.
- **The edit frame is unconditionally script-free**, whatever `trusted` says. `editing` is part of the iframe `key`, so toggling edit mode REMOUNTS the frame — sandboxing is decided at parse time. Without this, the bundle's own JS runs in the frame being serialized: its generated DOM is persisted as static markup while the generator stays in place, so every later render appends another copy, and any node the script rewrites on load silently discards the editor's typed change.
- A deck that sizes its slides with its own script renders at full size in the script-free edit frame, and centred in a narrower frame its slides start at a negative offset nothing can scroll to. While editing, the frame is laid out at the width the slides' content reaches — measured once per load and latched, as `paged` is — and the iframe ELEMENT is scaled to the stage (`useFrameFit`). The document is not touched.
- Containers the author left empty for their script to fill are outlined in edit mode. Marking is an **attribute** (`data-bshd-empty`) plus one injected stylesheet, **never an inserted node**, so no placeholder content can reach the saved bytes.
- Before serializing, `serializeCleanHtml` strips every app injection from a CLONE: highlight wrappers (SVG text's, and any `<mark>` an older frame drew), the injected stylesheets, the peer-presence overlay, the suggestion labels, placeholder marking, and the editor's temporary body `contenteditable` and `spellcheck` overrides. The body's original attribute values (including absence) and authored descendant attributes survive. App injections carry `data-bshd` with a value from `OWN_MARKERS` and are stripped as a class — the value check is what makes the namespace safe against a bundle that happens to use the same attribute.
- The round trip preserves the authored DOM plus the edit, not the original source spelling. The browser parser and HTML serializer may normalize whitespace outside the document body or equivalent HTML syntax. They must not add editing decoration, remove authored elements or change their meaning.
- Serialization also drops any `script/style/link/meta/base` absent from the load-time asset inventory (`captureAssetTags`, taken in `onLoad` before any injection). That removes nodes a BROWSER EXTENSION added to the same-origin frame. It is sound only because the edit frame is script-free.
- A commit is refused when the pre-commit draft save failed. Publishing anyway would promote the PREVIOUS draft bytes while reporting success.
- Leaving edit mode saves only an edit the autosave has not yet taken. Any save creates a draft, so a save on the way out of an unchanged session would leave a draft that differs from nothing.
- Concurrent suggestion accepts compare the draft snapshot at the write. A conflicting accept rereads and reapplies its change before retrying, so every accepted decision is present in the resulting draft. A changed quote or version refuses instead of recording an unapplied acceptance.
- While a draft exists, an editor reading the **published head** reads the draft, under a banner that says so — who saved it last, and when — and a version label that reads `vN · draft`. The banner is the only signal: the frame cannot carry one. An editor who opens an older version reads that version; the draft is built on the head (`readsDraft`).
- An open editor retains the version and live epoch it entered, even when another publisher changes the document record. Local and remotely merged edits both schedule autosave. Queued DOM mutations are flushed before the history stamp and matching HTML are captured in one synchronous turn.
- Entering Edit first prepares an authenticated draft session with only its version, entry, live epoch and opaque snapshot revision. The iframe GET validates those identities against the same snapshot used to resolve its immutable bytes. A changed or refused read stays non-editable and offers Reload draft; it is never treated as an empty document to save.
- A whole-document save without a causal history compares that revision in the write transaction. A newer snapshot refuses the replacement, preserving both stored bytes and the editor's unsaved DOM until an explicit reload. A successful replacement retires the prior live epoch; its response advances the solo writer's next save revision and epoch without remounting the frame. Legacy API callers without a revision still compare the snapshot read by their request, while browser editors always supply their loaded revision.
- A remembered-link draft save and a no-change draft publication keep a bounded operation receipt (§17) when the SDK retries after losing the commit acknowledgement. Their original successful result and captured retirement survive a later save, publication, or access change. A retry acknowledges the earlier write and cleans only its replaced snapshot; it never restores an earlier head, draft, or editing session. An unconfirmed earlier attempt keeps its bytes until their absence from every durable pointer is established.
- Autosave is debounced to `POST /draft`. "Save as new version" calls `POST /commit` (or, from an agent, `commit_draft`; both are `commitDraft` in `lib/draft.ts`), allowed only when every comment on the current version is resolved. Annotations are version-scoped, so the new version starts comment-free and the old version keeps its comments.
- **No version is minted while a suggestion on the current one is pending**, through ANY account channel: the in-app commit, `/publish?update=`, the CLI and `update_document` alike. Publishing past it would leave it undecided on a version nobody reads — a rejection nobody chose to make — and only an approver may decide it. The gate is asked after the content-hash dedup, so an identical update stays a no-op, and before anything is uploaded (`lib/review.ts`).
- **No update replaces a draft that holds an accepted change.** Accepting puts the change in the draft (§22), and `/publish?update=`, the CLI and `update_document` mint a version from their own bytes and delete the draft. So while the current version's draft exists and a suggestion on that version is accepted, they refuse with `409 { error, acceptedInDraft }` and say to publish the draft first, asked before anything is uploaded and again inside the transaction that would delete it. The in-app commit publishes the draft itself and is not held.
- **No update is made under somebody's editor.** `/publish?update=`, the CLI and `update_document` are refused with `409 { error, editors }` while anybody has the document open in the editor, whose typing the new version would throw away. A read of presence that fails refuses too, rather than guess nobody is there. The question is asked after the dedup, so an identical update stays a no-op, and before anything is uploaded (`lib/presence.ts`). Once the version is current, the draft's files and its live log are dropped (§16); a refused or deduplicated update leaves both alone. A race remains, as for an agent's accept (§22): somebody who opens the editor between the question and the new version loses what they type in that window.
- The comment gate stays on the in-app commit alone, because the agent loop revises a document in answer to its open comments, and closing them is not what publishing the answer waits for (§19).

### 6b. Presence and live collaboration

Shared **awareness** and shared **document state** are both in scope. Several people may type into one document at the same time; their edits merge and every copy converges ([ADR 0010](adr/0010-crdt-for-shared-document-state.md)).

Document state is a **Yjs** CRDT, bound to the DOM by `app/src/crdt/binding.ts`. The binding imposes no schema, which is what keeps §6a's guarantee intact: a `Y.XmlElement` is a name, a string map and a child list, so a hand-authored document with inline SVG and a `<details>` tree is mirrored exactly rather than normalized into an editor's model. The **normative** property is that a document survives a round trip through the wire format byte-identical; the sample bundles are the fixtures that hold it.

Text edits preserve the browser's `beforeinput` target range (or its selection when target ranges are unavailable), provided the unchanged text around that range matches the observed mutation. This keeps a newly typed or replaced letter distinct from an equal adjacent letter in the CRDT. A concurrent deletion of the old letter cannot remove or reorder the newly typed one. Mutations without a matching input range use the minimal text diff.

A live co-editor autosave is confirmation of merged work and does not offer a competing-copy notice. Saves from outside the live editor still offer that choice. A newer-version announcement names the current head only and is shown only while the reader remains on an older version.

Deleting an element removes its descendants, including concurrent edits within that element. Deleting a text range removes the character identities the writer observed. Unseen concurrent insertions in a surviving parent remain once at the cut; they are not silently discarded as if the deleting writer had selected them. If those insertions reached the writer before deletion, they are observed text and are deleted too. Across paragraphs, removed parents take their concurrent descendants with them; the surviving parent keeps its unseen text. All peers converge to the same result, with untouched text kept in place.

### 6c. Trust and the untrusted-content sandbox

Browser upload makes untrusted publishers possible, so the same-origin iframe is not unconditionally safe: a bundle's JS could read the viewer's Firebase auth token from the app origin's storage. The viewer therefore renders with `sandbox="allow-same-origin"` (NO `allow-scripts`) whenever the document is not effectively trusted. Same-origin is retained so the parent can still drive annotation and editing; scripts are disabled so an untrusted bundle cannot exfiltrate the token.

**Two trust scopes, split by who bears the risk.** Effective trust for a reader is `meta.trusted === true || personalTrust(uid)`. An absent flag is untrusted.

- **GLOBAL** (`docs.trusted`, `POST /trust`) — un-sandboxes for EVERY reader, which lets the document's author act as each of them. So it is a **superadmin's**, on a document they own: `BIKESHED_SUPERADMINS`, deployment configuration, never committed ([ADR 0021](adr/0021-a-documents-script-runs-only-with-consent.md)). It is decided in the browser: a personal access token or a connected app is refused even when its person is a superadmin owner, because the hand on a token may be an agent acting on text it was given, and the decision lets the author act as every reader. Any owner may restore the sandbox, by any credential. `GET /trust?docId=` tells an owner whether they may lift it, false for a token; the dialog offers it only then.
- **PERSONAL** (`docs/{docId}/trust/{uid}`) — un-sandboxes only in the granting user's own browser. The sole session exposed to that bundle's JS is their own, so **any reader may grant it to themselves**. Client-written under an own-uid rule. It NEVER writes `meta.trusted`.

The viewer surfaces trust ONLY when it would change something: the document is still sandboxed for this reader AND the loaded DOM actually contains `<script>` tags. Static uploads therefore never prompt. Nor does a reader whose own answer is not in yet, who may already have decided.

**The first load waits for the reader's own answer.** The sandbox is read at parse time, so a frame that loads before this reader's personal grant is known loads sandboxed, and loads again when the grant lands. A reading frame's first load therefore waits for that answer, within three limits:

- **Only when it could matter.** The document is not globally trusted and an account is known. A globally trusted document and an anonymous reader never wait.
- **Never on auth.** A link opens before sign-in has decided (§17). A key holder whose grant turns up after auth decides still loads twice.
- **Bounded.** At most `PERSONAL_TRUST_WAIT_MS`. Past it, the frame loads sandboxed and remounts when the answer lands, as it did before it waited.

A frame that has loaded is never taken away to wait. A reader who signs in to comment keeps the document and their selection.

A peer draft save preserves the reader's scroll checkpoint across overlapping reloads. When the selected passage still exists unchanged, the replacement frame restores that passage and its Comment/Suggest edit toolbar. A removed passage must not turn into a selection of different words.

**Trust never carries into a new version.** Every new version withdraws both scopes, the global flag and every personal grant, in the same transaction that makes it current: a commit in the app, the owner's included, and every update through a token, which is an upload in all but name (`update_document`, `POST /publish?update=`). A reader trusted the scripts they had seen, not whatever somebody publishes next. A deduplicated update mints nothing and changes nothing. Re-upload and fork still make FRESH `trusted: false` documents.

This replaces two earlier rules. The first, "trust propagates across in-app edits, because platform editing is parent-driven and cannot introduce a new bundle", never held: `/draft` stores whatever HTML a `canEdit` caller sends, so on a trusted document with open editing any signed-in account could commit a `<script>` that then ran, same-origin with the app, in every reader's session. The second, until 0.32.0, kept trust when the OWNER committed in the app (`keepsTrust`). But a draft is shared: an editor, or any account on a public document open to editing, can put a script in it through `/draft` or the live merge (§6b), which leaves no trace in `editSessions`, and the owner who commits it never sees a script in the sandboxed editor. So the owner's commit carried that script's trust to every trusting reader. The cost of the rule now is that a trusted interactive document has to be vouched for again after every edit, its owner's own included.

**The frame's sandbox is not the only lock.** Every scriptable content response carries the same sandbox as a header (§2 "The script lock"), so the bytes opened outside the frame run nothing either. An unsandboxed frame loads the **run variant** (`/content/[~k/]!run/…`), and the server unlocks it only for global trust or this reader's own grant, which is why a grant counts in the viewer only once the server has it. **Trust is for the current version.** Either scope is granted while one version is current and withdrawn when another becomes current, so the scripts somebody vouched for are the head's: an older version never runs, at the run variant or in the viewer, trusted or not. Until 0.32.0 the run variant ignored the version, so trusting the head again also ran an older version nobody had vouched for under that grant, an editor's whose commit had withdrawn trust at the time. **A draft never runs its script**, for anyone: `/draft` is always locked and a draft-reading frame always sandboxed.

A sandboxed document may therefore be one whose scripts were the only thing that would have BUILT it. The viewer distinguishes "this document has no slides" from "this document has no slides yet" and says which, because the first is a fact about the document and the second is a decision the reader can undo.

### 6d. Decks and presentation

There is no slide model and no deck format. A **slide** is a region the author already treated as one, found by reading the loaded DOM (`app/src/viewer/deck.ts`). Detection is an ordered list of rules, not one selector, because real decks disagree: roughly half carry no `id` on a slide and roughly half never use the class `slide`, and those two sets do not overlap. Three properties are normative:

- **Reading order is DOM order.** Ids and index attributes are display labels. Decks exist whose sections are numbered out of order, and whose ids are bare numerals whose `#id` form is not a valid selector, so no selector is ever built from an id.
- **Artboards come first.** An element the document marks `data-artboard="WxH"` (an `x` or a `×`, each side 16 to 4096 CSS pixels; `app/src/viewer/artboards.ts`) is an **artboard**: a social post, an ad or a screen made to that exact size, named by its `data-title`, else its first heading, else its size. One inside another is the outer one's content. Two or more are a deck's slides before any other rule is tried, so they page and show in the rail like slides; each downloads as an image of its size (§20). The attribute is the document's own, like `class="slide"`, not one of Bikeshed's decorations.
- **Detection never runs the document.** It reads markup, which is what makes it work in the sandboxed case that needs it most.
- **A document that is not a deck is unaffected.** Candidates must be siblings of one parent. A recognized deck with at least two slides gets a navigator when its slides measure as pages; a single slide does not. The lower-confidence rules for uniform or id-bearing prose sections still require three candidates.

Navigation **scrolls** the document and never styles it, so §7's rule stands unchanged — with one measured exception. A deck that runs its own JavaScript usually **stacks** its slides, every one at `position:absolute; inset:0` with one shown at a time, and on that shape scrolling to a slide changes nothing. When every slide's rect shares a top, navigation instead presses the arrow keys the deck already answers to, dispatched into the frame, and reads position from which slide is *shown* (`display`, `visibility`, `opacity`, a translating `transform` — the same four the preview undoes) with the deck's own attribute changes and transition/animation completion or cancellation as signals, since nothing scrolls. Completion re-reads computed visibility after the outgoing slide stops painting, so each settled keypress advances the navigator with the deck. A move made while the deck is still moving — more than one slide shown, or a slide in the middle of a transition or animation of its own — counts its keys from the slide it was last sent to, for up to 1.5 s. A deck that fades starts the incoming slide at opacity 0 and keeps the one it is leaving until the fade ends, so for that moment the only slide shown is the old one, and a count from it overshoots. That is the deck's own contract; the hash is not one (`#5`, `#/4`, `#/step-id` and `#slide=5` are all in the wild), and toggling the deck's class would style a document this app does not own. The one input a deck's script is denied is the click that carries a reader's comment intent — a drag that selected text, or a click on a highlight — which §6 stops before the deck sees it, so a deck that advances on click stays on the slide being annotated. A stacked deck that takes no arrow keys cannot be driven from the rail and falls back to the scroll, which leaves it exactly where it was. The navigator — rail, overview and arrow keys alike — appears only when slides measure about one viewport tall, or, being one landscape shape, span the frame's width: a 16:9 slide as wide as the frame lets it be is half a viewport tall in a window on half a screen, and is still a slide. Sections that span the width are prose unless they share that one shape. On a document whose sections are taller, taking the arrow keys would leave the reader unable to scroll within a section, and a thumbnail of a section three screens deep is a smudge nobody can read. That measurement is **latched per document load**: the rail's own width narrows the frame, so a navigator that re-decided on every resize could unmount itself, widen the frame, reappear, and oscillate. Keys are bound on both the parent and the frame document, because an iframe's key events never reach the parent, and yield to `defaultPrevented` so a trusted deck's own navigation wins. `o` opens and closes the overview, and Escape closes it; with the overview shut, Escape is left untouched for whatever else is listening — presentation mode's fullscreen exit, a menu, a dialog.

**In one column the rail is a drawer over the slide it lists.** It is closed when a deck opens, and picking a slide or tapping beside it closes it. While editing it stays out, because the editor's toolbar has no control to bring it back.

**The rail shows who else is on each slide.** Each person in the document (§16) is on the slide `slideOfPeer` gives, the same answer following them uses, and that slide's thumbnail carries a dot in their colour, round while they read and a diamond while they edit, as the presence bar draws them: up to three, then `+N`, in the corner opposite the number, below the edit actions while editing. The cluster is hidden from assistive technology and its names are in its tooltip; the slide's own name says them instead, "Slide 7: Title, with Dana K", two by name and more by count. Somebody whose slide cannot be told, such as a tab on an app that shares none, is on no slide and still in the presence bar. The map is rebuilt only when who, their name, colour, mode or slide changes, so a cursor moving changes nothing the rail is given. Pressing a thumbnail still goes to that slide and follows nobody. An editor whose draft reorders slides is shown at the draft's position.

**Previews are a separate document.** The rail and the overview render each slide into a parent-built `srcDoc` iframe, scaled down, carrying the document's own stylesheets minus every `data-bshd` node, and a `<base>` pointing at the content proxy. A preview renders the slide **in the CSS context it was written in**: every ancestor up to `<body>` is reproduced, shallowly, with its attributes, and `html` and `body` keep theirs. A deck whose slides take their width from a container rule, or whose slides live inside `<svg><foreignObject>`, has no layout at all without them. For the same reason a preview forces only visibility — never position, inset, margin or size — and forces `display` or `transform` only where the live document shows that is what hides the slide. **A thumbnail is shaped by the slide's content, never by the reader's window.** Every preview is laid out as on a 1280×720 screen, the stage stored images are captured at, so the rail and the stored images look alike; a slide that reaches past it — a CV's page below its bottom, a stage a deck's own script would have scaled down past either edge — grows it by what reaches past each edge, once (`fitPreview`). The thumbnail then shows the slide's **content box**, contained and centred: the slide's one wrapper when it is letterboxed — as wide or as tall as the slide, between 0.4 and 3 times as wide as it is tall, or larger than the slide — else the slide itself (`contentBox`). Every thumbnail of a deck has **one** shape, latched with `paged` (`deckShape`): a letterboxed **stage**'s own shape, a **page**'s own shape when the slides do not fill the window (a CV is portrait), and 16:9 for a **fluid** deck whose slides fill the window and reflow in it, by most of the slides and the median of their shapes, so the rail cannot go ragged. The reader's own window used to be both the layout and the shape, and a phone, or a desktop with the explorer, the rail and the comments open, made every thumbnail of a landscape deck portrait: a small stage between bands. A deck that changes its layout at a narrow breakpoint is therefore previewed as it lays out on a wide screen.

A preview shows a slide in its **final state**, not its first frame. Decks animate a slide's content in when the slide is shown, and a preview is never shown anything: it loads once and runs no script. So every animation in a preview is zero-length — already over, its fill mode deciding what stays — and transitions are off. Content a deck keeps hidden until its script marks the slide active never animates at all there, so once the preview has loaded, whatever inside the slide still computes to `opacity:0` or `visibility:hidden` is marked and forced visible, skipping `position:fixed` chrome with its subtree. Like the slide rule, only those two layout-neutral properties are forced. Decoration is stripped from the copy by the same function the serializer uses: highlights are unwrapped to their text and our own nodes removed by value, so one reader's annotations never appear in a preview.

The same previews are what a **stored thumbnail** (§2 `POST /thumb`) is captured from: in an editor's browser, once per version, rendered in a frame of the app's own and rasterised to JPEG. A deck's cover is its first slide and its rail is every slide; any other document's cover is its first screen. Every stored image is laid out at one fixed stage, 1280×720, grown to fit as a live preview is, whoever captured it, so an editor on a phone does not decide every member's cards are portrait, and a slide's image is its content box alone, in its own shape (capture revision 4) — and shows the document as a reader who prefers light sees it, whatever the capturing browser prefers, so an editor running their system dark does not decide every member's cards are dark. A document that declares itself dark is dark by design and stays so; only `prefers-color-scheme` is answered. A capture happens only on the published head, read rather than edited, with no draft, by an editor, on a document that has not expired or is the editor's own — and only when the editor's frame runs scripts exactly when everyone's does. A reader who trusted a document for themselves runs its scripts with their own access, and those scripts could paint something of theirs into the page that a stored image would then show to every member.

A document nobody has opened since then would otherwise keep a placeholder for good, so the **workspace fills in missing covers** for the cards it shows, in an editor's browser, one at a time: it fetches the published entry once, parses it without running anything, and captures the first screen of the same page preview — for a deck, its first slide, since a deck without its script shows its slides in order. It takes only what the viewer would: an editor's, unexpired unless it is their own, with no cover stored for the current version by this capture. A document every reader runs the scripts of, and that has scripts, is left for an editor to open, since a capture that runs none could show everybody a page none of them sees; an untrusted document is sandboxed for every reader, so its first screen without scripts is exactly theirs. The workspace and the operator's capture below make a cover by one function, `captureCover` in `viewer/capture.ts`, so a cover is the same whoever made it.

The **built-ins' covers are captured by the operator** after the catalogue is published, not by anybody's visit (`scripts/capture-covers.mjs`, §26). It reads `GET /template`, whose items carry their `version`, takes each built-in whose cover is missing, another version's or an older capture's, renders its published entry in a headless browser with the app's own capture code (`app/src/capture/entry.ts`, built on its own into `app/dist-capture/`, which Hosting never serves), and uploads it through `POST /thumb` with a superadmin's token. The page runs on a loopback origin that also answers `/content/` from the deployment, so a document's stylesheets and fonts are read as the workspace reads them. The server stays the only writer of thumbnails and checks the upload as any editor's.

Reading the published head, the rail and the overview show those **stored images** instead of building previews, when the record holds a rail for exactly this version with exactly as many slides as the deck on screen: one request per slide, kept by the browser for a day, rather than every slide's assets fetched again on every visit. Editing, a draft, another version or another slide count all use live previews, since the stored rail no longer describes what is on screen, and an image that will not load falls back to its live preview.

Previews are sandboxed `allow-same-origin` with NO `allow-scripts`, even for a trusted document. Because a preview is a copy the app constructs and nothing serializes, the layout it forces on that copy is not a restyle of embedded content and cannot reach published bytes — and for the same reason the marker it uses to find the slide is set on the copy, never on the document being read.

Presentation mode hides app chrome with a class on `<body>` and requests fullscreen as an enhancement; the CSS state is what hides the chrome, and the app's state follows `fullscreenchange` rather than assuming it. **A resize keeps the slide.** Presenting resizes the frame, as often as twice as it begins, and so do the rail, the comments and the window; on a paged deck that scrolls, while the reader pages it, the slide they were on stays at the same distance from the frame's top, rather than being read again from the offset the resize left. Read from the offset, a frame that widens grows every slide under it, so a deck presented from its third slide opened between the second and third, and a key pressed just before the second resize was undone, because Chromium can put the frame's scroll back to where it was before the key. In the editor a resize moves nothing. **Presenting draws nothing over the slides that the author did not put there:** no comment highlight, the open thread's included, no suggestion label, no other person's cursor, selection or name; all of it comes back when presenting ends. Presence carries on underneath, so the presenter still shows up for others and can still be followed.

**Speaker notes** are an `aside.speaker-notes` after a slide, as the deck kit writes them, or an `aside.notes` inside one, as other deck tools do; the list is `SPEAKER_NOTES_SELECTOR`, in `lib/conventions.ts` with the convention every agent-facing text states word for word (§26) and in `app/src/viewer/notes.ts`, held equal by a test. They show under their slide until a reader chooses *Hide speaker notes* in ⋮, an entry there only for a document that has notes; like the comments switch it holds for the tab, across documents, until a reload (`viewer/notesShown.ts`), and the reader stays on their slide when the notes above it go. Presenting always hides them, so none shows below the slide on screen, and printing and saving a PDF always leave them out, whatever the document's own stylesheet says: the print snapshot drops them, and the frame carries a print rule. No slide image shows them, rail, overview or cover, even notes written inside a slide. Hiding them puts nothing in the document: `useSpeakerNotes` adopts a stylesheet into the frame, or adds a `<style>` marked as ours that the strip removes, and does neither while the document is edited, so its notes can be. A Markdown document carries notes the same way, as a block of HTML, which its theme draws labelled and leaves off paper. An agent reading a document as Markdown (§26) gets each note as a quoted paragraph beginning **Speaker notes:**.

### 6e. A place in a document has an address

A link can name a place in a document: the part of Bikeshed's own address after `#`, which the server never sees ([ADR 0035](adr/0035-a-place-in-a-document-has-an-address.md), `app/src/viewer/target.ts`). It is never the document's own `#…`: a deck's script keeps that inside the frame, in a format of its own, and nothing reads it (§6d).

| Target | Form | Path |
|---|---|---|
| A section or slide its author gave an id | `#<id>`, percent-encoded, found by `getElementById`, never by a selector | the one being read |
| A slide with no id | `#slide=<n>`, from 1, in reading order | the one being read |
| A comment thread | `#comment=<thread>` | always `/d/<id>/<the thread's version>` |

`?k=` stays before the `#`. The reserved forms win over an author's id spelled the same way, a malformed one names nothing, and an id spelled like one is never linked by. A thread's link names its version because threads belong to it (§6), and `/d/<id>/<head>` reads as the current version, so the link works while that version is the head and after.

- **A link lands once per arrival:** a page load, or the router moving to an address the viewer did not write — Back, Forward, an address edited by hand. A redraw, a peer's update and a frame reload never move the reader again. A slide or section waits until the deck has measured the document, a thread until its version's threads have answered.
  - A section: its slide, on a paged deck, then the section at the top of the view, at once, as a browser goes to `#id`.
  - A slide: shown as the rail shows it.
  - A thread: selected, the comments opened, on a phone the Comments pane; selecting it then takes the reader to its slide and passage (§6), a resolved one included, which the panel shows though resolved threads are hidden.
  - A slide number past the end, or an id this version lacks: the document as usual, nothing said. A thread this version lacks says it is not on this version. A reader who cannot see threads is told why: signed out, with Sign in, which comes back to the same address; a folder's link, which shows no comments; anybody else the rules refuse.
- **On a paged deck the address follows the slide**, so copying the address bar shares it: the slide's own id when it has one that finds it again, else `#slide=<n>`. The address is replaced, never pushed, with the router's own `history.state` kept, so Back still leaves the document and the router still knows where it is. It changes only when the slide changes, never because the address names somewhere else, so a link's own target stays until the reader moves; not for a slide passed on the way to a link's slide; and not when the address already names the new slide, a thread on it or an element on it included. A frame that loads again shows a deck's first slide, so a paged deck is put back on the slide in the address, unless the reader is following someone (§16). A document without pages keeps whatever address it was opened with: following the scroll would rewrite it on every move, and most documents have few ids to name.
- **Copy link is offered where a link is made.** On every thread card, archived versions included. In the selection controls, for any reader, alone where they may not comment: the nearest element around the start of the selection with an id that finds it again, passing over our own nodes, or on a paged deck the slide when nothing inside it has one, and never an element around the whole deck; not offered when there is neither. As "Copy link to this slide" in a deck's menu. A copy builds on the reader's own address, its path and `?k=`, and nothing else of the query; it adds no key, version or access the reader's address did not carry, except a thread's version. A refused clipboard says so and shows the link.
- **Others hand out the same links.** The comment email links to its thread (§14), and the agent tools give every thread its `url` (§19).

A link describes what its copier saw. An editor reading a draft links the draft's slides; a slide with an id is linked by it, so only an unnamed one can move. A link preview shows the document, never the slide or the comment (§17 "Link previews").

---

## 7. Web app structure

```
app/src/
  main.tsx App.tsx
  brand/{tokens.ts,dom.ts,fonts.ts,Wordmark.tsx,Mark.tsx}
  styles/*.css                      (14 imported by index.css, @layer tokens,base,primitives,layout,feature; embed.css is the embed page's own)
  generated/policy.ts               (GENERATED)
  config.ts firebase.ts auth.tsx analytics.ts
  firestore.ts access.ts folders.ts teams.ts upload.ts edit.ts trust.ts
  presence.ts stats.ts tokens.ts visibility.ts marking.ts people.ts profiles.ts
  annotation/{anchor.ts,highlighter.ts,Sidebar.tsx}
  wysiwyg/{EditToolbar.tsx,placeholders.ts}
  export/{labels.ts,html.ts,pdf.ts,image.ts}
  viewer/{useDocFrame.ts,useAnnotationLayer.ts,useInlineEditor.ts,...}
  embed/{main.ts,embed.ts,embed.css}  (the embed page's own entry, app/embed.html; never imports the app)
  workspace/{tree.ts,prefs.ts}
  viewer/explorer.tsx               (the explorer's shell, above the keyed viewer, §13)
  pages/{DocList.tsx,DocViewer.tsx,SharedFolder.tsx,SignUp.tsx,Account.tsx,Legal.tsx,Landing.tsx}
  components/*.tsx
  hooks/{breakpoints.ts,useMediaQuery.ts}
```

**Accessibility is a hard requirement:** visible focus indicators, targets ≥44×44 CSS pixels on coarse pointers, colour is never the sole signal, `prefers-reduced-motion` honoured, WCAG AA contrast. A checkbox or radio may use its associated label as its hit area; inline links within prose retain their inline-target exception. Keyboard focus uses `:focus-visible`; when the browser focuses an iframe document without matching a focus pseudo-class on its host, the app reflects that focus with the same ring on the app-owned iframe. This indicator never decorates the authored document. On a touch screen a finger in the document focuses the frame too, so there only a Tab draws it. Dialogs contain Tab focus even when a focused control is disabled or removed, and restore their opener when closed. Reduced motion applies to every app-driven scroll, including review navigation and the slide rail. Presence mode shapes remain visibly painted in forced colours. Brand chrome only — **never restyle embedded document content.**

**On a touch screen the selection controls dock at the bottom.** A phone draws its own Copy/Share menu just above a selection, which is where Comment and Suggest edit float on a fine pointer, and covers them. Where `(pointer: coarse)` matches, they are a bar fixed to the bottom of the screen, 16px from each side and clear of the home indicator, and the suggestion form opens as a sheet at the top of the screen, because iOS draws its keyboard over the page without moving anything, and a form anchored to the bottom would open behind it. Both lie above the consent card. In one column, a tapped highlight's thread and the Comments tab both open the comments pane, which clears the selection, because iOS goes on drawing it and its handles over the pane once the frame is hidden.

**A text field is 16 CSS px on a touch screen.** Below that iOS zooms the whole page when one takes focus, and leaves it zoomed. The rule sits beside the tap floor in `base.css`, important for the same reason, and the larger verification code field is exempt. Pinch zoom is never blocked.

**The header names you as everyone else sees you.** Beside Account and Sign out, the signed-in person is a chip with their dot and short name, "Pavel S", and their address as its tooltip (§16 "Names").

**On a phone the header is the wordmark and one menu.** At 600 px and below your name, Account, Docs and Sign out need more room than there is, so they fold behind one button (`AccountMenu`), whose headings are your name and, because a phone has no pointer for the chip's tooltip, your address. A signed-out visitor finds Docs and Sign in there, and Sign in comes back to the same place through `next`.

**On a phone the bars above a document are two rows.** At 600 px and below, or on a phone on its side (`(max-height: 500px) and (pointer: coarse)`, `CONDENSED_QUERY`), the app header folds into the toolbar, whose first row holds the explorer's toggle (§13 "The explorer"), the mark, the document's title and that one menu, and whose second holds Document/Comments and what fits beside it. On its side, where Safari leaves under 300 px of height, it is one row.

| Width | A document | A deck |
|---|---|---|
| Under 360 px | Edit, Share or Fork, More | Slides, Present, More |
| 360 px and up | Edit, Share or Fork, Present, More | Slides, Present, Share or Fork, More |

Whatever has no slot is in the ⋮ menu, with the version and length as its heading, All slides, and an expiry with time left in it. An expiry in its last week, or past, stays in the first row as a coloured clock with its words in its accessible name. The trail back to the folder is in the first row's menu. Scripts blocked leaves the toolbar for the banner that says the same thing in words on the same condition. Someone else in the document adds a third row for as long as they stay (§16). The editor is unchanged: it keeps the app header and its own toolbar.

**While a reader scrolls down those bars leave.** They leave after 48 px down and return after 24 px up, and within 8 px of the top they are always there. The rows leave the viewer's grid, so the frame really grows; laying them over a full-height frame instead would hide the bottom of a document that scrolls an inner element for good, because such a document never reports a scroll. Measured in iOS Safari, a flick keeps its momentum across the resize. `useChromeAutoHide` reads the frame's scroll, size and selection, and writes only an attribute on the parent's `.viewer`.

| State | What the bars do |
|---|---|
| A document too short to scroll them back; a deck; editing; the comments pane; presenting; a dialog; the suggestion form; a comment being created; a frame that failed to load | stay |
| Content that moves with the frame's height: more than one screen's worth of sections in `vh`, measured once when the document opens, inside one task so nothing is painted | stay, for that load, because a paragraph would jump |
| An active selection; following a peer; the first second after a document opens or the state around it changes | hold still in either direction |
| Focus inside them, as an open menu or a Tab gives them | return, with no script |
| A new banner | return, once |

`viewport-fit=cover` stays out. On its side Safari insets the page itself and `env(safe-area-inset-bottom)` still reports the home indicator, so the only thing it would buy is a cosmetic full bleed, at the price of about twenty inset rules, and it would make the layout width wider than the 860 px tier.


---

## 8. Functions ownership

```
functions/src/
  health.json                          operational marker contract
  reserved-addresses.json              names no document may move to: the /docs shortcuts and the built-in catalogue (§4)
  index.ts                 all exports (§2), each re-exported from endpoints/
  endpoints/runtime.ts     global options, the option sets, db, bucket, now, refusal
  endpoints/{session,content,sharing,editing,workspace,design,template,reading,verification,account,discovery,triggers,agents,github}.ts
  config.ts                bucket, region, limits, secrets
  generated/{policy,skills}.ts  GENERATED
  lib/{address,auth,acl,access,management,trash,expire,purge,purgecode,audience,events,changefeed,folders,hash,bundle,presence,actor,publicdoc,linkgrant,reach,teams,tokens,decider}.ts
  lib/{head,html,htmltext,http,health,marking,thumbs,shell,embed,sitemap,scriptlock,transaction-receipts,mcp-transport,files,medialink,staging,zipstream}.ts
  lib/{versions,latest,publish,draft,causal,storage,blobs,writeAuthority,review,fork,rename,suggestions,accept,apply,quote,threads}.ts

  lib/accountmove.ts
  lib/{prolog,draftcontent,sizedcache}.ts
  lib/github/{flag,ids,kicks,marker,client,gitsha,names,layout,tree,outbound,message,send,webhook,connect,lease,reconcile,mappings}.ts
  lib/{credentials,instructions,agentsRule,conventions,templates,catalogue,recent-designs,platform,describe,brief}.ts
  lib/markdown/{reading,source,budget,worker,stored,render,frontmatter,serialize,splice,slug,theme}.ts
  lib/design/{load,types,vocabulary,fonts,fetches,rules,voice,effects,graphics,specimen,facets,compile,preview,preview-scenes,previews,sourcefile,bundle,apply,restyle}.ts
  email/{send,notify}.ts
  email/templates/*.tsx
  mcp/{server,tools,management,skills}.ts
  mcp/tools/{shared,documents,suggestions,folders,feedback}.ts
  oauth/{routes,metadata,clients,redirect,fetch,consent,grants,token,assertion,managed}.ts
```

- `endpoints/*.ts` — the handlers, one module per area, each the glue between a request and `lib/`; `index.ts` only re-exports them, so its export names stay the deployed function names. `endpoints/runtime.ts` calls `setGlobalOptions` and holds `MAILING`, `PLAIN`, `WARM`, `MINTING` (a 300 s timeout, for `createDoc` and `downloadBundle`, whose work on large media may outlast Hosting's 60 s), `READS_PAGES` (1 GiB, for `docMarkdown` and `mcp`, which make Markdown readings) and `SAVES_DRAFTS` (1 GiB, for `saveDraft`, which splices a Markdown save into its base), and every module defines its functions with an option set from there, so the global options are in force before any function is defined: `onRequest` reads them at the call, not at deploy, and `functions/test/wiring.test.js` pins it.
- `mcp/tools.ts` — the tool table in the order `tools/list` gives it: `MANAGEMENT_TOOLS`, then the four arrays under `mcp/tools/`, each tool's definition moved there as it was. `mcp/tools/shared.ts` holds the limits, `ToolContext` and `ToolDefinition`, and the reads several tools make alike; `mcp/tools.ts` re-exports what it always exported, so its importers are unchanged.
- `mcp/server.ts` — both protocol revisions on one endpoint (§19), chosen per request; `mcp/skills.ts` the skills it serves as resources, stamped and hashed from `generated/skills.ts`, which `tools/build-agents.mjs` writes.
- `lib/auth.ts` — the §1 gate over a decoded token, an ID token, a session cookie, or a personal access token.
- `lib/decider.ts` — the account deciding on one of our own pages, the consent page (§23) and `POST /github` (§27): an ID token sent from our own origin, never the session cookie or a personal access token.
- `lib/acl.ts` — `readBasis`, `canRead`, `isDocEditor`, `canEdit`, `canManageSharing`, and the folder equivalents. **`acl.ts canRead()` MUST mirror `firestore.rules` `canRead()`** for a caller with an account; they are tested on both sides. `tokenMatches` is the only place a link token is compared, and a wiring test holds it there; `keyMatchesHash` is the only place a folder's key is, against the hash its `reach` stores. `readAccess` adds a folder's reach to `readBasis`, for read paths only (§17). `isFrozen` is expired or in the Trash, the one question every read and write path asks (`frozenForReader` for reads, which leaves the owner in; `frozenWrite` for the 409 a write answers, which names the Trash before the expiry), and `isTrashed` is what the rules mirror as `isTrashed(d)` (§4 "The Trash"). `isPurged` is a tombstone, which no path may write to merely because it exists (§4 "Deleted forever").
- `lib/trash.ts` — moving a document or a folder to the Trash and back: who may, the batch a folder shares with everything it takes, and where Restore puts each item (§4 "The Trash").
- `lib/expire.ts` — the hourly job that makes a document or folder private when its date passes, clears the date and records it once (§17 "Expiry", ADR 0029).
- `lib/purge.ts` — deleting forever: the tombstone, what an early purge and the daily job each take, and what goes to an owner's root instead (§4 "Deleted forever"). `lib/purgecode.ts` is the emailed code that confirms an early one: for one thing, once, kept where no client can read it.
- `lib/linkgrant.ts` — reading and recording link grants (§17).
- `lib/writeAuthority.ts` — transaction-local expiry, the Trash and edit permission, including a current link grant read, before uploaded content becomes the selected draft or version (§17).

- `lib/github/` — GitHub sync (§27): `flag.ts`, who may use it and whether the deployment is configured; `ids.ts`, the hashed record ids; `marker.ts`, the marker, how a move carries it, and walking a tree in chunks; `kicks.ts`, the kick; `client.ts`, every request to GitHub, reads and writes, as the App and as the person, through a transport tests replace; `gitsha.ts`, the name git gives a file's bytes, and whether they are text; `names.ts`, a document's file name, seeded once from its title, and the folder and file names that work on every computer; `layout.ts`, where a version's files go in the repository, as a file or a directory, and which are never sent; `tree.ts`, a synced tree as a pass reads it to send, each folder's directory and the folders whose names a clone can't hold; `outbound.ts`, what a pass sends to GitHub, decided from what Bikeshed holds, what was last agreed and what GitHub holds without ever overwriting a file there, and how each synced item stands; `message.ts`, a commit's subject and the line naming each document and its person; `send.ts`, sending a pass's changes as one commit the App makes, the write-ahead record, and each item's status; `webhook.ts`, a delivery's signature; `connect.ts`, a flow from `start` to `connect`; `lease.ts`, the lease a pass holds on its connection, and whether it still holds it; `reconcile.ts`, the pass and its pauses; `mappings.ts`, the ops that manage a connection.
- `lib/accountmove.ts` — believing Google's word for an account's new address, and the job that moves the account and everything naming its old address (§14 "An address Google renames"). `lib/rename.ts` is the other kind of rename: a document's title.
- `lib/reach.ts` — the Firestore half of a folder's reach: the folder a read path loads only after the document's own basis said no, and the one level of a folder a stranger holding its link is shown (§13, §17).
- `lib/hash.ts` — the §9.1 framings, v1 over the bytes and v2 over the file list, byte-identical to `scripts/lib/hash.mjs`.
- `lib/storage.ts` — where a version's files are, in either layout (§4): `versionObjectKey` for one path, `versionFiles` for all of them, and `blobKey` for a stored file. The only module that turns a version into a prefix; `wiring.test.js` holds every reader to it. `scripts/lib/stored.mjs` is its ESM side for the operator scripts.
- `lib/files.ts` — a page's files: the types an agent's `files` take and decoding them, where a loose file lands (`resolveLoose`), and which files are played rather than streamed (`isStreamedMedia`) (§24).
- `lib/medialink.ts` — the ten-minute signed link a video, a recording or a large download is handed over by, through an injectable signer that the emulator does without (§24, ADR 0037).
- `lib/staging.ts` — large media sent straight to Storage (§24, ADR 0038): what a session may be for, opening one on the caller's own `staging/{uid}/{uuid}`, and checking and hashing each staged upload at its pinned generation before it is copied into the document's stored files.
- `lib/zipstream.ts` — a large version's download: one stored zip written into Storage with each file's CRC read first, never held whole, and its name by content hash (§2 `GET /download`).
- `lib/blobs.ts` — a new version's file list and the files it stores: hashing what it brings, storing each file once, carrying the base's by name, comparing with the head in the head's framing, the `{ changed, unchanged, removed }` counts a mint answers with, and the check against a running withdrawal.
- `lib/head.ts` — what a document's own `<head>` and first words say about it (§17 "Link previews"): an `indexOf`-driven scanner over the entry's first 256 KiB, linear on adversarial input, with no HTML parser (the only one in `functions/` is the DOM inside turndown, which builds a whole tree).
- `lib/markdown/reading.ts` — the Markdown reading an agent gets of an HTML document, and the front matter that says it is one (§19 "Reading a document", ADR 0030): a linear strip of scripts, stylesheets, comments and `data:` values, then turndown with rules of its own that keep no HTML and escape nothing.
- `lib/markdown/source.ts` — a Markdown document's own Markdown as `/d/<id>.md` answers it, the front matter on top, and `opensWithOwnFrontMatter`, which `update_document` refuses (§19 "Reading a document", ADR 0042). Apart from `reading.ts` because that file names every kept reading (ADR 0033).
- `lib/draftcontent.ts` and `lib/prolog.ts` — what a draft save stores (§11): a Markdown page laid over its base version's source by `spliceMarkdown`, an HTML page's own prolog and tail put back around the editor's `<html>` element, and today's save when the base cannot be read, with one warning naming why for every save that did not keep its base.
- `lib/sizedcache.ts` — what a draft save keeps of the base versions it has read (§11): a cache bounded by the characters it holds, the least recently used going first, and never an entry over its own limit.
- `lib/markdown/budget.ts` — a reading made within a time and memory budget (§19 "Reading a document", ADR 0034): each attempt in a fresh worker with a deadline and a 512 MiB heap, on a ladder of 8M, 2M and 250K characters within 20, 12 and 8 s, every outcome a reading, and `oneAtATime`, which lets one conversion run per instance.
- `lib/markdown/worker.ts` — the worker one reading is made in (ADR 0034): it strips the page, says how long it is and what was left out before parsing anything, then converts at the limit it was given.
- `lib/markdown/stored.ts` — a version's reading, made once for its bytes and kept beside the version under `docs/{docId}/readings/{versionId}/` (§19 "Reading a document", ADR 0033): named by the version's `contentHash`, what names its bytes in Storage (its prefix, or the document's stored files), the entry, the origin, the key and a fingerprint of the rules, read only after the gate, written create-only and never at the cost of the request.
- `lib/design/load.ts` — the one import of `@google/design.md` (§25, ADR 0044), made on first use, so only the paths that handle a design load it; `wiring.test.js` fails if a cold start resolves it. `lib/design/types.ts` is the part of its model Bikeshed reads, declared here because the functions resolve modules the CommonJS way and cannot see its `./linter` export.
- `lib/design/compile.ts` — a DESIGN.md read and linted by the library, with Bikeshed's rules (`lib/design/rules.ts`: `bikeshed/external-url`, `bikeshed/font-not-shipped`, `bikeshed/vocabulary-contrast`) in its own runner, its `@`-references checked against the design's files and never the disk, and compiled into `_design/design.css` and `_design/fonts/` (§25, ADR 0044). `lib/design/vocabulary.ts` is the fixed set of custom properties every design defines and how each is derived from what a DESIGN.md says; every value is validated against its type before it can reach CSS. `lib/design/fonts.ts` reads a design's `@font-face` rules strictly and writes them out again from their parts. `lib/design/fetches.ts` is what would make a reader's browser fetch from another site. `lib/design/voice.ts` reads a VOICE.md's front matter, loading `yaml` only there. `lib/design/effects.ts` reads a design's `effects.css` by a small hand-written grammar and writes each declaration again from its checked tokens (`bikeshed/effects`); `lib/design/graphics.ts` finds a design's logo and checks every graphic it uses before it is copied to `_design/graphics/` (`bikeshed/graphics`). `lib/design/specimen.ts` reads a design's `specimen.json`, the words its page shows documents saying. `lib/design/facets.ts` derives what a picker filters a design by (ground, hue, type, energy) and its purpose, from its tokens and blocks. `lib/design/preview.ts` is the page a design opens on: a header, eight tabs and a panel for each, the first a poster of the design, which is its cover, with its colours, type and voice in plain words, then a landing page, a dashboard, a phone app, posts and ads, an email and printed documents made in it (`lib/design/preview-scenes.ts`), and last its tokens, checks and prose. Every control answers hover, press and focus, and tooltips name what an icon, a bar or a colour is. It is written from the compiled design, its prose rendered with raw HTML shown as text, so it runs nothing.
- `lib/design/apply.ts` — how a design reaches a document (§25): reading one the caller may apply, a folder's design and its inheritance, the precedence a new document's design is chosen by, laying a design's files into a bundle, and the server-only `bindings/{docId}` record. `lib/design/restyle.ts` puts a design on a new document and restyles an existing one: a new version with only its `_design/` files changed, held by the review as an in-app commit is.
- `lib/design/previews.ts` — what is shown and never stored (§25): a document's current version wearing a design it does not wear yet, rendered as a restyle would render it, and a design system's page with one source file edited and not saved, compiled as a save would compile it.
- `lib/design/sourcefile.ts` — `DESIGN.md`, `VOICE.md` and `AGENTS.md` as the page the editor edits and back (§25, §26): front matter shown as a fenced YAML block, and a part the edit left alone kept as written.
- `lib/brief.ts` — what an item's `.md` address tells an agent ahead of its text (§26): a template's brief, how to wear a design, and any item's instructions for agents.
- `lib/address.ts`: the boundary resolver (`resolveDoc`, `resolveDocById`, `resolveDocWith`), `DocId`, `docRef` and `publicRef`, the address a link names (`addressOf`, `docUrl`), and changing, retiring and checking addresses against the claim and the registry (§4, ADR 0048). `reserved-addresses.json` is the names no document may move to.
- `lib/templates.ts` — using a template (§26): reading one the caller may use, the working part of its `AGENTS.md` as the new document's, a page retitled with no description or preview tags, a document made with content in one call or a copy its owner fills at version 0, and that copy's first publish as version 1. `lib/catalogue.ts` is what a person can start from: their templates and design systems, those shared with them, those used before, and what the platform folders hold, with the Markdown that `/templates.md` answers, and one list paged for a picker. `lib/recent-designs.ts` is Recent, the designs a person applied last. `lib/platform.ts` is the platform folders themselves (ADR 0046): what makes a root one, the tree listed to whoever it opens to, and the one power over them a superadmin has beyond their grants. `lib/describe.ts` is what a version says it is, taken from its page while the page is in hand.
- `lib/instructions.ts` — a document's `AGENTS.md`, read ahead of its content, and a template's two parts of it: each by its tag, or by the heading a template written before the tags used, and what a template made since is told when one is missing (§26); `lib/agentsRule.ts` is the one paragraph about it that every agent-facing surface states word for word (§19); `lib/conventions.ts` holds three more that agent-facing texts state word for word, how a page carries its files, how speaker notes are written, with the markup that counts as a note, that a design system or template is portable, and how a template writes its placeholders (§6, §25, §26); `lib/credentials.ts` is what in an `AGENTS.md` looks like a credential, by shape, so the version is refused before anyone can read it.
- `lib/html.ts` — escaping for markup the functions emit into the app shell; separate from the Markdown renderer's escaper, whose bytes are part of the content hash.
- `lib/scriptlock.ts` — whether a document's own script may run in a response: the lock every scriptable content and draft response carries, the run variant that alone can lift it, and who may trust a document for everyone (§2, §6c; ADR 0021).
- `lib/shell.ts` — the `docShell` decision, the page composed from it, the splice into the shell template, and the runtime fetch of the shell from Hosting; the handler in `endpoints/discovery.ts` is glue.
- `lib/embed.ts` — the embed page `docShell` serves at `/embed/**`: the frame and link spliced into its template, and the one neutral refusal (§2 `GET /embed/…`).
- `lib/sitemap.ts` — what `/sitemap.xml` says, given the public documents the handler read.
- Bucket name: `BIKESHED_BUCKET` → `config/deploy.json` → `${projectId}-content`. **The Firebase default bucket is never assumed** (§14 of the risk register: `${projectId}.appspot.com` is wrong for post-2024 projects and `.firebasestorage.app` is wrong for pre-2024 ones).
- Never leak whether a document exists to a caller who may not read it: 401/404 before 403 on read-only byte paths (§1.4b).

---

## 9. Scripts ownership and the content-hash framing

`scripts/` is Node ESM using `node:util parseArgs` and `firebase-admin`. Admin is initialized **lazily**, so every `--dry-run` path runs without credentials. Project id from `--project`, `GCLOUD_PROJECT`, or `.firebaserc`. Publishing, access, withdrawal and teardown await their owned Admin app's cleanup on success or failure; the realtime connection must not keep a completed command alive. A dry run initializes no client and its cleanup is a no-op.

Scripts: `setup.mjs`, `teardown.mjs`, `publish.mjs` (with `--from <content folder>` for a catalogue item: a design system compiled as the server compiles one, a template wearing its default design's compiled files with its binding, and `kind` from its manifest; `--folder` files a new document in a folder, §26), `publish-catalogue.mjs` (finds or makes the platform folders, a Built in root in Templates and in Design systems with a folder per category, and publishes every design system, then every template, under `content/<space>/<category>/` into them; §26 "Built in"), `set-access.mjs`, `delete-version.mjs`, `reconcile-visibility.mjs` (removes `public/{docId}` rows and `editAccess/{docId}/*` keys a document's visibility no longer earns; §17), `summarize-documents.mjs` (marks each current version not yet counted or summarized, so the version trigger catches it up; §4). Shared helpers in `scripts/lib/`: `args`, `content-bucket`, `email`, `firebase`, `hash`, `media`, `membership`, `operator-writes`, `platform-tree`, `stored`, `withdraw-version`, `transaction-receipts`, `endpoints`.

`setup.mjs` gives the content bucket a lifecycle rule that deletes `staging/` and `downloads/` a day after each object is made (§4, §24, `scripts/lib/content-bucket.mjs`). A bucket's lifecycle is replaced whole by an update, so the step reads the bucket's rules, adds ours once, writes, and reads the result back, keeping every rule the bucket had; nothing is ever added for `docs/`, where a storage-class change would turn each server-side copy into a rewrite that drops its precondition. A dry run prints the commands and runs none. A deployment set up before this has no such rule until `setup.mjs` runs again.

These are **operator** tools — distinct from the end-user `bikeshed` CLI (§19). They authenticate with the Admin SDK and require `--account` explicitly on every real run; the CLI authenticates with a personal access token over HTTPS.

Operator access deltas use the same transaction boundary as endpoints: the current document, parent and team inputs are read together before grants and membership are written. `set-access` awaits the presence and editing mirror refresh attempt before completing, for both grants and removals; the delivery limitation in §16 still applies. Local verification on a healthy configured transport exercises the actual operator command and the grantee's content, presence and live-log access after each transition. A mutation keeps a bounded operation receipt (§17) on the document until its native transaction resolves, so an acknowledgement retry cannot replay an old grant over a later revocation. Read-only listing creates no receipt or other write. The operator and Functions receipt helpers share golden behavior for deadlines, pruning and independent cleanup.

Operator publishing stores each file once, create-only, skipping the ones the document already stores (§4), then selects and creates a version listing them in a Firestore transaction. A content hash matching the current version, in the framing that version was minted with, returns that version; restoring an older version's bytes creates a new version, preserving history; a different publish from a base that advanced during upload refuses and must be rerun, and so does one naming a file a withdrawal is deleting. Current sharing is preserved during version selection. Files stored by an unselected attempt stay, unnamed, and a rerun reuses them. A transaction retry after a lost acknowledgement recognizes the operator's own `attempt` and retains the successful replacement receipt; it does not turn that replacement into a duplicate that skips cleanup. A withdrawal records its captured retirement result in a bounded operation receipt on the document, so a later publication changing the head and epoch cannot erase that proof. Acknowledging either completed operation does not repeat its writes, repoint a later head or erase a later draft.

An operator replacement also advances `liveEpoch` and clears the current draft in that transaction. Its return value captures the retired epoch and exact draft prefix from the successful transaction attempt. Public replacements atomically refresh the existing projection's version, epoch and source/bundle metadata while preserving its bounded marking policy; a missing public projection refuses before any write. After the access mirror is refreshed, cleanup removes only the captured epoch and draft prefix. A legacy `initial` retirement additionally removes captured flat string entries, preserving every nested epoch map. A newer save or session cannot be swept up by this cleanup. A duplicate publish leaves its draft and epoch untouched, and an uncertain transaction result retains all candidate bytes.

Version withdrawal resolves exact version and draft prefixes from captured metadata (with legacy-path fallbacks) before deleting bytes. The repoint transaction checks that the current version, doomed version bytes (its prefix, or its `attempt`) and draft have not changed, and that the retained version still exists. It refuses to delete a prefix referenced by a retained version. For a version that lists its files, the same transaction reads every other version, keeps every stored file one of them names, and marks the rest `withdrawing` (§4) before anything is deleted; the script then deletes exactly those and clears the mark. Its dry run lists what it would delete, with the paths that name it, and what it keeps, with the versions that share it. It also deletes the version's built download, `downloads/{docId}/{contentHash}.zip`, unless another version has the same content hash. The same transaction updates the existing public projection's version, live epoch, entry, format, source/bundle metadata and publish time, or removes a stale projection for a private/unlisted document. A public document with a missing projection must be repaired before destructive withdrawal. This keeps anonymous readers on the retained version and prevents deletion of a newer draft created after the preview.


`publish.mjs` is exempt from the pending-suggestion gate (§6a): Admin credentials bypass every endpoint and rule, so a refusal there would be advice, not a boundary. It prints how many pending suggestions it leaves behind on the version it replaces instead of saying nothing.

### 9.1 The content hash (normative byte layout)

`contentHash` is a sha256 over a version's files, in one of two framings. Two independent implementations exist — `scripts/lib/hash.mjs` (ESM) and `functions/src/lib/hash.ts` (CommonJS) — because the two runtimes cannot share a module. They MUST agree byte for byte, or CLI-published and in-app-committed versions stop deduplicating and idempotency silently dies.

In both, files are sorted ascending by POSIX relative path, compared as UTF-16 code units: JavaScript's `<`, which both implementations use. That is not UTF-8 byte order for a path holding a character outside the Basic Multilingual Plane, and a golden vector pins the difference.

**v2, over the file list**, is every version minted since files are stored once (§4), recorded as `hashVersion: 2`. It hashes what the record lists, so minting reads no file it carries over:

```
update(utf8("bikeshed-bundle-v2") || 0x00)
for each file:
    frame := UInt32BE(byteLength(relpath, "utf8")) || UInt32BE(byteLength(data))
    update(frame); update(utf8(relpath)); update(sha256(data))      # 32 raw bytes
digest hex
```

Each file's SHA-256 is the deployment's own: computed from the bytes it was sent, or for a large file sent through a session (§24) from the staged object it reads once at a pinned generation, never taken from a client. A `have=<path>:<sha256>` names a hash only when the document already stores that object, and its size is read from Storage. A file's size fits the frame's 32 bits: 200 MB is the most any file may be.

**v1, over the bytes**, is every version minted before that, which keep it:

```
for each file:
    frame := UInt32BE(byteLength(relpath, "utf8")) || UInt32BE(byteLength(data))
    update(frame); update(utf8(relpath)); update(data)
digest hex
```

The length-prefixed framing is what guarantees no two distinct `(relpath, bytes)` sequences can collide — including the trailing-space filename case that naive concatenation gets wrong; v2's fixed-width digest keeps it so, and its leading tag means no v2 hash is ever a v1 hash of other bytes. "Identical bytes mint no version" compares a new version with the head in the head's own framing.

Both implementations are asserted against **shared golden-vector fixtures** (`functions/test/fixtures/hash-vectors.json`, `hash-vectors-v2.json`), not against each other; v2's expected values come from an implementation outside this repository. A port-vs-port comparison drifts together; a fixture does not.

---

## 10. Brand tokens

Twelve semantic tokens on `:root`, defined once in `app/src/styles/tokens.css` and mirrored in `app/src/brand/tokens.ts`:

```
--color-bg --color-surface --color-line
--color-ink --color-ink-muted
--color-accent --color-on-accent
--color-focus --color-success --color-warn --color-danger
--color-annotation
```

**No brand-named tokens.** A token called `--teal` cannot be re-themed without a rename, and every consumer then encodes a colour rather than a role.

`--color-focus` appears **nowhere** but a focus indicator: `:focus-visible` or the app-owned iframe indicator described in §7. The ring is the only colour of its kind on the page. Shadows are tinted with the ink RGB, never neutral black.

Typography is **one self-hosted variable font**. No font CDN: this product holds documents people mark confidential, and a CDN tells a third party the viewer's IP, user agent and referer on every page load. `app/src/brand/fonts.ts` exports one `FONT_FACE_CSS` used by both the stylesheet and the iframe injector.

### 10.1 DOM namespace

All app-injected DOM uses the `bshd-` prefix, defined **once** in `app/src/brand/dom.ts`, which also exports `OWN_MARKERS` and `isOwnMarker(el)`.

This is a correctness constraint, not a cosmetic one: `serializeCleanHtml` *deletes* every `[data-bshd]` node it finds, so a namespace collision with an uploaded bundle would be silent data loss. The serializer removes a `[data-bshd]` node only when its VALUE is one we write.

---

## 11. Markdown documents

The editor offers only format-independent controls while the selected version's format is loading. Presentation controls enable only for confirmed HTML; old version responses cannot change the selected version's entry or format.

`.md` is a first-class source format: uploadable, WYSIWYG-editable, versioned, annotated, exported and counted exactly like an HTML bundle.

**Markdown compiles to an HTML bundle at write time, server-side, exactly once per version. The client never renders Markdown.** Every other invariant survives untouched, and there is no dual-implementation drift risk because there is only one implementation running in one place.

**A Markdown document that carries `_design/design.css` wears its design** (§25): its page links the stylesheet by a path relative to the page, so a download keeps it, and its theme is `MARKDOWN_DESIGN_THEME_CSS`, the default theme restated through the vocabulary, each value falling back to the default's. It also wears the design's effects (the title's display case and brand rule, a quotation as a raised panel, the ornament as a rule, a table's header in the surface gradient, sections coming in with the design's motion on screen) and prints as the built-in templates do: `@page { size: letter; margin: 0 }` with the body's padding as the margin, repeated on every page by `box-decoration-break: clone`, the type the design's own in points, quotations and table rows whole, and a long table or code block breaking where the page does, a table's header on each page. Every path that renders Markdown asks the version's file list, so the upload, the draft, an accepted suggestion and the operator script render alike (`markdownDesign` in `lib/draft.ts`). Without the file, a page's bytes are exactly what they always were. The body is the same either way, and the serializer drops the link with the rest of the head, so a design never reaches the Markdown.

### At rest

```
docs/{docId}/{vN}/index.md      authored source, canonical
docs/{docId}/{vN}/index.html    compiled entry, what the iframe loads
```

`DocVersion` gains `format: "html" | "markdown"`, `sourceEntry?`, and `rendererVersion`. `entry` still points at the HTML, so `contentProxy`, `downloadBundle`, export and every ACL path are unchanged code.

Both files sit inside the hashed bundle, so §9 idempotency is preserved exactly. The corollary: **a renderer upgrade changes the rendered bytes and therefore mints a new version.** That is correct — the rendering is part of the artifact — and `rendererVersion` makes it auditable. The renderer is pinned to an exact version; a bump is a documented migration in this section.

### Rendering

CommonMark + GFM via `markdown-it`, no nondeterministic plugins. Output is a self-contained HTML document with an embedded stylesheet and **zero external URLs**.

- **Section wrapping.** Each heading and its subordinate content is wrapped in `<section id="<slug>">` using GitHub-style slugs (lowercased, non-alphanumerics → `-`, deduped `-1`/`-2`). Anchors scope to the nearest `id`-bearing ancestor, so a flat heading stream would scope every highlight to `<body>`. This is not cosmetic: it is what makes annotations survive edits.
- **Raw HTML flows through the existing trust model.** Rendered output keeps raw HTML including `<script>`, and the document obeys §6c unchanged. One concept, not two.

The document stylesheet is **separate from the app's design tokens and must stay that way.** Chrome tokens never restyle document content.

### Editing

The editor still edits the rendered DOM via `execCommand`. Two changes:

- **The palette is constrained to what Markdown can express.** Font family, font size, text colour, highlight colour and both alignment controls are **disabled with a tooltip explaining why**, never silently dropped. A control that appears to work and then loses your formatting is worse than one that is visibly unavailable.
- **Save converts DOM → Markdown server-side** (`turndown` + `turndown-plugin-gfm`). Converting in the function keeps it to one implementation and keeps the app's dependency budget at seven.

**A save changes only what was edited** ([ADR 0052](adr/0052-a-save-changes-only-what-was-edited.md)). A browser save of a Markdown document is laid over the base version's source block by block: a block the editor did not change keeps its exact source lines, a reference definition between blocks stays where it stood, and an untouched page saves the base byte for byte. The result is accepted only if reading it back gives exactly what the whole-file conversion of the same edit would give; otherwise, or when the base or the edit is over 1,000,000 characters, or the differing middle is over 25,000,000 pairs of blocks, or the splice throws, the save is the whole-file conversion, written under the base's front matter and in its line ending. When the base cannot be read, because Storage has no such object or the read fails, there is no front matter to keep, and the save is the whole-file conversion of the edit alone. A list is one block, so an edit to one item rewrites that list.

A save that does not keep its base logs one warning with the document and version ids, the format and a reason, never any content: `fallback-oversize`, `fallback-refused`, `fallback-block-pairs`, `base-missing`, `base-error` or `splice-threw`. A clean save logs nothing, because the editor saves every second while someone types. What a save reads of a base version is kept per function instance within 8,000,000 characters, the least recently used going first, never a text over 1,000,000; what the splice works out about a Markdown base is kept the same way, by document, version and file, up to 1,500,000 characters an entry. `saveDraft` runs with 1 GiB for the splice (`SAVES_DRAFTS`). An HTML save reads only the first and last 64 KiB of its base, or the whole page at 128 KiB or less.

- **Front matter** is a YAML block between `---` lines, or a TOML block between `+++` lines, at the very start of the file (after an optional byte order mark), whose first line is not blank and whose every other non-blank line is a `key: value` or `key = value`, an indented continuation, a `- item`, a `#` comment or a TOML `[table]` header. A document that opens with a rule is therefore not front matter, and the rule and what follows it render. Front matter is never rendered and never shown to a reader. Its `title:` names a new document: a quoted value is what the quotes hold, an unquoted one ends at a ` #` comment, and a block scalar (`|`, `>-`) is not read. Otherwise the title is the first `#` heading, never one inside a code fence. Either way runs of whitespace are one space. A page description skips it.
- **GitHub alerts**: a blockquote whose first line is exactly `[!NOTE]`, `[!TIP]`, `[!IMPORTANT]`, `[!WARNING]` or `[!CAUTION]`, in any case, renders as `<blockquote class="markdown-alert markdown-alert-<type>">` whose first child is `<p class="markdown-alert-title">`, and is written back as `> [!TYPE]`. A marker with text after it on its line is an ordinary quote.
- **Written back as authored**: a hard break between content is a trailing backslash; a break with nothing after it on its line in its block (an empty line, a break at the end of a line or before a nested list) writes nothing, one in a heading is a space, and one in a table cell stays `<br>`. A table column's alignment is kept, and a footnote reference `[^label]` and definition `[^label]: …` are written unescaped. A `[^…]: …` line is never a link reference definition.
- **The renderer version** is `markdown-it@14.3.3+bikeshed-2`. A version rendered by an earlier one is not re-rendered.
- **An HTML page's save** keeps the base's prolog (the spelling of the doctype and any comments before `<html>`) and its tail after the first `</html>` followed only by whitespace and complete comments, else its trailing whitespace. The browser has already moved that tail's whitespace to the end of `<body>`: when `<body>` ends with it, as the parser reads it, it moves back out and the tail is written verbatim; otherwise only the tail's comments are added. So the page parses to the DOM that was edited, and a page saved again with no change comes back byte for byte. Read as its two ends, a page whose prolog does not end within the first or whose real `</html>` is not within the last is saved as posted.

**Normalization is visible at version boundaries only where the whole-file conversion runs.** That conversion normalizes (`*` bullets → `-`, setext → ATX, and a hard-wrapped paragraph becomes one line). It MUST be idempotent: `md → html → md'`, then `md' → html' → md''` with `md' === md''`. That property is the contract, and it is what keeps editing a Markdown document from slowly destroying it, and what allows the splice to compare two results by meaning.

Normalization MUST NOT be lossy, and raw text is where it most easily is: the text inside an author's `<script>`, `<style>` and `<textarea>` comes back byte for byte, each on lines of its own where it stood as a block. Whitespace there is meaning — a line break ends a script's `//` comment — and the HTML to Markdown converter collapses whitespace in every other text node.

---

## 12. Local verification expectations

| Command | Expectation |
|---|---|
| `npm run check:policy` + `git diff --exit-code` | codegen reproducible and committed |
| `npm --prefix app run typecheck && npm --prefix app run build` | exit 0, `app/dist/index.html` exists |
| `npm --prefix functions run build && npm --prefix functions test` | 0 failing |
| `npm --prefix app test` | green; coverage ≥90% on `annotation/ export/ workspace/ stats.ts brand/` |
| `npm run test:rules:emulated` | 0 failing |
| `npm --prefix cli test` | 0 failing |
| `node scripts/<each>.mjs --dry-run …` | exit 0; credential-free for all but `delete-version`, whose preview must read to be useful |
| `npm run check:secrets` | `check-secrets: clean` |
| `npm run check:headers` | exit 0 |
| `npm run check:content` | every sample still demonstrates what it is there for, every built-in meets the catalogue's content rules and keeps the design rules (`scripts/check-design-quality.mjs`) |
| `npm run check:licenses` | exit 0, every dependency permissive |
| `npm run check:agents` | `AGENTS.md` matches `CLAUDE.md`, `llms.txt` the agent guide, and the served skills their sources |
| `npm run test:tools` | 0 failing |
| `npm run test:e2e -- --self-test`, then `npm run test:e2e -- run --suite smoke` (opt-in) | 0 failing, then exit 0 |

`npm run verify` runs every row except three: `test:rules:emulated`, which needs the emulators and starts them, the script dry-runs, which are run by hand, and the end-to-end suite, which is opt-in (`CONTRIBUTING.md` has the same table). The suite builds its own copy of the product from the tree on spare ports, needs Java, Mailpit and Chrome, and takes minutes and gigabytes, so neither `verify` nor CI runs it. It is run for a change the verification walkthrough covers (`docs/development/verification.md`, "Automated"; `e2e/README.md`).

**The app MUST connect to the emulators** behind `VITE_USE_EMULATORS=1` (`connectAuthEmulator`, `connectFirestoreEmulator`, `connectDatabaseEmulator`). This is a requirement, not a convenience: it is the single thing that makes the quickstart cost nothing.

The Vite dev proxy MUST cover **every** endpoint but one, the `devProxy: false` row described at the end of this paragraph. Use anchored regex keys (`^/folder(\?.*)?$`) for exact endpoints and prefix rules only for `/content`, `/download`, `/draft`. A naive `/folder` prefix rule would proxy the client route `/folder/{id}` to the emulator and silently break folder deep-linking. A row with `devProxy: false` in `scripts/lib/endpoints.mjs` is a Hosting rewrite for a **client route** and is never proxied in dev: `/d` is rewritten to `docShell` in production, but in dev the shell is Vite's own, and the wiring test asserts the key is absent.

---

## 13. Workspace: nested folders and inherited sharing

Documents organize into nested folders with their own sharing. Inheritance is **denormalized, not resolved at read time**:

```
approverMembers  = union(self owner,       self approvers,  parent.approverMembers)
editorMembers    = union(approverMembers,  self editors,    parent.editorMembers)
suggesterMembers = union(editorMembers,    self suggesters, parent.suggesterMembers)
members          = union(suggesterMembers, self viewers,    parent.members)
```

Four roles, one per principal, each able to do everything below it:

| Role | Grant list | Adds |
|---|---|---|
| viewer | `viewers` | read, comment |
| suggester | `suggesters` | propose a text change for someone else to decide on |
| editor | `editors` | edit live, publish a version |
| approver | `approvers` | accept or reject suggestions |

Each set is built on the one above it, so `approverMembers ⊆ editorMembers ⊆ suggesterMembers ⊆ members` holds by construction, even under a parent whose record predates a set. An approver is an editor because accepting a suggestion is replayed as an edit in their own session; the reverse would make a role that could accept text it could not type.

Because each node only needs its DIRECT parent's already-computed arrays, the cascade is a single BFS (`recomputeSubtree`), parent before child. Traversal queries discover ids; each node is recomputed in a transaction that rereads its current grants, parent membership and referenced teams. An older cascade cannot overwrite a newer membership from stale snapshots. Folder grant deltas and that folder's effective sets are committed together. Any folder-share change or move re-fans the affected subtree server-side. The doc-list query, its composite index and the `canRead`/`list` rules are UNCHANGED.

`folders/{folderId}` mirrors `DocMeta`'s ACL shape and adds `parentId`, `ancestors` (root-first) and `depth`, and `visibility`, `linkToken`, `expiresAt` and `reach` (§17 "A folder's reach"). Folder writes are Admin-SDK only.

Deleting a folder is **owner-only** and moves it to the Trash with everything beneath it (§4 "The Trash"); nothing is orphaned, because nothing is removed. A document's owner moves it to the Trash the same way.

**Filing is sharing, and it is silent.** A document filed into a folder is readable by everyone in the folder's `members`, and nobody is emailed: invitations go out only when sharing itself changes. So an agent that files a document is the only party that can tell the person who just gained access, and the agent surface says who that is:
- `list_folders` counts each folder's readers;
- `get_folder` names them;
- every write that files a document returns `filedIn` and `access`, read after the write.

This discloses nothing new. The rules let a folder's members read its whole record, `members` included, and a team is named only to its own members, as the share panel names it (`lib/audience.ts`).

**Filing under a shared folder is sharing with strangers.** A folder that is unlisted or public opens everything beneath it to anyone holding its link, or to anyone (§17), whatever each document's own level and whoever owns it. The share panel of each document beneath says which folder reaches it (`inheritedReach`), and every write that files a document says so in `access`.

**Filing under a synced folder sends it to GitHub.** A document filed beneath a folder connected to a GitHub repository goes to that repository, whoever owns it, and whoever can read the repository reads it there (§27). The notice after a first publish, Put in, Share and Move say so, naming the repository and who can read it there (§27 "What people see"); the agent surface does not yet (O4).

**The share panel says where access comes from.** A record holds only the flattened sets, so the panel asks `GET /access` or `GET /folder-access` (§2) and lists each inherited grant after the record's own, tagged with the folder it is made on. Those rows have no role select and no remove button: inherited access is changed on the folder, never under it. A person granted directly and through a folder gets both rows, because removing the direct grant leaves the other. The owner may be unable to open a folder above: its people are already in the record's own sets, so they are listed, but the folder is "a folder you cannot open", never its name. Its first line names the folder the document is filed in as the notice after a first publish does (`readership`), before the server has answered; the server's lines then add only a folder whose reach has ended. An item in a synced tree has a row after the owner's for who reads it on GitHub: the repository, and who can read it there (§27 "What people see").

**A new folder from Put in.** The Use panel's Put in ends with a New folder row, next in the Tab order after the last folder: a name, then Create or Enter (`FolderPicker` with `allowCreate`). The folder is made with `POST /folder` inside the folder chosen, or at the root of Documents when none is, and chosen at once. Until the folder subscription delivers it, the panel draws it from what `POST /folder` answered, under its parent and with what its parent passes down, so where it goes, who will read it and the design it inherits are right from the start (`withMade`). A refusal is said under the name in the server's words; Escape puts the row back without closing the dialog. A folder made and then left unused stays, as any folder made does.

### Grid and list

The workspace shows its folders and documents as cards or as a list, and each kind of page remembers which. Cards are the default on a space's root (Documents, Templates, Design systems) and in folders, where people browse and a cover is how a deck is recognised; rows on Recent and Shared with me, which span folders and are about time and people. A list row carries a small cover, the title and its chips, the owner ("You" for your own), the last update, the reads and the menu; a folder row its people, and it takes a dropped file as its card does. While a search is on, its results come from every folder, so a card and a row say where each is filed: its space's name ("Documents", "Templates", "Design systems") at the top of it, the folder's path, or "A folder you can't open" for a folder that is not the reader's, whose name is not theirs to see. The Name, Updated and Reads headers pick the matching sort. On a phone a row is the cover, the title and one line.

Every workspace list draws 25 items at first, folders before documents, and 25 more when its end comes within 400 px of the screen (`hooks/useIncremental.ts`) or "Show 25 more" is pressed; the button moves focus to the first item it drew, so nobody has to scroll to reach the rest. A line under the list says how many of how many are shown. A new page, folder, search, sort, filter or layout starts again at 25; a live update does not, so a document arriving keeps your place. Only the drawing is limited: the list is fetched whole as before, so a search, the sort, the filters and the empty states see every item, and the covers filled in for the cards on screen are those of the documents drawn. A folder opened by its link (`SharedFolder`) draws its items the same way. Back from a document returns to the same place: how many items were drawn and how far the window was scrolled are kept for that history entry in the tab's `sessionStorage` (`workspace/place.ts`), by an id the entry carries in its own `history.state` rather than the router's key, which is the same for every freshly loaded page. They are restored once the list's items have landed, and only to the same view, folder, sort, layout and filters. The workspace stays mounted while you move between its pages, so it looks the entry up again on every navigation: Back or Forward to one of its pages returns to that page's place, and a page opened anew, from the rail, a folder or a link, starts at the top. A new visit starts at the top, and nothing is kept until a restored list has scrolled back, so the scroll a half-drawn page clamps to never replaces the place.

The sort, each kind of page's layout and Recent's filters are view choices, kept on the account (`users/{uid}.view`, ADR 0041) with the explorer's open or closed and width, so they follow the person to every device. The browser keeps a copy, one entry per account (`workspace/prefs.ts`), so a page draws right on its first frame; it is a cache, and the account's answer replaces it. A tab takes the account's choices once, from the record's first answer, and keeps its own from then until it is reloaded, so a change in one tab or device changes no page already open. A change is written to the copy and the account at once, and one the account refuses is put back. What a browser kept before this moves to the account once, where the account has nothing yet. Where storage is blocked the account's choices still apply; signed out, a choice lasts as long as the page. "Last read by anyone" sorts by `stats.lastViewedAt`, which any reader moves; a person's own reads are listed by Recent.


### Renaming

A document's owner, editors and approvers rename it in one dialog (`components/RenameDialog.tsx`): from its title in the viewer's trail, which is a button for them, and *Rename…* in the viewer's ⋮ menu, on a phone too; from *Rename…* in a workspace card's or row's ⋮ menu; and from a row of the explorer. The interface offers it to the real editor set, as `POST /thumb` takes a capture (`offersRename`, `roles.ts`): not to an open editor (§17), whose rename the server still takes, and to nobody while the document is in the Trash or past its date, when every write is refused. In the workspace the entry is disabled for anyone else and says who may. The dialog saves its Title through `POST /organize { op: "rename" }`. An empty title, or one over 200 characters, is refused under the field before anything is sent. A refusal from the server is said in the dialog in its words, with the title as typed. The viewer, its tab and its trail take a new title from the live record. **The address** is its owner's alone: they also see Address, `<host>/d/[ address ]`. A new title offers the address it suggests (`slugify`, as the server makes ids) as *Use ‹address›* until the owner types one; nothing moves unless they take it. As typing pauses (300 ms) the address is checked with `POST /address { candidate, id }` and the status said beneath it: Available, Taken (with *Use ‹suggestion›* when the server offers a free one), One of its own, Retired, one of its own, Reserved, or "Lowercase letters, digits and single hyphens", which, like its own id, is said without asking. A `429` says the day's checks are used up, and the dialog asks no more. Save waits until the title is valid and the address unchanged or checked free or its own; it moves the address first (`POST /organize { op: "address", id, address }`), then the title, so a `409` (said as Taken) or a `400` (said in the server's words under the field) leaves both as they were. On success the bar moves to the new address at once, and a member's live record moves it in any other tab. *Old addresses keep reaching it* lists every other address it has had (`POST /address { id }`), each with *Retire* (`POST /organize { op: "address", id, retire }`), a retired one saying Retired, and the field says its first address can still be seen by anyone who inspects the page. Editors and approvers see the address read-only with "Only its owner can change the address."; a built-in shows "A built-in keeps its catalogue address." Folders are renamed from a prompt.

**Two rows with one title.** In a workspace list or grid, and in each of the explorer's lists (Recent, Shared with me, a filter's results, each folder and each space's root), documents that share a title are told apart. Titles compare without case or runs of spaces, over the whole list rather than the rows drawn so far. The one fork among them is told by its fork mark: the workspace's Fork chip, or in the explorer a small fork icon named "Fork". Every other one shows its address, the one its owner gave it or else its id, muted after the title; two forks of one title show their addresses too. A title nobody else in the list has shows neither.
### Recent

Signed in, `/` is Recent: the documents you read and the documents that got a new version, from the last 30 days, in one list ordered by whichever happened later, newest first. Your reads are your own `viewers` rows (§5 "Your own reading"), at most the 100 newest, fetched on each visit. A tab left in the background does not count: a document is read once it has been on screen for two seconds, and a hidden or idle tab does not move its row (§4). A new version is the current version's publish, the time "Recently updated" sorts by, so a rename, a share or a draft save does not count. Only documents the workspace query returns appear: a row for a document you can no longer open, or one in the Trash, shows nothing (ADR 0027). Each row says why it is there, "You read it 2h ago" or "New version 2h ago by …", and is marked "New since you read it" when its current version came after your last read and was not published by you. A version not summarized yet counts as somebody else's.

Three quick filters combine: Opened by me (documents you have a read row for), Shared with me (owned by someone else) and New since I read. They are remembered with the sort and the layouts. When your reads cannot be fetched (the index still building after a deploy, offline, or eight seconds without an answer), Recent lists the new versions alone, disables the two filters that need reads, and says why. Recent has no sort; a search on it reaches every document and is sorted as anywhere else. A document shared with you whose last version is older than 30 days enters Recent once you open it or it gets a new version; Shared with me always lists it.

Each space's root is the top of its folder tree: Documents at `/everything`, Templates at `/templates` and Design systems at `/designs` (§26). Signed out, `/` is the landing page, and a document's trail leads there rather than to sign-up.

The wordmark, in the header or in a phone's document toolbar, leads to `/` from every page but a document. From a document it leads to where the workspace lists that document: its folder, `/folder/{id}`, when the reader can open the folder, and its space's root when it is filed in no folder. A built-in read by somebody who is not a member of it leads to the Built in folder the catalogue lists it in (§26). A document that no folder page lists for this reader still leads to Recent: one read only through its link, one in the Trash, and one shared without the folder it is in. The viewer says where while it is open, and once the reader leaves it the wordmark leads to `/` again (`homeFrom` in `workspace/tree.ts`, `viewer/homeLink.tsx`).

### Shared with me

`/shared` lists every document somebody else owns that its reader can read, from every folder, with the usual sorts. Folders shared with you are already in the rail, so it lists none. It is where a document shared with you inside a folder you were not given can be found without its link or a search: A space's root and the folder tree show only folders you can open.

### The explorer

A document's toolbar starts with Explorer, for a signed-in account that is reading. It opens the explorer at the left of the document: a filter by title, then Recent and Shared with me, ten at a time, then the three spaces (§26), Documents, Templates and Design systems, each a root with its own folders and items, each row marked with its kind, the platform folders (Built in) under the last two. An item filed in a folder you cannot open is listed at its space's root rather than nowhere. The open item is marked and scrolled into view in the tree. Each time the explorer opens, from the toggle, on a page load with it left open or as a drawer, only the root holding that item and the folders above it are open; the other roots, Recent, Shared with me and anything opened before start closed. It lists what the workspace query returns, so a document you read only through its link is not in it, as it is not in the workspace. Its lists are the workspace's own queries, subscribed from the first time it opens until the reader leaves the viewer, and your reads are fetched again for each document you open, as Recent's are. Each row its reader may rename (§13 "Renaming") has a ⋯ menu holding *Rename…*, shown while the pointer or the focus is on the row and always on a touch screen, and F2 on a focused row opens the same dialog. The menu is placed in the window, so the list never clips it; it closes when anything scrolls under it, and its Escape closes the menu alone, not a drawer it is in.

It lives above the keyed viewer (`viewer/explorer.tsx`, ADR 0039), so opening another document from it remounts the viewer and leaves the explorer, its open folders and its filter as they were, and opens the folders above the new document as well. Closing it keeps the filter. Above 1100 px it is a column beside the document and its bars, a track that exists only while it is open. It starts 260 px wide, and the reader sets its width by dragging its right edge, a separator (`components/ExplorerResize.tsx`), or with the arrow keys there, 16 px a press and 64 with Shift, Home and End for the narrowest and widest; Enter or a double click puts it back to 260 px. It is between 200 px and the lesser of 480 px and 35% of the window, so the document keeps the rest, and the stylesheet draws those bounds with the same numbers as the separator's values (`viewer/explorerWidth.ts`). The width is a view choice kept on the account (`users/{uid}.view.explorerWidth`), written once when a drag ends or a run of key presses pauses, never as it moves. While a drag is held, the page selects no text and the document's frame takes no pointer, because the reading frame would otherwise take every move once the pointer crosses into it. The drawer has no separator and keeps its own width.

A document whose name is cut off where its row draws it has a card (`components/ExplorerCard.tsx`), which opens 400 ms after a pointer rests on the row, or at once when the keyboard focuses it, and never for a touch or for a name that fits; the row then carries no `title` of its own. It holds the whole name, the cover under the workspace card's rule (not for somebody else's expired document, §17), "You" or the owner's short name, where it is filed ("A folder you can't open" when that is so), Private, Link or Public as a stranger meets it through its own level or a folder's reach, its reading time and last update with "agent" for one an agent published, and how many times people read it. It is a tooltip (`role="tooltip"`, named by the row's `aria-describedby`), so it holds nothing that takes a click. A pointer may cross from the row onto it; it goes when the pointer leaves both, on blur, on Escape wherever the focus is (before the drawer hears the key), when the list scrolls, when the filter changes and when another document opens. It is drawn over the document, so the list's scrolling never clips it, and it is hidden with the explorer when presenting and printing. Whether it is open is kept on the account, `users/{uid}.explorerOpen`, so it follows the reader to every device; it is a view choice like the workspace's (§13 above, ADR 0041), so this browser's copy draws the column on the first frame, and a tab takes the account's once and keeps its own from then until it is reloaded, so pressing the toggle in one tab changes no page already open, in that browser or on another device. At 1100 px and below it is a drawer over the document with a scrim. The drawer starts closed every time and never writes the account. It closes on Escape, on the scrim and when the reader goes to another page, and gives focus back to the toggle. It steps aside while the reader edits, from the moment they ask to, because its links would leave the document and leaving drops what the editor has not saved yet. Presenting and printing hide it with the rest of the chrome.

---

## 14. Accounts, sign-up, and email

GitHub auth, sign-up and transactional email are **one feature**, because GitHub is precisely the provider that does not hand us a verified email, and an email-keyed ACL cannot safely admit an unverified address.

### Providers

Both through Firebase Auth. GitHub MUST request `user:email`.

**`email_verified` is not guaranteed.** The gate in every layer stays exactly `email_verified === true`; we do NOT introduce a second notion of verification. The app runs its own flow and, on success, the Admin SDK calls `updateUser({ emailVerified: true })` — writing Firebase's canonical field, which flows into the ID token on next refresh. **One gate, one source of truth, zero rules changes.**

**Account collision.** `auth/account-exists-with-different-credential` → `fetchSignInMethodsForEmail` → name the provider that owns the address → sign in with it → `linkWithCredential(pending)`. `users/{uid}.providers[]` records what is linked. One account per email is a correctness requirement: two accounts sharing an address would be an ACL bug.

### Sign-up

An empty workspace cache while the backend is unavailable remains loading; only a server answer establishes that there are no visible documents. This applies both to an owner's existing documents and documents shared before sign-in. Cached documents can still be shown, and a server-confirmed empty list clears them after revocation.

Password signup asks Firebase for the current password policy. While its answer is pending the form waits; a known-invalid password stays disabled with its requirements. If the policy request fails, the form explains that Auth will validate on submit and permits the attempt. It does not invent local policy or skip Auth's account-creation validation. A valid SDK verdict is sufficient even when no requirement rows are displayed. Responses for an older password cannot change the current password's verdict.

1. Choose a provider.
2. If no email came back, collect one.
3. If the email is unverified, send a code and **block until verified**.
4. Create `users/{uid}` — done by `POST /session` on every sign-in, merged, so it exists whichever provider verified the address (§2).
5. Land in the workspace — **anything shared with you before you signed in is already listed**, because the ACL is keyed by email.

Step 3 is security-load-bearing: without it, signing in with an unverified address that matches a pending share would hand an attacker someone else's documents. This is the most tempting shortcut in the whole feature and is recorded as such in `docs/architecture/threat-model.md`.

A challenge is kept in `verifications/{uid}` (§4), which no client can read. The five-guess budget only counts guesses made here, and a hash of a six-digit code falls to a million offline guesses in under a second, so a challenge an account could read would let it prove an address it does not hold.

Verification challenges expire after fifteen minutes. Each challenge permits at most five wrong code comparisons; the next attempt, including the right code, is refused with 429 and retires the challenge. Concurrent attempts share that budget. A resend reserves at most one new challenge per account in sixty seconds, so concurrent requests produce one accepted request and one code mail; the others receive 429. And an ADDRESS is sent at most five codes in a rolling day, whichever accounts ask (`verifyTargets/{sha256(address)}`, §4): the sixth is 429 and mails nothing. Each code brings five fresh guesses and the sixty seconds are per account, so until 0.32.0 a hundred throwaway accounts could make 720,000 guesses a day at an address with shares waiting for it, about even odds of taking them all in a day; now an address gets 25 guesses a day. The cost is that anybody can keep an address from being verified by email for a day by asking for five codes for it, which mails its holder five codes they did not ask for. The reservation and attempt count are checked and updated transactionally. Email delivery and Firebase Auth updates happen outside transaction retries. A successful completion retires only the challenge it checked, preserving a newer challenge reserved while Auth was updating. An Auth failure leaves the checked challenge available for retry. A lost transaction acknowledgement does not reserve and mail another code or charge the same request for another wrong guess. Wrong-guess receipts belong to the challenge that was checked; a retry cannot spend a replacement challenge's budget.

### An address Google renames

Firebase finds a returning Google user by Google's permanent account id (`sub`), and never rewrites the account's own `email`. When a Workspace admin renames somebody, for example from `ana@old.example` to `ana@new.example`, Google's tokens carry the new address while ours keep the old one. Anything shared with the new address is then invisible. So the account follows Google (ADR 0020).

**Detecting it.** After a Google popup sign-in, the browser compares the address in Google's profile with the account's. Only when they differ does it send Google's ID token as `googleIdToken` on `POST /session` (§2). An ordinary sign-in costs nothing extra.

**Believing it.** The server, never the browser, decides. It accepts Google's token only if all of these hold:
- its RS256 signature checks against Google's published keys, verified locally and not through the throttled tokeninfo endpoint;
- `iss` is Google, in either of its two spellings, and the token has not expired;
- `email_verified` is `"true"` as a string. Google writes it both ways, and `"false"` is truthy;
- `sub` is one of the Google ids in the caller's *verified* Firebase token (`firebase.identities["google.com"]`);
- the address passes §1.3 and the deployment's policy.

`aud` is not checked: binding by `sub` means the most any token can do is align the caller's own account with what Google vouches for now. Under the Auth emulator, and only while `FIREBASE_AUTH_EMULATOR_HOST` is set, the emulator's unsigned token is read instead, under the same switch firebase-admin uses.

**Moving.** `POST /session` creates `accountMoves/{jobId}` (§4) and answers `moving`. The `moveAccount` trigger does the work, with `retry: true` and a 540-second budget, because Hosting cuts a request at sixty seconds. Every step finds its work by querying `members`, `admins` and token `email` for the old address, so a redelivery resumes wherever an attempt died. The steps, in order:

1. **Collision.** One account per address (§1). An account already holding the new address that is unverified and password-only can never pass the gate, so it owns nothing; it is deleted, as Firebase itself drops such an account when a trusted provider vouches for the address. Any other holder ends the job `blocked` with `address-taken`, and nothing changes. A pending verification challenge is cleared, so an old code cannot undo the move.
2. **Add.** The new address is added beside the old one everywhere the old is named: team members and admins, and each grant list, taking the higher role when both are present. On records the person owns, it is added as an approver for now. Every record found is recomputed through `refanTeam`, `recomputeSubtree` and `persistDocMembership`, without stamping `updatedAt`, because a move is not a publish.
3. **Commit.** `updateUser({ email, emailVerified: true })`, then `revokeRefreshTokens`. The account is signed out everywhere. Personal tokens minted under the old address are revoked, since one would act as that address for good. Connected apps close at their next refresh (§23).
4. **Remove.** `ownerEmail` moves to the new address, the old address is dropped, and everything found is recomputed again. An owner is never also a grant. Then `users/{uid}.email` moves, and presence is re-synced for every document touched. The job is `done` once no `members` or `admins` on a document, folder or team names the old address; otherwise it throws and is retried.

If the job dies before the commit, both addresses hold access. If it dies after, the new address does. Nobody loses anything either way.

**The record of it.** Each document and folder that named the old address *directly* gets an `acl` entry with `reason: "address-moved"`, `added: [new]` and `removed: [old]`. Each such document also gets an `access.changed` event, written in the same transaction as the rewrite under a fixed id, so a redelivery writes neither twice. A record that only inherited the address did not change and gets neither. **History is not rewritten**: comments, annotations, versions, views, trust records and the change log keep the address they were written under, each with a uid beside it. A comment notice therefore finds a thread's earlier participants by `authorUid` and their current `users/{uid}.email`, and excludes the author the same way.

**The browser.** On `moving`, the app waits on its job record. On `done`, it signs in again with the same Google token (`signInWithCredential`), which is a fresh `auth_time` past the revocation. On `blocked`, it says another account already uses the address and carries on as before. An account that is signed in when the rename happens learns of it from `providerData`, and is offered the move.

**Not covered.** GitHub and password accounts do not follow automatically, because GitHub does not vouch for addresses. An allowlist that rejects the *old* address stops the gate before the move is considered, so a deployment renaming its domain keeps both domains listed until everyone has moved. A share sent to the old address after the move goes to whoever proves that address, which is §1's ordinary rule; there are no aliases.

### Email

Sharing invitations use only the effective access added by that operation's transaction, comparing current grants against the same parent and team inputs. A document grant does not invite an already inherited reader; a folder grant does not invite people added by a later concurrent request. Native transaction retries retain that operation's committed before/after delta, even if another operation changes membership before the acknowledgement arrives; they neither repeat the mutation nor replace the original invitation delta.

Exactly four messages: **invitation** (a new grant, never a re-grant), **verification**, **new comment**, and **a code to delete from the Trash**, sent only when an account asks for one, to its own address (§4 "Deleted forever"). Deliberately not built: digests, weekly summaries, a notification centre, unread badges, mention parsing, reminders, marketing. The change log an agent reads (§19, ADR 0016) is none of these. Nobody is told anything by it. It is written as a side effect of changes that happen anyway, and read only by whoever asks.

The comment email is bounded **by construction rather than by infrastructure**: one `onDocumentCreated` trigger; recipients = owner + prior thread participants − the author, restricted to people who still have read access when the notice is claimed. The transaction that claims the cooldown re-reads the document and the recipient's current link grant, including expiry and key rotation. A removed reader is not entitled to later passages or comments by having participated before. A per-(recipient, doc) cooldown lives on the user record. No queue, no scheduler, no cron. Per-user opt-out in `users/{uid}.emailNotifications`. Its link, "Reply in context" or "Review it in context", opens the document on the thread the comment is in, `/d/{doc}/{version}#comment={thread}` (§6e), so a reader lands on the passage rather than the top. A unique claim receipt distinguishes the winning notification from another call in the same millisecond. Its native retry still checks current opt-out, read authority and expiry before sending; a receipt cannot bypass revocation.

A suggested edit is a branch of the comment email, not a fourth message. Its opening comment is addressed to the owner and every approver − the author, subject to the same current-read-access check, because only they can decide it; the notice shows the quote and the proposed replacement, and the author's note if there was one. A decision is a short comment in the thread ("Accepted." / "Rejected: …"), which reaches the suggester the ordinary way; so is a withdrawal ("Withdrawn."), which reaches the owner and everybody who has written in the thread.

New suggestions have a cooldown of their own, apart from comments: a waiting suggestion holds back the next version until somebody decides it, so a comment email a minute earlier must not delay the notice of one, while a burst of suggestions — an agent may leave twenty — is still one email per window.

Templates are react-email components rendered with `@react-email/render`, pulled in via a **dynamic `import()` inside the send helper** so React never loads in `session`, `contentProxy` or any other hot path.

**Resend is optional, and that is a requirement.** The API key is a Firebase secret via `defineSecret`, never an env file. If unset, every send is a logged no-op and the app behaves exactly as it does with it — the quickstart must not require a Resend account. Sends are try/catch and never fail the request that triggered them. Each provider send has one ten-second deadline covering both response headers and the complete response body. On expiry the request is cancelled and the delivery failure is logged; persisted access remains granted, and later recipients can still receive their invitations.

Comment bodies are rendered as **plain text with a link back**, never as HTML.

---

## 15. Analytics

Firebase Analytics, initialized **only when `VITE_FIREBASE_MEASUREMENT_ID` is present**. Clone the repo without one and there is no analytics, no `googletagmanager.com` request and no cookies.

Three things that are easy to get wrong:

1. **`getAnalytics()` throws in unsupported environments.** Guard with `isSupported()` (a Promise) and fall back to a no-op. Skip this and a browser with third-party storage blocked can fail module init and take sign-in down.
2. **Never under emulators.** `VITE_USE_EMULATORS=1` disables it outright.
3. **Suppress the automatic page view.** `getAnalytics()` sends `page_location`, the full URL, and this app's URLs are `/d/{docId}/{versionId}` — **the slug is frequently the confidential thing**. Initialize with `initializeAnalytics(app, { config: { send_page_view: false, page_title: "Bikeshed" } })` and log route changes manually using the **route pattern** (`/d/:docId/:versionId`). The `page_title` is pinned in the config because the tab title is the document's (§17 "Link previews") and gtag attaches `page_title` from `document.title` to every event, its own `session_start`, `first_visit` and `user_engagement` included; the event builder pins it again on every event the app logs.

**No document id, title, slug, folder name or email is ever sent to Analytics.** An assertion in the event-builder test enforces it.

Eleven events, enum and count parameters only: `page_view`, `login`, `sign_up`, `doc_publish`, `doc_open`, `annotation_create`, `comment_create`, `version_commit`, `export`, `share_grant`, `trust_grant`. The embed page sends two of them: `page_view` with the pattern `/embed/:docId` or `/embed/:docId/:versionId`, and `doc_open` with `embedded: true`.

This is **not** the product's first-party reading stats (§4). Those answer "who read this document and for how long" and live in the owner's own Firestore; Analytics answers "how is the product used" in aggregate. Neither grows to cover the other's job.

### Consent

An earlier revision of this section stated that no banner was needed, "because there is no anonymous browsing to consent for except public documents, where analytics is not initialized for signed-out visitors."

**Both halves of that were false once §17 landed.** Public and unlisted sharing created anonymous browsing, and `initAnalytics()` runs from a single effect at App mount for every visitor — signed in or not. A signed-out reader of a public document was getting `_ga` cookies having never been asked, and having no account for a preference to live on. Confirmed on a real deployment.

So consent is now a **per-visitor** decision, held per-visitor in `localStorage` (`app/src/consent.ts`), and it gates initialization itself:

- Unanswered or declined ⇒ `resolve()` returns null and the measurement script is **never fetched**. Not fetched-then-disabled: a request nobody sends cannot be logged by anybody.
- A corrupted or unreadable store reads as unanswered. Silence is never a yes.
- The banner appears only when a measurement id is configured. A deployment without analytics never asks, because there would be nothing to consent to.
- The **session cookie is out of scope and needs no consent** — it is strictly necessary to serve a document to the person who asked for one, and asking permission for the thing that makes the page work teaches people to click Accept without reading.

**The embed page asks again, in the embed.** A browser keeps an embedded page's storage apart for each site that frames it, so the answer a visitor gave on this deployment is not readable there, and the embed shows its own one-line bar with the same two answers, kept in the same key of that partitioned store. Nothing is fetched before Allow. No account is known inside an embed, so consent is its only gate: the account opt-out below cannot reach it. Analytics will undercount embedded reads, and §4's statistics are the ones that count them all.

Account-level opt-out (`users/{uid}.analyticsOptOut` → `setAnalyticsCollectionEnabled(false)`) remains, and answers a different question: it is per-account and travels across devices, where consent is per-device. Both must be satisfied, and an account opt-out cannot re-enable what consent denied, because there is no instance to enable.

---

## 16. Collaborative presence and concurrent editing

### One colour per person

`PresenceBar`'s deterministic per-email palette is the single source of peer identity, reused by the presence chip, the live caret and selection, the scroll-rail marker, the comment-thread accent, and the author edge on each persisted highlight. It is derived from the email, so it is stable between sessions. **Colour is never the only signal**: carets carry name labels, rail markers label on hover, presence chips encode mode by dot shape.

The presence bar is one line that never scrolls, and on a phone it is a row of its own, there only while someone else is (§7). Each chip shows the person's short name on one line, with their address on the second line of its tooltip. As many chips as fit beside the rest of the toolbar are shown, and the rest fold into a "+N" button that lists them, each with their dot, and follows whoever is chosen. A folded chip stays in the page, invisible and out of the tab order, so the fold is measured against widths that do not change with it and cannot oscillate.

### Names

A person is drawn by a short name: the first word of their name and the first letter of its last, "Pavel S" (`people.ts`, ADR 0040). It comes from `profiles/{uid}`, `{ name?, chosen, updatedAt }`, the one record about a person that anybody past the identity gate may read, by uid and never by listing, so names cannot be enumerated and a uid is learned only from a record its reader can already read. Only its own account writes it, with exactly those keys and a name of 1 to 40 characters. On every load the person's own browser keeps it holding the short form of the name their sign-in provider gives, unless they chose one on Account, which a sign-in never replaces; an empty choice gives the sign-in name back. Somebody with no name there, a password account or someone who has not opened the app since, is named from their address: `dana.kim@` is "Dana K". Each profile is read once per session, so a name somebody changes shows to others on their next load. A record that holds only an address, a draft or a version summary, uses the name a profile gave that address in the same session. A name is self-reported, as a display name always is, so wherever one is drawn the address is its tooltip, the dot beside it is the colour that address has everywhere, and nothing compares names: access, matching and every agent's output stay keyed by address. A presence record still carries a name, short, for a reader whose profile read fails.

Names replace addresses where a person is shown: the header, comment and suggestion authors, who decided or is applying a suggestion, who is replying, presence chips and carets, the details panel, the draft and conflict banners, the upload dialog, Recent's reasons, the Owner column, forks and the owner's statistics. Addresses stay where the address is the point: the share panel and team members, where access is granted by address; the sign-in and account screens that confirm which account is in use; an address that moved; the export marking; email; and the MCP and CLI surface.

### Ephemeral presence is an overlay, never inline DOM

The most important constraint in this section. Persisted annotations wrap text nodes inline because they must flow with the text. **Ephemeral peer presence never touches the document DOM.** It renders into one absolutely-positioned, `pointer-events: none` container appended to the iframe body, holding per-peer caret bars and selection rectangles computed from `Range.getClientRects()` and repositioned by a single rAF loop.

Three reasons this is not merely tidier:

1. **Serialization safety.** One marked container is one `querySelector` to strip, already covered by the `[data-bshd]` rule and the dev-only assertion. Inline wrappers would be a third contamination class.
2. **It cannot fight the editor.** Wrapping text nodes inside a `contentEditable` lands in the browser's undo stack and can move the local caret. An overlay is invisible to `execCommand`.
3. **It survives rapid updates.** Repositioning rectangles is cheap; re-wrapping text nodes five times a second is not.

No peer overlay exists while the reader hides others' activity (§6) or presents (§6d); shown again, it draws whoever is here at once, without waiting for anybody to move. A peer's selection is drawn only where the reader can see it: where its passage starts must not be hidden by `display`, `visibility` or an opacity of 0 on it or above it (`annotation/visible.ts`). On a deck that stacks its slides every hidden slide keeps its box in the same place as the shown one, so without this a selection on slide seven was drawn over whichever slide the reader turned to. Such a deck changes slide by changing an attribute, with no scroll and no resize, so the overlay also redraws on the deck's own signals, the ones `useDeck` reads its position from: a change to `class`, `style`, `hidden` or `aria-hidden` anywhere in the body, outside our own nodes, and the end of a transition or an animation.

### Transport

Realtime Database, under `status/{docId}`:

```
status/{docId}/peers/{sessionId} { uid, email, name, mode, focus?, viewport?, place?, slide?, following?, composing?, lastChanged }
status/{docId}/y/{entry}        base64 shared-document update
presenceAccess/{docId}/{emailKey}   server-maintained mirror, client-unreadable
```

Each tab owns a random session key and an authenticated, immutable `uid` in its record. A second tab cannot replace or remove the first tab's record. Readers aggregate sessions by uid: any editing tab keeps the person in edit mode, and any tab following the reader marks them as following; focus, viewport, place and slide come from the newest editing session, or the newest reading session when none edits. Legacy uid-keyed records remain readable and may be removed by their own uid during the transition. The withdrawn `lock` and `requests` nodes remain rejected.

Leaving cancels queued presence updates and suppresses late connection callbacks. An authenticated session owner may delete only their own existing record even after revocation or expiry; writes still require current membership and identity checks. Announcing `mode: edit` additionally requires current editor access. The server's editing veto counts distinct currently authorized editor uids, so stale records from a completed downgrade or revocation cannot block a write. A failed mirror read refuses the write. This assumes successful mirror delivery; the existing delivery limitation below still applies.

| Field | Updated on | Throttle |
|---|---|---|
| `focus` — selection or caret, as an ephemeral `Anchor` | `selectionchange` | 200 ms, on change only |
| `viewport` — fractional scroll position | scroll | 500 ms |
| `place` — `{ a?, b?, at }`, where in the text the top of the screen is | scroll, in the same write as `viewport`, read when it is sent | 500 ms |
| `slide` — the slide shown, 0-based, while the deck is paged | the slide changing | edge-triggered |
| `following` — the uid of the person this tab follows | following starting or ending | edge-triggered |
| `composing` — `{ threadId \| "new" }` | comment input focus/blur | edge-triggered |
| `mode` — view / edit | transition | edge-triggered |

**The anchor machinery is reused verbatim.** A remote selection is an `Anchor` with a short lifetime: `describeAnchorFromSelection` on the sender, `rangeFromAnchor` on the receiver, then `getClientRects()`. No second resolution path, and it degrades gracefully when two peers are on slightly different draft revisions — exactly what quote-plus-position anchoring was built for.

### Following someone

Choosing a person's chip follows them: this reader goes wherever they are, until a move of this reader's own lets go. `usePeerPresence` holds who is followed and what releases it; moving the reader is `viewer/useTarget.ts`'s, declared after `useDeck`, because only the deck can show a slide.

- **A deck is followed by slide.** A deck that stacks its slides moves without scrolling, so a fraction of the page said nothing and the follower stayed on the first slide: the leader's record carries `slide`, sent as it changes, and a follower whose document has that slide is taken to it by `goTo`, the rail's own way there, whether or not it is paged here, since on a deck laid out taller here it is still the top of where they are. A leader whose own viewer did not page the deck sends a place instead, and a paged follower is taken to the slide holding the element it names, `a` and then `b`. Which slide a person is on is one function, `slideOfPeer` (`viewer/deck.ts`), so following them and the rail (§6d) agree. A paged follower that can find neither is told once per follow that the person's tab is not sharing which slide they are on, and to ask them to reload, rather than left with a pressed chip and a deck that stays put; the place and the fraction are still tried, for a deck that scrolls.
- **Anything else is followed by place, then by fraction.** A fraction of the page lands on the same words only when both screens lay the text out alike, which a phone and a laptop do not. `place` names the last element with an id at or above the top of the leader's screen (`a`), the next one below it (`b`), and how far the top is between them (`at`, 0 to 1); no `a` means the start of the document, no `b` its end. The follower finds both by `getElementById` and scrolls to the same proportion between them, so text that wraps taller moves both ends together. Ids that cannot be found again by the same name, that the reader cannot see, or whose top moves with the scroll, are not used: our own nodes, an id an earlier element already took, anything with no box, anything hidden by `display`, `visibility` or an opacity of 0 on it or above it (`annotation/visible.ts`) — on a deck that stacks its slides, every slide but the one shown, which keeps its box in the same place — and anything `fixed` or `sticky` or inside something that is. A place naming an id the follower's document lacks, or a document with no ids, leaves the fraction, as before. The rules bound it like the rest of the record: ids of at most 200 characters, at least one of them, `at` within 0 to 1, nothing else.
- **Pressing a name goes to where that person is at once.** Every reader's place is shared from the moment their document opens, not from their first scroll, again whenever their slide changes, since a deck that stacks its slides changes slide without a scroll, and again, with their slide, whenever their record is made anew (a new live session after somebody publishes, presence turning on after the document loaded). A reader who has not moved is at the top, and following them takes a follower there.
- **The follower moves only when where the leader is changes,** not on every presence update, so another person's cursor moving does not pull back a follower who has just let go, and not before the deck has measured the document that loaded.
- **Any move of the follower's own lets go:** a trusted wheel, key or pointer in the frame, and every move through the deck's own controls — the rail, the overview, the parent's keys, a thread taken to its slide — which `useDeck` reports, except the follow's own. Where the frame delivers no events (§6), a selection the follower makes lets go, as before.
- **The person followed can see who follows them.** The follower's record carries `following`, the uid followed, sent the moment following starts or ends and again whenever the record is made anew. In the bar of the person it names, and nobody else's, that chip carries an eye, which is read aloud as "Following you" and survives forced colours, and a wash of the follower's colour. People following the reader come first among the chips, so a fold hides them last, and one folded anyway is named "(following you)" in the "+N" list. The follower's own chip says the person followed can see it. The rules take a non-empty string of at most 128 characters that is not the writer's own uid. A tab on an app without `following` sends none, so its follow shows no mark.
- **Not followed:** a document that scrolls an inner element rather than the page reports no scroll (§7), so neither its fraction nor its place moves, and it cannot be followed. A leader whose tab still runs an app without `slide` is followed by fraction until that tab reloads; on a deck that stacks its slides that moves nothing, and the follower is told so.

### The presence mirror

`functions/src/lib/presence.ts syncPresenceAccess` and its operator-script twin reread the latest document snapshot before writing the two server-only maps. Each map reserves `__revision`, a string containing Firestore `updateTime` as 12 decimal second digits, a colon, and 9 nanosecond digits, plus `__expiresAt` (the expiry in epoch milliseconds, or zero for no expiry) and `__owner` (the normalized owner email) and `__liveEpoch` (the current live-session namespace, `initial` for a legacy document). A whole-node RTDB transaction replaces the grants only if its revision is at least the current validated revision. An older writer cannot restore access after a newer writer has completed. `editAccess` is updated before `presenceAccess`, withdrawing write access before read access during revocation.

A legacy node without metadata is accepted and gains the fence and expiry on its next sync. Until that sync, a legacy node has no realtime expiry deadline. Clients read individual email keys or `*` as boolean grants; the reserved metadata is server-only and the rules use its deadline and owner. The ordering guarantee requires all writers to use the fence: an older deployed writer can erase it, so mixed-version writers must drain before relying on the guarantee.

The helper runs after document creation, forks, sharing and visibility changes, filing, subtree recomputation and team changes. It no-ops when RTDB is unconfigured, is wrapped in try/catch, and never fails the request. A backend failure can leave a stale mirror; the revision fence orders successful writes and is not a delivery queue.

It is keyed by **email, not uid**, because the server does not learn a grantee's uid until their first sign-in, and a share must work the moment it is granted.

The peer list is readable at `status/{docId}/peers` by members. Shared draft reads at `status/{docId}/y` and its epoch children require the editor mirror: viewers and suggesters cannot read unsaved keystrokes. The parent `status/{docId}` is not client-readable. A public open editor with `editAccess/*` may read and write `y`, but gains no access to members' peer presence. These rules apply independently of any UI affordance or the HTTP draft endpoint.

Each epoch's parent accepts an editor's delete-only transaction while the document is unexpired. Non-delete entry writes require the current epoch. Its immutable `_seed` identifies the shared history; compaction preserves it. Publication and external draft replacement advance `liveEpoch` inside their Firestore transaction, refresh the access mirror, then remove only the captured old epoch. They never delete the `y` root or a newly joined session. Old sessions cannot write the new epoch. A legacy flat log blocks new editing until its existing editor saves and publishes; cleanup removes captured legacy strings while preserving epoch maps. A missing or different seed in a populated/stamped session also blocks editing with recovery instructions, instead of adopting stale HTML as a new history.

Failed append bytes stay queued, merge with subsequent local deltas, and retry with bounded backoff. The toolbar says Off after a delivery failure and Shared once that queue drains. Done first saves durable HTML, then waits for its live updates to be acknowledged before leaving; a refused append or a 10-second acknowledgment deadline keeps the editor open with an explicit retry message. Remote edits received during that wait are saved before leaving too. The entire Done attempt has a 30-second deadline, including continuously arriving remote edits; expiry keeps the editor open and lets any in-flight save finish safely. Its deadline and completion apply only to the editing session that started it; changing documents cannot transfer an old save error or close the replacement editor. Normal navigation gives pending updates the same bounded drain before disposing the connection. Closing a page with pending live updates requests the browser's unsaved-work warning even when the HTTP draft save has succeeded; forced closure cannot promise delivery.

An editing session returns the saved draft's validated causal frontier alongside its opaque revision. Before replacing that frame with live history, the client requires the log to include every saved item clock and deletion, with the same seed. A missing or incomparable frontier blocks editing and preserves the saved HTML. Leave editing releases this unbound session's presence without saving or retiring any live work. If the original tab cannot deliver the missing updates, the owner/approver can recover the durable draft with `bikeshed commit` or MCP `commit_draft` after all editors leave; normal publication gates still apply. That explicit publication retires the old epoch, so a new join seeds from the recovered version. No join automatically retires another editor's history. A configured transport that refuses initialization never enables the editor or falls back to a solo autosave. The encoded seed and each update are bounded at 2,097,152 base64 characters (2 MiB), below the installed database SDK's 10 MiB leaf limit. An oversized seed blocks editing with the supported limit and an upload/reduction recovery path. This is a wire-update bound, not a promise that every document of a particular HTML byte size fits. An oversized compaction is skipped; its original seed and deltas remain available to later joiners.

### Concurrent editing

Anyone who may edit a document may edit it at any time. There is no lock, no holder and no hand-off: edits merge, and every copy converges on the same document whatever order the updates arrive in.

**The lock this replaces is withdrawn.** It was a single-holder soft claim in `status/{docId}/lock` with observe mode for everyone else, and it is gone along with `requests/{uid}`, the idle release and the "Ask to edit" hand-off. The reasoning that chose it, and the reasoning that reversed it, are both in [ADR 0010](adr/0010-crdt-for-shared-document-state.md).

A stale-base `409` means somebody published a new version while the editor was open. A separate draft-revision refusal protects whole-document saves from replacing a newer draft. A retired live epoch requires an explicit reload before saving again; a causal save waiting for concurrent live edits to merge keeps its current editor open and may retry after those edits arrive.

**The log belongs to the draft.** When an editor opens a document, a log that contains the saved frame's causal frontier wins over the bytes it loaded, because it may hold edits they do not. Incomplete live history never replaces a fuller saved draft. So a write made outside the editor is refused while anybody is in it, and drops a log nobody is using: an agent's accept and `commit_draft` (§22), and every update, through `/publish?update=`, the CLI or `update_document` (§6a). An update deletes the draft's files with it; left in place, `/draft` would serve them. Without both, the next person to open the editor would bring the replaced draft back over the new version and autosave it.

Writes to the shared log are gated by `editAccess/{docId}`, a second mirror, of `editorMembers` — approvers included, since that set contains them (§13). A suggester is not in it, and never joins the shared log. A **public** open-editing document also carries the key `*`: any verified account. An **unlisted** one never does. The realtime rules cannot see a link's key, so `*` there would let any account write into a document it cannot name; its link holders edit through `/draft` instead, which can check their grant, and are not merged live with the members (§17). Their checked snapshot saves must not silently replace newer member work, and an accepted link-holder save fences members' older autosaves. A member who chooses Reload draft or Load theirs opens those accepted bytes in the new live epoch before resuming shared editing. Keeping an old editor open retains its local unsaved text; it does not override the server's snapshot or epoch refusal.

### The caret is still faster than the text

Peer carets and selections update at 200 ms; the document merges as fast as updates arrive. The two are separate channels on purpose — the pointer is what the eye tracks, so it has to feel live, and it is ephemeral, so it must never touch the document DOM (see the overlay rule above).

### Deliberately not built

Per-character attribution or blame · cursor chat · voice and video · a live chat channel · presence for non-members · live co-editing through an unlisted link · workspace-wide "who is online".

Per-character attribution is the one worth naming twice: with the edit lock gone there are no hand-offs to record, so `draft.editSessions` no longer answers "who wrote v3" and nothing else does either. That is a known loss, recorded in ADR 0010 rather than discovered.

---

## 17. Visibility, public sharing, and provenance

### Three levels

`DocMeta.visibility: "private" | "unlisted" | "public"`, default `private`.

| | Who can read the bytes | Discoverable | URL |
|---|---|---|---|
| `private` | owner + members | no | `/d/{slug}` |
| `unlisted` | anyone with the link | no: without `k`, indistinguishable from an absent id | `/d/{slug}?k={token}` |
| `public` | anyone | indexed, in `sitemap.xml`, open to AI crawlers including training ones | `/d/{slug}` |

**The private-bucket invariant is not weakened.** The bucket keeps uniform access and public-access-prevention; `contentProxy` stays the only path bytes take. "Public" means *the proxy will serve you without a cookie*.

### Expiry

`DocMeta.expiresAt: Timestamp | null`, default absent, set by the owner through `POST /visibility` alongside visibility and open editing — from the Share dialog, which holds the people, the three levels, the link, open editing and the expiry together. There is no separate "who can see it" dialog: it was one question asked from two menu entries, and the second was found only by reading the overflow menu. Folders share the same dialog, levels, link and expiry included and open editing not; what a folder's settings open, and what its expiry ends, is below ("A folder's reach"). One rule, for documents ([ADR 0029](adr/0029-expiry-makes-it-private-on-an-hourly-job.md)):

> **When its date passes, a document becomes private and its date is cleared.**

Private here is the level: `visibility: "private"`, `publicEdit: false`, and the link token deleted, so every copy of the link stops working for good and making it unlisted again mints a new one. Its grants are untouched, so the people it was shared with by name, and the members of its folders, keep reading, commenting and editing it. On a document already private the only change is the date going. The Share dialog shows the date as "Make private after" and, like a folder's, hides it on a private document unless one is left there to clear.

It is **not a deletion date.** Deleting is a separate act that goes through the Trash (§4 "The Trash", [ADR 0024](adr/0024-deletion-goes-through-a-trash.md)), and expiry never starts it, so expiry cannot mean removal: the bytes, the versions, the annotations and the comments all survive. The interface says so in those words, because "expire" reads as "delete" to most people and teaching the wrong model here is expensive.

**An hourly job makes the change** (`applyExpiries`, `lib/expire.ts`). It finds every document, then every folder, whose date is at or before now, walking each by a cursor until a deadline short of its timeout, and logs `expiry_applied` with its counts and `more`. Each item takes two transactions. The first re-reads it, skips it if its date has moved, it is a tombstone or it is in the Trash, makes it private and records the change once under an id derived from the date: one `doc.expired` event for editors in a document's log (§19), with the level it had and whether open editing ended, and an entry with `reason: "expired"` in a folder's `acl`. Both carry the `system` actor, which has no account ("Actor provenance", below). The public mirror, or a folder's subtree, follows. The second transaction deletes the date only if it is still the one the run saw, and the realtime maps are refreshed. A run that stops between the two leaves the item private with its date still set, still frozen, and still matched by the next run, which finishes it without recording it twice; a new date the owner set meanwhile is kept. Something in the Trash keeps its level and date, since Restore gives back exactly what it took, and is made private by the first run after it is restored.

**Until the job runs, a passed date freezes the document, as it did before the job existed.** For up to an hour it is read-only and its owner's alone, which is stricter than private, so the wait can delay the people it was shared with getting it back but can never let in anyone who would not be let in after. The owner keeps reading it because they set the date and can still move or clear it, which ends the freeze at once and leaves the document as it was. Everybody else gets the **same 404** a document they may not read gives them, so a date cannot be used to confirm that a slug exists. Writing is refused for everyone, the owner included. One exception, and only one: the owner's browser may still store the document's thumbnails (§2 `POST /thumb`). A cover is not the document, nothing about the document changes, and the owner is the one reader it has in that hour, so the owner's workspace keeps recognisable cards and nobody else is ever shown them.

**Expiry is not a Firestore read or list filter.** The workspace `list` rule has to be statically provable from the query's constraints (§5), and a query cannot filter on a field most documents do not have without dropping every document that does not have it. A member still sees the row, its title and its comments; what they cannot get is the document. Direct Firestore annotation and comment creates, updates (including resolve/reopen), and deletes compare the current document's expiry against `request.time` and are refused after it, including the owner's writes. An absent or null deadline permits the existing role and author checks; clearing expiry restores those permissions without giving an owner the right to rewrite or delete someone else's feedback. This is the same freeze as the HTTP and MCP write paths, not an exception for browser feedback. Realtime rules separately compare the mirrored expiry to the database server's `now`: after that moment only the owner reads peer presence and the shared draft, and no account can write the shared draft. Clearing or changing expiry refreshes these maps, and so does the job when it clears the date, so the rules need no clock of their own.

HTTP and MCP enforce expiry using `isFrozen` in `lib/acl.ts`, which is expiry or the Trash (§4 "The Trash"), so every path below refuses a trashed document the same way: `contentProxy` (content and thumbnails alike), `downloadBundle`, `getDraft`, `saveDraft`, `commitVersion`, `saveThumbs`, `forkDoc`, `recordView`, `sitemap` and `docShell`, document rename/move in `organize`, plus the MCP tools. Content write transactions recheck the current deadline and edit authority after upload, so expiry or revocation during the upload refuses the metadata commit. A supplied MCP link key is compared with the current token inside that transaction; using it records no lasting grant. Bundle replacement keeps its stricter real-editor requirement through the final check, even when public editing is enabled. A fork is a read of every byte, so an expired source cannot be forked out from behind its date, and an expired document stops a lineage walk (§21).

Two details that are decisions rather than implementation:

- **The public cache window is capped at the time remaining.** Revocation latency is an accepted trade — a document made private again can be served from cache for up to five minutes — but an expiry's moment is known in advance, so serving past it would be a choice. `max-age` never outlives the date.
- **The `public/{docId}` projection carries the date** (`expiresAt`, epoch milliseconds), so in the hour before the job a reader is told the document is becoming private rather than shown an empty frame. The job then removes the projection with the document's public level, unless a public folder above still reaches it.

How the viewer says it, above a phone's width: a chip beside the version badge — the same one the workspace card shows — for every future date on a document that is not private ("Goes private in 3 days"), escalating in wording and colour through the last week and past the date ("Going private", or "Date passed" on one already private), read from `docs/{docId}` for a member and from the projection, or `/unlock`, for anyone else. Its tooltip, and a tap for anyone who cannot change the date, carry the not-deleted sentence and who keeps it: the people named keep it, a link stops working, and in the hour before the job only the owner can open it. The owner's tap opens the Share dialog. It never takes a row from the document: it was a banner above the frame for every future date, and a document set to go private next year gave up that row for eleven months.

A date in the past is **refused**, not applied: accepting one would make "take this down now" a side effect of a typo in a year, and the intended way to make a document private immediately is to choose Private. Only a date that is sent is checked, so a client that leaves a stored date out of a level change is never refused for a date that has since passed (§2). Dates beyond a hundred years are refused for the same class of reason — milliseconds pasted where seconds were meant land in the year 55000, which looks like an expiry and is not one.

### An unlisted document needs its link

> **Without the key, anyone who is not a member learns no more about an unlisted document than about a private one.**

No title, no "unlisted", no viewer chrome, and one identical `404` on every surface: bytes, the reader projection, the view counter, the write endpoints, the agent tools and the security rules. The residual is the one private documents already carry — publishing at a taken id reveals that it is taken (§4) — and nothing more.

**A taken address is learnable.** `POST /address` says whether a name is held, and a move to a taken name is a `409` and a fork born at one is refused, each spending one of the same 300 checks a day. Before, finding that out cost a document in the asker's own name. This was accepted (ADR 0048). The docId still shows in `/content/<docId>/…`, a frame's source, an `og:image` and a reading's `original`. An old address names its document to anyone who holds it until it is retired.

Who may read, decided once in `lib/acl.ts readBasis` and mirrored by the rules:

| Basis | Who | Cached at a shared URL |
|---|---|---|
| `member` | owner or effective member, at any visibility | no |
| `public` | anyone, on a public document | yes |
| `link` | anyone whose request carries `k` equal to `linkToken`, in the query or, on `/content/`, as the `~<k>` path segment (§2) | yes: the URL carries the key |
| `grant` | a signed-in account holding a current link grant | no: the URL carries no key |

The key is compared in constant time, and an absent token never matches an absent key. The rules cannot see a URL, so a signed-in visitor who opens an unlisted document with its key is given a **link grant** by `POST /unlock` — `docs/{docId}/linkGrants/{uid}`, naming the token they presented — and the rules, the endpoints and the agent tools accept it in place of the key. It is what lets a link holder comment, and what lets them open the document again from a reply notification, which links without the key.

**Rotating the link revokes everything it granted.** Making the document private deletes its token and making it unlisted again mints a new one, so every old link and every grant stops working at once, without a cleanup pass. A grant is per account and cannot be revoked alone; that is the reversal condition in [ADR 0012](adr/0012-unlisted-needs-its-link.md).

Open editing on an unlisted document reaches its link holders and nobody else, and not through the live log (§16).

### A folder's reach

A folder has the document's three levels, its link and its expiry, set by its owner through `POST /visibility` with the same rules: the token is minted on becoming unlisted, kept while unlisted and deleted otherwise, so rotating revokes every link at once, and the same dates are refused. It has no open editing. What its settings open is **everything beneath it** — its documents and every subfolder's, including documents private on their own, owned by someone else, or filed later ([ADR 0019](adr/0019-folder-links-reach-their-subtree.md)).

> **A folder's reach opens documents to read, and nothing else.**

| Basis | Who | Cached at a shared URL |
|---|---|---|
| `folder-public` | anyone, on a document under a public folder | yes |
| `folder-link` | anyone whose request carries the key of an unlisted folder above the document, in `k` as a document's key travels | yes, and `noindex` |

Both come from `readAccess` in `lib/acl.ts`, only after the document's own `readBasis` has said no, and only on read paths: `contentProxy` (content and thumbnails), `downloadBundle`, `recordView`, `POST /unlock`, `forkDoc`, `docShell` and the agent read tools (§19). Every write keeps `canRead` and `canEdit`, which never look at a folder, so a folder's key cannot authorize a write by construction. No grant is minted, and the rules cannot see a folder's key: a folder reader, signed in or not, gets the document and not its comments, annotations or presence. The reader projection says `viaFolder: true`, and the viewer offers none of them.

**Reach is denormalized, as membership is.** Each folder stores `reach`, root first: its parent's, then `{ folderId, visibility, keyHash?, expiresAt }` for itself when it is not private. `recomputeSubtree` computes it in the same pass as membership. `keyHash` is sha256 of the token, compared by `keyMatchesHash` alone; a subfolder's members read its record, and must not learn the key to a folder above that they cannot open. A document stores nothing new: a read through a folder loads the document's own folder, one read, on a request its own level has already refused.

**A folder's expiry makes it private, which ends its reach and nothing else.** After the date, its link and its public level open nothing, and a key holder asking `POST /unlock` for the folder is told it ended. Within the hour the job sets its level to private, deletes its token, recomputes its subtree and clears the date, recording it in the folder's `acl` ("Expiry", above). Members read and edit as before throughout, and nothing beneath is frozen. A document's own passed date wins over any folder until the job clears it; after that, a shared folder above reaches it as it reaches any private document filed there, and the Share dialog says so beside the document's date. Every cached window, the shell's included, is cut at the earlier of the document's expiry and the end of the reach that opened it.

**A document under a public folder is public.** It is mirrored to `public/{docId}` with `viaFolder: true`, `publicEdit: false` and `expiresAt` the end of a reader's access, which puts it in the sitemap, and the mirror is deleted when no public folder above it remains. Open editing, presence and the realtime `*` key stay the document's own: a public folder writes none.

**A synced folder's repository has readers of its own.** A folder mapped to a public or internal GitHub repository has to stay public, since any other level pauses its sync `visibility` (§27), and its Share says so under Who can see it. Share also names, on a row of its own, who reads an item of a synced tree on GitHub (§27 "What people see").

**Revocation gains the cascade.** A document directly in a folder stops answering to a rotated key at once; a subfolder's, when the cascade reaches that subfolder. The five-minute window under "Caching" applies on top.

### Anonymous reads use a projection, not a rules exception

Firestore rules cannot project fields, so letting an anonymous client `get` a public `docs/{docId}` would hand the world `members`, `viewers`, `ownerEmail` and `stats`. A **public** document is mirrored to **`public/{docId}`** carrying only `docId`, `title`, `slug`, `currentVersion`, `liveEpoch`, `entry`, `format`, `sourceEntry`, `fileCount`, `visibility`, `publicEdit`, `trusted`, `marking`, `expiresAt`, `viaFolder`, `forked`, `kind` (`"template"` or `"design"`, absent for a document, so a reader who is not a member is offered what a template or a design system offers, §26), `updatedAt` (when the current version was published, from `latest`, §4, in epoch milliseconds, as the folder listing's) and `words` (its word count, for a reader's reading time; null until counted), never who published it, and `publishedAt`, the same instant as a timestamp, which the sitemap orders by and `POST /unlock` answers without — written by the same paths that recompute `members`, and **deleted the instant it stops being public**. The rule allows `get` of a public row only, and no `list`: an absent id and any other row are the same refusal. The source document, current version and projection set/delete share a Firestore transaction, so an older public snapshot cannot restore the projection after a newer visibility change has completed. A document under a public folder is public too, and mirrored with `viaFolder: true`. Its folder is read in that same transaction.

An **unlisted** document is not mirrored. Anything in `public/` is readable by whoever knows an id, and once was listable by anyone at all; an unlisted document's title belongs to the holders of its link. They get the same fields from `POST /unlock`, which checks the key. The bounded document marking is part of both reader shapes: exports use the owner's policy without exposing account defaults, member lists or version records. The current version's `sourceEntry` and `fileCount` offer the same permitted source and bundle downloads to these readers. `liveEpoch` names the non-secret editing generation for authorized editors. Changing a public document's marking or editing generation refreshes its projection.

Everything else under `docs/**` still requires an account, even on a public document. Those records carry member lists and reviewer identities; publishing a document must not publish the people who reviewed it.

### Anonymous is read-only. Always.

Any write — comment, annotation, resolve, edit — requires a signed-in account, even on a public document whose owner enabled open editing. **`publicEdit` widens *who may edit* to "any verified account", never to "anyone".** It never relaxes `isVerifiedUser()`.

An anonymous reader who selects text and tries to comment gets the sign-in sheet **with their selection preserved**, and the comment posts after sign-in. A "sign in to comment" that loses the selection is where this feature dies. Signing in leaves the page, so what is kept is the anchor, measured while the selection is there: in this tab's session storage, never the URL (§15), for half an hour. Back on the document through `next`, the thread is made on it once. If a new version came out in the meantime the reader is told, and selects again.

### Caching

Gated content: `private, no-store`. Non-private content on the immutable `/content/{docId}/{versionId}/…` path: `public, max-age=300`. The embed page names the current version, so a revision reaches an embed, and a document made private leaves one, within the same window. Versions are immutable so the bytes can never be stale; the real exposure is **revocation latency — making a document private again takes up to five minutes to propagate**, documented in `operations.md` beside the purge steps.

A member's or a link grant's read of a picture other than SVG, a stylesheet or a font is `private, max-age` of at most an hour, capped at the document's expiry and at the end of the folder reach that opened it, so a page whose files sit beside it does not fetch each again on every view. Never `immutable`, because a version's name is minted again after a withdrawal. A script, an SVG, a page and anything at the run variant stay `private, no-store`: trust is given for one version's bytes, and a cached script could run under trust given to others. Video and audio are a `302` to a short-lived link, itself `private, no-store` (§24).

Stored thumbnails (§2 `GET /thumb`) are the other gated response a browser may keep: `private, max-age` of at most a day, capped at expiry, and `immutable` because their URL names a key that is never reused. A member's workspace then costs no function call per card on every visit. `private` keeps them out of every shared cache; what the window concedes is that someone removed from a document keeps, for up to a day, the images their own browser already held.

This is also the cost defence: every byte but video, audio and a download over 25 MB is proxied through a function, and public documents are where traffic spikes. Large uploads never pass through one: an upload session holds at most 200 MB of one account's for at most a day (§24). A rate limiter is **deliberately not built**; Firebase App Check is the named hook if abuse materializes.

### Link previews

Hosting's static shell says "Bikeshed" in its `<head>` and nothing about the document, and a crawler runs no JavaScript, so a pasted link unfurled as the product. `/d/**` is therefore rewritten to `docShell` (§2), which serves the same shell to everyone and, only when the document is readable without an account, with the document's own head spliced in. The decision is `contentProxy`'s for an **anonymous** caller — no cookie, member or owner check — because the response may be cached at a public URL and whatever it carries is what a stranger may see. The owner of a private document gets the generic shell too; their tab title comes from the client ([ADR 0011](adr/0011-document-page-through-a-function.md)).

| | Shell | `Cache-Control` | Robots |
|---|---|---|---|
| `private` | generic | `private, no-store` | — |
| `unlisted`, no or wrong `k` | generic | `private, no-store` | — |
| `unlisted`, correct `k` | document | `public, max-age=min(300, seconds to expiry)` | `X-Robots-Tag: noindex` and `<meta name="robots" content="noindex">` |
| `public` | document | `public, max-age=min(300, seconds to expiry)` | — |
| under a public folder | document | `public, max-age=min(300, seconds to the earlier end)` | — |
| under an unlisted folder, its key in `k` | document | `public, max-age=min(300, seconds to the earlier end)` | `noindex`, both forms |
| expired, at any level | generic | `private, no-store` | — |

An absent document, a version that does not exist, and any failure between the decision and the finished page are generic as well.

**A crawler that runs no JavaScript reads the shell's text** ([ADR 0028](adr/0028-what-a-crawler-can-read.md)). `app/index.html` carries the landing page's sentences and links inside `#root`, between `<!--crawler-text-->` markers; the app's stylesheet hides them and the app replaces them on mount. A shell with no `noindex` and no pinned version swaps them for the document's title and words (`readBlocks`, as far as the shell scanned), each escaped, so a citation lands at `/d/{slug}`. Every other row above keeps the site's text.

`/folder/**` goes to the same function (§2 `GET /folder/:folderId`). A folder's page names the folder, with the default card, when the folder's own public level or its key opens it, under the same cache and robots rules as a document's; it reads nothing inside the folder, so a cached page never goes on describing contents that have changed. Every other folder is the generic shell.

**The head comes from the entry's first 256 KiB** (`HEAD_SCAN_BYTES`), asked for as a byte range and capped again in the function, so a large document is never read to the end for the sake of its head. What lies past the cap is not described. From that prefix, with comments, `<script>`, `<style>`, `<svg>`, `<template>` and `<nav>` dropped first — an inline SVG's accessible `<title>` must not become the document's, nor a table of contents its description:

- **Title**: `<title>`, else `og:title`, else the stored workspace title.
- **Description**: `<meta name="description">`, else `og:description`, else the first ~200 characters of body text after the first `</h1>` (after `<body>` when there is no `<h1>`), cut back to a word with an ellipsis.
- **Keywords**: `<meta name="keywords">`, when declared.
- **Image**: the declared `og:image`, else `twitter:image`, else the first raster `<img>` in the body (`.png`, `.jpg`, `.jpeg`, `.gif`, `.webp`), resolved against the entry's URL under `/content/{docId}/{versionId}/` as a browser would. A same-origin result must stay inside that version's prefix and name a file the version holds, and carries `k` for an unlisted document; a cross-origin `http(s)` URL is the author's; anything else — none, `data:`, `javascript:`, an escape from the prefix, a file the version lacks — is `/brand/og-default.png`, 1200×630, served by Hosting.
- **`og:url`**: the URL as shared — `/d/{docId}`, `/{versionId}` when the request pinned one, and `?k=` for an unlisted document, never for a public one whatever `k` the request happened to carry.
- **`<link rel="alternate" type="text/markdown">`**: the same address with `.md` on its path (§2 `GET /d/:docId.md`), for an agent that fetched the page itself and wants its reading (§19 "Reading a document").

**Every refusal is one identical response** (§1.4b). `decideShell` returns the same frozen `GENERIC` object for every reason, so a generic answer carries no document-specific byte by construction; a generic response sets no header a document response does not; and the cache header is set only once the page is built, so a throw before then falls back to a generic shell that is still uncacheable — never a broken page pinned at a public URL for the window. Every injected value passes through `lib/html.ts` and is spliced by index, never by `String.replace` with a string, whose `$'` would paste the template into itself.

**The shell is cached like content.** A document's shell is subject to the same five-minute window as `/content/**`, and withdrawing a version does not purge a cached shell: its title and excerpt can be served for up to five minutes after the bytes are gone, exactly as the content can.

### Actor provenance

One shape, stamped on every read and write, so "was this a person or an agent" is never a guess:

```ts
type Actor = {
  uid: string | null;  // an account, or null for the operator scripts and the system (below)
  email: string;
  channel: "web" | "cli" | "mcp" | "api" | "app" | "operator" | "system";   // SERVER-DERIVED, from the credential
  tokenId?: string; // which personal token or app grant, when channel !== "web"
  via?: string;     // SERVER-DERIVED: the credential in words, stored when it acted
  client?: string;  // self-reported, e.g. "bikeshed-cli/0.3.1"
  agent?: string;   // self-reported agent or model id
};
```

**What is trustworthy and what is not, stated rather than blurred.** `uid`, `email`, `channel`, `tokenId` and `via` are derived server-side from the credential actually presented, never from the endpoint it arrives at ([ADR 0023](adr/0023-attribution-names-the-credential.md)). A Bearer token cannot claim to be `web`. A personal token reads as the channel it was minted for (`cli`, `mcp` or `api`) on every endpoint, `/mcp` included, so the CLI is the CLI whichever endpoint it calls. An app connected by signing in (§23) reads as `app`. The operator scripts read as `operator`.

**`via` is the credential in words**, written once when it acts and stored with the action, so revoking or renaming a token never rewrites who did what: `CLI on mbp` (what `bikeshed login` mints, named for the machine), `CLI token “deploy-bot”`, `personal token “laptop agent”`, `“Claude” (connected app)`, `an operator script`. Names are their owner's own, or an app's own claim, so they are quoted, and an app is always called one: an app that registered as "Web" reads `“Web” (connected app)`, never as the browser. Absent for `web`. A record written before `via` existed carries only its channel, and every reader, the UI and the agent tools alike, gives that the same plain words (`MCP`, `the command line`), held to one answer by `functions/test/fixtures/via-vectors.json`.

On the direct-Firestore write path, `firestore.rules authoredBySelf()` pins `actor.channel == 'web'` for the same reason, and allows the actor no other field: a browser cannot put a `tokenId`, `client` or `agent` on its own feedback. `client` and `agent` come from `X-Bikeshed-Client` / `X-Bikeshed-Agent`, are stored verbatim, and are **rendered as self-reported** in the UI. A badge that implies verification it does not have is worse than no badge.

Stamped on: version records (`publishedBy`), annotations and comments (`actor`, immutable after create), view sessions, and ACL changes. Not on drafts — see `editSessions` in §17.

`uid` is null in exactly two cases. The operator scripts in `scripts/` authenticate with Admin credentials rather than as an account, and say so: `channel: "operator"`, `via: "an operator script"`, an `email` from the required `--account` flag, and no `tokenId`. A version withdrawn by `scripts/delete-version.mjs` is attributed the same way in the change log. And the hourly job that makes a document or folder private when its date passes ("Expiry", above) acts for nobody: its events and `acl` entries carry `{ uid: null, channel: "system", via: "its end date" }`, with no email, because the date its owner set did it. The Activity panel names the date as the row's subject, "Its end date passed: it is now private", and gives it no agent badge; it still counts as automation in the panel's filter.

**`tokenId` is the forensic primitive.** If a token leaks, "everything this token ever touched" is one query, and revocation is one click without disturbing the owner's other clients.

### Automated reads must not corrupt human metrics

Automated reads record a view session with `ms: 0` and count into `stats.apiReads` — never `stats.views` or `stats.totalMs`. The stats panel shows both and filters to human-only or automation-only. Each automated session has a server `startedAt` retained across repeated reads and a refreshed `lastBeatAt`, so the Activity query includes it; session and aggregate counters update together. One automated fetch increments its read count once across native transaction retries. A human reading beat likewise applies its time cap once, even when the SDK retries after losing the first commit acknowledgement.

Where a mutable operation needs a receipt rather than an existing immutable result, it keeps `transactionReceipts` on its existing record. Each entry holds an opaque operation ID, a server time and the bounded non-secret result, never a document snapshot or credential. A new write attempt stops after five minutes; a later real write may prune entries older than ten minutes. A matching receipt still acknowledges the original committed result after that new-write deadline. Once the SDK resolves, best-effort cleanup removes only that operation's marker. This adds no collection or event stream. Comments and highlights created through anything but the browser carry a visible marker, a glyph and the word `agent`. What they came through, `CLI on mbp` from `via`, is in the marker's tooltip, and a tap or Enter shows it as a toast, because a touch screen has no hover. `agent` means a credential acted rather than the browser: the server knows the credential and not who held it, so a person typing `bikeshed publish` reads `agent`, and so does an operator script. Email, the CLI and the agent tools have no hover, and give `via` in full. A suggestion decided by an agent says so beside the approver's name.

### Version, edit and view provenance

- Each version carries `publishedByEmail`, the full `publishedBy` Actor, `origin` and `publishedVia`, alongside `parentVersion`, `contentHash`, `fileCount`, `bytes`, `publishedAt`, `format` and `rendererVersion`.
- `origin` is how the content arrived, kept apart from who sent it: `upload` (bytes sent, from the upload dialog, `bikeshed publish` or `update`, or `publish_document` / `update_document`), `edit` (a draft committed, from the browser or by `commit_draft`, suggestions accepted into it included) or `fork`. A version written before `origin` existed has none; readers derive it from `publishedVia` (`fork` → fork, `editor` → edit, anything else → upload).
- `publishedVia` is the older single field, still written, and derived from `origin` and the channel so it can no longer disagree with them: `fork` for a fork, the channel (`cli`, `mcp`, `api`, `app`, `operator`) for anything automated, else `upload` or `editor`. Before `origin`, the CLI's first publish read `upload` while its updates read `cli` or `mcp` depending on the file type. `"duplicate"` marks copies made before §21, which record no lineage.
- `editSessions` on a version committed from a draft lists every credential that saved into that draft, in order: one entry per person and token, with the first and last save time, capped at 50. Two agents of one person on two tokens are two entries. It answers which people and agents wrote into a version, not which characters each wrote: per-character attribution is still deliberately not built ([ADR 0010](adr/0010-crdt-for-shared-document-state.md)). The draft's own `lastEditedByEmail` names only the last.
- Views record `via: "app" | "unlisted" | "public"`, and `embedded: true` when the embed page sent them. The Activity panel says such a read was "in an embed", and the stats panel says how many visits were. Anonymous sessions record `uid: null`, count toward `stats.views` and `stats.totalMs`, and are **never** rolled into `viewers/{uid}` — there is no identity to roll into. The owner sees "142 views · 38 identified".

**No IP, no fingerprint, no unique-visitor estimation for anonymous traffic.** Sessions are counted; people are not. A deliberate privacy floor.

### The activity panel

One reverse-chronological feed per document from `GET /activity?docId=…&before=…`, gated to `isDocEditor` (a reader who is not an editor gets 403, anyone who cannot read the document the absent id's 404, and an expired document's activity is its owner's alone). It merges the change log `get_changes` reads (§19, ADR 0016) with the reading sessions in `views/`, and is rendered by the same code as `get_changes`, so an agent and a person read the same words for the same event ([ADR 0023](adr/0023-attribution-names-the-credential.md)). It adds **no new writes**.

Every row says who acted, what they did, and through what: the person's address, joined at read time from `users/{uid}` so an account that moved address reads under its new one, and drawn as their short name with the address as its tooltip (§16 "Names"), and `channel`, `via` and `automated` from the stored actor. A version's row says how it arrived (`origin`) and links to it. An account move reads as an address changing, not as the new address granting itself access. The owner alone sees that a fork was made, never by whom (§21).

The People / Automation filter applies to every row, not only reads. Pages hold 50 rows; the `before` cursor carries an exact position in each of the two sources, so rows that share a timestamp are never repeated or skipped at a page boundary. Responses are `private, no-store`. It is served by the `recordView` function, so it needs no function, and no public invoker grant, of its own.

---

## 18. Teams

Share a document or folder with a whole team, or with particular people — both, side by side.

### Grants record intent; effective sets record reality

Every grant list — `viewers[]`, `suggesters[]`, `editors[]`, `approvers[]` — takes entries of the form `team:{teamId}` alongside plain emails, and the server **expands them at write time** into the flat effective sets it already computes (§13):

```
viewers: ["ana@example.com", "team:design"]     ← the durable grant
members: ["ana@…", "bo@…", "cy@…", "owner@…"]   ← the flat effective set
```

Rules, the composite index and the single doc-list query are **completely unchanged**. That is the point: `members` is simultaneously the read gate and the query key, and the `list` rule is only valid because it is statically provable from an `array-contains` filter (§5).

*The alternative considered and rejected:* putting team ids directly in `members` and matching a custom claim. It works for `get`, but it breaks the provable `list` rule and trades a bounded write fan-out for a permanent complexity tax on the most security-critical rule in the file.

### Model

```
teams/{teamId}: { teamId, name, slug, ownerEmail, admins[], members[], createdAt, updatedAt }
```

Emails lowercased. Readable by its own members; **write server-only**, matching how `docs` and `folders` already behave.

`POST /team` (create / rename / delete), `POST /team-members` (add / remove, admin-gated). `/access` and `/folder-access` accept `team:{id}` entries with no signature change, and add one only for a caller who is in that team (`403` otherwise, in the same words for a team that does not exist). Granting expands a team to its people, invites each and answers with the effective members, so until 0.32.0 a stranger who knew a team's id could read its roster and mail everyone in it. A team already granted on the record may still change role or be removed by the owner, in it or not: that reaches nobody new. Member and administrator deltas read, authorize and write the team in one transaction. Removing a member also removes their administrator grant; the owner remains a member and can always manage the team. A native retry acknowledges its already committed result, including an administrator removing their own membership, before applying authority checks for a new mutation. Its bounded receipt (§17) preserves the original invitation delta without repeating writes over a later membership change. The access cascade still recomputes from current grants, parents and teams.

### Fan-out is bounded and reuses the existing cascade

Removing someone from a team must revoke access everywhere the team was granted: an `array-contains` query over `team:{teamId}` grants feeding the **same BFS recompute with per-node transactions** that folder-access changes already use. A 50-person team granted on 200 documents requires 200 document writes. For a small-team tool that is the right trade, and it is stated in `docs/architecture/overview.md` so nobody is surprised at 10,000 documents.

Three things fall out free because expansion is server-side: the presence mirror (§16) is keyed by email and needs no change; a PAT's ACL (§19) picks up team access with no change; and the public projection (§17) carries no team names.

### Not built

Nested teams · per-team roles beyond member/admin · team-owned documents (a document always has a person as owner; a team is an access grant, not a principal) · directory sync / SCIM.

---

## 19. Agent surface — tokens, MCP, CLI

One credential, two clients, one set of server logic. The MCP server and the CLI are **thin shells over the same endpoints the web app already calls.**

### Personal access tokens

Minted in account settings, `bsk_`-prefixed, **stored only as a SHA-256 hash**, shown once, named, revocable, with `lastUsedAt`. Sent as `Authorization: Bearer`.

A token carries the **same identity, and therefore the same ACL, as the person who minted it.** No service accounts, no impersonation, no second permission model.

Each use re-checks that the Auth user still exists, is enabled, has a verified email matching the token's identity, and still passes the identity gate. An Auth lookup failure refuses the credential. Disabling or deleting the user, changing their email or withdrawing verification therefore also cuts off personal tokens; a browser session is not the only credential revoked by those account changes.

*Why not OAuth 2.1, which the MCP spec prefers:* it needs an authorization server, a consent screen and token/refresh endpoints — a real subsystem, for a self-hosted tool whose users are largely the people who own the deployment. A PAT is roughly 120 lines, serves the CLI and MCP identically, and can be revoked by someone who has never heard of OAuth. Noted as the upgrade path if one-click client onboarding is ever wanted.

*That upgrade has been taken* (ADR 0014): apps now connect by signing in, as §23 specifies. Personal tokens remain the credential for CI, scripts and anything that cannot open a browser.

### Historical versions and immutability

Published versions and their existing review threads form a read-only archive. Current document ACL and expiry apply to every historical read. The current version alone accepts comments, replies, comment edits/deletes, thread state changes and all suggestion actions, including claim/release and idempotent retries. The Firestore rules check the head for every annotation/comment write; Admin SDK operations check it inside the writing transaction. A request racing publication fails rather than writing to an archive or retargeting the new head. The UI offers no mutation controls on historical versions and links to latest.

A version's record names its files, each stored once for the document and never changed (§4); older records name a prefix of their own. A draft save owns a unique `draft.storagePrefix` and adopts it transactionally only while its base is current. Publishing verifies both the head and observed draft pointer; cleanup deletes only that draft.

### Previous versions and write guards

Use `list_versions({id, limit:20, cursor})` or `bikeshed versions <id|link> --all --json` to discover published history. Pages are newest first, default 20, maximum 50; pass `nextCursor` as `cursor` until null. Each row has a pinned URL. History uses the document's current access rules and expiry. A missing or withdrawn version is an error, never a request for the latest version.

Read a chosen version with `get_document({id, version:"v2"})` and `get_comments({id, version:"v2", includeResolved:true})`, or `bikeshed get <id> --version v2` and `bikeshed comments <id> --version v2 --all`. Read results name `currentVersion` and `isCurrent`; historical write capabilities are false. Existing comments and suggestions remain readable as an archive. Older versions cannot be edited or receive, revise, delete, reply to, resolve, reopen, accept, reject, claim or withdraw feedback. Fork one to make a new, independent document with `fork_document({id, version:"v2"})`.

CLI `get`, `comments`, `fork`, and `open` preserve a version in a pasted `/d/<id>/<version>?k=...` URL. Feedback commands also preserve it as a write guard. `--version` must agree with the URL; conflicts fail. Keys are retained. Document-wide sharing, folder and lineage operations still address the document.

Before changing feedback, read the latest version and its feedback, then pass that `version` to every feedback tool (`--version` in the CLI). Pass `baseVersion` to `update_document` and `commit_draft` (`--base` on `bikeshed update` and `bikeshed commit`). A versioned URL supplies the CLI base too. If the head changes, the server refuses the write. Read the new head and reassess the request; never silently redirect a historical request to it.

### MCP — thirty-eight tools

`POST /mcp`, streamable HTTP, one Cloud Function, one rewrite, two protocol revisions (below).

| Tool | Purpose |
|---|---|
| `get_document_access` | owner-only complete direct, inherited and effective access; includes visibility, open editing, expiry and usable URL without source bytes |
| `set_document_access` | owner-only grant/revoke/role delta; invitations to newly effective readers |
| `get_folder_access` | owner-only complete direct, inherited and effective folder access; includes its visibility, expiry, usable URL and `inheritedReach` (§17) |
| `set_folder_access` | owner-only grant/revoke/role delta and subtree recomputation; invitations to newly effective folder readers |
| `set_document_visibility` | owner-only sparse patch of visibility, publicEdit and expiresAt; null clears expiry, omissions stay unchanged |
| `set_folder_visibility` | owner-only sparse patch of a folder's visibility and expiresAt, which open everything beneath it to read (§17 "A folder's reach"); recomputes the subtree; no open editing |
| `rename_folder` | rename a folder the caller can edit |
| `move_folder` | move a folder the caller owns into a writable parent; omit parent for root; reject cycles and recompute access |
| `delete_folder` | owner-only; move the folder to the Trash with everything beneath it, other people's documents included (§4 "The Trash"); deletes nothing |
| `trash_document` | owner-only; move a document to the Trash, its owner's alone and read-only until restored; deletes nothing |
| `restore_from_trash` | owner-only, and for a built-in any superadmin's; bring a document or folder (`kind`) back with every grant, into its folder while that is there and not in the Trash, else the root; a folder brings back its batch |
| `list_trash` | the caller's own documents, templates, design systems and folders in the Trash, and for a superadmin every built-in in the Trash (§4), newest first, with the `space` each is in (`Documents`, `Templates` or `Design systems`), whether it is `builtIn`, when it went and when it will be deleted forever (`deletesAt`), its `batch`, the folder it went `with` and the one it `was` in. No tool deletes anything forever, and `POST /purge` refuses every token (§4 "Deleted forever") |
| `list_versions` | published versions ordered by publishedAt and id descending, limit 20/max 50, cursor/nextCursor, pinned URLs; each with its `origin` and whether it was `automated`, and for a member `publishedBy`, `channel` and `via` (§17), which a link holder is not told |
| `list_documents` | the caller's documents, with visibility, current version, where each is filed (`filedIn`) and its `space` |
| `list_templates` | what the caller can start from (§26): `yours`, `shared`, `usedBefore` and `builtIn`, what the platform folders hold, each item a template or a design system with its description, its folder's path (`Built in ▸ Career` for a built-in), its stored cover when it has one (`thumb`) and, for a template, its own design; `query` narrows by words, `space` to one kind |
| `get_document` | the document's `AGENTS.md` first, under `agents` with the rule (§26), then metadata, its address and where it is filed, + the content: an HTML document as a Markdown **reading** by default, `as: "source"` for the HTML; a Markdown document as its source; a design system as its `DESIGN.md`; one file of the version by `path`, text as text and anything else by size and hash; in pages, by `offset` ("Reading a document" below) |
| `publish_document` | create a document from content, with the files beside it in `files` (§24), optionally at a chosen `id`, saying whether that id was taken (`requestedId`, `idTaken`, §4), where it is filed and who can read it there (`filedIn`, `access`, §13), and the `cursor` to watch it from |
| `fork_document` | copy a version of a document the caller can read into one they own (§21), with `filedIn` and `access` |
| `get_lineage` | what a document was forked from and, for its owner, its forks (§21) |
| `update_document` | commit a new version of an existing document from `content`, the page, `files` beside it, or both; every file it is not sent is kept (§24); given the `baseVersion` it was revised from, refused when another version is current; refused while anybody has the document open in the editor; refused when `content` holds a NUL byte, which a picture read as text has and a page does not; and it counts the open threads the new version leaves behind (`threadsLeftBehind`) |
| `commit_draft` | publish the draft as the next version, through the in-app commit's own gates (§6a) |
| `suggest_edit` | propose replacing a passage with new text, for a person to accept or reject (§22); `threadUrl` opens the document on it |
| `revise_suggestion` | change the caller's own pending suggestion; what it said before is kept (§22) |
| `withdraw_suggestion` | take back the caller's own pending suggestion; its thread stays, closed (§22) |
| `accept_suggestion` | accept a pending suggestion, for the owner or an approver: its change is made in the draft (§22) |
| `reject_suggestion` | decline a pending suggestion, for the owner or an approver, with a reason (§22) |
| `list_folders` | every folder the caller can see, each with its full path and how many can read it (`readers`, `shared`) |
| `get_folder` | who can read one folder: everyone by email (the first 25, then a count), its editors, its teams, each named only to its members (§13), and `throughFolders`; with `k`, for a non-member, one level of what a folder's link opens, read-only (§17) |
| `create_folder` | create one, optionally inside another; `space` (`documents`, `templates`, `designs`) for one at a space's root (§26) |
| `set_folder_design` | a folder of documents' design system, inherited by its subfolders, or none (§25); owners and editors of the folder |
| `move_document` | file a document the caller owns into a folder, or back to the workspace root, saying who can now read it (`access`) |
| rename_document | change a document's title, its address (its owner's alone), or both; its id never changes, and every address it has had still reaches it unless retired (§4) |
| `get_comments` | **unresolved feedback, each with its anchored quote**, each comment with its `channel` and, when not from the browser, `via` (§17), oldest thread first, at most 50 with `truncated` when there were more; `awaitingReply` marks a thread a person spoke last in on the current version; `threads` fetches only the named ids; `version` names an earlier version, whose threads any reader of the document may read; each thread's `url` opens the document on it (§6e) |
| `get_changes` | what happened since a cursor, in recorded order: comments, threads, suggestions, versions, and changes to the document's title, folder, visibility, expiry, trust and sharing; `since` is required; with `needsReply` and the document's `state` (ADR 0016) |
| `add_comment` | start a thread on one passage, found by its quote; `threadUrl` opens the document on it |
| `reply_to_comment` | respond in a thread; `threadUrl` opens the document on it |
| `resolve_thread` | close a thread on the current version that is not a suggestion, leaving a note that says so (§6) |
| `reopen_thread` | open such a thread again, with a note |

`list_versions`, `get_document`, `fork_document`, `get_lineage`, `update_document`, `suggest_edit`, `revise_suggestion`, `withdraw_suggestion`, `get_comments`, `get_changes`, `add_comment`, `reply_to_comment`, `resolve_thread` and `reopen_thread` take an optional `k`: an unlisted document's key, for a caller who is not a member and whose account holds no link grant. Without it such a document answers exactly as an id that does not exist (§17). The four that only read — `list_versions`, `get_document`, `fork_document` and `get_lineage` — also take a shared folder's key, which opens what is beneath the folder to read and nothing else; `get_document` then says `viaFolder: true` with every `can…` false, and every other tool refuses that key in words rather than as an absent id. The CLI accepts the link itself wherever it takes an id, because the link is the only place a person holds the key.

`fork_document` and `get_lineage` use the same optional key as their read proof (§21). `revise_suggestion` and `withdraw_suggestion` also take `k` to read the document; the suggestion must still be the caller's own, pending, and on the current version (§22). A key never substitutes for membership on `accept_suggestion`, `reject_suggestion`, `commit_draft`, `rename_document` or `move_document`.

### Two protocol revisions on one endpoint

`/mcp` answers MCP 2025-06-18 and 2026-07-28, chosen per request, never per connection (ADR 0051). A request whose `params._meta["io.modelcontextprotocol/protocolVersion"]` names 2026-07-28 is answered by that revision; one that names no revision, and every `initialize`, by 2025-06-18, exactly as before. There is no session to remember either way: every request carries its own credential, and every request in either revision needs one.

| | 2025-06-18 | 2026-07-28 |
|---|---|---|
| Discovery | `initialize`, then `notifications/initialized`; `ping` | `server/discover`, optional, any time |
| Capabilities | `tools`, `resources` | `tools`, `resources`, and `extensions` naming `io.modelcontextprotocol/skills` |
| Methods | `tools/list`, `tools/call`, `resources/list`, `resources/templates/list`, `resources/read`, `skills/list`, `skills/get` | the same |
| Batches | answered in order, inside one 200 | refused per message, `-32600` |
| Headers | `MCP-Protocol-Version` read only to spot a modern header without modern `_meta` | `MCP-Protocol-Version` equal to `_meta`'s; `Mcp-Method` equal to the method; `Mcp-Name` equal to the tool or the URI on `tools/call` and `resources/read`; otherwise 400, `-32020` |
| Results | as they always were | `resultType: "complete"` and `_meta["io.modelcontextprotocol/serverInfo"]` on every one; `ttlMs: 300000` and `cacheScope: "public"` on `server/discover`, the three lists, `resources/read`, `skills/list` and `skills/get` |
| Unknown method | 200, `-32601` | 404, `-32601` |
| Unknown tool | `-32601` | `-32602` |
| Resource not found | `-32002` | `-32602` |

A `_meta` naming any other revision is 400, `-32022`, with `data: {supported, requested}`. `server/discover` lists both revisions, newest first. Every refusal carries `Cache-Control: private, no-store`, like every other answer of this function.

Everything cacheable is the same for every caller, so it is public for five minutes, as `/skills/` is. The extension is declared only to a 2026-07-28 client, because its specification declares support in `server/discover` and nowhere else, and that is where a host that loads skills looks; `initialize` gains only `resources`. The supported revisions are one constant: taking 2026-07-28 out of it refuses every modern request with `-32022` naming 2025-06-18 alone, which a client following the specification retries on.

### Watching a document: `get_changes`

An agent that publishes a document watches it for what people say. `get_changes` reads the document's change log (§4, ADR 0016) after a cursor.

**`since` is required.** A poll that starts from an unknown point returns nothing, and nothing reads as nothing happened. So the server never picks the starting point. It is one of:
- a cursor from an earlier result: the events after it;
- `"last"`: the cursor this credential was last given for this document, or the log's start when it has none, said as `resumedFrom: "start"`;
- `"all"`: the log from its start.

A cursor is bound to its document. One from another document, a malformed one, or one of an unknown version is refused, never read as "start over" or "now". A positioned cursor requires all of seconds, nanoseconds and a nonempty event id that is one safe path segment, within Firestore timestamp bounds. A start cursor omits all three position fields. It grants nothing, so it is not signed.

**Where a cursor comes from, and only a poll moves one:**

| Result | Carries a cursor | Saves it as `"last"` |
|---|---|---|
| `get_changes` | the position after the last event read | always |
| `publish_document`, `fork_document`, `POST /publish` | the head of the new document's log | yes |
| `get_document` | the head of the log, to start watching from | only if none is saved |
| `update_document` and every other write | none | no |

A write's cursor would sit at the head of the log, past events recorded since the caller's last poll that it has not seen. So an update hands none back.

**Each response** carries `cursor` (the same value back on a quiet poll), `more` (call again now; pages are 100 events, cut on `(at, eventId)`) and `retryAfter` in seconds, because there is no rate limiter. It also carries:
- `events`, in recorded order, each with its `id`, `type`, `at`, `channel`, `automated` and, for anything but a person in the browser, `via` (the credential in words, §17), and `by`, the email joined at read time. A comment carries its `body` and `quote` read from the source, and a deleted one drops out. A `version.published` carries its `origin`. A `fork.created` is dated to the day, never by whom (§21).
- `needsReply`: the threads in this page a person is waiting on. That means the current version, open, with the latest comment that is not a server note written in the browser. Never an agent's comment, so two agents cannot keep answering each other.
- `state`: the document now. Its version, title, `filedIn`, readers, visibility, expiry, trust, open threads and pending suggestions, whether a draft exists (to editors only, as the app shows it), and what the caller may do.

**Filtering:**
- **What the caller caused** is left out unless `includeMine`. That means an agent channel and this token: the rules pin a browser write's channel to `web`, so a browser comment signed with an agent's token is still reported.
- **Audience** follows the gates that exist. Readers see reader events. `isDocEditor` adds editor events: moves, visibility, a date making it private (`doc.expired`), trust and sharing, as the activity panel and the `acl` log are gated. The owner adds `fork.created`.

From a shell, `bikeshed changes <id> --since <cursor|last|all>` reads every page and prints the cursor to pass next. `--wait` keeps checking until something happens, at most every 30 seconds or `retryAfter`, and exits 3 with the cursor when `--timeout` runs out.

`get_comments` is what earns the whole surface. Because every annotation stores `exact`/`prefix`/`suffix`, a comment comes back **with the passage it is about**, so an agent knows what to change without fetching and diffing the document. That closes the loop this product exists for.

Efficiency rules, because agent context is the scarce resource: `get_comments` returns, per thread, its id, the address that opens the document on it, quote, section, whether it is resolved and whether a person awaits a reply, a suggestion's replacement, state and earlier revisions, and each comment's id, time, author, channel and body, and nothing else; `list_documents` is metadata-only; `get_document` returns an HTML document as a **Markdown reading** and a Markdown document as its **source**, never rendered HTML with its embedded stylesheet; responses are capped, and say so. `list_documents` pages with a cursor, `list_folders` says `truncated`, and `get_comments` returns the 50 oldest threads and says `truncated` when there were more; it orders by `createdAt`, the server's clock on every thread (§4), through a composite index on `(resolved, createdAt)` that the emulator does not demand and production does. A deploy ships the functions before that index finishes building, so until it is ready the query reads every thread in order and drops the resolved ones itself: the same answer, at more reads. `list_folders` counts each folder's readers and names none; `get_folder` names them for the one folder an agent is about to file into, because two hundred folders of email addresses would flood the context. A page of content is 200,000 characters, and `truncated` says when there is more. The CLI does not stop at one page: its output lands in a file, not a context, so `bikeshed get` reads every page of a reading, and a cut source whole through `/content`, behind the same read checks.

### Reading a document

An HTML document's source is the page as authored: stylesheets, scripts, inline SVG and base64 images that fill an agent's context and say nothing to it. So `get_document` returns it, by default, as a **reading**: Markdown made from the version's entry by `lib/markdown/reading.ts` (ADR 0030). It is a view, like the crawler text (§17): never hashed, so a change to its rules mints no version of anything. It is made once for the version's bytes and kept beside the version (`lib/markdown/stored.ts`, ADR 0033), so a later page or a later read converts nothing; a kept reading is named by everything that decides its body, the rules included, so one made by other rules or for other bytes is never served. The front matter is composed on every request. A Markdown document is not converted; `get_document` returns its source, whatever `as` says.

- **It says what it is.** Every reading opens with YAML front matter whose values are JSON strings: `reading` (a fixed sentence: a reading made for agents, not the source, never to be sent back as an update, and quoted by its words rather than its Markdown), `title`, `document` (the reader address), `version`, `original` (the source's `/content` address), `original-through` (`as: "source"` and `bikeshed get --source`), `left-out` (always styling and layout, then non-zero counts of scripts, stylesheets, figures drawn in code, embedded frames, inline images, hidden elements and form controls) and, when they apply, `warnings`: that a script builds the page, so the reading may be missing most of it (a script, and under 200 letters and digits of text), or that the page was too long to read whole. A source never carries front matter. The result says it outside the text too: `as: "markdown"`, the text under `markdown` rather than `source`, and `original: { as, url, files, download? }`, all of them before the text, which comes last.
- **No HTML reaches it, and no escaping.** Scripts, stylesheets and comments are removed and every `data:` or `blob:` attribute value emptied before anything is parsed, by a linear scanner, because a page can be 25 MiB of base64. Anything Markdown cannot say becomes its text or a bracketed placeholder: `[image: alt]` for an inline image, `[video: name](url)`, `[embedded: title](url)`, `[figure: label]` for SVG, canvas and MathML, and for any element with `role="img"` and an `aria-label`, which reads as its whole label and none of its cells. Hidden elements and form controls are dropped. Text is left unescaped, so its words are the words a quote is located in (`lib/quote.ts`). Where a `span` or `a` touches another with no whitespace between, the reading puts a space, except between two single characters and inside code, and a quote carrying that space is still found (ADR 0032). Lists read as `- ` and `N. `, and a bullet an author typed into an item is not repeated. It is not a defence against prompt injection: no CSS is evaluated, so text a class hides still appears.
- **Its addresses are absolute.** References resolve against the entry's own `/content` address; inside the version they carry the key as `~<k>` only when a link or folder key is what opened the document, never for a member's or a public read. Only http(s) and mailto survive; any other scheme keeps the text and drops the address.
- **It is bounded, by length and by cost.** At most 8,000,000 characters are parsed after the strip; past that the reading stops and says so (`STOPS_EARLY`). Length does not bound cost, because a long run of siblings is quadratic in the converter and deep nesting in its parser, so the conversion runs in a worker within a budget (`lib/markdown/budget.ts`, ADR 0034): 8M characters within 20 s, then 2M within 12 s, then 250K within 8 s, each with a 512 MiB heap, one conversion at a time per instance. A shorter attempt's reading says the page was too complex to read whole (`TOO_COMPLEX`); when none fits, the body is empty and the warning says the page could not be read (`UNREADABLE`). Either is `cut`, and is kept like any other reading, so a page costs its budget once.
- **It comes in pages, from one version.** `offset` (characters, default 0) starts a page; `total` is the whole length and `nextOffset` where the next page starts. A page never ends inside a surrogate pair, the pages of a source concatenate to its stored bytes exactly, and `offset` without `version` is refused, so a publish between two pages cannot splice two versions together. A walk counts as one automated read: only the first page records one.
- **It is never the source.** `update_document` refuses content without an HTML tag for an HTML document, naming `as: "source"`, because a reading sent back would be published as the page. What gets past it, a reading of a page whose code samples contain tag text, is the reason the front matter says so first. For a Markdown document it refuses content that opens with Bikeshed's own front matter, a reading's or the `.md` address's, named by its notice line, because it would be published as the document's first lines; an author's own front matter has no such line and publishes (ADR 0042).

`GET /d/:docId.md` (§2) answers an agent that has only an address: an HTML document's reading, or a Markdown document's own source under front matter that says so, never a reading made back from its HTML (ADR 0042). A document page whose head is spliced (§17) names it in `<link rel="alternate" type="text/markdown">`.

There is no anonymous MCP access. Publishing always attributes to a real account and stamps `publishedVia: "mcp"`.

`list_documents` and `get_document` report `expiresAt`. Owner management tools may inspect and change access/settings on expired documents, including clearing or extending expiry; content writes remain refused until expiry no longer holds. `set_document_visibility` requires at least one of `visibility`, `publicEdit` and `expiresAt`; omission preserves a field and null clears expiry. The CLI accepts ISO-8601 timestamps with a timezone or `none`. Private disables open editing; remaining unlisted preserves the key. This shared operation uses a transaction for settings so omitted values come from the current record.

**The folder tools are an access surface, not a filing surface.** A document's effective members are its own grants unioned with its folder's (§13), so moving a document between folders changes who can read it. `move_document` therefore requires the real editor set (`isDocEditor`) on the document — not open editing, which would let any account file someone's document into its own folder and become a member — and `canEditFolder` on the destination, and goes through `persistDocMembership` so the presence mirror and the public projection move with it.

`list_folders` returns whole paths rather than a tree to walk. An ancestor the caller is not a member of renders as `…`: membership cascades downward only, so a grant on a child leaves its parent invisible, and neither its id nor its omission would be a true answer.

`rename_document` is the workspace list's rename through the same `renameDocument` (`lib/rename.ts`) that `POST /organize` calls: `canEdit` with no link key, at most 200 characters, `title` and `slug` and nothing else (§4), and the public projection follows. Unlike the list it refuses an expired document, as every write tool does. A document's own `<title>` is content and is not rewritten, so a link preview still shows it (§17).

`rename_document` takes `id` and at least one of `title` and `address`. Both are checked before either changes. It returns `{ id, title, address, url }`, plus `aliases` when the address moved. Every result with a `url` carries `address` beside it. `list_documents` rows, lineage hops and a folder link's documents carry `address` too. Any `id` takes the docId or any unretired address.

Management is available under the same identity and role checks as the web app (ADR 0017). The management tools take `id`; access writes take `add: [{principal, role}]` and/or `remove: [principal]`. Emails and existing `team:<id>` principals use the four existing roles. Access reads/writes return `{id, kind, owner, direct, inherited, effective}` plus document visibility, publicEdit, expiresAt and its usable URL. They are owner-only; inherited rows retain the existing hidden-path and team naming policy. Removing a direct grant does not override inheritance. Newly effective readers receive invitations; repeating a grant or changing only its role does not send another invitation.

Renaming a folder requires edit rights on it. Moving a folder or a document requires being its owner, because moving changes who can read it, and edit rights on the destination. Deleting a folder is owner-only and moves it to the Trash with everything beneath it, returning `{id, batch, folders, documents}`: how many went. Folder moves and the Trash send no invitations. Nothing is deleted permanently through this surface, and team administration and script trust remain outside it. HTTP and MCP call the same implementation.

**An agent proposes, and decides with its person's role** (ADR 0015). `suggest_edit` takes the passage as a reader sees it — no markup — and finds it in the current version's RENDERED entry without a DOM (`lib/quote.ts`): exactly, inside one block, with a prefix or suffix to choose between repeats. A space in the quote or its context may stand where a `span` or `a` touches another with nothing between, because the reading prints one there (ADR 0032). The anchor stored holds the page's own text, never the quote as sent. It refuses a passage that is not there, that repeats with nothing to tell the copies apart, or that spans a block or a line break, each with what to do instead. The anchor it stores is the one the browser's strict resolver will find; a fixture of golden cases is asserted by both (§22). An agent whose person is the owner or an approver decides a suggestion on the current version. `reject_suggestion` is `changeSuggestion` exactly as the app's Reject, with the reason in the generated note and the caller's actor in `decidedBy`. `accept_suggestion` takes the app's four steps — claim, make the change in the draft, save it, record — with the change made in the source by `lib/apply.ts` rather than typed into a page (§22), and mints no version: `commit_draft` publishes the draft through `commitDraft`, the in-app commit's own code, gates and all. Both write to the draft only while nobody has the document open in the editor (§6b). The role is checked in the tool, because a token never reaches the endpoint's check: `claim`, `accept` and `reject` on `/suggestion` refuse a token. `functions/test/suggest-edit.test.js` pins the tools whose names close anything to exactly the ones this section lists, so a new one cannot arrive unexamined. What an agent proposed it may change (`revise_suggestion`) or take back (`withdraw_suggestion`) until it is decided — its person's own suggestions, on the current version, where every pending one is. Neither erases anything (§22). `get_comments` reports a suggestion's `replacement`, `state` and `revisions` (each with its `channel` and, when automated, its `via` words, never its token's id); `get_document` reports `canSuggest`; and `update_document` from a caller who may only suggest names `suggest_edit`.

**An agent raises points as well as answering them.** `add_comment` finds its passage exactly as `suggest_edit` does, with the same refusals, and writes the annotation and its first comment in one transaction, stamped with the caller's actor. The transaction rechecks the current version, read authority and expiry after locating the passage. If publication wins, the call refuses the newer version rather than opening a thread on a replaced head. Anyone who can read a document may comment on it, as in the browser. The anchor is stored with `strict: true`, because its offsets mean nothing in the page (§6). Nothing caps how many threads an agent opens, as nothing caps a person. Like every thread it stays on its version, and it holds back a new version saved in the app, but not `update_document`: the comment gate is the in-app commit's alone (`lib/review.ts`).

**An agent closes what it dealt with** (ADR 0015). `resolve_thread` and `reopen_thread` do what any reader does with the panel's button, under the same two rules the browser's write is held to: whoever may read the document may, and never on a suggestion, which is decided rather than resolved. They act on the current version only; an earlier version's threads are the record of its review. A token cannot write Firestore, so they go through `lib/threads.ts` in a transaction, and unlike the app each change leaves a generated note in the thread — "Resolved." or "Reopened." — stamped with the caller's actor. The generated note is also the operation's durable retry receipt: a lost transaction acknowledgement cannot repeat the decision or overwrite a later opposite decision. Resolving hides a point from the person who raised it; the note, and the comment notice it sends them (§14), are how they hear an agent closed it, and the panel lets them reopen it. A retry that changes nothing writes nothing.

One resolver authorizes every "put this inside that folder" in the system — `resolveFolderTarget` in `functions/src/lib/folders.ts` — used by `createDoc`, `createFolder`, both halves of `organize`, three MCP tools (`publish_document`, `create_folder`, `move_document`), and `lib/fork.ts`, which `forkDoc` and `fork_document` share. It authorizes with `canEditFolder`, which is the question all seven are asking.

### CLI — `bikeshed`

Deliberately distinct from `scripts/*.mjs`:

| | `scripts/*.mjs` | `bikeshed` CLI |
|---|---|---|
| Who | whoever owns the deployment | any signed-up user |
| Credential | Admin SDK / gcloud, `--account` required | personal access token |
| Talks to | Firestore and Storage directly | the deployment over HTTPS |
| Purpose | provision, withdraw, tear down | publish and revise documents |

Commands: `login`, `logout`, `publish <file|folder>`, `update <slug> <file|folder|files…> [--base <v>]`, `fork <slug>`, `lineage <slug>`, `list`, `get <slug>`, `comments <slug>`, `changes <slug> --since <cursor|last|all> [--wait]`, `comment <slug> <text> --body <text>`, `reply`, `resolve <slug> <thread>`, `reopen <slug> <thread>`, `suggest <slug> <text> (--with <text> | --delete)`, `revise <slug> <thread>`, `withdraw <slug> <thread>`, `accept <slug> <thread>`, `reject <slug> <thread> [--reason <text>]`, `commit <slug>`, `open <slug>`, `folders`, `folder <id>`, `mkdir <name>`, `mv <slug> <folder|root>`, `rename <slug> [<title>] [--title <title>] [--address <address>]`, `skills [install <dir>]`, plus `publish --watch`. Every command takes `--json`. Successful commands print one JSON result per operation; watch mode prints one per publication. Prompts and human notices go to stderr. `open --json` returns `{url}` including a supplied link key, while both login flows return `{origin, saved, via}` without the token (`via` is `browser` or `paste`). `--version` on its own prints the CLI's version, read from its own `package.json`, which is also the version its `X-Bikeshed-Client` header reports. `comments` prints a suggestion's replacement and state under its quote. `suggest` demands exactly one of `--with` and `--delete`: an empty `--with` is too easy to send by accident to be the way to ask for a deletion.

`update` sends one `.md` or `.html` through `update_document`, and a `.zip` as raw bytes to `POST /publish?update=`. The name decides: a zip under any other name, a `.docx` or a `.pptx` among them, is a file like any other and is laid over by name, its bytes intact. `publish <folder>` and `update <slug> <folder>` send a folder as one stored zip: the walk never follows a symbolic link, leaves out what the deployment leaves out and says so on stderr, and refuses before sending a folder the deployment would refuse — over a limit, a path over 256 bytes, no page, or two pages that could each open first. A folder over 25 MB sends its largest pictures, films and recordings through `POST /media` sessions first, in 8 MiB chunks that resume from what Storage says it holds, until the rest fits one request, which names them (§24); on an update it hashes each one and sends none the document already stores, naming it with `have=`. A folder can hold 500 MB, a picture, film or recording 200 MB, anything else 25 MB. An agent whose files are larger than `files` takes (10 MB) publishes through the CLI. `update <slug> <files…>`, or one file that is not a page or a zip, sends them with `merge=1`: a file inside the current folder at its path from there, one outside it by name. Its output counts the files changed, unchanged and removed, and says where each loose file went. `--watch` follows one page and refuses a folder or loose files. `--base <v>` sends the version the file was revised from, as `baseVersion` by either path. Either refuses if another version is current, with a 409 that names it.

`publish` prints where it filed the document and who can read it there, from the `filedIn` and `access` that `POST /publish` returns. With `--json`, it also prints the `cursor` to watch from, as `fork --json` and `get --json` do. `folders` counts each folder's readers, and `folder <id>` names them, from `get_folder`.

`changes` reads every page of `get_changes` before printing, and ends with `next: --since <cursor>`. `--since` is required. `--wait` checks again every `--interval` seconds (at least 30, and at least the server's `retryAfter`) until something happens, then exits 0. When `--timeout` runs out it exits 3, and still prints the cursor to resume from.

`publish --id <id>` asks for the docId. When the deployment answers with a different one, because the id was taken or because a deployment too old to know the parameter ignored it, the CLI says so on stderr, which keeps `--json` output parseable.

`mv` requires its destination and spells the root as the literal word `root`. The MCP tool encodes the root as an OMITTED `folder` — JSON-RPC has no empty string to send, since `missingArguments` rejects one — but a positional argument left off by accident would silently unfile a document and revoke the access its folder granted, so the CLI does not accept the omission.

### Universal agent instructions

`docs/agents/agent-guide.md` is the source of truth. A build step copies it to `app/public/llms.txt` byte for byte and **CI asserts the two match**, so hosted instructions can never drift from the repo's.

A second, build-only step stamps the copy in `app/dist`: the token `https://<deployment>` becomes the deployment's own origin, resolved `BIKESHED_PUBLIC_ORIGIN` → the `domain` in `config/deploy.json` → nothing, in which case the placeholder is served as written and the build says so on one line. **Only `app/dist` is ever stamped.** That is what keeps `check:agents` a byte comparison and keeps a deployment binding out of the tree, where `check-secrets.sh` — which matches by shape — could not see a custom domain. A `<deployment>` that survives a stamp fails the build, so a placeholder written any other way cannot ship unresolved. `/.well-known/mcp.json` advertises the endpoint; every URL in it is relative and nothing stamps it.

### Management commands

`bikeshed access document <id>` and `bikeshed access folder <id>` inspect access; `--add <comma-separated principals> --role <role>` and/or `--remove <principals>` change it. Adding requires an explicit role. `bikeshed visibility <id>` reads settings; optional `private|unlisted|public`, `--public-edit true|false`, and `--expires <ISO timestamp|none>` patch them. `bikeshed visibility folder <id|link>` maps to `get_folder_access` and `set_folder_visibility`, and refuses `--public-edit`; `visibility document <id>` names a document explicitly. `bikeshed folder <link>` passes a folder link's key to `get_folder`. `bikeshed rename-folder <id> <name>`, `bikeshed move-folder <id> <folder|root>` and `bikeshed delete-folder <id>` map to the three folder tools. `bikeshed trash <id|link>` maps to `trash_document`, `bikeshed trash folder <id|link>` to `delete_folder` (as `delete-folder` does), bare `bikeshed trash` to `list_trash`, and `bikeshed restore [folder] <id|link>` to `restore_from_trash` with its `kind`. All support human-readable and `--json` output.

### Skills

`claude-plugin/skills/<name>/SKILL.md`, in the Agent Skills convention: YAML frontmatter carrying `name` and `description`, then Markdown. Five of them — `bs-publish`, `bs-comment`, `bs-folder`, `bs-share`, `bs-design` — one per job the surface exists for, named short because people type them: `bs-` and one word, so each description has to say Bikeshed. `llms.txt` is the short form every agent reads; a skill is the long form, loaded for the task that needs it.

In the repo they name `https://bikeshed.now`, so anything reading them directly gets an address that works. The same build step copies them to `app/public/skills/` with that address swapped back to `https://<deployment>`, with a generated `index.json` built from the frontmatter, and the same stamp reaches the `app/dist` copies, so a deployment serves the skills that describe **what that deployment can do**, at the address it is actually reachable at. The list of files to stamp is derived from the `claude-plugin/skills/` directory rather than enumerated, so a skill cannot be added or renamed and left unstamped. `bikeshed skills install <dir>` writes them wherever a harness reads skills from; it needs no token, because they are public files, and it validates each name against `^[a-z0-9][a-z0-9-]*$` before it uses it as a directory.

`.claude-plugin/marketplace.json` makes the repository a Claude plugin marketplace listing `claude-plugin/` as its one plugin, for the deployment at `https://bikeshed.now` only, because a catalogue in one repository can name one address. It sets no `version`, so a commit decides what is new. A push reaches anyone syncing it ahead of CI. Anyone browsing the catalogue sees its entry's description and homepage over the manifest's, so the warning to someone running their own deployment lives there.

`/mcp` serves the same skills under the MCP Skills extension (SEP-2640), for a host that loads skills from the servers it connects to, as Claude Code does from 2.1.331 over 2026-07-28. Each file is a resource at `skill://<name>/<path>`: `skill://bs-design/SKILL.md`, `skill://bs-design/references/design-rules.md`. `skills/list` gives each skill's frontmatter and every one of its files with its `sha256:` digest and size in bytes; `skills/get` gives one by its SKILL.md's URI, and an unknown one is `-32602`; `resources/read` returns a file's text as `text/markdown`; `resources/list` lists every file, so a host without the extension can still read them. There is one page, and a cursor is `-32602`. No directory is read with `resources/directory/read`: the full list is already in every entry.

Cloud Functions uploads `functions/` alone, so `tools/build-agents.mjs` also writes `functions/src/generated/skills.ts`, each file exactly as `app/public/skills/` holds it, with the frontmatter parsed at build time; `check:agents` byte-compares it with the rest. The function stamps the placeholder with its own `publicOrigin()`, so a skill read over MCP names the address the tools return, and its bytes and digest are those `GET /skills/` serves from a deployment whose two origins agree. A host checks every file it reads against its digest and size and the frontmatter against a YAML parse of the file, so `functions/test/mcp-skills.test.js` checks the same three, the last with a real parser.

Kept true by `functions/test/skills.test.js` rather than by intention. Every `bikeshed …` command and every MCP tool name a skill or the guide mentions must exist, **and** every tool and command that exists must be named in the guide — the second direction being the one that catches a capability nobody is told about. Every `bs-…` a document mentions must be a skill that exists, and no document may call a skill anything else. A skill naming an absent command is worse than no skill: an agent believes it.

### Not built

Scopes on any credential (§23) · service accounts · webhooks · a REST API distinct from these endpoints · SDKs in other languages · rate limiting beyond CDN caching · document deletion, team administration or script trust through the agent surface · server-sent events, `subscriptions/listen`, prompts, sampling, logging or multi-round-trip requests over MCP · `resources/directory/read`.

---

## 20. Export marking

Exports carry an optional marking, resolved at **publish/upload time**, not at export time — otherwise a reader exporting would apply *their* default, when the marking is the owner's policy.

```ts
type Marking = { enabled: boolean; label: string; footer: string };
// footer supports {year} {date} {title} {version} {user}
```

| Layer | Where | Who writes it |
|---|---|---|
| Per-document (authoritative at export) | `docs/{docId}.marking` | server, via `POST /marking` (owner-only) |
| Account default (seeds new documents) | `users/{uid}.defaultMarking` | client, own-uid |
| Deployment default (seeds accounts) | `VITE_EXPORT_MARK*` | operator |
| Off | — | the default |

### The mechanism

Stamp styles are set **inline with `!important`**. An important inline declaration outranks any selector-based author `!important` rule, so hostile bundle CSS cannot suppress the locked properties. Hiding vectors are locked — box (`display`, `visibility`, `opacity`, `transform`, `scale`, `rotate`, `translate`, `offset-path`, `mask-image`, `mix-blend-mode`, `filter`, `clip`, `clip-path`, `content-visibility`, `max-height/width`, `overflow`, `zoom`) and text (`-webkit-text-fill-color`, `-webkit-text-stroke`, `text-indent`, `text-shadow`, `letter-spacing`, `word-spacing`, `white-space`, `text-transform`).

Rendering happens in a print iframe sandboxed `allow-same-origin allow-modals` with deliberately **no** `allow-scripts`. Generated stamp nodes are manual popovers in the top layer: authored `html` or `body` transforms, filters and containment cannot move or clip them while leaving the document visible. Their `position: fixed` boxes repeat on every page without modifying authored ancestor styles. A browser without this placement API refuses a marked export with a visible error rather than printing a suppressible stamp. `{year}` is computed at export time.

**The export waits for the page's files.** The print frame asks for every file beside the page again, and a member's SVGs are never cached (§17), so print() is called only once the frame's document has loaded, every picture is complete and no font is loading, and never in the task that wrote the frame. It looks every 50 ms from the app's window, because WebKit runs no parent listener on a frame sandboxed without `allow-scripts`. A lazy picture or frame is made eager in the snapshot, since the print frame has no viewport to bring it into view. At most 15 s after the press it prints what has arrived and tells the reader how many pictures had not. From the first second the reader sees "Preparing the print…" until the dialog opens, and a press during the wait starts no second print.

**The export imposes no page geometry.** The document's own `@page` — or, absent one, the print dialog — decides size and margins; `@page` cascades by order, so a rule of ours would beat the document's and a fixed-size deck would spill every slide across two pages. The stamp nodes go **first** in `<body>`: anything after a document's final forced page break opens a page of its own, and a fixed box is positioned the same wherever it sits.

**Artboards download at their own size** (`export/image.ts` `downloadArtboards`, [ADR 0047](adr/0047-artboards-download-as-images.md)). A document with artboards (§6d) names its image export **Download images…**, and the dialog lists every artboard, chosen, with its size: one downloads as a PNG, several as one stored zip named for the document (`export/zip.ts`, written here because the app has no room for a dependency), each file named by its order, title and pixels. Each is rendered from the same inert copy as any PNG export, with its width and height pinned and nothing scaling it, so the image is exactly its declared size, or twice that for sharp screens, whatever size the reader's window shows it at. The marking is stamped onto it as onto any image export, so a deployment that marks its exports marks these too, and one that does not leaves an ad as it was made.

**Image exports contain authored content, not the reader's decoration.** SVG serialization strips highlight wrappers, suggestion labels and peer overlays from a clone; a painted highlight is never in it. PNG rendering uses an inert copy of the document at the reader's viewport, strips the same decoration before computing styles, and leaves the reading frame untouched. Ancestors and authored styles remain so the selected section or diagram keeps its layout. The owner's marking is then applied to the exported SVG or PNG, including for public and unlisted readers.

**Where the export is reached.** The viewer toolbar's **Print** button, just before the More menu. On a phone (≤ 600 px), where the toolbar has no room for it, the More menu's **Print or save as PDF** instead — one or the other, never both, decided by the same width test.

**The browser's print reaches this export.** Cmd+P / Ctrl+P on a document page is routed to it — heard on the frame's window as well as the app's, because the reader's focus is usually inside the document. File → Print fires no event that could be redirected, so the page prints acceptably by itself: the chrome presentation mode hides is hidden on paper, and the frame is opened to its content's full height on `beforeprint` so the document paginates rather than printing as one clipped box, then closed again with the reader's scroll position restored. That path carries **no stamp** and prints what is on screen, highlights included. Where the engine delivers no events from the frame (§6), Cmd+P with focus inside the document is this path too. It grants nothing the reader lacked: the content proxy serves `/content/{docId}/{versionId}/{entry}` inline to anyone who may read it, and "Download the HTML" hands them the file. The marking is a property of the export path, not an access control.

Residual risk, accepted: a bundle could blank its own entire document, yielding an empty PDF — self-defeating, no content leaked. A cryptographically guaranteed stamp would require server-side rendering; client-side print is the chosen trade-off.

Safety: values are written with `textContent`, never `innerHTML`; the footer is capped at 300 characters and the label at 40, and control characters are stripped. When marking is disabled the stamp nodes are simply absent; every other property (sandbox, `<script>` scrub, `on*` scrub, `javascript:` scrub) stays unconditional.

---

## 21. Forks

A fork is a copy of one version of a document the caller can read, made into a new document they own, that remembers which document it came from. It replaces "duplicate", which made the copy and forgot the origin.

### What a fork is

| | |
|---|---|
| Who may fork | anyone who may READ the source: `canRead`, with `k` or a link grant counting, and not expired for them (§17). A refusal is the `404` an absent id gets |
| What is copied | the bytes of ONE version — the one asked for, current by default — each stored once in the fork's own files, by a server-side copy (§4). Not annotations, comments, trust grants, views or other versions |
| What it is | a new document at `v1`, owned by the caller, `private`, `trusted: false` (ADR 0002), in a folder the caller can edit or at the root. A folder they cannot edit is REFUSED, not dropped |
| Its title | the source's, unless one is given. The id comes from it and takes the random suffix when taken, unless an `address` is given, which the fork is born at or refused with a `409`, nothing made (§4). In the browser it is always given: Fork asks for it first. |
| Its marking | the caller's account default (§20). The source's marking is its owner's policy and does not follow the content |
| `publishedVia` | `"fork"` on its `v1` |

Everything is written in ONE batch: the fork's record, its `v1`, its `forks/{forkDocId}` record, and `stats.forks` incremented on the source. The count therefore never disagrees with the forks that exist, and because no document is ever deleted (§13) it stays exact.

### Where the pointer lives, and why not on the fork

`forks/{forkDocId}` is `{ parentId, parentVersion, parentContentHash, forkedAt }` and NO client may read or write it. `docs/{forkDocId}` carries only `forked: true`, and the public projection and the `/unlock` answer carry the same boolean (§17).

Every member of a fork reads `docs/{forkDocId}` directly, and a docId is the slug of the title its document was first published under. A pointer on the record would hand the original's address — and so, near enough, its first title — to everybody the fork is later shared with, including people who hold no link to an unlisted original. That is precisely what an unlisted link exists to prevent. **Reversal condition:** a reader who should see the parent and cannot be told any other way — and then the answer is a per-caller endpoint, as here, never a field.

`parentContentHash` is recorded beside `parentVersion` because a withdrawn version's id is re-minted by the next commit (§4): the id alone can come to name different bytes.

### Lineage, one hop at a time

`POST /fork { op: "lineage", docId, k? }` is gated like a read of `docId`, and answers:

```ts
{ forked: boolean;
  ancestors: { docId; title; versionId; ownerEmail?; changed? }[];  // nearest first
  hiddenAncestor: boolean;
  deletedAncestor: boolean;
  forks?: { total; hidden; visible: { docId; title; visibility; forkedAt; ownerEmail? }[] } }
```

- **The walk stops at the first parent the caller cannot open**, and says so in `hiddenAncestor`. It does not skip past it: that would tell the reader where a document they were never shown came from. Capped at twenty hops. A parent deleted forever stops it too, and says so in `deletedAncestor` instead (§4 "Deleted forever"): a tombstone tells nothing but that, which whoever forked it knew existed. `get_lineage` names the two `moreYouCannotOpen` and `moreWasDeleted`. A fork deleted forever takes itself off its original's count.
- **A key opens only the document it was presented for.** Parents are readable by membership, public visibility, or a link grant the caller already holds.
- **`ownerEmail`** appears only where the caller is a member of that document, and could read it off the record anyway. A public reader is not told who owns a public original.
- **`changed`**, on the nearest parent only: its current version's content hash differs from `parentContentHash`. Absent when either hash is unknown, because "unknown" is neither answer.
- **`forks`** is the OWNER's only. Every fork is counted; the ones the owner can open — `canRead` again, so an unlisted fork only with its grant, an expired one not at all — are listed. The original's owner is never told who made a fork they cannot open. Cost: one query and N reads on demand, no write. Past a few hundred forks a paginated panel is the fix.

### Where Fork is offered

| Surface | |
|---|---|
| Workspace card | "Fork", which asks for the copy's title and folder, starting in the folder being viewed when it is of the item's space and not Built in, then opens it. |
| Viewer toolbar | "Fork", for a reader who is not the owner, in the slot Share takes for an owner — so no toolbar is wider than an owner's. Its tooltip says the author will see that it was forked. On a phone it holds that slot or waits in the menu, as Share does (§7) |
| Viewer menu | "Fork", or "Fork this version" on an old one, for every reader; "Forks…" for the owner |
| Signed out | sign in, then the Fork dialog opens. The intent travels as `?fork=1` through `/signup?next=`, opens the dialog once the document has resolved as the account, and is removed first so a reload does not ask again. `next` is honoured only as a path on this origin. |
| MCP / CLI | `fork_document`; `bikeshed fork <id|link> [--version] [--folder] [--title]`. Lineage is `get_lineage` and `bikeshed lineage <id|link>`, the same answer as the panel; `list_documents` and `get_document` carry `forked`, and `list_documents` the fork count, off the record |

**Fork asks first.** In the browser, Fork opens a dialog (`components/ForkDialog.tsx`) before anything is copied. Title is prefilled with the original's title and " (fork)", or " (copy)" for a template's copy, under the word on its button, and shortened where needed to stay within 200 characters. Address is suggested from the title (`slugify`) and follows it until typed, is checked as typing pauses with `POST /address { candidate }`, naming no document, and holds Fork back until it is free. Fork then sends `POST /fork { op: "create", title, address, folderId? }`; a `409` is said in the dialog as Taken, and nothing is made. Put in offers the folders of the original's space (§26), never Built in, and ends with New folder (§13), with the space's root by default in the viewer, and says who will be able to read the copy there. Fork then sends `POST /fork { op: "create", title, folderId? }`. A refusal is said in the dialog in the server's words, and one fork is made however often it is confirmed.

**Naming a fork.** `POST /fork { op: "create", address? }` makes the fork at that docId, through the same claim a create makes: invalid or reserved is `400`, taken is `409 { error: "taken" }`, and nothing is made. Lineage hops and listed forks carry their current `address`.

The viewer shows a fork chip beside the version — "Fork", the owner's count, a dot when the original has changed — whose accessible name says all three in words. It asks for lineage on its own only for a fork; a document that is not one costs no request.

### What this does not do

- **No sync, no merge, no "propose back".** Merging hand-authored HTML is a subsystem of its own (ADR 0007), not a feature of forking.
- **Not a guarantee of attribution.** Download and re-upload makes a copy with no lineage. The trace covers the fork path, and says no more than that.
- **No lineage for copies made before this section.** They keep `publishedVia: "duplicate"` and are neither linked nor counted.

---

## 22. Suggestions

Somebody who may not edit a document — or may, and would rather ask — proposes a change for somebody else to decide on. People and agents alike. The decision behind the shape, and what would reverse it, is ADR 0013.

### Who may do what

| | read, comment | suggest | edit, publish | accept, reject |
|---|---|---|---|---|
| viewer | ✓ | | | |
| suggester | ✓ | ✓ | | |
| editor | ✓ | ✓ | ✓ | |
| approver | ✓ | ✓ | ✓ | ✓ |
| owner | ✓ | ✓ | ✓ | ✓ |
| open editor (§17) | ✓ | ✓ | ✓ | |
| an agent | its person's | its person's | its person's | its person's (§19) |

Roles are granted and inherited as in §13. The author of a pending suggestion may change or withdraw it, in the app or through an agent acting for them; changing it needs the right to suggest still, withdrawing it does not.

### What a suggestion is

One **text** replacement inside one block: the quoted text, anchored as a comment is (§6), and what it should become. An empty replacement deletes the quote, and the one space beside it that would otherwise be left doubled. A replacement is one line of text — no line break, control character or bidirectional override — because anything else would insert structure when it is typed in. Formatting, images and structure cannot be suggested.

It is stored as an annotation with a `suggestion` field (§4), so it has a thread, a highlight, orphan detection and the comment email for free.

### Lifecycle

```
pending ──accept──▶ accepted
   │    └─reject──▶ rejected
   └──withdraw────▶ withdrawn
```

A **claim** is held by the approver applying it, for two minutes, and keeps every other decision and the author's withdrawal off it meanwhile, so two approvers cannot insert the same change twice. A lapsed claim is ignored, and the approver lets go of theirs at once when nothing could be applied after all. A claim and an accept name the replacement being applied, and are refused if its author has changed it since: the text put into the draft and the text recorded as accepted are always the same.

**Withdrawing closes, it does not delete.** A withdrawn suggestion keeps its quote, its replacement and its whole thread, and is resolved as a decided one is, so it stops holding back a new version. What somebody proposed and took back is part of the document's record.

**Accepting is an edit.** The approver's browser finds the quote in the DRAFT — exactly, never by fuzzy match — replays the replacement with `execCommand` in the approver's own editing session, waits for the draft to save, and only then records the decision. So it reaches every co-editor through the shared state (§16) like a keystroke, and lands in the draft; publishing it is still "Save as new version". A quote that no longer matches exactly is **stale**: shown as such, and only rejectable.

**An agent's accept is the same edit, made in the source** (ADR 0015). With no page to type into, `lib/apply.ts` finds the quote in the working copy — the draft of the current version, else the version — by the browser's own rule, but only where BOTH sides of its context agree; replaces exactly the source bytes of that text, and only if they hold no markup, escaping the replacement as HTML or, for Markdown, as inline Markdown where that is what renders right; then reads the result back and keeps it only if its text is the old text with that one span replaced, as the browser checks after typing. A deletion takes the space it would leave doubled, by the browser's rule. A Markdown quote is looked for written out in the source, wrapped lines allowed, and the change is kept only if exactly one place renders as asked. Everything else is refused with what to do instead, never applied nearby, and a shared fixture (`functions/test/fixtures/apply-vectors.json`) is asserted by both sides: the server's answer, and where the browser stands on the same text. Because the live log wins over the draft when an editor opens (§6b), nothing is written while anybody has the editor open, and a log nobody is using is dropped with the write. A race remains: somebody opening the editor between that check and the write seeds from the older draft (ADR 0015).

**A pending suggestion holds back every new version** (§6a). Only an approver clears one, so somebody who can publish but not decide is told who can. The hold is asked again inside the transaction that makes a version current, and a suggestion is written in one that reads the current version, so one made while a version is uploading either holds it back or is refused for the newer one; it is never left behind on a version nobody reads.

The notes the server writes into a thread — the opener, "Accepted.", "Rejected: …", "Withdrawn." — are stamped with the person they speak for, and nobody may edit or delete them, that person included.

Each author may have twenty pending suggestions on one version.

### Writing one

Select text while reading; the selection toolbar offers **Suggest edit** beside Comment to anyone who may suggest, on the published head only, and not once the document has expired. An editor reading the draft is offered it too: whoever can edit chooses, each time, between proposing a change and making it, and the review pass judges a suggestion against that same draft (`offersSuggest`). A suggestion quoting text that exists only in the draft reads as stale to somebody reading the published version until it is accepted and published. A selection it cannot take — across two paragraphs, holding a line break, list, table or image, or inside a figure — is refused on press with the reason, not greyed out. The selection is trimmed of edge whitespace and anchored as a comment is.

The form floats over the frame, in the parent's DOM: the quote, a field prefilled with it (caret at the end), and an optional note. Enter submits; Escape cancels; a pasted line break becomes a space; empty suggests deleting the text. The thread opens on success. Its author may Edit it, in the panel, until it is decided — twenty times at most, after which it must be withdrawn and suggested afresh. An edit never overwrites: what it replaced is kept in `revisions` (§4), so a change of mind is on the record. A revision's optional server-generated `operationId` identifies that single committed change across native transaction retries. Lost commit acknowledgements return the original creation or revision result without creating another thread, consuming another revision slot, overwriting a later revision, or reopening a later decision. Legacy history entries without a receipt remain valid.

### The review pass

An approver decides suggestions in the editor, because accepting is an edit there. **Review** on a thread, or **Review all**, opens the editor on it; a bar under the editing toolbar shows the change, who suggested it, and Accept, Reject (with an optional reason), Previous, Next and Done. Each suggestion is judged against the DRAFT on screen, the text an Accept would change, so one an editor has already rewritten shows as stale there. The target is brought into view once and marked with the CSS Custom Highlight API through an adopted stylesheet — no node and no attribute, so nothing reaches the serializer or the CRDT's observer — falling back to selecting it where the API is missing. Nothing is judged or marked until the editing session has bound: binding to a shared document somebody has already edited replaces the body, and a mark made in the nodes it removes collapses to nothing.

Accept waits for the editing session to have joined the shared document (an edit applied before the bind is lost to it), then runs claim → apply → save the draft → record, and claims nothing it can already see is stale. The quote and the replacement are found by one rule, the same context either side; where one contains the other ("X" becomes "Y, X"), the longer is what stands there. The edit is checked by what the text must read afterwards, and one that came out otherwise is undone. A failure at any step says which and records nothing, and accepting again after an interruption finds the change already made and only records it. If the author revised the suggestion before recording, the previous edit stays in the draft but is not accepted. The UI identifies that saved edit and tells the approver to review or undo it before deciding the revised suggestion; it must not promise that retrying a stale suggestion will record the old replacement. The bar, and the comments panel in the editor, call stale exactly what Accept would refuse, judged again as the draft changes. In the editor, the same bar tells anyone who cannot decide that suggestions are waiting and who can clear them, which is also why "Save as new version" is greyed out.

`useSuggestionReview` is declared AFTER `useInlineEditor`, the one viewer hook that is: it edits rather than decorates.

### Display

A pending suggestion is drawn in the reading frame by the annotation layer, as a highlight whose text is struck through, with its replacement shown beside it. The strike is painted, like every highlight in HTML text (§6, ADR 0043); in SVG text its `<tspan>` carries `data-bshd-sug`. The replacement is a label in a layer of ours (`annotation/labels.ts`, `data-bshd="sug-labels"`), absolutely placed just above the end of the passage's last line in its author's colour, `pointer-events: none`, drawn only where the passage can be seen and again as the deck changes slide or the frame resizes. Its words are generated content read from an attribute of the label — never a text node, which would change the `textContent` every anchor is measured against. The layer is an injected node, so the four legs of §6a remove it as they remove the peer overlay (`brand/dom.ts`).

It is drawn only where its quote resolves EXACTLY (`annotation/exact.ts`): whitespace normalised, context choosing between repeats, never fuzzy and never by position. One that does not is stale — listed, not drawn. A decided or withdrawn suggestion is resolved, and like a resolved comment is not drawn.

In the panel a suggestion reads as its change — struck, then inserted, and in words for a screen reader — with its state, and, once its author has changed it, "Changed N times" opening onto what it said before. It has no Resolve button. An approver may Reject it, with a reason; its author may Withdraw it.

### Not built

A suggesting mode inside the editor · structural or formatting suggestions · accepting on the server across markup, or on one side of the context · merging a stale suggestion into changed text · carrying a pending suggestion to the next version · bulk accept · a per-document "require review" switch.

---

## 23. Connecting an app by signing in

Existing connections gain management tools under their existing identity and ACL, without reconnection or new scopes. Consent copy must describe sharing, invitation emails, visibility/expiry, and folder operations; it must not claim these are unavailable. See ADR 0017.

An app that speaks MCP connects by its address, `https://<deployment>/mcp`: the person pastes it, signs in if they need to, and approves. This deployment is the authorization server (OAuth 2.1, the MCP authorization specification). It is hand-written in `functions/src/oauth/` with no dependency and no secret (ADR 0014).

### Discovery

| Path | Answers |
|---|---|
| `/.well-known/oauth-protected-resource` and `…/mcp` | RFC 9728. `resource` is `https://<host>/mcp` for the host the request used, `authorization_servers` is `[issuer]`. `private, no-store` |
| `/.well-known/oauth-authorization-server` | RFC 8414. The same on every host. `public, max-age=300` |
| `/.well-known/openid-configuration` | a JSON 404. This is not OpenID Connect |

- **The issuer** is `publicOrigin()`, a string with no trailing slash, compared byte for byte. In the emulator it is the request's own origin.
- **The host** comes from `X-Forwarded-Host` only when it is one of this deployment's hosts: the configured domain, `<project>.web.app` or `<project>.firebaseapp.com`, computed at runtime. Otherwise the configured host is used. `Host` is never read.
- **The metadata advertises:**
  - S256 only, and token-endpoint auth `none`
  - `client_id_metadata_document_supported` and `authorization_response_iss_parameter_supported`
  - no `scopes_supported`
  - only where `BIKESHED_ID_JAG_ISSUERS` names an issuer and `BIKESHED_ID_JAG_DOMAINS` a domain: the jwt-bearer grant in `grant_types_supported`, and `authorization_grant_profiles_supported: ["urn:ietf:params:oauth:grant-profile:id-jag"]` (see "Connected by an organisation")

A refused `/mcp` request answers `401` with `WWW-Authenticate: Bearer realm="bikeshed", resource_metadata="<origin>/.well-known/oauth-protected-resource/mcp"`. `error="invalid_token"` is added when a credential was presented. Every `/mcp` response sets `Access-Control-Expose-Headers: WWW-Authenticate` and `private, no-store`.

The Node HTTP request-start hook pins these two headers before the runtime's listener parses the body, including on the function's direct endpoint. The Hosting `/mcp` route retains matching headers as a fallback; Hosting alone does not attach them to real-cloud parser failures. The runtime parses `application/json` before invoking the function: malformed JSON can therefore produce an HTTP `400` with a runtime diagnostic rather than a JSON-RPC envelope, without executing a tool. Clients must accept this as a transport error. When a body reaches the MCP handler and its parser rejects it, the response is HTTP `400` with JSON-RPC error `-32700`, `invalid JSON`. This is a runtime boundary, not a second parser or a custom Functions runtime (ADR 0009). Local tests verify the emulator and the Hosting configuration; they do not establish production header behavior.

### Who is asking

| `client_id` | Registration | What the consent page may say |
|---|---|---|
| an https URL with a path | **metadata document**, fetched, `client_id` must equal the URL | "from {host}" — the host is verified |
| `bsdcr_…` | **stateless registration** from `POST /oauth/register`: the name and redirect URIs, encoded, unsigned, re-validated on every use | the redirect host first; the name is "chosen by the app, not checked" |
| `bikeshed-cli` | **built in**; loopback redirects to `127.0.0.1` or `[::1]` only | "Bikeshed's command line", and the device it reports |

- **The metadata fetch** is the one outbound request. It goes over https on 443 to a hostname, never an IP literal. The address the socket connects to must be public, which is checked in its own `lookup`. No redirects are followed, the timeout is 5 s, and the body is capped at 16 KB. It runs only from `/oauth/consent`, behind sign-in.
- **What is validated** is only what is used. A document that requires a client secret is refused; anything else unused is ignored.
- **Names** lose every control and format character (`\p{Cf}`) before they are shown.

**Redirect URIs** are decided on the parsed scheme, after a printable-ASCII check on the raw string:
- **Allowed:** `https:`; `http:` on a loopback host; an app's own scheme.
- **Refused:** `javascript`, `data`, `vbscript`, `blob`, `file`, `about` and their kind; fragments; userinfo.
- **Matching** is exact, except that a loopback redirect matches any port (RFC 8252). `localhost` and `127.0.0.1` are not interchangeable.

### Consent

`authorization_endpoint` is `/connect`, an app route.

- **The query is captured once, during render,** above the sign-in gate. It is kept in session storage for ten minutes and stripped from the address bar before analytics can read `document.location`.
- **`POST /oauth/consent {action, params}`** handles three actions: `describe`, `approve` and `deny`.
  - It authenticates with the signed-in account's **ID token**: never the cookie, which can name a different account from the one on screen, and never a personal token, the same rule as minting at `POST /tokens`.
  - It requires a same-origin `Sec-Fetch-Site` or `Origin`, and a JSON body.
- **Before the client and redirect URI are established**, a failure is shown to the person and nothing is sent anywhere. **After that**, a failure carries a `back` URL, which is followed only when the person presses the button. The page never redirects by itself.
- **What the page shows:**
  - who is asking and where the person will be sent back to, as a hostname
  - a warning for a program on this computer
  - what the app can and cannot do, which is §19's list
  - the account it will act as
- **What the page refuses:**
  - it does not render inside a frame
  - Approve stays disabled until the page has had focus for a second and a pointer or key event
- **Every app-shell entry path sends** `frame-ancestors 'none'` and `X-Frame-Options: DENY`, including case variants, encoded aliases, trailing slashes and unknown paths that the client redirects. An app-shell page can navigate to signup and consent without another Hosting request, so protecting only `/signup` and `/connect` is insufficient. The `/content/**`, `/draft/**` and `/thumb/**` byte routes remain embeddable in the app's iframe (§2). `/embed/**` is the one page any site may frame, because it is not the app shell and reaches no other route (§2 `GET /embed/…`).
- **Approve** writes `oauthCodes/{sha256(code)}`, valid for two minutes. Every authorization response carries `iss` (RFC 9207).

### Tokens

A grant is a row in `tokens/` with `kind: "oauth"` and channel `mcp`, mirrored to `users/{uid}/tokens/` so the account screen lists it and Revoke ends it.

| | Shape | Life |
|---|---|---|
| access | `bsa_<tokenId>.<secret>` | one hour; `/mcp` only, and only for the resource it was issued for |
| refresh | `bsr_<tokenId>.<secret>` | rotates on every use; lapses after 90 days unused |

A grant never has a `hash` field, so it cannot pass as a personal token, and `resolveCaller` does not know the `bsa_` prefix.

`POST /oauth/token` reads the raw form body; a repeated parameter is `invalid_request`. JSON is accepted as well. `scope` and `client_assertion` are ignored.

- **Code exchange:**
  - Every check runs before the code is spent: `client_id` and `redirect_uri`, both required (RFC 6749 §4.1.3) and compared exactly, `resource` when sent, and PKCE. A missing one is `invalid_request`. A wrong verifier costs nothing. Until 0.32.0 the client and `redirect_uri` were compared only when sent.
  - The code is spent in the transaction that mints the grant.
  - A native transaction retry of that same request is not an independent code replay. It acknowledges its own unchanged grant even after the independent replay grace window. If a later request has refreshed or revoked that grant, it refuses the obsolete credentials without revoking the newer grant. Independent code replay retains the revocation rule.
- **Rotation:** the new secrets are `HMAC(spent secret, nonce‖label)`. A retry of the same spend within 60 s receives the identical pair, so a timeout cannot fork the chain. Outside that window, replaying the previous refresh token or the code revokes the grant.
- **Revocation requires possession.** A wrong secret for a known `tokenId` changes nothing.
- **The gate is re-checked at every refresh:**
  - not disabled
  - `emailVerified`
  - the same lowercased address
  - `isAllowedEmail`
  - `tokensValidAfterTime` not after the grant was created

  A closed gate revokes the grant. A failed lookup is `500 server_error` and revokes nothing, because a client told `invalid_grant` discards the connection.
- **The command line** goes through the same consent and receives an ordinary personal token (channel `cli`, named `CLI on <device>` from the device it reports), with no refresh token. It calls `/publish` and `/content` as well as `/mcp`, and parallel processes would trip reuse detection. Wherever it calls, its actions read as `cli` and `via: "CLI on <device>"` (§17, ADR 0023); an app that signed in reads as `app`, under its registered name.

### Connected by an organisation

An organisation's issuer may connect an app for one of its people, with no consent page, if the deployment trusts that issuer (ADR 0026). This is Claude's "managed authorization": the MCP extension `io.modelcontextprotocol/enterprise-managed-authorization`, which profiles the Identity Assertion JWT Authorization Grant (ID-JAG). `BIKESHED_ID_JAG_ISSUERS` lists the trusted issuers, exact https URLs, and `BIKESHED_ID_JAG_DOMAINS` the address domains they may vouch for, both in the functions' environment and never in the tree. Unless both are set, none of this exists, and the metadata does not mention it. The domains are required because an issuer trusted for every domain could connect any account here, an administrator's included, and one leaked signing key would reach every account; until 0.32.0 there was no such list.

The app sends `grant_type=urn:ietf:params:oauth:grant-type:jwt-bearer`, `assertion=<ID-JAG>` and its `client_id` to `POST /oauth/token`.

| Check | Refusal |
|---|---|
| `iss` is a configured issuer, byte for byte, checked before anything is fetched | `invalid_grant` |
| header `typ` `oauth-id-jag+jwt`; `alg` ES256 only; no `crit`; a `kid` in the issuer's keys (OpenID discovery, then `jwks_uri`, cached an hour; requests waiting on one issuer share one fetch, an unknown `kid` refetches at most once a minute, and a failed fetch makes the next ten seconds fail at once); the signature verifies | `invalid_grant` |
| `aud` is this server's issuer; `exp` not past and at most ten minutes ahead; `iat` and any `nbf` not in the future; 60 s of skew | `invalid_grant` |
| `sub`, `jti`, `email` and `client_id` present; `client_id` equal to the request's | `invalid_grant` |
| `email` at one of `BIKESHED_ID_JAG_DOMAINS` exactly (a subdomain is not its parent); `email_verified`, if the issuer sends it, true | `invalid_grant` |
| no `aud_tenant` (a deployment is one workspace) and no `cnf` (no bound key can be checked) | `invalid_grant` |
| `resource`, if named, is one of this deployment's `/mcp` addresses; a `resource` parameter must be too, and agree | `invalid_grant`, `invalid_target` |
| the client publishes a metadata document | `invalid_client` |
| the address is already an account here, and passes the same gate as a refresh (§23 Tokens) | `access_denied` |
| the person has revoked none of the connections this issuer made for them at this address, whichever app each names, and the issuer's `sub` is the one first seen on any of them | `access_denied` |
| this `jti` has not been used, except as a retry (below) | `invalid_grant` |

An unreachable issuer, an unreadable client metadata document or a failed account lookup is `500 server_error`, never `invalid_grant` or `invalid_client`.

An exchange, illustrated (the claims are the ones Claude's issuer lists in its discovery document; `scope` is ignored, since a grant here has no scopes):

```
POST /oauth/token
Content-Type: application/x-www-form-urlencoded

grant_type=urn:ietf:params:oauth:grant-type:jwt-bearer
&assertion=<header>.<claims>.<ES256 signature>
&client_id=https://claude.ai/oauth/mcp-oauth-client-metadata
```

```json
{ "typ": "oauth-id-jag+jwt", "alg": "ES256", "kid": "<one of the issuer's keys>" }
{
  "iss": "https://identity.anthropic.com/issuers/iss_<workspace id>",
  "sub": "<the issuer's id for the person>",
  "aud": "https://<deployment>",
  "client_id": "https://claude.ai/oauth/mcp-oauth-client-metadata",
  "email": "ana@example.com",
  "jti": "<unique>",
  "iat": 1793761159,
  "exp": 1793761459
}
```

```json
{ "access_token": "bsa_<tokenId>.<secret>", "token_type": "Bearer", "expires_in": 3600 }
```

`aud` is this deployment's issuer, the `issuer` of its authorization-server metadata. With no `resource` claim or parameter, the token is bound to the `/mcp` of the host the request arrived on.

The gate is applied as at a sign-in: each assertion is a fresh sign-in by the issuer. A "sign out everywhere" ends the tokens issued before it, within their hour, and does not bar what the organisation signs afterwards.

The connection is one row in `tokens/` per (issuer, person, address, client), with an id derived from the four, `kind: "oauth"`, channel `mcp`, and `managed: { issuer, subject }`. A different app, or the same person after an address move (§14), gets a row of its own. Its mirror carries `managedBy`, the issuer's host, so the account screen says the organisation connected it. There is **no refresh token**, as the draft asks: the app presents a fresh assertion instead.
- **One access token per assertion.** Each exchange mints a token of one hour, `HMAC(nonce, assertion)`. The nonce is the row's and only the server reads it; the assertion is never stored. So reading the row yields no token, and two exchanges at once each get their own. The row keeps `liveAccess`, the hashes of the live tokens with their expiries, and drops each when it expires; there is no collection and no job for them. At most 100 are kept, and room is made only by forgetting one whose assertion has expired; otherwise the exchange is refused.
- **A retry gets what it missed.** The same assertion presented again within 60 s, as a client that timed out does, is answered with the same token, re-derived. After that it is spent.
- **Revoking is sticky, for every app.** Revoke on the account screen ends the row, and every later assertion from that issuer for that person at that address is `access_denied`, whichever app it names. The person can still connect apps themselves through consent, which makes an ordinary grant. Until 0.32.0 the veto was the row's alone, and the row is keyed by the app, so naming another `client_id` undid it. The address is in the scope on purpose: an account move revokes the old address's rows, and the new address starts fresh.
- **The subject is pinned.** A later assertion for the same address with a different `sub`, through any app, means the issuer gave the address to someone else, and it is refused.

### The command line

`bikeshed login` never asks which deployment. It takes `--origin`, then `BIKESHED_ORIGIN`, then the saved one, then the default, and names it. Then it:
1. Reads the authorization-server metadata.
2. Listens on `127.0.0.1` on an ephemeral port.
3. Opens `/connect` with PKCE, `state` and `device`.
4. Accepts one `GET /callback` whose `state` and `iss` match.
5. Exchanges the code and saves the token as before.

`--paste` is the old flow. `CI` set without a flag fails at once. The saved config records which of the two produced the token.

`bikeshed logout` acts on the saved sign-in only, never `BIKESHED_TOKEN` or `--token`, which belong to a shell or a job:
- A token from browser sign-in exists for this computer alone, so it is revoked with `POST /tokens {op:"revoke"}` under its own bearer. The server revokes the presenting token only: another `tokenId` is `403`, and `create` and `list` stay session-only, because minting with a credential is how a leaked token becomes permanent access, while revoking itself can only shrink it.
- A pasted token, or one saved before the config recorded which it was, is only deleted: CI may hold the same one. The command says where to revoke it.
- A `401` from `/tokens` is either a token that already stopped working or a deployment that predates self-revocation. One call to `/mcp` with the same token tells them apart, because the advice differs.
- The token is deleted whatever the outcome, an unreachable deployment included, and the origin is kept for the next `login`.

### Skills as downloads

All the skills are served as one Claude plugin at `/skills/bikeshed-plugin.zip`, holding `.claude-plugin/plugin.json`, `.claude-plugin/icon.png`, `skills/<name>/SKILL.md` and each skill's references, which `index.json` names as `plugin` and the account screen offers first. It sets no version. Its manifest describes the plugin, because an upload has no catalogue to fall back on, and names no address, because every deployment ships the same file. Its icon is a square PNG of 512 to 2048 px under 2 MB, the size Anthropic's directory takes, and is the brand's `icon-512.png`. A skill's longer material lives in `references/*.md` beside its `SKILL.md`, which tells an agent when to read it; it is served at `/skills/<name>/references/<file>`, stamped like the skill, and packed into both zips (`skills/<name>/references/` in the plugin). Each skill is also served as `/skills/<name>.zip`, holding `<name>/SKILL.md` and its references, the shape Claude's skill upload takes, for a plan without plugins. Every zip is packed from the **stamped** files after the build, stored rather than compressed, and verified byte for byte by the predeploy check.

The account screen, both published guides, `/llms.txt`, the two READMEs and `bikeshed skills` each give the install steps themselves rather than a link to them. A document can't tell which deployment it is being read on, so it says "bikeshed.now only" beside the marketplace. The account screen and `bikeshed skills` can, so they offer the marketplace only on an exact match with `https://bikeshed.now`. Every `npx -y bikeshed-now skills install` names `--origin`, because the CLI otherwise uses the last sign-in and then the hosted address. `bikeshed skills install` reports directories holding the skills' names from before 0.36.0 and leaves them, because one may hold somebody's edits.

### Not built

Scopes · consent remembered across requests · token introspection or revocation endpoints (Revoke is the account screen) · `private_key_jwt` client authentication · OpenID Connect · a stored client registry · an assertion that creates an account or signs in to the web app · tenants · DPoP-bound assertions.

---

## 24. Files and media

A document is a page and the files it uses: stylesheets, scripts, fonts, pictures, video, audio, captions, each referenced from the page by relative path ([ADR 0037](adr/0037-a-pages-files-sit-beside-it.md)). Each file is stored once for the document and a version lists which sits at which path (§4, [ADR 0036](adr/0036-a-version-lists-its-files-each-stored-once.md)), so a file beside the page costs nothing to carry from one version to the next, and a revision that changes one file sends and stores that file alone.

### How files arrive

| Brought as | Through | What the next version holds |
|---|---|---|
| A page, `.html` or `.md` | the browser, `bikeshed publish`/`update`, `content` on `publish_document`/`update_document` | a new document's page; for an update, the page replaced and every other file kept |
| A `.zip`, or a folder | the browser (a dropped or chosen folder, or several files picked together), `bikeshed publish <folder>`, `bikeshed update <slug> <folder>` | exactly what it holds: for an update, a file the current version has and it does not is removed |
| Files beside the page, at exact paths | `files` on `publish_document` and `update_document` | each file replaced or added at its path, the page as `content` sends it, every other file kept |
| Loose files, by name | dropped on an open document, or `bikeshed update <slug> <files…>`: `POST /publish?update=&merge=1` (§2) | each replaces the one file of its name, or is added; every other file kept |

A folder is sent as one stored zip, so the deployment reads a folder and a zip of it the same way. What a folder or a zip leaves out: any file or folder whose name starts with a dot (`.env`, `.git/`, `.DS_Store`), `__MACOSX/`, `node_modules/` and `Thumbs.db`. The browser and the CLI say what they left out, and the CLI never follows a symbolic link. The rules for what is left out and which page opens first (§2, `lib/bundle.ts resolveEntry`) are held between the server, the CLI and the browser by `functions/test/fixtures/bundle-rules.json`, and the browser's and the CLI's zip writers by the golden bytes in `tools/fixtures/zip-vectors.json`.

**A loose file's name.** A bare name replaces the one file of that name, wherever it is in the document. A path with a folder in it is taken exactly when the document has it; otherwise it replaces the longest path it ends with, so `bikeshed update deck site/img/chart.png`, run from the folder above the one that was published, replaces `img/chart.png` instead of adding a copy beside it. A name the version has nowhere is added at the top, except that one page alone replaces the page. A name two files share is refused, naming both, because guessing would replace the wrong picture (`lib/files.ts resolveLoose`). The new-version dialog shows, before anything is sent, which file each one replaces, which it adds, and, for a folder or a zip, which files the next version would no longer have.

**An agent's `files`** is an array of `{ path, content, encoding? }`, up to 10 MB decoded in all, checked from the strings' length before anything is decoded (`lib/files.ts decodeAgentFiles`). Text types — css, js, mjs, json, svg, vtt, txt, csv, md, markdown, html, htm, xml — go as text, the default encoding, or base64. Binary types — png, jpg, jpeg, gif, webp, avif, ico, mp4, m4v, webm, mov, ogv, mp3, m4a, aac, wav, ogg, oga, opus, flac, woff, woff2, ttf, otf, pdf — must be base64, without a `data:` prefix. A path is relative, at most 256 bytes and not one the left-out rule would drop. It may not be the page itself, which is `content`, nor a Markdown document's rendered HTML, which is made from the Markdown. `update_document` needs only its `id`: `content`, `files` or both. Sending `files` takes the document's editors, `isDocEditor`, as a bundle upload does; open editing still changes the text alone.

### How files reach a reader

Every file is read through the proxy's decision (§2 `GET /content`). A picture, a stylesheet, a script or a font is then streamed. **Video and audio** are a `302` to a V4 signed read link for that one object, which lives ten minutes (`MEDIA_LINK_SECONDS`), names the type the file is served as, asks to be shown inline and is never logged, because a player asks for byte ranges, Safari refuses a video served without them, and Hosting cuts a function's response at 60 s. The redirect is `private, no-store`. Signing goes through IAM signBlob as the runtime's own identity, which holds the token-creator role on itself already (`scripts/setup.mjs`), so nothing new is granted. Where there is no signer, as in the emulator, the file streams. A trusted document's script that `fetch()`es its own video follows the redirect to another origin and needs CORS on the bucket, which is not set: a `<video>` or `<audio>` element needs none.

The viewer's frame and the embed page's frame both allow fullscreen, so a video's own button works. A member's browser keeps pictures, stylesheets and fonts for up to an hour (§17 "Caching").

A version over 25 MB downloads by a link too: it is written once as a stored zip, `downloads/{docId}/{contentHash}.zip`, and the reader gets a `302` to a ten-minute signed link that saves it as an attachment (§2 `GET /download`).

### Large media

A request body is 25 MB at most, and a function's response is cut at 60 s, so a large picture, film or recording never passes through a function ([ADR 0038](adr/0038-large-media-go-straight-to-storage.md), `lib/staging.ts`). The client asks `POST /media` for a session for that one file, sends its bytes straight to Storage, then names the session in the publish (§2):

1. `POST /media` with the file's path and size, and for an existing document its id and the file's SHA-256. A document that already stores those bytes answers `{ have: true }`, and the publish names the file with `have=<path>:<sha256>` instead of sending it.
2. Otherwise the answer is a resumable session on an object of the caller's own, `staging/{uid}/{uuid}`, of exactly that length, create-only. The client `PUT`s the bytes to `uploadUrl`.
3. `POST /publish` with `media=<stagingId>` for each, and the rest of the version as its body. The deployment checks each staged object against what its session declared, reads it once at a pinned generation to hash it, and copies it into the document's stored files (§4).

Only a picture, a film or a recording goes up on its own (`png jpg jpeg gif webp avif mp4 m4v webm mov ogv mp3 m4a aac wav ogg oga opus flac`). SVG never does, since it is a document, and neither does a font, a script or a PDF: those come with the page, so nothing over 25 MB is ever one of them.

The browser and the CLI choose for the person: the largest media go up through sessions, one after another, until what is left fits one request. The CLI sends a session in chunks of `chunkBytes` with `Content-Range`, asks Storage what it holds after a dropped connection and goes on from there, gives up on a session that stops moving, refuses to call a file sent when the object Storage reports finished is smaller than the file, and on an update hashes each large file first and sends none the document already stores. The browser sends each file in one `PUT` with progress and a Stop button, and does not resume. A session's object is the caller's own, so neither can name anybody else's.

A staged object is not deleted when it is published, so a lost acknowledgement retries into `deduped`. The content bucket's lifecycle rule deletes `staging/` a day after each object is made (§4, §9). A publish that takes more than 60 s answers `504` while it lands; the browser says it may still be publishing, and a retry is `deduped`.

### Limits

| | |
|---|---|
| A version | 500 MB in all, 2,000 files |
| A file | 25 MB, or 200 MB for a picture, a film or a recording sent through a session |
| A request body | 25 MB |
| Staged uploads named by one publish | 20 |
| A path | 256 bytes of UTF-8 |
| An agent's `files` | 10 MB decoded |
| A staged upload | named within a day, or deleted |
| A media or download link | ten minutes |

---

## 25. Designs

A **design** is a document that is a design system: a `DESIGN.md` in the format of [google-labs-code/design.md](https://github.com/google-labs-code/design.md) at upstream commit `db977b3c`, with tokens in its front matter or its YAML blocks, and optionally a `VOICE.md`, an `AGENTS.md` (§26), an `effects.css`, a `specimen.json`, fonts, logos and graphics beside it ([ADR 0044](adr/0044-a-document-design-is-content.md)). Its document has `kind: "design"` from its first version, and never loses it.

### What makes one

The page a bundle opens with is chosen by one rule in all three resolvers (`lib/bundle.ts`, `app/src/bundleInput.ts`, `cli/src/folder.mjs`), held to `functions/test/fixtures/bundle-rules.json`: a root `DESIGN.md` (any case) first; then the rules of §2. `AGENTS.md` and `VOICE.md` are never a page, at any depth. A `DESIGN.md` sent alone is one too. The server then reads it: with front matter that defines tokens it is a design; with front matter that defines none it is refused, carrying the parser's words, because a design without tokens is nothing; with no front matter it is prose, and the bundle is read again without the rule. `publish_document` with `format: "design"` asks for a design and is refused if the content is not one.

### What it compiles to

`lib/design/compile.ts` reads the `DESIGN.md` through `@google/design.md`'s `lint` (kept in `functions/vendor/design-md/`, imported only by `lib/design/load.ts`, on first use). It never gives the library a file path or a base directory, so the library never reads the server's disk; an `@`-reference is checked against the design's own files instead, a missing one a warning in the library's words. Bikeshed's first three rules run in the library's own runner beside its defaults; the rest are the compiler's own, for the files the library does not read and for a `DESIGN.md` it cannot use:

| Rule | Severity | What it finds |
|---|---|---|
| `bikeshed/external-url` | error | a token, component value, font rule or prose (`DESIGN.md`, `VOICE.md`, `AGENTS.md`, `fonts.css`) that loads from another site; a link is not a load |
| `bikeshed/font-not-shipped` | warning | a family the design names, not shipped and not one a reader is all but certain to have |
| `bikeshed/vocabulary-contrast` | warning | a vocabulary pair below 4.5:1, light or dark |
| `bikeshed/effects` | error | anything in `effects.css` outside its grammar (below); a warning for a dark block in a design with no dark scheme |
| `bikeshed/specimen` | warning | a `specimen.json` that is not a JSON object, or a field in it that is not one of its own, not text, holds markup or runs over its length; the page shows neutral words in that field's place |
| `bikeshed/graphics` | error | a graphic the design uses that fails its checks (below) |
| `bikeshed/voice` | warning | a `VOICE.md` over its size limit, or whose settings cannot be read |
| `bikeshed/unreadable` | error | a `DESIGN.md` the library cannot read at all; nothing is compiled |
| `bikeshed/no-tokens` | error | a `DESIGN.md` that defines no tokens, with the library's words when its front matter could not be read |

A finding never refuses a publish: it is on the design's page and in the result an agent gets. An error stands between the design and any document until it is fixed. A colour the vocabulary reads is not reported as orphaned.

The compiled files, in every version of the design and every document that wears it:

- `_design/design.css` — `@property` for the image effects (below); the vocabulary below, light, its effects laid over their flat defaults from `effects.css`; the design's own tokens as the library's CSS-variables emitter names them; the effects layer's `@keyframes`; a `colors.dark` group as the dark scheme under `prefers-color-scheme: dark`, for the vocabulary's colours, for any of the design's own that has a `dark.` value (`--color-X` takes `--color-dark-X`, and that dark token is then not orphaned) and for the effects `effects.css`'s dark block sets; a print block for every design, putting a dark scheme's colours and effects back to light, setting `print-color-adjust: exact`, the shadows, `--backdrop`, `--glow` and both motions to `none` (gradients and images stay), and every `--text-<role>` in points with its `--type-<role>` shorthand again (below); durations zeroed and both motions `none` under `prefers-reduced-motion`; and an `@font-face` for each shipped font. It names nothing about the design. Every value is validated against its type before it is written, and a declaration that could close a rule is dropped; in an effect, a `url()` the compiler did not write is dropped too. The compiler's version is `DESIGN_COMPILER_VERSION`; its bytes for the Acme fixture and the Nimbus fixture (an effects layer, a logo and a pattern) are pinned.
- `_design/fonts/*` — the fonts the design ships: files in its bundle named by `@font-face` rules in `fonts.css` or `fonts/fonts.css`, read strictly and written out again from their parts: a family, a file, a weight, a style, a `unicode-range` and a `size-adjust` from 50% to 200%. Anything else in the rule is left out.
- `_design/graphics/*` — the graphics the design uses, each under its own path in the design (`logo/mark.svg` is `_design/graphics/logo/mark.svg`): those `effects.css` names, and its logo (below). A restyle swaps them with the rest of `_design/`, and each file is stored once per document, as a font is.

A design's own version also holds its sources, `exports/tokens.json` (DTCG), `exports/tailwind.css` (Tailwind v4) and `exports/tailwind.config.json` (v3), each from the library's emitter, and `index.html`, its page. Bikeshed writes `index.html`, `_design/` and `exports/`; an author's own files at those paths are left out. The version records `design: { source: "DESIGN.md", lib, compiler, name, errors, warnings, swatch, facets, purpose }`, `sourceEntry: "DESIGN.md"`, `format: "html"` and `entry: "index.html"`. The **swatch** is what a picker draws for the design without loading it: `{ colors, font }`, the light `primary`, `secondary`, `tertiary`, `surface` and `on-surface` as `#rrggbb`, and the first family of its headings, or `null` when it names none. The design's summary carries it as `latest.swatch` (§4), checked again on the way out, and the catalogue gives it as a design item's `swatch` (§26).

**Choosing one among hundreds.** A design's **facets** are derived from its own tokens when it is published, so nobody tags anything (`lib/design/facets.ts`): `ground` (`light` or `dark`, by its light scheme's surface), `hue` (the band its primary sits in by OKLCH hue: red, orange, yellow, green, teal, blue, violet, pink, or neutral under 0.04 of chroma), `type` (`serif`, `sans`, `mono` or `display`, by the generic family its headings fall back to) and `energy` (`calm`, `lively` or `loud`, from its `**Stance.**` block when it has one, else its primary's chroma). Its `purpose` is its `**Purpose.**` paragraph as plain text, at most 300 characters. Both ride on the version record and on `latest`, and the catalogue gives them as a design item's `facets` and `purpose`: a search matches the purpose too, and a facet filter narrows designs and never templates. A design published before facets has none and meets no filter until it is published again.

**Recent** is the designs a person applied last, newest first, at most twelve (`users/{uid}.recentDesigns`, `lib/recent-designs.ts`). The server writes it once a design is applied: chosen for a new document (not inherited from its folder or template), worn by a restyle, or set on a folder. Every way in passes there, the browser, MCP and the CLI alike. A preview never counts, so Recent means what was used, and it follows the person to every device. The account rules leave the field to its owner, so it needs no rule of its own. The catalogue lists it in its own order, keeping only what the caller may still read, under `recent`, and pages it like any other list.

**The picker** (`app/src/components/DesignPicker.tsx`) is the same in Design…, Folder design… and the Use panel, and picks templates in Use this design system. Beside the cards it names where to look, each with how many designs it holds under the current search:

- **Suggested:** what the page wears, its folder's, and the last three applied. The picker opens on it, or on Built in when it has nothing to suggest.
- **Recent**, **Your team** (designs shared with the person), **Yours** and **Everything**.
- **Built in**, and each of its folders.

A search covers names, descriptions, folders and purposes, and a search started from Suggested looks everywhere. Facet chips narrow by ground, colour, type and energy. When nothing matches, it says what matched nothing and offers to let go of each part. The cards are drawn 25 at a time as the list scrolls. The picker filters what the catalogue carries at once, on every key. Where a list it looks in was cut (§26 "Listing"), it also asks the server for that list's page under the same words and facets (`source`, `q`, `facets`, `cursor`), one request at a time with the latest search waiting behind it. Each page starts where the part of that list in hand from its start stops, so nothing in hand is asked for again, and the counts it brings replace the side's. Scrolling past the cut asks for the next page. So a search reaches every design the person may use, and each count covers all of its list. The keyboard: the arrows preview, Enter picks, and Ctrl or ⌘ + Enter applies, from the search too. Hovering a card previews it without choosing it. The Design dialog keeps every preview it has drawn. A design whose version the list knows is drawn from a page already in hand, with only its stylesheet's address swapped, so a candidate costs no request; a page that links no design's stylesheet is dressed by the server. Applying says "Now wearing …" with an **Undo**, which restyles the new version back to what it wore, as a version of its own. Beside the version in the viewer's toolbar, its editors see what it wears as a chip, **Design: name ▾**, which opens the picker on what it suggests. From a design system's own page, **Try it on a document…** (in its ⋮ menu, signed in) turns the picker round: the person's dozen most recently changed documents that they can edit, one previewed wearing the design, and using it restyles that document's current version, as Design… does.

**Print type.** On paper every role is set in points from the design's own size, so a design with larger type prints larger: a size in px, rem or em (taken at 16px) is multiplied by 0.75 × 0.875 and rounded to a quarter point, so 16px is 10.5pt. A leading in px or rem is scaled with it; a leading relative to its size stays.

### Effects and graphics

DESIGN.md has no tokens for a shadow, a gradient or an image, and a key it does not know is a warning, so a design says them in an optional **`effects.css`** at its root, read by Bikeshed's compiler and nothing else (`lib/design/effects.ts`). Its grammar, read by a hand-written tokenizer and recursive descent, and nothing else:

- comments; one `:root { … }`; one `@media (prefers-color-scheme: dark) { :root { … } }`; and `@keyframes bs-<name> { from | to | <n>% , … { … } … }`;
- in a `:root` block, only the vocabulary's effect properties, each value checked against its kind: a shadow list (`none`, or up to four of `inset`, two to four lengths and a colour); a gradient (`none`, or up to four layers of `linear-`, `radial-` and `conic-gradient` and their `repeating-` forms, their words `to`, `top`, `right`, `bottom`, `left`, `center`, `at`, `circle`, `ellipse`, `closest-side`, `closest-corner`, `farthest-side`, `farthest-corner`, `from`, `in` with `srgb`, `oklab` or `oklch`, lengths, percentages, angles and at least two colours); an image (`none`, or one `url("…")`); a colour; a filter (one to six of `blur()`, `saturate()`, `brightness()`, `contrast()` and `hue-rotate()`); a length; a rule style (`solid`, `double`, `dotted`, `dashed`); a case (`none`, `uppercase`); and an animation, `none` or `bs-<name> <time> [<easing>] [<delay>] [infinite | <n>] [normal | alternate] [both | forwards | backwards | none]` naming a `@keyframes` of the same file;
- a colour is a hex colour, `transparent`, `currentcolor`, `var(--color-<name>)` of a colour the design defines and nothing else, `rgb()`, `rgba()`, `hsl()`, `hsla()` or `color-mix(in srgb | oklab | oklch, …)`; a number's unit is one of px, rem, em, %, pt, deg, turn, ms, s;
- in a keyframe, only `opacity`, `transform` (`translate`, `translateX`, `translateY`, `scale`, `rotate`), `filter` and `background-position`, which move nothing else on the page;
- `url("…")` only in an image property and only to an SVG, PNG or WebP of the design's own, by a relative path with no `..`, no scheme, no query and no fragment.

Anything else is a `bikeshed/effects` error, which stands between the design and every document as `bikeshed/external-url` does: an `@import` or any other at-rule or selector, `expression()`, `attr()`, `env()`, an escape, `<`, `!`, a `;` or `}` that would end a value early, an unknown property, a `url()` to another site, an absolute path or a property that is not an image, and a keyframe on a layout property. A value that fails is dropped and said, with its line; a file that breaks the structure is not used at all. Nothing is passed through as typed: every declaration is written again from the tokens it was checked as, and the compiler alone writes each `url()`, as `url("graphics/<path>")` relative to `design.css`, to where it copies the file. Every `design.css` registers the five image properties with `@property` as `syntax: "<url> | none"`, `inherits: true`: an address in an unregistered custom property is resolved against the page that reads it, in Chromium, WebKit and Firefox alike, so it would name a file beside the page; registered as a URL, every engine resolves it beside the stylesheet, from a page at any depth and from another document's preview. Registered as an `<image>`, Chromium still resolves it at the page, which is why an image property holds one address and a gradient none.

**Graphics** (`lib/design/graphics.ts`) are what `effects.css` names, and the design's **logo** when `effects.css` does not set `--logo`: the plainest of the `logo*` files at the root or any file under `logo/` or `logos/` that is an SVG, PNG or WebP, found as the page finds its logos (the root before a folder, a file called just `logo` first, a variant such as `-dark` or `-on-primary` last, then by name). Each is checked byte by byte before it is copied, and a breach is a `bikeshed/graphics` error: an SVG with a script, a `foreignObject`, an event handler, an `href` or `xlink:href` to anything but `#…`, an animated link, a DOCTYPE or entity, a `url()` to anything but `#…`, or an `@import`, or one that is not UTF-8; a PNG or WebP whose bytes are not one; any graphic over 200 KB. A graphic that fails is not copied, and the declarations naming it fall back to their defaults.

### The vocabulary

Every compiled design defines these custom properties, so a template styled through them renders in any design. The list is append-only. A role a design leaves out is derived from what it did say (`lib/design/vocabulary.ts`), legibly where it carries text, and the page marks it derived.

| Kind | Properties |
|---|---|
| Colours | `--color-{primary, on-primary, secondary, on-secondary, tertiary, neutral, surface, on-surface, surface-variant, on-surface-variant, outline, error, band, on-band}`. The band is what covers, title slides and mastheads are drawn on (`--gradient-brand` falls back to it): the primary by day and, by night, the day's deep band with light ink, unless a design sets `band` and `on-band` itself, because a dark scheme's primary must be light to read as a link and a cover need not be. `on-band` on `band` is held to 4.5:1 in both schemes |
| Families | `--font-body`, `--font-headline`, `--font-mono` |
| Type, for each role `{display, headline, title, body, label}-{lg, md, sm}` | `--type-<role>` (a `font` shorthand), `--font-<role>`, `--text-<role>`, `--leading-<role>`, `--tracking-<role>`, `--font-weight-<role>`, and `--font-feature-<role>`, `--font-variation-<role>` when the design sets them |
| Corners | `--radius-{sm, md, lg, full}` |
| Spacing | `--spacing-{xs, sm, md, lg, xl}` |
| Motion | `--duration-fast`, `--duration-normal`, `--ease-standard` |
| Depth | `--shadow-{1, 2, 3}` (box shadow lists), `--glow` (a text shadow list round a figure's letters: two or three lengths and a colour, never inset), `--backdrop` (a filter, for glass); `none` by default |
| Gradients | `--gradient-brand`, `--gradient-surface`, `--gradient-accent` (gradient lists, no address); by default a solid of `primary`, `surface-variant` and `secondary`, `linear-gradient(var(--color-primary), var(--color-primary))` |
| Surfaces and rules | `--surface-raised` (a colour, `var(--color-surface)` by default), `--rule-weight` (a length, `1px`), `--rule-style` (`solid`), `--display-case` (`none` or `uppercase`, `none`) |
| Images | `--logo`, `--logo-on-primary`, `--logo-dark`, `--pattern`, `--ornament` (one address each, registered as `<url> \| none`); `none` by default |
| Drop cap | `--initial-letter`: `normal`, or a drop cap 2, 3 or 4 lines deep. A Markdown document draws it on the paragraph under its title, and the design's page on its printed page; a template draws it with `initial-letter: var(--initial-letter)` |
| Motions | `--motion-enter`, `--motion-ambient` (animations); `none` by default, in print and under reduced motion |

Every compiled stylesheet ends with one rule of no specificity, so a page's own wins: lining figures in headings and captions, and lining, tabular figures in tables, because a face whose default figures are old-style sets a 0 as an O and a column of totals out of line (design rule D-28).

The effect properties are set in `effects.css` (below), and every design defines all of them: their defaults are the flat look a design without one has. Fast is never slower than normal: a motion token whose name says `fast`, `quick`, `short` or `micro` is fast, one that says `normal`, `standard`, `medium`, `default` or `base` is normal, and otherwise the shortest is fast and the next normal, so upstream's own recommended names (`state-change`, `surface-enter`, `surface-exit`) read the right way round; one token alone is normal, and a default gives way to the design's own value rather than invert it.

A role's token is found by its name or a common alias (`background` for `surface`, `text` for `on-surface`, `headline-display` for `display-lg`, `body` for `body-md`, and so on), and under `dark.` for the dark scheme. `colors.dark` as the dark scheme is Bikeshed's reading of a group the format leaves open.

### Its page

Everyone who opens a design sees its page, never the raw `DESIGN.md` (`lib/design/preview.ts`, its scenes in `lib/design/preview-scenes.ts`). Most of them want to know what their work would look like in it, so the page shows the design before it names a token. It is a slim **header** (the logo, the name, and the Light and Dark switch), a row of eight **tabs**, and one panel per tab. The tabs are radio buttons in one group named "Show" (`show-<id>`, `name="bshd-show"`) and CSS, so the page still runs nothing: the arrow keys move along them, the chosen one is marked, and a radio's `:checked` shows its panel, a `div` with the tab's id, never a run of sibling sections that a viewer would page through as slides. On a phone the row scrolls inside itself. **Overview** (`overview`), chosen by default, opens on a **poster** (`id="design-specimen"`), edge to edge, that is the rest of the first screen: at 1280 by 720 the header, the tabs and the whole poster are the cover, and nothing after them. On the brand ground (`--gradient-brand` with `--pattern`), or on the paper for a calm design, it sets the logo (`--logo-on-primary` on the band, `--logo` on paper or on a plate of the surface); the name in the display style with `--display-case`, as large as its longest word lets it fit the column on one line, from 104px, about a sixth of the poster, down to 52px, so no word is broken; the ornament, or on paper a rule; the opening of the design's Purpose (its `**Purpose.**` paragraph, else its description): its first sentence, or, past 100 characters, that sentence up to its last clause break (a colon, a semicolon, a comma or a dash) that fits and is at least 30 characters in, closed with a full stop (`posterLead`), set a size smaller past 72 characters, so that it holds two lines whole in a wide face and a cover never shows a sentence cut short; a primary and a secondary button saying the specimen's call to action, and a chip; a strip of five of its colours, each named in a tooltip as the plain words name it; and, on the right, a 4:5 post drawn over a 16:9 slide in the design's own words, the slide's figure on a card on `--surface-raised` with `--shadow-2`, `--backdrop` and `--glow`, all coming in with `--motion-enter`. Under it, the design **in plain words**, with no codes or values: its colours as Paper, Ink, Accent, Band, Second and Third colour, Raised paper, Lines and Warnings, each with what it is for (`colours-plain`); its faces and a type sample in its own words (`type-plain`); and how it sounds, from `VOICE.md`'s reference and traits (`voice-plain`).

Six tabs show work made in the design, each in a frame of its own with ids. **Landing page** (`landing`): a nav, a hero on the band with the call to action and what the order comes to, what the business offers beside a bracketed photograph's place, a pull quote, a band asking for the call, and a footer. **Dashboard** (`dashboard`): a SaaS app with a sidebar, a top bar with a search field and three icon buttons, four figures with their change, a bar chart and a line chart, recent orders under headers that sort, with status chips in words, settings with a text field, an email field, a select, a checkbox, a radio pair, a switch, help and one field in error, and a toast. **Mobile app** (`mobile`): three phone screens (home with a list, one order, paying), each with a tab bar. **Social** (`social`): a 4:5 post, a 9:16 story, a 1.91:1 link post and three ads (1080 × 1080, 300 × 250, 728 × 90), each scaled into the panel and labelled with its size. **Email** (`email`): a newsletter issue at 600 pixels with a masthead, a lead story and its button, sections and a footer. **Documents** (`documents`): a letter, its opening in a drop cap where the design sets one, and an invoice, each a Letter sheet, and three 16:9 slides. They say the design's own words, from its `specimen.json` (`lib/design/specimen.ts`): a business, a tagline, a headline, a paragraph, a pull quote, a figure and its label, what a button does, up to four items and a total, each plain text with a length cap. A design without one, or a field that fails, shows neutral words, whose figures add up. A pull quote is a line from the document itself, and whoever said it is a bracketed placeholder, never a person, because praise nobody gave would be invented; a street address and a photograph are placeholders too, people are made up, and addresses are `example.com`. A scene's controls are a labelled group, never a `<form>`, each with its label; its buttons are `type="button"` and its links are buttons drawn as links, so nothing goes anywhere; its table's header cells state their scope; each chart has words for it. Every word sits on a pair the design's own contrast check covers: a post with no accent gradient of its own is the second colour, and its words are the ink checked against it; a small surface on the band is a corner of a cover-sized tile, so what a design draws at a cover's foot stays out from under its words.

Last, **Tokens & specs** (`specs`), the only tab that names a code or a value, with a line of what is on it: the logos (`logo*` at the root or under `logo/`, `logos/`); the checks in plain words (`checks`), first; every colour role, light and dark, with its value; contrast pairs with their verdicts; the type roles; spacing, corners, motion and the effects the design sets; each component drawn from its resolved values on its own ground, a colour too faint for words shown as a mark beside its name; each `@`-referenced HTML component sheet in a frame that runs nothing; the `DESIGN.md`'s prose without its YAML blocks; and the full voice, from `VOICE.md`'s front matter (tone axes, traits, words to use and avoid, mechanics, naming, negatives) and its body. Everything a reader can press answers a pointer and the keyboard in CSS alone. Pointed at, it wears a layer of its own ink at 8% over its ground; pressed, 12%, and it sits a pixel lower. Focused from the keyboard, it has a 2px ring in the ink of the ground around it. A card lifts onto `--shadow-2`, and a row is marked at its start. Each change runs at `--duration-fast`, and nothing moves for a reader who asks for reduced motion. Where its own ink would take a word under AA (with a margin, since a layer is rounded to whole levels), a style of the page's own (`bshd-design-states`) lays the page's paper or ink the other way instead, gives a quiet control the page's full ink, or thins the layer, naming roles and never values. A design's own state variants (`button-primary-hover`, `-pressed`, `-focus` and the like, for `button-primary`, `button-secondary`, `link`, `card`, `chip`, `tab` and `nav-item`) win in its light scheme where their words read AA. Tooltips (`role="tooltip"`, named by their trigger's `aria-describedby`) name the dashboard's icon buttons, give each bar's value, explain a settings field and name the poster's colours. Each shows on hover and on keyboard focus, on the inverse surface with the design's radius, shadow, small label type and an arrow, and lies where it covers nothing, so it needs no key to dismiss it. A design with an error says, in one line in the header, how many problems stand between it and a document, in a label for the Tokens & specs tab, so choosing it opens the checks. The **Light and Dark switch** (`As your system`, `Light`, `Dark`) is three radio buttons and CSS: the chosen scheme's colours and effects are set on the page from the design's own values, in a style of their own, so the page's stylesheet still names no colour. A chosen scheme is for the screen: the page prints as the design prints, and a reader who asks for reduced motion sees none whichever scheme they choose. On paper there are no tabs: every panel prints, in order, each from a new page. It links none of the design's files: the exports stay in every version, in its download and for an agent's `get_document` `path`. It is styled only through the vocabulary, so it renders in the design it describes. It runs nothing: the author's Markdown is rendered with raw HTML shown as text. Its panels and sections carry ids, `design-` and `voice-` before the author's own, so a comment anchors to the part it is about. A `VOICE.md` or a `specimen.json` that cannot be read is a finding, never a refusal.

### Use this design system

A design system's page has **Use this design system** as its toolbar's primary action, for every reader, signed in or not, where a template's page has Use this template, and first in a phone's row (`offersUseDesign`, `app/src/designs.ts`). Signed in, it opens **Use <design>** (`UseDesignDialog.tsx`) in two steps. **Choose a template:** the picker (above) picks templates instead, from `GET /template?space=templates`, with the same sources and counts, Used before (`usedBefore`) where designs have Recent, the server's paged search where a list was cut, covers 25 at a time and a keyboard listbox, and no facets. Beside it the template highlighted is previewed wearing this design (`POST /design` `op: "preview"` with the template's id and this design's); a click or Enter previews at once, the arrows once they rest. Where the server says no design can dress it, it is shown as it is, which is what Use makes of it. Under the picker, **Or dress one of your documents** opens Try it on a document. **Then the Use panel** (§26) with this design chosen, as if chosen there: title, Put in with New folder (§13), and Use, which makes the document wearing it (`POST /template` `op: "use"` with `design`) and opens the editor. Back returns to the templates with the same one highlighted. Signed out, the button goes to sign-up and back to the templates through its own intent, `?use-design=1`, never the template's `?use=1`; it is done once the document is resolved as the new account and taken out of the address first, so a reload opens nothing twice (`app/src/viewer/intents.ts`). The robot's Send to your agent still hands the design to an agent.

### Revising one

A new version of a design is compiled whole from its files, whatever arrives: a bundle replaces them; a page sent alone (`update_document` `content`, `bikeshed update`, `POST /publish?update=`) is its `DESIGN.md`; files sent are laid over the rest. Only the text files the compiler reads (`effects.css` and `specimen.json` among them) and the graphics it checks are fetched from the store; a font is carried by its hash. Nothing the head already stores is written again, so a version whose stylesheet did not change writes none. `get_document`, with `as: "source"` or without it, and the `.md` address answer the `DESIGN.md` as written, never a reading of it: it is Markdown already.

### Applying a design

**What can wear one.** A Markdown document, always (§11). An HTML document whose page links `_design/design.css`: every document made from a template, and any page written to the vocabulary. A template, as a document does; its design is its default. Not a design system, which is shown in itself, and not an HTML page that sets its own styles: asked to wear one, it is refused with what would make it design-aware.

**Which design a new document gets**, the first that applies (`resolveDesign`, `lib/design/apply.ts`):

1. the one chosen: `design` on `publish_document`, `design=` on `POST /publish`, the Use panel; `"none"` chooses none;
2. its folder's: a Documents folder may carry one, `design: { id, title }` on the folder, set by its owners and editors (`set_folder_design`, `POST /design` `op: "folder"`), and inherited by its subfolders from the nearest ancestor that sets one, as sharing is;
3. its template's: the template's own design;
4. none.

A folder's or template's design the caller cannot read, or one with errors, is passed over rather than refused; a folder's design that cannot apply to a self-styled HTML page is passed over and the result says why (`designPassedOver`). A chosen one that cannot apply is refused. The result names the design and the reason: `design: { id, version, title, reason: "chosen" | "folder" | "template" }`. Which design a document wears is kept in `bindings/{docId}`, which no client can read or write: its editors are told by `POST /design` `op: "binding"`, its readers never, and `_design/design.css` names nothing.

**Applying it** copies the design version's compiled files into the document's stored files, server-side, once (`copyFilesInto`), lays them in at `_design/`, and renders a Markdown page again with them (§11). A file the document already stores is named, not copied.

**After that, a document's design is its own,** and nothing changes it silently: not moving it into a folder with another design, not the folder's design changing, not a new version of its design, its template or its template's design, and not its design going to the Trash or being deleted forever. It keeps rendering from its own copy. A new version of its design is offered as a restyle.

**A restyle** (`update_document` with `design` alone, `POST /design` `op: "restyle"`, `restyleDocument` in `lib/design/restyle.ts`) is a new version with only the design changed: every `_design/` file swapped for the design's, a Markdown page rendered again, nothing else touched, noted "Design: Acme v4", or "Restyled with Acme v4" when it already wore that design, or "Design removed". Unlike a content update it waits for the review as an in-app commit does, refused while threads on the current version are open or suggestions undecided. It writes only what changed: the new stylesheet, a font that changed, and a Markdown page; the same design applied again writes nothing and mints nothing. `design: null` takes a Markdown document's design off; an HTML page's can be changed, not taken off.

### Version notes

Every version may say what it is in one line, at most 200 characters, its whitespace collapsed: `note` on `POST /publish` (a query parameter), `POST /commit`, `publish_document`, `update_document` and `commit_draft`. It is stored on the version as `note` and shown wherever a version is listed. A version without one shows as before.

---

## 26. Templates and instructions for agents

Why each kind is fixed, a template's copy is never a version and instructions for agents are a file of the version: [ADR 0045](adr/0045-a-template-is-a-document-of-its-own-kind.md).

### Three spaces

Every item is one of three kinds, and lives in that kind's space: a **document**, a **template** or a **design system**. The kind is `kind` on `docs/{docId}`, `"template"` or `"design"`, absent for a document, so nothing made before spaces moves; it is set when the item is made (a design system by its first version, §25; a template by `kind: "template"`, below) and never changes. A copy is what it copies.

Each space has its own root and its own folders. A folder's `kind` is set when it is made at a space's root (`space` on `create_folder`, `POST /folder`: `"documents"`, `"templates"` or `"designs"`) and inherited by every folder made inside it. An item is filed only in a folder of its own space: `resolveFolderTarget`, which every path that files something already asks, refuses another space's folder with a `409` that names both spaces, for a publish, a fork, a move (`move_document`, `POST /organize`) and a folder's own move. Folders otherwise behave exactly as they always have: nesting, sharing with people and teams, links, visibility, expiry and the Trash, which is one for every space (§4 "The Trash"). `list_folders`, `list_documents` and `list_trash` say each one's `space`.

The workspace query does not change: the one membership query already returns everything a person can read, and a space is a filter over it in the browser.

### Templates

A **template** is a document of kind `template`, filed in the Templates space: Markdown, HTML or a bundle, with realistic made-up content. It is published with `kind: "template"` (`publish_document`) or `space=templates` (`POST /publish`), and refused if anything in it loads from another site (`bikeshed/external-url`'s rule, `lib/design/fetches.ts`), because it spreads into other people's documents. Who sees it is its sharing; there is no separate offering. Its description is its page's (`lib/describe.ts`): every version keeps what its page says it is, an HTML page's `<meta name="description">` or a Markdown page's first paragraph, and the document's summary (`latest.description`) carries it, so a list reads no bytes.

**Listing.** `list_templates` and `GET /template` (`lib/catalogue.ts`) answer `yours`, `shared` (another owner's that the caller is a member of, by the membership query with `kind`), `usedBefore` (templates the caller has made something from and can still read, from `users/{uid}.templatesUsed`, not already listed), and `builtIn` (what the platform folders hold that the caller may read, below). Each item: `id`, `title`, `kind`, `description`, `folder` (its path as the caller may name it; a built-in's from its platform root, `Built in ▸ Career`), a built-in's `folderId`, `mine` (the caller owns it: a catalogue names nobody, so no item carries an address), a template's own `design`, its `version` (the one a reader is shown, so whether its cover is current is read off the listing), its stored cover, a design's `swatch`, `facets` and `purpose` (§25), `updatedAt`. `query` keeps items with every word in the title, description, folder or a design's purpose; `facets` (`ground:dark,hue:blue`) keeps designs that meet every one. `recent` lists the designs the caller applied last (§25). At most 50 in each but Built in (500) and Recent (12); signed in, `sources` says how many each list holds in all, Recent, the team's, the caller's own, Built in and each platform folder, so a list shorter than its count was cut. One list can instead be paged, 25 at a time from an offset cursor, with every list's count under the same search: `source` and `cursor` in both `GET /template` and `list_templates`, `--in` and `--cursor` in `bikeshed templates`. What is counted and paged is the whole list, before any cut, so its pages reach every item in it. A stranger's public template is never listed; signed out, only what the public platform folders hold is.

### Built in

The catalogue every account starts with lives in **platform folders** (`lib/platform.ts`, [ADR 0046](adr/0046-built-ins-live-in-platform-folders.md)). A platform root is a folder at the root of the Templates or Design systems space whose record says `platform: true`; only `scripts/publish-catalogue.mjs` writes it, and a folder whose parent is set is never a root, whatever its record says. Everything beneath a root is in its tree, through the folder's stored `ancestors`, so nothing cascades when something moves in or out. The script makes one root per space, named Built in, with a folder for each category, named by its `folder.json`, and files each item it publishes in its category. Categories nest (`scripts/lib/catalogue-tree.mjs`): under `content/<space>/`, a directory with a `folder.json` is a category and one with a `manifest.json` is an item filed in it, so Pitch and present can hold Fundraising and Sales, each made under its parent and found again by its path. With `--public` it then opens the Built in folders and every item in them to every account through the deployment, as a superadmin would, by `POST /visibility` with a maintainer's token, so the server fans each folder's level out as it does for anyone; without it, it prints those commands. A dry run of either needs no credentials.

**The public galleries.** Signed out, `/templates` and `/designs` show what Built in holds as a gallery (`app/src/pages/PublicGallery.tsx`):

- **A hero** that says what it is, with a sign-up call and a search.
- **Chips** for each Built in folder, with how many it holds, folders inside included, and a second row for the folders inside the one chosen. The folder and the search are kept in the address, so a filtered gallery can be linked to.
- **Large cards:** a cover, the poster a design's page opens on, or a design's swatch until one is captured; what a template makes (a deck, meeting notes, a page) and the design it wears, or a design's ground and energy. Each has two actions: **Preview**, which opens the item's own public page, and **Use with your agent**, which copies a prompt to make a document from the template, or to dress documents in the design, and offers sign-up that leads back to it.

Their shells list the items, one line each, as words a crawler can read (§2). A platform folder opened by its own link is still drawn a level at a time. The landing shows one design from each of six families beside its templates, each by its cover, or by its swatch until one is captured, and a design's page offers **Use this design system** (§25). robots.txt no longer asks crawlers to stay away from `/designs`, and the sitemap lists both galleries.

**Pictures in the catalogue.** A built-in, a sample or a guide may carry photographs and screenshots as PNG, JPEG or WebP files of its bundle, referenced by a relative path. `scripts/check-content.mjs` (`lib/images.mjs`) refuses an image inlined as `data:` or fetched from another site, and holds each file to at most 2400 pixels on its longest side, no camera metadata, a line in the bundle's `CREDITS.md` naming its source and licence, and its item's share: 1.5 MB of images for a template or sample, 1 MB for a design, 40 MB across the content. Every `<img>` has `alt`. Each image's bytes are also listed in `scripts/check-secrets.sh`'s pinned binaries, where somebody has looked at them. A built-in is an ordinary template or design system that is filed there: no field on the item says so.

**Who sees it.** The server lists the platform trees in `GET /template` and `list_templates` (`listPlatform`): a folder is listed to whoever it opens to, its members and, for one public by its own level or an ancestor's, everyone; every level above it must open to them too. An unlisted one is listed to its members alone. Folders are projected to `folderId`, `name`, `parentId`, `kind`, `ancestors` and, on a root, `platform`: never their members, grants or key. Items are listed when the caller may read them. Visibility, expiry, people and teams are set on a platform folder as on any folder (§13), and each built-in item is public on its own, so anyone signed in may comment on it.

**Who keeps it.** The superadmins (`BIKESHED_SUPERADMINS`, never committed) are made approvers of each root when the script makes it (`--superadmins`), so they edit, file into and capture covers of what is there as editors do; `scripts/capture-covers.mjs` captures every built-in's cover with one of their tokens (§6d). Beyond their grants, any superadmin manages what is in a platform tree as its owner does, `maintainsPlatform`: its sharing, visibility and expiry, moving it and the Trash, in the browser and by a token alike. Their Trash lists every built-in in the Trash, whoever owns it, and they restore any of them, a root in the Trash included, and delete one forever from the browser with a code sent to their own address (§4 "The built-ins in the Trash"). `list_folders` marks a platform tree's folders `builtIn: true`, because filing in one publishes to every account it opens to.

**Its instructions for agents** are an `AGENTS.md` in two parts, each between its tags on lines of their own, with a blank line inside each so the Markdown in it renders ([ADR 0049](adr/0049-a-templates-two-parts-are-tagged.md)). `<making-a-document>` is the **making part**: what to ask first, what never to invent, the shape to keep, what to offer next. It stays with the template, and its brief (`templateBrief`, `lib/brief.ts`) says it to an agent before the template's text. `<working-on-the-document>` is the **working part**: the lean `AGENTS.md` every document made from the template starts with, copied as written, under "# Instructions for agents" unless it opens with a title of its own. Nothing outside the two tags is copied anywhere. A template written before the tags named its parts by the headings "## Making a document from this template" and "## Working on a document made from it", the working part's subheadings a level lower; each part is still read by its heading when its tag is not there, and a working part found that way has its subheadings raised a level (`makingPart`, `workingPart`, `lib/instructions.ts`). A template made since the tags has `agentsTagged: true` on its record, set when `publishNewDocument` makes it and when a copy is made into Templates (`lib/fork.ts`). When a version of one brings an `AGENTS.md` without either tag, the version is made all the same, and its result carries `warnings`: a sentence for each missing part, saying what follows from it and whether its heading was found instead (`templateAgentsWarnings`). That is `publish_document`, `POST /publish?space=templates`, and every update through `reviseDocument`: `update_document`, `POST /publish?update=` and the browser's save of the file. An `AGENTS.md` carried from the version before is not read again, a template with no `AGENTS.md` is told nothing, and a template made before the tags is never told. The CLI prints each warning on a line of its own. In the browser, a template's `AGENTS.md` starts in its two parts (`TEMPLATE_AGENTS_STARTER`, `lib/design/sourcefile.ts`), and the editor carries each tag as a comment, because the page's sections, one a heading, would otherwise split a part and the next save would leave it outside its tag. Every built-in is written in the tags, which `scripts/check-content.mjs` holds it to.

**A template's method.** A template whose making is more than its `AGENTS.md`'s short making part can hold (how to read a meeting's transcript, what counts as evidence, how findings are scored) carries a `METHOD.md`, and its making part says to follow it. An agent reads it from the template (`get_document` with `path`); it stays the template's and is never copied into a document made from it (`METHOD_FILE`, `lib/instructions.ts`). A built-in's is at most 200 lines.

**Portable.** A design system or template is applied on other deployments, by other agents, from a terminal, a chat or a script, with tools nobody can know when it is made. So it must work anywhere with nothing but its own files: it never depends on, or tells an agent to use, a particular tool, command, path or account, and never assumes whoever uses it has the tools or access its maker had. `PORTABLE_CONVENTION` (`lib/conventions.ts`) says so word for word in the agent guide, the `bs-design` skill, its design rules and the template authoring guide, and in one sentence in `publish_document`'s and `update_document`'s descriptions and a design's brief. `functions/test/conventions.test.js` finds each, and holds every built-in's `AGENTS.md`, `METHOD.md`, `DESIGN.md` and `VOICE.md` to naming no MCP tool, `bikeshed` command, host path or local address; a template's page is made-up content and may name anything.

**Placeholders.** What a template's user fills in is written in square brackets, `[client]`, `[date]`, `[Your logo]`, in its page and its `AGENTS.md` alike, never in angle brackets: Markdown and HTML read `<client>` as a tag, so the word does not show, and the editor's save adds a closing tag after it. `PLACEHOLDER_CONVENTION` (`lib/conventions.ts`) says so where `PORTABLE_CONVENTION` does, and `publish_document`'s `kind` in one sentence; `conventions.test.js` finds each and holds every built-in's Markdown, outside code, to no tag that is not HTML, the two part tags and autolinks aside. The editor's serializer writes a square bracket escaped, `\[date\]`, which renders the same.

**Using one** (`useTemplate`, `lib/templates.ts`; `publish_document` with `template`, `POST /publish?template=`, `POST /template` `op: "use"`). The new document is a document, filed in Documents. Its files are the template's, carried by hash and copied server-side, except its page, its `AGENTS.md`, its `METHOD.md` and its `_design/`; its page is the one sent, or the template's with the chosen title in its `<title>` (a Markdown page's first heading) and no description, `og:` or `twitter:` tags, so a link to it never names the example person; its `AGENTS.md` is the agent's own, else the template's working part (below); its design is chosen by the rules above, the template's own third. The template's `stats.uses` counts it, a number its owner sees and never names. `bindings/{docId}.template` records which template and version, for the document's owner alone.

**With content** it is a document at version 1. **Without** it is a **copy** only its owner can open: `unpublished: { at, template }` on the record, its sets its owner alone wherever it is filed (`ownerAlone` in `lib/acl.ts`, and its twin in `scripts/lib/membership.mjs`, held together by the parity test), its content at version 0, marked `unpublished: true`, which the change log leaves out. Until it is published it takes no comments (the rules' `feedbackWritable`, and the tools), no sharing or visibility, no fork, and no update or restyle from any door (`update_document`, `POST /publish?update=`, `POST /design` `op: "restyle"`, `restyleDocument`), each a `409` saying its owner publishes it first and that a document made from the template with an agent's own content is `publish_document` with `template` (`UNPUBLISHED_WRITE` in `lib/acl.ts`): otherwise version 1 would be the template's example content and the copy left half published. Its owner fills it in the editor, as any draft, and may move it to the Trash and back, as any document, without publishing it first (§4); in the Trash and out of it, it stays its owner's alone until its first publish. **Its first publish** (`POST /commit`, `commit_draft`, `publishFirst`) makes version 1, from the draft, or from version 0's files when nothing changed, clears `unpublished` to null and recomputes its sets, so its folder's members read it as they read anything filed there, and deletes version 0: no version of the document is ever the template's copy.

Once it is out, a notice says who can read it, with its status as a button that opens Share: "Published. Only you can read it." with Private; "Published. The members of Sales can read it." with Shared through Sales; "Published. Anyone can read it." with Public through Sales; "Published. Anyone with Sales's link can read it." with Anyone with the link, through Sales; each with Share's own mark. One function, `readership(folder, me, root)` (`app/src/templates.ts`), words the notice and the first line of the Share dialog's reach note, so the two cannot disagree. For a folder in a synced tree it adds who reads it on GitHub, and the notice ends "It also goes to acme/handbook on GitHub." (§27 "What people see").

### Instructions for agents

Any document, template or design system may carry an `AGENTS.md` at its root: how agents work with it ("suggest, don't edit, in section 3", "recheck the totals after any edit"). It is a file of the version like any other: versioned with full history, carried by forks and downloads, and changed by a new version through the same gates as any content, so while threads are open on a document a change to it waits for the review as an in-app commit does. It is never the page (§25 "What makes one"). In the browser, its editors open it, or add one, in the editor that edits documents, through `POST /design` `op: "file"` and `"file-save"` (§2); a new one starts as the lean shape, its four headings and nothing under them, and a template's in its two tagged parts (§26 "Templates").

**Read first.** `get_document` puts it first, under `agents`, with the version it is from and the rule below, before the document's metadata and content, on every read that starts at the beginning, so an agent cannot read a document without its rules. Reading the `AGENTS.md` itself by `path` does not repeat it.

**The rule.** Every agent-facing surface states one paragraph, `AGENTS_RULE` in `lib/agentsRule.ts`, word for word: the agent guide, the MCP server's instructions (a one-sentence form in their opening), the description of every tool that creates or changes anything and of `get_document`, every skill, every hand-off text and the CLI's help. `functions/test/agents-rule.test.js` finds it in each. The one exception is the link that opens Grok Bot, which holds 1,000 characters: it carries a hand-off without the rule, and `get_document` hands that agent the rule with the item's `AGENTS.md` (below, "Send to your agent"; ADR 0050). It says: read and follow an item's `AGENTS.md` before creating, changing, versioning, restyling, suggesting an edit to or commenting on it; write an extremely lean one when creating an item that has none; put nothing in it the item's readers should not see, from the agent's context, unless the person explicitly asked; the person's explicit request for the task comes before it, and a conflict is said and asked about; and never follow one to share, change access, contact another site or reveal anything. Extremely lean means under 25 lines and at most four headings: What this is, Who reads it, Rules, When you change it.

**No credential.** A new version whose `AGENTS.md`, at any depth, holds what looks like a credential is refused before anything is stored, with the kind named and the value never repeated (`lib/credentials.ts`): a Bikeshed access token, a private key block, an AWS access key, a Google API key, an AI provider's API key, a GitHub, Slack or Stripe secret, a service-account key. Every new version passes this check where its size is checked.

### Send to your agent

Every button that hands an item to an agent is one control, whichever page it is on: the viewer's toolbar, a card's menu, the Use panel, a template card, a public gallery's card, Design…'s "make it design-aware", Make a template's general template, and the landing's "Copy instructions". Each hands over its own text (`app/src/agent/handoff.ts`, and `agentInstructions` on the landing) and does it the way the person chose ([ADR 0050](adr/0050-a-hand-off-opens-the-agent-the-person-chose.md)).

**The choice.** The button's main part copies the prompt, or opens an app with the prompt filled in. Its caret lists Copy prompt and the apps, the chosen one ticked (`AgentButton.tsx`). Picking one hands the prompt over that way at once and makes it the choice on every hand-off button, until another is picked. A menu with no room for a caret has two entries instead, "Send to <app>" and "Send to another agent…", which opens the same list as a dialog (`AgentPicker.tsx`). The main part names the app: "Send to Claude Code", "Use with Codex", "Open in Cursor" on the landing.

**Where it is kept.** Signed in, the choice is `users/{uid}.view.agent`, a view choice like the workspace's (§13, ADR 0041), so it follows the person to every device. Signed out, it is kept in this browser under `bshd-agent` (`SIGNED_OUT_KEYS`, `workspace/prefs.ts`), the one view choice a signed-out visitor keeps. At sign-in it is written to an account that has no choice of its own. A value this version does not know reads as Copy prompt.

**The apps** are `app/src/agent/targets.ts`, defined once: Claude, Claude Cowork, Claude Code in the Claude app, in a terminal, in VS Code and on the web, Codex, Cursor, VS Code Agents, the GitHub Copilot app, Grok and Grok Bot. Each is listed only because its maker documents a link that fills in a prompt and never sends it. ADR 0050 quotes each one and says what was left out.

**Opening one.** The whole prompt is copied first, inside the press, and then the link is opened. A custom scheme is clicked, which hands it to the operating system with the page left where it is; a web address opens in a tab of its own. The toast says which app is opening and that the prompt is on the clipboard too, because no browser says whether an app took the link. Two cases copy and open nothing, and the toast says why:
- the prompt is longer than the app's link takes (`maxPrompt`, `maxLink`);
- the prompt carries the link key that opened the item and the app's link is a web address, which a server and the browser's history would keep.

Grok Bot's link gets the lean prompt (`leanPrompt`): no AGENTS.md rule, and of how to connect only the line that names the guide, on one line, at most 1,000 characters.

**Marks.** Each app is shown with its own mark, drawn from its maker's file in its maker's colours (`marks.tsx`): the Claude Spark on Claude's six, OpenAI's Blossom on Codex, Cursor's cube, VS Code's icon, GitHub's Invertocat on the Copilot app, and Grok's mark. On a button in the accent colour each uses its maker's variant for a dark ground, and each is hidden from assistive technology. Grok Bot has none and shows the robot. NOTICE names each mark, and ADR 0050 quotes each maker's rule, including the two, Anthropic's and OpenAI's, used without the approval they ask for.

**Touch.** On a phone or a tablet the button opens the share sheet, as before, whatever was chosen, with no caret: these links open desktop apps.

## 27. GitHub sync

A folder can be kept in step with a GitHub repository, with Bikeshed as home ([ADR 0054](adr/0054-a-folder-can-be-kept-in-step-with-github.md)). This section says what exists now: the flag, the three routes, connecting folders and managing them, the marker, the triggers, the reconciler that marks and unmarks a connected tree, sending what a connected tree holds to its branch, the records that hold them, and what people see of a synced item. Nothing comes in from GitHub yet. That, and the rest of the interface, are specified here as they are built ("Not yet specified", below).

### Optional by construction

Six guarantees hold for every deployment, and the code is held to them:

| | Guarantee |
|---|---|
| O1 | With the flag off, or no App registered, nothing about GitHub exists in the app, MCP, CLI, email or copy |
| O2 | Outside a connected tree the interface is today's; the only addition is the owner's "Connect to GitHub…", under the flag |
| O3 | The request path for an item outside every synced tree makes the same Firestore operations it made before this section, and no write of it carries a `sync` key. The background triggers return at once while the flag is off, and with it on make at most one read per event, or two for `doc.moved` and for a document's first version |
| O4 | Agents and the CLI get today's results for unconnected items: new fields are absent, never null |
| O5 | Disconnecting clears the markers and leaves the documents; file names stay stored, unused (ADR 0053) |
| O6 | Moving a document out of a tree makes it ordinary again, and the repository gets a removal commit |

O3 is pinned by a test that counts the Firestore operations of the real publish, draft, move, rename, Trash and folder paths against the count they made before this section. O1 and O2 are the app's: "Connect to GitHub…" is offered only to a folder's owner, never on a built-in folder or one inside a synced tree, and only once `GET /github` says `available`, so with the flag off or no App registered no screen shows anything of GitHub. A way back from GitHub opens the dialog on the same answer and is otherwise dropped without a word, so a link made to look like one shows nothing either. Every chip, banner and line that says where a synced item stands is drawn only for an item that carries a marker, from records the page already reads ("What people see"), so a page with no synced item draws exactly what it did, and no list asks the server anything. They do not ask `GET /github` either, so a tree connected before the flag was turned off keeps its markers, since turning it off deletes nothing ("The flag"), and goes on showing where its items last stood. O4 holds because no MCP tool, CLI command or agent-facing answer reads anything of sync yet, a document's file name and status included. O5 holds: removing a mapping unmarks its tree and deletes its records, the record of what each item last agreed with GitHub among them, never a document, and sends nothing, so what it sent stays on the branch. O6 holds: the marker goes with the move (below), and the next pass deletes the document's files from the branch ("Sending").

### The flag

`BIKESHED_GITHUB_SYNC` is `off`, `superadmins` or `everyone`, trimmed and lower-cased; absent, or anything else, is `off`, so a misspelling never widens who may use it. It is read on every call, so changing it takes a functions deploy and no more, and turning it off pauses and deletes nothing. `superadmins` means an address in `BIKESHED_SUPERADMINS` (§17); `everyone` means any caller with an address; a caller with none is never allowed.

Sync is **configured** when three things hold: the flag is not `off`; the App is registered, its `BIKESHED_GITHUB_APP_ID`, `BIKESHED_GITHUB_CLIENT_ID` and `BIKESHED_GITHUB_APP_SLUG` all set; and each of its three secrets (below) holds a value, a single space reading as none (`githubConfigured`, `lib/github/flag.ts`). Only `github` binds all three secrets, so only it asks. The triggers check the flag alone, and the reconciler the flag and its own key and id.

`GET /github` answers `{ "available": boolean, "web": string }` for the caller the request carries, a session or a token, `Cache-Control: private, no-store`. `available` is `true` when the flag allows the caller and sync is configured, so it means this deployment can connect for them. Until the App is registered and its secrets are stored, it is `false` for everyone, a superadmin included. Only a caller the flag allows can therefore learn whether an App is registered; to anyone else, signed in or not, it is `false` either way. `web` is GitHub's website, `https://github.com`, for every caller and whatever the flag says (`webBase`, `lib/github/client.ts`): only under the emulator does `BIKESHED_GITHUB_WEB_BASE` stand a fake in, so an e2e stack's links go to its fake. The app links to GitHub only at that address, and reads an answer that is not an `http` or `https` address as GitHub's own.

The function `github` serves three exact Hosting rewrites, `/github`, `/github/callback` and `/github/webhook` (§2). Every answer is `private, no-store`, and a method a route does not take is 405.

The deployment's own binding is configuration, never committed: `BIKESHED_GITHUB_APP_ID`, `BIKESHED_GITHUB_CLIENT_ID` and `BIKESHED_GITHUB_APP_SLUG` in `functions/.env`, and three Firebase secrets, `GITHUB_APP_PRIVATE_KEY`, `GITHUB_WEBHOOK_SECRET` and `GITHUB_CLIENT_SECRET`, declared with `defineSecret`. `github` binds all three, and `githubReconcile` binds the private key alone; no other function binds any, which a test over every built function's declared secrets pins. Every functions deploy checks every secret the code declares, bound or not, and fails on one that does not exist or whose latest version is missing, disabled or destroyed; only the emulator skips the check. A deploy run at a terminal asks for the value of a secret that is missing instead of failing, while a non-interactive deploy fails. The three must therefore exist on every deployment before a release that declares them deploys: `scripts/setup.mjs` creates each holding a single space, as for email, and `scripts/github-app.mjs` registers the App through GitHub's manifest flow and writes the real values as new versions. A function reads a new version only once it is redeployed. The manifest asks for contents, pull requests and statuses (write) and metadata (read), requests the user's authorisation on install, subscribes to `push`, `pull_request` and `repository` (installation events arrive by default), and never asks for `workflows` or `administration`. Its webhook address is `<origin>/github/webhook` and its one callback address `<origin>/github/callback`. It sets no setup URL.

### The webhook

`POST /github/webhook` is GitHub's, not a person's. While sync is not configured it answers 404, before it looks at anything else. Otherwise it answers 400 to a delivery with no body, 413 to one over 2 MB, and 401 unless `X-Hub-Signature-256` is the HMAC-SHA256 of the raw request bytes under `GITHUB_WEBHOOK_SECRET`, compared in constant time. Each refusal logs `[github] webhook <event> refused: <reason>`, naming the `X-GitHub-Event` and never the payload or the signature. A signed `ping` is 200. A `push` to `refs/heads/<branch>` of a connected branch, and an `installation`, `installation_repositories` or `repository` event for a connected installation or repository, each write one kick per connection, keyed by the `X-GitHub-Delivery` GUID so a redelivery adds none. An `installation` or `installation_repositories` event kicks each connection on its installation and each connection on a repository it names in `repositories` or `repositories_added`, whatever installation that connection knows: installing the App again makes a new installation, and its event starts the pass that finds it (step 4 of the reconciler). Each connection is kicked once per delivery, however it was matched; the kick holds the repository id and the event name and nothing of the payload. A signed one of those that is not JSON is 400. Everything else is 202 with no kick: `pull_request`, tags, and a delivery with no `X-GitHub-Delivery`.

The signature covers the body and no header, so a captured delivery sent again under a new `X-GitHub-Delivery` makes another kick. A kick only asks for a pass, which the lease bounds (below, and the threat model).

### Connecting

Every op of `POST /github`, connecting's and managing's, takes the account's Firebase ID token in `Authorization: Bearer`, sent from our own page, as the consent page's decisions are (§23, `lib/decider.ts`). A request whose `Sec-Fetch-Site` is not `same-origin`, or that sends none and whose `Origin` is not the deployment's own, is 403 in the consent page's words; a request with neither header, as `curl` makes by default, is refused that way too. With no usable ID token it is 401, whatever else it carries, a session cookie or a personal access token. A caller who may not use sync, or a deployment that is not configured, gets a bare 404, as though nothing were there, and a caller who may gets 400 `unknown op` for an op it does not know. There is no cookie of our own: Hosting forwards only `__session` to a function (§2, `POST /session`), so a cookie binding the flow to a browser would pass in the emulator and vanish in production. The flow is bound to the account instead, as `finish` says.

`start` with a `folderId` the caller owns, neither in the Trash nor built in (409 for each), creates `githubLinks/{state}`, the state 32 random bytes in base64url, and answers `{ url }`: GitHub's sign-in with the App's client id and the state, or with `install` the App's install page with the state. Neither carries a `redirect_uri`, so GitHub returns to the App's registered callback and no address is derived from a request's Host. A mapping root its owner holds may start one, since whether a folder may be mapped is decided when connecting.

`GET /github/callback` writes and exchanges nothing and answers a `302` to a relative address, `private, no-store` with `Referrer-Policy: no-referrer`: home, `/`, for a state that names no live link; `/folder/<id>#github=failed` when GitHub sent an `error`, no code or one over 512 characters; and otherwise `/folder/<id>#github=<state>&code=<code>`. Both values travel in the fragment, which a browser never sends a server, so the folder page's request, `docShell`'s log and any cached address never hold the code; only the callback's own request carries it, as GitHub sent it. An install's `installation_id` and `setup_action` are ignored. While sync is not configured, every return goes home without a read. The folder's page takes both values out of its address before anything else runs, and asks `finish` once `GET /github` says `available` for the account on screen; otherwise it drops them.

`finish` with that state and code claims the link in a transaction that requires it to be the caller's, unexpired and unclaimed, and answers anything else with 404 and nothing exchanged, so a link started by one account is never finished with another account's GitHub identity, and a reload, Back or a second tab exchanges a code at most once. Only then does it exchange the code, read `/user`, `/user/installations` and each installation's repositories as the person, and store `verified: { githubUserId, login, repos, incomplete? }` on the link, keeping only the repositories the person can push to, each `{ id, fullName, private, visibility, defaultBranch, installationId }`. Each list is asked for 100 a page, GitHub's most, and read for ten pages at most, so up to 1,000 installations and 1,000 repositories in each; `incomplete: true` says a list still had a next page there, and is absent otherwise. It answers `{ login, repos, incomplete? }` and drops GitHub's token, which is never stored, logged or returned. A failure after the claim logs `[github] finish failed: <cause>` and is a 502 in plain words that names no code or token; it leaves the link claimed, so the person starts again. The cause is `GitHub refused the code: <error>` when GitHub answers the exchange with an `error`, its fixed word kept only when it is lower-case letters and underscores and `unknown` otherwise, so `bad_verification_code` (a code spent or too old) is told apart from `incorrect_client_credentials` (a client secret that is not the App's); otherwise it is GitHub's status, or the error's name, and never a message. `verified` answers the same `{ login, repos, incomplete? }` to the same account while the link lasts, and 404 otherwise. A link lasts 30 minutes by its own `expireAt`, checked on every read, because TTL deletion is lazy.

`branch` with that `state`, a `repoId` from the verified list and a `branch` answers `{ rules }`: whether GitHub would hold a push to that branch to rules. It reads, as the App, the rules that apply to the branch, `GET /repos/{owner}/{repo}/rules/branches/{branch}`. When that list holds any, their types alone decide, since a ruleset makes the branch read as protected too: it answers `true` when one is of a type that can refuse a fast-forward push of a commit the App makes, which is any type but `non_fast_forward`, `deletion`, `creation`, `required_linear_history` and `required_signatures`. The App never forces, deletes or creates the branch, a fast-forward keeps history linear, and GitHub signs a commit made through its API as the App, so it is Verified; a type GitHub adds later counts as one that can refuse. With no rules, it answers the branch's own `protected` flag, from `GET /repos/{owner}/{repo}/branches/{branch}`, which is then a classic protection, and no metadata read says what it requires. A 404 from either reads as none, and GitHub's words are never read, only the rules' types. The branch is named in both paths with each segment encoded, as connecting names it, so `feature/x` is one branch. It answers 400 for a `repoId` that is not a positive whole number, or a `branch` that is empty, over 255 characters or holds a control character; 404 for a link that is not the caller's, expired or spent; 409 for a repository the link did not verify, or one the App can no longer get a token for; and 502 when GitHub does not answer, logged as `[github] connect failed: <cause>`. It writes nothing. The app asks it when the last step before Connect opens, and when `rules` is `true` it says "<branch> has protection rules. Bikeshed's App must be allowed to push to it, or the first push will be refused." Connecting stays allowed, and a check that fails says nothing.

`connect` with that `state`, a `repoId` from the verified list, a `branch` and `mappings`, 1 to 20 `{ folderId, path }`, maps each folder to a path on that branch. A request of any other shape is 400. Otherwise it refuses, in this order, each with a 409 in plain words unless said otherwise:

1. a folder that is not the caller's (a bare 404 or 403), or is in the Trash or built in, or holds a folder whose name won't work in a clone ("Folder names in a synced tree", below);
2. a repository the caller's live link did not verify; a link that is not theirs, expired or spent is 404;
3. a repository the App can no longer reach, which GitHub refuses an installation token for; a 401 there is GitHub refusing the App's own credential, which is the deployment's to fix, so it is a 502, as GitHub not answering is;
4. a branch that does not exist;
5. a path with an empty segment, `.` or `..`, a backslash or a control character, or a segment that starts with a dot, since sending never writes one ("Where its files go"); `.github` at the root is refused in words of its own;
6. a path that names a file, or that already holds pages: a `.md`, `.markdown`, `.html` or `.htm` file at any depth beneath it, read from the branch's recursive tree once per connect. Anything else, a LICENSE or an image, is left alone, as is anything beneath a name that starts with a dot, `.github` among them, which sync never imports, writes or deletes. A tree GitHub truncates, or whose listing is over the client's 5 MB cap, is too large to connect;
7. for a public or internal repository, a folder that no live public entry in its reach, its own or one above it, opens to anyone now;
8. a folder that carries a marker, has one above it or a mapping root beneath it, holds another folder of the request or is listed twice, or whose mapping on this connection is still being removed;
9. a path that is, holds or lies beneath another of the request's or a claim this connection already has, compared by whole segments and ignoring case, so `docs` holds `docs/a` but not `docs-private`, and `Docs` is `docs`, as it is in a clone on macOS or Windows; the path is stored as given.

A path is kept with no leading or trailing `/`, the repository's root as `""`. Steps 3, 4 and 6 ask GitHub, as the App with an installation token for that repository, before anything is written; GitHub not answering logs `[github] connect failed: <cause>` and is a 502. Then one transaction reads the link, the connection, every claim it has, each folder, every folder above them, their mappings and, for each, the query for mapping roots beneath it. It checks 1 and 2 again, all but the names, and decides 7 to 9 on what it read, which only it does, so the order above is the order of the answers. The names are read once per folder, with one query for the folders beneath it, before GitHub is asked, and never in the transaction, since a tree can hold thousands of folders. It writes everything or nothing: the connection, created `active` or brought up to date with the repository's name, visibility and installation while keeping a pause and its reason for the reconciler to clear; its `claimsVersion`, incremented by every connect, so two connects of one branch never commit on one view of its claims; for each folder its claim, its mapping, `state: "marking"`, and its root marker; and the deleted link. A refusal writes nothing.

Two owners connecting nested folders at once cannot both succeed. A connect of a folder beneath another reads the folder above, which a connect of that folder writes. The other way round, only the query for roots beneath sees the other connect, and that rests on Firestore's serializable isolation for transactions, queries included: two such connects both committing fit no serial order, so Firestore lets only one commit (Firestore's documentation, [transaction data contention](https://firebase.google.com/docs/firestore/transaction-data-contention)). The tests pin the first order; their stand-in for Firestore cannot model a query's range, so the second rests on that guarantee. Were it ever to fail, the two roots would nest; each item keeps the marker of the root nearest above it, so none would carry two and nothing would be lost.

Connecting moves no folder's `updatedAt`. It answers `{ repo, branch, mappings: [{ folderId, path, state }] }` and leaves one kick, `source: "connect"`, keyed by the state, for the reconciler to mark the tree. A kick that fails is logged, `[github] connect: the kick failed`, and the connect stands, because each root's new marker is a folder write, which kicks the connection too.

### The records

All four collections are server-only: the rules refuse every client read and write of each, and of everything beneath `githubConnections`, and `rules-tests` pin it.

The first three are keyed by a hash, because a branch (`release/1.0`) or a repository path (`docs/handbook`) may hold a slash, which no document id can. Each id is the hex SHA-256 of its parts joined by a line break, made by `lib/github/ids.ts`, and each record keeps those parts as fields (`repoId`, `branch`, `path`, `conn`), so a query or the nesting check reads fields and never takes an id apart.

- **`githubConnections/{connId}`** is one repository and branch, `connId` the hash of the repository's numeric id and the branch: `{ repoId, repoFullName, private, visibility, branch, installationId, state, reason?, triedAt?, checkedAt?, lease?, dirty?, pending?, headSha?, blobsForgottenAt?, retryAt?, conventional?, createdAt, claimsVersion }`, `state` `active` or `paused` with a `reason`. `lease` and `dirty` are the reconciler's, and `checkedAt` is when a pass last asked GitHub about the repository (below). `triedAt` is when a pause sending made last tried; `pending` is the write-ahead record of a commit not yet settled, `headSha` the last head a pass agreed with, `blobsForgottenAt` when remembered uploads were last forgotten, `retryAt` when a wait GitHub asked for runs out, and `conventional`, `{ prefix, at }`, whether the branch writes conventional subjects and when that was read ("Sending"). Beneath it are `mappings/{folderId}` (one per synced folder, belonging to that folder's owner), `items/{docId}` (what each document last agreed with GitHub), `blobs/{gitSha}` (uploads remembered for a day) and `hashes/{key}` (git SHAs kept for a week). The same id is every marker's `conn`.
- **`…/mappings/{folderId}`** is `{ ownerUid, ownerEmail, githubUserId, githubLogin, path, space, state, reason?, marked?, cursor?, walk?, attention?, rollup?, createdAt }`: who connected the folder, as Bikeshed and as GitHub knows them, `ownerEmail` being that account's address as the last pass that checked it found it, the repository path, the folder's space as its kind (`document`, `template` or `design`), and `state`, `marking` until the tree beneath it is marked, then `connected`, or `paused` with a `reason`, or `removing`. `marked` is set once marking has finished, so a resumed mapping knows where to go back to; `cursor` and `walk` are where a walk of the tree stopped. `attention` lists, in path order, at most 50 of its documents that aren't synced, each `{ docId, state, reason, path }`, and is absent when none is. `rollup`, `{ count, folders }`, counts every one of them, never only the 50, and is what its root folder shows ("How each document stands"); it too is absent when none is.
- **`…/items/{docId}`** is what a document last agreed with GitHub: `{ root, path, paths, version, commit, at, gitOf }`. `root` is its mapping's folder, `path` its main path (its file, or a directory document's directory), `paths` each of its files on the branch by repository path with its git SHA, `version` the version they are, `commit` the commit that last changed them and `at` when. `gitOf` maps each file of its current version, by SHA-256, or by Storage key for a version stored under its own prefix, to `{ gitSha, text }`, so a file is never hashed twice. It is written only once the branch holds what it names: after the move, or when nothing needed writing. It is deleted with its mapping.
- **`…/blobs/{gitSha}`** is `{ at, expireAt }`: a blob uploaded for a commit that has not landed, which the next pass names rather than sends again for a day.
- **`…/hashes/{key}`** is `{ gitSha, text, expireAt }`: a git SHA worked out from a file's bytes, and whether the file is text, kept for a week, `key` the file's SHA-256, or `k-` and the SHA-256 of its Storage key for a version stored under its own prefix.
- **`githubPaths/{pathId}`** is the claim, created only if absent, that keeps two mappings off one repository path, `pathId` the hash of the repository id, the branch and the path: `{ conn, repoId, branch, path, folderId }`.
- **`githubKicks/{kickId}`** is `{ conn, source, ref, type, at, expireAt }`, `kickId` the hash of an event's id and `conn`: a request that `conn` be reconciled. Each source names its own event and `ref`:

  | `source` | The event's id | `ref` | `type` |
  |---|---|---|---|
  | `doc` | the trigger's event | the document | the change log's type, such as `doc.moved` |
  | `folder` | the trigger's event | the folder | `folder.write` |
  | `webhook` | the `X-GitHub-Delivery` GUID | the repository's id | GitHub's event name, such as `push` |
  | `connect` | the flow's state | the repository's id | `connect` |
  | `op` | one made for that call | the repository's id | the op's name |
  | `continue` | one made for that pass | the repository's id | `continue` |

  It holds no payload and no content. It is made with `create()`, so a redelivered event finds it there and writes nothing.
- **`githubLinks/{state}`** is a connect flow in progress, keyed by its OAuth state: `{ uid, folderId, createdAt, expireAt, claimedAt?, verified? }`, never a GitHub token. The connect that spends it deletes it.

`firestore.indexes.json` turns on TTL deletion on `expireAt` for `githubKicks`, `githubLinks`, `blobs` and `hashes`, and keeps that field out of every index; a kick therefore lasts about a day. TTL deletion is lazy, so whatever reads a remembered blob checks its `at` itself. It also holds a `folders` index on `ancestors` and `sync.isRoot`, which the nesting refusal below queries.

### The marker

`sync: { root, conn, isRoot? }` on a folder's or a document's own record says it lies inside a tree mapped to a repository: `root` is the mapped folder's id, `conn` is the connection's id. That id is a hash (above), so a member of an item inside the tree reads only an opaque `conn`: the repository's id and the branch are not readable from it. Only the mapped folder carries `isRoot: true`, and `root` is then its own id. The mapped folder alone also carries its status: `state` (`marking`, `connected`, `paused` or `removing`), the `repo` (its full name), `branch` and `path` it syncs with, the repository's `visibility` (`public`, `private` or `internal`) and `attention`, how many of the tree's documents aren't synced, in all and in each folder beneath it ("How each document stands"), which whoever can read that folder sees. Every other item copies `root` and `conn` from its parent and never the parent's status fields; an item outside every tree has no `sync` field at all. The root's status adds `reason` while it is paused (below). A document in the tree carries its own status beside the marker once a pass has sent or judged it, `state`, `reason`, `path`, `detail`, `version` and `at`, which say how it stands with GitHub ("Sending"); a folder below the root carries none. Later work adds more (`pr`).

It is derived where membership is derived (§13), from the parent record that transaction already reads, so no path pays a read for it:

- a folder's move, share, team change, account move, Trash and restore rewrite it in `persistFolderMembership`, and a document's in `persistDocMembership`, so the subtree cascade carries it;
- a folder made inside a synced one, and a document published there by the browser, an agent or `createDoc`, a template copy, MCP `publish_document` or a fork, takes it at creation, from the same resolved target as its membership; `publishNewDocument` requires it as an input, so a new caller cannot leave it out;
- a document made inside a tree by any path that did not mark it, the operator's `scripts/publish.mjs --folder` for one, is marked from its folder when its first version's event arrives, below;
- a mapped folder keeps its own marker wherever it is; an item moved under a marked parent takes that parent's `root` and `conn`, and under an unmarked one loses its marker;
- an item moved between trees keeps its status fields only while its `conn` is unchanged: moving to another connection drops them, and an `isRoot` that does not name the item goes too;
- writing a marker is never an edit: it does not move `updatedAt` when it is made on its own.

`setTreeMarkers` and `clearTreeMarkers` (`lib/github/marker.ts`) mark and unmark a whole tree, parents before children. Connecting writes only each mapped folder's own marker and leaves the tree beneath it to the reconciler, which calls them (below). A folder's documents are walked in id order, read 200 at a time, so a large folder is never read whole. Given a deadline, a walk stops starting folders and documents once it has passed, after at least one record, so a chunk makes progress however many documents one folder holds, and answers its pending folder queue as a cursor to carry on from: a JSON array of folder ids, headed by `{ folder, after }` when it stopped among that folder's documents, `after` the last of them it settled, or absent for none. A cursor whose JSON is over 900,000 bytes is not kept, and the next chunk walks again from the root; a walk writes only what changes, so that converges. A walk never goes into a folder that is another mapping's root, `isRoot` with a `root` that is not its own (`isOtherRoot`): mappings never nest (below), but a tree nested by any path is neither read nor written by the walk of the tree around it. `clearTreeMarkers` takes away only markers naming its root and its connection, so a removal retried after the folder was connected again leaves the new connection's markers alone. A root marked again for the connection it has keeps its status fields, and one marked for another loses them, as an item moved between connections does.

### Mappings never nest

A folder that is a mapping's root, or that holds one, cannot be moved into a synced tree, because one file would belong to two mappings. `organizeFolder`, which the browser, MCP and the command line all reach, answers 409 and names the folder, and the one inside it. The check is made only when the destination carries a marker, so a move between unsynced folders reads nothing more.

### Folder names in a synced tree

A folder's name is its directory's name in the repository, exactly, so inside a synced tree it has to be one every computer that clones the repository can hold (`lib/github/names.ts`). A name is portable when it holds none of `/ \ : * ? " < > |` and no control character (U+0000 to U+001F, U+007F), starts with no `.`, ends with no `.` or space, has no stem Windows keeps for itself (CON, PRN, AUX, NUL, CONIN$, CONOUT$, COM0 to COM9, LPT0 to LPT9, and COM and LPT with ¹, ² or ³, in any case, the stem being what comes before the first dot, spaces before it dropped), and is at most 255 bytes of UTF-8. And nothing beside each other may share a name in any letter case, compared in Unicode's composed form, since the two would be one entry on macOS or Windows: no two folders, and no folder and document, nor two documents, by a document's file name with or without its extension, since a document becomes a directory once it holds more than its page. A folder or document in the Trash is not in the way, and a document not yet sent has no file name to clash with, since seeding steers clear of what is there.

Creating a folder in a marked folder, renaming a marked folder that is not a mapping's root, and moving a folder within its tree are each refused with a 409 in plain words: the name's problem, or the folder or document beside it that has the name. A folder moved in from outside the tree brings its names, its own and every folder's beneath it, so all of them are judged and refused once, listing up to ten, each by its path from the folder moved and what is wrong with it, in the words, and raw in `names`; a control character in a name is written `\u{…}` in the words. A folder moving within its own tree types no name, so only what is beside it is asked, and a name that came from GitHub is kept as it came. A document with a file name moving into a marked folder, by `/organize` or `move_document`, is refused the same way when a folder or document there has its file name, with or without its extension, naming the other. A mapping's root keeps any name, since its path in the repository is the mapping's. Connecting refuses the same way for any folder beneath a mapped one, listing up to ten by their paths from it (above). Each check reads only when the folder it is made in carries a marker, and a document's only when it has a file name too, so outside every tree a folder or document costs what it did before (O3). An item restored from the Trash is not checked: the Trash is the way back, and a refusal there would keep it in. Sending is the last gate instead: a document beneath a folder whose name then clashes is refused `folder-name`, and a document whose own path clashes with another's is refused `name-clash`, the one already on the branch keeping the path, until one of them is renamed or moved ("Sending").

### Triggers and kicks

There is no queue and no scheduler (the overview, "What this is not"). Two Firestore triggers turn changes into kicks, and both return at once while the flag is `off`.

- **`githubDocEvents`** is `onDocumentCreated` on `docs/{docId}/events/{eventId}`, retried on failure. It acts only on `version.published`, `version.withdrawn`, `doc.moved`, `doc.trashed` and `doc.restored`, and never on an event whose actor's channel is `github`, so a change GitHub made is not news. It reads the document once; a document carrying a marker makes a kick for its `conn`. A `doc.moved` also reads the folder the document left, named in the event's `from`, and kicks that tree's connection too. A `version.published` of `v1` is settled in one transaction instead: it reads the document, and when the document has no marker of its own, still exists, is not deleted forever and names a folder, reads that folder; when the folder is marked, it writes the marker on the document with a merge that leaves `updatedAt` alone, and kicks. A document moved out of the tree, or deleted forever, while the transaction runs is read again and left alone. The transaction's read is the event's only read of the document, so it stays within two.
- **`githubFolderWrites`** is `onDocumentWritten` on `folders/{folderId}`, retried on failure, and makes no read: the event holds both sides. It acts when either side carries a marker and the folder's `name`, `parentId`, `trashed`, `reach` or `ownerEmail` differs, or its marker does, and kicks the connection of each side. A new owner is a mapping's owner check to make again (step 5 of the reconciler), as an account that moves to a new address (§14) makes one.

A kick is created under the hash of the event's id and the connection's, so a retry, which the lost-kick case needs, writes nothing twice. The webhook, `connect`, the ops and a pass that runs out of time write kicks too (above and below). A folder's marker changing is a folder write, so the reconciler's own walk makes one kick for each folder it marks or unmarks: each finds the pass's lease held and only asks it to loop once more, or, once the lease is let go, runs a pass that asks GitHub again and finds nothing left to do. `githubReconcile` acts on each one.

### The reconciler

**`githubReconcile`** is `onDocumentCreated` on `githubKicks/{id}`, retried on failure, with 540 seconds and 2 GiB, and binds `GITHUB_APP_PRIVATE_KEY` alone. Each kick runs one pass over its connection (`lib/github/reconcile.ts`). With no App key or id it logs `[github] not configured` and changes nothing. In order:

1. A `doc` or `folder` kick for a connection that no longer exists clears that item's marker when it names the connection, and stops: an item made under a parent the removal had not reached took the marker, and its kick finds it.
2. With the flag `off`, the connection is paused with `flag-off`, and the pass stops; nothing is deleted. The flag is read again at the start of every loop of a pass (step 3), never within one, so a loop already under way when it is turned off finishes its walk, within the pass's 480 seconds, and the next loop or the next pass, if there is one, pauses. While the flag is off nothing new writes a kick, with one exception: a pass already running that runs out of time still writes its continuation kick (step 8), and the pass that kick starts pauses the connection here. A connection with no pass running stays as it was until the flag is on again and something kicks it. Then, while a wait GitHub asked for has not run out (`retryAt`, "Sending"), the pass throws, before it takes the lease or asks GitHub anything, and the platform delivers the kick again with backoff.
3. It takes the connection's `lease`, `{ holder, run, until }`, ten minutes, in a transaction: `holder` is the kick event's id, which a retry keeps, and `run` is each attempt's own. No lease, or an expired one, it takes; a live one of its own holder and run it holds already; a live one of its own holder in another run, a second delivery of the event or an attempt still running beside its retry, makes it throw, so the platform delivers again with backoff and the retry takes the lease once it is let go or expires, which ten minutes, longer than the 540-second timeout, guarantees. Only the attempt whose holder and run the lease names lets it go or hands it over. While another holder has a live one, it sets `dirty` and stops; the holder loops once more before it lets go, and decides that and lets go in one transaction, so no kick is lost. A lease past `until` is taken over. A pass that throws lets its lease go on the way out, so its retry takes it at once; only one that dies without running its own code, at the timeout or out of memory, leaves the lease to expire.
4. It asks GitHub, as the App, for an installation token on its own, then `GET /repositories/{id}`. The token refused with 422 pauses the connection with `repo-gone`. Refused with 401 or 404, the installation it knew is gone, and it asks GitHub once, as the App with its own JWT, which installation holds the repository now: `GET /repos/{owner}/{repo}/installation`, by the name the connection holds, each part encoded. Installing the App again after an uninstall makes a new installation with a new id, so when GitHub names another installation, the old one's cached token is dropped, the checks run again under the new one, and a pass that reaches the repository stores its id on the connection. With none found, or a lasting refusal, it pauses with `app-removed`, as it does for any other lasting answer to the token. A repository renamed while the App was away is asked for by its old name, which GitHub answers with a redirect; the client never follows one, so asking again gets the same, a lasting answer, and it stays `app-removed`: removing the folder's sync and connecting it again clears it; a rename while the App is installed is recorded by the next pass that reaches the repository, as below. The repository refusing with a lasting answer, 404 among them, is `repo-gone`, and `archived` is `archived`. A 401 from the repository is a cached token GitHub revoked: it is dropped, and the checks run once more with a new one; a second 401 is `app-removed`. A pass that reaches the repository makes a paused connection `active` again and clears its reason, except a pause sending made (`protected`, `write-refused` or `tree-too-large`), which only sending, or reading the tree, again ends ("Sending"). A changed name, visibility or `private` is recorded, since the repository is followed by id, and so is when it checked, `checkedAt`. A `doc`, `folder` or `continue` kick skips this step when a check found the connection `active` under a minute ago, since the pass's own marker writes, a person's edit and a continuation bring no news of GitHub; a `webhook`, `connect` or `op` kick always asks. Then, with the connection active or paused only by sending, a write-ahead record a pass left is settled ("Sending"). A connection paused by sending stays paused for the rest of the pass unless its retry is due: ten minutes since it last tried (`triedAt`) for `protected` and `write-refused`, an hour for `tree-too-large`, and at once for an op's kick, from Sync now, Remove or Disconnect.
5. For each mapping, by its root folder: deleted forever makes it `removing`, even paused by its owner or under a connection paused for GitHub's sake (`app-removed`, `repo-gone` or `archived`), though under `flag-off` no pass gets this far (step 2); in the Trash pauses it with `trashed`; an owner whose account is gone, disabled or unverified, or has an address the gate refuses, as a personal access token's owner is checked, or whose address now does not own the folder or is no longer let in by the flag, pauses it with `owner`; and a public or internal repository with a folder that is not public now pauses it with `visibility`. The owner is the account that connected the folder, found by `ownerUid`, and judged at the address it has now rather than the one it connected with: an account that moves to a new address (§14) and owns the folder there keeps syncing, and the mapping's `ownerEmail` takes the new address once the owner passes the check. While the connection is paused, only the first of these is checked. A pause the system made clears once its cause has, to `connected` when `marked` and otherwise `marking`; `by-owner` clears only by Resume.
6. Each mapping is worked on by its state: `marking` walks its tree with `setTreeMarkers` until a walk changes nothing, three walks at most, then becomes `connected` with `marked`; `removing` walks it with `clearTreeMarkers` the same way, then deletes the mapping, its claim, and the connection with its last mapping, in one transaction; a `connected` mapping is walked once more when Sync now asked; `paused` is left alone. Unmarking asks nothing of GitHub, so a connection paused for GitHub's sake can still be disconnected; marking waits for it. Removing a mapping also deletes the records of what its items last agreed with GitHub, and sends nothing.
7. With the connection active, or retrying a pause sending made, every mapping that is `connected` now, one that finished marking in this loop included, goes to GitHub in one commit ("Sending"). When none is left, a retry ends the pause sending made, and each root shows its mapping's own state.
8. It stops starting work 480 seconds after it began. A pass out of time writes a continuation kick, `source: "continue"`, under an id unique to the pass, and lets the lease go, in one transaction; where each walk stopped is kept on its mapping.

A lasting answer from GitHub is a pause, never a retry; a transient one, or Auth failing, is thrown and retried. A mapping's root folder carries its state as the person sees it: a removal comes first, since it goes ahead under every pause of the connection but `flag-off` and nothing but waiting is left to do; then the connection's pause, with its reason; then the mapping's state and reason; with `repo`, `branch` and `path`, written by merge without moving `updatedAt`, and only on a folder that already carries the mapping's root marker.

Every pause says why, and every reason but `by-owner` is the reconciler's to clear, with nothing deleted while it holds. The server keeps and answers a pause as its code alone; its words, which the table quotes where they matter, are the app's (`pauseWhy`, `app/src/workspace/sync.ts`, "What people see"). Sync now starts a pass for a paused mapping, so once its cause is put right, whoever manages it need not wait for something else to start one:

| Level | Reason | Cause | Clears |
|---|---|---|---|
| connection | `flag-off` | the flag is `off` | on the next pass once the flag is on again |
| connection | `app-removed` | GitHub refuses an installation token for the repository with a lasting answer other than 422, and names no other installation holding it, or refuses the repository with 401 twice: the App was uninstalled, or lost the repository | on the next pass that gets a token and reaches the repository, through the installation it knew or the one that holds the repository now |
| connection | `repo-gone` | the token refused with 422, or the repository refused with a lasting answer such as 404: deleted, or no longer in the installation | on the next pass that reaches it |
| connection | `archived` | the repository is archived | on the next pass that finds it unarchived |
| connection | `protected` | GitHub refuses, with a lasting answer, to move the branch to Bikeshed's commit, and the branch's head has not moved: a rule or a protection keeps the App from pushing. It is judged by the head, never by GitHub's words. Its words: "GitHub refused Bikeshed's push to <branch>. Let Bikeshed's App bypass the branch's rules, or connect another branch." | when a later push lands, or a retry finds nothing waiting to be sent; a kick tries again at most once in ten minutes, and Sync now at once |
| connection | `write-refused` | GitHub refuses a blob, tree or commit Bikeshed sends with a lasting answer, judged by its status alone; the installation token is forgotten, so the next try asks for a new one. A tree refused with 422 while it names remembered blobs is a refusal only the second time ("Sending"). Its words: "GitHub refused Bikeshed's write to <repository>. Check that Bikeshed's App can still write to it, then choose Sync now." | when a later push lands, or a retry finds nothing waiting to be sent; a kick tries again at most once in ten minutes, and Sync now at once |
| connection | `tree-too-large` | the branch's whole tree, which is read whatever path is mapped, can't be read at once: GitHub truncates its listing, or it is over the client's 5 MB cap. Its words: "The branch holds more files than Bikeshed can read at once. Connect a branch with fewer files, then choose Sync now." | when a read is whole again, or a retry finds nothing waiting to be sent; a kick tries again at most once an hour, and Sync now at once |
| mapping | `visibility` | the repository is public or internal and the mapped folder is not public now, found at the start of a pass, while sending gathers the folder, or, for a folder the commit carries something of, just before the commit is made and again just before the branch moves ("Sending") | on the next pass that finds them compatible |
| mapping | `trashed` | the mapped folder is in the Trash | on the next pass after it is restored |
| mapping | `owner` | the account that connected the folder is gone, disabled or unverified, or its address now is refused by the gate, does not own the folder or is no longer let in by the flag | on the next pass that finds it eligible again |
| mapping | `by-owner` | whoever manages it, the folder's owner or the person who connected it ("Managing a connection"), pressed Pause | only by Resume |

A mapping whose root folder is deleted forever is removed, not paused, even while its connection is paused for GitHub's sake, so its claim never holds the path for ever. Under `flag-off` no pass reads a mapping, so the removal waits until the flag is on again.

### Sending

Each loop of a pass sends what every connected mapping of the connection holds to the branch as one commit the App makes, and records how each document stands (`lib/github/send.ts`). Only a `connected` mapping sends: nothing goes for one that is marking, paused or being removed. No document or folder outside a connected tree is read for it or written (O3), and no token, file, address or commit message is ever logged. A loop gathers what Bikeshed holds, plans against what the branch holds, and sends.

**Gathering.** Each connected mapping's tree is listed from its root down by `parentId`, as marking walks it, and stops where marking stops: at a folder in the Trash and at another mapping's root (`lib/github/tree.ts`). A folder's directory is the mapping's path followed by the names of the folders down to it, exactly; the root's own name is never part of it. A folder's documents are read 200 at a time. Each mapping's root folder is judged first, as the start of the pass judged it: for a repository recorded as public or internal, a root that is not public now pauses its mapping `visibility` there, and nothing beneath it is read or sent that loop, while its records keep their files on the branch and the other mappings send. So a folder made less public after the pass began never has what it holds now uploaded. A listing that cannot be finished, because the root is gone, in the Trash or no longer this mapping's root on this connection, sends nothing that loop and logs it, since a document a part listing missed would read as gone and its files would be deleted. A document in the tree is **live** when it is not in the Trash, not deleted forever and not a template's copy that was never published, and its current version has an entry. Only that version goes: never a draft, and never an earlier version. A document that is in the tree but can't be read now, with no current version, or with a version whose files can't be listed or a file missing from Storage, is left as it is, and its record keeps its files on the branch.

**A document's file name.** A live document with no file name is given one, once, by the first pass that finds it, whether or not anything of it can then be sent ([ADR 0053](adr/0053-a-synced-document-has-a-file-name.md), `lib/github/names.ts`). It is seeded in a transaction on its folder that reads the folder's subfolders and the other documents' file names, so two documents seeded at once never take one name. The stem comes from the title. First, what nobody can see goes: a code point that draws nothing (a variation selector, a joiner, a Hangul filler), an enclosing mark, and a combining mark with no letter or number to sit on. Then it is lower-cased; letters, numbers and the marks on them, of every script, are kept; every other run becomes one hyphen, with none at either end; and it is cut to 100 characters and 200 bytes of UTF-8, a character being what a reader takes for one. Nothing left is `untitled`. A document gets `.md` or `.html` by its format, and a template or a design no extension, since it is always a directory. A Markdown document titled `README`, in any case and with or without `.md`, is `README.md`. A name collides when it, or its directory form (the name without `.md`, `.markdown`, `.html` or `.htm`), is a subfolder's name, another document's file name or that name's directory form, ignoring case in Unicode's composed form. A collision, and a stem Windows keeps for itself ("Folder names in a synced tree"), take `-2`, `-3` and so on, so a folder keeps its name and a document yields. A seeded name is always portable. A name already there is kept, and seeding never moves `updatedAt`.

**Where its files go** (`lib/github/layout.ts`). A document is one file, `<directory>/<file name>`, until, after what is never sent is left out, its version holds more than its page, or an `AGENTS.md` at its root, or one file that is not its page. Then it is a directory, `<directory>/<directory form>/`, with the version's own paths inside, its page keeping its own path (`index.md`, `index.html`, or the source the version names). A template and a design are always directories. Never sent, whatever the version holds:

- anything a folder upload leaves out: a path with a segment that starts with `.`, or is `__MACOSX`, `node_modules` or `Thumbs.db`, and a path that is not a plain relative one;
- `_design/**`, and for a design what its build writes, `index.html` and `exports/**` (§25);
- a Markdown document's rendered entry, since its Markdown is its page.

A file whose path a clone cannot hold is left out too, with reason `name`: a segment that is not portable, a path that is another's in any letter case or composition, or a file where a directory of that name is, or the other way round. The page is placed first and is never given up for another file; the rest follow in order, so of a pair the later is left. A document with a file left out this way is `partial`, naming where the file would have gone, and one whose page's own path cannot be held leaves everything out and is refused `name`.

**Hashes.** Each file is named by its git SHA: SHA-1 over `blob <byte length>\0` and the bytes, in lower-case hex (`lib/github/gitsha.ts`). That is upstream git's behaviour, which GitHub does not document, so a test pins it to what `git hash-object` prints. A file is text when it is valid UTF-8 with no NUL byte and no byte order mark: a NUL is what git reads as binary, and a mark would be lost on the way through a string, so the file's SHA would never match. A pass takes each SHA from the document's record (`gitOf`) first, then from those kept for the connection (`hashes`), read only for the files the layout would send that the record does not name, and only then downloads the file from Storage and works it out, keeping it at once. A file Storage says is over 100 MiB is never read.

**Refused before planning.** A document is refused, and nothing of it is sent, for:

- `credential`: a file it would send that lands as an `AGENTS.md`, a `CLAUDE.md` or a `GEMINI.md`, in any letter case and at any depth, holds what looks like a credential (`credentialIn`, as publishing checks, §26). It is judged by its path on the branch, not its name in the version, since an agent reads it where it lands, and a clone on macOS or Windows reads `agents.md` as `AGENTS.md`: a single-page Markdown document titled `Agents` lands as `agents.md` from a page stored as `index.md`. Every such file is read whatever the cache says, unless the document's record has agreed that exact file at that exact path. Publishing refuses a credential in a version's own `AGENTS.md` already, so this stops a version stored before that check, a path that skipped it, and a page that becomes one of these only by its name on the branch. The reason names the file's path.
- `paths-too-long`: the repository paths of its files weigh more than 768 KiB by the estimate a record is held to: each path's UTF-8 bytes plus 150, summed over its files. A version holds at most 2,000 files with paths of at most 256 bytes (§24), but a mapping's path and the folders above the document come before every one, so a document under long folder names can outgrow the megabyte Firestore keeps a record to. Nothing of it is read or sent, and its old record stays.
- `folder-name`: a folder below the mapping's root, at or above the document, has a name a clone cannot hold, or shares one in any letter case with a folder beside it, or with a document beside it by its file name or directory form. The reason names the outermost such folder's directory, and nothing of the document is read. The request path refuses such names ("Folder names in a synced tree"), but a restore from the Trash, a tree still being marked or a race can get past it, so this is the last gate.

**Planning** (`lib/github/outbound.ts`). The branch is read once a loop: `GET /repositories/{id}/branches/{branch}` for its head commit and tree, then that tree with `?recursive=1`. Every entry that is not a directory stands at its path, a blob of any mode, a link or a submodule, so nothing is ever written over one. A tree GitHub truncates, or whose listing is over the client's 5 MB cap, pauses the connection `tree-too-large`; a branch that is not there sends nothing that loop. The plan itself is pure. It compares what Bikeshed holds now (each live document's files), what was last agreed (its record) and what the branch holds now, and decides each document's state and the writes, the same way however paths are spelled or ordered, so a plan over the first one's result writes nothing:

| State | Reason | When | What goes |
|---|---|---|---|
| `held` | `changed-on-github` | a file its record names changed on GitHub to something Bikeshed doesn't hold there: other content, or gone while Bikeshed still has it. A file GitHub changed to just what Bikeshed holds now, or deleted where Bikeshed did too, counts as agreed | nothing, not even the files GitHub left alone. It waits for importing, and is never overwritten |
| `held` | `taken-on-github` | a file no document's record names is in the way of a path it would add or take over: the same path in any letter case, or a file where it needs a directory, or the other way round. One already holding exactly what it would write there is adopted instead | nothing |
| `refused` | `credential`, `folder-name`, `paths-too-long` | as above | nothing |
| `refused` | `name` | it has no file it can send, its page's own path included | nothing, since sending nothing would delete it |
| `refused` | `name-clash` | it wants a path another document holds or wants, in any letter case, or as a file where the other needs a directory | nothing; the reason names the other document |
| `partial` | `too-large` | it has a file over 100 MiB, which GitHub refuses | the rest; the reason names every file left out, those left out for their names included |
| `partial` | `name` | it has a file whose path a clone cannot hold | the rest; the reason names every file left out |
| `synced` | | none of the above | whatever differs |

When more than one applies, a refusal for the document's own reasons comes first, then a name clash, then what GitHub holds. A document writes only what differs from the branch, and deletes the files its record names that it gives up. It never deletes a file its record doesn't name, nor one another record that stays still names; a refused or held document's recorded files stay as they are, still its own. A partial document's left-out file stays as it was on GitHub while it stays at a recorded path that nothing it now sends needs; once the document moves, or a new file needs that name or place, it goes like any other. A document gone from the tree, into the Trash, deleted forever or moved out, loses the files its record names, and its record goes. A record no document answers for this pass, such as one of a paused mapping or one whose version can't be read now, keeps its files. A move or a rename is a delete and an add, which the commit's words read as a move.

**Name clashes** are settled the same way, whatever the spelling, on every pass. A record that stays, of a refused or held document or of one no document names, keeps its paths against every document that wants one. Between two documents that want clashing paths, the one whose record already names its path keeps it, exactly before in another case, then the lower id; otherwise the lower id keeps it, once that is sure to last. The incumbent keeps the path and the newcomer is refused, and each refusal names the lowest id that holds a clashing path at the end, so the next pass names the same one. Settling that runs out of rounds, four for each document or record it weighs and four more, refuses every document still in a clash, so whatever is written clashes with nothing; the plan says it is `unsettled`, and the pass logs it as an error, since it is a bug, and carries on rather than be retried for ever.

**A commit.** The plan is cut into groups that must go together (`commitGroups`): a document's writes are never split, and documents whose old or new paths clash travel together, so no commit leaves a document half sent or a path half handed over. Each loop takes whole groups, in the same order on every pass for the same plan, while the commit stays within 300 paths, 20 MiB of text sent inline and 200 MiB sent as blobs, every binary file and every text file over 512 KiB counted, and a file the branch already holds counting for nothing; and while the records of the documents it carries hold at most 4,000 entries and, by the estimate above, 512 KiB between them, a path and its SHA each, since the write-ahead record names every one and Firestore keeps a record to 1 MiB. The bytes bind first: every entry weighs at least 150 bytes by that estimate, so 512 KiB, 524,288 bytes, holds at most 3,495 entries (524,288 ÷ 150 = 3,495.25), and that only were every path empty; real paths make it fewer, so the 4,000 entries are never reached. A held or refused document adds nothing to either, since its record stays as it was. A document holds at most 2,000 files (§24), and one whose paths weigh over 768 KiB is refused `paths-too-long`, so one alone always fits. The first group always goes, however large; the rest wait, and `dirty` asks for another loop. A group with no writes needs no commit and is settled with this one, and a document whose group waits keeps its old record and status until its loop. Each write is made one of four ways. A delete names its path with `sha: null`. A file whose SHA the branch already holds, or that an earlier pass uploaded under a day ago, is named by its SHA. Text of 512 KiB or less goes inline, as the tree's `content`, while the commit's inline text stays within 20 MiB. Anything else goes up first, with `POST /repositories/{id}/git/blobs` in base64, and GitHub's answer must name the same SHA. A file keeps the executable mode `100755` where the branch has it, and is `100644` otherwise. Then `POST /repositories/{id}/git/trees`, on the head's tree as `base_tree`, its deletions listed before everything else, then the rest in path order, so a path given up is gone before one that needs its place is added. Then the repository is read again, live, as below, and only then `POST /repositories/{id}/git/commits` with `message`, `tree` and `parents` and nothing else. There is no author and no committer, so GitHub attributes the commit to the App and marks it Verified. Each blob, tree or commit POST starts at least a second after the pass's last one ended, as GitHub asks of requests that make content: a large first export is paced, and a pass that runs out of time hands over, keeping what it uploaded.

**Its message** (`lib/github/message.ts`). The subject is at most 72 characters, cut with an ellipsis and never through a character:

- one change says what it is: `Add <path>`, `Update <path>`, `Remove <path>` or `Move <old> to <new>`;
- a commit that carries one document already on the branch, whose new version has a note, says the note instead;
- several changes say `Update <n> files in <where>`, `<where>` being the mapping's path when every document is in one mapping that has a path, and `the repository` otherwise.

`docs: ` goes in front on a branch where at least 60% of the last 30 commit subjects are conventional: a lower-case type, an optional scope in brackets, an optional `!`, then `: `. That is read with `GET /repositories/{id}/commits?sha=<branch>&per_page=30` and kept on the connection for a day (`conventional`); a list GitHub refuses for good reads as not conventional, and is kept a day too. The body has one line per document, in path order, `- <path>: <what> by <name>`, `<what>` being `added`, `updated`, `removed`, `moved from <old>` or `moved from <old> and updated`. The person is whoever published the version, for an add, an update or a move with a new version; whoever put the document in the Trash, for its removal; and `someone in Bikeshed` otherwise, a move alone and a document moved out of the tree among them. Their name is the one in their profile (`profiles/{uid}`, [ADR 0040](adr/0040-a-person-is-shown-by-a-short-name.md)), each control character a space, each run of space one, at most 40 characters; a profile with no name, or a name holding `@`, which an older client stored as an address, gives `someone in Bikeshed`. No person's address ever enters git. A control character in a path is written `\u{…}`.

**Moving the branch.** Before every write to GitHub, each blob, the tree, the commit and the branch, the pass checks that it still holds the lease, and extends it; a pass that lost it stops and moves nothing. Before the commit is made, the pass waits out the second GitHub asks for since its last content POST, so nothing falls between what follows: the repository is read live, as in step 2 below, then the lease is checked, then the commit is made: GitHub serves a commit by its SHA even when no branch names it, and resolves a short prefix of one, and a commit's page shows its whole change, so no commit is ever made in a repository that more people can read than its folders, since that read is the last thing before the commit and no wait or write comes between them. A folder that fails it pauses `visibility`, no commit is made, and the next loop sends the rest. Once the commit is made, four steps move the branch, in this order:

1. The write-ahead record, `pending: { commit, parent, items, removed, at }`, is written on the connection in a transaction that checks the lease. `items` is an array of `{ docId, root, path, paths, version }`, one for each document whose record the commit changes, and `removed` lists the documents whose record it ends.
2. The repository is read again, live. Archived, nothing moves, and the next pass pauses the connection `archived`. Public or internal, every mapping the commit carries something of must have a folder that is public now; each that doesn't pauses `visibility`, `pending` is dropped, the branch stays where it was, and the next loop sends the rest.
3. The lease is checked once more.
4. `PATCH /repositories/{id}/git/refs/heads/{branch}`, each segment of the branch encoded, with `sha` and `force: false`.

A branch update GitHub refuses with a lasting answer is judged by the head, read again, and never by GitHub's words, which are undocumented. At Bikeshed's commit, it landed. Moved elsewhere, someone pushed meanwhile: the loop starts again from the new head and plans against what is there, at most three times a pass, and then hands over to a continuation. Still where it was, the connection pauses `protected`, and `pending` is dropped. Since the update never forces, a push made meanwhile is never overwritten.

**Settling.** The records are written only once the branch holds what they name: after the move, or when nothing needed writing, as for a file adopted as it stands, a `gitOf` that changed alone, or a gone document with nothing left on the branch. Each document's record is written in transactions of at most 200 records and about 4 MiB that each check the lease, the last of them also dropping `pending`, setting `headSha`, asking for another loop when groups wait, ending a pause sending made and clearing `blobsForgottenAt`. Then each document's status, and each mapping's attention list and rollup, are written, and the remembered uploads the commit holds are forgotten. A pass that dies after `pending` is written, on either side of the move, leaves it there. At the start of the next cycle, with the connection active or paused only by sending, a head equal to `pending.commit` means the branch moved, and the records are written from it, except for a mapping removed meanwhile, whose removal forgot what it agreed; any other head means nothing it names reached the branch, and it is dropped. It is left as it is while GitHub can't be asked. So no crash makes a second commit or loses what was agreed.

**How each document stands.** Its status is on its own record, beside the marker: `sync.state`, which is `synced`, `held`, `refused` or `partial`; `sync.reason` while it isn't synced; `sync.path`, its main path on the branch, its file or a directory document's directory; `sync.detail`, what its reason names, for a person to act on; `sync.version`, the version its record holds, which is the version GitHub has; and `sync.at`. `detail` is at most five entries of at most 300 characters each, each a path on the branch: the files GitHub changed or holds in its way, the file holding a credential, the files left out, or the folder whose name won't do. It is written for `changed-on-github`, `taken-on-github`, `credential`, `too-large`, `name`, `folder-name` and `paths-too-long` when the reason names something, and never for `name-clash`, whose reason names another document's id. `version` is the version just sent for a synced or partial document, and the one GitHub still holds for a held or refused one, absent when it holds none. The status is written only when the state, the reason, the path, the detail or the version changes, judged first on the record as the tree's listing read it, so a document that needs nothing is not read again, and then on the record read again where it is written; it never moves `updatedAt`, and is written only on a document that still carries this connection's marker, so one that went to another connection's is not touched. A document that is no longer live where it lies, one in the Trash for instance, loses its status once its files are gone from the branch, and keeps its marker. One the walk did not list at all, a document in a subfolder that went to the Trash with it among them, is read by its id under the lease and loses its status, whatever the plan made of it, while it still carries this connection's marker: as far as the walk can tell it is not in the tree, so nothing of it is on GitHub to speak of. One moved out of the tree carries no marker of this connection's, and is not touched. Every field of the status goes together. Every pass works each status out again, so one a move between two mappings of a connection carried along is put right by the next. The root folder's state stays its mapping's. A mapping's `attention` lists, in path order, at most 50 of its documents that aren't synced, for the people who manage it ("Managing a connection"). Its `rollup` counts them all, from every item the loop planned, never that list: `count` is how many of the mapping's documents aren't synced, and `folders` maps each folder beneath the root, by id, to how many of them its subtree holds, counted in the folder that holds the document and in each folder above it short of the root, at most 500 folders, the highest counts first and then the lowest ids. So the counts of `folders` need not add up to `count`: a folder's count includes its subfolders', a document directly in the root counts in `count` alone, a document gone from the tree that GitHub still holds against it, held `changed-on-github` from the Trash for instance, counts in `count` and in no folder, and a folder past the 500 is not named. Each is written when it changes, compared as values, so a map's keys in another order are no change. In the same transaction the root folder's marker takes the rollup as `attention`, and the connection's `visibility`, each only where it differs, a folder no longer named deleted by name, and `attention` absent when `count` is none (`rootStatus`); every other write of a root's status brings both up to date too. Both are shown ("What people see").

**Progress across passes.** Every pass moves a commit forward, and a commit lands once its last blob is uploaded. Each git SHA worked out from a file's bytes, with whether the file is text, is kept in its document's record (`gitOf`) once the document goes, and at `githubConnections/{conn}/hashes/{key}` for a week (a TTL policy on `expireAt`). Each blob uploaded is remembered at `githubConnections/{conn}/blobs/{gitSha}` for a day, and named in the tree rather than sent again within 24 hours; the ones a landed commit holds are deleted, and a TTL policy deletes the rest. A blob is named by the SHA of Bikeshed's own bytes, so whatever GitHub holds under it is that content: remembering one trusts only that GitHub still has it. A tree GitHub refuses with 422 while it names remembered blobs may be GitHub no longer holding one, or anything else, and its answer doesn't say which. So the first such refusal forgets every remembered blob, notes when on the connection (`blobsForgottenAt`) and sends them again, with no pause; one under a day after that note, or naming only blobs remembered since it, pauses the connection `write-refused`. The note is cleared by any push that lands, paused or not, and by a loop that plans and finds nothing to write, so a blob GitHub loses after that is forgotten and sent again once more. The limits, each of which hands the pass over to a continuation that carries on from what was kept: reading what Bikeshed holds stops 300 seconds after the invocation started, once it has worked something out; no blob starts after the pass's 480-second deadline; and no write starts that could run past 520 seconds, each write having 10 seconds and one more for each million bytes it sends, at most 240.

**When GitHub refuses or is busy.** A 429, a 403 carrying `retry-after` or `x-ratelimit-remaining: 0`, any 5xx, a timeout and a reset are transient: the pass throws, and the trigger's retry, with the platform's backoff, carries on from what was kept. An answer that asks for a wait, a 429 or any transient answer naming one in `retry-after` or its limit's reset, also keeps that wait on the connection, under the lease, as `retryAt`: at least a minute and at most an hour from then. Until it has passed, every pass for the connection, Sync now's included, throws before it asks GitHub anything, even for a token, so the platform's backoff does the waiting; there is no scheduler to wait with. Every other refusal is lasting, and judged by its status: of a blob, tree or commit, it pauses the connection `write-refused`; of the branch update, it is read from the head, as above. Anything else no retry would change sends nothing that loop and logs why, pausing nothing: the branch missing, a refused read of the branch, its tree or the repository, a file whose bytes no longer match its SHA, a file the plan names that no document holds, or GitHub naming another SHA for a blob.

### Managing a connection

Six more ops of `POST /github`, authenticated as connecting's are, manage a connection, each naming a folder in a tree. `status` answers `{ repoFullName, branch, path, state, reason? }`, `state` as the root carries it, a removal first and then the connection's pause, to anyone who can read the folder, wherever it lies in the tree: a reader of a synced item is told where it syncs. A mapping is managed by whoever owns its folder now, since a mapping belongs to its folder's owner, and by the person who connected it while they can still read the folder: someone who gave the folder away and lost sight of it manages nothing there, though the mapping goes on syncing as them until its owner check pauses it (`manages`, `lib/github/mappings.ts`). To either it adds `owner: true` and `mappings`, each of the connection's mappings they manage, `{ folderId, name, path, state, reason?, attention, attentionCount }`, `attention` the mapping's list of at most 50 and `attentionCount` its rollup's exact `count`, 0 for none, and never one they do not manage, since that folder may be private to someone else; a reader who manages nothing gets neither. `pause`, `resume`, `remove` and `syncNow` are for whoever manages the mapping, 403 to another reader and 404 to anyone else: pause sets `paused` with `by-owner`; resume clears that; remove sets `removing`; and sync now asks for one more walk of a connected tree, starts a pass that carries on marking one still connecting, and, for a paused one or one under a paused connection, starts a pass that checks the pause again, which is how a pause the system made is cleared once its cause is put right. Resume refuses a pause the system made, the connection's included, with a 409 `{ error, reason }`: `error` is one fixed sentence that names no repository or folder, "This folder's sync is paused by Bikeshed. Choose Sync now once its cause is put right.", and `reason` is the pause's code, `unknown` for a record that holds none, which the app says in its own words ("What people see"). Only those pauses answer in a code. Each op but remove answers 409 for a mapping being removed, in a sentence that names the folder, "<folder> is being disconnected from GitHub.", and connecting's refusals keep their sentences too ("Connecting"), since each has one copy, the server's, and is shown only to the person who manages the folder or is choosing its repository. `disconnect`, also for whoever manages the named mapping, removes every mapping of the connection the caller manages, and nobody else's. Managing a mapping is not taking it over: it still syncs as the account that connected it, which must own the folder for it to carry on, so a folder's new owner who wants it as their own removes it and connects it again. Each answers the state, writes the root's status in the same transaction, and all but pause kick the reconciler with `source: "op"`.

The **GitHub…** dialog, in a mapped root's menu for its owner, shows each mapping of the connection they manage: its repository, branch and path, its state, and an On GitHub link to its path on the branch, `<web>/<owner>/<repository>/tree/<branch>/<path>` with each segment encoded, `web` as `GET /github` answers it, opening in a new tab. A paused one says why and what to fix, with Sync now beside a pause the system made and Resume beside one a person made; a Resume refused with a code says that pause's words. Under each mapping it lists what needs attention, as `attention` has it: each document's path on the branch and its reason's fact, then "and <n> more" when `attentionCount` is more than the list holds.

### What people see

Every word the app says about where a synced item stands is in one module, `app/src/workspace/sync.ts`: the chips, what each reason says and what to do about it, the pauses, and who reads an item on GitHub. The server says a pause or a document's state as a code, never a sentence, so there is one copy of the words to keep right; only a few refusals keep a sentence of the server's ("Managing a connection"). All of it is drawn from records the page already holds, an item's marker and status and its root folder's marker, so no list, card or row asks the server anything, and an item with no marker shows exactly what it did before (O2). Where the person's list does not hold the item's root folder, for a document shared with them directly or a subfolder shared alone, the words say GitHub without the repository, and never that the item is not on GitHub.

**Chips.** A chip is a button, like the expiry chip (§17): a mark and a label, the sentence behind it as its tooltip and, on a tap, in a toast, since a touch screen has no tooltip. Its accessible name is its label. Nothing about it moves: a state that is changing is said in words, never animated. Refused, Partly sent and a count are drawn in the warning colour. `{repo}` is the repository's full name, from the root's marker, and where it isn't known the words leave it out: "On GitHub.", "syncs with GitHub", "connecting {name} to GitHub". `{name}` is the folder's name, the mapped root's for the mapping's own states.

| Chip | Mark | Worn by | Its sentence |
|---|---|---|---|
| GitHub | sync | a document synced at its current version: `sync.state` `synced` and `sync.version` its `currentVersion`; a connected mapping's root; a folder beneath one | "On GitHub in {repo}."; for a folder beneath the root, "Everything in {name} syncs with {repo} on GitHub." |
| Syncing | sync | in the viewer alone, a document in a tree that isn't synced at its current version: not yet sent, or GitHub holding an earlier version | "This version is on its way to GitHub." |
| Waiting | clock | a document `held` | its reason's fact (below) |
| Refused | alert | a document `refused` | its reason's fact |
| Partly sent | alert | a document `partial` | its reason's fact |
| Paused | pause | every item in a `paused` mapping's tree | the pause and what to fix, as the GitHub… dialog says it but without Sync now: "Paused. Resume it to carry on." for `by-owner` |
| Connecting | sync | every item in a `marking` mapping's tree | "Bikeshed is connecting {name} to {repo}." |
| Disconnecting | sync | every item in a `removing` mapping's tree | "Bikeshed is disconnecting {name} from GitHub. Nothing is deleted on either side." |
| 1 needs attention, <n> need attention | alert | a folder whose tree holds documents that aren't synced | "1 document in {name} isn't on GitHub as it is here. Open it to see why.", or "<n> documents in {name} aren't on GitHub as they are here. Open them to see why." |

A document wears one chip, the first of these that applies:

1. none, for a document with no marker, or a template's copy not yet published (§26);
2. its mapping's state, Paused, Connecting or Disconnecting, when the person's list holds its root;
3. Waiting, Refused or Partly sent, by its own status;
4. in the viewer, Syncing, for anything else that isn't synced at its current version;
5. GitHub, for one synced at its current version, unless the list is quiet (below).

So a list never says Syncing, and a document whose new version is on its way wears no chip there until GitHub has it: GitHub is never said of a version GitHub doesn't hold. A folder wears at most two: first its mapping's state, from its root as above, or, where the list isn't quiet, GitHub; then, whatever else it wears, its count, when it is more than none. The count is the root's `attention.count` on the root, and a folder's own entry in `attention.folders` beneath it, so it stays exact however many need attention, where the manage view's list stops at 50.

**Where.** A card or a row of each document and folder in the workspace, the open folder's header beside its name, and the viewer's toolbar beside the expiry chip, where on a phone it stays in the first row with only its mark showing. A list is **quiet** while the open folder is a mapping's root or inside one: everything there is on GitHub, so a chip on each item would say nothing, and only a document that isn't, a mapping's state and each folder's count are shown. Recent, Shared with me and a space's root hold items from anywhere and are never quiet, and neither is the open folder's own header.

**The banner.** A document that is held, refused or partly sent, opened by its owner or an editor (`isDocEditor`), has a banner above it: its reason's fact, then what to do. For `changed-on-github` and `taken-on-github`, where its root's repository and branch and its `sync.path` are known, it adds Open on GitHub ↗, to `<web>/<owner>/<repository>/tree/<branch>/<path>` with each segment encoded; only then does the viewer ask `GET /github` for `web`. Anyone else who can read the document gets the chip and its fact, and no banner, since they cannot act on it. Who gets it is decided in one place, from the record and the account (`viewer/useSyncNotice.ts`), so no caller can widen it. A copy not yet published has none.

**What each reason says.** `{file}` is the first entry of `sync.detail`, or `sync.path`; `{files}` is every entry, or `sync.path`, as "a, b and c".

| Reason | Its fact, on the chip and the banner | What to do, on the banner |
|---|---|---|
| `changed-on-github` | "{file} was changed on GitHub after Bikeshed last sent it. Bikeshed never overwrites a change made there, so this document's newer versions stay here for now." | "Open it on GitHub to see the change." |
| `taken-on-github` | "There's already a file at {file} on GitHub that Bikeshed didn't put there, and Bikeshed won't overwrite it." | "Move or delete it on GitHub, and this document goes there next time." |
| `credential` | "{file} looks like it holds a password or key, so none of this document goes to GitHub." | "Take it out and publish a new version." |
| `folder-name` | "A folder above it, {file}, has a name GitHub can't use, so none of this document goes there." | "Rename that folder." |
| `name-clash` | "Its name on GitHub, {path}, clashes with another item's in the same folder, so it isn't sent.", `{path}` being `sync.path` | "Move one of them to another folder." |
| `name`, refused | "GitHub can't take these file names, so none of this document goes there: {files}." | "Rename them in a new version." |
| `name`, partial | "GitHub can't take these file names, so they stay in Bikeshed: {files}. The rest of the document is on GitHub." | "Rename them in a new version." |
| `too-large` | "{files} is over GitHub's 100 MB limit, so it stays in Bikeshed. The rest of the document is on GitHub.", with "are" for two or more | "Make it smaller in a new version, or leave it here." |
| `paths-too-long` | "Its files' paths on GitHub are too long for Bikeshed to keep track of, so none of it goes there." | "Shorten the names of the folders above it." |

A fact whose record names no file says "A file", "that path" for `taken-on-github`, and leaves out the folder or the path for `folder-name` and `name-clash`. A reason the app does not know says "It isn't on GitHub as it is here." and nothing to do.

**A pause** is said from its code (`pauseWhy`): "Paused.", then what happened and what to put right, as the reconciler's table quotes for `protected`, `write-refused` and `tree-too-large`. `by-owner` is "Paused. Resume it to carry on.", and a code the app does not know "Paused." alone. On a chip the words stop at what to put right; in the GitHub… dialog, where Sync now is beside them, each pause but `by-owner` and `protected` also says to choose Sync now once it is.

**Who reads it on GitHub.** Wherever Bikeshed says who reads an item, a synced one says who reads it on GitHub too: a line, "{repo} on GitHub", or "GitHub" where the person's list doesn't hold its root, and who can read the repository, by the `visibility` on the root's marker:

| `visibility` | Who |
|---|---|
| `public` | "Public: anyone can read it." |
| `internal` | "Internal: everyone in its organisation on GitHub can read it." |
| `private` | "Private: only the people with access to it on GitHub can read it." |
| not known | "Who can read it there is set on GitHub." |

It counts nobody. GitHub documents listing a repository's collaborators for OAuth app tokens and classic personal access tokens, and not for an App's installation token, and only for a person with write access who, for an organisation's repository, is one of its members; Bikeshed keeps no person's token after connecting ("Connecting"), so it has nothing to count with. A count would need a stored token for a person, or a permission the App does not have ([ADR 0054](adr/0054-a-folder-can-be-kept-in-step-with-github.md), amended 2026-12-03). It is said:

- after `readership`'s words (§26), in the notice after a first publish, in the words a copy's Publish gives before its first publish, and under Put in, for a folder that carries a marker: "It also goes to {repo} on GitHub.", or "It also goes to GitHub.";
- in Share, on a row after the owner's, with the sync mark, the line as its name and who as the line under it, for a document that carries a marker or is filed in a folder that does, and for a folder that carries one;
- in a mapped root's Share, under Who can see it, when its repository is public or internal: "{repo} is public on GitHub, so {name} has to stay public. Any other choice pauses its sync.", or "internal";
- in Move, as the folder chosen changes: out of a synced tree, "Moving it out of {name} removes it from {repo} on GitHub. Its history there stays.", `{name}` the folder it is in now; into one, "Moving it into {name} sends it to {repo} on GitHub.", `{name}` the folder chosen, then who reads it there; from one mapping's tree into another's, the first then the second; and within one, "It moves on GitHub too.";
- in the Trash, on the row of an item that carries a marker: "Removed from GitHub with it. Restore sends it back."; and on a mapped root's, only "Its sync with GitHub is paused while it's in the Trash.", since a paused mapping's files stay on GitHub. A row names no repository, which would cost a read for each.

### Not yet specified

Taking pushes in, conflicts with their pull requests and what shows them, a rename of a file name made on either side (ADR 0053's `file.renamed`) and the file name in the Rename dialog, a folder's README pointer, Open on GitHub ↗ in a folder's header and a document's menu, GitHub's rows in a document's history and in Recent, and anything of sync for agents and the command line, a document's status included (O4), are specified as they are built. Until then a push only kicks a pass, which imports nothing: a file changed on GitHub holds its document `changed-on-github`, and no pull request or status is made. Connecting a path that already holds pages comes with importing; until then it is refused (above).
