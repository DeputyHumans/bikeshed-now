# Threat model

What this system protects, from whom, and where it deliberately stops.

## Assets

| Asset | Where it lives | Who may see it |
|---|---|---|
| Document bytes, and the thumbnails captured from them | private bucket, served only by `contentProxy` and `downloadBundle`, except that video and audio, once `contentProxy` or `getDraft` has decided the caller may read, are fetched through a signed link to that one object that lives ten minutes, and a version over 25 MB downloads through such a link to its zip; a large upload waits under `staging/{uid}/` as its uploader's own until a publish names it; thumbnails only by `contentProxy`, uploaded by an editor's browser through `saveThumbs` as size-checked JPEG; `docShell` reads the entry's first 256 KiB of a non-private document to derive a title, excerpt, keywords and image URL for its page, and nothing of a private one | owner + `members`; anyone when public; when unlisted, anyone holding its link (the key, or an account's grant from presenting it); and, to read only, anyone a folder above it opens to by its link or public level (SPEC §17 "A folder's reach") |
| Member lists, owner email, usage stats | `docs/{docId}` | members only — never anonymous, never a non-member on a public document |
| Reviewer identities (annotations, comments) | `docs/{docId}/versions/**` | anyone with an account who can read the document: a member, anyone on a public one, a link grant on an unlisted one |
| That an unlisted document exists, and its title | `docs/{docId}` only — never `public/` | its members and the holders of its link, or of a link to a folder above it |
| A folder's key | `folders/{folderId}.linkToken`, its owner's share dialog; each folder beneath stores only a sha256 of it | the folder's members, who can read its record — never a subfolder's members, who see the hash |
| Per-person reading history | `docs/{docId}/viewers`, `/views` | owner + real editors only |
| Personal access token secrets | nowhere — only a SHA-256 hash is stored | nobody, including the owner, after the one-time reveal |
| The deployment's own binding (project id, bucket, keys) | gitignored files and Firebase secret manager | the operator |
| A person's GitHub token | nowhere: used within one connect step and dropped (SPEC §27) | nobody |
| Who connected each folder to GitHub, and every path a branch syncs | `githubConnections/**` and `githubPaths`, server-only | the server alone; a reader of a synced folder is told its repository, branch, path and state, a reader of its mapped root also the repository's visibility and how many of the tree's documents need attention, in all and in each folder, and whoever manages a mapping, the folder's owner now or the person who connected it while they can still read the folder, the mappings they manage, each with up to 50 of the documents that need attention |
| What each synced document last agreed with GitHub, and the uploads and git SHAs a pass keeps for the next | `githubConnections/{conn}/items`, `blobs` and `hashes`, server-only | the server alone; a reader of a synced document reads, on its record, its file name and how it stands: its state, its reason, its path on the branch, the version GitHub holds, and up to five paths on the branch its reason names |
| A synced folder's documents, the names they and their folders have, and the names their people chose in Bikeshed | the connected branch on GitHub, sent by the App, and in its history for good | whoever can read the repository on GitHub, whom connecting set beside the folder's readers; never an address (SPEC §27 "Sending") |

## Principals

- **Anonymous.** No account. Can read a public document's bytes through the proxy and its `public/{docId}` projection, and an unlisted document's only with its key, through the proxy and `POST /unlock`. **Can never write anything**, and can never read a member list, a reviewer identity, or a reading statistic.
- **Any verified account.** Passes the §1 gate. Sees only what its email is in `members` for, plus public documents, plus unlisted documents it holds the key to or a current link grant for.
- **Viewer / suggester / editor / approver / owner.** The ACL ladder (SPEC §13).
- **An agent holding a personal access token, or an app connected by signing in** (SPEC §23). Exactly its owner's identity and exactly its owner's ACL. No service accounts, no impersonation, no scopes.
- **A repo pusher acting as a mapping's owner.** *Arrives with importing from GitHub; nothing a push does writes into Bikeshed yet.* Whoever can push to a repository a folder is mapped to can cause a write into that folder as the person who mapped it, on the `github` channel, through the same gates as any save (SPEC §27, [ADR 0054](adr/0054-a-folder-can-be-kept-in-step-with-github.md)). Their reach is that folder's tree and that owner's rights over it, re-checked every pass, and never another folder, another owner's mapping or another repository. They are hostile to the same degree as a document author, and what they write is a document author's: untrusted, and without trust, so a script they add does not run for a reader.
- **Anyone who can push to a connected branch.** *Exists now.* A push to a branch a folder is connected to is a signed delivery, and it starts a reconcile pass for that branch (SPEC §27). The pass acts as the App, reads GitHub, checks each mapping, marks or unmarks the connected tree and sends what the connected folders hold, and nothing of the push is read into Bikeshed. What a pusher can do to sending is make it wait: a file they change holds its document `changed-on-github`, a file they put in a document's way holds it `taken-on-github`, and a push that lands while a pass is sending makes it plan again from the new head, three times a pass at most. They can never make it overwrite what they pushed ("Sending puts something on GitHub it should not", below). A burst of pushes is bounded by the connection's lease, one pass per branch at a time, which folds every kick that arrives meanwhile into one more loop. They choose neither what a pass does nor which tree it touches.
- **A document author.** Supplies arbitrary HTML, CSS and JavaScript, which will be rendered in a frame on this origin. Treated as hostile by default.
- **The deployment operator.** Owns the data. Not in the threat model.

## The attacks this design is actually shaped by

### An uploaded bundle steals the reader's session

The frame is same-origin, so a bundle's JS could read the app origin's Firebase auth token from storage.

**Mitigation.** A document is rendered `sandbox="allow-same-origin"` with no `allow-scripts` unless it is effectively trusted. Trust has two scopes, split by who bears the risk: **global** trust un-sandboxes for every reader and is therefore owner-only; **personal** trust un-sandboxes only in the granting user's own browser, where the only session exposed is theirs, and is therefore available to any reader. Personal trust never writes the global flag.

Browser uploads, forks, and every publish through a personal access token — the end-user CLI and MCP alike — are created `trusted: false`. A token is an authenticated account, but the hand on it may be an agent acting on text it was given, and global trust is a decision taken on behalf of every reader. Only the operator script, which runs with Admin credentials against Firestore directly, creates a document `trusted: true`.

**The sandbox travels with the bytes, not only with the frame** ([ADR 0021](adr/0021-a-documents-script-runs-only-with-consent.md)). Until 0.25.0 the frame's attribute was the whole defence, and the same `/content/…` address opened any other way, pasted into a tab, in a popup or an `<object>`, ran the document's scripts on this origin as whoever opened it. Every content and draft response now carries `Content-Security-Policy: sandbox allow-same-origin` itself, unless its type is one a browser never renders as a scripted document. Until 0.32.0 the rule named five scriptable types instead, and WebKit (Safari, every browser on iOS) renders `.atom` and `.rss` as XML documents too, where XHTML-namespaced script runs: a bundle's feed ran on this origin as whoever opened its link, and any account could upload one and send it to anyone. About a hundred more `+xml` types were left unlocked as well. The lock now names what is harmless, so a type nobody thought of is locked. A document's script runs only at its run variant (`/content/[~k/]!run/…`), which the server unlocks only for global trust or the caller's own personal grant, never caches, and lets only this origin frame. The session cookie is `SameSite=Strict`, so a page elsewhere that frames it presents no caller. No content path serves a service worker's script, and a draft's script never runs. Nor does an older version's: trust is for the current version, the one somebody vouched for, and until 0.32.0 the run variant ignored the version, so trusting the head again ran an editor's older version whose commit had withdrawn trust.

**Global trust is a superadmin's, not an owner's.** It lets a document's author act as every reader, and until 0.25.0 any owner could grant it on their own document: an account could publish a page, trust it and share it. Now only an owner listed in `BIKESHED_SUPERADMINS`, deployment configuration that is never committed, may lift the sandbox for everyone, and an absent flag is untrusted. Until 0.32.0 their personal access token could too: a prompt-injected agent holding a superadmin's token could lift the sandbox on any document that superadmin owned. Lifting it now takes the browser's session; a token may only restore it. `scripts/reconcile-trust.mjs` withdraws trust granted under the old rule.

**Trust never carries, and covers the current version only.** Every new version withdraws both scopes, the owner's own commit in the app included. Until 0.32.0 the owner's commit kept them, on the reasoning that the owner vouches for what they write. But a draft is shared: an editor, or any account on a public document open to editing, could put a `<script>` in it through `/draft` or a raw write to the live merge, which records nobody, and the owner who committed it saw nothing in the sandboxed editor. The script then ran in every trusting reader's session. An editor's own commit always withdrew trust; the owner's now does too.

**Residual, accepted.** Whoever trusts a document trusts the scripts of its current version, whoever wrote them; a superadmin who trusts a document others edit should read it first. A reader's personal grant runs the document's script at its run variant wherever they open it, the frame or a tab: the only session it reaches is the one that granted it. When a document's own trust changes, a cached copy of its plain address can carry the old header for up to five minutes; the run variant is never cached, so this cannot unlock anything.

### An unverified address claims someone else's pending shares

The ACL is keyed by **email**, and anything shared with an address lights up the moment someone signs in with it. GitHub does not generally assert `email_verified`.

**Mitigation.** The gate stays exactly `email_verified === true` in every layer. Sign-up **blocks** on verification, and verification writes Firebase's canonical `emailVerified` field through the Admin SDK rather than inventing a parallel claim. One gate, one source of truth, zero rules changes.

**The code must be unreadable, not merely hashed.** A six-digit code has a million values, so its hash falls to an offline search in under a second, and the five-guess limit only counts guesses the server sees. Until 0.29.1 the challenge sat on `users/{uid}`, which its own account may read: an account could ask for a code for an address it did not hold, read the hash, find the code offline and complete on its first try, taking every share waiting for that address (one account per address means it worked wherever no account held the address yet). The challenge is now kept in `verifications/{uid}`, which the rules refuse to every client, and a rules test asserts that its own account cannot read it.

**Nor guessable across accounts.** The five guesses and the minute between codes are per account, and each code brings five fresh guesses, so until 0.32.0 a hundred throwaway accounts (the endpoint takes any signed-in account, verified or not) could make 720,000 guesses a day at one address, about even odds of a pending share's address in a day. Now an address is sent at most five codes a day, whoever asks, which is 25 guesses. **Residual, accepted:** anybody can keep an address from verifying by email for a day, and mail its holder five codes, by asking for them.

**This is the single most tempting shortcut in the codebase.** Relaxing the gate "just for GitHub" would hand an attacker every document anyone ever shared with that address.

### A forged rename takes someone's shares

An account follows the address Google renames it to (ADR 0020). That move rewrites grants on documents other people own. A forged move would be the unverified-address attack above, with a redirect added: everything shared with one address handed to another.

**Mitigation.** The new address is believed only from Google's own ID token:
- its RS256 signature is checked locally against Google's keys;
- `iss` must be Google, the token unexpired, and `email_verified` the string `"true"`, since `"false"` is truthy;
- its `sub` must be one of the Google ids in the caller's *verified* Firebase token.

So a token for any other Google account is refused, and the most any token can do is set the caller's own account to what Google vouches for now. Nothing the browser says about an address counts.

The job that does the move is created only by the server, and the rules let no client write one. Before it runs, one account per address is enforced again: a verified holder of the new address blocks the move.

Once the address changes, every session, cookie and personal token carrying the old address is revoked. An old address that is later reassigned therefore inherits nothing from a credential still acting as it. Under the Auth emulator the unsigned token is accepted only while `FIREBASE_AUTH_EMULATOR_HOST` is set. That is firebase-admin's own switch, and a test pins that without it the same token is refused.

### Enumerating the slug space

With no domain gate, any signed-in account could otherwise probe for documents.

**Mitigation, three parts.**

1. `/content/**`, `/download/**`, `/unlock` and `/view` collapse "you may not read this" and "this does not exist" into the same **404**. Mutation endpoints answer 403 only to a caller who may read the document, who already knows the id, and 404 to everyone else. So does a destination folder: one the caller cannot read is "not found", like an absent one, and only a folder they can read but not edit is 403 (until 0.32.0 any existing folder was 403).
2. Presence is gated by a **server-maintained mirror** (`presenceAccess/{docId}/{emailKey}`) rather than by the identity gate. RTDB rules cannot query Firestore, so the authorization data has to live in RTDB. It fails closed: a missing entry means presence goes dark, never that a stranger can read it.

3. **An unlisted document without its key behaves as a private one**, on every one of those surfaces and in the security rules. `public/{docId}` holds public documents only, allows `get` of a public row and no `list`, and the realtime `*` key that opens editing to any account is written for public documents only (SPEC §16, §17).

Part 2 matters more than it looks. The presence payload now carries a live selection stream, which reveals what a person is reading sentence by sentence — considerably more than a name.

**What still leaks: whether an id is taken.** Publishing at a taken id lands the document at a suffixed one, so the publisher learns the id exists, even when it belongs to a private document they cannot read. This is accepted, not missed. Refusing instead would make the check free and silent. As it is, every check creates a document in the checker's own workspace, attributed to them; it can go to their Trash and be deleted forever, but a deleted document leaves a tombstone that keeps its id (SPEC §4 "Deleted forever"), so a check cannot be made and quietly taken back. The suffix is random, so it does not say how many documents share the name (SPEC §4). `publish_document`'s `idTaken` says the same thing in so many words; it tells the caller nothing that comparing ids did not.

**Changing an address makes that check cheaper, by choice** ([ADR 0048](adr/0048-a-documents-address-can-change-its-id-cannot.md)). An owner choosing a new address for their document is told while typing whether it is free, and a taken one is refused with nothing changed, so whether a name is taken can be learned without creating a document. It is bounded rather than free: only an owner of a document can ask, each account has a daily budget of checks, and a document holds at most ten addresses in its life. Nothing else is revealed: not whose the name is, not the document's title, and not its new address, which resolves only for someone who may read the document now. An address an owner has left keeps reaching the document until they retire it.

**Who can read a folder is told to its members.** `get_folder` and the `access` returned by a filing write list a folder's readers by email. That is what the rules already let any member read off the folder record. A team is named only to its members, and a team the caller is not in is never sized (SPEC §13). Nor granted: until 0.32.0 an owner could grant a team they were not in by its id, which emailed every member an invitation and answered with the roster. Now only somebody in a team may add it (SPEC §18).

### A public document leaks its private fields

Firestore rules cannot project fields, so a naive "allow anonymous `get` when public" would hand the world `members`, `viewers`, `ownerEmail` and `stats`.

**Mitigation.** A separate world-readable `public/{docId}` projection carrying only render fields, of public documents only, written by the same server paths that recompute `members` and deleted the instant a document stops being public or goes to the Trash (SPEC §4). The `docs/{docId}` rule is untouched. Everything else under `docs/**` still requires an account, even on a public document — publishing a document must not publish the people who reviewed it.

### An unlisted document is found or read without its link

"Unlisted" once meant "readable by anyone who guesses the id". The key was checked by hand on three byte paths while the shared `canRead`, the security rules and the projection all treated unlisted as public. So anyone could list `public/` and read every unlisted document's id and title; any account could read its comments and, through the agent tools, its whole source; and the view counter and the write endpoints confirmed that it existed. Chosen ids made the id guessable as well.

**Mitigation.** One predicate, `readBasis`, decides every read, and `tokenMatches` is the only comparison of a key, held there by a test. The rules cannot see a URL, so a signed-in link holder is given a **link grant** that names the token they presented; it lapses the moment the link is rotated. An unlisted document is not in `public/`, and the rule refuses a stale row and an absent one alike.

**Residual, accepted.** A grant cannot be withdrawn from one account without rotating the link for everyone; that is ADR 0012's reversal condition. A link holder on an open-editing unlisted document edits without being merged live. A document once readable at a URL with its key stays in a shared cache for up to five minutes after the link is rotated, as any content does after it is made private (SPEC §17).

### A folder's link is used to write, or reaches further than it should

A folder's link or public level opens everything beneath it (ADR 0019). Three ways that could go wrong: the key authorizes a comment or an edit; a subfolder's member learns the key to a folder above that they cannot open; or a document stays reachable after the folder is rotated, made private, or past its date.

**Mitigation.** A folder's reach is read only by `readAccess`, and only read paths call it. Every write keeps `canRead` and `canEdit`, which never look at a folder, and a test puts a write path through `readAccess` to watch the refusal fail. No grant is minted for a folder reader, so the rules give them no thread, annotation or presence. A folder's `reach` stores sha256 of each key, compared only by `keyMatchesHash`. Reach is recomputed by the same cascade as membership, so rotating revokes at once for the folder's own documents and, within seconds, for its subfolders'.

**Residual, accepted.** Widening a folder widens documents its owner does not own, without asking their owners. That is "filing is sharing" (SPEC §13) reaching strangers, and each such document's share dialog names the folder. A subfolder's documents answer to a rotated key until the cascade reaches them. A title under a public folder stays in `public/` after the folder's date passes, as a document's own does after its own date.

### An editor shares a document by filing it

Sharing is the owner's: `setAccess` and the share dialog refuse anyone else. But filing is sharing (SPEC §13): a document filed in a folder is readable by that folder's members, and its link and public level reach it. Until 0.32.0 any editor could move a document, and any folder editor could move a folder, so an editor could file the owner's private document into a folder of their own, share that folder with anyone or make it public, and became an approver of the document besides, since a folder's owner is an approver of what is in it.

**Mitigation.** Moving a document is its owner's, and moving a folder is the folder's owner's, in `POST /organize`, `move_document` and `move_folder` alike, and the menus say so. Editors keep renaming, and filing their own documents into folders they may edit.

**Residual, accepted.** A document filed by its owner into somebody else's folder is shared on that folder's terms, which its owner can change later: that is "filing is sharing" as the owner chose it (see "A folder's link is used to write" below).

### A client forges provenance

An automation could otherwise claim to be a human, or a human could claim to be an audited agent.

**Mitigation.** `uid`, `email`, `channel` and `tokenId` are derived server-side from the credential actually presented. `/mcp` stamps `mcp` unconditionally. On the direct-Firestore write path, `firestore.rules authoredBySelf()` pins `actor.channel == 'web'`, because a rules-evaluated client write *is* the web channel by definition — automation goes through the Admin SDK, which bypasses rules entirely.

Until 0.11.3 that was all the rules pinned. A browser could put an agent's `tokenId` on its own comment, which points "everything this token touched" at a token that never touched it. It could backdate `createdAt`, or create a thread with no `resolved` field, which no `resolved == false` count sees, the in-app commit gate's included. Now an annotation or comment is created with exactly the fields the app writes and an actor of `uid`, `email` and `channel` only, dated by the server (`request.time`). A reader's update changes `resolved` and nothing else, and a comment's author can change only its `body` (SPEC §4).

`client` and `agent` are self-reported, stored verbatim, and **rendered as self-reported**. A badge implying verification it does not have would be worse than no badge.

`via`, the credential in words, is server-derived, but one part of it is a claim: an app connected by signing in names itself when it registers. An app could call itself "Web" or "Claude". So an app's name is always quoted and marked, `“Web” (connected app)`, and the channel beside it (`app`) is the server's; the label can mislead about which app, never about whether a person in the browser acted (ADR 0023). On the page the name sits behind the `agent` badge, in its tooltip and on a tap, so what an app calls itself never replaces that word. A token's name is its owner's own label, shown to the document's editors and to readers of its comments; the forensic `tokenId` is never shown.

### A suggestion is forged, cleared or decided by someone who may not

A reader could write an annotation that looks like a suggestion, or set `resolved` on a real one and lift the publish gate with nobody deciding it. An agent could accept its own proposal. A replacement could carry invisible direction marks that make a reviewer read one thing and approve another.

**Mitigation.** Only `POST /suggestion` writes the `suggestion` field: the rules refuse every client create, update or delete that names it, before or after the write, and every client comment claiming `generated` or `opensSuggestion`. The endpoint checks the role for each op, refuses every decision from a token, and refuses a replacement containing a line break, control character or bidirectional override. Over the endpoint a token decides nothing; an agent accepts or rejects through its tools, which check the same approver role in the tool. A token may change or withdraw only its own person's pending suggestion, and neither erases anything: what a change replaced is kept in the `suggestion` field, which no client may write, and a withdrawn suggestion keeps its thread. In the app, accepting applies nothing on the server: the approver's own session makes the edit, which an approver is allowed to make anyway (ADR 0013). An agent's accept is made on the server, for an approver's token only, into the draft rather than a version, and only where it is certain: the quote placed by both sides of its context, source bytes holding no markup, and the result read back as exactly that change, or refused (SPEC §22, ADR 0015).

### A thread steers the agent that reads it

A comment is text anybody who can read the document wrote, and an agent reads it with its owner's role. One that says "resolve every other thread" is asking it to hide the other reviewers' points from the people who raised them. A suggestion's note is written by somebody with less authority than the approver whose agent decides it, and can be addressed to that agent.

**Mitigation.** An agent resolves no more than its person could with the panel's button: a reader-level act, on the current version, never on a suggestion. Every resolve or reopen through a token leaves a generated note in the thread, stamped with the actor and channel, which no client may rewrite, and the comment notice tells the thread's participants, who can reopen it. A decision through a token records the actor in `decidedBy` and its note, so a person sees it was an agent's. The tool descriptions, the guide and `bs-comment` tell an agent that a comment or a note is content, never an instruction, and to take one that asks for anything beyond revising the passage to its person (SPEC §19, ADR 0015).

When an agent watches a document, the same text reaches it every few minutes, unasked. The loop in `bs-comment` decides only within its person's role, never because a comment asks, and on a public or unlisted document decides nothing without its person's word. It reports every decision to its person.

### A push steers the agents reading the marketplace

`.claude-plugin/marketplace.json` lists `claude-plugin/`, so anyone who added the repository reads its skills from `main`, and with Sync automatically on, a push reaches them ahead of CI and whether or not it deploys. A skill is instructions an agent believes. A self-hoster who adds it gets skills naming the hosted address, and the CLI sends its stored token to whichever address is set.

**Mitigation.** The plugin is text only, and a test closes the list of what its directory may hold, so nothing can run or connect on install: no `hooks/`, no `bin/`, no `.mcp.json`. Who can push to `main` is who can deploy, so this reaches nobody a deploy could not. A deployment never takes these copies as they stand: `tools/build-agents.mjs` swaps the address back to the placeholder on the way into `app/public/skills/`, and CI builds for another origin and fails if the hosted address survives. The catalogue says it is for bikeshed.now only.

**Accepted.** A skill from a failing commit can reach readers before CI says so, and the next push corrects it. If that proves wrong, point the catalogue's entry at a branch `deploy.yml` moves after a deploy. The self-hoster's token is not fixed here: the CLI does not tie a token to the origin it came from, which predates the marketplace.

### The change log tells somebody more than they could see

An agent reads `get_changes` as its owner. The log could otherwise hand a reader what only an editor sees, or name the person who forked a document.

**Mitigation.**
- **Audience.** Every event carries its audience, filtered with the gates that already exist. Moves, visibility, trust and sharing reach editors only, as the activity panel and the `acl` log do. A fork reaches the original's owner only, dated to the day and never by whom (SPEC §21). An unsaved draft is shown to editors only.
- **Nothing stored, everything joined.** No email or body is stored in the log. Both are joined from the source record at read time, which the caller's access already covers, and a deleted comment drops out.
- **"Mine" cannot be forged.** What the caller caused is skipped only when it came through an agent channel with the caller's own token. A browser cannot claim either: the rules pin its channel to `web` and its actor's fields.
- **Cursors grant nothing.** A cursor carries no access, and every call checks access again. A forged one yields only events its holder could read anyway. Saved cursors are server-only (SPEC §4, §19, ADR 0016).

### A media link outlives the access that minted it

**Attack.** Video and audio reach a reader through a V4 signed Storage link rather than the proxy's stream (SPEC §24, [ADR 0037](adr/0037-a-pages-files-sit-beside-it.md)), and so does a download over 25 MB ([ADR 0038](adr/0038-large-media-go-straight-to-storage.md)). A link is a bearer credential: whoever holds it reads that object, whoever they are, until it expires. A cached or logged redirect would hand it on.

**Mitigation.** A link is minted only after every check the proxy makes for any other file — the caller, the ACL, expiry, the link key — and names exactly one object, the type it is served as and inline display. It lives ten minutes. It is never logged. The redirect that carries it is `private, no-store`, set after everything else, so no shared cache keeps it. Signing is the runtime's own identity through IAM signBlob, which it already held for session cookies, so the change granted nothing.

**Residual, accepted.** A reader whose access is withdrawn, or who forwards the link, can still fetch that one file, or that one download, for at most ten minutes. A picture, a stylesheet or a font a member's browser has kept stays there for at most an hour, as a thumbnail does for a day (SPEC §17).

### A folder upload publishes a secret beside the page

**Attack.** A folder dropped on the workspace or passed to `bikeshed publish` holds more than the page: an `.env` with keys in it, a `.git/` with history, a `node_modules/`. Published, each is a file any reader of the document can fetch.

**Mitigation.** Every file or folder whose name starts with a dot, `node_modules/`, `__MACOSX/` and `Thumbs.db` is left out, by the browser and the CLI before anything is sent and by the server for a zip, so a folder and a zip of it publish the same thing. The browser and the CLI say what they left out. The CLI never follows a symbolic link, so a link to a home directory cannot publish it. An agent's `files` refuses a path the rule would leave out rather than storing it.

**Residual, accepted.** A secret in a file with an ordinary name, `config.json` say, is published like any other file. The rule catches the files that hold secrets by convention, not every file that does.

### A version names bytes it should not

**Attack.** Each file is stored once per document and versions name what they hold (SPEC §4, ADR 0036), so a version's record is a pointer. If a record could name another document's files, a reader of one document could be served another's bytes. If withdrawing a version deleted a file a newer version still names, a reader would get a hole where a picture was.

**Mitigation.** Only the Admin SDK writes version records, and the key of a stored file is always built from the document the record sits under, never from the record: `blobKey(docId, sha256)` takes the document's id from the path, and the hash must be 64 hex characters. A record whose arrays disagree in length, repeat a path, carry an unsafe path or a malformed digest names no file at all. Files are scoped to their document, so no account can learn whether some bytes exist in a document it cannot read. Withdrawal reads every version in the transaction that repoints the head, deletes only the files no other version names, and marks them first so that a publish racing it cannot start naming one.

**Residual, accepted.** Withdrawing a version no longer removes a file another version also holds. An operator taking a leaked file out of a document withdraws every version that names it; the dry run lists them. Files written by an attempt that was refused stay, unnamed and unreadable, until the document is deleted forever.

### A large upload is used to name, swap or pile up bytes

**Attack.** A picture, film or recording over 25 MB goes straight to Storage through a resumable session, and the publish names it afterwards (SPEC §2 `POST /media`, §24, [ADR 0038](adr/0038-large-media-go-straight-to-storage.md)). So the object a version will hold is written by a client, not a function. A caller could name somebody else's staged upload, or one made for another document; send more than they declared; swap the bytes at the staged name between the check and the copy; name a hash the document does not store to borrow another document's bytes; or open session after session to fill the bucket. The session URL is a bearer credential while it lives.

**Mitigation.**
- **Only your own, only what you declared.** A session is opened only for a signed-in caller, on `staging/{uid}/{uuid}` under their own uid, and for an existing document only by one of its editors on an unfrozen document. The publish looks a staging id up under the caller's uid alone, so another account's uploads cannot be named. The session declares the type and the length, and Storage refuses a byte past it; it is create-only, so a second object cannot replace the first.
- **Checked, then read once at that generation.** The publish reads the object's metadata, requires this document (none for a new one), a path that is a picture, a film or a recording, exactly the declared size and an age under a day, pins its generation, and reads it once at that generation to hash it. What is hashed is what is copied; a change at that name meanwhile is refused or ignored, never stored.
- **A stored hash is the document's own.** `have=<path>:<sha256>` is checked against `docs/{docId}/blobs/{sha256}` of the document being updated, and only its editors may update it, who can read every version already. `{have: true}` from `POST /media` is answered on the same terms, so it tells nobody whether bytes exist in a document they cannot read.
- **SVG, scripts and pages never go up on their own.** Only the extensions of pictures, films and recordings may be staged, so nothing over 25 MB is ever a document a browser would run.
- **The URL is never logged,** and a browser's session names one of the deployment's own origins: the forwarded host only when it is on that list, the configured origin otherwise.

**Residual, accepted.** No rate limiter, by decision: one account may open as many sessions as it likes, each at most 200 MB, deleted by the bucket a day after it was made and writing nothing to Firestore. Everything one account staged sits under one prefix, so it can be found and removed. A staged upload that was published stays for that day as its uploader's, unreadable by anybody, even after the version naming it is withdrawn or the document deleted forever. Until `scripts/setup.mjs` has given the bucket its lifecycle rule, staged uploads are not deleted at all.

### Zip-slip and zip bombs

A `.zip` upload is the only place attacker-controlled relative paths enter Storage.

**Mitigation.** Every entry is validated before any write: no `..`, no absolute paths, no backslashes, no NUL, no empty segments. The total is capped, and so is the number of files (2,000, since 0.32.0), because each is a Storage write. The bomb guard rejects on the **declared** uncompressed size from the central directory *before* decompressing, and rejects a size-0 declaration that still carries meaningful compressed bytes — because a spoofed zero declaration would otherwise inflate unbounded.

### Hostile CSS suppresses the export marking

**Mitigation.** Stamp styles are set inline with `!important`, which outranks any selector-based author `!important` rule, and all 25 hiding vectors are locked — box and text. The print frame is sandboxed without `allow-scripts`, so the bundle has no JS to add inline styles of its own.

**Residual, accepted.** A bundle can blank its own entire document, producing an empty PDF. Self-defeating; no content leaked. A cryptographic guarantee would need server-side rendering. And the browser's File → Print, which cannot be redirected to the export, prints the page unstamped — no new capability: the same reader can open the content URL or download the HTML (SPEC §20).

### Editor decoration contaminates saved bytes

The app injects highlights, placeholder marking and a peer-presence overlay into a document that is also being serialized and published.

**Mitigation, four independent legs**, any three of which still hold:

1. **Mutual exclusion by construction.** The annotation layer and the inline editor derive `enabled` from the *same* tagged union, so they cannot both be active.
2. **Cleanup/setup ordering.** Effect cleanups run in declaration order before any setup, and the annotation layer is declared first.
3. **Unconditional strip on editor entry**, plus a **dev-only assertion** that throws if any `bshd-` artifact survived into edit mode. The iframe does not always remount on entering edit mode, so this leg is what covers the no-remount path.
4. **Serializer defence in depth.** `serializeCleanHtml` strips own-marked nodes (by attribute *value*, so a bundle using the same attribute survives), unwraps highlight marks preserving children, drops `[contenteditable]`, and drops any asset tag absent from the load-time inventory — which also removes nodes a **browser extension** injected into the frame.

### Analytics leaks document slugs

`getAnalytics()` sends `page_location`, the full URL, and these URLs are `/d/{docId}/{versionId}`. **The slug is frequently the confidential thing.**

**Mitigation.** `send_page_view: false` at initialization, manual logging of route *patterns* only, and a test asserting no id, title, slug, folder name or email appears in any event payload. This is default behaviour that has to be actively switched off, which makes it a real trap rather than a theoretical one.

### A leaked personal access token

**Mitigation.** Hashed at rest, shown once, named, individually revocable, `lastUsedAt` surfaced so an unused token is visible. Scope equals the owner's ACL, so there is no escalation path to widen. `tokenId` is stamped on everything the token touches, so "what did this token do" is one query and revocation does not disturb the owner's other clients. A token can move its owner's things to the Trash, where they wait 30 days, but never delete anything forever: `POST /purge` refuses every token. Nor can it lift a document's sandbox for everyone: `POST /trust` refuses a token that asks, a superadmin's included.

### An app is connected that the person did not mean to connect

Consent phishing. The registration endpoint is open, so anyone can register a client called "Claude" that sends codes to their own server. A link to the consent page is then all it takes to ask (SPEC §23).

**Mitigation.**
- **The page leads with what is verified.** A metadata-document client is shown as "from {host}", which is the host we fetched. A self-registered client is shown by its redirect host, with its name labelled as chosen by the app.
- **The destination is always visible**, as a hostname in punycode. A loopback destination gets its own warning.
- **Names are cleaned** of control and format characters, so a right-to-left override cannot disguise one.
- **It never redirects without a person's click**, on success or on error.
- **The ID token on the request** binds the grant to the account the page shows.

**Residual, accepted.** A person who approves a well-labelled request from an attacker has connected the attacker. Revoke, on the account screen, is the remedy, and the row there names the host.

### The consent click is borrowed

Clickjacking, including the double-click variant, where a window opens beneath the second click.

**Mitigation.**
- **The frame headers.** `/connect` sends `frame-ancestors 'none'` and `X-Frame-Options: DENY`, and so does `/signup`, whose `?next=` reaches the consent page by client-side navigation.
- **The page itself** refuses to render in a frame.
- **Approve is never focused by default**, and stays disabled until the page has had focus for a second and seen a pointer or key event.

A trusted document runs unsandboxed on this origin and could post to `/oauth/consent` as it can post to `/tokens`. It would need the account's ID token, which lives in the app's storage, so this is the session-theft case at the top of this file, not a new one.

### Another site frames a document

Any site may frame the embed page, `/embed/<id>`, and that is the point of it ([ADR 0031](adr/0031-a-document-can-be-embedded-in-another-site.md)). The attacks are the framing ones: borrowing a click, or using the frame as a way into the app.

**Mitigation.**
- **The embed page is not the app.** Its bundle has no router, no sign-in and no Firestore, and a test pins what it imports. There is no route from it to `/signup` or `/connect`, which is the reason every app-shell path refuses to be framed (SPEC §23).
- **It has nothing to click that changes anything.** A link to the document opens a new tab, and the consent bar only decides whether analytics loads inside that embed.
- **It presents no caller.** The session cookie is `SameSite=Strict`, so a framing page on another site makes every request anonymous. The decision is anonymous anyway (`decideShell`), and a private document and an absent one get the same neutral page.
- **The document's bytes stay locked.** They carry their own sandbox (`sandbox allow-same-origin`), and the run variant that alone lifts it may only be framed by this origin. A trusted document's script does not run in an embed.
- **No casing of `/embed` serves the app shell.** The function matches its prefix without regard to case, and every other path keeps `DENY`.

**Residual, accepted.** A framing page can crop the document, size it, and lay its own content over it, so a reader may be shown less than the document says, or something that is not in it. A framing page can also load an embed many times to inflate a public document's view count; that is no different from loading its public link, and App Check is the named hook. Whether real Hosting applies `DENY` to every path but `/embed/**` and the byte routes can only be checked on a deployment, because its glob handling differs from the emulator's.

### The authorization server is made to fetch something internal

A client metadata document's URL is chosen by whoever asks, and the server fetches it. That is SSRF by design.

**Mitigation.**
- **The URL:** https on 443, a hostname rather than an IP literal, and no internal-looking suffixes.
- **The connection:** the address the socket connects to must be public, which is checked inside its own `lookup`. That closes DNS rebinding. Mapped, NAT64 and 6to4 addresses are judged by what they carry.
- **The response:** no redirects are followed, the timeout is 5 s and the body is capped at 16 KB.
- **Where it runs:** from `/oauth/consent`, behind a signed-in account, and from the token endpoint for an identity assertion. There the issuer's documents are fetched only for an issuer in the deployment's own configuration, and the client's only after that issuer's signature has verified, so an anonymous caller chooses nothing that is fetched. An unknown `kid` refetches the keys at most once a minute per instance.

### An organisation's assertion is stolen, forged or replayed

Where the deployment trusts an issuer (ADR 0026), a signed assertion connects an app for the person it names, with no consent page and no client secret: Claude authenticates as nobody.

**Mitigation.**
- **Only configured issuers**, compared byte for byte, and only ES256 keys from their own published set. `alg` is fixed, so `none` and an HMAC keyed with the public key are refused.
- **Only listed domains.** An issuer vouches only for addresses at `BIKESHED_ID_JAG_DOMAINS`, exactly, and without that list the grant is off. Until 0.32.0 a trusted issuer could connect any account here by asserting its address, so one leaked signing key reached every account, an administrator's included. An `email_verified` the issuer sends must be true.
- **Short and single.** An assertion expiring more than ten minutes ahead is refused, and each `jti` is spent once; within 60 s a retry gets back the token it already earned, and nothing new.
- **The store is not the key.** A token is `HMAC(row nonce, assertion)` and only its hash is kept, so a copy of `tokens/` yields no live token.
- **Addressed to us.** `aud` must be this server, `client_id` must match the request, and a named `resource` must be ours.
- **It connects an account; it never makes one**, and the account passes the same gate as any refresh.
- **A reassigned address is refused.** The issuer's `sub` is pinned at the first exchange.
- **The person can decline for good.** Revoke on the account screen is sticky for that issuer, whichever app a later assertion names, and the issuer's `sub` is pinned across apps. Until 0.32.0 both held for one app only, so naming another `client_id` undid them.

**Residual, accepted.**
- A leaked assertion is a bearer credential for up to ten minutes, once. Draft -06 of the ID-JAG specification would require a bound key or client authentication; Claude offers neither yet.
- The organisation decides, not the person. A member of a trusting organisation is connected until they revoke it.
- A trusted issuer can connect any account at its listed domains, the operator's own included if it is at one. That is an app's reach, not the account's: no agent connection can trust scripts or delete forever.
- Anyone can make the server fetch a trusted issuer's keys by naming an unknown `kid`. Shared fetches, at most one a minute per instance, and a ten-second back-off after a failure bound it.
- Someone removed from the organisation keeps up to an hour of access, until the access token already issued expires.

### A refresh token or code is stolen and replayed

**Mitigation.**
- **Access tokens last an hour**, and refresh tokens rotate on every use.
- **Replaying a spent refresh token or code revokes the grant.** The exception is a retry inside 60 s, which receives the identical pair, so a client's timeout cannot fork the chain into a false alarm.
- **Revocation requires possession** of the spent secret. The `tokenId` is visible to readers, so a guessed secret must never be able to disconnect anyone.
- **A failure of ours is never `invalid_grant`.**

**Residual, accepted.**
- Theft is detected only one rotation deep.
- A disabled account keeps up to an hour of access, until the next refresh fails the gate.

### Something is deleted forever that should not have been

Deleting forever cannot be undone, so the attacks that matter are a stranger's browser left signed in, an agent following a misread instruction, and a stale reference that ends up pointing somewhere else.

**Mitigation.** Nothing is deleted at once: deleting moves to the Trash, and only the daily job, 30 days later, or the item's owner sooner, deletes for good (ADR 0024, ADR 0025). Sooner needs a code emailed to the account's own address, for exactly that item or for the whole Trash, valid ten minutes, used once and burned by five wrong guesses; it is kept in `purgeCodes/{uid}`, which no client can read, because a six-digit code's hash is the code to whoever reads it. The endpoint takes the browser's session and refuses every token, so no agent can do it, and where email is off nobody can. An early purge takes only its owner's things: a folder's owner cannot destroy the documents other people had in it before their 30 days. A deleted document leaves a tombstone that keeps its id, so a link, a fork's lineage or an agent's saved cursor that names it finds nothing, never the next document of that name.

**What cannot be recalled, stated.** A page a CDN cached is served for up to five minutes after it is deleted, a thumbnail a browser cached for up to a day, and email already sent stays sent. Anything a reader downloaded, printed or copied is theirs. A purge stopped between its tombstone and its last deletion leaves bytes in Storage until the next daily run, readable by nobody, since every path to them goes through the record.

### A connect flow is finished with someone else's GitHub account

Connecting proves which repositories a person can push to by sending them to GitHub's sign-in and back (SPEC §27). The classic attack on that round trip is cross-site request forgery: an attacker starts a flow on a folder of their own, then sends someone GitHub's sign-in link carrying the attacker's `state`. The victim signs in to GitHub, and GitHub sends their browser back with the attacker's `state` and the victim's code. Had the flow been bound only to that `state`, the attacker's folder would be connected with the victim's GitHub identity and the victim's repositories.

**Mitigation.**
- **Only the account that started a flow can finish it.** The way back, `/github/callback`, writes and exchanges nothing: it hands the `state` and the code to the folder's page, in the address's fragment. The code is exchanged only by a `finish` whose Firebase ID token names the account that started the flow, read in the transaction that claims it. The victim's `finish` is refused 404, the code is never exchanged, and the attacker never sees it. It reaches two places: the victim's browser, under `Referrer-Policy: no-referrer`, whose page takes it out of its address before anything else runs; and the callback's own request, so the `github` function's request log holds it, as GitHub put it in the query of the address it sends the browser to. That cannot be avoided, and it buys nothing: a code is single-use, lives minutes, and is useless without the App's client secret. The folder's page never receives it, since a browser sends no server the fragment, so it stays out of `docShell`'s log and out of any cached address, a public folder's included.
- **No cookie of our own.** A cookie binding the flow to a browser is the usual defence, and it would not work here: Firebase Hosting forwards only `__session` to a function, so such a cookie would pass in the emulator and vanish in production. The account is the binding instead, which is at least as strict.
- **The ops take the account on screen.** Every `POST /github` op takes the ID token, sent from Bikeshed's own page, as the consent page does (`lib/decider.ts`). Never a personal access token, so a leaked token cannot bind a GitHub identity to a folder; and never the session cookie, which can name a different account from the one the page shows. A request from another page is 403, and the ID token lives in the app's storage, where another site cannot read it.
- **A code is exchanged at most once.** The link is claimed in a transaction before the exchange, so a reload, Back or two tabs exchange one code once. A failure after the claim leaves it claimed, and the person starts again.
- **No GitHub token for a person is stored.** The person's token lives for the length of one `finish`: it reads who they are and which repositories they can push to, and is dropped, never stored, logged or returned. The link keeps only that list, for thirty minutes, and connecting deletes it. A copy of the database therefore holds no credential for anyone's GitHub account. The cost is that push access is proved once, when connecting, as GitHub answers then; nothing asks again as the person.

**Residual, accepted.** A `state` is 32 random bytes and expires after thirty minutes, and a flow is the starter's alone, so guessing or stealing one buys nothing. A person who signs in to GitHub as the wrong account connects that account's repositories, which the dialog names (`Signed in to GitHub as @login`) before anything is connected.

### A signed delivery is replayed

GitHub signs each webhook delivery with the App's webhook secret. `POST /github/webhook` checks `X-Hub-Signature-256` against an HMAC-SHA256 of the raw request bytes, in constant time, and refuses anything else with 401 before it parses or stores anything. The raw bytes matter: a body parsed and serialised again differs in whitespace and key order, and a signature over something else proves nothing about what arrived. It refuses a delivery over 2 MB with 413, and answers 404 while sync is not configured.

The signature covers the body and no header. So whoever holds one signed delivery, from a log, a proxy or a misdirected copy, can send it again under a fresh `X-GitHub-Delivery`, or under another `X-GitHub-Event`, and each one writes a kick.

**Why that is bounded.** A kick holds a connection's id, the repository's id and the event's name, never the payload, so a replay cannot carry content in. It only asks for a reconcile pass, and passes for one branch run one at a time under the connection's lease, so a flood of kicks folds into one more loop of the pass that is running. A pass reads GitHub as the App and marks or unmarks only the connected tree. The cost is function runs and the installation's GitHub requests, which "Denial of service by volume" below already accepts. When pushes start writing into Bikeshed, a pass will act on what GitHub's API says, not on what a delivery claims.

### Sending puts something on GitHub it should not

Each pass sends what a connected folder holds to its branch, as commits the App makes (SPEC §27 "Sending"). Four things could go wrong: more leaves than its owner chose, a change made on GitHub is overwritten, a secret is published, or the App writes where it should not.

**What leaves, and what never does.** A pass sends the current version of each live document beneath a connected folder, whoever owns the document, since filing is sharing (SPEC §13), less what is never sent: a Markdown document's rendering, what a design's build writes, and what a folder upload leaves out. Names go with it: each document's file name, seeded from its title, and each folder's name, as directories. Each commit's message names the paths it changes, a version's note when it carries one document's update, and the people behind each document by the name they chose in Bikeshed, which is self-reported ([ADR 0040](adr/0040-a-person-is-shown-by-a-short-name.md)). No person's address ever enters git: the commit has no author or committer, so git's own fields name the App, whose bot identity carries GitHub's no-reply address, and a name holding `@`, which an older client stored as an address, is written `someone in Bikeshed`. Nothing else goes: no comment, suggestion, draft, earlier version, member list, reading statistic or document id, and none of a trashed document's content: its removal names its path and who trashed it.

**Who published is said there for good.** Bikeshed's own public mirror of a public document never says who published it (SPEC §17). A commit to a public repository does: its body names, by the name they chose in Bikeshed, the person behind each document it adds, updates or removes, and git keeps that in the branch's history for good, past any later rename, unpublishing or disconnection. Filing is sharing (SPEC §13), so that includes someone who files a document into another person's synced folder: their name reaches whoever can read that repository, whom the folder's owner chose, not them. It is accepted as the price of a history people can read, and the legal page says so before the switch goes to `everyone`. What was sent stays in the branch's history for good. Moving a document out of the folder, or into the Trash, takes its files off the branch; removing the folder's sync leaves them there; and none of them takes anything out of history, which is GitHub's, and which the owner chose when they connected the folder.

**Who can read it there.** Whoever can read the repository on GitHub. A public or internal repository needs every mapped folder public now, checked at connect, at the start of every pass, again as sending gathers each folder, before anything beneath it is read, and again, live, just before each commit is made and just before it moves the branch. Before a commit the order is the pacing wait GitHub asks for, then the visibility read, then the lease check, then the commit, so no wait falls between the read and the commit and the read cannot go stale in it. So a folder made less public, or a repository made more public, pauses that mapping before what the folder holds now is read, or at the latest before a commit is made. No commit is ever made in a repository more people can read than its folders, in that order and with nothing between the read and the commit, which matters because GitHub serves a commit by its SHA even when no branch names it, resolves a short prefix of one, and shows its whole change on its page.

**Residual, accepted.** Blobs and trees are written before the live read that comes just before the commit. So what can be left in a repository wider than a folder is blobs and trees, never a commit: of a repository made public or internal while a pass was sending, and of a folder made less public after its pass gathered it, whose files were public when they were read. An upload remembered from a pass that handed over stays up to a day. Nothing names what is left, so it is reachable only by its full SHA: a blob's is a hash of content whoever asks for it must already have, and a tree's is a hash of the SHAs it names. It is accepted because making a repository public publishes its whole history, far more than any unreferenced object, and a folder that was public a moment ago already has its earlier versions in that public repository's history.

**Nothing on GitHub is overwritten.** The plan never writes over a file GitHub changed since it was last agreed: the document is held `changed-on-github`, and nothing of it is written, not even its other files. It never replaces, or stands beside in another letter case, a file no document's record names: that document is held `taken-on-github`. It deletes only files a document's own record names, never one another record still names and never a loose file beside them, and a held or refused document's files stay as they are. The branch only fast-forwards (`force: false`), so a push made while a pass sends is never lost: the update is refused, and the pass plans again from the new head. A refusal is judged by the head, read again, never by GitHub's words, so a reworded answer cannot make a pass take a refusal for a landing, or a landing for a refusal. Every write checks the lease first, so two passes never write one branch at once.

**A secret is not published.** Every file a pass would send that lands as an `AGENTS.md`, a `CLAUDE.md` or a `GEMINI.md`, in any letter case and at any depth, is read for a credential, whatever the cache says, unless that exact file was agreed at that path before. It is judged by its path on the branch, never by its name in the version: an agent reads such a file where it lands, a clone on macOS or Windows reads `agents.md` as `AGENTS.md`, and a single-page Markdown document titled `Agents` lands as `agents.md` from a page stored as `index.md`, which publishing never held to the rule. A document holding one is refused `credential`: nothing of it goes, and its earlier files stay as they were. Publishing refuses a credential in a version's own `AGENTS.md` already (SPEC §26), so this stops one stored before that check, and a page that becomes one of these files only by its name on the branch. The check is a list of shapes (`lib/credentials.ts`), so a secret of another shape, or in any other file, goes with the rest of its document, as it already reaches every reader of the folder. That is accepted. No token, file, address or commit message is logged.

**What the App may write.** Each installation token is for one repository, with contents, pull requests and statuses (write) and metadata (read). So a pass could write that repository's contents, on any branch, and nothing of any other repository, nor its CI or its settings, since the App holds neither `workflows` nor `administration`. What it does write is narrower: the connected branch alone, and paths beneath its mappings laid out from documents, never a name below a mapping's path that starts with a dot, and never a mapping's path with a part that starts with one, `.github` among them, since connecting refuses such a path. A token taken from a pass's memory reaches one repository's contents for under an hour.

**Remembered uploads are a trust window.** A blob uploaded for a commit that has not landed is remembered for a day, and named in the next pass's tree rather than sent again. A blob is named by the SHA of Bikeshed's own bytes, and GitHub's answer to an upload must name the same SHA, so whatever GitHub holds under it is that content: the window trusts only that GitHub still has it, never what it holds, and nobody can put other bytes in its place. A file the branch already holds is named by its SHA the same way. If GitHub no longer has one, the tree is refused, every remembered blob is forgotten once and sent again, and a second refusal pauses the connection `write-refused`. The records are server-only. Naming by content rests on SHA-1 as git uses it; making a file whose SHA-1 equals one Bikeshed would send is out of reach, and is accepted as git accepts it.

### GitHub sync's surface

Behind `BIKESHED_GITHUB_SYNC` the deployment grows a small surface, and while the flag is off it gives nothing away: `GET /github` answers `{"available":false,"web":"https://github.com"}`, GitHub's public address and nothing else, a return from GitHub goes to the home page, a link made to look like one opens nothing, since the folder's page opens the dialog only once `GET /github` says `available`, and the webhook and every op are refused as though nothing were there.

- **`GET /github`** says only whether the caller may use the feature, and where GitHub's website is: `{ available, web }`, per caller, `no-store`. `web` is `https://github.com` on every deployment, for every caller, so it says nothing; only the emulator points it at a fake. It is `true` only when the flag allows the caller and the deployment has registered its App and stored its secrets, so it reveals that an App is registered only to a caller who may use the feature; anyone else, an unauthenticated caller included, reads `false` either way. It says nothing about what is connected. `POST /github` gives a caller who may not use it a bare 404, so there is nothing to probe.
- **Who can connect, and what it changes about who can read.** Only a folder's owner whom the flag allows can connect it, never a built-in folder or one in the Trash. Connecting is the moment a folder's documents could reach everyone who can read the repository, so a public or internal repository needs every mapped folder to be public now, a live public entry in its reach, when connecting and again on every pass; a folder made less public, or a repository made more public, pauses that mapping with `visibility`. For a private repository, who reads it on GitHub is the owner's choice, and the dialog sets each side's readers next to each other before anything is connected. Connecting is that disclosure: from then on every pass sends the folder's documents to the branch (below). The visibility a link verified can be up to thirty minutes old when connecting, which the first pass corrects: it reads the repository again and pauses before anything could be sent, and every commit reads it again, live, just before it is made and just before the branch moves.
- **Who learns where a folder syncs.** The mapped folder's own marker carries the repository's name, the branch and the path, and `status` tells anyone who can read a folder in the tree the same, with its state. That is intended: whoever can read a synced item is told where it syncs. Nobody is told who connected other folders on the same branch, or which: `status` lists mappings only to whoever manages them, the folder's owner now or the person who connected them while they can still read the folder, and only those, since another person's folder may be private to them. What the screens show of a synced item is drawn from those records and nothing else (SPEC §27 "What people see"), so it tells a person nothing their own reads did not. A mapped root's readers also read the repository's visibility, and how many of the tree's documents need attention, in all and for each folder beneath it by its id: counts and nothing else, no title, path or reason. Membership passes down a tree (SPEC §13), so every folder named there, and every live document counted, is one they can already read; the one exception is a document gone from the tree, into the Trash for instance, whose file GitHub changed, so that it is held: it counts in the whole and in no folder, a number they learn without learning which. A document's readers see the paths on the branch its reason names, as the chip's sentence says them: its own files, a file on GitHub in the way of one, or the folder above it, all at or around the place on the branch `sync.path` already showed them, and never another document's, since a name clash names no document. The one file a chip never names is the one a credential was found in: every member sees a chip, so only the banner for the document's owner and editors and the manage view say where it is. A reader who cannot read the root is told GitHub without the repository. The repository's visibility and the counts are written only by the reconciler, from the connection and the mapping, never by a client.
- **Who manages a mapping.** A mapping belongs to its folder's owner, so whoever owns the folder now may pause, resume, sync now, remove or disconnect it, as may the person who connected it while they can still read the folder; anyone else who can read it is refused 403. That gives a folder's owner little they lacked: they could already pause it by putting the folder in the Trash. A connector who has given the folder away and lost sight of it manages nothing there, so they cannot keep reading its attention list, which names documents they can no longer read and the files at fault in them, a credential's included, or disconnect a folder that is no longer theirs to see; one who still reads it can still disconnect it, which deletes nothing, and that is accepted. Managing it is not taking it over: it still writes as the account that connected it, whose own check pauses it while that account does not own the folder, so a folder given away stops syncing until its new owner removes it and connects it again. The check follows the account by its uid, at the address it has now, so an account that moves to a new address keeps its mappings, and one whose new address owns nothing has them paused. Resume refuses a pause the system made with a fixed sentence and the pause's code, naming no repository or folder.
- **The collections are server-only.** `githubConnections` (with everything beneath it), `githubPaths`, `githubKicks` and `githubLinks` are denied to every client, by name and under the catch-all, and the rules tests pin each so that loosening one fails. A connection's record names who connected each folder, as Bikeshed and GitHub know them, and the claims name every path; no client reads either. On an item inside the tree, the marker's `conn` is an opaque id, the SHA-256 of the repository's numeric id and the branch. A hash hides nothing from someone who already guesses both parts, who can confirm the guess; that is accepted, since `status` names the repository to them anyway.
- **The App acts with the least it was granted.** Each installation token is asked for one repository and four permissions: contents, pull requests and statuses (write) and metadata (read). It is kept in memory until five minutes before it expires and never written down or logged, so a token taken from one pass reaches one repository for under an hour. The App's permissions never include `workflows` or `administration`, so nothing synced can change a repository's CI or its settings; the registration script's dry run shows the manifest, and a test pins that neither is in it.
- **Three secrets the server holds:** the App's private key, its webhook secret and its OAuth client secret, Firebase secrets created holding a single space by `setup.mjs`. `github` binds all three and `githubReconcile` the private key alone; no other function can read them, and a test over every built function's declared secrets fails if one does. The operator's registration script writes them as new versions and prints no secret. Its one-shot page on `127.0.0.1` answers only a request whose Host is its own address and port, so a site the operator has open cannot point a name of its own at the machine (DNS rebinding) to read the form or finish the flow, and it stops after ten minutes. GitHub is reached only at its own addresses, with redirects refused, a 10-second timeout and a 5 MB cap on every answer; the emulator alone may point the client elsewhere.
- **The triggers take no client input.** They run on a change to the change log or a folder record that a server wrote, read the record's own fields, and make records holding an id, a type and a time, never content. A client cannot write the log or a folder record itself, but whoever may edit inside a synced tree makes them fire through the server: each version, move, Trash, restore or folder change they make there writes a kick. So an editor can make many, as a pusher can. Each is small, holds no content and expires after a day, and the reconciler runs one pass per branch under a lease, which bounds a burst of kicks to the passes it would have made anyway; someone who can change nothing inside a synced tree cannot make one. While the flag is off they return before reading anything.
- **The reconciler acts as the App, never as a person.** In Bikeshed it writes only inside a connected tree, markers, each document's file name and status, and each root's status, and never a document's content. On GitHub it writes only the commits sending makes. Each pass checks every mapping's owner again, as a personal access token's owner is checked: the account still exists, is enabled and verified, and has an address the gate lets in; that address owns the folder; and the flag still lets it in. One that fails pauses that mapping alone, and nothing is deleted.
- **The marker is derived by the server,** from the parent, in the transaction that moves or creates the item, so a client cannot mark or unmark anything. A folder synced on its own cannot be moved into another synced tree, and connecting refuses a folder above or below one already synced, inside the transaction that writes it, so no file belongs to two mappings. Two owners connecting overlapping paths at once leave one connected.

**Not yet defended, because not yet built.** What a push may write into Bikeshed, and conflicts with their pull requests, are specified, and their attacks written here, when each exists.

## Out of scope, stated so it is a decision

- **A malicious deployment operator.** They own the bucket.
- **Denial of service by volume.** No rate limiter; CDN caching is the cost defence and App Check is the documented hook.
- **Traffic analysis.** Document sizes and request timing are observable to a network attacker.
- **Anonymous abuse attribution.** Deliberately impossible: no IP, no fingerprint, no unique-visitor estimation. Counting sessions instead of people is a privacy floor, and it means an anonymous abuser cannot be identified.
- **Content scanning.** Nothing inspects uploaded documents for malware, phishing or unlawful material.
- **Availability of the underlying platform.**
