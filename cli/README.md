# bikeshed

Publish a document to a [Bikeshed](https://bikeshed.now) deployment, then read the comments people left on it — each one with the exact sentence it is about.

It talks to [bikeshed.now](https://bikeshed.now) over HTTPS, with a personal access token that carries exactly your own permissions. Bikeshed is also self-hostable: point the client at your own deployment and everything below works the same, with your address in place of `https://bikeshed.now`.

```bash
npm i -g bikeshed-now
bikeshed login            # signs you in through your browser
```

`login` opens your browser at the deployment. Sign in if you need to, click Approve, and the terminal saves a token that only you can read. It prints the link as well, for when no browser opens. Pass `--origin <url>` for your own deployment, or `--no-browser` to open the link yourself. An agent can run `npx -y bikeshed-now login` for you: you approve in your browser, and the token never appears in its output.

The browser has to be on the same computer as the terminal, because it hands the sign-in back to a port on `127.0.0.1`. Over SSH, or against a deployment too old to offer browser sign-in, create a token at [bikeshed.now/account](https://bikeshed.now/account), choose **Command line**, and run `bikeshed login --paste`. The token is shown once. In CI, set `BIKESHED_ORIGIN` and `BIKESHED_TOKEN` instead of running `login` at all; they outrank whatever `login` saved.

`bikeshed logout` signs this computer out. It revokes a token from browser sign-in as well as deleting it. A pasted token is only deleted, because CI may be using the same one: revoke it at `/account` once nothing needs it.

## The loop

```bash
bikeshed publish proposal.md --title "Storage migration"
# published storage-migration v1 — https://bikeshed.now/d/storage-migration

# Somebody highlights a sentence and says what is wrong with it. Wait for it:
# the cursor comes from `publish --json`, and every `changes` prints the next one.
bikeshed changes storage-migration --since <cursor> --wait
bikeshed comments storage-migration

# Fix that sentence, say what you changed in its thread, then publish the
# revision. Reply first: a thread belongs to the version it was written on.
bikeshed reply storage-migration <thread> "Rewritten to describe the dual-write period."
bikeshed resolve storage-migration <thread>   # closes it, with a note saying you did
bikeshed update storage-migration proposal.md --base v1   # refused if somebody published since

# Given "Can suggest" rather than "Can edit"? Propose the change instead, for a
# person to accept or reject.
bikeshed suggest storage-migration "a single weekend" --with "two weekends"

# Own the document, or can approve on it? Decide somebody's suggestions: an
# accept goes into the draft, a rejection carries the reason its author is sent,
# and commit publishes the draft as one version.
bikeshed accept storage-migration <thread>
bikeshed reject storage-migration <thread> --reason "Already in section 3."
bikeshed commit storage-migration

# Something nobody has raised yet? Start a thread on the passage it is about.
bikeshed comment storage-migration "a single weekend" --body "Is the dual-write fortnight in this?"
```

Publishing identical bytes is a no-op: the bundle is hashed, and a matching hash mints no new version. So `update` is safe in a loop, in CI, or after a change you are not sure you made.

A document of several files is a folder, or a `.zip`, with `index.html` or `index.md` at its root and every stylesheet, script, picture and video referenced from the page by relative path. `bikeshed publish ./deck` sends the folder as one zip; folders, loose files and large media need `bikeshed-now` 0.24.0 or later, and an older one sends any file but a `.zip` as the page. It leaves out dotfiles such as `.env` and `.git`, `node_modules` and `__MACOSX`, never follows a symbolic link, says on stderr what it left out, and refuses before sending a folder over 500 MB or 2,000 files, a picture, film or recording over 200 MB or any other file over 25 MB, a path over 256 bytes, or a folder with no page.

A folder over 25 MB sends its largest pictures, films and recordings first, each straight to storage in 8 MiB pieces, and the rest as one zip that names them. A dropped connection picks up from what storage holds, and an upload that stops moving gives up and says to run the command again. On `update`, a film the document already stores is named rather than sent: the output says `already stored, not sent again`.

What `update` replaces depends on what it is given. A folder or a `.zip` replaces every file but the document's `AGENTS.md` and its design, each kept unless it brings its own. One `.md` or `.html` replaces the page and keeps everything beside it, unless the document holds a file of that name beside its page: `policies.html` beside `index.html` replaces `policies.html`, and the page stays. Any other file, or several, replace only the files of those names, wherever they are, and are added when nothing has the name; a path such as `img/chart.png` names exactly one file, and a name two files share is refused with both paths. Run from the folder above, `deck/img/chart.png` still replaces `img/chart.png`: a path the document does not have replaces the longest one it ends with. Each file is stored once, so changing one picture sends and stores that picture alone, and the output says how many files changed, where each one went, and which were added.

```bash
bikeshed update deck ./deck              # the whole folder
bikeshed update deck index.html          # the page; the rest is kept
bikeshed update deck img/chart.png       # that one picture; the rest is kept
```

`bikeshed get <id>` prints a document. A Markdown document comes as its source. An HTML one, from `bikeshed-now` 0.22.0, comes as a Markdown reading made for agents: the page's words without its stylesheets, scripts or inline images, opening with a note that says it is a reading. Read and quote it, but never send it back. To revise, `bikeshed get <id> --source > index.html` writes the HTML as published, however long it is, and that is what `update` takes. A script that saved `get`'s output as a page needs `--source` added.

The address comes from the title. To choose it, pass `--id`:

```bash
bikeshed publish platform.md --id 01-platform
# published 01-platform v1 — https://bikeshed.now/d/01-platform
```

`publish` says where it filed the document and who can read it there. `bikeshed folders` prints the whole folder tree, or with `--parent <id>` what is beneath one folder, and counts who can read each folder, and `bikeshed folder <id>` names them: filing a document in a folder shares it with all of them, and nobody is emailed. Under a folder shared by link or made public it is readable by anyone holding the link, or anyone, and the output says through which folder. Given a folder's link, `bikeshed folder <link>` lists what that link opens, to read only.

Ids are shared by the whole deployment and never change, so choose one every time: put the date first on something time-bound (`2026-10-09-storage-migration-review`), and the project on something that lives on (`billing-storage-migration`, not `migration`). If the id is taken, the document is still published, at the id plus a few random characters, and the CLI says so on stderr. The id is the document's first address; its owner can give it another later, and the id goes on reaching it.

`bikeshed open <link>` opens a document in your browser, an unlisted one's key included. It opens the browser on the machine that runs it, so an agent in CI or a container should hand you the link instead.

A rename changes the title. `--address` gives the document another address, the part of its link after `/d/`, one no other document holds; only its owner can, up to ten in its life. Its id never changes, and every address it has had keeps reaching it unless its owner retires that one in the app, so links already sent keep working:

```bash
bikeshed rename 01-platform Platform review, second pass
bikeshed rename 01-platform --address platform-review
```

In a folder synced with GitHub, a document also has a file name, its name in its folder and on GitHub. `--file` renames it, if you are one of the document's editors, and on its own: with a title or `--address` it is refused, and a title or an address never renames the file. GitHub follows at the next sync. Outside a synced folder it is refused, as in the app:

```bash
bikeshed rename 01-platform --file platform-review.md
```

Wherever a command takes an id, it also takes the link you were sent. An unlisted document you are not a member of needs the link, because its key is in it; without the key the document answers as an id that does not exist.

```bash
bikeshed comments 'https://bikeshed.now/d/build-estimate?k=…'
```

`bikeshed --help` lists the rest — listing documents, folders, and installing the agent skills a deployment serves.

With `publish --watch --json` or `update --watch --json`, stdout contains one JSON result per completed upload. Watch status and errors go to stderr.

## Forking

To revise a document you can read but do not own, fork it. You get your own private copy, at the version you name or the current one, and it remembers what it was forked from.

```bash
bikeshed fork 'https://bikeshed.now/d/build-estimate?k=…'
# forked build-estimate into build-estimate-x7k2p9 — https://bikeshed.now/d/build-estimate-x7k2p9
bikeshed lineage build-estimate-x7k2p9
# forked from  build-estimate v3  Build estimate   (changed since)
```

`lineage` shows each original you can open, nearest first, and whether the nearest has changed since you forked it. On a document you own it also counts its forks. The author of what you fork sees that it was forked — a count, never who.

## Templates and designs

`bikeshed templates [query]` lists what you can start from: your own templates and design systems, those shared with you, those you have used before, and the built-in ones, each with its id, kind and description, and the designs you applied last first, as Applied lately. `--space templates` or `--space designs` lists one kind. Among many designs, `--facets ground:dark,hue:blue,type:serif,energy:loud` keeps those whose own tokens say so, and `--in recent`, `team`, `yours`, `builtin`, `builtin:<folder>` or `all` pages one list, 25 at a time, with `--cursor` for the next page.

```bash
bikeshed templates invoice
bikeshed get <template-id>          # its brief: how to write a document from it
bikeshed publish page.html --template <template-id> --title "Acme invoice"
# published acme-invoice v1 — https://bikeshed.now/d/acme-invoice
# Template: Invoice v2
# Design: Acme v4 (this folder's design)
```

`--template` sends one `.md` or `.html` as the page of a document made from that template, which brings every other file; a folder or a `.zip` is refused. `--design <id|none>` chooses the design system a new document wears. Without it the document takes its folder's design, else its template's, and the output says which and why. `--as-template` publishes a page or a folder as a template, into Templates. A `DESIGN.md`, or a folder with one at its root, publishes as a design system, and the output lists its checks, one finding to a line.

A design never changes what is already made. `bikeshed restyle <id> <design|none>` publishes a new version with only its design changed; like `commit`, it waits until the review's threads are resolved, and prints the refusal when they are not. `bikeshed folder-design <folder> <design|none>` sets the design that documents published into a folder wear from then on, its subfolders too. `bikeshed mkdir <name> --space templates`, or `--space designs`, makes a folder in that space.

`bikeshed get <id> --file AGENTS.md` prints one file of a version. A file that is not text prints its size and SHA-256 instead, unless `--out` saves it: `bikeshed get <id> --file references/mood.png --out refs/` saves `refs/mood.png` as stored. `--out` saves whatever `get` reads, the page with `--source` too; a folder keeps the file's own name, a file that is already there is replaced only with `--force`, and `--out -` writes the bytes to stdout. A template whose instructions send an agent to a method, as the meeting-notes analyses do, keeps it beside them: `bikeshed get <template-id> --file METHOD.md`. It is never copied into a document made from the template.

`--note "<line>"` on `publish`, `update`, `commit` or `restyle` says what the version is, in one line of up to 200 characters, shown wherever the version is listed.

From `bikeshed-now` 0.25.0 an option the CLI does not know is refused. Before, it was read as `true` and its value as one more argument, so a misspelt flag could publish the wrong thing and still succeed.

## Manage access and folders

`bikeshed access document <id>` and `bikeshed access folder <id>` show the owner, direct grants, inherited grants and effective membership. A document's is shown to anyone it is shared with, with what you may change and the folders other people filed it in; a folder's to its owner. Add or change a direct role with `--add email@example.com,team:design --role editor`; revoke with `--remove email@example.com`. All four roles are supported. Its owner changes any grant; its editors and approvers any grant but the owner's, up to their own role, unless its owner turned that off with `--reshare off`. The owner cannot be removed, and inherited grants must be changed at their source. Newly effective readers receive an invitation when email is enabled.

`bikeshed mv <id> <folder|root>` moves a document you own, which changes who can read it. A document shared with you is filed in a folder of yours instead: it stays where its owner keeps it and is listed in both, and `root` takes your filing out. As its editor or approver, `--role` gives that folder's people access up to your own role (by default your role; `none` lists it only), never its link or public level, and nobody is emailed. `--dry-run` says who would gain and lose access and changes nothing. `bikeshed mv <id> --from <folder>` takes it out of a folder you can edit.

`bikeshed visibility <id>` shows settings. Add `private`, `unlisted` or `public` to change visibility, `--public-edit true|false` to change open editing, or `--expires <ISO-8601 timestamp with timezone|none>` to set or clear expiry. Omitted settings stay unchanged. Changing them is owner-only, including on expired documents; the returned URL includes an unlisted key when needed.

`bikeshed visibility folder <id|link>` does the same for a folder, without `--public-edit`. A folder's link or public level opens everything beneath it to read, without an account: its subfolders, documents filed later, and documents that are private on their own. Its expiry ends only that; the people it is shared with keep their access. `bikeshed visibility document <id>` names a document explicitly, for one whose id is `folder`.

`bikeshed rename-folder <id> <name>` requires edit rights. `bikeshed move-folder <id> <folder|root>` requires being its owner and edit rights on the destination.

`bikeshed trash <id>` moves a document you own to your Trash, and `bikeshed trash folder <id>` moves a folder you own there with everything in it, other people's documents included (`bikeshed delete-folder <id>` is the older name, and now does the same). In the Trash it is yours alone and read-only: links, folder links, its public page and every grant stop working. `bikeshed restore [folder] <id>` brings it back with its sharing, into the folder it was in while that is still there, otherwise to the root. Bare `bikeshed trash` lists what is in your Trash: one list for documents, templates and design systems, each line starting with which it is, or `folder`, and `· built in` beside it for a built-in. A superadmin's lists every built-in in the Trash, whoever owns it, and `bikeshed restore` brings any of them back. Nothing the CLI does deletes anything permanently.

All commands support `--json`. Existing sign-ins work without reconnecting.

## For agents

A deployment serves its own instructions at [`https://bikeshed.now/llms.txt`](https://bikeshed.now/llms.txt), and the skills behind them at `/skills/index.json`. `bikeshed skills install <dir>` writes them where your harness reads skills from, and names any old `bikeshed-*` copies it finds so you can delete them.

```bash
npx -y bikeshed-now skills install .claude/skills --origin https://bikeshed.now   # Claude Code
npx -y bikeshed-now skills install .agents/skills --origin https://bikeshed.now   # Codex, Gemini CLI, Grok Build (ex-Cursor), Copilot and others
```

Name your own deployment if you run one. With no `--origin`, the CLI uses your last sign-in and then bikeshed.now, and those skills name that address.

Everything done with a token is stamped with the channel it came through, so a reviewer can always tell which feedback came from a person.

## Install the Claude plugin

The plugin teaches Claude how Bikeshed works: publishing, answering comments, filing and sharing. It holds instructions only, so connect Bikeshed too. Use one route, not several, or an agent finds each skill twice. `bikeshed skills` prints these with your deployment's address.

| Where | How |
|---|---|
| claude.ai, Claude Desktop | Download the plugin from your deployment's Account page, or `https://bikeshed.now/skills/bikeshed-plugin.zip`, then go to Customize > Plugins > Add > Upload plugin |
| claude.ai, Claude Desktop, on bikeshed.now only | Customize > Plugins > Add > Add marketplace, enter `DeputyHumans/bikeshed-now`, choose Sync, then choose Add beside Bikeshed. It keeps itself up to date |
| Claude Code, on bikeshed.now only | `claude plugin marketplace add DeputyHumans/bikeshed-now`, then `claude plugin install bikeshed@bikeshed` |
| Claude's Free plan | Plugins need a paid plan, so download each skill from the Account page, then go to Customize > Skills |

The marketplace's skills name bikeshed.now, and this CLI sends its stored token to whichever address is set, so on your own deployment use the upload or `skills install` instead.

## Licence

Apache-2.0. The deployment it talks to is the same repository: [DeputyHumans/bikeshed-now](https://github.com/DeputyHumans/bikeshed-now).

### Previous versions and write guards

Use `list_versions({id, limit:20, cursor})` or `bikeshed versions <id|link> --all --json` to discover published history. Pages are newest first, default 20, maximum 50; pass `nextCursor` as `cursor` until null. Each row has a pinned URL. History uses the document's current access rules and expiry. A missing or withdrawn version is an error, never a request for the latest version.

Read a chosen version with `get_document({id, version:"v2"})` and `get_comments({id, version:"v2", includeResolved:true})`, or `bikeshed get <id> --version v2` and `bikeshed comments <id> --version v2 --all`. Read results name `currentVersion` and `isCurrent`; historical write capabilities are false. Existing comments and suggestions remain readable as an archive. Older versions cannot be edited or receive, revise, delete, reply to, resolve, reopen, accept, reject, claim or withdraw feedback. Fork one to make a new, independent document with `fork_document({id, version:"v2"})`.

CLI `get`, `comments`, `fork`, and `open` preserve a version in a pasted `/d/<id>/<version>?k=...` URL. Feedback commands also preserve it as a write guard. `--version` must agree with the URL; conflicts fail. Keys are retained. Document-wide sharing, folder and lineage operations still address the document.

Before changing feedback, read the latest version and its feedback, then pass that `version` to every feedback tool (`--version` in the CLI). Pass `baseVersion` to `update_document` and `commit_draft` (`--base` on `bikeshed update` and `bikeshed commit`). A versioned URL supplies the CLI base too. If the head changes, the server refuses the write. Read the new head and reassess the request; never silently redirect a historical request to it.
