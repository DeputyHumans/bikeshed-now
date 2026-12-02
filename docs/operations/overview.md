# Operations

[Monitoring and manual recovery](monitoring.md) covers dependency health, email alerts, hourly audits, runtime maintenance and incident response.

Deploying a Bikeshed, running it, and taking it down. Every command here is copy-pasteable; the ones that can run without a deployment are run by CI.

**Placeholders only.** No file in this repository names a real Firebase project, console account or bucket. `your-firebase-project-id` means yours, and `demo-bikeshed` is the emulator-only id Firebase refuses to point at a real backend. The one real address is the public `bikeshed.now`, which is the CLI's default origin and the project's homepage; your own deployment never depends on it.

---

## Before anything: the local stack

Nothing below needs a cloud account until [Deploying](#deploying).

```bash
npm run install:all
npm run build:policy
cp app/.env.example app/.env.local     # already points at the emulators
npm run emulators                      # one terminal
npm --prefix app run dev               # another → http://localhost:5173
```

The emulator suite runs on Auth 9099, Firestore 8088, RTDB 9000, Functions 5001, Hosting 5050 and Storage 9199. Firestore and Hosting are **not** on their usual 8080 and 5000: 8080 is the most contended port on a developer machine and 5000 is taken by AirPlay Receiver on macOS. The ports live in `firebase.json`, and the tests and the Vite dev proxy both read them from there rather than hardcoding, so changing one changes all of them.

```bash
npm run verify              # everything CI runs, in CI's order
npm run test:rules:emulated # rules tests need the emulators; this starts them
```

---

## Deploying

### 1. Decide the six facts, and write them where git cannot see them

| Fact | File | Tracked example |
|---|---|---|
| Firebase project id | `.firebaserc` | `.firebaserc.example` |
| Content bucket, optional public media bucket, public origin (stamped into `/llms.txt`) | `config/deploy.json` | `config/deploy.example.json` |
| Web SDK config, measurement id, optional landing media base URL | `app/.env.local` | `app/.env.example` |
| Bucket, origin, sign-in hint, superadmins, trusted identity issuers | `functions/.env` | `functions/.env.example` |
| Console account | **nowhere** — passed as `--account` | — |
| Resend API key | Firebase Secret Manager | `functions/.env.example` names it |

All four files are gitignored from the first commit, before any `firebase` command runs — which matters, because `firebase use` writes `.firebaserc` unprompted.

Keep one gitignored `DEPLOYMENT.local.md` holding the project id, account, bucket and domain together, so the facts survive outside git without a scavenger hunt through four dotfiles.

**None of this is secret in the cryptographic sense.** Vite inlines every `VITE_*` value into the public bundle, and a Firebase web config is designed to be public — security comes from the rules, not from hiding the project id. What is kept out of the tree is the *binding* between this source and one particular deployment. "Never committed" is achievable; "never public" is not.

The console account is deliberately in no file at all. Every script **requires** `--account` for a real run and never defaults it, because a tool that picks up whatever identity happens to be active is how the wrong project gets modified.

### 2. Dry-run the setup and read it

```bash
node scripts/setup.mjs --account you@example.com --project your-firebase-project-id --dry-run
```

It prints ten steps and executes nothing, needing no credentials. Read the project id on the first line before you drop `--dry-run`.

### 3. Run it

```bash
node scripts/setup.mjs --account you@example.com --project your-firebase-project-id
```

Steps 1–9 are check-then-act or naturally idempotent, so re-running converges: enable services, ensure the Firestore database, ensure the **private** bucket (uniform access, public-access prevention), deploy rules and indexes, ensure the email secret exists, grant the runtime service account its permissions, deploy functions, allow unauthenticated invocation, then build and deploy hosting.

**The Realtime Database and email are genuinely optional.** Without an RTDB instance step 4 skips its rules rather than failing, and the email secret is created holding a single space, which the runtime reads as "off".

Operator scripts resolve the optional Realtime Database URL from `BIKESHED_DATABASE_URL`, then `databaseURL` in the ignored `config/deploy.json`. Set it to the database's HTTPS origin; credentials, paths, queries and fragments are rejected. There is no guessed deployment hostname. Without a configured URL, operator presence mirrors are unavailable. With `FIREBASE_DATABASE_EMULATOR_HOST`, operator scripts require a `demo-` project and ignore deployment database URLs.

### 3b. What setup does that is not obvious

Two of its ten steps exist only because a **fresh** Google Cloud project is far more locked down than an older one, and every symptom is remote from its cause:

| Missing | What you would see |
|---|---|
| `cloudbuild.builds.builder` | the build fails at `gcs-fetcher`, exit 3 |
| `datastore.user` | every request 500s with `PERMISSION_DENIED` |
| `firebaseauth.admin` | every sign-in fails with `session_failed` |
| `storage.objectAdmin` | documents publish but never serve |
| `iam.serviceAccountTokenCreator` on itself | `createSessionCookie` cannot sign, and no video or audio plays: its signed link cannot be minted |
| `allUsers` + `run.invoker` | **every** path answers 403 with an HTML body, before any of this code runs |

Step 6 grants the first five to the runtime service account — Storage scoped to the content bucket only, never project-wide — and step 8 makes the 33 HTTP functions publicly invokable. "Publicly invokable" is not "public": each function authenticates its own caller. The eight Firestore triggers (`onCommentCreated`, the three `record…Event` triggers that write the change log, `moveAccount`, and GitHub sync's `githubDocEvents`, `githubFolderWrites` and `githubReconcile`) and the two scheduled jobs, the Trash's daily `purgeExpiredTrash` and the hourly `applyExpiries`, are deliberately left private. Eventarc invokes the triggers and Cloud Scheduler the jobs, and a fresh project grants those paths nothing of their own. If comment emails already arrive, the triggers' wiring works: all eight use the same one. The three log triggers retry on failure. A permission they lack therefore shows as the same function failing again and again in the logs, and as a `get_changes` that never reports a new comment.

**Step 5 also creates the GitHub App's three secrets**, `GITHUB_APP_PRIVATE_KEY`, `GITHUB_WEBHOOK_SECRET` and `GITHUB_CLIENT_SECRET`, each holding a single space, which reads as "no App registered" ([ADR 0054](../architecture/adr/0054-a-folder-can-be-kept-in-step-with-github.md)). No function binds them yet, and that changes nothing at deploy time: every functions deploy, whichever functions it names, checks that each secret the code declares exists and has a version, and only the emulator skips the check. A deploy without a terminal, as CI's is, fails on a missing one, and Secret Manager refuses an empty value, so the placeholder is what lets a deployment that never registers an App keep deploying. Only `github-app.mjs`, or `gcloud secrets versions add` by hand, writes a real value; setup never overwrites one. Step 8's list includes the `github` function, which answers `GET /github` and so needs the same `allUsers` invoker grant as every other HTTP function. The two triggers that note a change inside a synced folder (`githubDocEvents`, `githubFolderWrites`) stay private, like every trigger. See [Keeping folders in step with GitHub](#keeping-folders-in-step-with-github).

**Step 3 also gives the content bucket a lifecycle rule** that deletes `staging/` and `downloads/` a day after each object is made: large uploads waiting for the publish that names them, and large versions' downloads built once (SPEC §24, [ADR 0038](../architecture/adr/0038-large-media-go-straight-to-storage.md)). An update replaces a bucket's lifecycle whole, so setup reads the rules the bucket has, adds its own once, writes and reads back, and stops if anything it kept went missing. It never adds a rule for `docs/`. Check it with `gcloud storage buckets describe gs://<content bucket> --format='json(lifecycle)'`. Without the rule nothing breaks: staged uploads and built zips stay until the document is deleted forever, and staged uploads not even then.

**If step 8 fails with `FAILED_PRECONDITION`**, the project's organization has Domain Restricted Sharing on (`constraints/iam.allowedPolicyMemberDomains`), which forbids `allUsers`. No public web app can run under it. Override it for this project alone, leaving every other project in the organization restricted:

```bash
cat > /tmp/policy.yaml <<'YAML'
constraint: constraints/iam.allowedPolicyMemberDomains
listPolicy:
  allValues: ALLOW
YAML
gcloud resource-manager org-policies set-policy /tmp/policy.yaml --project <id>
```

That needs `roles/orgpolicy.policyAdmin`, which can only be granted at organization or folder level — not on the project. Grant it, set the override, and revoke it again if you would rather not leave it standing.

The same grant applies to a function created **after** setup. `firebase deploy` grants `allUsers` `roles/run.invoker` itself when it creates a new function such as `docShell`, `unlockDoc`, `saveThumbs`, `manageSuggestion`, `oauth`, `oauthConsent` or `github`; under Domain Restricted Sharing that deploy fails at "set invoker" and the function stays private. The symptom of the missing grant is a `403` with an HTML body, before any code runs — every document page looks broken while being perfectly deployed. The repair, once the policy is overridden:

```bash
gcloud run services add-iam-policy-binding docshell --region=us-central1 --member=allUsers --role=roles/run.invoker
gcloud run services add-iam-policy-binding unlockdoc --region=us-central1 --member=allUsers --role=roles/run.invoker
gcloud run services add-iam-policy-binding savethumbs --region=us-central1 --member=allUsers --role=roles/run.invoker
gcloud run services add-iam-policy-binding managesuggestion --region=us-central1 --member=allUsers --role=roles/run.invoker
gcloud run services add-iam-policy-binding oauth --region=us-central1 --member=allUsers --role=roles/run.invoker
gcloud run services add-iam-policy-binding oauthconsent --region=us-central1 --member=allUsers --role=roles/run.invoker
gcloud run services add-iam-policy-binding github --region=us-central1 --member=allUsers --role=roles/run.invoker
```

For `unlockDoc` the symptom is narrower and easier to miss: every unlisted document reads "Not here" to anyone but its members, key or no key, while everything else works. `curl -si https://<deployment>/unlock` answers `405` from the function; a `403` with an HTML body is the platform refusing. For `manageSuggestion` it is every suggested edit failing to save, and every Accept and Reject failing, while comments work; `curl -si https://<deployment>/suggestion` answers `405` from the function.

For `oauth` it is every app that connects by signing in failing to find the sign-in. Claude reports "Couldn't reach the MCP server", while personal tokens keep working. `curl -si https://<deployment>/.well-known/oauth-authorization-server` answers JSON from the function when the grant is in place. For `oauthConsent` it is the consent page saying it could not load the request, every time; `curl -si -X POST https://<deployment>/oauth/consent` answers `403` JSON from the function, and a `403` with an HTML body from the platform.

For `github` nothing looks broken either, because no screen calls it yet: `curl -si https://<deployment>/github` answers `200` with `{"available":false}` when the grant is in place, and a `403` with an HTML body from the platform when it is not.

For `saveThumbs` nothing looks broken at all: documents read normally, and their cards and slide rails simply never gain stored thumbnails, because every capture an editor's browser uploads is refused before it arrives. `curl -si https://<deployment>/thumb` answers `405` from the function when the grant is in place.

### 4. Do step 10 by hand

There is no clean CLI for these, so the script prints them as a checklist rather than pretending. Each one has a failure mode that reads as a bug:

- **Enable the Google provider.**
- **Enable GitHub, and request the `user:email` scope.** Without that scope Firebase receives no address at all for users who keep theirs private, and an email-keyed ACL cannot grant them anything ([ADR 0004](../architecture/adr/0004-email-keyed-acl.md)).
- **Add every serving host to Authorized domains**, including any custom domain. `signInWithPopup` rejects an unlisted origin with `auth/unauthorized-domain`, which presents as a sign-in button that does nothing.
- **Create a Realtime Database** if you want peer presence. Without one, presence degrades to a clean no-op and everything else is unchanged.
- **Set `RESEND_API_KEY`** if you want transactional email: `firebase functions:secrets:set RESEND_API_KEY`. It is a Firebase secret, not an env file, so it never touches disk. Without it every send is a logged no-op — the path CI exercises.
- **Set a budget alert.** This is a numbered step, not advice.

### 5. Verify the deployment does what the rules say

```bash
node scripts/publish.mjs --doc bikeshed-tour --account you@example.com   # publish a sample
node scripts/publish.mjs --doc bikeshed-tour --account you@example.com   # → "already published as v1"
```

The second run printing a no-op is the check that content-hash idempotency is working end to end. Then sign in as an account that is not a member and confirm `/content/bikeshed-tour/v1/index.html` returns **404**, not 403 — read-only byte paths collapse "forbidden" into "absent" so a signed-in stranger cannot enumerate the slug space.

---

## Running one

### Publishing and access

```bash
node scripts/publish.mjs --doc <id> --account you@example.com
node scripts/set-access.mjs --doc <id> --list
node scripts/set-access.mjs --doc <id> --add ana@example.com,team:design --account you@example.com
node scripts/set-access.mjs --doc <id> --remove bo@example.com --role editor --account you@example.com
```

`--dry-run` needs no credentials on either. `--list` does: it reads the document from Firestore, which is the point of it.

Membership is recomputed by the same code the server uses, including the parent folder's members, and all four membership fields are written together ([ADR 0006](../architecture/adr/0006-denormalized-members.md)).

### Letting an organisation connect its people's apps

Claude's admin settings can connect a whole workspace to bikeshed without each person signing in ("managed authorization", identity source "Claude-issued"). Claude asks the operator to trust the workspace's issuer; this is how ([ADR 0026](../architecture/adr/0026-an-organisation-may-connect-its-people.md), SPEC §23 "Connected by an organisation").

**1. Trust the issuer, for the domains it may vouch for.** Claude's dialog shows the issuer URL under "Configure bikeshed's authorization server to trust your organization's issuer". Add it to the deployer's `functions/.env`, copied exactly: it is compared byte for byte, and a trailing slash is a different issuer. Several issuers are separated by commas or spaces. Beside it, list the address domains its assertions may carry in `BIKESHED_ID_JAG_DOMAINS`, the domains of the workspace members' Claude addresses: an address must be at one of them exactly, and a subdomain is not its parent. **Both are required.** An issuer with no domains is not trusted at all: since 0.32.0 the grant is then neither accepted nor advertised, because an issuer trusted for every domain could connect any account here, an administrator's included.

```
# Claude-issued managed authorization for <workspace> (ADR 0026), set <date>.
BIKESHED_ID_JAG_ISSUERS=https://identity.anthropic.com/issuers/iss_<workspace id>
BIKESHED_ID_JAG_DOMAINS=example.com,example.org
```

Then put the same file into the secret `deploy.yml` writes it from. The secret is the whole file, so setting it replaces every line: first make sure the local file is what production runs, for instance by comparing it with the deployed function's environment (`gcloud run services describe oauth --region us-central1 --format=json`, the `env` of its container).

```bash
gh secret set PRODUCTION_FUNCTIONS_ENV < functions/.env
```

Never commit an issuer URL: its id names the organisation, and `check:secrets` refuses the shape. The real one belongs in `DEPLOYMENT.local.md` beside the other deployment facts.

**2. Deploy the functions**, which every push to `main` does, or run the deploy workflow by hand. Then check the metadata. It is cached for up to five minutes.

```bash
curl -s https://<host>/.well-known/oauth-authorization-server \
  | jq '{grant_types_supported, authorization_grant_profiles_supported}'
```

```json
{
  "grant_types_supported": ["authorization_code", "refresh_token", "urn:ietf:params:oauth:grant-type:jwt-bearer"],
  "authorization_grant_profiles_supported": ["urn:ietf:params:oauth:grant-profile:id-jag"]
}
```

With either variable unset, or before the deploy, only the first two grants appear, the profile is `null`, and a jwt-bearer request answers `unsupported_grant_type`.

**3. In Claude, leave Tenant ID empty**, then Continue and Test connection. A deployment is one workspace, and an assertion that names a tenant is refused.

What each member needs: an account here whose verified address is the address on their Claude account, created by signing in once. An assertion never creates an account. The connection appears on their account screen as "connected by your organisation". If they revoke it, the organisation cannot connect them again through any app, and they can still connect Claude themselves.

**Reading the log.** The `oauth` function logs every accepted assertion, and every assertion whose claims fail once its signature has verified, without naming anyone:

```
id-jag accepted: { client: 'claude.ai', lifetimeS: 300, retried: false }
id-jag refused: assertion expires too far ahead { claims: 'aud client_id email exp iat iss jti scope sub', lifetimeS: 900 }
```

`lifetimeS` is the assertion's own lifetime. An assertion expiring more than ten minutes ahead is refused (`MAX_AHEAD_MS` in `functions/src/oauth/assertion.ts`); if Claude's turn out longer, this line shows by how much. `retried: true` is Claude presenting the same assertion again within a minute and getting the same token back.

**When Test connection fails,** Claude is told one of these. Refusals about the account (`access_denied`) are not logged; only the client sees them.

| Error, and its description | Cause | Fix |
|---|---|---|
| `unsupported_grant_type` | `BIKESHED_ID_JAG_ISSUERS` or `BIKESHED_ID_JAG_DOMAINS` is not in the deployed environment | set both, deploy, check the metadata |
| `invalid_grant`: "this deployment does not let the issuer connect addresses at that domain" | the member's Claude address is at a domain not in `BIKESHED_ID_JAG_DOMAINS` | add the domain, if the workspace should connect it |
| `invalid_grant`: "the issuer has not verified the assertion's email address" | Claude says the member's address is unverified there | the member verifies it in Claude |
| `invalid_grant`: "this deployment does not trust the assertion's issuer" | the configured URL differs from Claude's | copy it again from the dialog |
| `invalid_grant`: "leave the tenant ID empty" | a Tenant ID was entered in Claude | clear it |
| `invalid_grant`: "assertion expires too far ahead" | Claude's assertions outlive ten minutes | raise `MAX_AHEAD_MS` to what the log shows, as a release |
| `access_denied`: "no account here uses this address" | nobody has signed up here with that Claude address | the member signs in once with it |
| `access_denied`: "this account cannot be connected" | the account is unverified, disabled, or outside the allowlist | as for any sign-in |
| `access_denied`: "automatic connection was turned off" | the member revoked it | nothing: it is their decision, and they can connect Claude themselves |
| `access_denied`: "belongs to a different account at the issuer now" | the address was given to someone else in the Claude workspace | delete or move the old account here first |
| `500 server_error` | the issuer's keys, Claude's metadata or Auth could not be reached | transient; Claude tries again |

**To stop it,** remove the issuer (or its domains) from `functions/.env` and the secret, and deploy. The grant is refused at once, and access tokens already issued expire within the hour. In Claude, switch the connector back to browser sign-in.

### Keeping folders in step with GitHub

A deployment can keep a folder of documents and a folder of a GitHub repository in step with each other ([ADR 0054](../architecture/adr/0054-a-folder-can-be-kept-in-step-with-github.md), SPEC §27). The feature is built in stages, and this page covers only what exists.

**What exists today.** The foundations, and nothing a person can use. There is a switch, `BIKESHED_GITHUB_SYNC`, that is `off` unless you change it. There is an address, `GET /github`, that tells a signed-in person whether sync is available to them. There are server-only collections, with an automatic expiry on two of them. There is a marker that a folder, or a document inside one, would carry if it were synced. And there are two background triggers that note a change to such an item. **Connecting a folder to a repository is not built yet.** Nothing can be connected, so no item carries the marker and the triggers have nothing to note. While the switch is `off`, the default, nothing changes for anyone: the address answers "not available" to everybody, the triggers return at once and read nothing, and no screen offers it. **One step cannot wait:** the three secrets must exist on every deployment before a release that contains the foundations deploys, because every functions deploy checks them, used or not ([step 1](#1-create-the-secrets-placeholders)). Everything else below is preparation, and it can wait until connecting arrives.

**What it will need, and where each piece lives.**

| Piece | Where it lives | Written by |
|---|---|---|
| `BIKESHED_GITHUB_SYNC` | `functions/.env`, and CI's `PRODUCTION_FUNCTIONS_ENV` | you, by hand |
| `BIKESHED_GITHUB_APP_ID`, `BIKESHED_GITHUB_CLIENT_ID`, `BIKESHED_GITHUB_APP_SLUG` | the same two places | you, from three lines `github-app.mjs` prints |
| `GITHUB_APP_PRIVATE_KEY`, `GITHUB_WEBHOOK_SECRET`, `GITHUB_CLIENT_SECRET` | Secret Manager, as Firebase secrets | `setup.mjs` creates each holding a single space; `github-app.mjs` writes the real values |

The three secrets are declared, and no function is bound to them or reads them yet; every functions deploy checks them all the same, so they must exist before the first deploy of a release that declares them. The `BIKESHED_GITHUB_*` values name your App and are deployment facts: keep them in the gitignored files and in CI's secret, never in a tracked file. `docs/operations/config.md` lists every one.

#### 1. Create the secrets' placeholders

The three secrets must exist before the release that carries this feature is deployed, on every deployment, including one that will never use it (see [Upgrading](#upgrading)). `setup.mjs` creates them, and its dry run prints the three placeholders it would create; nothing is written without the real run:

```bash
node scripts/setup.mjs --account you@example.com --project your-firebase-project-id --dry-run
```

```
      GitHub App secrets (a single space = not registered yet)
  # ensure secret GITHUB_APP_PRIVATE_KEY in your-firebase-project-id
  $ gcloud secrets describe GITHUB_APP_PRIVATE_KEY --project=your-firebase-project-id
  $ printf ' ' | gcloud secrets create GITHUB_APP_PRIVATE_KEY --replication-policy=automatic --data-file=- --project=your-firebase-project-id
  (the same two lines for GITHUB_WEBHOOK_SECRET and GITHUB_CLIENT_SECRET)
```

A full setup run does more than this needs: it also deploys functions and hosting from the checkout you run it in. The lighter path is the three lines that create the placeholders, as setup's dry run prints them, which deploy nothing:

```bash
printf ' ' | gcloud secrets create GITHUB_APP_PRIVATE_KEY --replication-policy=automatic --data-file=- --project=your-firebase-project-id
printf ' ' | gcloud secrets create GITHUB_WEBHOOK_SECRET --replication-policy=automatic --data-file=- --project=your-firebase-project-id
printf ' ' | gcloud secrets create GITHUB_CLIENT_SECRET --replication-policy=automatic --data-file=- --project=your-firebase-project-id
```

Each feeds a single space in on standard input, as setup does. A line whose secret already exists is refused and changes nothing, so running them again is harmless, and `gcloud secrets versions list <NAME> --project=<id>` lists each one's versions. With continuous deployment on, run them before you push the release, because the push deploys.

A single space reads as "this deployment has not registered an App", the same convention as email's `RESEND_API_KEY`. Every functions deploy checks every secret the code declares, bound to a function or not: a deploy without a terminal fails on one that does not exist, a deploy at a terminal stops to ask for its value, and either fails when the latest version is missing, disabled or destroyed. Only the emulator skips the check. Secret Manager refuses an empty value, so the placeholder is what lets a deploy go through before any App exists. Re-running setup leaves a secret that already exists as it is.

#### 2. Register the App

The App is the identity the deployment will use on GitHub: one per deployment, owned by you or by an organisation you choose. Preview what the script will ask GitHub for, needing no credentials:

```bash
node scripts/github-app.mjs --dry-run --origin https://example.com
```

```
GitHub page the operator opens: https://github.com/settings/apps/new
It is reached through a one-shot form served on 127.0.0.1 during a real run.

{
  "name": "Bikeshed example.com",
  "url": "https://example.com",
  "hook_attributes": { "url": "https://example.com/github/webhook", "active": true },
  "redirect_url": "http://127.0.0.1:<port>/done",
  "callback_urls": [ "https://example.com/github/callback" ],
  "request_oauth_on_install": true,
  "public": false,
  "default_permissions": { "contents": "write", "pull_requests": "write", "statuses": "write", "metadata": "read" },
  "default_events": [ "push", "pull_request", "repository" ]
}
```

(The real output is indented more widely; the manifest is the same.) `--origin` is the address people reach the deployment at, and **the real run needs the final public one**: GitHub stores it in the App as its home, webhook and callback addresses, and a wrong one means deleting the App on GitHub and registering again. Without it, the script reads `BIKESHED_PUBLIC_ORIGIN` and then `domain` in `config/deploy.json`, and stops if it finds neither. Add `--org <login>` to register the App under a GitHub organisation instead of your own account, and `--name` to choose its name (the script trims it to 34 characters).

Read the manifest as a statement of what you are granting:

- **Contents, pull requests and statuses: write. Metadata: read.** The App will commit to a branch, open and update pull requests, and report a status. It reads a repository's metadata because GitHub requires it.
- **It never asks for `workflows` or `administration`.** Without `workflows` a synced document cannot change a repository's CI, and without `administration` it cannot change a repository's settings. If GitHub ever shows a permission prompt for either, something is wrong: stop.
- **Events:** `push`, `pull_request` and `repository`. GitHub sends every App the installation events whatever it subscribes to.
- **It requests the installer's own authorisation when the App is installed** (`request_oauth_on_install`), and sets no setup address. That is how a later stage will prove who installed it.
- **It is private** (`public: false`): only the owner you registered it under can install it.

The webhook and callback addresses name routes that this release does not serve yet. GitHub sends installation events to the webhook address as soon as anyone installs the App, before any folder is connected, and nothing here handles them yet: they arrive at a route that does not exist. That is harmless, because nothing acts on an installation until connecting exists; the App's "Advanced" tab on GitHub lists each delivery.

Then the real run:

```bash
node scripts/github-app.mjs --account you@example.com --project your-firebase-project-id --origin https://your-deployment.example
```

It prints an address on `127.0.0.1`. Open it in a browser signed in to GitHub as the person who should own the App, by that exact address: the page answers nothing else, not `localhost` either, so a site open in another tab cannot reach it through a name of its own. It stops by itself after ten minutes, having stored nothing; if it does, run the script again. The page posts the manifest to GitHub, GitHub shows its own "Create GitHub App" screen, and you press the button there. GitHub then redirects back to the script, which exchanges the one-time code it was given, and writes the three secrets as new versions in Secret Manager, each piped in through standard input so it never appears in a process list. It prints three lines:

```
BIKESHED_GITHUB_APP_ID=<number>
BIKESHED_GITHUB_CLIENT_ID=<text>
BIKESHED_GITHUB_APP_SLUG=<text>
```

Copy them into `functions/.env`, and into the CI secret `PRODUCTION_FUNCTIONS_ENV` if continuous deployment is on. The script writes no file of its own, so if you lose these, the App's settings page on GitHub shows all three again.

**If it stops half way,** the error names which secrets were written and which were not. The one-time code is spent, so running it again does not recover them. Either delete the App on GitHub (its settings page, "Advanced", "Delete GitHub App") and run the script again, or add the missing versions by hand with `gcloud secrets versions add <NAME> --data-file=<file> --project=<id>`: on the App's settings page GitHub generates a new private key or client secret, and a webhook secret you make yourself and set there, as in [Rotate a secret](#6-rotate-a-secret).

Registering the App changes nothing for anyone: the switch is still `off`, and no function reads the secrets.

#### 3. Turn it on for superadmins

Set the switch in `functions/.env` and in `PRODUCTION_FUNCTIONS_ENV`:

```
BIKESHED_GITHUB_SYNC=superadmins
```

`superadmins` means the addresses listed in `BIKESHED_SUPERADMINS`, the same list that may trust a document for everyone. **Check that list first**, because it decides who sees the feature: it must hold the current address of each person you mean, and after an account move (a person whose Google address was renamed) it may still hold the old one. Values are trimmed and lower-cased, so `Superadmins` works; anything the code does not recognise, including a typo, is read as `off`.

Both values are read from the functions' environment, so changing either takes a functions deploy (see [Upgrading](#upgrading) for the commands), and a hosting deploy as well if the release that brought this feature is not yet live, because the `/github` address is a Hosting rewrite. Set `BIKESHED_SUPERADMINS` the same way: it is a comma-separated list of addresses in `functions/.env` and in CI's `PRODUCTION_FUNCTIONS_ENV`. Then check it, signed in to the deployment in a browser as a superadmin, by opening `https://<deployment>/github` in a tab:

```
{"available":true}
```

It reads `true` only once the App is registered (step 2) and its three `BIKESHED_GITHUB_*` values are in the deployed functions' environment: until then the address answers `{"available":false}` to everybody, a superadmin included, because `available` means "this deployment can connect". Signed in as anyone else, or signed out, it must read `{"available":false}`. Check both, because the second is the one that protects everyone else. The answer is per caller and is never cached. A `POST` to the same address takes only the ID token Bikeshed's own page sends, so a personal access token or a session cookie gets `401`, and from the page it is a bare 404 for a caller who may not use sync. If a superadmin reads `false`, see "When something is wrong" below.

At this point nothing visible has changed in the app either: there is no screen for it yet. Turning the switch on early is only a way to prove the wiring.

#### 4. Open it to everyone

Set `BIKESHED_GITHUB_SYNC=everyone` and deploy. Every signed-in person then reads `{"available":true}`; a signed-out caller still reads `false`. Do this only after the stage that lets people connect has shipped and a superadmin has used it on a real repository. Opening it earlier gives people a switch that does nothing.

`everyone` opens Bikeshed's side, not GitHub's. The App is private (`public: false`), and GitHub installs a private App only on the account or organisation that owns it, so people can connect only that owner's repositories. That is deliberate ([ADR 0054](../architecture/adr/0054-a-folder-can-be-kept-in-step-with-github.md)): the deployment's App reaches no repository outside the organisation that registered it.

#### 5. Turn it off

Set `BIKESHED_GITHUB_SYNC=off` (or remove the line) in `functions/.env` and `PRODUCTION_FUNCTIONS_ENV`, and deploy functions. The address answers `false` to everybody, `POST` answers 404, and the triggers return at once. **Nothing is deleted:** the collections, the markers on folders and documents, the App on GitHub and the secrets all stay, so turning it back on resumes where it was. Once connecting exists, turning it off also pauses every connection: nothing is sent to GitHub and nothing arrives from it. To remove the feature for good, see "Taking it down".

#### 6. Rotate a secret

Rotate on GitHub first, then in Secret Manager, then deploy. All three are on the App's settings page (GitHub, Settings, Developer settings, GitHub Apps, your App):

- **Webhook secret.** GitHub does not generate this one: make it yourself, with `openssl rand -hex 32`, which prints 64 hexadecimal characters. Set the same value in both places: paste it into the App's "Webhook secret" field on GitHub and save, then store it:

  ```bash
  read -rs NEW_SECRET && printf '%s' "$NEW_SECRET" | gcloud secrets versions add GITHUB_WEBHOOK_SECRET --data-file=- --project=<id>; unset NEW_SECRET
  ```

  `read -s` takes the value from the prompt without echoing it or leaving it in your shell history; paste it, press Enter. Never write the secret into the command line itself, and clear the terminal afterwards, since `openssl` printed it there.

- **Private key.** Generate a new private key under "Private keys". GitHub downloads a `.pem` file, and the old key stays valid until you delete it, so there is no gap:

  ```bash
  gcloud secrets versions add GITHUB_APP_PRIVATE_KEY --data-file=<the downloaded .pem> --project=<id>
  ```

  Delete the file when you are done, then delete the old key on GitHub after the deploy below.

- **Client secret.** Generate a new one under "Client secrets", then add it to `GITHUB_CLIENT_SECRET` the same way as the webhook secret, and delete the old one on GitHub after the deploy.

Then, once a function is bound to the secret, redeploy it: a function picks up a new secret version only when it is redeployed. Nothing is bound yet, so there is nothing to redeploy today. `gcloud secrets versions list GITHUB_WEBHOOK_SECRET --project=<id>` shows the versions, and `gcloud secrets versions disable <version> --secret=<NAME> --project=<id>` retires an old one once the new one is live. Never disable the latest version: every functions deploy checks it, and fails on a disabled one. Rotating one today changes nothing a person can see; once connecting exists, a webhook that arrives between the change on GitHub and the deploy fails its signature check and can be redelivered from the App's "Advanced" tab.

#### 7. What the automatic deletions remove

Two collections hold records that are meant to be short-lived, and Firestore deletes them itself through a TTL policy on their `expireAt` field, which `firestore.indexes.json` declares and `setup.mjs` deploys (step 4):

- `githubKicks`: a note that something changed inside a synced tree, written by the two triggers. Each lasts about a day. They are harmless if they pile up, and expiry is the only thing that removes them.
- `githubLinks`: a connect flow in progress. Nothing writes these yet.

Firestore's deletion runs on its own schedule, typically within a day or so of the expiry, so a record may outlive its `expireAt` a while. Nothing else is deleted automatically: connections, mappings and paths stay until something removes them. To see the policies, and that each is `ACTIVE`:

```bash
gcloud firestore fields ttls list --project=<id>
```

Expect one row for each collection group, `githubKicks` and `githubLinks`: the row's name ends in `collectionGroups/githubKicks/fields/expireAt` (or `githubLinks`) and its TTL state reads `ACTIVE`, alongside any rows the deployment already had. A row missing means the indexes were not deployed (setup step 4, or `firebase deploy --only firestore:indexes`). A policy still `CREATING` after you deploy indexes is normal for a few minutes.

### The guides at `/docs` and `/docs/developers`

Every deployment redirects (`302`) `/docs` to `/d/docs` and `/docs/developers` to `/d/docs-developers`. Both are ordinary documents whose sources are `content/docs` and `content/docs-developers`, so until a deployment publishes them, both land on "Not here".

Publish each once, signed in as the person who will own them:

```bash
bikeshed login --origin https://<deployment>
bikeshed get docs     # must fail: an existing docs is somebody else's document
bikeshed publish content/docs/bundle/index.html --id docs --title "How Bikeshed works"
bikeshed get docs-developers     # must fail too
bikeshed publish content/docs-developers/bundle/index.html --id docs-developers --title "Bikeshed for developers"
```

Each `url` it returns must end in the id you asked for. A taken id gets a suffix instead, and the redirect would point at nothing. Then, as their owner, run `bikeshed visibility docs public` and `bikeshed visibility docs-developers public`, or use Share → Who can see it → **Public** in the app. A public document takes comments from anyone signed in, so the guides collect their own corrections.

To publish a change, `bikeshed update docs content/docs/bundle/index.html`, or the same for `docs-developers`; identical bytes publish nothing.

**The built-in catalogue**, `content/designs/<family>/` and `content/templates/<category>/`, categories nested at any depth, is what every account sees under Templates ▸ Built in and Design systems ▸ Built in, and what anyone signed out sees in the galleries at `/templates` and `/designs` (SPEC §26 "Built in", ADR 0046). Build the functions first, since designs are compiled by them, then dry-run and publish it. The script finds or makes the two Built in folders and a folder for each category under its parent, then publishes each item into its category, designs first. Pass the superadmins, the same addresses as `BIKESHED_SUPERADMINS`, on the command line and never in a file: they are made approvers of each Built in folder when it is made, which is how they edit, file into and capture covers of what is there.

```bash
npm --prefix functions run build
node scripts/publish-catalogue.mjs --owner you@example.com --dry-run --public
BIKESHED_TOKEN=… node scripts/publish-catalogue.mjs --account you@example.com --owner you@example.com --superadmins "$BIKESHED_SUPERADMINS" --public --origin https://<deployment>
```

The folders it makes are private until something opens them. `--public` then opens both Built in folders and every item in them to everyone, through the deployment's `POST /visibility` as a superadmin would, so the server fans each folder's level out as it does for anyone, and each item is public on its own, so anyone signed in can comment on it. It needs a maintainer's personal access token, in `BIKESHED_TOKEN` or `--token-file`; a dry run needs neither, and counts what it would open. Without `--public` it prints those commands instead, to run as their owner or as a superadmin. An unchanged item is a no-op and a folder that is there is found, so rerun it after any change to the catalogue, and after a release that changes how a design is compiled or its page is drawn (`functions/src/lib/design/`): a design's stylesheet and page are made when it is published, so the built-ins take the new ones only from their next publish. Until the folders are public, the galleries show nothing. Then capture the covers. `scripts/capture-covers.mjs` reads the catalogue, renders every built-in whose cover is missing or was made by an older capture with the app's own capture code in a headless Chrome, and uploads each through `POST /thumb` as a superadmin's browser would, so the server checks it as it checks theirs. It needs a superadmin's personal access token, made in the browser or with `bikeshed login`, in `BIKESHED_TOKEN` or a file; a dry run needs none. It uses `BIKESHED_CHROME` if set, else Playwright's browser cache, else the installed Chrome. A second run captures nothing. Covers no longer wait for a superadmin to open the Built in folders, 24 a visit; a visit still fills in one that is missing, as an editor's does for any document.

```bash
node scripts/capture-covers.mjs --origin https://<deployment> --dry-run
BIKESHED_TOKEN=… node scripts/capture-covers.mjs --origin https://<deployment>
```

A superadmin added later is given the same role in the Share dialog of each Built in folder.

**The embed guide**, `content/docs-embed`, has no redirect: it is filed in the deployment's public Docs folder, beside the others, and both guides link to `/d/docs-embed`. Publish it into that folder, then make it public itself, so it stays readable if it is ever moved:

```bash
bikeshed get docs-embed     # must fail, as above
bikeshed publish content/docs-embed/bundle/index.html --id docs-embed --title "Put a Bikeshed document on your web page" --folder <Docs folder id>
bikeshed visibility docs-embed public
```

`bikeshed folders` lists the folder's id. Changes go out with `bikeshed update docs-embed content/docs-embed/bundle/index.html`. Under `vite` dev there is no redirect, and `/docs` lands on `/`. The Hosting emulator honours it, but only one started after the change: a running one keeps the configuration it started with.

**The templates and design systems guides**, `content/docs-templates` and `content/docs-design-systems`, are filed the same way. The public galleries at `/templates` and `/designs` link to them, so publish both before deploying the release that adds those links:

```bash
bikeshed get docs-templates          # must fail, as above
bikeshed get docs-design-systems     # must fail too
bikeshed publish content/docs-templates/bundle/index.html --id docs-templates --title "Start from a template" --folder <Docs folder id>
bikeshed publish content/docs-design-systems/bundle/index.html --id docs-design-systems --title "Dress your documents in a design system" --folder <Docs folder id>
bikeshed visibility docs-templates public
bikeshed visibility docs-design-systems public
```

Like the embed guide's, their ids are not reserved. A `get` that succeeds means another document holds the name: stop rather than publish under another id, because the galleries link these two. Changes go out with `bikeshed update docs-templates content/docs-templates/bundle/index.html`, and the same for `docs-design-systems`.

### What crawlers may read

`app/public/robots.txt` is the policy, one group for every bot, and every deployment ships it. By default everything public is open to every crawler, including AI training crawlers, and `/terms` tells authors so. To change it, edit that file and deploy, and change what `/terms` and Share say to match. Give a bot a group of its own only by repeating every rule in it: a bot obeys its own group and ignores the shared one. `tools/robots.test.mjs` holds the paths a crawler must be able to read.

It is a request, not access control. A private document is refused by the server whatever this file says.

### Withdrawing a version

The one guarded exception to "versions are immutable".

```bash
node scripts/delete-version.mjs --doc <id> --list
node scripts/delete-version.mjs --doc <id> --version v3 --repoint v2 --dry-run
node scripts/delete-version.mjs --doc <id> --version v3 --repoint v2 --yes --account you@example.com
```

Seven refusals guard it, each with its own override flag, so removing one guard never removes the rest. **Unlike every other script here, `--dry-run` reads Firestore and Storage and therefore needs credentials** — a destructive preview that cannot show you what it would destroy is worthless. It performs no writes.

The order is load-bearing: `currentVersion` is repointed **first**, in a transaction that aborts if anything published mid-run, because the viewer resolves a bare `/d/{docId}` from that field. Then the Storage bytes, then the Firestore record.

A version minted since files are stored once per document (SPEC §4) owns no prefix: it names stored files, and a file unchanged between versions is one object. Withdrawing it deletes only the files no other version names. The dry run lists both, `- <object>  <paths>` for what goes and `= <paths>  (used by v3, v5)` for what stays. To take one file out of a document entirely, a picture with a secret in it, say, withdraw every version the dry run says uses it. While the run deletes, the document is marked so a publish that would reuse one of those files is refused; the mark is cleared at the end and lapses on its own an hour later if the run dies first. A version over 25 MB may have a built download, `downloads/<doc>/<content hash>.zip`; it goes too, unless another version has the same content hash. A staged upload of one of its files may still sit under `staging/` for up to a day after it was sent, as the uploader's own; the lifecycle rule removes it.

### Upgrading

```bash
npm run verify                                        # must pass before deploying
firebase deploy --only functions --project <id> --account you@example.com
npm --prefix app run build && firebase deploy --only hosting --project <id> --account you@example.com
```

Deploy **functions before hosting**. The new app may call an endpoint the old functions do not have; the reverse is never a problem, because an endpoint nobody calls yet is inert.

With [continuous deployment](#continuous-deployment) set up, a push to `main` does all of this, and the rules too. These commands are for a deployment without it, or for a migration while it is paused.

**GitHub sync needs its three secrets created first** ([ADR 0054](../architecture/adr/0054-a-folder-can-be-kept-in-step-with-github.md)). The release that brings it declares three secrets, and every functions deploy checks that each declared secret exists and has a version, whether or not a function binds it; only the emulator skips the check. So on **every** deployment, including one that will never use the feature, create them **before** deploying that release: a deploy without a terminal, as CI's is, fails on a missing one. The lighter way is the three `gcloud secrets create` lines in [Create the secrets' placeholders](#1-create-the-secrets-placeholders), which deploy nothing. The other is `node scripts/setup.mjs --account you@example.com --project <id>`, and be clear what that runs: not only the placeholders but the whole ten-step setup, including a functions deploy (step 7) and a hosting build and deploy (step 9) from the checkout you run it in, and it has no flag to skip them. Run it from the release's own checkout, so those deploys are the release; otherwise they deploy whatever that checkout holds, which is an unintended rollout or rollback. With continuous deployment on, the push deploys, so create the secrets first, with the three lines or with setup run from the release's checkout, and push only then. The new `github` function needs a `firebase.json` rewrite for `/github`, which ships with hosting, so deploy functions first and hosting second as usual. With the switch at its default, `off`, nothing else changes. See [Keeping folders in step with GitHub](#keeping-folders-in-step-with-github).

**Large media need setup run once more** ([ADR 0038](../architecture/adr/0038-large-media-go-straight-to-storage.md)). `POST /media` is a rewrite to `createDoc`, so no function is new and no invoker grant is needed, but the rewrite ships with hosting, and the content bucket's lifecycle rule comes from step 3 of `scripts/setup.mjs`. Run setup with `--dry-run` first: the lifecycle step prints the rule it would add. Until hosting deploys, the browser's large uploads answer `404` at `/media` and anything up to 25 MB works as before. After the deploy, prove the parts the emulator cannot: a browser's upload of a film over 25 MB to a document (its `PUT` to `storage.googleapis.com` must not be refused for CORS), a `curl -sI` of that film answering `302`, and the download of a version over 25 MB answering `302` with `cache-control: private, no-store` and a `location` that saves a zip.

**The hosting build stamps the agent instructions.** `/llms.txt` and `/skills/**` ship with this deployment's own address in place of `https://<deployment>`, taken from `domain` in `config/deploy.json` — or from `BIKESHED_PUBLIC_ORIGIN` exported in the build's shell, since `functions/.env` is not read here. The build prints which one it used, and prints it just as plainly when neither is set, in which case every agent that fetches `/llms.txt` is told its address is a placeholder. The hosting `predeploy` hook runs `node tools/stamp-deployment.mjs --check` and refuses a deploy whose `app/dist` was never stamped, which is the case you get by deploying without rebuilding.

**The document page needs both.** `docShell` is a new function *and* a `firebase.json` rewrite for `/d/**`, and the rewrite ships with hosting. Hosting alone keeps `/d/**` static, so nothing changes; functions alone deploys a service nothing routes to, so nothing visible changes either. Deploy functions, then hosting, and the first document page after the second deploy is the one that carries its own head.

**Preview channels do not preview `/d/**`.** `docShell` fetches the app shell from `BIKESHED_PUBLIC_ORIGIN` — the live site — at runtime, and the shell's asset paths are root-relative (`/assets/index-<hash>.js`). So a document page opened on a channel makes the browser request the live build's hashed asset names from the channel host, which serves a different build and does not have them: a blank page. Preview the workspace on a channel; preview the document page on the live site.

**Global trust becoming a superadmin's is a migration** ([ADR 0021](../architecture/adr/0021-a-documents-script-runs-only-with-consent.md)). Set `BIKESHED_SUPERADMINS` in the functions' environment first: the deployer's `functions/.env` and the CI secret it is written from. Unset, nobody may trust a document for everyone, which is the safe default but stops every trusted page's scripts. Then deploy, and bring the stored flags into line with the same list:

```bash
node scripts/reconcile-trust.mjs --dry-run --project <id> --superadmins a@example.com,b@example.com
node scripts/reconcile-trust.mjs --yes --account you@example.com --project <id> --superadmins a@example.com,b@example.com
```

The dry run lists every document whose flag would change. A superadmin's document that was trusted, or had no flag, is written `trusted: true`; every other trusted document is withdrawn. Readers' own grants are never touched.

**Unlisted documents needing their link is a migration** ([ADR 0012](../architecture/adr/0012-unlisted-needs-its-link.md)). Deploy in this order, so a link holder never lands between an app and rules that disagree:

```bash
firebase deploy --only functions --project <id> --account you@example.com
curl -si https://<deployment>/unlock | head -1            # 405, not an HTML 403
npm --prefix app run build && firebase deploy --only hosting --project <id> --account you@example.com
firebase deploy --only firestore:rules,database --project <id> --account you@example.com
node scripts/reconcile-visibility.mjs --dry-run --project <id> --database <rtdb-url>
node scripts/reconcile-visibility.mjs --yes --account you@example.com --project <id> --database <rtdb-url>
```

Functions first, because the new app calls `/unlock`; hosting next, because the `/unlock` rewrite ships with it; the rules last, because they stop serving the unlisted rows the old app read. The script then deletes those rows and the realtime key that let any account edit an unlisted open-editing document. **It is not optional.** The Firestore rule already refuses the stale rows, but the realtime rules cannot see visibility, only the `*` key, so every key left behind keeps that document's live log writable by any signed-in account until the script removes it. It is idempotent, and a second run reports nothing. The `--database` URL is the one the console shows for the Realtime Database; without it the script reports that step as skipped.

**The terminal client is published separately**, to npm as `bikeshed-now`, and a deployment is not involved: [`publishing-the-cli.md`](publishing-the-cli.md).

**Legacy last-reader statistics need redaction.** After deploying a version that stops writing `stats.lastViewedByEmail`, preview and run the bounded cleanup:

```sh
node scripts/redact-reader-stats.mjs --dry-run --project <id>
node scripts/redact-reader-stats.mjs --yes --account you@example.com --project <id>
```

It deletes only that member-readable field. Counts, edit provenance and the editor-only reading history remain. New human and automated reads also erase the field, but cannot clean documents nobody opens again. A source change alone does not establish that an existing deployment's records have been redacted.

**Documents published before word counts need summarizing once.** After deploying the version that adds `latest` and `words` (SPEC §4), the version trigger counts and summarizes every new version, but a document whose current version is older shows no reading time, and its card falls back to `updatedAt`. Preview, then ask the trigger to catch them up:

```sh
node scripts/summarize-documents.mjs --dry-run --project <id>
node scripts/summarize-documents.mjs --yes --account you@example.com --project <id>
```

It writes one marker field to each such current version and counts nothing itself; the trigger does the counting, within about a minute, as it does for a new version. It is idempotent, and a second run reports nothing. Each marked version costs one trigger run and one read of its entry from Storage.

**A Markdown renderer upgrade is a migration, not a deploy.** The rendered bytes are part of the content hash, so bumping `markdown-it`, `turndown` or `turndown-plugin-gfm` changes every Markdown document's hash and the next save mints a new version. That is correct — the rendering is part of the artifact — but it is a decision, which is why all three are pinned to exact versions and `rendererVersion` is recorded on each version record ([ADR 0003](../architecture/adr/0003-server-side-markdown.md)).

### Optional landing-page explainer

Landing media lives in its own **public** bucket. The document-content bucket remains private, with public-access prevention enforced. Set `mediaBucket` in gitignored `config/deploy.json` to the separate bucket's name. Ordinary setup can provision the bucket when configured; publication remains separate, and document teardown never deletes it. The dedicated `scripts/media.mjs` command uses the installed `gcloud` CLI without adding a runtime dependency to the app or functions.

Review the exact MP4, VTT and poster before publication: this path makes them public as-is. The uploader preserves their bytes; it does not regenerate the story, re-encode the video, validate its claims or repair caption timing. Stage exactly `bikeshed-explainer.mp4`, `bikeshed-explainer.vtt` and `poster.webp` in a local directory, then preview the operations with emulator-only placeholders:

```bash
node scripts/media.mjs setup --account you@example.com --project demo-bikeshed --media-bucket demo-bikeshed-media --origin https://example.com --dry-run
node scripts/media.mjs publish --account you@example.com --project demo-bikeshed --media-bucket demo-bikeshed-media --directory ./media-release --revision v1 --dry-run
```

Both previews are credential-free. For a real run, use the deployment's explicit account, project and media bucket, review the output, then remove `--dry-run`. Setup gives the separate bucket uniform access, public object reads and CORS for the exact landing-page origin and the project's two default Firebase hosts, which serve the same site. It must refuse to repurpose the content bucket; an organization policy that forbids public storage is an operator decision, not a reason to relax the private content policy.

Publishing writes the three objects under `landing/<revision>`, with their content types, immutable cache policy and SHA-256 metadata. A revision is one short token of letters, digits, underscores or hyphens. Existing objects are checked against the source bytes and expected metadata; identical uploads are a no-op, and a conflict is refused. Choose a new revision for any change. Retain old revisions while an old app build or browser can still reference them.

After publication, copy the emitted `VITE_LANDING_MEDIA_BASE_URL` into gitignored `app/.env.local`. It has the form `https://storage.googleapis.com/<media-bucket>/landing/<revision>` and names all three fixed files. Copy the corresponding updated configuration to the deploy secrets before the next build. Preflight rejects malformed URLs, credentials, queries, fragments, missing bucket configuration and a media bucket that differs from the URL or is the content bucket. Leave the variable empty to retain the written landing page without a player or media requests.

Before pointing production at a revision, verify the three live objects' checksums, content types, cache policy and cross-origin access; verify that a byte-range request seeks within the MP4. Then verify the deployed page on desktop and a phone: poster-only initial loading, user-started playback, captions, seek, fullscreen and a useful error state. Use a real iPhone for this: the iOS Simulator played a video that a device refused, and it reports captions as disabled even when they work. Local emulators cannot prove bucket IAM, production headers or browser cross-origin behavior.

To roll back, rebuild with the previous immutable base URL, or clear the variable to hide the player. Removing media or its bucket is a separate, explicitly reviewed cloud operation after checking references; document teardown never performs it. Public caches may retain already-served media after removal.

### Continuous deployment

`.github/workflows/deploy.yml` deploys production on every push to `main` that passes all three CI jobs and changes something production serves. A push to `develop` runs CI and stops there, until a staging project exists ([below](#staging-later)).

**Pushing `main` is deploying.** Nothing asks for approval in between, and CI is the only gate. The repository's credential boundary is the OIDC subject below, not a GitHub setting. A GitHub environment would add an approval step on GitHub's side, but a job that names one presents the subject `repo:<owner>/<repo>:environment:<name>` instead of `…:ref:refs/heads/main`. Bind that subject to the deployer and operations service accounts before the workflow names the environment, and remove the `ref` binding only after a green deploy.

**A push that changes nothing production serves stops after CI.** `tools/deploy-needed.mjs` compares the push with the last commit that deployed, and skips the deploy and its outcome report if every changed path is one production never serves: root Markdown, `docs/`, `claude-plugin/README.md`, `claude-plugin/skills/`, `.claude-plugin/`, `content/`, `cli/`, `e2e/`, `rules-tests/` and the GitHub issue and pull request templates. CI still runs, because the secret scan and the guards that read the spec cover those files. The agent guide and the skills still reach production, as the copies under `app/public/`, which are not on that list. The plugin's manifest isn't on it either, because the plugin zip packs it directly. A path nobody has classified deploys, and so does any failure to decide. The comparison is with the last deploy rather than the previous push because a failed, paused or replaced run leaves code behind, and a documentation push on top of it must not strand that code. `gh workflow run deploy.yml --ref main` always deploys.

The run logs are public in a public repository. Secrets are masked, and so is the direct Cloud Run host suffix the functions share: `firebase deploy` prints every HTTPS function's address, and only Hosting is meant to be the public face.

One run, in order:

| Step | Why there |
|---|---|
| Write `app/.env.local`, `functions/.env` and `config/deploy.json` from secrets, then build | The same files a hand deploy reads; `--project` stands in for `.firebaserc` |
| `tools/deploy-preflight.mjs` | Refuses a bundle built for another project or the emulators, a missing origin, an unstamped `app/dist`, functions told a different origin, and invalid or mismatched optional landing media. All of this happens before any credential exists |
| Functions, **by name**, with `--force` | First, as above. By name, so a function the release removed cannot abort a non-interactive deploy. `--force` because the change-log, account-move and GitHub sync triggers retry on failure, and the CLI refuses a function with a failure policy without it; by name, it deletes nothing |
| Firestore rules and indexes, Storage rules, RTDB rules if an instance exists | Before hosting, so no visitor loads an app newer than its rules |
| Hosting | |
| `--only functions --force` | Deletes the functions the release removed, once hosting has dropped their rewrites |
| Smoke test | The live index references this build's entry script, and `GET /unlock` answers `405` rather than the platform's HTML `403` |

A deploy is never cancelled halfway. Pushes queue, and a burst of them collapses to the newest. Every step is idempotent, so a run that failed partway is fixed by re-running it: `gh run rerun <id> --failed`.

**What it does not do:**
- Data migrations, such as `reconcile-visibility.mjs` above.
- The `allUsers` invoker repair under Domain Restricted Sharing ([§3b](#3b-what-setup-does-that-is-not-obvious)).
- Setting `RESEND_API_KEY`.
- `npm publish`.

**Pausing it.** Some migrations need a different order: the unlisted-documents one above puts the rules last. For those, set `gh variable set DEPLOY_PAUSED --body true` and CI keeps running while the deploy job is skipped. Deploy by hand, then run `gh variable delete DEPLOY_PAUSED`. A push made while paused is not deployed when you unpause, so deploy it with `gh workflow run deploy.yml --ref main`.

#### One-time setup

No key is created, so none can leak. The deployer service account trusts GitHub's OIDC token through Workload Identity Federation, and only from **one subject**: a workflow running on `refs/heads/main` of this repository. With no environment secrets on the free plan, that binding is what stops a workflow on another ref from deploying.

**Read the subject from GitHub; do not write it by hand.** A repository with immutable subject claims has ids in its prefix, `repo:<owner>@<owner-id>/<repo>@<repo-id>`, rather than `repo:<owner>/<repo>`. A binding written in the other form matches nothing, and the deploy then fails at authentication with an error that never names the subject. The pool admits one repository by its numeric id, which a rename or a transfer cannot reuse. Keep the braces in `${SUB}:ref`: in zsh, macOS's default shell, `$SUB:r` is a modifier, and the binding comes out ending in `…ef:refs/heads/main`.

```bash
P=your-firebase-project-id
N=$(gcloud projects describe $P --format='value(projectNumber)')
REPO=<owner>/<repo>
REPO_ID=$(gh api repos/$REPO --jq .id)
SUB=$(gh api repos/$REPO/actions/oidc/customization/sub --jq '.sub_claim_prefix // empty')
SUB=${SUB:-repo:$REPO}
DEPLOYER=deployer@$P.iam.gserviceaccount.com

gcloud services enable iamcredentials.googleapis.com sts.googleapis.com --project $P
gcloud iam workload-identity-pools create github --project $P --location global
gcloud iam workload-identity-pools providers create-oidc deploy --project $P --location global \
  --workload-identity-pool github --issuer-uri https://token.actions.githubusercontent.com \
  --attribute-mapping google.subject=assertion.sub,attribute.repository_id=assertion.repository_id \
  --attribute-condition "assertion.repository_id == '$REPO_ID'"
gcloud iam service-accounts create deployer --project $P --display-name "CI deployer"
gcloud iam service-accounts add-iam-policy-binding $DEPLOYER --project $P \
  --role roles/iam.workloadIdentityUser \
  --member "principal://iam.googleapis.com/projects/$N/locations/global/workloadIdentityPools/github/subject/${SUB}:ref:refs/heads/main"
gcloud services enable cloudscheduler.googleapis.com --project $P
for role in cloudfunctions.admin run.admin firebasehosting.admin firebaserules.admin \
    datastore.indexAdmin firebasedatabase.admin firebasestorage.viewer secretmanager.viewer \
    serviceusage.serviceUsageConsumer cloudscheduler.admin; do
  gcloud projects add-iam-policy-binding $P --member serviceAccount:$DEPLOYER --role roles/${role} --condition None
done
for sa in ${N}-compute@developer.gserviceaccount.com ${P}@appspot.gserviceaccount.com; do
  gcloud iam service-accounts add-iam-policy-binding ${sa} --project $P \
    --role roles/iam.serviceAccountUser --member serviceAccount:$DEPLOYER
done
DEFAULT_BUCKET=$(gcloud storage buckets list --project $P --format='value(name)' | grep -E '(firebasestorage[.]app|appspot[.]com)$')
gcloud storage buckets add-iam-policy-binding gs://${DEFAULT_BUCKET} \
  --member serviceAccount:$DEPLOYER --role roles/storage.bucketViewer
```

| Role | Scope | For |
|---|---|---|
| `cloudfunctions.admin` | project | Creating and updating functions |
| `run.admin` | project | Granting `allUsers` invoker on a newly created function |
| `firebasehosting.admin` | project | Hosting |
| `firebaserules.admin` | project | Firestore and Storage rules |
| `datastore.indexAdmin` | project | Firestore indexes. The API checks `datastore.schemas.*`, which this role holds |
| `firebasedatabase.admin` | project | RTDB rules, and listing instances to decide whether to deploy them |
| `firebasestorage.viewer` | project | Finding the default bucket the Storage rules belong to |
| `secretmanager.viewer` | project | `defineSecret`: a deploy checks that the secret has a version |
| `serviceusage.serviceUsageConsumer` | project | Calling those APIs on the project's quota |
| `cloudscheduler.admin` | project | Creating and updating the jobs that run `purgeExpiredTrash` once a day and `applyExpiries` once an hour: a scheduled function is a Cloud Scheduler job, which needs the Cloud Scheduler API enabled on the project too (ADR 0025) |
| `iam.serviceAccountUser` | the runtime account | Deploying functions that run as it |
| `iam.serviceAccountUser` | the App Engine default account | firebase-tools refuses every functions deploy without `actAs` on it, even though no function runs as it |
| `storage.bucketViewer` | the default bucket only | The Storage API reads the bucket as the caller. Without this it answers 404, and firebase-tools reports "Firebase Storage has not been set up" |

The last three were each found by a failed first deploy, and only the first of those failures named the permission it lacked. IAM is invisible locally. A missing role appears as a failing step, so grant the role, add it to this table, and re-run with `gh run rerun <id> --failed`.

The pipeline deploys Storage rules unconditionally, so a project must have Firebase Storage set up: a default bucket must exist. The rules deny everything, and the app never reads that bucket; document bytes live in the content bucket and go through `contentProxy`.

**Video and audio are the one exception to "every byte through the proxy".** Once `contentProxy` or `getDraft` has decided the caller may read, a file served as `video/*` or `audio/*` answers `302` to a V4 signed link for that one object, which lives ten minutes, because a player asks for byte ranges and Hosting cuts a function at 60 s (SPEC §24, [ADR 0037](../architecture/adr/0037-a-pages-files-sit-beside-it.md)). The link is signed through IAM signBlob as the runtime's own identity, with the token-creator role it already holds on itself for session cookies, so setup grants nothing new for it and the content bucket needs no CORS: a `<video>` element follows a redirect without one. Check it after a deploy with `curl -sI` on a member's video address: `302`, `cache-control: private, no-store`, and a `location` on `storage.googleapis.com`. A `500` there means the link could not be signed: check the token-creator row in the table above. The emulator cannot sign, so it streams video as before; locally a video plays but cannot be proven to seek.

Then the six repository secrets. They are secrets rather than variables so that the build log masks them, and these logs become public if the repository does. `app/.env.local` must be the production one: the preflight refuses an emulator config.

```bash
gh secret set PRODUCTION_FIREBASE_PROJECT --body "$P"
gh secret set PRODUCTION_WIF_PROVIDER --body "projects/$N/locations/global/workloadIdentityPools/github/providers/deploy"
gh secret set PRODUCTION_DEPLOY_SERVICE_ACCOUNT --body "$DEPLOYER"
gh secret set PRODUCTION_APP_ENV < app/.env.local
gh secret set PRODUCTION_FUNCTIONS_ENV < functions/.env
gh secret set PRODUCTION_DEPLOY_JSON < config/deploy.json
```

When one of those files changes, set its secret again. The pipeline reads only the secret, never your disk.

Three more are read by the `report` job in `deploy.yml` and by `operations.yml`: `PRODUCTION_OPS_SERVICE_ACCOUNT`, `PRODUCTION_PUBLIC_ORIGIN` and `PRODUCTION_INCIDENT_EMAIL`. [`monitoring.md`](monitoring.md) sets up the account they name. Without them a deploy still ships, but the `report` job fails on every push and the hourly audit fails too.

#### Staging, later

1. A second project brought up with `scripts/setup.mjs`.
2. The setup above run against it, with `refs/heads/develop` in the binding.
3. `STAGING_*` secrets.
4. A second job in `deploy.yml` that runs on `develop` and reads them.

---

## Revoking access, and the five minutes it takes

Making a document private again is immediate in Firestore — the `public/{docId}` projection is deleted in the same write — but **content already cached at the CDN can still be served for up to five minutes**.

That latency is the trade for caching public content at all, and it is stated here rather than discovered. If you need it gone now:

```bash
node scripts/set-access.mjs --doc <id> --list      # confirm who actually has it
firebase hosting:channel:delete <channel> --project <id>   # only if it is on a preview channel
```

For the primary channel there is no purge API. The reliable move is to withdraw the version with `delete-version.mjs`, which removes the bytes the cached URL points at, and accept that the cached copy expires on its own.

**The document page is in the same window.** A public or unlisted document's `/d/**` page carries its title and an excerpt in its head, cached `public, max-age` for the same five minutes as the content. So does its embed page, `/embed/**`, which names the current version: a document made private goes on showing on another site's page until the cached embed expires. Withdrawing a version does not purge it, and neither does making the document private: the cached shell can still say what the document was called until it expires on its own.

The same window applies after a **hosting deploy**. The cached page names the previous release's hashed assets. Firebase's documentation says a deploy clears cached content across the CDN; if function responses turn out not to be included, a CDN-cached shell can go on naming asset files the new release no longer serves for up to 300 s. A browser that already holds the page keeps it for at most 300 s either way, and a reload after that fetches a fresh one.

If the leak was an ACL mistake rather than a visibility one, no cache is involved: gated content was never cacheable, so removing the grant is immediate.

**To withdraw an unlisted link, rotate it.** Make the document private, then unlisted again: the new link is the only one that works, and every account that opened the old one loses the link grant it held, at once. There is no way to withdraw one account's grant alone. Content cached at the old key's URL is in the same five-minute window as everything else.

**A folder's link works the same way, plus the cascade.** Rotating a folder's link, making it private, or letting its date pass closes everything beneath it (SPEC §17 "A folder's reach"). Documents directly in the folder stop answering to the old key at once. A subfolder's documents follow when the cascade reaches that subfolder, usually within seconds, because each folder stores its ancestors' reach rather than walking them. The five-minute CDN window applies on top, to the content and to the folder's own `/folder/**` page. Before widening a folder, list what is beneath it: a document someone else filed there, or one private on its own, becomes readable through the folder's link too.

---

## Taking it down

```bash
node scripts/teardown.mjs --yes --account you@example.com --project <id> --dry-run
node scripts/teardown.mjs --yes --account you@example.com --project <id> --functions
```

Deletes `docs/**`, `forks/**`, `folders/**`, `teams/**`, `tokens/**`, `public/**` and `users/**`, empties the bucket's `docs/` prefix, and clears both RTDB paths; optionally the deployed functions. **Never deletes the project.** The separate public landing-media bucket is not part of document teardown; its removal is an independent operation described above.

**Teardown does not touch GitHub sync's leftovers.** It does not delete the three secrets, and it does not delete the App on GitHub, which is outside your project. It also does not clear the `githubConnections`, `githubPaths`, `githubKicks` or `githubLinks` collections; nothing writes the first three yet, and the last two empty themselves. If the deployment ever registered an App, do these by hand once teardown has finished and the project is not to be used again:

1. On GitHub, open the App's settings (Settings, Developer settings, GitHub Apps, your App, "Advanced") and delete the App. This also removes its installations and stops any delivery to this deployment.
2. Delete the three secrets, which removes every version. Do this only if nothing will deploy these functions to the project again: while the code declares them, every functions deploy fails without them.

   ```bash
   gcloud secrets delete GITHUB_APP_PRIVATE_KEY --project=<id>
   gcloud secrets delete GITHUB_WEBHOOK_SECRET --project=<id>
   gcloud secrets delete GITHUB_CLIENT_SECRET --project=<id>
   ```

3. Remove the `BIKESHED_GITHUB_*` lines from `functions/.env` and from `PRODUCTION_FUNCTIONS_ENV`.

To remove the feature but keep the deployment, set the switch to `off` instead ([above](#5-turn-it-off)), and delete the App on GitHub if you will never want it back. **Never delete the three secrets while the code declares them:** every functions deploy checks each one, so the next deploy would fail. Keep them as they are, or reset each to a single space, which reads as "no App registered": `printf ' ' | gcloud secrets versions add <NAME> --data-file=- --project=<id>`, after which older versions can be disabled as in [Rotate a secret](#6-rotate-a-secret).

The function list comes from `scripts/lib/endpoints.mjs`, the same table `firebase.json` and the dev proxy derive from, and a wiring test asserts all three agree — so a new endpoint cannot be added without teardown learning about it. The design this replaces deleted two functions by name, because it was written when there were two, and reported success.

---

## When something is wrong

| Symptom | Cause | Fix |
|---|---|---|
| Sign-in button does nothing | serving host not in Authorized domains | add it; the error is `auth/unauthorized-domain` in the console |
| GitHub sign-in yields no email | `user:email` scope not requested | add the scope in the provider config |
| "email not permitted by policy" | `config/access-policy.json` has an allowlist | edit it, `npm run build:policy`, redeploy rules **and** functions |
| Rules change had no effect | generated artifacts not rebuilt | `npm run check:policy` fails loudly; it is `pretest` and the first build step |
| Peer cursors missing | no Realtime Database | create one, or accept the no-op |
| No email arriving | no `RESEND_API_KEY` | set the secret, or accept the logged no-op |
| An agent's accept or `commit_draft` says it "could not tell whether anybody is editing", every time | the runtime account cannot read the Realtime Database, which those two check before writing a draft | presence works for people because browsers read it; grant the runtime account RTDB access (`roles/firebasedatabase.admin` on the project) and retry |
| A reader sees 404 on a document they were granted | membership not recomputed | `set-access.mjs --doc <id> --list` shows the effective members |
| Every unlisted document reads "Not here", even with its link | `unlockDoc` not invokable | `curl -si https://<deployment>/unlock` must answer 405; the invoker repair is under §3b |
| One unlisted link stopped working | the owner rotated it (private, then unlisted) | the new link is in the Share dialog; the old one is meant to be dead |
| A folder's link opens the folder page but a document under it says "Not here" | the document's own date passed less than an hour ago (it wins over any folder until the hourly job clears it), or it was moved out of the folder | check the document's date and folder; a folder's link never reaches a document filed elsewhere |
| A pasted folder link unfurls as the product, not the folder | Hosting predates the `/folder/**` rewrite, or the folder is private or its date passed | deploy Hosting; `curl -sI 'https://<deployment>/folder/<id>?k=<key>'` must show `public, max-age` |
| `npm run emulators` fails to bind | another process on 8088/5050 | change the port in `firebase.json`; everything reads it from there |
| The deploy fails at `purgeExpiredTrash` or `applyExpiries` with Cloud Scheduler disabled or `cloudscheduler.jobs.*` denied | the project lacks the Cloud Scheduler API, or the deployer its role | enable `cloudscheduler.googleapis.com` and grant the deployer `roles/cloudscheduler.admin` (Continuous deployment), then rerun the failed job |
| The Trash never empties: items stay past their "deleted forever on" day | the daily job is not running, or each run fails | Cloud Scheduler's job for `purgeexpiredtrash` shows its last run and result. A 401 or 403 there means the job's identity cannot invoke the function: grant that service account `roles/run.invoker` on the `purgeexpiredtrash` service. A run that ran logs `trash_purge` with its counts (monitoring.md) |
| A document stays frozen, owner-only, more than an hour after its date | the hourly job is not running, or each run fails | Cloud Scheduler's job for `applyexpiries` shows its last run and result. A 401 or 403 there means the job's identity cannot invoke the function: grant that service account `roles/run.invoker` on the `applyexpiries` service. A run that ran logs `expiry_applied` with its counts (monitoring.md); `more: true` hour after hour means it cannot keep up. Until it runs, the owner can clear or move the date to unfreeze the document at once |
| A film over 25 MB fails from the browser with "The upload of … stopped", every time, and the console shows a CORS refusal from `storage.googleapis.com` | the browser is on an address that is not one of the deployment's own (`BIKESHED_PUBLIC_ORIGIN`, `<project>.web.app`, `<project>.firebaseapp.com`), so the session named the configured origin instead, or Storage did not apply the session's origin | open the deployment at one of its own addresses, or set `BIKESHED_PUBLIC_ORIGIN` to the one people use; the CLI is unaffected, because it is not a browser. If Storage still refuses, the bucket needs CORS for that origin ([ADR 0038](../architecture/adr/0038-large-media-go-straight-to-storage.md), "What would change this") |
| A publish with a large film says the upload "is not there" or "is more than a day old" | the session was never finished, or the publish came over a day later | send it again; the browser and the CLI open a fresh session each run |
| `GET /github` says `{"available":false}` to a superadmin | `BIKESHED_GITHUB_SYNC` is unset or misspelt (both read as `off`), or was changed but not deployed; or the address in `BIKESHED_SUPERADMINS` is stale after an account move; or the App is not registered, or one of `BIKESHED_GITHUB_APP_ID`, `BIKESHED_GITHUB_CLIENT_ID` and `BIKESHED_GITHUB_APP_SLUG` is missing from the deployed environment | check the values in `functions/.env` and in `PRODUCTION_FUNCTIONS_ENV`, check the superadmin's current address is in `BIKESHED_SUPERADMINS`, register the App if it is not ([step 2](#2-register-the-app)), then deploy functions: all of them are read from the functions' environment |
| A functions deploy fails naming `GITHUB_APP_PRIVATE_KEY`, `GITHUB_WEBHOOK_SECRET` or `GITHUB_CLIENT_SECRET`, with "In non-interactive mode but have no value for the secret", "has no latest version" or a latest version in an illegal state | the release declares the secret and every functions deploy checks it, bound or not: it was never created on this deployment (neither `setup.mjs` nor the three `gcloud secrets create` lines ran before the deploy), or it was deleted, or its latest version was disabled or destroyed | create each missing one with its line in [step 1](#1-create-the-secrets-placeholders), or run `node scripts/setup.mjs --account <you> --project <id>`; for a bad latest version, add a new one with `gcloud secrets versions add`, holding the real value, or a single space if no App is registered; then deploy again |
| `/github` answers `403` with an HTML body | the `allUsers` invoker grant is missing for `github`, which a deploy under Domain Restricted Sharing cannot add | override the policy for the project and run the `github` line of the repair in §3b |
| `githubKicks` fills up | each change inside a synced folder writes one, and so does each pass that runs out of time; a kick expires after about a day | nothing: they are harmless. Each one runs `githubReconcile` once, so many at once mean many passes, of which one at a time works on a connection |
| Delete forever and Empty trash are missing from the Trash | email is off here: the code has to arrive | set `RESEND_API_KEY`; until then the Trash still empties itself after 30 days |

**Logs.** `firebase functions:log --project <id> --account you@example.com`. Presence, email and stats failures are logged and swallowed by design — they never fail the request that triggered them. Access control never is.
