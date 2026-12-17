# Configuration reference

Every setting, where it lives, and what changes when you change it. Nothing here is required to run the emulator stack; `app/.env.example` already points at it.

**Nothing in this file names a real deployment.** See `docs/operations/overview.md` for which values go in which gitignored file, and why the binding is kept out of git even though a Firebase web config is public by design.

---

## The identity policy

### `config/access-policy.json`

The **single source of truth** for who this deployment admits. It renders four committed artifacts; never hand-edit those.

```json
{ "allowedEmailDomains": [] }
```

| Value | Meaning |
|---|---|
| `[]` (default) | **Open.** Any account with a verified email may sign in |
| `["example.com"]` | Only `…@example.com`. Matching is anchored, so `a@evil.example.com` is rejected |
| `[".example.com"]` | A leading dot is an explicit **subdomain opt-in** |

Signing in is not access. The per-document ACL is the only thing that grants a document, so an open policy means "anyone may have an account", never "anyone may read anything".

```bash
npm run build:policy    # rewrite the four artifacts
npm run check:policy    # re-render in memory and byte-compare — pretest and prebuild
```

Renders into `firestore.rules`, `database.rules.json`, `functions/src/generated/policy.ts` and `app/src/generated/policy.ts`, each with a `GENERATED — DO NOT EDIT` banner and the sha256 of its source ([ADR 0005](../architecture/adr/0005-generated-rules.md)).

**Changing it requires deploying both rules and functions.** They are separate enforcement layers; updating one is how a gate half-closes.

The client artifact is deliberately **list-free** — Vite would inline the allowlist into the public bundle. The client gets the shape rules and one boolean, and learns policy outcomes from `POST /session`.

---

## Deployment binding

### `.firebaserc` — gitignored

```json
{ "projects": { "default": "your-firebase-project-id" } }
```

Project id resolution, in order: `--project` → `GCLOUD_PROJECT` → `.firebaserc`. No default, and an unresolvable id is a clean error, not a stack trace.

### `config/deploy.json` — gitignored

```json
{ "bucket": "your-content-bucket", "domain": "example.com" }
```

| Key | Used for |
|---|---|
| `bucket` | the private content bucket, for the operator scripts |
| `domain` | the public origin, stamped into the agent instructions the app build serves |
| `mediaBucket` | optional: the separate **public** bucket for the landing-page explainer, for `scripts/media.mjs` and the deploy preflight. `BIKESHED_MEDIA_BUCKET` or `--media-bucket` overrides it for the script |
| `databaseURL` | optional: the Realtime Database the operator scripts use, as an HTTPS origin. `BIKESHED_DATABASE_URL` overrides it. Unset, they use none |

A bare domain or a full origin, either works: `example.com` and `https://example.com/` normalize to the same thing, and anything carrying a path, a query or credentials is refused rather than spliced in front of `/d/<id>`. It is read at **app build time** by `tools/stamp-deployment.mjs`, and it is how `/llms.txt` and `/skills/**` learn the address to print. Unset, they serve the placeholder and `npm run build:app` says so.

---

## The app — `app/.env.local`, gitignored

Vite inlines every `VITE_*` value into the built bundle. Nothing here can be secret; what is kept out of git is the binding.

| Variable | Required | Effect |
|---|---|---|
| `VITE_FIREBASE_API_KEY` | yes | Web SDK |
| `VITE_FIREBASE_AUTH_DOMAIN` | yes | Web SDK |
| `VITE_FIREBASE_PROJECT_ID` | yes | Web SDK |
| `VITE_FIREBASE_STORAGE_BUCKET` | yes | Web SDK |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | yes | Web SDK |
| `VITE_FIREBASE_APP_ID` | yes | Web SDK |
| `VITE_FIREBASE_DATABASE_URL` | no | **Peer presence.** Unset degrades to a clean no-op |
| `VITE_FIREBASE_MEASUREMENT_ID` | no | **Analytics.** Unset means no gtag request and no cookie |
| `VITE_USE_EMULATORS` | no | `1`/`true`/`yes` points the SDK at the local suite |
| `VITE_EXPORT_MARK_ENABLED` | no | Seeds each new account's export-marking default |
| `VITE_EXPORT_MARK_LABEL` | no | Corner label, ≤40 characters |
| `VITE_EXPORT_MARK_FOOTER` | no | Footer line, ≤300 characters |
| `VITE_LANDING_MEDIA_BASE_URL` | no | The explainer's media revision, from `scripts/media.mjs publish`. Needs `mediaBucket`. Unset hides the video and keeps the written introduction |
| `VITE_LEGAL_CONTACT` | no | Who to contact about `/terms` and `/privacy`, which describe this deployment's handling of data. Unset, the pages say no contact is published |
| `VITE_GITHUB_SYNC` | no | **The GitHub welcome**, `/welcome/github`: `superadmins` or `everyone`, as `BIKESHED_GITHUB_SYNC` is for the functions, and set with it. Unset is off: the page isn't built in and its address goes home (SPEC §27) |

### Analytics is opt-in, and quiet by default

It initializes **only** when `VITE_FIREBASE_MEASUREMENT_ID` is set, never under emulators, and behind an `isSupported()` guard with a no-op fallback — a browser with third-party storage blocked must not be able to take sign-in down with it.

The automatic page view is **switched off** (`send_page_view: false`) and route changes are logged manually as route **patterns**: `/d/:docId/:versionId`, never `/d/q3-acquisition-memo/v3`. Document slugs are frequently the confidential part of a URL. No document id, title, slug, folder name or email is ever sent, and a test asserts it.

**Consent gates initialization**, per visitor, held in `localStorage`. Until it is granted the measurement script is never fetched — not fetched and disabled. The banner appears only when a measurement id is configured, so a deployment without analytics never asks. Per-account opt-out lives on the user record and drives `setAnalyticsCollectionEnabled(false)`; it answers the across-devices question that per-device consent cannot.

### Export marking

Three layers, each seeding the next. **The document's own value is what is authoritative at export time**, resolved at publish time rather than export time — otherwise a reader exporting would apply *their* default, when the marking is the owner's policy.

```
VITE_EXPORT_MARK_*  →  users/{uid}.defaultMarking  →  docs/{docId}.marking
   deployment              account default              authoritative
```

`footer` supports `{year}`, `{date}`, `{title}`, `{version}` and `{user}`, resolved at export. Values are written with `textContent`, never `innerHTML`.

When marking is disabled the stamp nodes are simply absent; every other export protection — the sandboxed print iframe, the `<script>` scrub, the `on*` scrub, the `javascript:` scrub — stays unconditional.

---

## The functions — `functions/.env`, gitignored

| Variable | Required | Effect |
|---|---|---|
| `BIKESHED_BUCKET` | recommended | The private content bucket |
| `BIKESHED_PUBLIC_ORIGIN` | recommended | Origin for links in email and `sitemap.xml`, and the origin the document page fetches the app shell from |
| `BIKESHED_MAIL_FROM` | recommended | The address email is sent FROM, e.g. `Bikeshed <noreply@example.com>` |
| `BIKESHED_SIGN_IN_HINT` | no | One sentence returned by `GET /config` to a rejected visitor |
| `BIKESHED_SUPERADMINS` | no | Addresses, separated by commas, that may trust a document for everyone, on documents they own ([ADR 0021](../architecture/adr/0021-a-documents-script-runs-only-with-consent.md)), and that keep the Built in folders of templates and design systems: their sharing, visibility and contents, and their covers, through `publish-catalogue.mjs --public` and `capture-covers.mjs` with one of their tokens ([ADR 0046](../architecture/adr/0046-built-ins-live-in-platform-folders.md)). Unset means nobody may. Never commit them |
| `BIKESHED_ID_JAG_ISSUERS` | no | Identity issuers trusted to connect an organisation's apps. Unset means the grant is neither accepted nor advertised. Never commit one: its id names the organisation. [`overview.md`](overview.md) walks through it |
| `BIKESHED_ID_JAG_DOMAINS` | with issuers | The address domains those issuers may vouch for. Unset turns the grant off, because an issuer trusted for every domain could connect any account here |
| `BIKESHED_GITHUB_SYNC` | no | Who may use GitHub sync: `off`, `superadmins` or `everyone`. Unset, or anything else, is `off`. Read on every call from the functions' environment, so it changes with a functions deploy and takes effect on the next request after it. Nothing else about GitHub exists while it is off ([ADR 0054](../architecture/adr/0054-a-folder-can-be-kept-in-step-with-github.md), SPEC §27) |
| `BIKESHED_GITHUB_APP_ID`, `BIKESHED_GITHUB_CLIENT_ID`, `BIKESHED_GITHUB_APP_SLUG` | with the App | The GitHub App this deployment registered with `node scripts/github-app.mjs --account <you> --project <id>`, which prints the three lines. Until all three are set and deployed, and the App's three secrets hold their real values, GitHub sync is unavailable to everyone, whatever `BIKESHED_GITHUB_SYNC` says. Never commit them: they name the App. Its three secrets, `GITHUB_APP_PRIVATE_KEY`, `GITHUB_WEBHOOK_SECRET` and `GITHUB_CLIENT_SECRET`, are Firebase secrets that `setup.mjs` creates holding a single space, as for email (below) |
| `BIKESHED_GITHUB_API_BASE`, `BIKESHED_GITHUB_WEB_BASE` | no | Where the functions reach GitHub's API and its sign-in pages, honoured only under the Functions emulator, where the e2e harness points them at its fake GitHub. A deployment ignores both and always reaches `https://api.github.com` and `https://github.com` |

Set `BIKESHED_PUBLIC_ORIGIN` explicitly. The fallback is the default site's `.web.app` host, which is the app only when the site id equals the project id; `docShell` fetches the shell from that origin at runtime and **fails closed on anything that is not the app** — a 404 page, a stranger's site, the wrong site — so a wrong origin means every document page answers `503` ([ADR 0011](../architecture/adr/0011-document-page-through-a-function.md)). Under the emulator it belongs in `functions/.env.local` as `http://127.0.0.1:5050`; see `docs/development/verification.md`.

**The app build reads this name too, but from the shell, not from this file.** `functions/.env` is loaded by the Functions runtime; `npm --prefix app run build` is an ordinary Node process and never sees it, and Vite does not put non-`VITE_` keys into `process.env` either. So for the stamped `/llms.txt`, either export it in the build's own shell or — simpler, and what a deployed project already has — set `domain` in `config/deploy.json`.

### The bucket is never guessed

Resolution: `BIKESHED_BUCKET` → `config/deploy.json` → a derived `${projectId}-content` that `setup.mjs` actually creates with uniform access and public access prevention.

**The Firebase default bucket is deliberately never assumed.** Its name changed: `${projectId}.appspot.com` is wrong for projects created after 2024, and `.firebasestorage.app` is wrong for those created before. Either guess means uploads land where nothing reads, or deletes remove nothing while reporting success — the worst class of silent failure an operator tool can have. Using the default bucket is fully supported by naming it explicitly, which is the point.

`BIKESHED_SIGN_IN_HINT` is one sentence, never the allowlist. The allowlist is never sent to a client.

### The sending domain is not the serving domain

`BIKESHED_MAIL_FROM` is separate from `BIKESHED_PUBLIC_ORIGIN` on purpose. The domain you **serve** from and the one you may **send** from are usually not the same, and often cannot be: a default Firebase deployment serves on `*.web.app`, which nobody can verify with an email provider.

Unset, it falls back to `noreply@<public origin host>` — correct only when you serve from the domain you have verified. Set it whenever those differ, or every send is rejected by the provider for an unverified sender.

### `RESEND_API_KEY` — a Firebase secret, not an env var

```bash
firebase functions:secrets:set RESEND_API_KEY --project <id>
```

Declared with `defineSecret`, so it never lands on disk.

**The secret must EXIST before functions deploy, even when email is off.** `defineSecret` binds it to every mailing function and a non-interactive deploy refuses to proceed when it has no version — while Secret Manager refuses to store an empty payload. So "off" is expressed as a **single space**, which the runtime trims and reads as unconfigured. `setup.mjs` creates it that way, which is what keeps the quickstart free of a Resend account.

**Email is optional by construction**: with a blank key every send is a logged no-op and the app behaves identically. That is the path CI exercises, and it is why the quickstart does not require a Resend account ([ADR 0008](../architecture/adr/0008-runtime-email-rendering.md)).

Sends are wrapped in try/catch and never fail the request that triggered them.

### `GITHUB_APP_PRIVATE_KEY`, `GITHUB_WEBHOOK_SECRET` and `GITHUB_CLIENT_SECRET` — Firebase secrets, not env vars

The credentials of the deployment's own GitHub App ([ADR 0054](../architecture/adr/0054-a-folder-can-be-kept-in-step-with-github.md), SPEC §27). Each is declared with `defineSecret`, so none lands on disk. `github` binds all three and `githubReconcile` the private key alone; no other function can read them, and nothing does while `BIKESHED_GITHUB_SYNC` is `off`. **Each must EXIST before functions deploy,** on every deployment, whether it uses GitHub sync or not.

| Secret | Holds | Used for |
|---|---|---|
| `GITHUB_APP_PRIVATE_KEY` | the App's private key, a PEM file's text | signing the App's own token, for the installation tokens that connecting and the reconciler ask GitHub for |
| `GITHUB_WEBHOOK_SECRET` | the shared secret GitHub signs each delivery with | checking a delivery to `/github/webhook` really came from GitHub |
| `GITHUB_CLIENT_SECRET` | the App's OAuth client secret | exchanging the code GitHub sends back when someone connects a folder, to learn who they are there and what they can push to |

**Who writes them.** `scripts/setup.mjs` creates each holding a **single space**, as it does for `RESEND_API_KEY`, and for the same reason. Every functions deploy checks every secret the code declares, whether a function binds it or not; only the emulator skips the check. A deploy without a terminal, as CI's is, fails on a secret that does not exist, a deploy at a terminal stops to ask for its value, and either fails when its latest version is missing, disabled or destroyed; and Secret Manager refuses an empty payload, hence the space. So the three must exist before the first deploy of a release that declares them: the three `gcloud secrets create` lines in [Create the secrets' placeholders](overview.md#1-create-the-secrets-placeholders) make them without the rest of setup. A single space reads as no value. While any of the three holds only that, sync is not configured: `GET /github` answers `{"available":false,"web":"https://github.com"}` to everyone, the webhook answers 404, and without the private key the reconciler logs `[github] not configured` and changes nothing. Setup never overwrites a secret that exists. Never delete one while the code declares it; reset it to a single space instead. `scripts/github-app.mjs` then writes the real values as new versions, from standard input, when it registers the App; it is the only thing that does so apart from you, by hand, when you rotate one. A function picks up a new version only when it is redeployed: `github` for any of the three, and `githubReconcile` too for the private key. To change one, use `gcloud secrets versions add <NAME> --data-file=-` as in [Rotating a secret](overview.md#6-rotate-a-secret).

---

## Compiled-in constants — `functions/src/config.ts`

Not environment variables. Changing one is a code change and a deploy, which is the right friction for each of them.

| Constant | Value | Why that value |
|---|---|---|
| `REGION` | `us-central1` | **Fixed.** Hosting rewrites only reach functions in us-central1 |
| `SESSION_EXPIRES_MS` | 5 days | Session cookie lifetime |
| `SESSION_COOKIE_NAME` | `__session` | The only cookie Firebase Hosting forwards to a function |
| `MAX_BUNDLE_BYTES` | 25 MB | Upper bound on a request body, on a file other than a picture, film or recording, and on a version zipped in memory for download |
| `MAX_MEDIA_FILE_BYTES` | 200 MB | Upper bound on one picture, film or recording sent through an upload session; Storage refuses a byte past the length the session declared |
| `MAX_VERSION_BYTES` | 500 MB | Upper bound on a version's files in all. A built download of that size still fits a zip without ZIP64 |
| `STAGING_TTL_MS` | 1 day | How long a staged upload may wait for the publish that names it. The bucket's lifecycle rule deletes `staging/` and `downloads/` at the same age |
| `UPLOAD_CHUNK_BYTES` | 8 MiB | The chunk size a session's answer suggests; a multiple of 256 KiB, as Storage requires of every chunk but the last |
| `MAX_BUNDLE_FILES` | 2,000 | Upper bound on the files in one bundle, counted before any is decompressed: each is a Storage write at publish |
| `MAX_BEAT_MS` | 5 min | Largest active-time delta one heartbeat may contribute. The client beats at most every 60 s, and only with new time to report, so more is a stale tab, a clock jump, or a forged payload — clamped, not trusted |
| `MAX_SESSION_MS` | 8 h | Ceiling on one reading session, so a pinned tab cannot inflate totals |
| `VERIFY_TTL_MS` | 15 min | Verification code lifetime. Short, because it is re-issuable |
| `COMMENT_EMAIL_COOLDOWN_MS` | 30 min | Minimum gap between two comment notifications to the same person about the same document |
| `PUBLIC_CACHE_SECONDS` | 300 | Cache lifetime for non-private content — **and therefore the revocation latency** |

`PUBLIC_CACHE_SECONDS` is the one with a visible trade: it is the cost defence for public documents and the five minutes a de-published document can still be served. Both halves are the same number, which is why it is documented in `docs/operations/overview.md` under revocation rather than only here.

---

## Emulator ports — `firebase.json`

| Service | Port | |
|---|---|---|
| Auth | 9099 | |
| Firestore | **8088** | not 8080 — the most contended port on a developer machine |
| Realtime Database | 9000 | |
| Functions | 5001 | |
| Hosting | **5050** | not 5000 — AirPlay Receiver holds it on macOS |
| Storage | 9199 | |
| Emulator UI | **4040** | not 4000 — Docker Desktop and a dozen dev servers claim it |

`firebase.json` is the source; the rules tests and the Vite dev proxy read the ports from it. `app/src/config.ts` mirrors the three the client needs, because Vite cannot import outside the app root at runtime — a mismatch surfaces immediately, on the first emulator run.

The emulator project id is `demo-bikeshed`. Firebase treats any `demo-` prefixed id as local-only and **refuses to contact a real backend with it**, so the committed examples are not merely fake — they are incapable of touching production.
