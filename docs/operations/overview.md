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

**Step 5 also creates the GitHub App's three secrets**, `GITHUB_APP_PRIVATE_KEY`, `GITHUB_WEBHOOK_SECRET` and `GITHUB_CLIENT_SECRET`, each holding a single space, which reads as no value, so GitHub sync stays unconfigured until the real values are written ([ADR 0054](../architecture/adr/0054-a-folder-can-be-kept-in-step-with-github.md)). `github` binds all three and `githubReconcile` the private key, and every functions deploy, whichever functions it names, checks that each secret the code declares exists and has a version, bound or not; only the emulator skips the check. A deploy without a terminal, as CI's is, fails on a missing one, and Secret Manager refuses an empty value, so the placeholder is what lets a deployment that never registers an App keep deploying. Only `github-app.mjs`, or `gcloud secrets versions add` by hand, writes a real value; setup never overwrites one. Step 8's list includes the `github` function, which answers `/github`, GitHub's way back to `/github/callback` and its deliveries to `/github/webhook`, and so needs the same `allUsers` invoker grant as every other HTTP function. The two triggers that note a change inside a synced folder (`githubDocEvents`, `githubFolderWrites`) and the reconciler that acts on it (`githubReconcile`) stay private, like every trigger. See [Keeping folders in step with GitHub](#keeping-folders-in-step-with-github).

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

For `github` the symptom is GitHub sync looking switched off: no folder offers Connect to GitHub…, even to a superadmin, and every delivery GitHub sends fails. `curl -si https://<deployment>/github` answers `200` with `{"available":false,"web":"https://github.com"}` when the grant is in place, and a `403` with an HTML body from the platform when it is not.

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

**What exists today.** A folder's owner can connect folders to a path on a branch of a GitHub repository they can push to, see the connection, and pause, resume or remove it, all from the folder's menu. Whoever installs the App from GitHub's own page lands on `/welcome/github`, which says nothing syncs yet and takes them to a connected folder. Connecting marks the folder's tree in the background, and from then on each reconcile pass sends what the folder holds to the branch, as commits made by the App, with the people named in each commit's message by the name they chose in Bikeshed and never by an address. A file changed on GitHub is never written over; it is taken off the branch only for a document that left the folder, or one somebody else filed there that may not be in a public repository. What GitHub changed in a document both sides have comes home in the next pass, as the folder's owner: an edit becomes its next version, a rename or a move follows, and a deletion puts it in the Trash, unless the document has to wait, for someone in its editor or for any reason an update would be refused, and then it says so; a document changed on both sides is written over on neither, its copy going in a pull request from a branch of Bikeshed's into the connected branch, which a merge or a person's close settles as its next version; and a push that would remove many documents at once stops and asks. A document somebody else filed in a synced folder goes to GitHub only when that filing gave the folder's people access, and what GitHub does to it stays within what the folder's owner may do. Each synced item shows where it stands wherever it is listed and in the viewer, and a document that waits tells its owner and its editors why, and what to do. A file new on GitHub under a connected folder comes in as a document, a bundle, a folder, a template or a design, as the folder's owner, once the folder has taken GitHub's other changes, and a page that doesn't come in is listed with why; a folder that holds documents connects to a path that holds pages unless a path differs on the two sides, which connecting names, and the last step before Connect says what each folder will bring in, how many of its documents are the same on both sides, and how many it will send. A `.bikeshedignore` at the repository's root names what sync leaves alone both ways, and a pass tells GitHub how it took a push as a commit status, `bikeshed/sync`, whenever it has something certain to say, the connection isn't paused, and GitHub hasn't refused one within the hour. A synced folder reads as its repository does: its README shows below its list, each row shows its document's file name, which the document's editors change in Rename, a link between its pages opens the other page here, or the file on GitHub for whoever can read the mapped folder, a link to a heading by GitHub's anchor lands on that heading in a Markdown page, and the folder's header has Open on GitHub ↗ and a document's menu Open on GitHub ↗. Agents and the command line read where a synced item stands, as its members do: `get_document` gives a synced document's members its file name and its state with GitHub, and anyone else who can read it neither, `get_folder` gives a synced folder's members its repository, branch, state and what needs attention, a publish, fork, move or template copy says in `access.github` that the document goes to GitHub, naming the repository only to someone who can read the folder that syncs, and a move's dry run into a synced folder says whether the document would go to GitHub, a person's own included. An agent can rename a synced document's file with `rename_document`'s `fileName`, and the command line with `bikeshed rename <id> --file <name>`, as the document's editors can in Rename. Neither can connect a folder, pause, resume or disconnect its sync: those take a person on Bikeshed's own page, and an app's consent page says so to an account sync is on for. There is a switch, `BIKESHED_GITHUB_SYNC`, that is `off` unless you change it. While it is `off`, the default, nothing changes for anyone: `GET /github` answers "not available" to everybody, the webhook answers 404 and so does every op the app sends, a return from GitHub goes to the home page, the triggers return at once and read nothing, and no screen offers it. **One step cannot wait:** the three secrets must exist on every deployment before a release that contains this feature deploys, because every functions deploy checks them, used or not ([step 1](#1-create-the-secrets-placeholders)). Everything else below can wait until you want to use it.

**What it needs, and where each piece lives.**

| Piece | Where it lives | Written by |
|---|---|---|
| `BIKESHED_GITHUB_SYNC` | `functions/.env`, and CI's `PRODUCTION_FUNCTIONS_ENV` | you, by hand |
| `VITE_GITHUB_SYNC` | `app/.env.local`, and CI's `PRODUCTION_APP_ENV` | you, by hand, always to the value `BIKESHED_GITHUB_SYNC` has: it decides whether the app has the welcome page GitHub sends people to after an install |
| `BIKESHED_GITHUB_APP_ID`, `BIKESHED_GITHUB_CLIENT_ID`, `BIKESHED_GITHUB_APP_SLUG` | the same two places | you, from three lines `github-app.mjs` prints |
| `GITHUB_APP_PRIVATE_KEY`, `GITHUB_WEBHOOK_SECRET`, `GITHUB_CLIENT_SECRET` | Secret Manager, as Firebase secrets | `setup.mjs` creates each holding a single space; `github-app.mjs` writes the real values |

`github` binds the three secrets and `githubReconcile` the private key alone, and every functions deploy checks all three, bound or not, so they must exist before the first deploy of a release that declares them. The `BIKESHED_GITHUB_*` values name your App and are deployment facts: keep them in the gitignored files and in CI's secret, never in a tracked file. `docs/operations/config.md` lists every one.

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

**Then let the runtime account read them.** Every function runs as the runtime account, `<project-number>-compute@developer.gserviceaccount.com`, and a function can read a secret only once that account holds `roles/secretmanager.secretAccessor` on it. A deploy that finds the grant missing tries to make it, which a deploy run by a project owner, as `setup.mjs`'s is, can do. CI's deployer can only view secrets, `secretmanager.viewer` ([Continuous deployment](#one-time-setup)), so a deploy from CI that has to make the grant fails at Deploy functions, and `main` is left ahead of production. Make the grant once, by hand, as an owner of the project, before you push the release:

```bash
P=your-firebase-project-id
N=$(gcloud projects describe $P --format='value(projectNumber)')
for name in GITHUB_APP_PRIVATE_KEY GITHUB_WEBHOOK_SECRET GITHUB_CLIENT_SECRET; do
  gcloud secrets add-iam-policy-binding $name --project $P \
    --member serviceAccount:${N}-compute@developer.gserviceaccount.com \
    --role roles/secretmanager.secretAccessor
done
for name in GITHUB_APP_PRIVATE_KEY GITHUB_WEBHOOK_SECRET GITHUB_CLIENT_SECRET; do
  gcloud secrets get-iam-policy $name --project $P
done
```

Each policy must list `serviceAccount:<project-number>-compute@developer.gserviceaccount.com` under `roles/secretmanager.secretAccessor`. A grant already there is left as it is, so the lines are safe to run again. To check from the release you will push, run `firebase deploy --only functions --dry-run --project $P`: a line saying an account "will be granted access to secret" names a grant still missing, and with all three made there is none.

A single space reads as no value, the same convention as email's `RESEND_API_KEY`. While any of the three holds only that, sync is not configured: `GET /github` answers `{"available":false,"web":"https://github.com"}` to everyone, a superadmin included, the webhook answers 404, and without the private key the reconciler logs `[github] not configured` and changes nothing. Every functions deploy checks every secret the code declares, bound to a function or not: a deploy without a terminal fails on one that does not exist, a deploy at a terminal stops to ask for its value, and either fails when the latest version is missing, disabled or destroyed. Only the emulator skips the check. Secret Manager refuses an empty value, so the placeholder is what lets a deploy go through before any App exists. Re-running setup leaves a secret that already exists as it is.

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

- **Contents, pull requests and statuses: write. Metadata: read.** The App will commit to a branch, open and update pull requests, and report a status. It reads a repository's metadata because GitHub requires it. Conflicts, which use contents (write) for their `bikeshed/` branches and pull requests (write) and the `pull_request` event for their pull requests, came after the App was first registered, and need nothing new: all three were in the manifest from the start, so an App registered and installed before they shipped already has them, and nobody has to accept a new permission.
- **It never asks for `workflows` or `administration`.** Without `workflows` a synced document cannot change a repository's CI, and without `administration` it cannot change a repository's settings. If GitHub ever shows a permission prompt for either, something is wrong: stop.
- **Events:** `push`, `pull_request` and `repository`. GitHub sends every App the installation events whatever it subscribes to.
- **It requests the installer's own authorisation when the App is installed** (`request_oauth_on_install`), and sets no setup address. That is how connecting learns who the person is on GitHub and which repositories they can push to, without keeping a token of theirs.
- **It is private** (`public: false`): only the owner you registered it under can install it, so only that owner's repositories can be connected. That suits a deployment for one organisation. Add `--public` for one that is open to anybody, so that any account on GitHub can install it; the script says first that **a public App can't be made private again once another account has installed it**. An App registered private can be made public later ([step 4](#4-open-it-to-everyone)).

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

Registering the App changes nothing for anyone: the switch is still `off`, so nothing reads the secrets. GitHub starts sending deliveries as soon as anyone installs the App, and while the switch is `off` the webhook answers each with 404; the App's "Advanced" tab lists them as failed. That is expected and harmless: nothing is connected, and nothing needs them. A function reads a secret's new version only when it is redeployed, so the functions deploy in step 3 is also what picks up the values the script wrote.

**The two addresses GitHub calls** are in the manifest above, made from `--origin`: the webhook, `https://<deployment>/github/webhook`, where GitHub sends each delivery, and the callback, `https://<deployment>/github/callback`, where GitHub sends a person's browser back after they sign in or install the App. Bikeshed never tells GitHub where to come back to, so the callback registered in the App is the only one GitHub will use. Once the App exists, check them on GitHub: Settings, Developer settings, GitHub Apps, your App, then the General tab. "Callback URL", under "Identifying and authorizing users", must be the callback above, and "Webhook URL", under "Webhook", the webhook above, with "Active" ticked. If either names another address, correct it there and save; nothing on Bikeshed's side changes. *A UI step on GitHub: it is checked after the release.*

Whether the two addresses reach the `github` function can be checked from any machine. Once sync is on (step 3), they answer as below; this was run against a local e2e stack with the fake GitHub ([verification](../development/verification.md)), and the deployment's address is shown in place of the stack's:

```bash
curl -s -o /dev/null -w '%{http_code} %{redirect_url}\n' https://<deployment>/github/callback
curl -s -o /dev/null -w '%{http_code}\n' -X POST -H 'content-type: application/json' -d '{}' https://<deployment>/github/webhook
```

```
302 https://<deployment>/
401
```

The callback sends a browser with no flow to the home page. The webhook's 401 is an unsigned delivery refused, which means sync is configured and the function is reached. Before that, and whenever sync is not configured, with the switch `off`, an App value missing or a secret still a single space, the webhook answers 404 instead, with an empty body. A `403` with an HTML body, from either, is the platform refusing before the function runs: the invoker grant in §3b.

**Give the App its logo and its description.** A manifest can't carry a logo, so GitHub gives a new App a generated pattern. That pattern is then the face of every commit, pull request and commit status the App sends, because a commit sync sends names no author and GitHub puts it down to the App. On the same General tab, under "Display information", upload [`docs/assets/github-app/logo.png`](../assets/github-app/logo.png), and set "Badge background color" to `#ffffff`, the logo's own white, so the round badge GitHub sets it in shows no edge. `logo.svg` beside it is the source, and says why it is cut the way it is and how to render the PNG again. Then, under "Basic information", paste [`docs/assets/github-app/description.md`](../assets/github-app/description.md) into "Description", which GitHub shows to the App's users and renders as Markdown. It says what the App asks for and why, and how it behaves. Its two links name bikeshed.now, so change them to your deployment's address first. Nothing else changes. *A UI step on GitHub: it is checked after the release.*

#### 3. Turn it on for superadmins

Set the switch in `functions/.env` and in `PRODUCTION_FUNCTIONS_ENV`:

```
BIKESHED_GITHUB_SYNC=superadmins
```

and the app's in `app/.env.local` and in `PRODUCTION_APP_ENV`, which builds in the welcome page, `/welcome/github`, where GitHub sends whoever installs the App from its own page:

```
VITE_GITHUB_SYNC=superadmins
```

Under `superadmins` the welcome tells anyone signed out that sync isn't open yet, with a quiet way in for a superadmin. Each secret is replaced whole by `gh secret set`, so compare the setting names before and after.

`superadmins` means the addresses listed in `BIKESHED_SUPERADMINS`, the same list that may trust a document for everyone. **Check that list first**, because it decides who sees the feature: it must hold the current address of each person you mean, and after an account move (a person whose Google address was renamed) it may still hold the old one. Values are trimmed and lower-cased, so `Superadmins` works; anything the code does not recognise, including a typo, is read as `off`.

Both values are read from the functions' environment, so changing either takes a functions deploy (see [Upgrading](#upgrading) for the commands), and a hosting deploy as well if the release that brought this feature is not yet live, because the `/github` address is a Hosting rewrite. Set `BIKESHED_SUPERADMINS` the same way: it is a comma-separated list of addresses in `functions/.env` and in CI's `PRODUCTION_FUNCTIONS_ENV`. Then check it, signed in to the deployment in a browser as a superadmin, by opening `https://<deployment>/github` in a tab:

```
{"available":true,"web":"https://github.com"}
```

`web` is GitHub's own address on every deployment, for everyone, whatever the switch says; the app links there. `available` reads `true` only once the App is registered (step 2), its three `BIKESHED_GITHUB_*` values are in the deployed functions' environment, and the functions were deployed after its secrets were written: until then the address answers `{"available":false,"web":"https://github.com"}` to everybody, a superadmin included, because `available` means "this deployment can connect". Signed in as anyone else, or signed out, it must read `{"available":false,"web":"https://github.com"}`. Check both, because the second is the one that protects everyone else. The answer is per caller and is never cached. If a superadmin reads `false`, see "When something is wrong" below.

A `POST` to the same address is for Bikeshed's own page alone. It takes the account's ID token, sent from the page, never a personal access token or the session cookie. From anywhere else, `curl` included, it answers 403 whatever it carries; run here against a local stack, with a stand-in for a token:

```bash
curl -s -w ' %{http_code}\n' -X POST -H 'authorization: Bearer not-an-id-token' https://<deployment>/github
```

```
{"error":"This request has to come from Bikeshed's own page."} 403
```

From the page, a caller who may not use sync gets a bare 404.

Now a superadmin finds **Connect to GitHub…** in the menu of each folder they own, and nobody else does. Prove a connection end to end before anyone relies on it, on a private repository made for the purpose. *Every step below needs the real App and a real repository, so this walk is checked after the release; the e2e specs `a43-github-connect`, `a44-github-outbound` and `a47-github-inbound` run the same flow against a fake GitHub ([verification](../development/verification.md)).*

1. On GitHub, under the account or organisation the App is registered to, make a private repository, `bikeshed-sync-check` for instance. GitHub's "Add a README" puts `README.md` at its root, which connecting the root would bring in beside the folder's own documents, so you will connect a path inside it that does not exist yet, such as `bikeshed-check`, and the check keeps to a folder of its own.
2. In Bikeshed, signed in as a superadmin, make a folder for the check and publish one document into it.
3. Open the folder's menu, choose **Connect to GitHub…**, then **Continue on GitHub**. GitHub asks you to authorise the App the first time, and brings you back to the folder.
4. Choose the repository. If the window says "Bikeshed can't see any of your repositories yet", press **Choose repositories on GitHub**; if others are listed and this one isn't, press **Give Bikeshed access to more repositories**. Either opens GitHub in a tab of its own: install the App on the repository there, save, come back and press **Check again**. The branch is the repository's default, `main`. Under the folder's place in the repository choose **New folder…**, name it `bikeshed-check`, press **Use this folder**, then **Next**, read who can read each side and press **Next**, then **Connect**. If `main` has protection rules, the last step says so: let the App bypass them on GitHub first, or the first push is refused and the connection pauses `protected` ([step 8](#8-when-a-connection-goes-wrong)).
5. The dialog reads "Connecting … on main…", then, once the reconciler has marked the tree, "*folder* is connected to *owner*/bikeshed-sync-check on main." The folder's menu item now reads **GitHub…**, and lists the folder as Connected, with an On GitHub link to `bikeshed-check` on `main`.
6. On GitHub, `main` gains one commit, made by the App and marked Verified, with no author of its own. Its subject is `Add bikeshed-check/<file name>`, with `docs: ` in front only if most of the branch's recent subjects are conventional, and its message has a line naming the document and you, by the name you chose in Bikeshed and never your address. The file's name was made from the document's title, and a later title or address change never renames it.
7. Publish a new version of the document: one more commit changes that file alone. Then edit the file on GitHub: its push starts a pass, and the document gets a new version with GitHub's bytes, made in your name on GitHub's behalf. Details lists it with the GitHub badge, titled "GitHub, pushed by @*login* (*sha*)", and links its commit on GitHub; no commit goes back. Now edit the document in Bikeshed and leave the editor keeping the draft, then edit the file on GitHub again: neither change is written over the other. Bikeshed opens a pull request into `main`, "Bikeshed's copy of *file name*", from a branch `bikeshed/`*file name without its extension*, labelled `bikeshed` and asking for your review, whose body says what merging and closing each keep and that closing drops the edits not yet published that it carries; its one commit holds your draft. The document wears ⑂ and the pull request's number, its banner offers **Open pull request #***n*, and its record in the Firestore console holds `sync.state` `conflict`, `sync.reason` `changed-on-github` and `sync.pr`. Close the pull request on GitHub: its delivery starts a pass, the document's next version is GitHub's file, made in your name on GitHub's behalf, the draft is gone, the branch is deleted, and the ⑂ goes. Merging it instead makes the merged file the next version.
8. Add a page on GitHub, `bikeshed-check/arrived.md`: its push starts a pass, and a document named `arrived.md` comes into the folder, made in your name on GitHub's behalf, which Recent marks "New from GitHub" until you read it; no commit goes back. On GitHub, that push's commit shows a status, `bikeshed/sync`, "Synced with Bikeshed", whose Details link opens the folder in Bikeshed.
9. The push you made on GitHub was a delivery too, and so was the close: in the App's settings, the Advanced tab's "Recent Deliveries" shows the `push` and the `pull_request` each answered `202`. A `401` or `404` there is in the table under [step 8](#8-when-a-connection-goes-wrong).
10. In **GitHub…**, press **Disconnect…**, then **Disconnect**. The button reads **Disconnecting…** until the reconciler has unmarked the tree; then the window says "*folder* is disconnected", and the menu item reads **Connect to GitHub…** again. Nothing changes in the repository: what was sent stays. Delete the repository if you like.
11. To check a new repository too, connect the folder again with **Create a new one**: make the repository on GitHub's page, which opens with its name filled in, leave it empty, give Bikeshed access to it, and press **I've done this**. It is chosen, with **Whole repository** as the folder's place. Connecting makes its first commit, "Start the repository", which holds only `.gitkeep`, and the next adds the document at the root.

#### 4. Open it to everyone

First publish the two GitHub sync guides, then republish `docs` and `docs-developers`, as [the guides' section](#the-guides-at-docs-and-docsdevelopers) says: the release that opens sync links to them. Then set `BIKESHED_GITHUB_SYNC=everyone` and `VITE_GITHUB_SYNC=everyone`, each where step 3 set it, and deploy both in one release, so the app and its landing page open together. Every signed-in person then reads `{"available":true,"web":"https://github.com"}`; a signed-out caller still reads `false`. Keep it at `superadmins` until a superadmin has walked step 3 against a real repository and checked what [step 9](#9-checked-after-the-release) lists, its release gate above all.

`everyone` opens Bikeshed's side, not GitHub's. A private App, which is what the script registers unless asked otherwise, installs only on the account or organisation that owns it, so people can connect only that owner's repositories. For a deployment of one organisation that is what you want, and there is nothing more to do ([ADR 0054](../architecture/adr/0054-a-folder-can-be-kept-in-step-with-github.md)).

For a deployment anybody can sign up to, make the App public **before** you set `everyone`, or people meet a dialog that can see none of their repositories: on GitHub, the App's owner's Settings, Developer settings, GitHub Apps, your App, Advanced, **Make public**. Two things come with it. It can't be undone once another account has installed the App. And GitHub then sends your webhook the pushes of every repository it is installed on, connected or not; one that isn't connected costs a request and one Firestore read, and nothing of it is kept.

#### 5. Turn it off

Set `BIKESHED_GITHUB_SYNC=off` (or remove the line) in `functions/.env` and `PRODUCTION_FUNCTIONS_ENV`, and `VITE_GITHUB_SYNC=off` in `app/.env.local` and `PRODUCTION_APP_ENV`, and deploy both; the welcome page then goes, and its address goes home. The address answers `false` to everybody, the webhook answers 404 and so does every op the app sends, a return from GitHub goes to the home page, and the triggers return at once. Nothing new writes a kick, so no new reconcile pass starts. A pass already running pauses its connection with `flag-off` when it next loops; one that runs out of time first still writes its continuation kick, and the pass that kick starts pauses the connection. **Nothing is deleted:** the collections, the markers on folders and documents, the App on GitHub and the secrets all stay, so turning it back on resumes where it was. A connection paused with `flag-off` carries on at the next pass something starts ([step 8](#8-when-a-connection-goes-wrong) says what does). To remove the feature for good, see "Taking it down".

**Narrowing it is not turning it off.** If something is wrong once everyone can connect, set `off`, not `superadmins`. Going from `everyone` back to `superadmins` strands what other owners connected: at its next pass, each mapping whose owner the switch no longer lets in pauses with `owner`. Those owners are then answered 404 by every op, as anyone the switch leaves out is, nobody else can remove their mappings, and their claims keep holding their paths on the branch. Widen the switch again and the next pass clears those pauses, which **Sync now** starts. To free their paths for good, have those owners remove their mappings before you narrow it.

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

Then deploy functions ([Upgrading](#upgrading)): a function picks up a new secret version only when it is redeployed, and `github` binds all three, `githubReconcile` the private key. `gcloud secrets versions list GITHUB_WEBHOOK_SECRET --project=<id>` shows the versions, and `gcloud secrets versions disable <version> --secret=<NAME> --project=<id>` retires an old one once the new one is live. Never disable the latest version: every functions deploy checks it, and fails on a disabled one. Only the webhook secret leaves a gap: a delivery that arrives between the change on GitHub and the deploy fails its signature check with 401, and can be redelivered from the App's "Advanced" tab afterwards. The old private key and client secret keep working until you delete them, after the deploy. Email's `RESEND_API_KEY` is rotated the same way, with `firebase functions:secrets:set RESEND_API_KEY` and a deploy, and `githubFolderWrites` binds it as well as the functions that send mail, to tell a folder's owner when Bikeshed pauses its sync: a disabled or destroyed latest version of it stops that trigger too, and with it the kicks every change to a synced folder makes, not only email.

#### 7. What the automatic deletions remove

Four collections hold records that are meant to be short-lived, and Firestore deletes them itself through a TTL policy on their `expireAt` field, which `firestore.indexes.json` declares and `setup.mjs` deploys (step 4):

- `githubKicks`: a note that a connection needs a reconcile pass, written by the two triggers when something changes inside a synced tree, by the webhook, by connecting, by the ops, by a pass that runs out of time, by opening a synced document, at most one a minute for each connection, and by a change to where a document syncs from or whether one somebody filed in a synced folder may be in a public repository. Each lasts about a day. They are harmless if they pile up, and expiry is the only thing that removes them.
- `githubLinks`: a connect flow in progress, written when someone starts connecting a folder and deleted when they connect it. One abandoned part way can no longer be used after thirty minutes, and expiry removes it later.
- `blobs`, beneath each connection: a file uploaded to GitHub for a commit that has not landed yet, so the next pass names it instead of uploading it again. Each is deleted when its commit lands; one whose commit never landed is no longer trusted after a day, and expiry removes it later.
- `hashes`, beneath each connection: the name git gives a file's bytes, worked out once so no pass reads the file again for it. Each lasts a week; by then the document's own record holds it, or the next pass works it out again.

Firestore's deletion runs on its own schedule, typically within a day or so of the expiry, so a record may outlive its `expireAt` a while. No other record expires. A connection, its mappings, the record of what each document last agreed with GitHub and its paths stay until the folder's owner or the person who connected it removes it or disconnects, or the folder is deleted forever, and the reconciler then deletes them. To see the policies, and that each is `ACTIVE`:

```bash
gcloud firestore fields ttls list --project=<id>
```

Expect one row for each collection group, `githubKicks`, `githubLinks`, `blobs` and `hashes`: the row's name ends in `collectionGroups/githubKicks/fields/expireAt` (or the other three's names) and its TTL state reads `ACTIVE`, alongside any rows the deployment already had. A policy is on a collection group, so the `blobs` and `hashes` rows cover every connection's. *Checked after the release ([step 9](#9-checked-after-the-release)).* A row missing means the indexes were not deployed (setup step 4, or `firebase deploy --only firestore:indexes`). A policy still `CREATING` after you deploy indexes is normal for a few minutes.

#### 8. When a connection goes wrong

A reconcile pass runs only when something asks for one. These do: a change inside a connected folder, its owner changing included, a push to the branch, a pull request of Bikeshed's closed or reopened on GitHub, a change on GitHub to the App's installation or to the repository, installing the App on the repository again, connecting another folder to the same branch, opening a synced document, which asks at most once a minute for each connection, a change to who may read a document somebody filed in a synced folder or to where it syncs from, and Sync now, Remove, Disconnect, Resume of a pause the person made themselves, Put them in the Trash and Put them back on GitHub. Every pause the reconciler made clears by itself at the first pass after its cause has gone, except that a pause sending made tries again only once its wait has passed, whatever starts a pass: ten minutes for `protected`, `write-refused` and `read-refused`, an hour for `tree-too-large`, and none for `branch-gone` and `ignore-too-large`, which every pass reads again. `path-gone` clears once the folder is back on the branch, or by Put them back on GitHub, and `deletes`, the breaker's question, only by one of its two answers. A paused folder's row in **GitHub…** says what to fix and offers **Sync now**, which starts that pass and tries again at once, so after a fix nobody has to wait for something else to start one. A folder still at Connecting offers **Sync now** too, which starts a pass that carries on marking it. When Bikeshed pauses a folder, its owner is emailed, "Syncing <folder> with GitHub is paused", with the pause's words and a link to the folder: at most once a day for each folder, so a pause that clears and comes back every ten minutes is one message a day; never for a pause a person made, Pause or the Trash, nor for the flag turned off; and never to the person who connected it unless they own the folder. Where email is off nobody is told, and the chips are the only sign. Each folder's state is on its chips wherever it is listed, and in **GitHub…**, in its menu for the folder's owner, who manages its sync whoever connected it; the person who connected it manages it too while they can still read the folder. The log lines below are the `github` and `githubreconcile` services' in Cloud Logging, read as [monitoring](monitoring.md#github-syncs-function-and-triggers) says. Every row here needs a real App, so the table is checked after the release; the refusals and pauses the e2e specs reach are checked locally ([verification](../development/verification.md)).

**What a pause looks like, and where.** A paused folder wears a Paused chip wherever its root is in a person's list: on the root's card or row in its parent, in its header when it is open, and on every document and folder beneath it, in the lists and in the viewer's toolbar, for everyone who can read them. Tapped, or hovered, it says the pause and what to put right, in the words the rows below quote, but without "then choose Sync now". The folder's owner opens **GitHub…** from its menu for the same words with **Sync now** beside them, and "then choose Sync now" in them, or, for a pause a person made, "Paused. Resume it to carry on." with **Resume**. A Resume that meets a pause the reconciler made meanwhile, the connection's for instance, is refused, and the dialog says that pause's words instead. A mapped folder in the Trash says on its row there "Its sync with GitHub is paused while it's in the Trash.", and each item that went to the Trash with it "It stays on GitHub while <folder> is in the Trash."; an item put in the Trash while its folder's sync is paused says it stays on GitHub while that folder isn't syncing. Only an item trashed while its folder syncs says it was removed from GitHub. Connecting and Disconnecting show the same way, as chips of those names.

**What a waiting document looks like, and where.** A document that is held, refused or partly sent wears Waiting, Refused or Partly sent wherever it is listed and in the viewer, and its sentence says what is wrong, a credential's without naming the file, which every member would see; opened by its owner or an editor, it also has a banner that says what is wrong and then what to do, with **Open on GitHub ↗** when the change is on GitHub's side. Its folder, and each folder above it up to the mapped one, says how many beneath it need attention, "2 need attention". Inside a synced folder a document that is fine wears no chip, so only these stand out; Recent and Shared with me mark every synced document, GitHub once that very version is there. In a synced folder's own list, a document somebody else filed there that isn't on GitHub through it wears Not on GitHub, with why: it is on GitHub through another folder, or it was added without giving that folder's people access. In **GitHub…**, under each folder, the owner sees up to 50 of them by their path on the branch with what is wrong, naming the file or folder at fault, then "and <n> more". The records say the same: a document's `sync.state` (`synced`, `held`, `refused`, `partial` or `conflict`), with `sync.reason`, `sync.path`, its place on the branch, `sync.detail`, the paths its reason names, and `sync.version`, the version GitHub holds; the mapping's record beneath the connection lists up to 50 in `attention`, each with its document's `detail`, and counts them all in `rollup`, which the root folder's `sync.attention` copies. Read them in the Firebase console's Firestore page, under `docs`, `folders` and `githubConnections`.

**What a document changed on both sides looks like, and where its pull request is.** A document changed in Bikeshed, by a new version or a saved draft, and on GitHub, by an edit, an added file or a rename, or a document never sent whose path GitHub already holds, is a conflict (SPEC §27 "Conflicts"). Nothing of it is written to the connected branch. Its copy goes in a pull request into that branch, from a branch of Bikeshed's named `bikeshed/` and the document's file name without its extension, with `-2`, `-3` and so on up to `-20` when that name is in use, titled "Bikeshed's copy of *file name*", with `docs: ` in front where the branch's subjects are conventional. Each pull request is labelled `bikeshed` and asks for the review of the person who connected the folder. **No new App permission is needed:** its branch uses contents (write) and its pull request pull requests (write), and both, with the `pull_request` event, were in the App's manifest from the start ([step 2](#2-register-the-app)). To find a conflict's pull request:

- in Bikeshed, the document wears ⑂ and the pull request's number, "#12", wherever it is listed, inside a synced folder too; its owner and editors get a banner with **Open pull request #12**, then **Open on GitHub ↗** to GitHub's copy of the file; and **GitHub…** lists it under its folder with the pull request's link;
- on GitHub, the repository's pull requests with the label `bikeshed`, `is:pr is:open label:bikeshed`, or a head branch starting `bikeshed/`;
- in the records, the document's `sync.pr`, and the item record's `pr` beneath the connection, `pr.number` and `pr.branch`.

Merging it makes the merged file the document's next version; closing it, as a person, makes GitHub's file the next version and drops the draft it carried. A new version made in Bikeshed while it is open is one more commit on its branch, never forced. **What Bikeshed closes, and why.** Bikeshed closes its own pull request, with a comment saying why, and deletes its branch, only when its document no longer needs it: the document went to the Trash, or stopped syncing, withheld from a public or internal repository, refused, left alone by `.bikeshedignore`, moved out of the folder or deleted for good; or the folder's sync was removed, or disconnected, which closes every one of its pull requests first. A paused folder's pull requests are left open. After a merge or a person's close settles, Bikeshed deletes the branch. It leaves a branch whose head is a commit somebody else pushed since Bikeshed's last commit there, but for a merged one whose head is still the one GitHub merged, which it deletes as GitHub's own Delete branch would; one it carried a newer copy onto after a person's commits is deleted, their commits staying reachable through the pull request. A pull request someone retargets to another branch and merges or closes there changes nothing in Bikeshed, as a bot's close doesn't, and a new one opens while the document is still changed on both sides. The version a merge or a close makes reads "GitHub, merged by @*login* (*sha*)" or "GitHub, closed by @*login* (*sha*)" in Details, or "GitHub (*sha*)" when the `pull_request` delivery never arrived. It never closes a pull request a person already closed. A bot's close, a stale-pull-request bot's say, changes nothing in Bikeshed: the old pull request stays closed, its branch is deleted, and a new one opens. A close whose delivery never arrived counts as a person's once two minutes have passed, at the next pass anything starts.

| Symptom | Cause | Fix |
|---|---|---|
| After signing in to GitHub, the dialog says "Bikeshed can't see any of your repositories yet", or "Bikeshed can't see *owner*/*name* yet", or the repository is missing from its list | the App is not installed on that repository; or the person cannot push to it, since only repositories GitHub lets them write to are listed; or, where the App is private, it belongs to an account or organisation other than the App's owner | press **Choose repositories on GitHub**, or **Give Bikeshed access to more repositories**, which opens the App's install page in a new tab, add the repository, come back and press **Check again**; or ask the repository's admin for write access. Another owner's repository can be connected only if the App is public ([step 4](#4-open-it-to-everyone)) |
| After signing in to GitHub, the dialog says "Only the first 1,000 repositories in each account or organisation are listed", and the repository isn't among them | the App is installed on more than 1,000 of one account's or organisation's repositories, typically on all of a large organisation's; Bikeshed reads GitHub's list 100 at a time, for ten pages at most. **Give Bikeshed access to more repositories** cannot help, because the App is already installed there | an owner of the organisation changes the App's repository access on GitHub to only the repositories that will be connected, or to fewer than 1,000; then the person starts again from the folder |
| Back from GitHub, the dialog says "GitHub didn't connect this folder: the sign-in was cancelled, or GitHub said no." | the person cancelled on GitHub, or GitHub sent no code | start again from the folder |
| Back from GitHub, the dialog says "That connection to GitHub has run out, or was already used. Start again from the folder." | over thirty minutes since the start; the same return reached twice, by a reload, Back or another tab, which exchanges nothing the second time; or the return reached a browser signed in to another Bikeshed account than the one that started, such as a different browser or profile | start again from the folder, in the same browser, signed in as the folder's owner |
| Back from GitHub, the dialog says "GitHub didn't confirm your account. Start again from the folder." | the log says which. `[github] finish failed: GitHub refused the code: incorrect_client_credentials` is `GITHUB_CLIENT_SECRET` not being the App's client secret, having changed on one side only or not been deployed since. `GitHub refused the code: bad_verification_code` is a code already spent or too old. `GitHub answered 5xx (transient)` or `GitHub answered 0 (transient)` is GitHub not answering | for `incorrect_client_credentials`, compare the client secret on the App's settings page with Secret Manager, deploy functions after changing it, and start again; for `bad_verification_code`, start again from the folder; for a transient answer, start again later |
| A return from GitHub lands on the home page, or on the folder with no dialog | the flow it names is gone or more than thirty minutes old; or sync is not configured, when every return goes home; or, on the folder, sync is not on for the account signed in there, so the page drops the return without a word | start again from the folder; if every return goes home, check that `GET /github` reads `{"available":true,"web":"https://github.com"}` for a superadmin ([step 3](#3-turn-it-on-for-superadmins)); if it lands on the folder, check the same for the account signed in there |
| Connecting says "GitHub didn't answer. Try again in a moment.", and the log says `[github] connect failed: GitHub answered 401` | GitHub refused the App's own credential: `GITHUB_APP_PRIVATE_KEY` or `BIKESHED_GITHUB_APP_ID` is wrong, or that key was deleted on GitHub | put the App's current private key in the secret and its id in the environment, deploy functions, and connect again |
| Connecting says "Bikeshed's GitHub App can't reach … any more." | GitHub refused an installation token for the repository: the App was removed from it after the person signed in | install the App on the repository again, and start again from the folder |
| Connecting says "*path* is in *folder* and on *branch*, and they differ. …", or "*path* and *k* more are in *folder* and on *branch*, and they differ. …" | a document in the folder, at home there or filed there, would go to a path the branch has with other bytes, as a link or a submodule, or with a file more in its directory; connecting compares the two and never starts with a conflict. What is in the Trash doesn't count, nor what `.bikeshedignore` leaves alone | make the two the same on either side, rename one of them, or connect an empty folder: **New folder** in the dialog's folder list makes one, named after the path |
| Connecting says "*mine* in *folder* and *theirs* on *branch* differ only in letter case. …", or "*path* is a folder on one side and a document on the other. …" | a document or folder of the folder's would go to a path the branch spells only in another letter case or Unicode form, or a file of a document's directory is there in another letter case too, or the branch has a file where the folder has a folder, or the other way round, or a document that goes to GitHub as a directory meets a page there it doesn't write, in a folder of pages or another kind of bundle | rename one of them, in Bikeshed or on GitHub |
| Connecting says "*folder* and *path* on *branch* share too many pages to compare while connecting. …" | more than 100 documents would go to paths the branch has, each counted before its files are listed whether or not it is then compared, or more than 50 MiB of their bytes would have to be read to compare them, counted across every folder the one connect maps, more than a connect can do before Hosting cuts it at 60 seconds | connect an empty folder, connect the folders one at a time, or move some documents out of the folder first |
| Connecting says "*folder* holds too many documents to compare with *path* on *branch* while connecting, counting those in the Trash. …" | the folder's tree holds more than 2,000 documents, at home in it or filed there, the Trash's included, a document filed in several of its folders counting once for each, which connecting would have to list before it compares anything, more than it can be sure of doing before Hosting cuts it at 60 seconds | connect an empty folder and move the documents into it once it syncs, or move some documents out first, emptying the Trash of the folder's own too |
| Connecting says "Checking these folders against GitHub takes too long. Connect fewer at a time, or connect an empty folder.", or the preview says it for some of its rows | connecting, and its preview, has 40 seconds from its start across every folder the request maps, and these folders, compared with the branch one after another, took longer: many large folders at once, or slow reads. The preview says it for every folder it didn't reach, with no counts. Nothing was written | connect the folders a few at a time, or connect an empty folder |
| Connecting says "*Docs* on *branch* has pages too, and a Mac or Windows clone sees it as the same folder as *docs*. …" | the repository holds pages under two spellings of one path, which a pass would read as two folders and a clone on macOS or Windows as one | rename one of them on GitHub, or connect the other spelling |
| `githubReconcile` logs `[github] not configured` | a kick arrived while the reconciler has no private key or no App id, typically because the App's values were taken out while folders were still connected; nothing is changed | store them again (step 2) and deploy functions, or, to retire the feature, turn the switch `off`, which stops the kicks |
| Paused, `flag-off`: "GitHub sync was turned off on this Bikeshed." | a pass ran while `BIKESHED_GITHUB_SYNC` was `off` | turn it back on and deploy functions; then **Sync now** in the folder's **GitHub…** starts the pass that clears it, as does any change in the folder |
| Paused, `app-removed`: "Bikeshed's GitHub App can't reach … any more" | GitHub refuses the App an installation token for the repository, and names no other installation that holds it: the installation was suspended or uninstalled, or the App's private key no longer works, which pauses each connection at its next pass | install the App on the repository again, or unsuspend the installation, on GitHub: its event starts a pass, which finds the installation that holds the repository now, new id and all, and clears it. Or fix the key as in the 401 row above, then **Sync now**. A repository renamed while the App was uninstalled is not found by its old name: the folder's owner removes its sync and connects it again |
| Paused, `repo-gone`: "… was deleted, or Bikeshed's GitHub App can't see it any more." | the repository was deleted, or taken out of the App's installation | add it back to the installation on GitHub, whose event starts a pass that clears it; for a deleted repository that GitHub restores, **Sync now**. Otherwise the folder's owner removes it |
| Paused, `archived` | the repository is archived on GitHub | unarchive it; GitHub's event starts a pass that clears it |
| Paused, `visibility`: the repository "can be read by more people on GitHub than" the folder | the repository is public or internal, and the folder is not public, found at the start of a pass, as sending gathered the folder, or just before a commit would have been made or moved the branch, when the log says `[github] outbound held: <connection> visibility`; no commit was made for it, and the branch did not move | make the folder public in its Share dialog, which starts a pass, or make the repository private on GitHub, whose event does |
| Paused, `protected`: "GitHub refused Bikeshed's push to *branch*. Let Bikeshed's App bypass the branch's rules, or connect another branch." | GitHub refused to move the branch to Bikeshed's commit and the branch did not move: a protection rule or a ruleset keeps the App from pushing, or a 403 with neither `retry-after` nor `x-ratelimit-remaining: 0` whose words don't say "secondary rate limit" reads as a refusal; one whose words do is a wait of a minute (the rate-limit row below). The log says `[github] outbound refused: <connection> protected` | on GitHub, let the App bypass the branch's protection or ruleset, or connect another branch; then **Sync now**, or wait, since a kick tries again at most every ten minutes. It clears when a push lands |
| Paused, `write-refused`: "GitHub refused Bikeshed's write to *repository*. Check that Bikeshed's App can still write to it, then choose Sync now." | GitHub refused a blob, a tree or a commit with a lasting answer: the App lost write access to the repository's contents, or GitHub refused what was sent; a 403 with neither `retry-after` nor `x-ratelimit-remaining: 0` reads as one too unless its words say "secondary rate limit", which makes it a wait of a minute, while a 429 is always retried. The same 403 on the branch update reads as `protected`, and on a read of the branch or of a mapped folder's part of it as `read-refused`, while on the read of the repository just before a commit it logs `[github] outbound skipped: <connection> repository-403` and pauses nothing. So does a tree refused for naming uploads GitHub no longer holds, the second time: the first time they are forgotten and sent again, and the log says `[github] outbound: remembered blobs forgotten, <connection>`. The log says `[github] outbound refused: <connection> write-refused` | check on GitHub that the App's installation still holds the repository with contents write; then **Sync now**, or wait ten minutes. The next try asks GitHub for a new installation token. It clears when a push lands |
| Paused, `tree-too-large`: "A folder synced with *branch* holds more files on GitHub than Bikeshed can list at once. Keep fewer files in it, or sync a smaller folder, then choose Sync now." | a mapped folder's part of the branch is more than GitHub lists at once, or its listing is over 5 MB; the rest of the branch, however large, is never read. The log says `[github] outbound paused: <connection> tree-too-large` | keep fewer files in that folder on GitHub, or remove its sync and connect a smaller one. It clears when a read is whole again, tried at most hourly, or at once on **Sync now** |
| Paused, `branch-gone` | the branch was deleted or renamed on GitHub. Nothing is removed, put in the Trash or unmarked. The log says `[github] outbound paused: <connection> branch-gone` | put the branch back on GitHub, which delivers a push that starts the pass that clears it, as any later kick does; or remove the folder's sync and connect another branch |
| Paused, `read-refused` | GitHub refused, with a lasting answer, to show the branch or a mapped folder's part of it: the App lost read access to the repository's contents. The log says `[github] outbound refused: <connection> read-refused`, and the installation token was dropped | give the App its access back on GitHub, then **Sync now**; a kick tries again at most every ten minutes |
| Paused, `ignore-too-large`: ".bikeshedignore in *repository* is too large or too complex for Bikeshed to check, so Bikeshed can't tell what to leave alone. Nothing was changed. Make it smaller or simpler on GitHub." | the repository's `.bikeshedignore` is over 1 MiB, as GitHub lists or serves it, or its patterns cost more to match against the tree than Bikeshed allows one reading, so what it leaves alone can't be known. Nothing is sent, removed or put in the Trash. The log says `[github] outbound paused: <connection> ignore-too-large`, and connecting, or its preview, is refused in the same words | make the file smaller on GitHub, or, if it is well under 1 MiB, simpler: fewer lines, and fewer with several `*` in one name. Its push starts the pass that clears it, as any later kick does |
| Paused, `path-gone`: "Its folder on GitHub is gone from *branch*. Nothing was removed here. Put it back on GitHub, choose Put them back on GitHub, or remove this folder's sync." | the folder's path on the branch is gone, or is now a file, while documents were sent there: deleted, renamed or moved on GitHub. Nothing is removed, put in the Trash or unmarked, and nothing of the folder is sent | put the folder back on GitHub: its push starts a pass, which reads it again, resumes it and brings home what GitHub holds there now. Or press **Put them back on GitHub** in **GitHub…**, which resumes it at once and has the next pass send all its documents again, unless the folder is back by then. The button stays on the folder's row while the whole connection is paused too, `protected` say, whose words the row shows over the folder's own: pressed then, it ends the folder's own pause at once, and nothing is sent until the connection resumes. Or remove the folder's sync |
| Paused, `deletes`: "GitHub removed many of its documents, so the latest weren't removed here. Choose Put them in the Trash to remove them here too, or Put them back on GitHub." | a push would have put in the Trash, or taken out of the folder, more than five of the folder's documents, or two or more that are a fifth of them, or it brought the last day's removals past five and to a fifth; **GitHub…** says "GitHub removed *n* documents from *path* in *commit*.", adds how many more went in the day before, when any did, and lists beneath it the paths GitHub removed, the first 50, then "and *k* more": paths, never titles, since some may be documents the person managing the folder can't open. Nothing of them went. GitHub's other changes beside them came in, and documents only their owners can put in the Trash wait for them and never count | in **GitHub…**, press **Put them in the Trash** to have the next pass trash them, up to that many, or **Put them back on GitHub** to have it send them all to GitHub again. Either stands only while GitHub leaves the folder as it was: a push that changes the folder first is weighed afresh, and asks again if it still removes too many. Both answers stay offered while the whole connection is paused too, and are spent once it resumes. Pause, Resume and Sync now don't end it; removing the folder's sync, or deleting the folder forever, does, with the mapping |
| A document wears ⑂ and a number, and its record holds `sync.state` `conflict`, `sync.reason` `changed-on-github` or `taken-on-github`, and `sync.pr` | it changed on both sides, or it was never sent and GitHub holds a file at its path: its copy is in the pull request `sync.pr` names, and nothing of it goes to the connected branch while that is open. A conflict with no `sync.pr` yet is having its pull request opened: at most ten open or are carried further in a loop | merge the pull request on GitHub to keep Bikeshed's copy, resolving any conflict there first, or close it to keep GitHub's, which drops the draft it carried; its delivery starts the pass that settles it. A new version made meanwhile is carried, never dropped: a close then opens a new pull request rather than settling. A close whose delivery is lost still settles, at the first pass after two minutes, which opening the document starts |
| A document's changes don't reach GitHub, and its record holds `sync.state` `held`, `sync.reason` `changed-on-github` | it changed on both sides, and no pull request can carry it: it is in the Trash, holds a file over the 20 MB Bikeshed syncs, waits for a loose page's copy, GitHub removed it whole, or GitHub moved it while Bikeshed moved it somewhere else; or GitHub refused its pull request within the hour, logged `[github] pull request refused: <connection>`, or its copy would be more than one commit carries (300 files, 20 MiB of text, 200 MiB of uploads), or every branch name to `-20` is in use, each one an open pull request's or a branch Bikeshed left. Neither side is written over the other, and none of its files is written meanwhile | on GitHub, put the file back as Bikeshed last sent it, from the branch's history, or make it what Bikeshed holds now: the push starts a pass that sends the document. Or, in Bikeshed, restore it from the Trash: GitHub's change then comes in; or move it back where GitHub has it, or move it on GitHub to where Bikeshed has it. A refused pull request is asked for again after the hour, or at once on **Sync now**; check the branch rulesets for one that refuses the App a `bikeshed/` branch. For every name to `-20` in use, delete on GitHub the old `bikeshed/` branches of that document's name that no open pull request uses, then **Sync now** |
| A document stays a conflict after its pull request was merged or closed, its number still on its chip | no pass has settled it yet: the close's delivery was missed and two minutes haven't passed, or nothing has started a pass since; or GitHub can't answer for now, `[github] pull requests not read: <connection> <status>` or `[github] a closed pull request waits: <connection> <status>` | open the document or press **Sync now** in **GitHub…**, either of which starts a pass; redeliver a failed `pull_request` delivery from the App's Advanced tab |
| Closing a conflict's pull request opened a new one instead of settling | Bikeshed changed the document after the pull request last carried it, a new version, or a draft saved or discarded, so the close answered a copy that is no longer Bikeshed's, and nothing was dropped; or a bot closed it, by the delivery's sender; or GitHub no longer has the pull request, or refuses for good to show it, which reads as closed by nobody. What such a merge left on GitHub is kept as GitHub's side of the document, so the new pull request carries Bikeshed's copy against it and nothing is written there twice. A pull request a person closed or merged before its document stopped syncing, refused or withheld is let go of too, nothing dropped, and a new one opens only once the document syncs again with both sides changed; one whose document's place or page `.bikeshedignore` leaves alone is let go of, its branch deleted, and no new one opens while the line stands: the document reads `refused` `ignored` | answer the new pull request; for one `.bikeshedignore` stopped, take the line out on GitHub, and the document is weighed again from its record |
| A conflict's pull request has no `bikeshed` label, or asks nobody's review, and the log says `[github] a pull request's label is owed: <connection> <status>` (or `review`, or `body`) | GitHub failed that request for now, and it is asked again on a later pass while the pull request is open. One GitHub refuses for good, a reviewer it won't take on that repository say, logs nothing and isn't asked again | nothing, for a failure for now. For a review, the person who connected the folder needs access to the repository; a label or a reviewer added by hand on GitHub is left as it is |
| A pull request of Bikeshed's stays open after its document went to the Trash or stopped syncing, and the log says `[github] a pull request's close waits: <connection> <status>` | GitHub failed the close for now; a later pass finishes it from where it got to, saying its comment once. `[github] pull request #<n> wasn't closed: <connection> <status>` is GitHub refusing it for good: the record lets go, and it stays open on GitHub. A paused folder's pull requests are left open on purpose | nothing for a failure for now: any later pass finishes it. Close a refused one by hand on GitHub. Resume a paused folder |
| A folder's sync was removed or disconnected, its pull requests stayed open, and the log says `[github] a removed mapping left <n> pull requests open: #…, <connection>` | GitHub can never be asked again, the App removed or the repository gone, or refused a close for good. GitHub failing for now makes the removal wait instead, the folder reading Disconnecting, logged `[github] a removed mapping's pull request waits: <connection> <status>` | close the pull requests it names by hand on GitHub, and delete their `bikeshed/` branches if nobody needs them; nothing in Bikeshed reads them any more |
| A `bikeshed/` branch stays after its pull request closed | somebody pushed to it, so its head is no longer a commit of Bikeshed's, nor, merged, the head GitHub merged, and Bikeshed leaves it; or GitHub failed or refused the deletion, logged `[github] a closed pull request's branch is left: <connection> <status>` or `[github] a settled pull request's branch is left: <connection> <status>` | delete it by hand on GitHub if nobody needs it |
| A conflict's pull request stopped getting Bikeshed's new versions, and the log says `[github] pull request not carried further: <connection>`, `[github] a pull request's copy is past one commit's budgets: <connection>` or `[github] a pull request's start is unreadable: <connection>` | GitHub refused for good what carrying it further needs, which isn't asked again for an hour; the copy grew past what one commit carries; or, for a pull request for a name GitHub already had, GitHub can't show the commit its branch started from. The pull request stays open as it is, and the document still says its number | merge or close it as it stands, or wait: a refusal is asked again after the hour, or at once on **Sync now**, and a copy that fits again is carried |
| … `held`, `taken-on-github` | a file Bikeshed never sent is where the document needs to go in another letter case, or is a file where it needs a directory, or the other way round; or its directory on GitHub holds pages it doesn't write, a folder of pages or another kind of bundle; or a page of another document's that GitHub moved into the directory it needs while Bikeshed couldn't follow; or, for a page of one file, a picture it writes is where GitHub has a file, while its own path is free. A file at exactly its path is a conflict instead, in a pull request (above) | remove or move that file on GitHub, or move the document to another folder. A file holding exactly what Bikeshed would write there is adopted as it is |
| … `held`, `editing`, `suggestion` or `accepted` | GitHub changed the document while somebody had it open in the editor, a suggestion was waiting on it, or accepted suggestions waited in its draft; or a pull request a person merged or closed waits to settle while either of the first two stands. Nothing of the change is lost: it waits. A conflict whose copy, its draft laid over it, is no different from what GitHub has where its pull request would start opens nothing and waits `editing` too, for the draft to go | for `editing`, close the editor with no draft left; for `suggestion`, reject or withdraw the suggestion. Neither starts a pass, so then open the document again, which asks for one, or wait for the next push. A draft the editor leaves, a suggestion accepted, which saves a draft, and a draft published, a newer version, each make it a change on both sides, a conflict in a pull request (above). For `accepted` nothing in Bikeshed lets the change in: publishing the draft is the only way out of it, and makes it a conflict too |
| … `held`, `expired` | GitHub changed a document that has expired in Bikeshed | its owner changes or clears its expiry |
| … `held`, `no-access` | the person who connected the folder can't edit the document: somebody else's, shared with them as less than an editor, or one somebody else filed in the folder whose listing gives its people less than Can edit. A rename GitHub made of it where it is waits so too, its links going to where GitHub has it | give them edit access, or move the document out of the synced folder; for a filed one, give the folder's people Can edit in Share, or take it out of the folder |
| … `held`, `credential-on-github`, `too-large-on-github`, `lfs-on-github` or `link-on-github` | GitHub's change has an `AGENTS.md`, `CLAUDE.md` or `GEMINI.md` holding what looks like a credential; a file over 20 MB, of any kind, or a change more than a version holds; a Git LFS pointer; or a link or submodule where a file of it was. Nothing of the change comes in, a rename of it included | fix the file on GitHub, as the banner says: its push starts the pass that brings the change in |
| … `held`, `unreadable-on-github` | GitHub refused for good to give a file of its change, failed three times to serve it in time, or served bytes that aren't the blob it named. The log says `[github] ingest: a file can't be read` or `is not the blob named` | nothing, usually. Each such file is remembered on the connection (`unreadable`), and for an hour no pass asks for it again, every document needing it waiting at once, so it comes in at the first pass after that hour, which the next push or opening the document starts; **Sync now** in **GitHub…** forgets every file and compare remembered and asks again at once. For a file GitHub keeps refusing, check that Bikeshed's App can still read the repository |
| … `held`, `invalid-on-github` | Bikeshed refused GitHub's version for what it holds, a `DESIGN.md` that won't compile for instance. The log says `[github] ingest refused: <connection> <doc>` | correct the file on GitHub; every pass tries again |
| … `held`, `page-gone-on-github` | GitHub removed a directory document's page and left its other files | put the page back on GitHub, or remove the rest there too |
| … `held`, `removed-on-github` or `moved-on-github` | GitHub removed somebody else's document, or moved it to another directory, with a new name or not, which only its owner can put in the Trash or move here; or moved a document somebody else filed in the folder, which only whoever filed it can move. A rename where it is, in its own directory, isn't one of these: it comes in as the person who connected the folder while they can edit the document, renaming its file alone, and otherwise waits `no-access` | its owner, or whoever filed it, puts it in the Trash or moves it to match; or move it back on GitHub |
| … `held`, `move-refused-on-github` | Bikeshed refused to make GitHub's move or rename: a name already taken in that folder, or a folder GitHub moved it to that the person who connected the folder can't read or add to. The log says `[github] ingest refused: <connection> <doc> <status>`, `409` for the name, `404` or `403` for the folder | move it there in Bikeshed, which says what is in the way, once that is cleared; or move it back on GitHub |
| … `held`, `public-repo` | somebody else filed the document in the folder, and it isn't public while the repository is public or internal: it isn't sent, and whatever it sent was taken off the branch | its owner makes it public, or the listing is taken out of the folder |
| … `held`, `folder-paused` | the folder its copy on GitHub belongs to is paused: the document moved, or syncs through another folder now, or may no longer be in a public repository, and waits until that folder syncs again, its copy there as it was | see why that folder is paused and what clears it |
| … `refused`, `ignored`, or `partial`, `ignored` | the repository's `.bikeshedignore` matches the document's place or its page, so nothing of it syncs either way; or some of its files, which stay as each side has them while the rest syncs. Nothing is deleted on either side, and a document already synced keeps its record | nothing, if that is what was meant. Otherwise take the line out on GitHub: its push starts a pass that picks the document up from its record, and a file each side changed while the line stood then waits `changed-on-github` |
| … `partial`, `shared-file` | the document is a page that came from GitHub alone, and its copy of a picture or another file it shows was changed in Bikeshed while another page that shows it writes it: only the page that writes a file sends it, so the change stays in Bikeshed | change the file on GitHub instead, which every page that shows it then takes |
| A change made on GitHub doesn't come in, and nothing says why | no pass has run since it was pushed: a push GitHub didn't deliver (the App's Advanced tab), or a pass waiting out GitHub's rate limit (`[github] rate limited`) | open the document, which asks for a pass, or **Sync now** in **GitHub…**; redeliver a failed push from the Advanced tab |
| A page on GitHub didn't come into its folder, and **GitHub…** lists its path under the folder with why | what the line says: a README in a Templates folder, or a page directly in a Design systems folder (`not-a-template`, `not-a-design`); a twin of another page that differs only in letter case or extension (`name-clash-on-github`); a name a document or folder there already has in Bikeshed, or a file Bikeshed still keeps on GitHub (`taken-in-bikeshed`); an `AGENTS.md`, `CLAUDE.md` or `GEMINI.md` holding what looks like a credential, the only files checked for one, a file too large, Git LFS or a link (`credential-on-github`, `too-large-on-github`, `lfs-on-github`, `link-on-github`); something Bikeshed can't take as it is, a template that loads from another site or a design that won't compile (`invalid-on-github`); the person who connected the folder unable to add to the folder it would go in (`no-access`); or a file GitHub didn't hand over in time (`unreadable-on-github`), which comes in later. A refusal at the folder or at publishing logs `[github] arrive refused: <connection> <status or code>` | do what the line says. A fix on GitHub starts the pass that brings it in; a rename or move in Bikeshed of what is in its way, or edit access given, is picked up by the next pass, which opening a synced document or **Sync now** starts |
| A folder says "Bringing in *n* more from GitHub." for a while | its path on GitHub held more new files than a loop takes, 100 documents and 200 MiB of files, so each loop brings some in and asks for the next. A paused folder stops saying it and keeps the count | nothing: it counts down as the passes go, and the commit status on GitHub says "Bikeshed is bringing in *n* more" meanwhile |
| A push shows no `bikeshed/sync` status on GitHub, and the log says `[github] status refused: <connection> 403` (or `404`) | GitHub refused the App a commit status for good: typically an installation made before the App asked for statuses, whose owner has not accepted that permission. Nothing is paused, and no status is asked for again for an hour | on GitHub, accept the App's requested permissions in the installation's settings; the first pass after the hour posts the status. `[github] status not posted` is any other failure, left for the next loop ([monitoring](monitoring.md#github-syncs-function-and-triggers)) |
| A document renamed or moved on GitHub went to the Trash instead | GitHub's compare didn't name the rename: history was rewritten, the compare named 300 files or more, or the page was rewritten so much in the same push that git read it as removed and added; or its new place belongs to another folder or document. Its file at the new place comes in as a new document, without the first one's comments or history. A document GitHub moves into a place `.bikeshedignore` matches goes to the Trash the same way, and its file there comes in once the line goes. And a pull request a person merged, whose merged file GitHub then moved before any pass read the merge, while the folder's compare starts at a head where GitHub had deleted that file, reads the same way: the merged file comes in as a new document, GitHub's copy byte for byte, and the original, keeping the version the pull request carried, goes to the Trash, or for one somebody else filed there, out of the folder | keep the new document and leave the first in the Trash; or restore the first, which sends it back to its old place, and put the new one in the Trash, which takes its file off GitHub |
| … `refused`, `credential` | an `AGENTS.md`, `CLAUDE.md` or `GEMINI.md` of the document holds what looks like a credential: an `AGENTS.md` in a version stored before publishing checked for one, or one of the other two, which publishing doesn't check. Nothing of it goes | publish a version without it, which starts a pass |
| … `refused`, `paths-too-long` | the record Bikeshed keeps of the document's files would weigh over 768 KiB: each file's path on the branch, under its folders and the mapping's path, with 42 bytes more, and the key its SHA is kept by, its SHA-256 with 55 bytes more, or, for a version stored under its own prefix, its Storage key, which holds its path again: 2,000 files kept by SHA-256 whose paths average over 232 bytes, or 1,000 over 625, and fewer under their own prefix | shorten the names of the folders above it. Nothing of it is on GitHub and its old record stays |
| … `refused`, `folder-name` or `name-clash` | a folder above the document has a name a clone can't hold, or one a folder or document beside it has in some letter case; or another document has its path in some letter case, and keeps it. A restore from the Trash, which is never refused, can bring either back | rename the folder, or move one of the two documents |
| … `refused`, `name` | the document's page has a name a clone can't hold, so nothing of it can go | publish a version whose page has a name that works on every computer |
| … `partial`, `too-large` or `name` | a file over 20 MB, the most Bikeshed syncs, or a file whose path a clone can't hold, stays out; the rest went, and `attention` names the document | publish a version without that file, or with it smaller or renamed |
| A large folder's first export takes a while, its commits arriving one after another, while the folder reads Connected | Connected means the tree is marked, not that everything has reached GitHub. A commit carries at most 300 files, 20 MiB of text sent inline and 200 MiB of uploads, and documents whose records hold at most 4,000 files and weigh at most 512 KiB between them, each file's path on the branch and 42 bytes more, and each document's main path the same way, counted over every file of each document the commit carries and not only the files that changed: fewer files once their paths average over about 90 bytes, and each loop of a pass makes one. Each upload, tree and commit starts at least a second after the last one ended, as GitHub asks, so a folder of many pictures goes up at about one a second. A pass reads what Bikeshed holds for at most 300 seconds, starts no upload after 480 seconds, and no write that could run past 520; a continuation then carries on from every upload and hash already kept | nothing: watch the branch's commits, and `githubReconcile`'s log for a pass that fails. How long a large first export takes on a real deployment is checked after the release ([step 9](#9-checked-after-the-release)) |
| `githubReconcile` fails again and again with `GitHub answered 429` or `GitHub answered 403`, or `GitHub asked Bikeshed to wait <n> s more`, and nothing is paused | GitHub's rate limit: a 429, or a 403 carrying `retry-after` or `x-ratelimit-remaining: 0`, is transient, so the pass throws and what it uploaded is kept, and so is GitHub's secondary limit, a 403 or 429 with neither whose words say "secondary rate limit", which names no wait and is waited out for a minute. The wait GitHub asked for, at least a minute and at most an hour, is kept on the connection as `retryAt`, and the log says `[github] rate limited: <connection> waits <n> s`; until it runs out, every pass for the connection, Sync now's included, fails before it asks GitHub anything, but for unmarking and deleting a folder being removed, and the platform retries it with backoff | nothing: it carries on once the wait runs out. A first export with many pictures uploads many blobs, and is the likeliest to meet GitHub's secondary limits |
| A folder reads Connected but nothing reaches GitHub, and the log says `[github] outbound skipped: <connection> <reason>` | something no retry would change stopped that loop's sending; the reason says what ([monitoring](monitoring.md#github-syncs-function-and-triggers)). A branch deleted on GitHub pauses `branch-gone` instead | read its row in monitoring |
| Paused, `trashed` | the folder is in the Trash | restore it, which starts a pass |
| Paused, `owner` | the account that connected the folder is disabled, unverified or gone, or its address now is refused by the sign-in gate, no longer owns the folder, or is no longer let in by the switch, which with `superadmins` means it left `BIKESHED_SUPERADMINS` | an account that moved to a new address needs nothing: the check follows the account, and the move's change of the folder's owner starts a pass. Otherwise put back what changed, then **Sync now**. A folder that now belongs to someone else stays paused, since it syncs as the account that connected it: its new owner opens **GitHub…** on it, presses **Remove…**, and connects it again as themselves |
| GitHub's deliveries fail with `404` (the App's Advanced tab, "Recent Deliveries") | sync is not configured: the switch is `off`, an App value is missing from the functions' environment, or a secret still holds setup's single space, or was written after the last functions deploy. With the switch `off` this is expected | check `GET /github` as a superadmin, store what is missing and deploy functions, then redeliver the failed ones from the Advanced tab |
| GitHub's deliveries fail with `401`, and the log says `[github] webhook push refused: bad signature` | `GITHUB_WEBHOOK_SECRET` is not the secret set in the App: changed on one side only, or not deployed since | set the same value in both places and deploy functions ([step 6](#6-rotate-a-secret)), then redeliver the failed ones |
| A folder stays at "Connecting" or "Disconnecting" for more than ten minutes, and `githubReconcile`'s log shows the same failure again and again (unless `[github] rate limited` is logged: that is GitHub's wait, not a dying pass), or `LeaseHeldElsewhere: another attempt for this event holds the connection's lease` | a pass dies every time it runs: out of memory, past its 540 seconds, or an error on one item. Each retry finds the dead attempt's lease, `{ holder, run, until }` on the connection's record, live for ten minutes; it throws `LeaseHeldElsewhere`, so the platform tries again later, then takes the lease over and dies the same way | never delete the lease by hand: it ends by its own `until`, and a pass that throws lets it go. To stop the loop for a folder stuck at "Connecting", the folder's owner presses Pause in **GitHub…**: the next attempt leaves a paused folder alone and finishes. A folder stuck at "Disconnecting" cannot be paused, so for it, or to stop every pass, turn the switch `off` and deploy functions: each attempt then pauses its connection with `flag-off` and returns. Read the failure in `githubReconcile`'s log, fix it, then Resume, or turn the switch back on |

#### 9. Checked after the release

The emulator and the e2e fake prove what Bikeshed sends and how it reads an answer, never how GitHub itself answers. These need a real App, a real repository and a real deployment, with the switch at `superadmins`, and each is owed until someone has seen it there:

- **The Verified badge.** A commit the App makes, with no author or committer of its own, shows on GitHub as made by the App and marked Verified. Seen on 2026-12-18: `bikeshed-now[bot]`, Verified, committed by `web-flow`, the routes by id below landing it.
- **The routes by id.** Sending asks for everything by the repository's id, under `/repositories/{id}/`: `branches/{branch}`, `git/trees/{sha}?recursive=1`, `commits?sha=<branch>&per_page=30`, `POST git/blobs`, `POST git/trees`, `POST git/commits` and `PATCH git/refs/heads/{branch}`. The fake serves them all; GitHub must too.
- **A protected branch.** Whether GitHub refuses the update with 403 or 422; either pauses the connection `protected`, since only the head is read, and the check is that it does, and that letting the App bypass the rule, then **Sync now**, lands the commit.
- **Large writes in time.** A tree of 20 MiB of inline text, and a blob of 20 MB, the most Bikeshed sends, each land within the time the client gives it, at most 240 seconds. Seen on 2026-12-18: 40 text files of 500 KiB, 19.5 MiB inline, went up in one commit 18 seconds after the pass began, each SHA the one `git hash-object` gives; a 39 MB recording landed 23 seconds after its publish. GitHub's create-blob API refused files of 42 MB and more with 422, "your input was too large to process", and took 41.5 MB, though a branch holds up to 100 MiB. Before 0.60.0 a 95 MB recording paused its connection `write-refused`, and every retry sent it again. From 0.60.0 Bikeshed sends and reads no file over 20 MB, of any kind: half the most GitHub took, which keeps clear of a limit GitHub doesn't document and of a pass's time. A file agreed while the limit was higher stays on GitHub untouched, its document `partial` `too-large`.
- **A short tree SHA is a handle.** Checked on 2026-12-18, expecting 404 or 422: `GET /repositories/{id}/git/trees/<prefix>` answers 200 with the tree for a prefix as short as 4 characters, a tree no branch names included, and given a commit's prefix answers with its tree; `commits/<prefix>` answers a commit no branch names. Only `git/blobs/<prefix>` (422) and `git/commits/<prefix>` (404) refuse a prefix. So the trees and blobs a pass can leave behind are reachable by trying prefixes, not only by their full SHAs. From 0.59.1 a pass reads who may read the repository again before a tree's first blob, every ten seconds of blobs and just before the tree, so none goes up on a read older than that, and the threat model says what is left.
- **A harmless ruleset, and a classic protection that requires pull requests.** On a scratch branch, a ruleset that only restricts something the App never does must not pause the connection, and a classic branch protection that requires pull requests must pause it `protected` at the branch update, with the commit made and unreferenced.
- **The expiry policies** for `blobs` and `hashes` read `ACTIVE` ([step 7](#7-what-the-automatic-deletions-remove)). Seen on 2026-12-18: every `expireAt` policy reads `ACTIVE`.
- **Secondary rate limits.** A first export with many pictures uploads many blobs. A 429 is always retried, and so is a 403 carrying `retry-after` or `x-ratelimit-remaining: 0`, and a 403 or 429 with neither whose JSON `message` says "secondary rate limit" is waited out for a minute. The check is that GitHub's secondary limits carry one of those: a 403 with none of them reads as a lasting refusal, pausing `write-refused` on an upload, a tree or a commit, `protected` on the branch update, and `read-refused` on a read of the branch or of a mapped folder's part of it, until the next try.
- **Reading GitHub's changes.** Bringing changes home reads `GET /repositories/{id}/compare/{base}...{head}` and `GET /repositories/{id}/git/blobs/{sha}` with `Accept: application/vnd.github.raw+json`. The checks are that a file renamed on GitHub comes back from compare with `status: "renamed"` and its `previous_filename`, so the document is renamed rather than put in the Trash; that a blob of up to 20 MB is read whole within the client's time, as a 39 MB recording pushed with git was on 2026-12-18, whole within 25 seconds; that a push's delivery names its pusher in `sender.login`, which the new version's badge then says; and that a push removing six documents from a folder pauses it `deletes`, with nothing in the Trash, until one of its two answers. Seen on 2026-12-18: a push removing six documents of a large folder paused it `deletes` within a minute, with nothing in the Trash; a page renamed on GitHub came back renamed, the same document and nothing in the Trash, and an edit in the same push became the next version within seconds, its badge reading "GitHub, pushed by" the pusher's login.
- **Text inline keeps its SHA.** A text file goes in the tree as `content`, and the SHA GitHub gives the blob it makes must be the one Bikeshed worked out from the bytes, or the next pass reads the file as changed on GitHub and holds its document. The check is a document whose files hold CRLF line endings, non-ASCII text, U+2028 and no final newline: after its commit, `GET /repositories/{id}/git/trees/<tree>?recursive=1` names each with the SHA in its item's record, and a second pass makes no commit and holds nothing. Seen on 2026-12-18 with such a file beside a page: both SHAs on GitHub were the ones `git hash-object` gives for the bytes published, no second commit came, and the document stayed `synced`.
- **The commit status.** `POST /repositories/{id}/statuses/{sha}` with the context `bikeshed/sync` shows on the head a pass read and on Bikeshed's own commit, its description within 140 characters, and its Details link opens the folder in Bikeshed when the connection has one folder. An installation that refuses statuses answers 403, which pauses nothing; the check is that it does, and that accepting the permission brings the status back within the hour. Seen on 2026-12-18: "Synced with Bikeshed" on the App's commit and on a head it read, its Details link the connected folder; the 403 case is still owed.
- **Conflicts on a real repository.** A pull request Bikeshed opens shows the label `bikeshed`, which GitHub makes on first use, and asks for the review of the person who connected the folder, an organisation member included; and a closing comment appears on one Bikeshed closes. Seen on 2026-12-18 for a draft in Bikeshed and a push to the same page: the pull request came within a minute with the label and the review request, carrying the draft; merged, the merged file became the next version, "GitHub, merged by" the merger, and Bikeshed's branch went. A second, its document then put in the Trash, was closed by the App nine seconds later with the comment "Bikeshed closed this: `<file>` is in the Trash in Bikeshed.", its branch deleted, and the file kept on the connected branch, which GitHub had changed since. The routes are under `/repositories/{id}/`, and each needs one of two permissions the App has asked for from the start. The branch's, `POST git/refs` to make it and `DELETE git/refs/heads/{branch}` to delete it, with the blobs, tree and commit built on it and its move, need contents (write), as the send's own commits do, so a 403 on making or deleting a `bikeshed/` branch is about contents. The pull request's, `GET pulls?state=open&base=`, `GET pulls/{n}` and `GET pulls/{n}/files`, `POST pulls`, `PATCH pulls/{n}` and `POST pulls/{n}/requested_reviewers`, need pull requests (write), and so must `POST issues/{n}/labels` and `issues/{n}/comments` on a pull request, which is part of the check. The `pull_request` delivery for a close names who closed it in `sender`, and a real bot's, a stale-pull-request bot's say, has `sender.type` `Bot`, so its close opens a new pull request rather than settling. A branch ruleset that refuses `bikeshed/*` makes the document wait `changed-on-github`, logged `[github] pull request refused`, and the folder keeps syncing. A file whose name starts with `@` and somebody's GitHub login, `@dana-notes.md` say, mentions and notifies nobody in a conflict's pull request, its name a code span in the body and the closing comment, and the version a merge makes reads "GitHub, merged by @*you* (*sha*)" in Details. A merged pull request whose branch a person updated, with Update branch say, has its branch deleted once it settles, as GitHub's own Delete branch would; and one retargeted to another branch and merged there changes nothing in Bikeshed, a new pull request opening.
- **Connecting with content on a real repository.** A folder holding documents, some the same as pages under the path and some not there, connects to a path on a real repository holding pages: the preview says how many are the same on both sides and how many it sends, reading their bytes from GitHub's real trees and blobs; Connect adopts what is the same with no commit and no version, sends the rest in one commit and brings GitHub's other pages in; and a folder whose README differs from the path's is refused by name, "*path* is in *folder* and on *branch*, and they differ.", until the two are made the same.
- **Connecting a large tree in time.** A preview and a connect of the largest real folder, its tree near the 2,000 documents connecting lists, each answer well within Hosting's 60 seconds, read from the function's log; one past 2,000 is refused in the too-many words before anything is compared.
- **A first import.** A path holding a few hundred pages, bundles and pictures, connected to an empty folder, comes in loop after loop under GitHub's own limits, the folder counting down "Bringing in *n* more from GitHub.", every page either synced or listed with why, and the pass after it writes nothing back to GitHub. Seen on 2026-12-18 through a push rather than a connect: 260 pages and 20 bundles with pictures, pushed at once under a connected folder, all came in within six minutes, nothing needing attention, and no commit went back. The connect path, an empty folder connected to a path that holds pages, is still owed.
- **A repository made public, then private, then renamed.** Made public while its folder is private, the folder pauses `visibility` and a page published into it meanwhile goes nowhere; made private again, the folder carries on by itself and the page arrives. Renamed, the connection follows the new name and the next commit lands there. Seen on 2026-12-18: all of it, the pause within a minute with its email, the resumption within ten seconds.
- **The release gate: a first export under GitHub's real limits.** A first export of 300 documents and 2,000 files, with GitHub's own rate limits, the second between uploads and any `retryAt` its answers set, finishes in under an hour, every document `synced`, with no pass failing for anything but a rate limit. It is the gate before the switch goes to `everyone`: if it doesn't pass, sending is not ready for `everyone`, however the rest looks. Passed on 2026-12-18 by moving a folder of 300 documents, 2,000 files with 400 pictures, into a connected folder: seven commits of about 300 files each, the last 13 minutes after the move, every document `synced`, and no warning and no failed pass in the log; the longest pass ran 482 seconds and handed over at its 480-second budget. A first export through Connect sends the same way, from a connect instead of a move. The move itself took 47 seconds through `/mcp`, close to Hosting's 60, so a larger folder moved into a connected one is likely to be cut off before it answers.

- **The welcome, from GitHub's own page.** Installing the App from its page on GitHub lands on `/welcome/github` saying what happened: signed out of Bikeshed and signed in, as a member who has to ask the organisation's owners, as the owner who approves, and after waiting over 30 minutes on GitHub, on a computer and on a phone. Each time, what GitHub sent the callback is read from its request, by the names of its parameters only, against what the welcome assumes: a code, `installation_id` and `setup_action=install` after an install, and a code with `setup_action=request`, and no `installation_id`, after a request. GitHub documents only the code. If a request ever comes back without `setup_action`, the installed screen's heading has to be reworded to be true of both. Seen on 2026-12-18, on a computer: a member's request sent exactly that, twice within seconds, both landing on the request's screen; the owner's approval came back as an install, to the installed welcome; and the welcome's own flow then came back with `code`, `iss` and `state` and connected without GitHub asking anything. A request's code comes with none of our state, so it is never exchanged. Each return the server can tell apart without a code, a state that has run out, a request, an install and nothing at all, was also read from production's own redirect with a made-up code.

#### 10. Rolling this release back

This is about the release that brought GitHub sync, which also changed how Markdown is rendered and saved. Don't simply revert it.

- **Trouble with the sync:** set both switches to `off` and deploy ([step 5](#5-turn-it-off)). Nothing is deleted, on either side.
- **Trouble with saving or rendering Markdown:** fix it and release the fix.

**Why a plain revert loses text.** This release hides a page's front matter, the `title:` lines at the top of the file, instead of showing it as text. The code before it makes the whole file again from the page in the editor. Once this release has rendered a page, that page no longer shows its front matter, so the first browser edit under the older code would save the file without it, and nobody would be told. The versions before that edit still hold it.

**If a revert can't be avoided,** keep these from this release, all of them under `functions/src/`, and revert the rest:

- `lib/markdown/`, the whole directory
- `lib/draftcontent.ts`, `lib/prolog.ts` and `lib/sizedcache.ts`
- `lib/draft.ts`, `lib/describe.ts` and `endpoints/editing.ts`
- `lib/design/sourcefile.ts`, which does the same for `AGENTS.md`, `DESIGN.md` and `VOICE.md`
- the one constant `SAVES_DRAFTS` in `endpoints/runtime.ts`

That set builds on the code before this release. Three checks then fail, and none of them over what a save keeps. Two compare lists: SPEC §8's list of source files, and the list of functions given more memory. The third, in `functions/test/design-sourcefile.test.js`, expects the block an instruction file's front matter is shown as without the mark it now carries; keep that test file from this release too. Bring all three up to date, then run `npm run verify` before you push.

### The guides at `/docs` and `/docs/developers`

Every deployment redirects (`302`) `/docs` to `/d/docs` and `/docs/developers` to `/d/docs-developers`. Those and the rest of the guides are ordinary documents whose sources are in `content/`, so until a deployment publishes them the redirects land on "Not here". How they are written is in [`writing-guides.md`](../development/writing-guides.md).

| Id | Title |
|---|---|
| `docs-publish` | Publish and update a document |
| `docs-review` | Review a document |
| `docs-sharing` | Share and organise |
| `docs-agents` | Work with your agent |
| `docs-present` | Present and export |
| `docs-meetings` | Meeting notes with your agent |
| `docs-templates` | Start from a template |
| `docs-design-systems` | Dress your documents in a design system |
| `docs-embed` | Put a document on your web page |
| `docs-reference` | Tools and commands |
| `docs-github` | Keep a folder in sync with GitHub |
| `docs-github-developers` | GitHub sync for developers |
| `docs-developers` | Bikeshed for developers |
| `docs` | How Bikeshed works |

They are in the order to publish them: each links to the others, and `docs` links to them all, so it goes last. The app links to them too, so publish a new one before you deploy the release that links to it.

**The first time.** Publish the built-in catalogue first ([below](#the-built-in-catalogue)), because the guides wear its `design-bikeshed`. Make a public folder for them, and sign in as the person who will own them. Then, for each row:

```bash
bikeshed get docs-publish     # must fail: one that is there is somebody else's document
bikeshed publish content/docs-publish/bundle --id docs-publish --title "Publish and update a document" --folder <folder id> --design design-bikeshed
bikeshed visibility docs-publish public
```

The `url` it returns must end in the id you asked for. A taken id gets a suffix instead, and every link to it would point at nothing, so stop there. Only `docs` and `docs-developers` are reserved. Making each guide public itself keeps it readable if it is ever moved. A public document takes comments from anyone signed in, so the guides collect their own corrections.

**A change.** Read the guide's open comments first, because they stay with the version they were written about. Then send the folder; identical files publish nothing, and the guide keeps its design:

```bash
bikeshed update docs-publish content/docs-publish/bundle --base <current version> --note "<what changed>"
```

**A change to the Bikeshed design** reaches a guide only when it is restyled. Publish the catalogue, then run `bikeshed restyle docs-publish design-bikeshed --base <current version>` for each guide. A change that touches only `guide.css` needs no restyle: each guide carries its own copy.

**The GitHub sync guides**, `docs-github` and `docs-github-developers`, are published only where sync is open to everyone, and before the release that opens it ([step 4](#4-open-it-to-everyone)), because the app links to `docs-github` once sync is on. A deployment that keeps sync off leaves both out; its `docs` and `docs-developers` then link to two guides that answer "Not here".

Under `vite` dev there is no redirect, and `/docs` lands on `/`. The Hosting emulator honours it, but only one started after the change: a running one keeps the configuration it started with.

### The built-in catalogue

The catalogue, `content/designs/<family>/` and `content/templates/<category>/`, categories nested at any depth, is what every account sees under Templates ▸ Built in and Design systems ▸ Built in, and what anyone signed out sees in the galleries at `/templates` and `/designs` (SPEC §26 "Built in", ADR 0046). Build the functions first, since designs are compiled by them, then dry-run and publish it. The script finds or makes the two Built in folders and a folder for each category under its parent, then publishes each item into its category, designs first. Pass the superadmins, the same addresses as `BIKESHED_SUPERADMINS`, on the command line and never in a file: they are made approvers of each Built in folder when it is made, which is how they edit, file into and capture covers of what is there.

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

**GitHub sync needs its three secrets created first** ([ADR 0054](../architecture/adr/0054-a-folder-can-be-kept-in-step-with-github.md)). The release that brings it declares three secrets, and every functions deploy checks that each declared secret exists and has a version, whether or not a function binds it; only the emulator skips the check. So on **every** deployment, including one that will never use the feature, create them **before** deploying that release: a deploy without a terminal, as CI's is, fails on a missing one. The lighter way is the three `gcloud secrets create` lines in [Create the secrets' placeholders](#1-create-the-secrets-placeholders), which deploy nothing. The other is `node scripts/setup.mjs --account you@example.com --project <id>`, and be clear what that runs: not only the placeholders but the whole ten-step setup, including a functions deploy (step 7) and a hosting build and deploy (step 9) from the checkout you run it in, and it has no flag to skip them. Run it from the release's own checkout, so those deploys are the release; otherwise they deploy whatever that checkout holds, which is an unintended rollout or rollback. With continuous deployment on, the push deploys, so create the secrets first, with the three lines or with setup run from the release's checkout, and push only then. The new `github` function needs three `firebase.json` rewrites, `/github`, `/github/callback` and `/github/webhook`, which ship with hosting, so deploy functions first and hosting second as usual. With the switch at its default, `off`, nothing else changes. See [Keeping folders in step with GitHub](#keeping-folders-in-step-with-github).

**Large media need setup run once more** ([ADR 0038](../architecture/adr/0038-large-media-go-straight-to-storage.md)). `POST /media` is a rewrite to `createDoc`, so no function is new and no invoker grant is needed, but the rewrite ships with hosting, and the content bucket's lifecycle rule comes from step 3 of `scripts/setup.mjs`. Run setup with `--dry-run` first: the lifecycle step prints the rule it would add. Until hosting deploys, the browser's large uploads answer `404` at `/media` and anything up to 25 MB works as before. After the deploy, prove the parts the emulator cannot: a browser's upload of a film over 25 MB to a document (its `PUT` to `storage.googleapis.com` must not be refused for CORS), a `curl -sI` of that film answering `302`, and the download of a version over 25 MB answering `302` with `cache-control: private, no-store` and a `location` that saves a zip.

**Agents send pictures through the same sessions** ([ADR 0063](../architecture/adr/0063-an-agent-sends-its-pictures-as-files.md)). `open_uploads` on `/mcp` needs no new function, grant, rewrite or bucket rule: it relies on the lifecycle rule above, and `mcp` now has `createDoc`'s 300 s timeout, which ships with functions. The emulator proves none of the upload, so after the deploy, from an agent with a shell and only the connector, publish a page with 2 or 3 full-size photographs, compare the result's `uploaded` hashes with `shasum -a 256` of the files, and look at the page. An agent that reports the address blocked is behind its host's own network limits: whoever manages them allows `storage.googleapis.com`. Nothing in this deployment can.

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

### Optional error and performance reports

Sentry receives the app's and the functions' errors, traces, profiles and logs, scrubbed, once a deployment names where to send them (SPEC §15, [ADR 0059](../architecture/adr/0059-errors-traces-and-releases-go-to-sentry-scrubbed.md)). Without that nothing is loaded and nothing is sent, so it is safe to skip. Two projects in one Sentry organisation, one for the browser (platform JavaScript) and one for the functions (Node.js), keep the two surfaces' issues apart.

| Key | Where | What |
|---|---|---|
| `VITE_SENTRY_DSN` | `app/.env.local`, and CI's `PRODUCTION_APP_ENV` | the browser project's DSN |
| `SENTRY_DSN` | `functions/.env`, and CI's `PRODUCTION_FUNCTIONS_ENV` | the functions project's DSN |
| `PRODUCTION_SENTRY_AUTH_TOKEN` | a CI secret only | an organisation token that may write releases and upload source maps; never in a file |
| `PRODUCTION_SENTRY_ENV` | a CI secret only | three lines, `SENTRY_ORG=`, `SENTRY_PROJECT_WEB=` and `SENTRY_PROJECT_FUNCTIONS=`, the slugs |

A DSN is not a secret in the way a token is, because every browser that loads the app receives it, but it names the deployment, so it stays out of the tree like the rest (`check-secrets` refuses one by its shape). The emulator never reports, even with `functions/.env` holding a DSN.

With the two CI secrets, each deploy uploads the app's source maps during the build, uploads the functions' after it, creates the release `bikeshed@<version>` with its commits, and once the smoke test passes, finalizes it and records a production deploy. Without them it does none of that and deploys as before; a Sentry failure is a warning, never a failed deploy. A hand deploy uploads nothing unless `SENTRY_AUTH_TOKEN`, `SENTRY_ORG` and `SENTRY_PROJECT_WEB` are in its environment.

Then, once, in Sentry:

1. **Install the GitHub integration** on the organisation and add this repository, so a frame links to its line and an issue names the commits that may have caused it.
2. **Add two code mappings**, both on `main`: in the browser project, stack root `app/src/` to source root `app/src/`, and in the functions project, `functions/src/` to `functions/src/`. Both builds name their sources from the repository's root, so a frame already reads as the file it is.
3. **In both projects' security and privacy settings**, turn on "Prevent storing of IP addresses", and leave Sentry's own data scrubber on. The app's scrubber is the first line, not the only one.
4. **Create an alert** for a new issue in each project, and for a cron monitor that misses or fails.

Check it after a deploy: the release is listed with its commits and a production deploy, the two cron monitors `purge-expired-trash` and `apply-expiries` have checked in within a day, `curl -sI https://<deployment>/` shows `document-policy: js-profiling`, and an issue's frames show TypeScript.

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

**An index a release adds is built after it.** Functions deploy first, and Firestore builds an index `firestore.indexes.json` adds in the background once `firestore:indexes` is deployed, which can take minutes, so the new functions meet a query their index can't answer yet. GitHub sync's `items` index (`root`, `by`), through which a pass reads a paused folder's listings, is one, and the code allows for it: until it is ready the pass reads every record of the folder instead, as before the index, and logs `[github] paused read: the items index is not ready, every record read: <connection>` ([monitoring](monitoring.md#github-syncs-function-and-triggers)), so nothing waits on it. The line stops once the index is ready, which `gcloud firestore indexes composite list` shows.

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
| `secretmanager.viewer` | project | `defineSecret`: a deploy checks that the secret has a version. Viewer and no more, so the deployer can't grant the runtime account access to a secret: that grant is an owner's, made once by hand for each secret before the release that first binds it ([GitHub sync, step 1](#1-create-the-secrets-placeholders)) |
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

Two optional ones, `PRODUCTION_SENTRY_AUTH_TOKEN` and `PRODUCTION_SENTRY_ENV`, let a deploy upload source maps and track the release in Sentry ([above](#optional-error-and-performance-reports)). Without them a deploy skips those steps.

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

**Teardown does not touch GitHub sync's leftovers.** It does not delete the three secrets, and it does not delete the App on GitHub, which is outside your project. It also does not clear the `githubConnections`, `githubPaths`, `githubKicks` or `githubLinks` collections. The last two empty themselves. The first two hold every connection, with who connected each folder and every path it syncs, and only the reconciler removes them: after Remove or Disconnect, or once a mapped folder is deleted forever. Nor does it touch anything a connection sent: the commits stay in their repositories, as Remove and Disconnect leave them, and so do any conflict's pull requests still open and their `bikeshed/` branches, which Remove and Disconnect would have closed and deleted; close them by hand on GitHub, label `bikeshed`, if nobody is to answer them. If the deployment ever registered an App, do these by hand once teardown has finished and the project is not to be used again:

1. On GitHub, open the App's settings (Settings, Developer settings, GitHub Apps, your App, "Advanced") and delete the App. This also removes its installations and stops any delivery to this deployment.
2. Delete the three secrets, which removes every version. Do this only if nothing will deploy these functions to the project again: while the code declares them, every functions deploy fails without them.

   ```bash
   gcloud secrets delete GITHUB_APP_PRIVATE_KEY --project=<id>
   gcloud secrets delete GITHUB_WEBHOOK_SECRET --project=<id>
   gcloud secrets delete GITHUB_CLIENT_SECRET --project=<id>
   ```

3. Remove the `BIKESHED_GITHUB_*` lines from `functions/.env` and from `PRODUCTION_FUNCTIONS_ENV`.
4. In the Firebase console's Firestore page, delete the `githubConnections` collection, with the `mappings`, `items`, `blobs` and `hashes` beneath each of its records, and the `githubPaths` collection. *A UI step, not yet checked on a real deployment: check it after the release.*

To remove the feature but keep the deployment, set the switch to `off` instead ([above](#5-turn-it-off)), and delete the App on GitHub if you will never want it back. **Never delete the three secrets while the code declares them:** every functions deploy checks each one, so the next deploy would fail. Keep them as they are, or reset each to a single space, which reads as no value, so sync is no longer configured: `printf ' ' | gcloud secrets versions add <NAME> --data-file=- --project=<id>`, then deploy functions, after which older versions can be disabled as in [Rotate a secret](#6-rotate-a-secret).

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
| `GET /github` says `{"available":false,"web":"https://github.com"}` to a superadmin | `BIKESHED_GITHUB_SYNC` is unset or misspelt (both read as `off`), or was changed but not deployed; or the address in `BIKESHED_SUPERADMINS` is stale after an account move; or the App is not registered, or one of `BIKESHED_GITHUB_APP_ID`, `BIKESHED_GITHUB_CLIENT_ID` and `BIKESHED_GITHUB_APP_SLUG` is missing from the deployed environment; or one of the three secrets still holds setup's single space, or was written after the last functions deploy | check the values in `functions/.env` and in `PRODUCTION_FUNCTIONS_ENV`, check the superadmin's current address is in `BIKESHED_SUPERADMINS`, register the App if it is not ([step 2](#2-register-the-app)), then deploy functions: all of them are read from the functions' environment, and a secret's new version reaches a function only when it is deployed |
| A functions deploy fails naming `GITHUB_APP_PRIVATE_KEY`, `GITHUB_WEBHOOK_SECRET` or `GITHUB_CLIENT_SECRET`, with "In non-interactive mode but have no value for the secret", "has no latest version" or a latest version in an illegal state | the release declares the secret and every functions deploy checks it, bound or not: it was never created on this deployment (neither `setup.mjs` nor the three `gcloud secrets create` lines ran before the deploy), or it was deleted, or its latest version was disabled or destroyed | create each missing one with its line in [step 1](#1-create-the-secrets-placeholders), or run `node scripts/setup.mjs --account <you> --project <id>`; for a bad latest version, add a new one with `gcloud secrets versions add`, holding the real value, or a single space if no App is registered; then deploy again |
| `/github` answers `403` with an HTML body | the `allUsers` invoker grant is missing for `github`, which a deploy under Domain Restricted Sharing cannot add | override the policy for the project and run the `github` line of the repair in §3b |
| `githubKicks` fills up | each change inside a synced folder writes one, and so do each push to a connected branch, each connect and op, and each pass that runs out of time. Marking or unmarking a tree writes one for each folder in it, because each folder's marker changing is a folder write. A kick expires after about a day | nothing: they are harmless. Each one runs `githubReconcile` once, so many at once mean many passes, of which one at a time works on a connection and the rest ask it to loop once more |
| A folder connected to GitHub misbehaves: no repositories listed, a return from GitHub refused, a pause, a delivery GitHub says failed, a folder stuck at "Connecting", a document whose changes don't reach GitHub | each has a row of its own in the GitHub section's table | see [When a connection goes wrong](#8-when-a-connection-goes-wrong) |
| Delete forever and Empty trash are missing from the Trash | email is off here: the code has to arrive | set `RESEND_API_KEY`; until then the Trash still empties itself after 30 days |

**Logs.** `firebase functions:log --project <id> --account you@example.com`. Presence, email and stats failures are logged and swallowed by design — they never fail the request that triggered them. Access control never is.
