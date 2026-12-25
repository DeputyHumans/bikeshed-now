# bikeshed

Publish a document to [Bikeshed](https://bikeshed.now), then read the comments people leave on it, each with the exact sentence it is about.

```bash
npm i -g bikeshed-now
bikeshed login
bikeshed publish proposal.md --title "Storage migration"
```

You need Node 22 or later. It works with [bikeshed.now](https://bikeshed.now) or a Bikeshed you host yourself: add `--origin <address>` to `login`.

[Every command](https://bikeshed.now/d/docs-reference#commands) is in the reference, and `bikeshed --help` lists every option. [Bikeshed for developers](https://bikeshed.now/d/docs-developers) shows them at work.

## Sign in

`bikeshed login` opens your browser. Choose **Approve**, and the terminal saves a token that only you can read. An agent can run `npx -y bikeshed-now login` for you: you approve in your browser, and the token never appears in its output.

- **Over SSH,** create a token under **Access tokens** in [Account](https://bikeshed.now/account) and run `bikeshed login --paste`. Browser sign-in needs the browser and the terminal on one computer.
- **In CI,** set `BIKESHED_ORIGIN` and `BIKESHED_TOKEN` instead of signing in. They come before whatever `login` saved.
- **To see who you are signed in as,** run `bikeshed whoami`. It names the account and where the token came from, and exits 1 if the sign-in no longer works.
- **To sign out,** run `bikeshed logout`. It revokes a token from browser sign-in. A pasted one is only forgotten, because CI may be using it too: revoke it in Account.

A token carries your own permissions and no more.

## The review loop

```bash
bikeshed publish proposal.md --title "Storage migration"
# published storage-migration v1 — https://bikeshed.now/d/storage-migration

# Wait for comments, then read them.
bikeshed changes storage-migration --since last --wait
bikeshed comments storage-migration

# Answer each thread, then publish the revision.
bikeshed reply storage-migration <thread> "Rewritten to describe the dual-write period."
bikeshed resolve storage-migration <thread>
bikeshed update storage-migration proposal.md --base v1
```

- **Reply before you publish.** A thread belongs to the version it was written on.
- **`--base` names the version you revised.** If somebody has published since, the update is refused instead of replacing their work.
- **Identical content makes no new version,** so `update` is safe in a loop and in CI.
- **If you can suggest but not edit,** propose each change: `bikeshed suggest storage-migration "a single weekend" --with "2 weekends"`. If you can approve, `accept` and `reject` decide them, and `commit` publishes the result.

`--note "<line>"` on `publish`, `update`, `commit` or `restyle` says what the version is. `bikeshed versions <id>` lists them.

## Publish files and folders

A document is one `.md` or `.html` file, or a folder or `.zip` with `index.html` or `index.md` at its root and everything the page uses beside it.

```bash
bikeshed publish ./deck                  # a page with its pictures, styles and scripts
bikeshed update deck ./deck              # the whole folder again
bikeshed update deck index.html          # the page; the rest is kept
bikeshed update deck img/chart.png       # one picture; the rest is kept
bikeshed update deck index.html --watch  # publish on every save
```

- **Limits:** 500 MB and 2,000 files a version, 200 MB for a picture, film or recording, and 25 MB for everything else together. A large upload picks up where it stopped if the connection drops.
- **Left out of a folder:** dotfiles such as `.env` and `.git`, `node_modules` and symbolic links. It says what it left out.
- **A folder replaces every file** but the document's `AGENTS.md` and its design, which stay unless the folder has its own.

## Ids, links and who can read it

`publish` prints the address, where the document is filed and who can read it there. Filing a document in a shared folder shares it with that folder's people, and nobody is emailed.

- **Choose the id** with `--id`. Put the date first on something time-bound (`2026-10-09-storage-review`) and the project on something that lives on (`billing-storage-migration`). If it is taken, a few characters are added and it says so.
- **Use a link anywhere a command takes an id.** A document shared by link needs its link, because the key is in it. Quote it, so your shell leaves the `?` alone.
- **`bikeshed folders`** lists your folders, with how many people can read each. `bikeshed folder <id>` names them.
- **`bikeshed stats`** counts what you own: how much space it takes, which documents are the largest, how many are open to anyone, and how much they are read.
- **`bikeshed access document <id>`** shows who can read a document, and `--add`, `--role` and `--remove` change that. `bikeshed visibility <id>` sets the level.

## Read a document

`bikeshed get <id>` prints a Markdown document as its source, and an HTML one as a Markdown reading for agents. To revise an HTML page, take the original:

```bash
bikeshed get storage-migration --source --out index.html
```

`--file <path>` reads one file of a document, and `--version v2` an older version. `--out` never replaces a file that is there unless you add `--force`. `--all --out <folder>` saves every file of a version at its own path, so you can take a whole design system, with its components, scripts and pictures, in one step:

```bash
bikeshed get <design> --all --out ./design
```

The `_design/` folder in a saved document or template is written by Bikeshed. Leave it out of anything you send back.

## Templates and designs

```bash
bikeshed templates invoice               # find one; `get` prints how to fill it in
bikeshed publish page.html --template <id> --title "Acme invoice"
bikeshed restyle acme-invoice <design>   # change only how it looks
```

`--design <id>` on `publish` chooses the design a new document wears. Without it, the document takes its folder's design, or else its template's.

## For agents and scripts

- **`--json`** works on every command. With `--watch` it prints one result a line for each upload, and status goes to stderr.
- **Agents read [`/llms.txt`](https://bikeshed.now/llms.txt).** `bikeshed skills install <dir>` installs the skills behind it. [Work with your agent](https://bikeshed.now/d/docs-agents#skills) has the step for each app, the Claude plugin included.
- **Everything done with a token is marked as an agent's,** so a reader can always tell which feedback came from a person.
- **Nothing here deletes anything forever.** `bikeshed trash <id>` moves a document to the Trash, and `bikeshed restore <id>` brings it back.

## Licence

Apache-2.0. The source is [DeputyHumans/bikeshed-now](https://github.com/DeputyHumans/bikeshed-now), with the site it talks to.
