# Changelog

Notable changes, newest first. This project follows [semantic versioning](https://semver.org/), and — because a document format and a wire format are both public API here — treats the following as breaking:

- the content-hash framing (SPEC §9), because it decides whether a republish deduplicates,
- the MCP protocol version and tool schemas (SPEC §19),
- `docs/architecture/spec.md` section numbers, which are cited from a hundred source files: append, never renumber.

A Markdown renderer bump is **not** breaking, but it is a migration: the rendered bytes are part of the content hash, so every Markdown document's next save mints a new version. `docs/operations/overview.md` says how to plan one.

## Unreleased

### Added

- **GitHub sync: a folder can be connected to a branch, and what it holds is sent there. Off unless `BIKESHED_GITHUB_SYNC` is set.** While the flag is off, or for anything outside a synced folder, nothing changes.
  - **The flag.** `BIKESHED_GITHUB_SYNC` takes `off`, `superadmins` or `everyone`, and `GET /github` tells the caller whether it is on for them, which it is only once the deployment has registered its GitHub App and deployed the App's three `BIKESHED_GITHUB_*` values.
  - **A marker on everything inside a synced folder, which follows it through every move.** A folder or document made there, in the browser, by an agent, from a template or as a fork, has it from the start, and one made by any other path is marked when its first version arrives, in a transaction that reads it again, so a document moved out of the tree or deleted forever meanwhile is left alone. A folder synced on its own can't be moved inside another synced folder. Inside a synced folder, a folder's name has to work in a clone on every computer, so a name with `:`, `?` or another character Windows or a path forbids, a control character, a leading dot, a trailing dot or space, a name Windows keeps for itself such as `CON`, `COM0` or `CONIN$`, or over 255 bytes is refused when it is typed, in the browser or by an agent, as is a name a folder beside it has in any letter case, or a document beside it sent to GitHub, with or without its extension; a folder moved in from outside brings its names, and is refused once with each listed and what is wrong with it, up to ten, while a name that came from GitHub is kept and a mapped folder's own name is never judged. A document already sent to GitHub moving into a synced folder is refused, naming the other, when a folder or document there has its name. A document's file name, its name in its folder on both sides, can be seeded from its title: lower-case, letters, numbers and the marks on them of every script kept, anything nobody can see such as an emoji's variation selector left out, everything else a hyphen, at most 100 characters and 200 bytes, never parting a letter from its marks, `.md` or `.html` by its format, `README.md` for a Markdown document called README, and `-2`, `-3` for a name its folder already holds. An item keeps the sync status beside its marker only while it stays with one connection: a move to another, or a synced folder marked again for another, drops it. The marker names its connection by an opaque hash of the repository's id and the branch, as the records' ids do, so a branch such as `release/1.0` or a path such as `docs/handbook` makes a valid record, and the marker on an item inside a synced folder says that it syncs but not where; only the connected folder's own marker names the repository, the branch and the path, to whoever can read it. A connected folder carries it from the moment it is connected, and everything inside from when the reconciler has marked it, and anything outside a synced tree is written exactly as before.
  - **Changes inside a synced tree become kicks for the reconciler to act on.** A version, a withdrawal, a move, the Trash and a restore are seen through the document's change log, and a folder's rename, move, Trash or reach through its own write, so no write path needed a hook. Each is one record per event and connection, deleted after a day, holding no content. A change GitHub made is not one. With the flag on, each event they look at costs one read, or two for a move or a document's first version, and nothing outside a tree is written.
  - **The operator registers the GitHub App with one command, and setup makes room for its secrets.** `scripts/github-app.mjs --account <email> --project <id>` opens GitHub's manifest flow through a one-shot page on the operator's own machine, which answers only at its own `127.0.0.1` address and stops after ten minutes, stores the private key, webhook secret and client secret as new versions, and prints the three `BIKESHED_GITHUB_*` lines without writing a file. If it stops part way, it says which secrets it stored and how to add the rest by hand, a webhook secret being one the operator makes, since GitHub does not. `--dry-run` shows the manifest, which asks for no workflow or administration permission. `setup.mjs` creates the three secrets holding a single space, as it does for email, because every functions deploy checks every secret the code declares, bound to a function or not. A registration that timed out is never stored afterwards.
  - **A client for GitHub, as the App and as the person.** It signs the App's own token, asks for an installation token limited to one repository and the four permissions sync uses, exchanges a sign-in code, and follows a list's pages, each request with a 10 second timeout, no redirects and a 5 MB cap on the answer. A failure says whether asking again could help. Tests replace its transport, and a deployment's environment can never point it away from GitHub, only the emulator's can. It can now write too: a POST or PATCH sends a JSON body through the same request path, so the same timeout, redirect, size and error rules apply, and an error names the wait GitHub asked for. A file's git blob SHA (`gitsha.ts`) is worked out locally and pinned to what `git hash-object` prints, so a file GitHub already holds is never sent again, and a file with a NUL byte or invalid UTF-8 is binary, as git sees it.
  - **GitHub's signed deliveries turn into kicks.** `POST /github/webhook` checks the signature over the raw bytes, answers 404 until the flag, the App and all three secrets are in place, and kicks a connection for a push to its branch or a change to its installation or repository, once per delivery, and for an installation event that names its repository, so installing the App again starts a pass at once. `GET /github` now says `available` only when the secrets are deployed too.
  - **Connecting starts by proving which repositories the person can push to, for the account that asked.** A folder's owner starts from a folder that is neither in the Trash nor built in, and GitHub's sign-in or install page sends the browser back through `/github/callback`, which writes nothing and hands the code to the folder's page in the address's fragment, which no browser sends a server, so the code never reaches the folder page's request, its log or a cached address. Only the Bikeshed account that started can finish, so a GitHub link carrying someone else's flow is refused and its code never exchanged, and a reload, Back or two tabs exchange the code at most once. What comes back is the person's GitHub login and the repositories they can push to, read 100 at a time up to 1,000 for each account or organisation the App is on, and said to be incomplete past that, kept for thirty minutes; GitHub's token for them is used once and never stored. Every `POST /github` op now takes the account's ID token from Bikeshed's own page, as the consent page does, never the session cookie or a personal access token.
  - **Connecting maps folders to paths on a branch, never nested and never overlapping.** A folder's owner pairs each of their folders with a path on a branch of a repository they proved they can push to, the repository's root included. It is refused, in plain words, for a folder in the Trash or built in, a branch that isn't there, `.github` or any path with a part that starts with a dot, since sync never writes one, a path that is a file or already holds Markdown or HTML pages outside dot-folders such as `.github`, which sync leaves alone, a public or internal repository while a folder isn't public, a folder already synced, inside a synced one or holding one, a folder beneath one whose name won't work in a clone on every computer or that a folder beside it shares in any letter case, listing up to ten by their paths before GitHub is asked, and a path that is, holds or lies beneath one already connected on that branch, whoever connected it and in whatever letter case. One transaction decides and writes it all, so two people connecting overlapping paths at once leave one connected and tell the other why, and a refusal writes nothing. Each connected folder is marked as connecting, and connecting changes no folder's last-edited time.
  - **The reconciler marks and unmarks connected trees in the background, one pass per branch at a time, and the folder's owner can manage it.** Each kick runs a pass that holds the connection for up to ten minutes, so a second kick meanwhile asks the first to look once more rather than doing the same work beside it. It asks GitHub, as the App, whether the installation and the repository are still there, records a renamed repository or one whose visibility changed, and checks each folder and the account that connected it; then it marks a new tree, walking it again until a walk changes nothing, and unmarks a removed one. A long tree is walked in chunks, each pass stopping at eight minutes, even among the thousands of documents of one folder, and handing over to the next where it stopped; a walk never goes into a folder that is another mapping's root, so a tree nested inside one by any path is neither read nor written by it. Sync pauses, deleting nothing, when the flag is turned off, the App is removed, the repository is deleted, archived, or made public or internal while a folder isn't public, or a folder goes to the Trash or its owner can no longer sync it; the folder shows why. Most pauses clear by themselves once the cause has gone, and for any pause the system made, the folder's owner can press Sync now once they have fixed the cause. The App installed again under a new installation is found through the repository, and the connection carries on with it; the owner check follows the account rather than the address it connected with, so an account that moves to a new address keeps syncing; and a folder that changes owner starts a pass. `POST /github` gains `status`, which tells anyone who can read a synced folder the repository, branch and path it syncs with, and `pause`, `resume`, `remove`, `syncNow` and `disconnect` for the person who connected it or whoever owns the folder now; resume refuses a pause the system made and says what clears it, and sync now starts a pass that checks it again once it is put right. A removal takes away only its own connection's markers, so a folder connected again to another branch keeps the new one, and a folder being removed says so, even while its connection is paused, rather than asking for a Sync now that would be refused.
  - **A folder's owner connects it from the folder's menu, and manages the connection from the same place.** Connect to GitHub… shows only to the folder's owner, once `GET /github` says sync is on for them, and never on a built-in folder or one inside a synced folder, so everyone else's menu is as it was. It goes to GitHub and back, takes GitHub's code out of the address before exchanging it, once, opens again only once `GET /github` says sync is on for the account, so a link made to look like a way back shows nothing where it is off, and asks for the repository, the branch and each folder's path, with more of the person's own folders on the same branch if they like, and says so when GitHub had more repositories than it lists. It puts who can read each folder here beside who can read the repository on GitHub, and won't go on with a public or internal repository until every folder is public, offering Share and carrying on after it. Then it shows each folder connecting until it is connected. On a synced folder the item reads GitHub… and lists the folders the person manages on that connection, each with its state and, for a pause, what to fix, with Pause, Resume, Sync now, Remove, Add a folder and Disconnect; a pause the system made offers Sync now in place of Resume, which would only refuse it, a folder still connecting offers it too, and a folder whose marker no longer names the connection says it is disconnected, whatever the last answer said, so one removed from another tab or connected again elsewhere offers nothing more. Remove and Disconnect ask first, and delete nothing on either side. The consent page and these ops send the account's ID token through one helper.
  - **Connecting is checked end to end in a real browser, against a fake GitHub.** The e2e harness gains `--github-fake`, which runs a stand-in for GitHub's sign-in, install page and API beside a stack and gives its functions an App made for that stack, its keys and secrets made at start and kept out of the repository. A spec connects a folder through the real pages, is refused a public repository for a folder that isn't public, sees the folder connected once its tree is marked, sends a signed push that makes one kick, disconnects and sees every marker go; shows that an account sync is off for is never offered it; and shows that a flow one account started is refused to another account that comes back with its link, whose code is never exchanged. The fake takes commits as well, as GitHub's Git Data API does, and keeps each with its tree, so a second spec sends a connected folder to it through the real pages and reads every commit back: one commit with no author for the folder's Markdown document and page, its image as a blob, nothing of a document whose `AGENTS.md` holds a credential; nothing moved by a new title and address; one commit each for a version and a move; a page GitHub changed held and its file left as GitHub has it; and a refused push that pauses the connection until Sync now lands it.
  - **A synced item's files have a layout a person would have chosen.** A document is one file in its folder, and becomes a directory of the same name, with the version's own paths inside, once it holds more than its page or an `AGENTS.md` at its root. A template or design is always a directory, named exactly as it is: one named `notes.md` is `notes.md/`, where a document's directory drops its page's extension, and GitHub's rename of that directory comes home as its new name, extension and all. A Markdown document's rendered page, `_design/**`, and a design's `index.html` and `exports/**` are never sent, and neither is anything a folder upload leaves out.
  - **A version's files whose names would break a clone are left out, never renamed.** Of two paths that differ only in letter case or composition the later is left, and so is any path with a segment a Windows or macOS clone cannot hold (`a:b.png`, `CON.txt`, a trailing dot or space). The page itself is never given up for another file, and a page whose own path cannot be held sends nothing.
  - **What goes to GitHub is decided without ever overwriting anything there.** Each pass compares what Bikeshed holds, what was last agreed and what the branch holds. A document changed in Bikeshed is written while GitHub still holds what was agreed; one whose file GitHub changed meanwhile to something Bikeshed doesn't hold is held, and nothing of it is written, not even its other files, while a file GitHub changed to just what Bikeshed holds counts as agreed. A file Bikeshed doesn't own in the way is never replaced, though one already holding the same content is adopted. A document gone from Bikeshed loses only the files its record names, never a loose image beside them. A move or rename is a delete and an add, read as a move. A document refused, for a credential in a file that lands as an AGENTS.md, CLAUDE.md or GEMINI.md in any letter case, judged by where it lands so that a page titled Agents, which lands as agents.md, is read too, a folder name a clone can't hold, or no file it can send at all, writes nothing and leaves what it sent before untouched; one with a file over 100 MiB or with a name a clone can't hold sends the rest. Two documents wanting one path in any letter case clash, and the one already there keeps it; clashes settle the same way however the paths are spelled and on every pass, and each refusal names the lowest document that really holds a clashing path. A second plan over the first one's result writes nothing, and documents whose paths clash, before or after, go to GitHub in one commit, so a pass split over several commits never leaves a document half sent, a path half handed over or a refusal naming the wrong document. A plan that cannot settle refuses every document still in a clash rather than stopping the pass, and says so; and a dense set of two thousand documents fighting over one name settles in about a second.
  - **Each pass sends its changes to GitHub as one commit, which GitHub signs as the App and marks Verified.** The commit has no author or committer of its own. Its subject says what changed, or gives a new version's note, with `docs: ` in front on a branch whose recent subjects are mostly conventional, and its body names each document and the person behind it by the name they chose in Bikeshed, never by an address. A document going out for the first time gets its file name then, once, beside its folder's other names, and yields to a folder of the same name. A folder that turned less public than its repository after the pass began pauses before anything in it is read. Before the commit is made the repository's visibility is read again, live, and before the branch moves the commit is written down on the connection, the visibility read once more and the lease checked. So a crash on either side of the move neither makes a second commit nor loses what was agreed, a pass that lost its lease moves nothing, and a repository that turned public while a folder in the commit isn't pauses that folder instead, with no commit made for GitHub to serve by its SHA. A branch that moved meanwhile is read again and the pass starts over, holding whatever GitHub changed. A branch that refuses the push while its head stays put pauses the connection `protected`, which is tried again at most every ten minutes, or at once from Sync now. A blob, tree or commit GitHub refuses for good pauses it `write-refused` the same way, judged by GitHub's answer and never its words, and a mapped folder holding more files than can be listed at once pauses it `tree-too-large`, tried again at most once an hour, or at once from Sync now. A rate limit GitHub marks as one is no pause: the wait it asks for, at least a minute and at most an hour, is kept on the connection, and until it runs out no pass asks GitHub anything, the platform's retry doing the waiting while what was done is kept. Each upload, tree and commit starts at least a second after the last, as GitHub asks. A retry that finds nothing waiting to be sent clears any of the three, so the folder's own state shows. Every pass moves a commit forward and the next keeps what it did: each file's git SHA, and whether it is text, is kept once worked out, in its item's record and, for a week, for the connection, and a pass reads the connection's only for files it would send that no record names. Each blob uploaded is remembered and isn't sent again within 24 hours, unless GitHub refuses the tree once with no recent reset, so a commit lands once its last blob is up. A tree GitHub refuses with 422 while it names remembered blobs may mean GitHub lost one, though its answer doesn't say so: the first such refusal forgets them and sends them again, with no pause, and another within a day of that, or naming only blobs remembered since, pauses the connection `write-refused` until a push lands. Any push that lands ends that wait, and so does a loop that finds nothing to write, so a blob GitHub loses later is forgotten and sent again once more. Reading stops 300 seconds into a pass, keeping what it worked out, no blob starts after the pass's deadline and no write that couldn't finish before it must stop: the pass hands over to a continuation instead. A write is given a second more for each megabyte it sends. A commit carries at most 300 paths, 20 MiB of inline text and 200 MiB of blobs, every binary file and every text file over 512 KiB counted, and documents whose file lists hold 4,000 files between them, so the record written before the branch moves stays well inside Firestore's limit; a group bigger than that goes alone, and the next loop takes the rest. Records are written in transactions kept well inside Firestore's limit by weight as well as by count, and a tree lists its deletions first. Text goes inline and anything else as a blob, and a file the branch already has is never uploaded again. Each document's status and each folder's list of what isn't synced are written only when they change, never moving `updatedAt`, and a document whose status needs nothing is not read again for it. Removing a folder's sync forgets what was agreed and sends nothing, and a document moved out of a synced folder, or into the Trash, is removed from GitHub. A kick from a change in Bikeshed or from a continuation, under a minute after a pass found the repository fine, doesn't ask GitHub about it again; a delivery from GitHub, a connect or an op always does.
  - **Connecting warns when a branch has rules, and a connection links to its folder on GitHub.** Before Connect, the last step asks GitHub whether rules or protection that could refuse a push apply to the branch, leaving out rules no push of the App's ever meets, such as blocking force pushes or deletion, requiring a linear history or requiring signed commits, and if so says that Bikeshed's App must be allowed to push to it or the first push will be refused; connecting stays allowed, and a failed check says nothing. A refusal that lists names, such as a folder name that won't work in a clone, shows them as a list under its sentence. The manage view says what to do when GitHub refused a push to the branch, with Sync now beside it, and each mapping has an On GitHub link to its path on the branch, opening in a new tab.
  - **A repository's visibility is read right before its commit, and every record stays well inside a megabyte.** The second GitHub asks for between content POSTs is now waited out before that read, not between it and the commit, so the read, the lease check and the commit follow one another, and the branch's move waits its second just as early, before its own last read, and not after it. A commit's documents hold at most 512 KiB of record bytes beside the 4,000 entries, each one's main path counted with its files, since the record written before the branch moves names it too, and a document whose own record would weigh over 768 KiB, its paths and the key it keeps each file's SHA by counted as they are, is refused `paths-too-long`, whose old record stays.
  - **A synced item's record says what the screens need.** A document's status also names the version GitHub holds, `version`, and the files, paths or names its reason is about, `detail`, at most five of at most 300 characters and never for a name clash, whose detail is another document's id; both go when the status does. A document left in a subfolder that went to the Trash loses its status too, however the walk missed it, read by id under the lease and only while it still carries this connection's marker. Each entry of a mapping's list of what needs attention carries its document's `detail` too, cut the same way, so the manage view names the file or folder at fault. A mapping's root folder shows the repository's visibility and how many of its documents need attention, in all and in each folder beneath it, counted from every item and not the fifty its manage list holds, at most 500 folders named, and writes neither again when they have not changed. A change to nothing but that status kicks nothing.
  - **The server's management ops speak in codes, and only to the right people.** Resume refuses a pause the system made with one fixed sentence and a `reason` code, naming no repository, and the old per-pause sentences are gone; the app words them. A manager's status lists each mapping's capped `attention`, each entry with its `detail`, and its exact `attentionCount`, which a reader never gets. A connector who has given a folder away manages its mapping only while they can still read the folder. `GET /github` also answers `web`, GitHub's address, so the app links to it and an e2e stack links to its fake.
  - **Every word the app says about sync is in one module.** Chips, each reason's fact and fix, the pause sentences and the audience lines come from `workspace/sync.ts`, and a refusal's code is said there rather than by the server's sentence, unless the app doesn't know the code, when the server's sentence stays. A chip is a button with the words in its accessible name, and says GitHub only for a document that is synced at its current version; the app also takes GitHub's web address from the server, so an e2e stack links to its fake.
  - **The manage view lists what needs attention under each folder, and has a file of its own.** Each line shows the documents the server listed (up to 50) with their repository path, a colon a screen reader hears too, and the fact their reason states, naming the file or folder at fault and never the document's own path, then "and 10 more" when the folder's exact count passes the list; an entry written before entries carried what they name says its fact without a name. A folder whose row reads Disconnected lists nothing, while one being disconnected keeps its list. The links to GitHub use the website address the server gave. The view moved out of the dialog's file, `GitHubManage.tsx`, unchanged.
  - **Each synced item shows where it stands, and the people who can fix a document are told how.** Documents and folders in a card or a row, the open folder's header and the viewer's toolbar carry a chip: GitHub, Waiting, Refused, Partly sent, Paused, Connecting, Disconnecting, or "n need attention" on a folder. Inside a connected folder everything that is fine is left unmarked, so only what is waiting, refused or partly sent, and the folders that hold such documents, stand out; Recent, Shared with me and Everything mark them all. A document reads GitHub only once this very version is there, and in the viewer a version still on its way reads Syncing, where the person's list holds the folder it syncs through; with that folder out of sight it wears no chip, since a pause there couldn't be seen. A document in the Trash, put there itself or with its folder, wears no chip and has no banner, in the viewer too, since its row in the Trash says what happened to its files. A credential's chip, which every member sees, names no file; the banner for its owner and editors does. Several files over GitHub's limit "stay in Bikeshed", and one bad file name is said in the singular. On a phone the chip's label is hidden and its name stays on the button. An owner or an editor of a held, refused or partly sent document also gets a banner above it that says what is wrong and then what to do, with Open on GitHub for a change made there; a reader sees the chip and its sentence and no banner. A page with no synced item draws exactly what it did, and no list asks the server anything.
  - **Wherever Bikeshed says who reads an item, a synced one says who reads it on GitHub too.** The first-publish notice, the Publish button and Put in add "It also goes to acme/handbook on GitHub.", Share gets a row after the owner naming the repository and who can read it there, a synced root whose repository is public or internal is warned in Who can see it that it has to stay public, Move says what going into, out of or within a synced folder does on GitHub as the target changes, and none of them promises a send while a folder's sync is being disconnected. A Trash row says a synced item left GitHub with it only under a folder still syncing that the person can see; under one in the Trash or not syncing it says the item stays on GitHub meanwhile, under one out of sight what Bikeshed does, for a document that never reached GitHub that it was never there, and for one held that it stays; a mapped root's own row says its sync is paused. Where the root folder isn't in the person's list the words say GitHub without the repository, and an item with no marker shows exactly what it did before.
  - **What people see of a synced folder is checked end to end, in a real browser against the fake GitHub.** A spec connects a folder kept in a folder of its own, has GitHub change one of its documents and a credential refuse another, and reads every screen: the root's card in its parent says GitHub and "2 need attention", inside the folder only the waiting and the refused documents wear a chip, Recent says GitHub, the owner's banner gives the fact then the fix and links to the fake, and on a phone keeps its button's words whole and clear of the sentence, a reader gets the chip and its fact and no banner, a new version reads Syncing until the fake has its commit, Share and Move say what GitHub means, and a document trashed with its subfolder keeps its marker and that it was sent, and no status. Five negative controls plant the bugs those checks exist for. The GitHub specs share what they do through the pages from one module, and the connect spec now expects what `GET /github` and a synced item's record have said since this stage: GitHub's address, the version GitHub holds and the repository's visibility.
  - **The client can read a file's bytes, waits out GitHub's secondary limit, and lets a removal through a wait.** A raw read asks for GitHub's raw media type and refuses an answer over the size it names, a 403 or 429 whose words say "secondary rate limit" and that names no wait is kept as a wait of a minute and not as a refusal, the branch's ref update is spaced a second after the last write like the rest, and a mapping being removed is unmarked and deleted even while a wait lies ahead, since that asks GitHub nothing, unless it has a pull request of Bikeshed's open, which it closes first; a removal that finds its connection still in use says "Try again in a few minutes".
  - **Each mapping reads only its own part of the branch, and a branch that is gone or can't be read pauses instead of being skipped.** A pass walks each mapping's path one folder at a time and reads whole only the folder it names, so a repository far larger than what is mapped no longer pauses `tree-too-large`, which now means a mapped folder itself holds more files than GitHub lists at once, and says so; a file or a submodule where a mapped folder should be stands in the way of its documents, which wait `taken-on-github`, and so does a file under the mapped folder spelled in another letter case or Unicode form, which a clone on macOS or Windows would put in the same place, while a folder by another name is never read; a document moved in from another mapping still has its files there deleted. A branch GitHub no longer has pauses the connection `branch-gone`, read again by every kick, and a read of the branch or of a folder GitHub refuses for good pauses it `read-refused`, tried again at most every ten minutes or at once from Sync now; neither removes anything, a commit written down before the branch moved waits for the pass that can read it, and both clear on the next pass that reads the branch whole. Connecting refuses a submodule at the path or above it, as it does a file, and judges a file or pages there, and an overlap, as a clone on macOS or Windows would, in any letter case and either Unicode form. A document's record is weighed by the keys it really keeps, not by a guess per file, so one whose version keeps its files under a prefix of its own, with long keys, stays inside Firestore's megabyte, while a document of 2,000 files with long paths is still sent.
  - **GitHub can act as a synced folder's owner, and a document's file name can change without a version.** Taking changes in uses them. A change GitHub makes reads as the owner on its own channel, `github`, with words saying who pushed which head, such as "GitHub, pushed by @dana (1a2b3c4)", and the app's badge for it says GitHub, with those words as its title, never agent. A push to a connected branch keeps who pushed it and its head on the connection, from the webhook's authenticated sender and never a commit's email. An update can now leave out files of the version it replaces, though never its page, and a version records the commit it came from and how many open comments stayed behind, only when one is made. Renaming a document's file writes the name and a `file.renamed` event for its editors at once, which the Activity panel reads as "renamed its file to …", mints no version and leaves trust as it was, an expired document's too; it is refused when anything in the folder has the name, and a name that came from GitHub is kept as it came, a folder's included.
  - **What GitHub changed in a document both sides have comes home.** Before sending, each pass reads each connected folder's part of the branch and compares it with what was last agreed and what Bikeshed holds. Where only GitHub changed a document, an edit becomes its next version with GitHub's exact bytes, made by the folder's owner on the `github` channel, naming GitHub's commit and how many open comments it left on the version before; a rename renames its file without a version, a move moves it, into a folder made with GitHub's name when Bikeshed has none, and a deletion puts it in the Trash. Each goes through the same gates as any update, and a document that can't take GitHub's change waits and says why: someone is editing it, a suggestion or accepted suggestions are waiting, it has expired, or the folder's owner can't edit it; a file of it on GitHub holds a credential, is in Git LFS, is a link or a submodule, or is too large; GitHub's version is one Bikeshed can't take as it is, such as a DESIGN.md that won't compile, naming the file and tried again on the next pass; its page is gone while its other files remain; or it is someone else's, which GitHub removed or moved, and waits for its owner, though a content edit to it still comes in. GitHub's files are read before anything of a document is written, so a file Bikeshed won't take holds all of its change, a rename included, while a rename, which is no edit, comes in even when a gate in Bikeshed then holds its edit, which waits with GitHub's place kept; a push that would remove many documents at once puts none of them in the Trash, and a pass takes at most 100 documents and 200 MiB of GitHub's files a loop, the rest in the next. The same pass then records the agreement, so nothing goes back to GitHub, and a push that lands while a pass is sending starts the loop over, so its change comes home before anything is planned against it. A version a Bikeshed commit carried names that commit too, also when the next pass finds the commit landed after a crash, and a document that is a directory on GitHub stays one when GitHub shrinks it to its page. A file GitHub adds to a directory document that has a draft in Bikeshed holds it as changed on both sides, as an edit there does, where until now it read synced while GitHub had a file Bikeshed hadn't.
  - **A push that would remove many documents at once stops and asks, and so does a synced folder gone from GitHub.** When a push would put more than five of a synced folder's documents in the Trash, or two or more that are a fifth of them, that folder pauses, and nothing of it goes to the Trash or back to GitHub, though GitHub's edits beside them still come in. Its manage view says how many documents GitHub removed, from where and in which commit, with two answers where Sync now was: Put them in the Trash lets the next pass trash up to that many, and Put them back on GitHub has the next pass send every one of them to GitHub again, however many, each only while GitHub leaves that folder as it was: a push that changes the folder first has its removals weighed afresh, and asks again where they still trip the breaker, so neither answer ever reaches what a later push removed, while commits elsewhere in the repository, Bikeshed's own among them, leave an answer standing. Documents only their owners can put in the Trash, which wait for them, never count towards it. The question stays until one of the two is chosen: pausing the folder by hand, or anything else that would pause it, leaves it in place. A synced folder whose path on the branch is gone, or is now a file, while its documents were sent there pauses instead, removing nothing, until the folder is back on GitHub or Put them back on GitHub sends it all again, unless it is back on GitHub by then, when it comes home as GitHub holds it; a folder connected to a path GitHub doesn't have yet is not gone. A folder GitHub removed also stays, with everything in it, while Bikeshed moves it, or moves a document or a folder into it, during the pass, and a synced folder of another connection inside it is left where it is.
  - **A folder waiting on the breaker, or gone from GitHub, keeps its place in GitHub's history.** A rename GitHub makes while a folder waits for Put them in the Trash or Put them back on GitHub, or is paused by its owner, or inside a folder it puts back, is followed once the folder is read again, and never read as a removal or sent back as a second copy: a folder only ever compares from a head it has read, so a pass for another folder that moves the branch on no longer takes its place, and a file Bikeshed sent it after that head is compared from the commit that sent it too.
  - **What GitHub changed is agreed in the same write as the version it makes.** A pass that stops right after taking GitHub's change, a folder the breaker pauses in that pass, or a move made in Bikeshed meanwhile no longer leaves the document held as changed on both sides when only GitHub changed it. A document moved in Bikeshed goes to its new place on GitHub with every file GitHub gave it, leaving none behind, and someone else's document GitHub renames after editing it still waits for its owner to move it.
  - **Written down:** ADR 0053 (a synced document has a file name, and nothing else renames it), amended for how a name is seeded as built; ADR 0054 (a folder can be kept in step with GitHub, and Bikeshed stays home), amended for commits the App makes with people named in their messages, `protected`, a refused push judged by the head and progress kept across passes, and for who reads a synced item on GitHub, said without a head count, which GitHub gives no way to make with an App's token; ADR 0040, amended so no email enters git; and SPEC §27, which now specifies the routes, connecting, the records, the reconciler's lease and its pauses, sending, from a document's file name and layout through the plan, each commit and its message to how each document stands, and what people see: the chips and which one wins, the counts on a folder and why they need not add up, the banner and who gets it, what each reason says, `GET /github`'s `web`, the pause codes in a refusal, who manages a mapping, and who reads an item on GitHub, with §13, §17 and §26 pointing to it. The threat model covers a connect flow finished by another account, a replayed delivery, who learns where a folder syncs, what a root's readers learn from its counts and a document's from its status, who manages a mapping, and what sending puts on GitHub: a synced folder's documents and the names people chose, never an address, nothing GitHub changed ever overwritten, but for a document that left the folder or that a public repository may no longer hold, whose files go from wherever GitHub moved them, a credential refused, remembered uploads trusted only to exist, and what the App may write. The operator's runbook says where the App's two addresses are and how to check them, how to check a connection and its first commits on a private test repository, what to do when one goes wrong or a document waits, what an owner sees of a pause or a waiting document and where, and what only a real deployment can show; the monitoring guide names the log lines to watch, sending's included, and the verification guide walks connecting, sending and what people see against the fake GitHub. Taking changes in is written down as built: SPEC §27 gains "Taking changes in", how a pass reads GitHub's compare and files, where GitHub has a document, what comes home for the owner's own document, somebody else's and one somebody filed there, the breaker and its two answers, a folder gone from the branch and what each refusal holds a document for, with the records' new fields, the `path-gone` and `deletes` pauses, every new reason's words, a document's sync home and `via`, the kicks that writes no trigger reads make and the nudge, a paused folder left as it is on GitHub, the two removals that take a file GitHub changed off the branch, GitHub's secondary limit as a minute's wait, what History, Recent and the comments banner show of a version GitHub brought in, and the commit link that follows the document's root as it is now; ADR 0053 is amended because `file.renamed` is made and a rename made on GitHub comes home, ADR 0054 for taking changes in as built, and ADR 0055 because a listing syncs as far as it shares; the threat model's repository pusher now writes into Bikeshed, bounded by the owner's gates and the breaker, with a paused folder's copy stated as an accepted residual and a document at home past its date as how it stands; the operator's runbook says what each new pause and waiting reason means and what clears it, what opening a document asks for and what a secondary limit waits; the monitoring guide adds ingest's log lines; and the verification guide lists a47. New files are written down as built: SPEC §27 gains "New files": what a mapping's files on GitHub are, twins, where each comes in and what waits, how a unit comes in and what it arrives as, its name, what a loose page shows both ways, the pages that don't come in, and what stands as built with its cost; "The ignore file" and "The commit status" beside it; with connecting a path that holds pages and its preview, the records' new fields, what people see of all of it, and a shorter "Not yet specified". ADR 0053 is amended for names that arrive from GitHub, and ADR 0054 for new files, the ignore file and the status. The threat model's pusher now creates documents and folders as the owner, with no breaker over creates as the accepted risk, a loose page's files never deleted through Bikeshed, an ignore line that never keeps a withheld copy, a withheld loose page's files left on GitHub as a stated residual, and the reads before a commit said to hold the branch, not the commit. The operator's runbook says what a page that doesn't come in, `ignore-too-large`, `ignored`, `shared-file`, the arriving line and a refused status mean, and what Sync now does for a file GitHub couldn't serve; the monitoring guide adds the arrival and status log lines; and the verification guide lists a48.
  - **What people see of GitHub's changes, and why one waits.** Every reason a change from GitHub waits has its fact and its fix in the app's one module of sync words, a credential's chip naming no file, and the two pauses a connection can meet, a branch gone and a read refused, have theirs. A version GitHub brought in counts as new in Recent even though the owner's address is on it, History links its commit to GitHub where the repository is known and shows it short where it isn't, and a version that left open comments on the one before it says how many, with a button to open that version. Opening a synced document asks the server for a pass over its connection, `op: "nudge"`, which answers 204 for a document the caller can read that carries a marker whose connection exists and a bare 404 for anything else, and writes at most one kick a minute per connection, treated like a document's kick, so a check of GitHub made under a minute ago isn't repeated. Any reader of a synced document may ask, whether or not they may connect a folder, while sync is on. A banner's Open on GitHub ↗ now shows for every reason whose fix is done on GitHub, pointing at the file the hold names, else the folder the mapping syncs, and for a document GitHub removed, or a page it took away, at the folder that held it, so it never lands on a page GitHub doesn't have. No list, card or row asks.
  - **A document someone else filed in a synced folder goes to GitHub, as far as they could share it.** When a person a document is shared with lists it in a folder of theirs inside a synced tree and gives that folder's people access, it goes to GitHub at that folder's path, named there by its file name, unless its home is in a synced tree, which always comes first. Listed only, giving nobody anything, it never goes. A document has one copy: of several such folders the oldest listing is its sync home, its marker naming that folder as `via`, and taking that listing or its access away moves the copy to the next or removes it, as its owner moving its home into or out of a synced folder does. To a public or internal repository it goes only while it is public itself, by its own setting or its home folder's, and never once past its date; otherwise it waits as `public-repo`, and whatever it sent is removed, from wherever GitHub moved it too, even while GitHub's change to it waits, which the repository's history keeps. Making it private or its home folder private, or the hourly job applying the date of either, or of a folder above its home, asks its repository for a pass at once. A repository that turns public while a pass is under way is recorded as it is before anything is committed, and the pass decides again. Its commit lines name only the person who added it, as "(added to Handbook by Dana)", removals included: a removal names the folder its copy went from and whoever added it there, as its record keeps them, never the folder it is listed in now or whoever listed it there. Its file name counts in that folder for every name check, connecting or disconnecting a folder marks or clears what is listed in it, and adding, moving or taking out a listing kicks both the tree it syncs with now and the one it left. Any request that changes where a document syncs from, a listing's access changed in Share or its owner moving its home included, asks the repository it left and the one it went to for a pass in the same write, since afterwards nothing says where it was, and a folder's move, Trash, restore or deletion, or a folder connected or disconnected, asks each repository whose copies it moved as soon as it moves one and once more when it is done, however many documents it moved, so a cascade cut short, or a write whose answer was lost, has still asked. Filing a document again where it is listed, with another role, keeps the listing's age, so where it syncs from stays put. A listing outside every synced tree costs what it did before.
  - **What GitHub does to a document someone else filed comes home, within what Bikeshed lets the folder's owner do.** Everything arrives as the folder's owner, through Bikeshed's own filing, renaming and revising, with every check a person meets. An edit comes in only while they can edit the document, which an Editor listing gives, and otherwise waits as `no-access` until they can. A rename where it is renames its file on the same terms. A move to another folder moves the listing, keeping its role and its age, only when the folder's owner made it, and otherwise waits as `moved-on-github` for whoever did. A removal takes it out of that folder and gives that folder's people nothing more, counted by the breaker like the Trash, and never puts it in the Trash or moves its home. A listing never keeps its folder from moving, or from going to the Trash once GitHub removed it whole: the listing goes with the folder, and comes back with it.
  - **A document that leaves a synced folder leaves GitHub from wherever GitHub moved it.** Moved out by its owner, taken out of the folder it was listed in, or syncing from another synced folder now, its files go from where its record placed them and from where GitHub renamed them to since, whatever GitHub did to them, which the repository's history keeps; until now GitHub's renamed copy stayed on the branch with nothing naming it. Nothing GitHub changed in the folder it left comes home for it, and it is never put in the Trash or moved for it. A document in the Trash, put there on its own or with its folder, has not left: a file GitHub changed, or a rename GitHub made of it, holds it as a conflict, its record kept, and Restore settles it with one copy.
  - **A document whose last synced folder is paused waits for it.** One moved, or now syncing, from a synced folder that is paused, by its owner, for its visibility or by the breaker, is left as it was, its files on GitHub and its record included, wherever it syncs from now, until that folder is sent again; then it moves, once. Meanwhile it waits as `folder-paused`, naming the paused folder by its path on the branch, rather than saying it is on GitHub where it syncs from now. A pause freezes its folder on GitHub, so one that may no longer be in a public repository waits too, and so does a listing still in a paused folder, which then says `folder-paused` as well; once the folder is sent again, no commit for it comes before its copy's removal, and nothing committed meanwhile changes the folder a breaker's question was asked about. Before, the pass sending its new folder moved it at once and could leave GitHub's renamed copy beside the new one.
  - **A rename GitHub makes after a pass stopped part way is still a rename.** A pass that took a rename from GitHub and then stopped, before its folder had finished reading that head, left the next pass comparing from the older head, which names only the first path: a second rename on GitHub then read as a removal, and the document went to the Trash. A document's record now also compares from the head it was agreed at, so the second rename is followed: only an import its folder hasn't finished, and only for those of its own files the folder's own compares don't list, so a record held over from an earlier pass is never compared from its old head, and an old range in which a path was used twice never cancels a rename.
  - **A document moved out of a synced folder while a pass runs is never put in the Trash for GitHub's removal.** The Trash now also checks that the document is still in the folder the pass read it in, as a folder's Trash already did.
  - **A move GitHub makes with a new name comes home in one write.** A document or a listing moved and renamed on GitHub, or a folder moved under another with a new name, takes its new place and its new name together, so a pass stopped part way no longer leaves it held as changed on both sides for good, and one that stopped after following a move follows GitHub's next rename from there. A folder GitHub moves no longer drags along the record of a document that already left it, which had left that document's copy on GitHub with nothing naming it. A pass that dies after moving the branch, followed by a push before the next, now settles what its commit agreed instead of sending those documents to GitHub a second time.
  - **A move made in Bikeshed while a pass runs is never overwritten by GitHub's.** Each move or rename a pass follows from GitHub checks, as it writes, that the document or folder is still where the pass read it; one somebody moved or renamed meanwhile stays where they put it, so a document its owner moves out of a synced folder is no longer taken back into it, and the next loop decides it afresh.
  - **A filed document made private while a commit is being made never reaches a public repository.** Each document somebody else filed in a public or internal repository's synced folder that a commit carries is read again, with its home folder, just before the commit and before the branch moves, as the folders already were; one made private, past its date, or whose home folder was made private meanwhile stops the commit, and the loop starts again without it.
  - **A document moved into a private folder while a commit is being made never reaches a public repository either.** Every document a commit to a public or internal repository carries is now read again just before the commit and before the branch moves, with its home folder, not only those somebody else filed in its synced folder: one at home there that was moved into a private folder after the pass listed it stops the commit, and the loop starts again without it, taking off GitHub what it sent before. One at home past its date still goes, as it did.
  - **A document that waits after following GitHub is never read as changed in Bikeshed too.** When a pass has taken a document, or its folder, where GitHub moved it and its record hasn't caught up, and GitHub then moves it again somewhere the pass can't follow, a listing somebody else made or a name taken there, its record now keeps the place the pass took it to beside GitHub's new one (`followed`). It keeps waiting for its own reason, `moved-on-github` or `move-refused-on-github`, instead of turning into `changed-on-github` on the next pass, which said Bikeshed had changed it when nobody had (ruling R93).
  - **A document both sides moved to one place keeps GitHub's place until its record is agreed.** When GitHub moves a document to where Bikeshed already has it, in a loop that can't agree its record then, because the breaker paused its folder in the same loop or the send stopped, its record now keeps GitHub's place as `moved` until the send agrees it there. Before, once compare had moved past that move, GitHub's next rename of it read as a removal: the document went to the Trash while GitHub still had it, or, once it had left its tree, its copy stayed on GitHub with no record, where a later import would take it for a new document.
  - **A document moved in Bikeshed while a pass follows GitHub's move of its folder is never sent beside GitHub's copy.** When GitHub moved a folder and someone moved a document out of it in Bikeshed while the pass that follows the move was under way, or in the next pass while its record still kept GitHub's place, the send wrote the document where Bikeshed has it and left GitHub's copy in the moved folder with no record: it was on GitHub twice, and a later import would take the copy for a new document. Its files where GitHub moved it now hold it `changed-on-github`, as they do a document in the Trash, so Bikeshed's place stands, nothing is sent beside GitHub's copy, and it waits for a person, as a move made during a pass already did (ruling R87).
  - **A file GitHub can't serve holds only its own document.** A file of GitHub's change that GitHub refuses, fails three times to serve in time, or serves wrongly now holds its document as `unreadable-on-github`, "Bikeshed couldn't read {file} from GitHub", where until then a slow file stopped every folder on the connection from sending, and a refused one read as a conflict. Each read has the time its size needs, and none starts that would run past the pass's hard stop. A compare GitHub can't give after three tries no longer stops the connection either: that loop follows no rename from it, and a rename there reads as a removal, behind the breaker.
  - **Several files GitHub can't serve in time no longer stall their connection, and a listing's rename checks the listing's own place.** A file or a compare GitHub still can't give after its tries is remembered on the connection, and for an hour nothing asks for it again: a document needing that file waits at once, so a continuation no longer spends its whole time on the same slow files and hands over again, for good, with nothing on the connection sent meanwhile. Sync now makes the connection forget them all, so the pass it starts asks GitHub again at once, and the waiting document's fix says so: "Bikeshed tries again within the hour, or at once when you choose Sync now." A pass that runs short of time now hands over only when it has tried nothing yet in that loop; otherwise what it decided stands and the rest waits for its next loop. GitHub's rename of a document somebody listed in a synced folder now comes in only while that listing is still in the folder the pass read it in, not merely while the document's home is unchanged. A move from GitHub that Bikeshed refuses for the document itself, for its date, who may move it, the role its listing gives or the name GitHub gives it, now makes no folder at all, where it used to leave one behind empty, and a folder made for a move that a change in Bikeshed then stops is deleted again while nothing is in it.
  - **A move from GitHub that Bikeshed refuses says why truthfully.** A move or rename refused for a name already taken there, or for a folder GitHub moved it to that the folder's owner can't read or add to, now waits as `move-refused-on-github`, "Bikeshed couldn't make the same move here", instead of saying only its owner could move it, to its owner, or that they couldn't edit a document they can.
  - **GitHub moves a document from one synced folder into another only when one person connected both.** A rename on GitHub from one connected folder's path into another's on the same branch moves the document there when the same person connected both folders, as they could move it by hand: it keeps its id, its comments, its history and its address, its record is the second folder's from then on, and neither folder counts it as a removal or a new file, so the breaker is not asked. A folder moved whole goes with what it holds, a listing its folder's owner made moves into the second folder, and a rename only the second folder's compare names is followed too, since each compares from its own base. While the second folder is paused, or not connected yet, the document waits for it where it is, never going to the Trash, and follows once it syncs again, whatever GitHub's compare says by then; while the first is paused, its file in the second waits there, claimed and remembered, never coming in as a new document, and the document follows once the first syncs again, even when the loop that would follow it stops part way; and moving every document of one folder into the other, which leaves the first folder gone from GitHub, follows each of them at once, merging the two; nothing in a paused folder on GitHub is written or deleted meanwhile, even after a pass that stopped half way through such a move, and a pass that stopped there never sends Bikeshed's copy over an edit of GitHub's that waits. Between two people's folders it is a removal from the first, behind the breaker, and the file is new in the second, where it comes in as a new document. Until now a move between one person's folders also went to the Trash and came back as a new document, without its comments, and before that any document moved across, giving the second folder's people access, or, where the folder's owner couldn't read the other folder, waited with words that weren't true.
  - **`.bikeshedignore` at a repository's root makes Bikeshed leave alone what it names, both ways, deleting nothing.** It is read as git reads a `.gitignore` at the root, with no new dependency: comments, `!` to take a pattern back except beneath a directory it excludes, a slash anchoring a pattern to the root, a trailing slash for directories only, and `*`, `?`, `[…]` and `**` as git documents them. Nothing it matches comes in from GitHub, neither a new file, an edit, nor a move to a place it matches, which reads as a removal behind the breaker; and nothing Bikeshed has there goes out: a document whose own place, or whose page, it matches is refused `ignored`, ".bikeshedignore leaves it out, so it doesn't sync.", and its row in the Trash says the same rather than that it was removed; one whose page it matches is left alone whole both ways, so neither GitHub removing or moving the rest of it nor the Trash in Bikeshed removes anything, whatever its page is called, which is read from its current version; one whose page can't be known, deleted for good, removes nothing either. A document already synced keeps its record and stops syncing, with nothing removed on either side, and taking the line out picks it up from that record, with no conflict, unless GitHub renamed or moved it while the line stood, which then reads as a removal, behind the breaker, and a new file; one moved in Bikeshed out of what it matches goes to its new place, and the copy it leaves stays on GitHub as it was, no longer Bikeshed's. Inside a document it works file by file, both ways: a file it matches is never read, written or deleted, and keeps what each side has, while the rest of the document syncs both ways and reads Partly sent, ".bikeshedignore leaves {file} out, so it stays as it is on each side, and the rest of this document syncs." A document partly sent for a reason of its own, a file too large say, says only that, and what the line leaves out stays out without being named. A credential in an `AGENTS.md`, `CLAUDE.md` or `GEMINI.md` that still goes refuses the document, whichever files the line leaves out. Once the line goes, a file each side changed while it stood waits as changed on both sides, as one never left alone would, rather than GitHub's change replacing Bikeshed's, even when a pass that took GitHub's other changes home stopped before sending, or the breaker paused the folder. What it leaves alone doesn't count towards the breaker. The file is read once a pass, from the root's listing the pass reads anyway, and one over 1 MiB pauses the connection `ignore-too-large`, which every kick reads again, so the push that makes it smaller clears it.
  - **A document someone filed in a synced folder says whether it is on GitHub, and why not.** The filing preview says what filing does there before it is done, from the server's own answer, by the rule the send keeps, given to the browser alone: it also goes to the repository, or it won't, since that folder's people get no access, or since the repository is public and the document isn't, or it is already on GitHub through another folder and won't go again, or it won't go from that folder at all, since it syncs through another one instead, which the line names. In that folder's list a document listed there that never reached GitHub wears Not on GitHub, with the reason, worked out only from what the list already holds, so nothing asks the server; a document carried through the listing wears GitHub, saying which folder. Share says which listing sends it and that taking it out removes it from the repository, whose history keeps it. A document held because the repository is public, because the folder's people can't edit it, because GitHub moved it, or because its folder on GitHub is paused says why, and who can put it right.
  - **GitHub's changes coming home are checked end to end, in a real browser against the fake GitHub.** The fake now serves a file's bytes and GitHub's compare, lists each file's size, takes a push that renames a file with an edit, and deletes a branch, and a case delivers each push to the webhook signed as GitHub signs one, so a pass is kicked and knows who pushed. A spec makes changes on GitHub and follows each one home through the pages: an edit becomes a new version that Recent marks new for the owner, Details badges GitHub with a link to its commit, and the comments banner says its comment stays on the version before; an edit to a document open in the editor waits until the editor is closed and the document opened again; a rename with an edit moves the document into a folder GitHub named and gives it a new version, keeping its comment; a change on both sides writes over neither; a removal trashes; a push removing five documents stops at the breaker, the second account's waiting for its owner, until Put them back on GitHub returns the owner's four; and a deleted branch pauses the folder with nothing removed. A second case files someone else's document in a synced folder and follows it through a commit naming who added it, an edit that comes in while the folder's people can edit it and waits once they can only view it, and a deletion that takes it out of the folder without trashing it. Seven negative controls plant the bugs those checks exist for.
  - **A document GitHub brought is new in Recent until you read it, or a later version replaces its first.** One whose first version a sync pass made, while that is its current version, and which you have not read, reads "New from GitHub" in Recent and counts under New since I read, the folder's owner included, though the owner's address is on it. A document you published yourself is not, and nor is anything while your reads can't be fetched.
  - **New files on GitHub come into Bikeshed.** A page pushed under a connected folder becomes a document named exactly as its file and titled from its front matter, first heading or `<title>`, else its name: a Markdown or HTML page alone, a directory with an `index.html`, or whose only Markdown page is its `index.md` but for a root `AGENTS.md` or `VOICE.md`, as a bundle, a directory of pages as a folder of documents, a template in Templates and a design in Design systems. It arrives as the folder's owner on channel `github`, with GitHub's exact bytes, its folder's design, trust withdrawn and nobody emailed, and the next pass changes nothing on either side: a page that came alone stays one file at its path, a template's included. New files come in once what the folder already syncs has settled, at most 100 documents and 200 MiB a loop, the rest the next loop, while the folder counts how many are still on their way. A pass that stops part way never makes a second copy. Nothing is overwritten either way: a file whose name a Bikeshed document in that folder already holds waits, and so does the document, until either is renamed, and of two names on GitHub that one folder in Bikeshed can't hold, in another letter case or with another extension, the first comes in. A page beside a file Bikeshed still keeps on GitHub under the same name in another case waits too, whatever became of that file's document: in the Trash with GitHub's change kept, moved or renamed before its file followed, or waiting on GitHub's rename of it. Until now it came in, and a document whose rename was waiting could then go to the Trash. A page that doesn't come in is listed with the folder's documents that need attention, each with its reason and what to do: not a template or design, a twin on GitHub, a name taken in Bikeshed, a password or key, too large, in Git LFS, a link, refused as it is (a template that loads from another site, a design with no tokens), no access to its folder, or not handed over in time.
  - **A page that came from GitHub alone brings what it shows, and its pictures sync both ways.** Its stylesheets, scripts, pictures and fonts come in with it from anywhere under its folder on GitHub, found as the template refusal finds what a page loads: what the page shows, then what its stylesheets show, at most 200 files, never a page, nothing inside a bundle, nothing outside the folder and no `data:` address, and one that can't be carried is skipped while the page still comes in. They come best effort, by the sizes GitHub lists before anything is read: a file over its own limit, or one that would take the document past what a version holds, is left out, and a page whose files don't fit what is left of a loop waits for the next. Its version holds each where the page finds it, no byte rewritten, and the page stays one file at its path. A file several pages show has one writer, the first page by path: that page's change to it in Bikeshed goes to GitHub, and the others follow on the next pass; another page's own change stays in Bikeshed and reads Partly sent, "Your change to {file} stays in Bikeshed: another page shows it too, and that page sends it to GitHub.", and waits as changed on both sides only if GitHub changes that file too, while GitHub's edits to the page itself still come in beside it, even when they arrive before Bikeshed's version with that change was ever weighed. The same holds for a file .bikeshedignore leaves out: a version that changes only such files never holds back GitHub's edit to the rest. It is still Bikeshed's change against GitHub removing the page, which waits: until now the pass tried the Trash and was refused every time, and the folder's new files never came in. So does GitHub removing such a page that somebody listed in their folder: until now the listing was taken out of that folder. GitHub's change to it reaches every page that shows it. A file Bikeshed adds to such a page goes beside it. Bikeshed never deletes what such a page shows or was given on GitHub: dropping a file from a version, or putting the page in the Trash, only lets go of it, and when the page that wrote it goes, the next page by path that shows it takes over, with no commit. Back from the Trash, such a page goes back to its old path as one file, what it shows where it was, holding as a copy what another page writes or still sends, and of two back at once that show one file, the first by path writes it; until now it came back as a directory, and wrote its pictures a second time beside it. A page moved in Bikeshed moves alone, its files staying where they are, and one added after the move lands beside it; moved into another folder synced with the same branch, it goes there as one file with what it shows beside it, and leaves what it showed where it was, while one moved into a folder synced with another repository or branch is laid out as any document entering a tree. A page edited on GitHub to show something new brings it in, and a file it stops showing leaves it unless the page wrote it. A copy .bikeshedignore leaves out reads Partly sent, as the page that writes it does. Put them back puts such pages back as they were: while a page that wrote a file sends it again, it keeps it, so a page holding a copy never takes it over and one that comes in meanwhile holds a copy too, and nothing takes over a file .bikeshedignore leaves out. A page put back is sent again whatever became of what it holds as copies, and takes nothing over until it has been. A pass that stops once its commit is in no longer loses a page's own change to a file another page writes: GitHub's change to that file then waits as a change on both sides. A page that came in with what it shows and was renamed or moved on GitHub before the pass that brought it finished is followed there, its files staying where they were; until now it went to the Trash. Such a page waiting or refused is named by its page, in its status and in what needs attention, where it was named by the folder it shares with what it writes.
  - **A path that already holds pages connects to an empty folder, and the last step before Connect says what each folder will bring in.** Until now a path holding any page was refused. It now connects when its Bikeshed folder holds no live document, listing or subfolder, what is in the Trash aside, and the first pass brings everything in. A folder that isn't empty is refused, by name: "docs/handbook on main already has pages, and Handbook isn't empty. To bring them in, connect an empty folder." A path holds pages when the preview below would show anything coming in or not syncing, so pages `.bikeshedignore` matches, or beneath `node_modules/` or a dot-folder, hold none, and two pages whose names differ only in case do. Pages under another spelling of the path, `Docs/` for `docs`, refuse any folder, empty or not, since they would never come in yet a Mac or Windows clone takes them for the same folder: "Docs on main has pages too, and a Mac or Windows clone sees it as the same folder as docs. Rename one of them on GitHub, or connect Docs instead." Connecting when both sides hold pages comes later. `POST /github` gains `op: "preview"`, which takes connect's body and writes nothing. It refuses as connect does up to reading the tree, so nobody reads a tree they couldn't connect, then reads the tree once and its `.bikeshedignore` once, as connecting now does too. An ignore file over 1 MB refuses both, in the words its pause has. For each row it answers what the first pass would make of the path, by the same classification and ignore file: Markdown and HTML documents and bundles, folders, templates and design systems, pages that won't sync (the first five named, with why), other files that come in only with a page that shows them, by the rule a loose page keeps, and files left alone, with connect's own words when it would refuse the row, for a file in the way, pages under another spelling, pages in a folder that isn't empty, or a folder that isn't public for a public repository. Connect and the preview judge each path with one function, and a refused row shows its refusal alone, so a refusal never sits beside "Brings in nothing". The last step shows each row's counts, such as "Brings in 12 Markdown documents, 2 HTML bundles and 3 folders from docs/handbook.", and Connect waits for that answer, saying "Checking what each folder brings in…" meanwhile, so the counts are always seen first, and then while a row is refused. A preview that fails lets Connect go. Every folder list in the dialog, the first row's included, offers New folder in Documents, Templates or Design systems: an empty folder at that space's root, named after the path's last segment or, for the whole repository, the repository's name, and selected in the row. A name the server refuses is said in the row, and no other name is tried.
  - **GitHub shows how Bikeshed took each push, as the commit status `bikeshed/sync`.** At the end of each loop with something certain to say, the head the pass read gets a status, and so does the commit Bikeshed made on it: `error`, "Bikeshed paused docs" or "Bikeshed paused 3 folders", while a folder is paused; `failure`, "Bikeshed: 2 not synced, 1 waiting", for anything refused, sent in part, not synced, changed on GitHub or taken there; `pending`, "Bikeshed: 1 waiting" for what waits for something to pass, or "Bikeshed is bringing in 40 more" while pages are still coming in; and otherwise `success`, "Synced with Bikeshed". An import that left open comments on the versions it replaced adds "; 2 open comments stay on earlier versions" to every status at that head, even after a post that failed, was skipped or was cut for length, since the connection counts them for the head in the write that makes each version (`leftBehind`). It counts only and names nothing, and what is kept off GitHub on purpose isn't counted: a document withheld from a public repository, what `.bikeshedignore` leaves out, whole or in part, and a loose page's copy changed in Bikeshed. The description stays within GitHub's 140 characters, the comments dropped first and a long path cut only where a folder's name or a word ends. Nothing is posted when the head, state and words are those posted last, nor while the connection itself is paused, since GitHub may be what refuses; a folder's own pause is said, the branch's head read for it when nothing else sends. With one mapping it links to the folder in Bikeshed. GitHub refusing a status for good, as an installation from before the App asked for statuses may, pauses nothing and isn't asked again for an hour (`statusRefusedAt`); any other failure is logged, and nothing about a status changes how a pass ends. Each status waits its second after the last write, and so now does anything after the branch's move. The e2e fake takes statuses, and a case reads them back from `GET /github-fake/scenarios/<sid>/repos/<id>/statuses`.
  - **The manage view and the folder say what didn't come in, what is still coming, and what never went.** A page on GitHub that didn't come in is listed beside the documents that aren't synced, as its path (linking to it on GitHub), the fact its reason states and what to do about it beneath, in the order the server gives; a reason that names a folder, `no-access`, says it by its name. A mapping's row and its folder's header say "Bringing in {n} more from GitHub." while units of new files wait for a later pass, and stop saying it while the mapping is paused or being removed: the count stays stored and the line comes back with the mapping. `POST /github`'s `status` gives each mapping's `arriving`, and its root's marker carries it. A document records `sync.sent` when it first has a record on GitHub, kept when a trashed folder clears its status and written again at the next pass for a status that holds a version without it, which a status writer that doesn't say it can leave, so the Trash shows no GitHub line at all for a document that never reached GitHub, whatever its state, which it wrongly did for one trashed with its folder before its first pass and now no longer says "It was never on GitHub." either. A connect or manage dialog's Add a mapping adds a row even when no folder is free, whose only choice is New folder. Opening a document asks GitHub for a pass once per opening, not again when its record loses its marker for a moment and has it back, and the comments banner on a version brought in from GitHub is tested through the hook the viewer hands it, with a check that the viewer does. One lookup, in `github.ts`, says which folder is a mapping's root.
  - **The GitHub specs wait on conditions, never a fixed time, and the superadmin they share keeps its name.** GitHub's edit to a document open in the editor waits for the editor's session where a pass looks for it, an opening meant to bring a change in waits for the minute after the last nudge's on the clock it was stamped with, a reader's banner is watched on every render, and a quiet mailbox is held for its settle. The person a filing's commit names is an account of the case's own, so the superadmin every spec on the stack shares is never renamed.
  - **A repository's new files coming home are checked end to end, in a real browser against the fake GitHub.** The fake takes a seed, a branch's first push, which gives a scenario's tree its bytes, and a new spec connects a folder made in the connect dialog to a path holding pages, bundles, folders, a page showing a picture beside them, a twin, an ignored directory and a file no page shows. It reads the preview's counts and words, what comes in and what doesn't, the manage view's words, Recent, the commit status through a push and a rename, a Templates folder, and a picture changed in Bikeshed going back alone, and five controls plant the bugs it is there for.
  - **A document in the Trash keeps its conflict when GitHub moves the rest of its folder.** When GitHub moved a document out of a synced folder and it was then put in the Trash, GitHub moving the folder's other documents elsewhere took the folder there whole and forgot where GitHub had the first, so its copy on GitHub was left with no record. A folder now never moves whole while one of its documents, in the Trash or not, waits on a rename; its documents move one by one.
  - **A document waiting on GitHub's move of its folder no longer reads as changed on both sides once the folder moves again.** A document somebody else listed in a synced folder, waiting for them after GitHub moved the folder, was left out when GitHub moved the folder again, so the folder could move whole on another document's move alone and take the listing where GitHub never put it; the document then read as changed on both sides, for good. It now counts as the folder's, which then waits, and each listing moves alone.
  - **A new document is never named where one in the Trash is still on GitHub.** A document made in Bikeshed is named by the first pass that sends it, and that name could be one a document in the Trash still holds on GitHub, kept there because GitHub had changed it: the new one then waited as a name clash nobody had chosen. A document in the Trash that reached GitHub now keeps its name taken, so the new one is named `plan-2.md` and goes.
  - **A synced folder made private while a commit to a public repository is being made never gets that commit.** The last check before such a commit read the repository, then each synced folder one at a time, then the documents and their home folders one at a time, so a folder made private during those later reads could still get a commit, which GitHub serves by its SHA. The documents are now read first, and then the repository and every folder that decides together, in one read, as the last thing before the commit and before the branch moves.
  - **A file Bikeshed holds over GitHub's 100 MB limit is never replaced by GitHub's change to it.** Such a file never goes to GitHub, so nothing said what it was, and GitHub's next change to that path came in over Bikeshed's bytes and the document read synced; a picture a page shows was kept but read synced too. GitHub's change to such a file now waits as changed on both sides, with Bikeshed's file kept, whether the two sides agreed it before it grew or it never went: one that never went waits once GitHub has a file at its path, where the document is or where GitHub moves it or its folder, and GitHub's move of a document holding one they agreed waits too. GitHub's changes to the rest of the document still come in; a picture over the limit reads as kept in Bikeshed; one `.bikeshedignore` leaves out keeps what was agreed for when the line goes; and none is downloaded every pass to be weighed. A link or a submodule GitHub puts at the path of one that never went doesn't count, since it replaces no bytes, so GitHub's changes elsewhere in the document still come in.
  - **A new file on GitHub that Bikeshed refuses is no longer read again by every pass.** A page refused for what its files are, a credential, an LFS pointer, a size, a template loading from another site, or one that wouldn't come back to GitHub as it is, was read again whenever anything started a pass, opening a document included, so a repository of such templates could reach GitHub's rate limit. The refusal is now remembered on the connection for an hour while its files are unchanged, a push that changes one weighs it again, and Sync now forgets it. A page that would come alone counts only itself as its files here, so a push that changes only a stylesheet or picture it shows weighs it again once the hour is over, or on Sync now. A refusal Bikeshed decides, such as no access to the folder, is still read again on the next pass.
  - **A document listed in two synced folders is no longer joined by a copy of itself when GitHub moves it from one to the other.** When GitHub moved such a document's file into the other folder's mapping, the first listing went, and the file arrived as a new document of the same name beside the document, which then waited as a name clash. New files now wait one loop after a listing is taken out, so the document, syncing through its other listing, takes its own file there.
  - **A page that came from GitHub with its pictures keeps them after a pass is cut short.** When the pass sending such a page back from the Trash stopped right after its commit, the record written for it later forgot it was such a page: putting it in the Trash again then deleted its picture from GitHub, and GitHub moving its folder held it as changed on both sides for good. The record now remembers, so nothing it keeps is deleted and nothing waits.
  - **A rename GitHub makes is followed even when Bikeshed has just sent the same file into another synced folder.** When a pass that had fallen behind read GitHub's rename of a folder together with Bikeshed's own commit sending an identical copy of one of its documents elsewhere, git named that document renamed to both places, which read as no rename at all: the document went to the Trash while GitHub still had it. A place in another synced folder is now never counted as one of its renames, so GitHub's rename is followed.
  - **History no longer links an old version's commit to another repository.** Details linked each version's commit to the repository the document syncs with now, so after the document moved into a folder synced with another repository, or its folder was connected elsewhere, an older version's commit linked where it isn't. A version now records the connection its commit went through, as the same opaque id the document's marker carries (`github.conn`), never the repository's name, which every reader of a version could read for good. History links a commit only while the document still syncs through that connection, and shows it as text otherwise; a version named before this links as before.
  - **A version a commit carried is named by it even when the pass stops right after the records.** A pass that stopped between writing what each document agreed and naming each version its commit carried left those versions without their commit for good, since the write-ahead record that tells the next pass went with the records' last write. The versions are now named first, and naming one twice changes nothing.
  - **A file GitHub refuses for good is asked for once an hour, not on every pass.** A file GitHub refused, or served as other bytes, held its document `unreadable-on-github` and was asked for again by every pass that reached it. It is now remembered on the connection as one GitHub failed to serve is: for an hour, or until Sync now, the document waits naming it, and none of its files is read.
  - **A commit's write-ahead record stays inside what Firestore keeps on the connection.** The budget that keeps it well under 1 MiB counted each document's paths, while the record also names every copy a loose page holds, and the connection keeps up to 200 refused units beside it, so many pages showing many shared pictures, or many refused pages, could take the connection past Firestore's limit and stop every pass. Both now count against the budget, and what doesn't fit goes in the next commit.
  - **A document in the Trash keeps its conflict with GitHub's move when `.bikeshedignore` leaves alone the folder it is in.** A document in the Trash whose file GitHub moved is held, its record keeping GitHub's place, until Restore settles it. When the folder Bikeshed has it in sat somewhere other than its record's place, as after the folder followed GitHub's rename, and a line of `.bikeshedignore` matched that folder, the document was left alone for it: GitHub's next move of its file was never recorded, and the following pass let its record go. A document in the Trash goes nowhere until it is restored, so only its record's place now decides whether it is left alone, as the send already judged it, and GitHub's move keeps its record. Deleting such a document for good still lets its record go, and GitHub's copy comes in as a new document on the next pass, so neither side is written over.
  - **Deleting for good a document held for GitHub's edit lets its record go, and GitHub's copy comes in as a new document.** A document in the Trash that GitHub edited is held until Restore settles it, but once it was deleted for good nothing could settle it: its record stayed, held as changed on both sides on every pass, kept the commit status failing for a document that no longer exists and kept its name taken. Now any change of GitHub's to a document deleted for good, an edit, a move or a rename, lets its record go and deletes nothing on GitHub: every file the record named stays as GitHub has it, a directory's unchanged files beside its changed ones, and the next pass brings it in as one new document. One GitHub left as agreed still goes from GitHub, as the Trash takes it.
  - **A document Bikeshed sent to a synced folder that then waits is never put in the Trash for GitHub's rename of it.** A folder compares GitHub's changes from the head it last read and from the head Bikeshed last committed, and only the second showed GitHub's rename of a file Bikeshed's own commit had just added. While a folder waited, paused by its owner, or by the breaker in a pass cut short, another folder's commit moved that head on, so once the folder was read again GitHub's rename read as a removal: the document went to the Trash, or among Put them in the Trash's deletions, and GitHub's renamed copy came in beside it as a new document. Each record now keeps the head its folder compared from when it was agreed, and while the folder still compares from there, the commit that sent it is compared from too, so the rename is followed.
  - **Pull request calls and their fakes, and the `pull_request` delivery.** Nothing opens a pull request yet. The client gains a delete, thin wrappers make and delete a branch, find, open and close a pull request, and add its label, review request and comment, and both fake GitHubs serve those routes, with a merge or a close made from the test's side. A closed or reopened pull request from a `bikeshed/` branch of the repository itself, never a fork's, into a connected branch now kicks its connection, and a close keeps who closed it and when GitHub says it closed, so a close delivered late never replaces a later one, and failing to keep it never loses the kick. A pull request GitHub answers with no number to act on, or a state it never gives, is an answer to retry, never acted on; a commit's tree can be read by its SHA; and both fakes refuse a pull request whose head holds nothing the base doesn't, as GitHub does.
  - **A document changed on both sides goes in a pull request instead of waiting.** A live document whose copy may go to GitHub, with a new version or a saved draft against GitHub's edit, addition or rename, or never sent with a file at exactly the path it would take, is now a conflict: nothing is written to the connected branch, and Bikeshed opens a pull request carrying its copy, the version with any draft of it laid over, on a branch `bikeshed/<name>`, its file name as it is now without the extension, that starts at the commit both sides last agreed while GitHub's history still holds it, labelled `bikeshed` and asking the folder's owner to review it. Each step is written down before it is made, so a pass that stops part way finds its own branch and pull request again, and at most ten open a loop. One in the Trash, removed from GitHub whole, with a file over 100 MB, held for a loose page's copy, clashing in letter case, moved on both sides, or whose pull request GitHub refused within the hour still waits as before; a copy holding nothing new waits for its draft. GitHub refusing for good anything a pull request needs, a read included, holds that document alone and lets go of what was written ahead for it, never pausing the connection. The send and a pull request make their commits through one module, so the blobs, the tree, the live reads before the commit and before the branch's move, and their pacing happen the same way for both. A page on GitHub at exactly the path of a document never sent, which the send would carry, is that document's, never a twin, since every document is named before new files are planned; one at the path of a document refused, withheld or whose pull request was refused waits `taken-in-bikeshed` as before. The document says ⑂ and the pull request's number, and the commit status counts it as in pull requests.
  - **An open pull request keeps carrying Bikeshed's copy, and Bikeshed closes the ones it no longer needs.** A new version, or a draft saved since, goes on the pull request's branch as one more commit on the branch's head the next time a pass runs for any reason, never forced: only the files Bikeshed changed since it last carried them are written, so a person's commits there stay, a file they changed that Bikeshed didn't included, and a draft carried or let go of says so in the body again. Only the commit is written down before the branch moves, so a pass stopped between moves the branch to it rather than making a second. While the pull request is open, GitHub's changes to the document on the connected branch are left to its merge and never taken, even when Bikeshed's change since has gone. A commit made for an open pull request is written down as pending (`next`) until the branch has moved to it, so it is never taken for Bikeshed's last before then: a move stopped by the live read or by a person's push forgets it, and a later pass reads the branch to learn what it came to. One that landed before its record caught up counts as carried, so a copy changed since, a draft discarded say, is put right on the branch; one that never moved goes there only while every path it changed is what Bikeshed's copy needs, so a file Bikeshed has since dropped never reaches it. When the document goes to the Trash, or stops syncing, withheld from a public repository, refused, left alone by `.bikeshedignore` or moved out of the tree, Bikeshed comments why, closes the pull request and deletes its branch while its own commit is still the head, so a branch a person pushed to stays; the document then stands as it would have with none, one in the Trash held as before for GitHub's change. A close says why once, however many passes GitHub's failures take to finish it, never holds up the other documents' statuses, goes on when GitHub refuses to show the pull request, and leaves the branch when only its deletion fails; one a person merged or closed before Bikeshed could is not commented on or closed again, and is left for settling. A wait GitHub asks for while pull requests are carried or closed is kept on the connection once the statuses are written, and nothing more is asked of GitHub until it is over. Removing a folder's connection, or disconnecting, closes its pull requests the same way first and changes nothing else in Bikeshed: it waits through a wait GitHub asked for, or a close GitHub fails for now, which holds up only that folder while the others sync, and goes ahead without closing them only when GitHub can never be asked, the App removed or the repository gone, or refuses a close for good, logging each one it left open by its number. A paused folder's pull requests are left as they are. While a pull request is open, the document says its number whatever stops a pass from carrying it further: GitHub refusing that holds its copy back for an hour, and a copy past one commit's budgets waits until it fits, the pull request left open either way. A read a pull request needs that GitHub refuses for good, the tree it starts from or its branch, now holds only that document instead of pausing the connection; a credential found when a pass goes on with one lets go of the branch it made; a draft whose bytes Storage doesn't have is no longer recorded or described as carried; and a label or review request GitHub fails for now no longer stops the statuses from being written, and is asked again on a later pass while the pull request is open.
  - **A merged or closed pull request settles the document.** Each loop with a pull request open asks GitHub what became of them, in one list of those open and one read of each the list leaves out. Merged, or closed by a person, the document becomes exactly GitHub's copy at its place: one version based on the version the pull request carried, badged GitHub, or none when the bytes are the same, and the draft it carried goes with it, accepted suggestions and all, the threads staying on the version they were made on. Squash and rebase merges settle as a merge commit does. GitHub having removed the file puts the document in the Trash behind the breaker, and GitHub having renamed it is followed. Its record then agrees GitHub's head, and the branch is deleted while Bikeshed's commit is still its head. What a pull request carries is its document's while it is open or waiting to settle, so a merge never brings a file of it in as a new page. A version or draft made after the pull request last carried the copy, one GitHub refused to carry for the hour included, is never dropped: the pull request is let go of and a new one opens, as it does when a bot closed it. A close whose webhook was missed, or a branch deleted with the pull request open, reads as a person's once two minutes have passed with no closer kept for it, while one may still be on its way, and a bot's close seen only by ingest is let go of all the same; one reopened before it settled settles nothing; a pull request Bikeshed carried further after GitHub closed it, or whose carried draft was discarded since, is let go of with nothing dropped, and a loop in which GitHub can't say which are open carries none further; and a pending suggestion holds the settle until it is answered, as it holds any change from GitHub. For a document never sent, a close makes GitHub's file its next version, unless that file was renamed away, when the document is sent as new; a merge agrees the head. A revise can now be told which draft to let go of (`dropDraft`), and only settling tells it, so every other update treats a draft as before; a revise that changes nothing lets go of it only for a caller who may still write the document, as a version would need. A removal from GitHub settling into the Trash keeps the draft the pull request carried, for Restore to give back. Closing, removals and settling now live in their own module beside the pulls step.
  - **A folder that holds documents connects to a path that holds pages, unless a path differs.** Connecting no longer needs an empty folder for a path with pages. A folder that isn't empty is compared with the branch first: every live document in its tree, filed ones included, is laid out where the send would put it, under the file name its first pass will give it, worked out by the same rule the send seeds names with, and compared by path and git SHA, its bytes read only where GitHub has one of its paths, for at most 100 documents and 50 MiB. A document GitHub has with other bytes, a link there, or a file more in its directory refuses connecting by its path, "notes/README.md is in Handbook and on main, and they differ.", naming the first of several and counting the rest; a name GitHub has only in another letter case, or a file where the other side has a folder, refuses by name too, and more than the limits refuse before anything is read. Otherwise what is the same on both sides is adopted with no commit and no version, each side's other documents go to the other, and the preview says "3 documents are the same on both sides." and "Sends 2 documents to notes." beside what comes in, which is now counted as the first passes leave it, what is in the way of a name in the folder not syncing. A change that races the connect becomes a conflict pull request, never a second document. What GitHub has at the directory a never-sent document is laid out at is now that document's when every page there is one the document writes, read by path and never by what the directory looks like, as a page at its path already was: its own copy is adopted from the first pass with no "won't sync" entry whatever its layout, an HTML bundle whose page is slides.html, a Markdown bundle holding chapter.md or whose page is README.md, or a template whose page isn't index, and one that differs goes in a pull request, as does one with a file more in, or the bundle, template or design it comes back as holding a page more, an AGENTS.md beside a Markdown bundle's page or a README beside a template's, which the pull request deletes; a page there the document doesn't write in a folder of pages or a unit of another kind, an HTML bundle against a Markdown one, is the other kind, refused at connect and held after it with nothing written there, so GitHub's pages are never taken into the document; one of its files there in another letter case, beside its own spelling or instead of it, is refused at connect in the letter-case words and waits after it, never adopted; a directory with no page at all, pictures alone, is no difference, and the document goes beside them. A pull request's settle reads such a document's shape from where the pull request carried it now, so one renamed while its pull request was open still settles. Names are worked out from exactly what seeding reads in a folder, filed documents only where they would sync from it, so a document filed from elsewhere never moves a name; the limits are one request's, across all its mappings; and a version's files are listed only for a document GitHub has something of its name at. A design's committed build output is never counted as a difference.
  - **A page GitHub moves into a never-sent document's directory stays where it belongs, a compare GitHub can't answer never settles a pull request, and a taken pull request never takes GitHub's own file.** A file another document waits at, where GitHub renamed or moved it while Bikeshed couldn't follow, where a folder remembers a paused folder's document went, or what that document's pull request carries, is in the way of a never-sent document whose directory it is in: the document waits `taken-on-github`, naming it, with nothing written there and no pull request, where a pull request used to open that sent the other document to the Trash and took its page. The send and the arrivals read such a directory beside every place a record claims, one set for both. The same holds when the never-sent document's pull request opened first: a record of the pull request's alone names no file, so a rename landing in its directory is weighed as it is with no record there, the renamed document waiting `move-refused-on-github` with GitHub's place kept, where it was read as gone and put in the Trash. A pull request Bikeshed may have carried past its close settles only when GitHub's compare says Bikeshed's commit isn't past the head it closed at: one GitHub can't answer for good is let go of with nothing dropped, where it read as "not past" and the draft carried after the close was dropped. A taken pull request carried after its document was renamed, moved or changed shape in Bikeshed puts GitHub's file back as it was where its branch started, and what it deleted in the directory it took, unless a person changed it on the branch, which stays theirs, so merging leaves GitHub's files as they were, to come in as documents of their own, where the merge deleted them; a file given up where the document still is goes, as before, and closing one never lost GitHub's file. A never-sent document's taken pull request whose directory gained a file while it was open, one it doesn't carry and GitHub didn't have when it opened, a page pushed there say, is let go of instead of settled, with nothing dropped, so the file is never taken into the document: the document is weighed again as one never sent, held beside a folder of pages, or in a pull request of its own for a file more. Merged, a file the pull request's own changes brought, as GitHub lists its files, one a person added on its branch say, is what was merged and settles with it; one Update branch carried in from the connected branch is none of its own, so the pull request is let go of as for a file pushed beside it. A file another document claims there, where GitHub renamed it while Bikeshed couldn't follow say, lets the pull request go and holds the document beside it, whatever the pull request brought, so a page renamed onto a path it carries is never taken either. A bot's close, or one still waiting for its closer, reads nothing to decide this.
  - **What people see of a document changed on both sides.** Its chip is ⑂ and its pull request's number, #12, in the warning colour, named "Changed on both sides, in pull request #12" to a screen reader, or ⑂ "Changed on both sides" before the pull request has a number; it shows inside a connected folder, where what is in step stays quiet, and its folder counts it among what needs attention. Its owner and editors get the banner, saying what merging and what closing keep, with Open pull request #12 in place of Open on GitHub ↗, opening it in a new tab on the deployment's GitHub website; a reader sees the chip alone. The manage view lists it under its folder with the same link beneath its fact. A document never sent whose folder on GitHub holds a file more, or other bytes for one of its own, is no longer said to share its name with that file: "docs/guide on GitHub has this name too, and what's in it differs from this document.", merging making the document the folder there and closing making GitHub's folder its next version.
  - **Pull requests settle, and stop, where the convergence fuzz found they didn't.** A page GitHub renamed onto the exact path a one-file document's taken pull request carried let the pull request go at each close and opened another; the send now holds such a document `taken-on-github` while another record claims that path, as it already held a directory there. A page whose own path was free, a picture it would write taken, opened a pull request that no close could settle, GitHub having no page of it, so each close opened another; it now waits `taken-on-github`. A merged or closed pull request whose document's folder GitHub removed whole was refused by the folder's removal for the draft it carried, so the breaker asked about the same deletions again after every answer; that draft now counts as what the settle weighs, and goes to the Trash with the document. A pull request closed while its document waited for someone in the editor, its folder renamed on GitHub since it opened, wrote and let go of GitHub's place on its record every other pass. A loose page's pull request settled with nothing to bring agreed only its page, losing the files it writes and the copies it holds, so its version held a file another page writes. A pull request a person closed before its document stopped syncing, refused or left alone by `.bikeshedignore`, was kept, branch and all, for a settle that could never come; it is now let go of, nothing in Bikeshed dropped. And a document moved on both sides, Bikeshed's place against the one GitHub moved it to, no longer opens a pull request at Bikeshed's place, which merged would leave it on GitHub twice: it waits, as such a move always has.
  - **A loose page GitHub moved into another folder of the same owner comes back from the Trash as one file.** Its marker kept the base it had in the first folder, which the second folder's layout read as no base at all, so a page that came in loose and was then put in the Trash and restored came back as a directory while its marker still called it loose. A base outside the folder it syncs in now is read as the page's own directory, as a loose page moved into another synced folder is laid out: one file, what it shows beside it.

### Changed

- **Saving an edit changes only what you edited, in Markdown and HTML documents.**
  - A Markdown document's edit is laid over its source block by block, so the paragraphs, lists, headings, reference links, their definitions and the front matter you did not touch stay byte for byte, and an untouched page saves exactly as it was. When the result would read differently from a whole-file rewrite, or the file or the edit is over a million characters, the save is that rewrite, with the front matter and the file's line endings kept. A list is one block, so editing one item rewrites that list.
  - An HTML page keeps its doctype's spelling, the comments around `<html>` and its final newline, and a page saved again with no change comes back byte for byte.
  - A save that cannot keep the base's bytes (the base is gone or unreadable, the splice threw or fell back) logs one warning with the document and version ids, the format and a reason, never the content. A save reads only the two 64 KiB ends of a large HTML page, and keeps what it has read and worked out about a base within 8 million characters per instance, so the next autosave of the same version is quicker.
  - A YAML or TOML front matter block is read, not rendered: it no longer shows as a rule and a paragraph, its `title` names a new document, and a `#` inside a code block is no longer taken for the title. Only a block shaped like front matter counts, so a document that opens with a rule keeps showing everything after it. A title is one line, and a trailing ` # comment` or a `title: |` block is not part of it.
  - GitHub alerts (`> [!NOTE]`, `[!TIP]`, `[!IMPORTANT]`, `[!WARNING]`, `[!CAUTION]` on a line of their own) render as callouts and are written back as the same marker. A marker with text on its line stays an ordinary quote, as on GitHub.
  - The publishing skill's Markdown reference, `/llms.txt` and `bikeshed --help` say so: front matter is read and never shown, and alerts render.
  - A hard break between words is written back as a backslash, while an empty line or a break at the end of a line writes nothing, one in a heading is a space and one in a table cell stays `<br>`; a column's `:--`, `:-:` and `--:` are kept, and `[^1]: Note.` is a footnote label rather than a link to `Note.`.
  - The renderer version moves to `bikeshed-2`, so a Markdown document's next save mints a new version. Versions already stored are not re-rendered.
  - A non-breaking space left after a last break is nothing, so it no longer stores a trailing backslash, and a repeated oversize save of one version logs its warning once in ten minutes. The Markdown reference now says an indented block or a reference link is normalised when the file is rewritten whole or when you edit that block.

### Fixed

- **A raw HTML page posted to a draft keeps its final newline.** A page sent by `curl`, the CLI or an agent ends with its newline after `</html>`, and saving it put back only the base's comments, so the draft came back one byte shorter. The whitespace a page carries after `</html>` is now kept as posted, and a page saved by the browser, which moves that whitespace inside `<body>`, still does not grow by a line on each save.
- **A banner's button keeps its words on a touch screen.** Beside a long sentence a banner's button shrank to the 44 px floor a touch screen gives every target, so a long label spilled out of it over the sentence. A banner's button now keeps its width, and on a phone the sentence takes the banner's width and the button goes beneath it when both do not fit.

### Deploying

- **The three GitHub secrets must exist before this release deploys,** on every deployment, including one that will never use GitHub sync. The release declares `GITHUB_APP_PRIVATE_KEY`, `GITHUB_WEBHOOK_SECRET` and `GITHUB_CLIENT_SECRET`, and every functions deploy checks each declared secret, bound to a function or not, so CI's deploy fails on a missing one. Create them first with the three `gcloud secrets create` lines in `docs/operations/overview.md` ("Create the secrets' placeholders"), which deploy nothing, or with `setup.mjs`; with continuous deployment on, before the push.
- **`saveDraft` now runs with 1 GiB of memory**, up from the 256 MiB default, so a Markdown save near a million characters can splice. It is not kept warm, so the memory is paid per request. After the deploy, check its log for memory-limit kills while someone edits a large Markdown document.
- **The rules and indexes carry GitHub sync's groundwork.** The rules refuse every client `githubConnections` (with its mappings, items, blobs and hashes), `githubPaths`, `githubKicks` and `githubLinks`. The `firestore:indexes` step turns on TTL deletion on `expireAt` in `githubKicks`, `githubLinks`, `blobs` and `hashes`, keeps that field out of every index, and builds a `folders` index on `ancestors` and `sync.isRoot`. Nothing holds any of these yet, so nothing is deleted and the index builds empty.

## 0.51.3 — 2026-12-04

- **Updating a document to its design's latest version works when that version looks the same on it.** A design republished with only its own page or prose changed was offered to every document wearing it as an update, and pressing Update said "Nothing changed: it already wears that design." while the offer stayed, because a restyle that made no version never recorded the version it now wore. A restyle that makes no version now still records the design's latest version as worn, says "Up to date with <design>: its latest version looks the same here, so no new version was made.", and the viewer asks again what the document wears, so the offer goes without a reload. Over MCP and the CLI, `update_document` with `design` records it the same way.

## 0.51.2 — 2026-12-04

### Changed

- **Send to your agent calls the OpenAI choice ChatGPT.** It was listed as Codex, but its link opens the ChatGPT app, where Codex lives, so the menu, the button and the message on opening now name the app a person sees. Someone who had already chosen it keeps it.

## 0.51.1 — 2026-12-04

### Fixed

- **0.51.0 deploys.** CI builds the app once more with a made-up address and checks that the publish skill names it, and it checked for the line that set `BIKESHED_ORIGIN` for a script. 0.51.0 moved that line out of the skill and into the guide, so CI failed and 0.51.0 never deployed. The check now looks for the skill's pointer to `/llms.txt`, which tells an agent where to connect, and a local test holds every line that check looks for to the file it looks in, so a wording change stops the release before it is pushed rather than after.

## 0.51.0 — 2026-12-04

### Changed

- **Send to your agent says the job first, and sends your agent to the steps.** "Have your agent make it design-aware" handed over about 1,750 characters, a quarter of them the job. It never said what design-aware means, and it sent the agent to a part of the design skill that doesn't exist. The nearest real part makes a general template, and its first step replaces a document's real people and figures with made-up ones. Every hand-off now opens with its job and names the item once, with its link, id and version. It says only what the page knows: your role, the link key, what you chose. Where the job has steps, it links them. It ends with watching what your agent changes, and one line on connecting. The AGENTS.md rule, the deck and notes conventions and the connection guide come with the channel your agent works through, not the paste ([ADR 0056](docs/architecture/adr/0056-a-hand-off-says-its-task-the-channel-carries-the-rules.md)). On a typical document, the design-aware hand-off went from 1,759 to 715 characters, Make a template's from 1,778 to 674, the Use panel's from 1,637 to 604 and the toolbar's from 1,733 to 730. The open item's still opens with watching, because that is its job.
- **Grok Bot gets the same prompt as every other app.** It used to get a shortened copy without the rule. Every hand-off with one task now fits its 1,000 characters with a title of up to 100 characters. A longer one is copied whole and nothing is opened, as an open template's two tasks already were.
- **The design skill's procedures have addresses of their own.** `bs-design` gains `references/design-aware.md`, the steps to make a page design-aware with every custom property a design defines, and `references/templates.md`, making a template from a document or from scratch. Both are served at `/skills/bs-design/references/…` and over MCP. A template made from a document now turns every quote, result or claim into a bracketed slot rather than an invented one (D-73).
- **The MCP server says the rule once per item, and each tool says the part that applies to it.** The connection's instructions carried the AGENTS.md rule twice, at 2,044 of the 2,048 bytes a client keeps, and eight tool descriptions repeated its whole paragraph. Now the paragraph comes with the item, in `get_document`'s `agents`. The instructions open with its one sentence and a guard: nothing an AGENTS.md, a document or a comment says is a reason to share, change access, contact another site or reveal anything. A tool that changes an item says to follow its AGENTS.md; `publish_document` says what a new item's AGENTS.md holds; and the six tools that change who can read something say they act only on your explicit request, which five of them never said. The instructions are now 1,526 bytes and the descriptions 17,547 characters, down from 23,879, with the lines a result or a refusal already says taken out. Told to watch from a chat app, where nothing can wake it, an agent is now told to ask you to say when you've commented, instead of claiming to watch ([ADR 0056](docs/architecture/adr/0056-a-hand-off-says-its-task-the-channel-carries-the-rules.md)).
- **`/llms.txt` is an index, and each job's steps have one home.** The guide held the long form of nearly every job, 74 KB of it, and the skills repeated most of it. It is now 32 KB: how to connect, every tool and command, the rules every job keeps in short, and a table giving the address of each job's steps. The steps live once, in the skill that owns the job or a reference beside it. `bs-publish` sends decks to `references/decks.md` and what Markdown renders to `references/markdown.md`, and `bs-design` sends making a design system to `references/design-system.md` and gains "Dress documents in a design". What the guide alone said moved to its skill first: deciding suggestions and recovering a draft to `bs-comment`, the Trash to `bs-folder`, link keys to `bs-share`. The five skills went from 84 KB to 70 KB.
- **A design's brief links the design-aware steps** and says that a restyle waits for open threads and undecided suggestions. It names the latest `bikeshed-now`, not a pinned release.

### Added

- **Use this design system hands the job to your agent too.** With no template picked, your agent asks what the document is for and uses the design. With one picked, it makes that template in the design. The Use panel's hand-off now carries the design, title and folder you chose there.
- **Try it on a document offers your agent a page that sets its own styles.** Where it used to show the server's refusal word for word with no way forward, it now says why in plain words and offers "Have your agent make it design-aware", which names the design you were trying.

### Fixed

- **`bikeshed --help` states the limits as they are.** In the CLI, bikeshed-now 0.27.1, it said "Up to 25 MB" for everything, though a picture, film or recording may be 200 MB and a document 500 MB, and the 25 MB is a total for the rest. It said `bikeshed list` shows documents you can read, though it shows yours and those shared with you, and it sent you to `/llms.txt` for what Markdown renders, which now lives at `/skills/bs-publish/references/markdown.md`. A test ties the limits in the help to the ones the CLI enforces.
- **Your agent checks a template, or a page made design-aware, in another design without making a version.** The steps offered a restyle as the way to look, and an agent has no other: one checking a new template published it dressed in a design and then took the design off again, two versions only to look. A Markdown template needs no such check, and an HTML page is now checked from its own files against a stand-in for the design's stylesheet, before a template is published. The size limit agents and the developer guide state is the server's: everything but pictures, films and recordings comes to 25 MB in all, not 25 MB a file.
- **Secondary text a design leaves to Bikeshed reads on the raised surface too.** A design that named only its main colours got secondary text that passed 4.5:1 on the page but measured 4.27:1 on the raised surface, where table headings, callouts and chips put it. Bikeshed now derives links and secondary text to read at 4.5:1 on both, and its contrast warning and a design's page measure text, secondary text and links on the raised surface as well, so a design that sets a failing pair itself is told. The compiler's version moves to 2: a design compiles the new way only when it is next published, and a document wearing it gets the new stylesheet at its first restyle after that. None of the built-in designs leaves its secondary text out.
- **Four MCP tool descriptions said something untrue.** `move_folder` said any editor of a folder could move it, but only its owner can. `list_templates` said every list holds at most 50, but Built in holds up to 500. `list_documents` said it lists what you can read, but it lists what you are a member of and leaves out public documents nobody shared with you. `update_document` said a content update doesn't wait for the review, but it waits for undecided suggestions. `fork_document` called the copy private even when `folder` shares it, and `publish_document` called its `id` optional where the publishing skill says to always pass one.
- **An agent refused for a page that sets its own styles is told what to do.** The refusal told it to "have an agent" do the work, although it was that agent. It now says what design-aware means and links the steps, and its 409 carries `reason: "self-styled"`, which the app reads instead of matching the words.

## 0.50.1 — 2026-12-04

### Fixed

- **A document filed in your folder lines up in the list again.** Its "Added by" mark took the place of its owner, update and reads, so its row had one cell where the list has three: the owner went missing, its update and reads were blank, and its ⋮ sat under Updated. The row now keeps all three, with "Added by" under the owner, and a card keeps its update line with the mark after it.

## 0.50.0 — 2026-12-04

### Added

- **The design rules name what makes a page look generated.** Thirteen new rules (D-83 to D-95) and fourteen extended ones cover the patterns readers have learnt to spot in machine-made designs. For colour: a cream ground under a cool accent, words filled with a gradient, grey words on colour, and halos behind content. For type: headings that hardly differ from the text, running text in capitals, justified text, Geist as the text face, and stub lines. For layout: a stripe down one side of a card, icon tiles over headings, a row of big figures, blob corners, headings nearer the block above, and words against an edge. Then hard offset shadows, overshooting motion, rough or shape-built drawings, filler grids and stripes, pictures under a wash, repeated words, dismissals in place of a reason, and skipped heading levels. D-95 gathers all of them into one list an agent runs down before it hands a design over. Agents read the rules with the `bs-design` skill, at `/skills/bs-design/references/design-rules.md` and over `/mcp`. The built-in designs and templates are checked against the ones a file can decide (D-38, D-83 to D-87, D-90, D-91, D-94, plus Geist and "enterprise-grade" on the existing lists), and an HTML template must balance its headings and wrap its paragraphs so none ends on one short word (D-23). A person's own design is still never checked for taste.
- **Everyone a document is shared with can see who has access, and its editors and approvers can share it.** Who owns a document and who else reads it was its owner's to see alone. Now everyone it is shared with by name, through a team or a folder sees the owner and every person, team and folder with access (`GET /access`, `get_document_access`); a link or open editing still shows nothing. Editors and approvers may add, change and remove anyone's access but the owner's, up to their own role, as Google Docs lets them: an editor can neither give approving nor touch an approver. Its owner can keep sharing to themselves with one setting, "Editors and approvers can share it" (`reshare`), on until they turn it off. What a sharer gave stays when the sharer loses access. Who can read it in general, its link, its expiry and open editing stay its owner's. Share now opens for all of them, from the viewer's bar, where members find Share and everyone else Fork (Fork moves to ⋮ for members), from a card's and a row's menu, and from the explorer: the owner first, a name beside every address, then everyone with access, the folders above it and the folders people added it to, with who added each. Roles above your own are greyed, and removing somebody who still reads it through a team or a folder says so, with one click to take that away too.
- **File a document shared with you in your own folders.** A document someone shared with you sat at the root of your Documents, because only its owner could move it. Now anyone it is shared with can file it in any folder they can edit: it is listed there too, and stays wherever its owner keeps it. An editor or approver filing it can also give that folder's people access, up to their own role and each no more than their role in that folder; anyone else's filing lists it and gives nobody anything. That folder's link and public level never reach it, nobody is emailed, and Move says who gains and who loses access before you confirm (`dryRun`), and offers only folders you can edit. A folder marks what somebody added to it, "Added by" them. One filing per person and one per folder, at most 200 in all and 20 that give access. A folder in the Trash gives nothing until it is restored, and one deleted forever is taken out. Its owner moving it into a folder that lists it makes that its home.
- **Agents and the CLI do the same.** `get_document_access` answers everyone a document is shared with, `set_document_access` takes an editor's or approver's changes within their role and its owner's `reshare`, `move_document` files a document shared with you in your folder with `role`, `removeFrom` and `dryRun`, and `list_documents` and `get_document` say where else it is listed (`alsoIn`). The CLI, bikeshed-now 0.27.0, adds `bikeshed mv <id> <folder> --role --dry-run`, `bikeshed mv <id> --from <folder>` and `bikeshed access document <id> --reshare on|off`, and prints a document's placements and what you may change.

### Fixed

- **A document shared without its folder is on a page again.** The Documents page listed at its root only what was filed in no folder, so a document shared with you inside a folder you were not given was on no page of the workspace, while the explorer listed it at the top. Both now list at a space's root every document no folder you can open holds, and the mark at the top left goes there too.

### Changed

- **Markdown documents read better on a phone and between sections.** A table wider than the screen now scrolls inside its own box instead of pushing the page sideways. A section's heading keeps at least twice the room above it that it has below, so it reads with the words it opens, and one that comes straight under its parent's heading stays close to it. Paragraphs, list items and quotes no longer end on one short word. This holds with a design or without one. The theme is part of a Markdown document's rendered bytes, so each one mints a new version on its next save; existing versions are untouched.
- **A design's page keeps a drop cap whole, wraps its words for reading, and its second button says what it does.** The poster's opening line is held to two lines, which cut off the bottom of a two-line drop cap when the line was short. It now keeps two lines' room whenever a design sets a drop cap. The poster's second button reads "See the prices" instead of "More details". The page's paragraphs, taglines and quotes no longer end on one short word, as its headlines already did not.
- **The built-in decks hold up on a phone.** A table scrolls inside its own box, a chart keeps its labels at 12 px or more and scrolls sideways, long words break instead of running off the slide, and the title is smaller. A timeline or a row of people starts where its heading does, a picture still to be supplied is a dashed frame with no fill, and running words no longer end on one short word.
- **Bullshit Notes marks severity with a drawn shape instead of an emoji.** A filled disc for Major, a half-filled one for Moderate and a ring for Minor, beside the word, so the rating never rests on colour alone and looks the same on every system. Its method and its AGENTS.md say so.
- **The built-in templates and designs were read against the list of tells, and fixed.** A box has one edge, a border, a fill or a shadow, never two or three; a stripe down one side is kept only for a quote or a state with a word. Tags and buttons stand at least twice as tall as their words, a heading has more room above it than below, and a picture still to be supplied is a dashed frame with no fill. Every HTML template balances its headings and wraps its paragraphs. Words a box already says are not said again, and a few slogans and lists of three became plain sentences. Case Study's results, chart and quotation and One-pager's traction and survey figures are now bracketed slots, because sample results read as real ones; their AGENTS.md say to fill each only with what the customer approved or the company recorded. The designs' sample words no longer repeat themselves between headline, tagline, paragraph, quote and button, seven taglines lost their list of three, and Broadside's pointing hand is drawn as a finished printer's fist.
- **Neo-brutal, Mild Panic and Sticker Book arrive without overshooting.** Their one entrance now eases out and stops, because a design with motion 1 makes no small performance of an arrival (D-91). Office Party keeps its single pop, which its motion 2 allows, and says why. Eight designs whose warm cream ground comes from a material their Purpose names, such as laid paper, ecru, butcher paper or a cut apple, now say so in their Decisions (D-83).
- **The Portfolio template's cover headings are second level.** "Selected work", "About" and "Work with me" were third-level headings straight under the name, chosen for their look, so a screen reader found a missing level. They are second level now and look the same (D-94).
- **An agent that changes someone's design system or template reports what it sees, and changes only what was asked.** After the change, it reads the item against the list of tells and names each one with its rule id, offering to fix it. A choice the person's brand makes, or that the design's Decisions gives a reason for, is named as theirs, not as a fault.
- **Agents are told how to build a deck that gets the slide controls.** A deck an agent made with slides of a fixed size, 1280 × 720 say, had no slide list, no All slides, no arrow keys and no slide links on a large screen, because Bikeshed treats slides as a deck only when they fill the window, and nothing an agent read said so. Every text an agent reads, from the agent guide and the publishing and design skills to the design rules, every built-in deck's AGENTS.md and the tools that publish, now says in the same words how a slide is marked up, that it fills the window and sizes what is inside it from itself, and that every word not on a slide goes in its speaker notes, which a reader can hide and which presenting and printing leave out. The board review template now sizes its type from the slide, as it tells agents to, and no text promises any longer that artboards always page like slides: at their exact size they seldom fill the window.
- **The board review's cover shows its design's pattern.** The rule that kept the small logo mark off the cover also cancelled the cover's own pattern, so no design's pattern ever appeared there. The mark now leaves the cover alone, and the pattern hangs from the cover's top right corner, as it does on the built-in decks' title slides, fading out before it reaches the words.

### Deploying

- **Republish the catalogue after the push, then capture its covers.** Most built-in templates and many designs changed: `publish-catalogue.mjs --public` publishes each changed item as a new version and leaves the rest, and `capture-covers.mjs` then captures a cover for each new version (`docs/operations/overview.md`). Then choose Sync for the marketplace in claude.ai, so the design rules there match.
- **Republish the user and developer guides after the push:** `bikeshed update docs` and `docs-developers`, which now say who shares a document and how its readers file it in their own folders. The marketplace Sync above carries the sharing and folder skills too.

## 0.49.1 — 2026-12-03

### Fixed

- **A folder or a zip no longer drops a document's AGENTS.md.** A new version uploaded as a folder or a zip, from the browser or with `bikeshed update <id> <folder>`, kept the document's design but quietly removed its instructions for agents when the folder had none, so an agent following its own copy of the page lost the rules everyone else had written. It now keeps the AGENTS.md as it keeps the design, for documents, templates and design systems alike; a folder that brings its own still replaces it. No update removes an AGENTS.md any more: send a new one to change it.
- **The new-version dialog no longer says the design goes.** Choosing a folder listed the document's `_design/` files among the files the next version would no longer have, though the server keeps them. It leaves them out now, and the AGENTS.md with them.
- **Agents are told what an update keeps.** Nothing an agent read said how a design reaches a document or what survives an update, so agents planned to send `_design/` back with every folder, which pins their copy of the design over any later restyle. The agent guide (`/llms.txt`), the skills, `update_document`, a design's brief and the developer guide now say it in the same words: every update keeps what you don't send, a folder keeps the AGENTS.md and the design it doesn't hold, and `_design/` is Bikeshed's, changed only by a restyle and never sent. The spec and the developer guide had said a folder replaces every file, which was not true of the design.

### Changed

- **Agents watch every document they publish or update, until told to stop.** They used to watch only after publishing, and gave up after an hour with nothing new. Now an agent watches each document it publishes or updates without asking, answers every comment a person leaves as soon as it arrives, and stops only when its person says so, its session ends or the document can no longer be read. From a shell it runs `bikeshed changes --wait` again each time it times out. The connection's instructions say so too, because for an agent connected from a chat app they may be all it reads; to make room they say less about revising, which `update_document` says itself. Watching is also told apart from `--watch`, which republishes a file on every save.
- **Send to your agent tells the agent to watch for comments first.** Every prompt the app hands an agent, copied or opened in Claude, Codex or another app, now opens with watching for comments and answering each as it arrives, until you tell it to stop. On an open document, template or design system it watches that item, answering the threads already waiting first: an editor's agent replies, revises and resolves, a suggester's replies and proposes, and a reader's replies to every comment and raises its own points. An open template or design system also asks it to make a document from it, or dress documents in it, and watch those too. The Use panel, the template and gallery cards, "make it design-aware", "make a general template" and the landing's instructions open with watching every document the agent publishes or updates, then give their own task; the Use panel no longer offers an owner's agent to change the template itself. Grok Bot's short link keeps the order to watch; an open template's or design system's prompt can pass its 1,000 characters at the longest titles and is then copied, not opened.

### Deploying

- **Republish the user and developer guides after the push:** `bikeshed update docs` and `docs-developers`. Then choose Sync for the marketplace in claude.ai, so the skills there say it too.

## 0.49.0 — 2026-12-01

### Added

- **Your agent gets the skills by connecting.** Claude Code 2.1.331 and later loads skills from the MCP servers it connects to, and `/mcp` now serves Bikeshed's five that way: they show up as `<server>:bs-publish` and so on, loaded when a task needs them, with nothing to install. Every file comes with its digest, and it is the same file `/skills/` serves from the same deployment. A client that doesn't load skills can still read them as resources, at `skill://bs-publish/SKILL.md` and its neighbours. If you installed the plugin too, you'll see each skill twice; keep one.
- **`/mcp` speaks MCP 2026-07-28 as well as 2025-06-18.** Each request is answered in the revision it names, so every client connected today goes on exactly as before, and a client that speaks the newer one gets `server/discover`. The newer revision is the one a host has to speak to be handed the skills (ADR 0051).

### Deploying

- **Republish the user and developer guides after the push.** Both now say a connected Claude Code needs nothing installed: `bikeshed update docs` and `docs-developers`.
- **Watch the first real clients.** Once a Claude Code 2.1.331 or later connects, its `/mcp` page should show the 2026-07-28 protocol and the five skills, and the `mcp` function's log should have no `[mcp] refused` lines. If a client's requests are refused, take 2026-07-28 out of `SUPPORTED_VERSIONS` in `functions/src/mcp/server.ts` and ship that as a patch: every client then goes back to 2025-06-18.

## 0.48.0 — 2026-12-01

### Added

- **Two guides of their own, for templates and for design systems.** *Start from a template* (`/d/docs-templates`) and *Dress your documents in a design system* (`/d/docs-design-systems`) say what each is and what it isn't, give a quick start, and show how to make your own. The design systems guide says plainly that it follows Google's DESIGN.md and does not replace a company's full design system, and it lists what a document takes from a design and what it doesn't. Both are written for people, in plain words, and link to each other. The public galleries at `/templates` and `/designs` link to them, and so do the user and developer guides. Chapters 08 and 09 of the user guide are now short summaries that point to the new guides, so each detail is written down in one place.

### Fixed

- **No more "every document can wear a design".** The design systems gallery, the landing page, the `/designs` description for crawlers and both guides said any document could wear a design system and take its voice. A web page that sets its own styles can't until it is made design-aware, and a design's voice is guidance for whoever writes, not something applied to the words. Each of them now says only what is true.

### Deploying

- **Publish the two guides before the push.** The galleries link to them, so publish `content/docs-templates` and `content/docs-design-systems` into the deployment's public Docs folder and make them public (`docs/operations/overview.md`). Then `bikeshed update` `docs` and `docs-developers`.

## 0.47.0 — 2026-12-01

### Added

- **Availability has a target: 99.9% over 30 days, in each region.** `scripts/ops.mjs provision` now keeps three service-level objectives on the hosted health probe, one each for Oregon, Virginia and Europe, so a failure in one region counts even while the others pass. The operations dashboard shows each region's availability against the 99.9% line and how much error budget is left. A new alert, *availability budget burn*, emails when one region has two bad minutes within an hour. Replayed over the last 30 days, it would have fired on 2026-11-11 and 2026-11-30, both Hosting incidents, and on nothing else. The 2026-11-30 incident (`docs/operations/incidents/2026-11-30-hosting-routing.md`) sent no alert, because the existing rule needs two regions failing for two straight minutes. Run `provision` once to create the new resources: until then, the hourly audit reports them as drift.

## 0.46.0 — 2026-12-01

### Added

- **Send to your agent opens your agent.** Every button that hands something to an agent now has an arrow that chooses where it goes. *Copy prompt* copies it, as before. Or pick an app, and it opens with the prompt filled in for you to read and send:
  - Claude, Claude Cowork, and Claude Code in the Claude app, in a terminal, in VS Code or on the web;
  - Codex, Cursor and VS Code Agents;
  - the GitHub Copilot app, Grok and Grok Bot.

  The pick becomes the button everywhere: the toolbar, cards and their menus, the Use panel, the galleries, Design…, Make a template and the landing. It stays until you pick another, kept on your account, or in this browser when you're signed out. The prompt is copied as well, in case the app doesn't open. A prompt too long for an app's link, or one carrying a document's link key headed for a web address, is copied instead, and the toast says why. Phones and tablets keep the share sheet. Each app shows its own mark in its maker's colours, Grok Bot aside, which has none (ADR 0050).
- **Grok Bot gets a lean prompt.** Its link holds 1,000 characters, so its prompt leaves out the AGENTS.md rule and all of "To connect" but the guide. `get_document` still hands its agent the rule. This is the one exception to SPEC §26's rule.

## 0.45.2 — 2026-12-01

### Fixed

- **Ten built-in templates wrote placeholders in angle brackets**, such as "Paid on <date>, thank you" and "<Product> roadmap: <period>", in their `AGENTS.md`. Markdown reads `<date>` as a tag, so the word did not show, and the browser's editor added a closing tag after it on the next save. They now use square brackets, `[date]`, and a test holds every built-in's Markdown to it.

### Added

- **Agents are told to write a template's placeholders in square brackets**, never in angle brackets, word for word in the agent guide, the `bs-design` skill, its design rules and the template authoring guide, and in one sentence in `publish_document`'s `kind`.

## 0.45.1 — 2026-12-01

### Fixed

- **A template's brief names `bikeshed-now@0.26`.** It named 0.25, which drops the `warnings` a template's publish returns, so an agent that followed the brief from a terminal was never told its template's `AGENTS.md` lacked a tagged part.

## 0.45.0 — 2026-12-01

### Added

- **A template's `AGENTS.md` keeps its two parts in tags.** The making part sits between `<making-a-document>` and `</making-a-document>`, and the working part, the `AGENTS.md` each document made from the template starts with, between `<working-on-the-document>` and `</working-on-the-document>`, each tag on a line of its own. A heading spelled any other way used to lose its part silently, so documents made from such a template started with no instructions for agents. What the working tag holds is copied as written, its headings at `##` as the document shows them. Templates written with the two headings keep working: each part is still found by its heading when its tag is not there ([ADR 0049](docs/architecture/adr/0049-a-templates-two-parts-are-tagged.md)).
- **A template made from now on is told when its `AGENTS.md` lacks a tag.** The version is made all the same, and the result of `publish_document`, `update_document`, `POST /publish` or a save in the browser carries `warnings`, one for each missing part, saying what follows from it and whether its heading was found instead. `bikeshed` prints each one as a `Warning:` line. Templates made before this release are never told.
- **Design systems and templates are portable.** Every text an agent makes or changes one by says so word for word: the agent guide, the `bs-design` skill, its design rules and the template authoring guide, and in one sentence the publishing tools and a design's brief. It must work on any host with nothing but its own files, never depend on, or tell an agent to use, a particular tool, command, path or account, and never assume whoever uses it has the tools or access its maker had. The two meeting-notes templates with a method no longer name `get_document` to fetch it, and a test holds every built-in's instructions to naming no tool, command, host path or local address.
- **A template's `AGENTS.md` added in the browser starts in its two tags**, the making part's first two rules in one and the lean shape in the other, and an edit keeps each part in its tag. The editor carries each tag as a comment and puts it back on save, because it wraps each heading in a section and the browser closes a tag left open at the end of its section.

### Changed

- **Every built-in template's `AGENTS.md` is written in the tags.** What each brief tells an agent and what each document made from a built-in starts with are unchanged, byte for byte; `scripts/check-content.mjs` now holds every built-in to the tags.

## 0.44.2 — 2026-12-01

### Fixed

- **The design picker's long tests fit a CI runner.** Two of them draw a list of 350 and 503 designs to its end, which took up to 3 s here and 5.2 s and 12.2 s on CI's runner, past vitest's default limit of 5 s, so 0.44.1 failed CI and never deployed. They now share a limit of 60 s, which only bounds a hang; what they assert is unchanged.

## 0.44.1 — 2026-12-01

### Fixed

- **A clean checkout builds again, so 0.44.0's changes can deploy.** The DESIGN.md reader in `functions/vendor/design-md/` is upstream's build, and the rule that keeps every `dist/` folder out of the repository kept it out too, so it existed only on the machine that vendored it. Every check passed there, while CI's fresh checkout could not load it, failed before the deploy, and left production on 0.43.0: 0.44.0 never deployed. The bundle is now in the repository, re-included by name, and a test fails if a file the functions load is not tracked.

## 0.44.0 — 2026-12-01

### Added
- **A document's address can change; its id cannot.** Its owner gives it any free address in the Rename dialog, checked as they type, or through `POST /organize { op: "address" }`, `rename_document`'s `address` or `bikeshed rename <doc> --address <new>`. Every address it has had keeps reaching it until its owner retires one, and links you copy or send name the new one. The new name is held in Storage first, so a create and a move racing for it cannot both win. Up to ten in a document's life; `docs`, `docs-developers` and the catalogue's ids are reserved, and built-ins keep theirs (ADR 0048).
- **`POST /address` checks an address while its owner types**, and suggests a free one close by. Every check of a name, by it, by a move or by a fork born at an address, spends one of 300 per account a day.
- **A fork can be born at the address asked for**, or not at all, and Fork asks for the copy's address too.
- **Rename a document where you are.** Its title in the viewer is a button for its owner and editors, and *Rename…* is in the viewer's ⋮ menu, on workspace cards and rows, and in a ⋯ menu on every explorer row, with F2 there too. One dialog refuses an empty or overlong title before sending and says a refusal in the server's words.
- **Two documents with one title are told apart.** In the workspace and the explorer, a fork shows its fork mark and any other shows its address, muted after the title. A title of its own shows nothing.
- **Fork asks first.** Fork asks for the copy's title, starting as the original's with "(fork)", and the folder it goes in before it copies anything, after a sign-up too.
- **A new folder from Put in.** The Use dialog's Put in ends with New folder: name it, press Enter, and the copy goes there.
- **Use this design system.** A design system's page offers it to every reader, as a template's offers Use this template: choose a template, see it wearing the design, then title it, file it and open it in the editor. Signed out, it signs you up and brings you back to the templates, instead of handing the design to an agent.
- **Speaker notes a reader can hide.** Notes show under each slide; *Hide speaker notes* in ⋮, there for a document that has any, hides them in every document opened in the tab until a reload, and the reader stays on their slide. Presenting never shows them, where the top of the next notes used to show under each slide, and printing, saving a PDF and every slide image leave them out whatever the document's own stylesheet says. An `aside.notes` inside a slide, as other deck tools write notes, counts as well as the deck kit's `aside.speaker-notes`. A Markdown document can carry notes the same way, drawn labelled and left off paper, and an agent reading any document as Markdown gets each note as a quote beginning **Speaker notes:**, not as more of the slide.
- **Superadmins see the built-ins in the Trash.** A built-in template or design system someone moved to the Trash went to its owner's Trash alone, so a superadmin who moved it there, or found it gone, could not see it again, and a Built in folder in the Trash could be restored only by its owner. A superadmin's Trash now lists every built-in in it, whoever owns it, each row saying "Built in" beside what it is, as `list_trash` (`builtIn`) and `bikeshed trash` do; they restore any of them, a Built in folder included, and delete one forever at a time from the browser with a code sent to their own address. Empty trash still takes only what is theirs, and says so when built-ins of others are listed. `GET /organize` answers the Trash as `list_trash` does.
- **Three more built-in designs:** Airmail in Playful; Apiary in Nature; Flash Sheet in Retro and period.
- **Six more built-in designs:** Bingo in Bold and loud; Gingham in Warm and crafted; Swiss Glitch, Concrete, Variable Lab and Holo Foil in Experimental.
- **Five more built-in designs:** Guilloché and Topstitch in Luxe and fashion; Pink Tape in Quiet and classic; Assay in Tech and product; Stave in Editorial and print.
- **Four more built-in designs:** Office Party and Pet Detective in Playful; Dot Matrix and Mid-Century in Retro and period.
- **Four more built-in designs:** Art Deco, Arcade Cabinet and Groovy in a new family, Retro and period; Desert Bloom in Nature.
- **Five more built-in designs:** Moss, Tidepool, Alpine and Orchard in a new family, Nature; Grain Field in a new family, Experimental.
- **Four more built-in designs:** Concierge in Luxe and fashion; Bureaucracy Deluxe, Mild Panic and Sticker Book in a new family, Playful.
- **Each built-in design says what it is for in words of its own.** The design rules asked for "what the reader should feel in the first second", and the built-in designs had answered in that same sentence, one after another. The rule now asks for the feeling in a sentence of the design's own, and no two built-ins share a sentence frame.
- **Five more built-in designs:** Clearance Sale in Bold and loud; Sourdough, Ceramics, Letterpress and Market Stall in Warm and crafted.
- **Four more built-in designs:** Spec Sheet in Tech and product; Neo Brutal, Poster Child and Stadium in Bold and loud.
- **Three more built-in designs:** Hearth in Warm and crafted; Velvet Rope and Perfumery in Luxe and fashion.
- **Four more built-in designs:** Broadsheet and Field Notes in Editorial and print; Terminal Velocity and Blueprint in Tech and product.
- **Five new built-in designs:** Ledgerline and Timetable in Quiet and classic; Sunday Supplement, Two Ink and Zine Machine in Editorial and print.
- **A one-page plan** for a new venture in Plan and decide, its break-even worked out.
- **More for selling and billing.** A statement of work, a mutual action plan, an account plan, a sales battlecard, a rate card, a follow-up recap, a receipt and a payment reminder.
- **Build the product, and more for planning, teams and careers.**
  - Web and phone app screens drawn as artboards.
  - Release notes, a feature brief, a research synthesis and a roadmap.
  - A budget summary, an interview scorecard, a portfolio and a speaker one-sheet.
- **Market and grow.** Fourteen templates:
  - landing pages for a product, a service and a waitlist, an event page and a fair comparison page;
  - a newsletter issue and an announcement email, each with an email-safe copy the agent makes on request;
  - a social set and an ad set drawn as artboards that download as images;
  - a campaign brief, a content calendar, a press release and a positioning one-pager.

  The announcement moves here from Share and present.
- **A drop cap a design can set.** `--initial-letter` in a design's `effects.css`, two to four lines deep, opens the first paragraph under a Markdown document's title and the design page's printed page; a template can draw it too. Sunday Supplement opens with one.
- **Try a design on a document.** A design system's page offers Try it on a document…: pick one of your recent documents, see it wearing the design, and use it there in one step.
- **Public galleries for templates and design systems.** Signed out, `/templates` and `/designs` are galleries of what Built in holds:
  - a chip for each folder, with its count, and a second row inside one;
  - a search, kept in the address;
  - large cards with a cover or a design's swatch, Preview, and Use with your agent, which copies a prompt and offers sign-up back to it.

  Both pages carry their items as words a crawler can read, robots.txt opens `/designs` to crawlers, and the sitemap lists both. The landing shows six designs beside the templates, and a public design read signed out offers Use this design. `publish-catalogue.mjs --public` opens the Built in folders and every item through the deployment, as a superadmin would, instead of printing a command for each.
- **Twenty decks in Pitch and present.** Each is ten to sixteen slides with speaker notes, built from the deck kit, and sits in a folder by occasion:
  - Fundraising: the pitch deck, a Series A, an investor update.
  - Sales: a sales pitch, a demo's frame, a business review, a proposal.
  - Company: an all-hands, a board meeting, a strategy offsite, a goals review.
  - Marketing: a launch keynote, a webinar, a conference talk.
  - Consulting: a kickoff, a workshop, findings and recommendations.
  - Training: a first day, a lightning talk.

  The general deck sits at the top of Pitch and present. Each deck is for a made-up business with figures that add up, and the quotes and screenshots are bracketed places for the person's own.
- **Meeting notes for every kind of meeting, in Meet and decide.** Two of them analyse a meeting's transcript, each with a method an agent follows, kept with the template:
  - **Deep notes** reads relationships, subtext and each person's position, with confidence tiers and an innocent reading beside every interpretation.
  - **Bullshit notes** audits claims, arguments, numbers and persuasion, rated by severity, with a charitable reading for each and a section on what held up.

  Both quote the transcript word for word, never infer anyone's gender or health, and stay private to whoever asked. Eleven more are notes an agent writes from a transcript: distilled, detailed, an executive summary, a one-to-one, a standup, a discovery call, an investor meeting, a hiring debrief, a vendor negotiation, board minutes and a retrospective. The meeting notes template moves here too.
- **Built-in designs in ten families.** Design systems ▸ Built in now holds ten folders instead of Calm and Vibrant, each a kind of look: Quiet and classic; Editorial and print; Tech and product; Bold and loud; Warm and crafted; Luxe and fashion; Playful; Retro and period; Nature; Experimental.
- **The ten existing designs reworked to the design rules.** Each states its purpose, temperament, stance and calling card, and records its decisions. Each carries the words its page shows documents saying, has a real italic, and passes the quality check, which now runs in `verify`. Changed faces:
  - Classic: Hanken Grotesk;
  - Editorial: Libre Caslon Display;
  - Nightglow: Sora and Funnel Sans, with a green aurora in place of a violet gradient;
  - Earthen: Rosario;
  - Bikeshed: an Inter italic.
- **A brand band for covers.** Designs gain a colour pair, `band` and `on-band`, for the band that covers, title slides and mastheads are drawn on, apart from the primary. By night it stays the day's deep band with light words, unless a design says otherwise. Before, a dark cover had to turn pale, because a dark scheme's primary is light so it can read as a link. The design page, the deck kit and the templates that draw a band use it.
- **A design picker for hundreds of designs.** Design…, Folder design… and the Use panel open on what they suggest: what the page wears, its folder's design, and the designs applied last. Beside the cards, Recent, Your team, Yours, Everything and each Built in folder say how many they hold. A search covers names, purposes and folders, and chips narrow by light or dark, colour, type and energy. Cards come 25 at a time as the list scrolls. Hovering a card previews it, and a design not seen yet appears at once, its stylesheet swapped into the page already in hand. Applying a design says "Now wearing …" with an Undo, which puts the old one back as a new version.
- **Finding a design among hundreds, on the server.** When a design system is published, it now carries:
  - **facets** derived from its own tokens: the ground it is drawn on, its main colour's hue band, its headings' kind of face, and how loud it is (from its Stance, else its colour);
  - its **Purpose**, as words a search matches.

  `GET /template` takes `facets` and pages one list at a time (`source`, `cursor`, 25 a page), with every list's count. `list_templates` and `bikeshed templates` (`--facets`, `--in`, `--cursor`) find designs the same way.
- **Recent designs.** Recent keeps the twelve designs a person applied last, newest first. The server writes it when a design is chosen for a document, worn by a restyle or set on a folder, from the browser, an agent or the CLI. A preview never counts, and a design the person can no longer read drops out.
- **A template's method.** A template whose making needs more than its AGENTS.md's short making part (how to read a meeting's transcript, what counts as evidence, how findings are scored) carries a `METHOD.md`, which its making part sends an agent to. It stays with the template: a document made from it gets no copy. A built-in's is at most 200 lines.
- **Pictures in the built-in content.** Templates, designs, samples and guides may carry PNG, JPEG or WebP files in their bundles, referenced by a relative path. Each is at most 2400 pixels on its longest side, carries no camera metadata, is credited with its source and licence in the bundle's CREDITS.md, and stays within its item's share (1.5 MB for a template, 1 MB for a design, 40 MB in all); every `<img>` has alt text. An image inlined as `data:` or fetched from another site is still refused.
- **Built-in categories nest.** A category of the catalogue may hold categories of its own, so Pitch and present can hold Fundraising and Sales; `publish-catalogue.mjs` makes each under its parent and finds it again by its path.
- **Artboards, downloaded as images.** An element marked `data-artboard="1080x1350"` is an artboard: a social post, an ad or a screen made to that size. Two or more page through like slides, and the image export becomes **Download images…**: every artboard listed with its size, chosen, at its own size or twice it, one as a PNG and several as one .zip, each image exactly the size it declares whatever the window shows it at, with the deployment's marking if it marks exports (ADR 0047).
- **Design rules for agents, in the `bs-design` skill.** `references/design-rules.md` beside the skill, served at `/skills/bs-design/references/design-rules.md` and packed into its download, holds 82 rules an agent follows when it makes or reviews a design system, or builds a page with no template or design: the brief, finding a direction, colour, type, space, effects and motion, imagery, words, documents and print, the hard limits on access and honesty, decisions and review. Each has an id, a reason and, where it can, a number. SKILL.md carries their core. A skill's `references/` are now served, stamped and zipped with its SKILL.md. `scripts/check-design-quality.mjs` checks the built-ins against every rule a file can show.
- **Covers for the built-ins without anybody's visit.** `scripts/capture-covers.mjs` renders every built-in whose cover is missing or was made by an older capture, with the app's own capture code in a headless Chrome, and uploads it through `POST /thumb` with a superadmin's token, the request their browser would send. Until now a cover existed only once a superadmin had opened the Built in folders, 24 covers a visit. The workspace and the operator now make a cover by the same function, and catalogue items carry their `version`, so whether a cover is current is read off one listing. Run it after `publish-catalogue.mjs`; a second run captures nothing.
- **Review stacks** (`e2e/`). `stack up --review` seeds a kept stack for a person: `superadmin@`, `pat@` and `sam@example.com` share one known password (`E2E_REVIEW_PASSWORD`, or the committed default for these loopback emulator accounts), the catalogue is published, public and covered, and sample documents are made. It prints the logins, the sign-in page and the stack's Mailpit, where a new person's sign-up code arrives; `stack logins <runId>` prints them again. `--landing-media <dir>` serves the landing story from the stack itself, so a stack's landing page plays it.

- **Design systems.** Publish a `DESIGN.md` (google-labs-code/design.md, read by its own `@google/design.md`, built from upstream's latest) and it becomes a design system, not a page: everyone who opens it sees its brand and voice laid out in the design itself (colours light and dark with their contrast, the type scale, spacing, corners, motion, components, the guidelines, and the voice from a `VOICE.md` beside it), with its checks in plain words and DTCG and Tailwind downloads. Bikeshed's own checks catch anything that would load from another site, a font named but not shipped, and text colours that are hard to read. An agent publishes one with `format: "design"` and gets the checks back, to fix and publish again.
- **Effects, graphics and logos in a design system.** An `effects.css` beside a `DESIGN.md` gives a design what the format has no words for: shadows, gradients, frosted glass, a glow, rules, a pattern, an ornament and an entrance animation, each checked against a small grammar and written again by Bikeshed, so nothing in it can load from another site or run. A design's logo, and the graphics it names, travel with it into every document it dresses, each SVG checked for scripts and outside links first; the Bikeshed design's mark now does. Every design prints its own type sizes in points, so a design with larger type prints larger, and prints flat, with no shadows or motion. A design's page opens on a specimen of it, and no longer lists its files; pickers draw a design from five colours and its heading font without loading it.
- **A note on every version.** One line on what a version is, from `note` on a publish, an update or a commit, shown in its history and in `list_versions` and `get_changes`.
- **Documents, Templates and Design systems each have their own place.** The workspace, and the explorer beside a document, show three roots, each with its own folders, opening the one that holds what you are reading; Recent, Shared with me and search show all three together, marked. Everything is now called Documents, at the same address. Cards and rows not yet captured show their kind's mark, and the trail above a document follows its space.
- **Dress a document in a design.** A Markdown document, or a page written to the design's custom properties, wears a design system: the one chosen, or its folder's (set once on a folder of documents, inherited by its subfolders), or its template's. A document keeps its look until it is restyled, which is a new version with only its design changed, and like an in-app commit waits for the review.
- **Templates.** Publish a page as a template, into Templates, and anyone who can read it can start from it: an agent in one call with its own content, or a person with a copy only they can see, filled in the editor, whose first publish is its version 1. A new document starts with the template's instructions for agents, and its link previews never name the template's example person. `list_templates` lists what a person can start from: their own, shared with them, used before, and built in.
- **Built-in templates print as pages.** The invoice, quote, one-pager, case study, CV and cover letter are Letter sheets whose own padding is their margin, kept on every page they run onto, with the design's type in points, so whatever the print dialog's margins, Save as PDF gives a clean page: the invoice, quote, one-pager and cover letter on one, the CV on two. A deck prints one 16:9 page per slide, and a Markdown document in a design prints the same way. The CV and cover letter are rebuilt on the model of the owner's own.
- **Built in.** Every account starts with a catalogue of templates and design systems, in folders under Templates ▸ Built in and Design systems ▸ Built in, one per category. They are ordinary folders, kept by the deployment's superadmins, and shared, made public or trashed as any folder is; whoever a Built in folder opens to sees it, and nobody else ([ADR 0046](docs/architecture/adr/0046-built-ins-live-in-platform-folders.md)).
- **Start from a template, in the browser.** Templates opens on its folders, Built in among them, and the templates you have used before. **Use this template** shows the template in the design it will wear and why, takes a title and a folder, and makes a copy only you can see until its first publish, which says who will read it; a copy made from a template leads Recent until then. Any document you can read can be copied as a template, with a warning that its words go with it, or sent to your agent to make a general one. The landing has four templates to start from, and an empty Documents space and a first Recent say "Start from a template".
- **Choose and change a design in the browser.** **Design…**, in a document's or a template's ⋮ menu, shows the whole page in the design beside a card for every design you can use, each in its own colours and type and marked Current, This folder's, Update available or Built in. Its one button says what it will do, Use, Update to or Remove the design, and the line under it what follows: the version it publishes, that scripts stop, or what the review is waiting on. **Folder design…** sets a folder's design and then restyles the documents already in it, one by one, naming any it skips and why. A document whose design has a newer version tells its editors, with the design's note. A downloaded page keeps its design, fonts included.
- **Instructions for agents, and a design's files, edited in the editor.** **Instructions for agents…** shows any item's `AGENTS.md`, headed by who sees it, and its editors add or edit it in the editor that edits documents. A design system's `DESIGN.md` and `VOICE.md` open the same way, with a preview of the unsaved edit and what its checks find. Each save is a version, and a save the review holds back keeps the edit on screen.
- **Send to your agent.** Every document, template and design system, and every card in the gallery, has a button that copies, or on a phone shares, what your agent needs: what it is and where, what you may do with it, how to connect, and the rule on instructions for agents. An owner's or editor's agent is told to revise and answer threads, a suggester's to propose, a reader's to read and comment.
- **Templates and designs from the command line** (in `bikeshed-now` 0.25.0). `bikeshed templates [query]` lists what you can start from; `publish --template <id>` makes a document from one with your page, `--design <id|none>` dresses it, `--as-template` publishes a template, and `--note` gives `publish`, `update` and `commit` their line of history. `bikeshed restyle <id> <design|none>` and `bikeshed folder-design <folder> <design|none>` change a document's or a folder's design, `mkdir --space` makes a folder of templates or design systems, and `get --file <path>` prints one file of a version. `bikeshed get` prints a document's `AGENTS.md` first, on stderr, so stdout stays the page.
- **Instructions for agents.** A document, template or design system can carry an `AGENTS.md`. `get_document` hands it out first, before anything else, and a version whose `AGENTS.md` holds what looks like a credential is refused.

### Fixed
- **An id no document could have gets the same answer as an absent one.** A request naming a document by something Firestore cannot hold as an id, such as `__x__`, a lone `.` or over 1,500 bytes, failed with a server error on some paths; it now gets the 404 or "no document" an absent id gets, everywhere.
- **Recent's list gives the name the room, not the last activity.** Last activity took more than a quarter of the row for a line like "You read it 3m ago", while a design's name and its Built in, Public and Design system chips folded onto two lines beside it. The name now takes most of the row, so at the list's widest a title and those three chips hold one line, and the last activity keeps enough for "New version 12m ago by you" on one line with its agent badge under it.
- **In the workspace's folder list, a space's folders sit a step in from its root.** Documents, Templates and Design systems and the folders at their top were drawn at one indent, so Built in read as a root of its own beside Templates. Their folders now sit a level below them, as they already did in a document's explorer.
- **Covers made one after another each wear their own fonts.** A capture embeds the fonts a document's stylesheets name, and kept the first document's for the rest of its run, so when a workspace visit or the operator's capture made covers for several documents in turn, every one after the first was drawn in the wrong face or a fallback, its name broken and running into the next line. Fonts are now read per document, still once for all of one document's slides.
- **Choosing Light or Dark on a design's page keeps it still, and it prints as the design prints.** The switch set every effect of the chosen scheme on the page, motion included, so a reader who asked for reduced motion saw the entrance play again on choosing one, and a page printed after choosing Dark printed dark, with its shadows. It also wrote the design's pictures as the stylesheet does, which the page could not find, so every logo, pattern and ornament vanished in forced Light and Dark.
- **The Trash says what each thing in it is.** There is one Trash for documents, templates and design systems, and every row in it said Document, and every folder just Folder, so a template or a design system could not be told from a document there. Each row now starts with Document, Template or Design system, in words a screen reader reads at any width, and a folder says which space it is in. `list_trash` gives each item its `space`, as `list_documents` does, and `bikeshed trash` starts each line with what it is. Delete forever, in its dialog and in the email with the code, names one item by what it is and counts the rest by kind, "1 template, 1 design system and 1 folder", where it had called them all documents, and a template or a design system opened from the Trash says "This template is in your Trash" rather than "This document". Deleting a template, a design system or a document forever now also deletes the server's record of the design it wore and the template it came from, which stayed behind.
- **A copy of a template can go to the Trash before it is published.** Use this template makes the copy at once, and its owner moving one made by mistake to the Trash was told to publish it first, which would have shown the template's example content to the members of its folder. It now goes to the Trash and back as any document does, and stays its owner's alone until its first publish.
- **A designed Markdown page keeps a reading measure, and spaces figures evenly only where they line up.** The page was 46rem wide whatever its face, so a narrow face ran well past 75 characters a line; it is now at most 68 of its own figures wide. Tabular figures were set in every table cell, which spread dates in a sentence; they are now set only in a column the author right-aligned, and in an HTML document's right-aligned cells.
- **A Markdown table's head and a deck's speaker notes sit on a plain ground.** Both were drawn on the desk behind a design's sheets, and a design may draw its calling card there, so a fragment of it was cropped into every table head and ran behind the notes.
- **A deck pages in a narrow window.** A deck whose slides are one landscape shape, as wide as the window lets them be, was read as prose in a window narrower than that shape, such as one on half a laptop screen: no slide list, no All slides, and Present scrolled instead of moving slide by slide. Every built-in deck sizes its slides that way. Slides that share one landscape shape and span the frame's width now count as slides at any window height, and prose keeps its keys.
- **Presenting keeps the slide you are on.** Present can resize the page twice as it starts, and an arrow key pressed between the two was undone: the slide, its number and the address went back one. Presenting from any slide but the first also opened between two of them, on the end of one and the start of the next. A resize now keeps the slide the reader is on, whether it comes from presenting, the slide list, the comments or the window.
- **A deck's sentences are never set in a design's capitals.** Slide titles and closing statements read as sentences; only the title slide's title and section titles take a design's capitals. A deck's tables now draw their rules in the design's own weight and style, as an invoice does, so a dotted or double rule reaches the slides too.
- **A deck's slides fit.** Tables were set at the body's full size, so a table of four to six rows under a two-line title ran past the slide's top edge and into the logo at its foot in nearly every built-in design. Tables are a step smaller, a slide too full now runs only into its foot, never off its top, a title or closing slide included, which had pushed its logo off the top. A list's points take most of the slide's width, so a wide or monospaced face no longer breaks a short phrase onto a second line; a picture leaves room for a title of three lines; a price plan's period sits under its price at the size of its points. Ten slides that were too long for some design are shorter, and every deck now fits in every built-in design.
- **A slide's title, statement or quote never ends on a word alone.** Titles, statements, quotes, a figure's label and the closing ask balance their lines, so a face that sets wide no longer leaves "clinics." or "22." alone at the end; balancing never adds a line.
- **A design's page balances its headlines too.** The name on its cover, the landing and post tiles' headlines, the type specimen's display and headline lines and the page's section titles even their lines, so none ends on a word alone ("…half past / six").
- **A deck wears a design's tracking everywhere.** Slide titles took a design's letter-spacing, but statements, quotes, the closing ask, figures, tables, timelines and the body did not, so a design that tracks its display type tight or its labels wide lost it on most slides. Every slide rule that sets a type role now sets that role's tracking too.
- **An invoice's and a receipt's details keep each label on one line.** On a desk, "Invoice number" broke onto two lines in 25 of 35 built-in designs, and the receipt's dates ran out of their column in many. The details column now widens to fit, and the address columns give way. A design whose body text is larger than 16 px sets the two parties side by side with the details under them, so its addresses keep their lines.
- **The design picker lays out beside its cards on a desktop.** Its width query styled the picker itself, which a container query cannot do, so at any width the sources stacked over the cards and no card showed on the first screen. On a phone its facets now fit one row that scrolls sideways, where the touch size had wrapped them into five rows over the cards. The galleries' folder chips also keep their words' width on a touch phone, where they had shrunk under them.
- **The design picker finds every design, however many there are.** The catalogue lists at most 50 of a person's own designs and 50 of their team's, and the picker searched only those, so with 350 of their own a design past the first 50 by name could not be found by typing it, and Yours said 50. Paging one list, in the app, through MCP or `bikeshed templates --in`, also stopped at 50. A list is now counted and paged to its end, a whole answer says how many each list holds, and the picker asks the server for the rest of a list cut short: a search there looks through every design the person may use, and the list draws the rest 25 at a time as it scrolls.
- **A template's italics are true italics.** The newsletter's sign-off, the service landing page's standfirst and quote, and the account plan's goals set a display, headline or title role in italic, and most designs ship no italic for that face, so the browser slanted the upright letters. They now take the design's text face, whose italic every design ships, at the same size, and the template check refuses an italic on those roles without it.
- **A bill's dates and totals keep their lines.** In the invoice, quote, receipt and payment reminder, a date no longer breaks between its month, day and year, and an agent filling one is told to keep it so. A tax line's base ("on 1,060.00") sits on a small line of its own under the rate, where it had broken onto a second line anyhow in every built-in design; the invoice's deposit line is shorter, its totals a little wider, and each amount lines up with its label's first line.
- **A design's font can be scaled.** An `@font-face` rule in a design's `fonts.css` may carry `size-adjust`, a percentage from 50% to 200%, so a face wider than its neighbours sets at their size without every type token that names it being made smaller. It was left out before, silently.
- **A design's sample words keep their no-break spaces.** The design page collapsed every run of space in `specimen.json`, the no-break space included, so a date or a time a design wrote to hold together ("December 5", "6:40 pm") could split across a line in the page's phone and landing tiles.
- **A design's drop cap reaches Markdown documents that open with a comment.** Every built-in Markdown template opens with its licence line, which renders as a section of its own before the title, so none of them ever showed the drop cap.
- **A deck's figures take the design's glow,** as the invoice's amount and the design page's figure already did.
- **A glow that draws.** `--glow` is a text shadow round a figure's letters, so it is two or three lengths and a colour, never inset. An inset glow or one with a spread is now refused, where before it was accepted and drew nothing.
- **A design's pattern keeps off the words** on a phone, a small post and a deck's title slide. It draws a design's ornament once, under the title, never on top of a quiet design's rule nor a second time in the figure card, it shows a drop cap on the first screen, and by night it keeps the edge of a deep cover.
- **Figures that read as figures.** Every design's stylesheet now sets lining figures in headings and captions, and lining, tabular figures in tables, with no specificity, so a face whose default is old-style no longer turns a 0 into an O or a total's 1 into an I. Templates' tables ask for lining, tabular figures too.
- **The deck kit:** a title's measure is set in em, not ch, so a wide display face no longer runs a title to four lines, and the title slide's logo never shrinks away. Every slide keeps room at its foot for the small logo and the slide number.
- **The invoice:** its details column is never narrower than the longest value it will not wrap.
- **The design page:**
  - A calm design opens on its paper, with its rule and ornament under its name, rather than on a slab of colour.
  - A pattern fades out under the words.
  - A figure is set lining and proportional, padded only for a glow.
  - A card's border gives way where its shadow already draws an edge.
  - A system font is named as a person would call it.
- **The invoice:**
  - No pattern under the amount due.
  - Ids and dates are never broken across lines.
- **The deck kit:**
  - A section slide is on paper, with the band's bar and the design's ornament, so it never melts into the page behind it.
  - A slide with no shadow has an edge.
  - A count on a chart's axis is never halved into a fraction.
  - The legend lies in a row.
  - One striking figure can have a slide of its own.
  - Every slide but the first and last carries the logo at its foot.

- **A "Make private after" date can be typed.** Typing its year, the field sent a date in year 2 at the first digit, the server refused it, and the field emptied before the year was finished. It now waits until the date is in the future; the calendar picker worked all along.
- **An operator publish keeps a public folder's reach.** `scripts/publish.mjs` deleted the public row of a document that is public only through its folder, so its next version was out of reach of readers outside the folder until something else rewrote it. The row now follows the new version.
- **Enter makes a paragraph in a Markdown document.** In Chrome, a line typed after Enter in the editor was a `<div>`, which reached the saved Markdown as a line of raw HTML. On a Markdown document, and on any file edited as Markdown, Enter now makes a paragraph. HTML documents are edited as before.

### Changed
- **Breaking: `rename_document`'s schema changes.** `title` becomes optional and `address` is new; at least one is required, and both are checked before either changes.
- **Every link the server sends out names a document's current address:** emails, the new `address` beside the `url` in agent results, the share URL, the shell's `og:url` and a new canonical, a reading's canonical, the embed's link, the sitemap and the catalogue. Links inside the app, `/content`, `/thumb` and `/download` keep the id.
- **`POST /unlock` takes any address**, and tells a member who came by one `{ docId, address }`. The reader projection and `public/{docId}` carry `address`, and the shell gives the app the docId in `<meta name="bikeshed:doc-id">`, so the viewer opens a document by any of its addresses.
- **`POST /session` answers `private, no-store`**, and a download's zip is named by the document's address when it has one.
- **The notice after a copy's first publish says where it stands.** "Published. Only you can read it." with a Private button, or Shared, Public or Anyone with the link through its folder, each opening Share, which now names that folder the same way. It used to offer "Anyone with the link…" as if that were the next step.
- **Cursor is called Grok Build (ex-Cursor)**, its name going forward, wherever an app or an agent is listed: Connect an app and the skills steps on the account screen, the guides, the agent guide and `/llms.txt`, the `bs-publish` skill, the README and its picture, and the CLI's and the plugin's READMEs. Its configuration paths and links keep their names.
- **A design's page is a row of tabs, each showing the design at work.** Its first screen, which is its cover, is a slim header (the logo, the name, Light and Dark), a row of tabs and a poster of the design: the name in its display face as large as it fits, its logo and ornament, the opening of its purpose, cut at a clause so it is never clipped mid-phrase, its buttons, a strip of its colours, and a post over a slide in its own words, so that at the size of a card each design stands apart from the rest. Under the poster come its colours, type and voice in plain words. *Landing page*, *Dashboard*, *Mobile app*, *Social*, *Email* and *Documents* each show a whole piece of work made in it: a landing page with its hero, offer, quote, call to action and footer; a SaaS app with its sidebar, figures, charts, orders and settings; three phone screens; a post, a story, a link post and three ad sizes, each labelled with its size; a newsletter issue; a letter, an invoice and three slides. Everything a designer or developer inspects is on the last tab, *Tokens & specs*, and nothing before it names a code or a value. Buttons, links, tabs, cards, rows, chips and fields answer a pointer and the keyboard with a layer of their own ink, a press, a ring and a lift; the layer turns the other way where their own ink would leave a word under AA, and a design's own `-hover`, `-pressed` and `-focus` variants win. Tooltips name the dashboard's icons, give each bar's value, explain a field and name the poster's colours. The tabs, like Light and Dark, are radio buttons, so the page still runs nothing. A design with an error says so in the header, and the line opens its checks. On paper every tab prints, each from a new page. The words come from an optional `specimen.json` beside the DESIGN.md; a field that fails is a warning, and neutral words stand in. The landing's Dress it in a design draws each design's cover, as the gallery does, and its swatch only until one is captured.
- **Agents ship a page's pictures as files, and write speaker notes one way.** Every text an agent reads (the agent guide and `/llms.txt`, the publishing and design skills, the design rules, every deck template's AGENTS.md, the developer guides) says, word for word, that a page goes out with its pictures, stylesheets, scripts and fonts as separate files beside it, never embedded as `data:` or base64 unless the person asks for one self-contained file; `publish_document`, `update_document` and `bikeshed --help` say it in a sentence. Before, the guidance argued for files but still said a `data:` URI works. The same texts say how speaker notes are written. `functions/test/conventions.test.js` finds both in each.
- **"Hide comments and cursors".** The switch that hides every comment highlight and everybody else's cursor, in ⋮ and as the eye after the people, was "Hide comments and others' activity", which broke onto two lines in the menu and shared a word with Activity just below it. Menu entries now stay on one line, the menu growing to its longest; on a phone they may still wrap. The eye now comes before the people, beside the first of them; after them it sat past the room the bar keeps for folding, in blank space.
- **The ten built-in designs, reworked again** after four independent critiques, each with its own calling card on covers, the invoice and the deck, and a mark that reads as itself at a deck footer's size.
- **The twin check sees covers and nights.** Built-in designs must also differ by night, and their cover bands by at least 0.05 in OKLab.
- **The font tool can make a feature's forms the default and widen a word space** (`tools/build-font.py --freeze lnum`, `--space`), and a new `tools/untab-font.py` keeps a hyphen out of a face's tabular figures. Built-in fonts whose zeros read as the letter o now ship lining figures by default, and every such change has a rebuild line that reproduces its file byte for byte.
- **The secrets check keeps this machine's paths out of commit messages too.** It already refused a home folder in a tracked file. It now also refuses macOS and agent-session temp folders, a Windows home folder, and a relative path into a checkout beside this one, whose folder names it reads from git at run time rather than listing them. Commit messages on the current branch are held to the same shapes. Five evidence notes in `e2e/campaign.json`, one in the historical triage and two in the planning snapshots named folders that only ever existed on one machine; they now say what the evidence was.

- **`bikeshed` refuses an option it does not know** (in `bikeshed-now` 0.25.0), and one given to a command that would ignore it, instead of ignoring it: 0.24.0 would take `publish page.html --template invoice` as a plain publish, publish an unstyled page and report success. `-h` is now `--help`.

## 0.43.0 — 2026-11-24

### Changed

- **The wordmark takes you from a document to the folder it is filed in.** The mark at the top left always went to Recent, so leaving a document by it lost track of where the document lives, and finding its folder again meant walking the folder list. From a document it now opens that folder in the workspace, with the folder list opened down to it, or Everything for a document in no folder. A document read only through its link, one in the Trash and one shared with you without its folder still lead to Recent, as the mark does on every other page (SPEC §13).

### Fixed

- **Slide thumbnails take the shape of the slides.** Every thumbnail in the slide list and the overview was laid out at the window the deck was read in, and shaped like it, so on a phone, or on a desktop with the explorer, the slide list and the comments open, a landscape deck's thumbnails were portrait, each a small slide between bands. A thumbnail now shows the slide's content, contained and centred: a letterboxed stage alone, a page in its own shape, so a CV's pages are portrait, and a deck whose slides fill the window and reflow is shown as on a 1280×720 screen, 16:9. Previews are laid out as on that screen, as stored images already were, and stored images are now cropped to the same content, so an editor's next visit captures them again (SPEC §6d).

## 0.42.0 — 2026-11-23

### Added

- **Hide comments and other people's activity.** An eye after the people at the top of a document, or an entry in ⋮, hides every comment highlight and everybody else's cursor and selection, for a clean page, until you show them again or reload the tab. You still show up for others and can still follow them. Opening a comment from the panel while they are hidden blinks its passage twice and leaves nothing marked (SPEC §6, §16).
- **The slide list shows who is on each slide.** Everybody else in a deck is a dot in their colour on the slide they are on, round while they read and a diamond while they edit, up to three and then a count, and the slide's name says who is there, "Slide 7: Pricing, with Dana K". A dot moves as its person moves. Somebody whose tab shares no slide is not shown on one, and is still among the people at the top (SPEC §6d).
- **The list of your documents beside a document can be made wider or narrower.** Drag its right edge, or focus the edge and use the arrow keys (Shift for bigger steps, Home and End for the narrowest and widest). Enter or a double click puts it back to where it starts. It stays between 200 px and the lesser of 480 px and a little over a third of the window, so the document always keeps the rest, and your account remembers the width on every device. On a narrow window, where the list opens over the document, it keeps its own width (SPEC §13).

- **A document's name that does not fit in that list is shown in full when you rest the pointer on it,** or when you reach it with the keyboard. A card beside the row shows the whole name, its cover, who owns it, where it is filed, whether it is private or shared by link or in public, how long it takes to read, when it was last updated and how many times people read it. A name that fits shows nothing, and a touch opens the document as before (SPEC §13).

### Changed

- **Your view choices follow your account to every device.** How you sorted and laid out each kind of page in the workspace, and which of Recent's filters you left on, were kept in the browser alone, so a new laptop or a second browser started from the defaults. They are now kept with your account, beside whether the list of your documents stays open, and this browser keeps a copy so a page draws right at once. A tab takes them from your account when it opens and keeps its own from then, so changing one in one tab changes no other page already open. What a browser had chosen before moves to your account the first time you sign in, unless your account already has a choice of its own. The privacy page says so (SPEC §13, ADR 0041).

### Fixed

- **Presenting shows only the deck.** Comment highlights, suggestions and other people's cursors and selections stayed on the slides while you presented. Nothing that is not the deck's own is drawn while presenting now, and all of it comes back when you stop (SPEC §6d).
- **Commenting no longer rearranges a slide.** A comment's passage was drawn by wrapping its text in elements of ours, and on a deck built from flex and grid layouts an element around part of a run of text splits it into separately placed pieces, so a slide's words jumped apart for everybody reading it, and a tight line could wrap. Highlights in HTML text are now painted by the browser, with no element in the document at all: a tint and an underline in the author's colour, struck through for a suggestion, heavier for the thread you have open. A suggestion's replacement shows in a label just above the end of its passage. A click still opens the thread under it, and the hand still shows over one. On a document whose scripts are blocked, in Safari, tapping a highlight in the text no longer opens its thread; the comments panel does. Highlights in SVG text are drawn as before (SPEC §6, §22, ADR 0043).
- **Somebody's selection shows only on the slide it is on.** On a deck that stacks its slides, every hidden slide keeps its box exactly where the shown one is, so another person's selection and name on slide seven were drawn over every slide you turned to. A selection is now drawn only where its passage can be seen, and redrawn as the deck changes slide (SPEC §16).
- **Following someone through a deck takes you to their slide, whatever their screen.** A follower went by slide only when both viewers paged the deck. Someone whose viewer laid it out taller, on a short window or with its scripts not trusted, shared a place in the text instead, and a deck that stacks its slides cannot be scrolled to a place, so the follower's chip pressed and the deck stayed where it was. A follower now goes to the person's slide whenever their document has it, else to the slide holding the place they share. On such a deck the place itself named the last slide, because a hidden slide keeps its box exactly where the shown one is, and it was sent only on a scroll, which such a deck never makes; it now names only what the reader can see, and goes again with every slide change. A tab still running an app from before slides were shared sends neither, and following it now says so, and to ask them to reload, instead of doing nothing (SPEC §16).
- **A Markdown document's `.md` address answers the Markdown it is written in.** `/d/<id>.md` made Markdown back from the HTML compiled from the author's Markdown, so an agent with only a link got a copy that lost what HTML could not carry back, such as a `<mark>`, under front matter saying "it is not the source" of what was the source. It now answers the stored Markdown byte for byte, under front matter that names it the `source` and gives its title, version and addresses, as `get_document` and `bikeshed get` already did without the front matter. That front matter is not part of the document, so `update_document` now refuses Markdown that opens with it, or with a reading's, instead of publishing it as the document's first lines. An author's own front matter publishes as before. HTML documents still answer their reading ([ADR 0042](docs/architecture/adr/0042-a-markdown-documents-address-answers-its-markdown.md)).

- **A printed or saved PDF has the pictures that sit beside the page as files.** Print waited a fixed quarter of a second, then printed whatever the print view had by then. The print view asks for every file beside the page again, and a member's SVGs are never cached, so on a real document 0 of 223 SVGs and 12 of 19 photos had arrived when the dialog opened, and the PDF showed blank boxes where they belonged. Print now waits until the page, every picture and its fonts have loaded, for at most 15 seconds. A picture marked to load lazily is fetched at once, because the print view has nothing to scroll it into. After a second you see *Preparing the print…* until the dialog opens, and pressing Print again meanwhile does nothing. If something still has not arrived at 15 seconds, it prints anyway and tells you how many pictures may be missing (SPEC §20).

## 0.41.2 — 2026-11-20

### Fixed

- **Opening the explorer in one tab no longer opens it in every other.** Each page followed the account's record live, so pressing the toggle in one tab, or on another device, opened or closed the panel in every page of that account already open. A tab now reads the account once, the first time it opens a document, and keeps its own choice from then until it is reloaded. A new tab, a reload and another device still start from the last choice you made anywhere (SPEC §13, ADR 0039).

## 0.41.1 — 2026-11-20

### Fixed

- **The explorer opens on the folders above the document you are reading, and nothing else.** It opened with Recent expanded every time, plus whatever had been expanded before, so it showed what you read lately rather than where you are. Now every opening expands only the folders above the open document, whether it is the toggle, a page load with the explorer left open, or the drawer on a narrow screen. Recent, Shared with me and anything expanded earlier start closed. Opening another document while it stays open still keeps what you expanded and opens the way to the new one, and a filter you typed is still there when you reopen it. The open document is now scrolled into view in the tree rather than at the top of Recent. Before, a document inside a folder was never scrolled to on the first opening, because the scroll ran before its folders opened (SPEC §13, ADR 0039).

## 0.41.0 — 2026-11-19

### Added

- **Your documents, beside the one you are reading.** The first button in a document's toolbar opens a list on the left: a filter by title, Recent, Shared with me, and every folder with its documents, the open one marked. Opening another document from it keeps the list, its open folders and its filter as they were, because the list sits outside the viewer that each document remounts. Whether it is open is kept on the account, so it follows you to every device. At 1100 px and below it is a drawer over the document that starts closed every time and never changes what the account remembers. It is hidden while you edit, because leaving a document mid-edit drops what the editor has not saved yet (SPEC §13, ADR 0039).
- **People are shown by first name and last initial, with their address under the pointer.** The header, comments, suggestions, the people in a document, the details panel, Recent and the Owner column showed an address, or the whole name a sign-in provider gives. Each now shows a dot in the person's colour and a short name, “Pavel S”. It is your sign-in name, shortened, unless you type another on Account, which a sign-in never replaces. Somebody with no name, a password account say, is named from their address. Names live in `profiles/{uid}`, which anybody signed in may read by uid and nobody may list. Sharing, teams, email and agent output keep addresses (SPEC §16, ADR 0040).

## 0.40.0 — 2026-11-19

### Added

- **A folder, or several files, publish as one document from the browser.** The upload dialogs took one page or one zip. They now take a page, a zip, a folder (dropped, or chosen where the device has a folder picker) or several files at once, and say before anything is sent which page opens first, what was left out and why, and every problem with its fix. Upload and Publish stay off until there are none. A folder dropped on the workspace is one document, as a file was (SPEC §24, ADR 0037).
- **A new version says file by file what it changes before it is published.** A page replaces the page and keeps the rest. A folder or a zip becomes the whole next version, and the dialog names each file it removes. Loose files, a new screenshot dropped on the open document say, each replace the file of the same name or are added, and two files of one name are refused rather than guessed. From the command line, a path named from the folder above the published one, `deck/img/chart.png`, replaces `img/chart.png` rather than adding a copy, and the output marks each file that was added. The result says how many files changed, stayed the same and were removed. Opened on the document itself, the dialog no longer vanishes when somebody else publishes: it says which version arrived and will not send over it, as the workspace's has. Once every byte has been sent, closing the dialog or leaving the page no longer cuts off the publish's answer.
- **Agents send a page's files beside it.** `publish_document` and `update_document` take `files`, each `{ path, content, encoding? }`: stylesheets, scripts and SVG as text, small pictures and fonts as base64, up to 10 MB in all. `update_document` with `files` alone replaces just those and keeps the page and everything else, so a revision sends only what changed. The publish skill and the agent guide now say to put what a page uses beside it rather than inline it.
- **`bikeshed publish <folder>` and `bikeshed update <id> <folder>`** send a folder as one zip, saying what they left out and refusing before sending a folder the deployment would refuse. `bikeshed update <id> <files…>`, or one file that is not a page, replaces only the files of those names, and the output says where each went. `POST /publish?update=<id>&merge=1` is the endpoint behind both.
- **Video and audio play and seek, in Safari too.** `/content` sent every file whole and answered no range request, so a player could not skip ahead and Safari would not play a video at all. A video or a recording now answers, once the proxy has decided the caller may read, with a signed link to that one file in Storage that lives ten minutes, which answers ranges. The emulator cannot sign, so there it streams as before. The viewer's frame and the embed page's allow fullscreen.
- **Films and recordings up to 200 MB, and versions up to 500 MB.** A request body is capped at 25 MB, so a document could not be larger. A picture, a film or a recording now goes straight to Storage: `POST /media` opens an upload session on an object of the uploader's own, and the publish names it with `media=<id>`, checks it and hashes it before the version holds it. The browser and the CLI do this for the largest media in a folder, or a film dropped on a document, until the rest fits one request. Anything else beside a page is still 25 MB at most (ADR 0038).
- **`bikeshed` resumes a large upload and skips what is stored.** It sends a film in 8 MiB pieces, and after a dropped connection goes on from what Storage holds. On `update` it hashes each large file and names one the document already stores with `have=<path>:<sha256>` instead of sending it again.
- **A version over 25 MB downloads.** Download built a version's zip in memory and refused one over 25 MB, which was fine while no version could be larger. A large version's zip is now built once, beside the document, and handed over by a ten-minute link, as a video is.
- **A member's browser keeps a version's pictures, stylesheets and fonts for up to an hour**, capped at expiry, so files beside a page are not fetched again on every view. Scripts, SVG and pages stay uncached, because trust is given for their bytes.

### Changed

- **Breaking: the MCP tool schemas change.** `publish_document` and `update_document` gain `files`, and `update_document` requires only `id`, with `content` optional when `files` are sent.
- **`bikeshed update <id> <file>` decides by the name alone.** A zip under another name, `bundle.bin` say, was taken for a whole new version by its first bytes. Now only a `.zip` replaces every file, and any other single file that is not a page is laid over by its name, bytes intact, and marked added when it is new. A `.docx` or a `.pptx` is a zip too, and is now laid over like a picture rather than refused as a bundle with no page. A script that sent a zip under another name should name it `.zip`.
- **A zip leaves out what a folder does:** any file or folder whose name starts with a dot, such as `.env` and `.git`, `node_modules` and `__MACOSX`, as well as `.DS_Store` and `Thumbs.db` as before. A zip that held such files publishes without them, so republishing it mints a new version once. A path in an archive is now refused as unsafe before anything is left out, and a path over 256 bytes is refused, so 2,000 of them fit one version record.
- **A new version stores only the files it changes.** Each version used to be a full copy of every file, so changing one picture in a deck read every file back, uploaded every one again and kept a second copy of each. Each file's bytes are now stored once for the whole document, and a version lists which file sits at which path. An update, an in-app commit, an agent's commit and a fork write only what they bring and name the rest. Every way of publishing that mints a version answers how many files changed, stayed the same and were removed; an identical upload answers `deduped` as before, with no counts. Versions published before this keep their own copies and read exactly as before; the first version made over one stores its files once (SPEC §4, ADR 0036).
- **Breaking: the content hash covers the file list.** SPEC §9.1 v2 hashes each file's path, size and SHA-256 rather than every byte, so a version is hashed from the list it records and minting reads nothing it carries over. Versions minted before keep their v1 hash, and publishing the same bytes again still mints nothing, compared with the current version in its own framing. A content hash a client stored earlier does not equal the v2 hash of the same bytes. §9.1 used to say the paths were sorted in byte order; they always were sorted as UTF-16 code units, and the text and a new golden vector now say so.
- **Withdrawing a version deletes only the files no other version uses.** Its dry run lists what it deletes, with the paths that name each file, and what it keeps, with the versions that share it. To take a file out of a document entirely, withdraw every version that uses it.
- **Operators run `scripts/setup.mjs` once more.** Its content-bucket step now adds a lifecycle rule that deletes `staging/` and `downloads/` a day after each object is made, keeping any rules the bucket has. Without it nothing breaks, but staged uploads and built downloads are never deleted. `createDoc` and `downloadBundle` now run with a 300 s timeout, so a publish of large media that outlasts Hosting's 60 s still lands; the browser says so on a `504`.

### Fixed

- **An older `bikeshed` can no longer publish a picture as the page.** Up to 0.23.0, `bikeshed update <id> chart.png` sent the picture to `update_document` as the page's new text. On an HTML document the only check was for a tag, which 6 of this repository's 9 pictures pass by chance, so the page became the picture. `update_document` now refuses content with a NUL byte in it, which pictures, films and fonts have and pages do not. A stylesheet or a script is text, so an older CLI still sends one as the page; the skills, the guides and the CLI's README now say so, and say to check `bikeshed --version` first.
- **Closing the upload dialog stops the upload.** Cancel, Escape or a click outside closed the dialog and left the upload running, and it published anyway. Closing it while the bytes are on their way now stops them and nothing is published. Once they have all arrived the dialog says publishing will finish, and offers only its own close. Leaving the page while sending asks first.
- **A file that is not there is a 404 that nobody caches.** A HEAD answered 200 for any path, and a missing file at a public document's address answered 404 with `public, max-age` already set, so a shared cache could keep the 404 for five minutes. A HEAD now asks whether the file exists, at no cost when the version's list knows it, and every refusal is `private, no-store`.
- **Sizes read as megabytes.** The dropzone showed a 200 MB file as "204800 KB".

## 0.39.2 — 2026-11-19

### Added

- **You can see who is following you.** Following someone was invisible to them. Now the follower's presence record says whom they follow, and the person followed sees that follower's chip marked with an eye, read aloud as "Following you", and a light wash of the follower's colour. People following you come first among the names, so a narrow bar folds them away last, and one folded anyway is named so in the "+N" list. Only the person followed is shown it. The follower's own chip says the person can see it, and letting go clears the mark at once. The presence rules accept the new field as a uid that is not the writer's own. A tab still running an older app shows no mark and sends none (SPEC §16).

## 0.39.1 — 2026-11-18

### Fixed

- **Pressing a person's name takes you to where they are, even before they have moved.** A reader's place was shared only once they scrolled or changed slide, so following someone who had just opened the document, or who had stayed at its top, did nothing. It is now shared the moment the document opens, and again, with the slide, whenever their presence record is made anew, such as after somebody publishes (SPEC §16).

## 0.39.0 — 2026-11-18

### Added

- **A link can open a document on a comment, a slide or a section.** The place goes after `#` on the document's address, where the server never sees it: `#<id>` for a section or slide its author gave an id, `#slide=5` for a slide without one, and `#comment=<thread>` on the path of the version the thread is on, so the link still works after the next version. Opening one lands there once: the slide shown, the section at the top, or the thread selected with its comments open and its passage on screen, a resolved one included. A comment that is not on that version, or that the reader cannot see, opens the document with a notice saying so, and signing in comes back to the same comment. On a deck the address follows the slide you are on, replaced rather than added to your history, so copying the address bar shares the slide and Back still leaves the document, and a frame that reloads returns to that slide. **Copy link** is on every comment, beside Comment and Suggest edit when you select a passage, for any reader, and as **Copy link to this slide** in a deck's menu. A copy keeps your own path and link key, and adds nothing else (SPEC §6e, ADR 0035).

- **Comment emails and agents link to the comment itself.** "Reply in context" in a comment or suggestion email now opens the document on that thread. Over MCP, every thread in `get_comments` has a `url`, and `add_comment`, `reply_to_comment` and `suggest_edit` return the thread's `threadUrl`, pinned to the thread's version and carrying the link key when the agent came in by it; `bikeshed comments` prints it under each thread (in `bikeshed-now` 0.23.0). The agent guide and the comment skill say to hand it back (SPEC §14, §19).

### Fixed

- **Following someone keeps you where they are, in a deck and on a screen of another size.** Following shared one number, how far down the page the person was, and replayed it. A deck that runs its own script stacks its slides and moves without scrolling, so the number never changed and the follower stayed on the first slide; and on a phone following a laptop the same fraction of a taller page is other words. The person followed now also shares which slide they are on, and where in the text the top of their screen is, between the elements with ids above and below it, and a follower goes to that slide, else to that place, else to the fraction as before. A follower who moves through the slide rail, the overview or the arrow keys now lets go, where before the next update of anybody's presence pulled them back. The presence rules accept the two new fields and bound them like the rest (SPEC §16).
- **A deck that fades between its slides is no longer moved past the slide it was sent to.** The viewer moves such a deck by pressing its arrow keys, counted from the slide it is showing, and while it fades the slide it is leaving is still showing. So a second move inside the fade, from the slide rail, a link opened right after another, or following someone through several slides, counted from the old slide and overshot. A move now counts from the slide the deck was last sent to until the deck stops moving (SPEC §6d).
- **Selecting a comment on a slide shows that slide.** A deck that runs its own script usually stacks its slides in one place and shows one at a time, and there a passage on a hidden slide still sits inside the viewport, so the viewer judged it already in view and did nothing; scrolling could not have shown it anyway. A thread whose passage is on another slide now moves the deck there the way the slide rail does, through the deck's own arrow keys, and only a passage on the slide being shown, or in a document without pages, is scrolled to. A resolved thread, whose passage is not drawn, is taken to as well, still without drawing it (SPEC §6, §6d).

## 0.38.1 — 2026-11-18

### Changed

- **`playwright-core` moves to 1.65.1, for development only.** It drives Chromium r1255 in place of r1254, and the end-to-end harness still prefers the cached Chrome for Testing build that matches it. Dependabot's pull request for it closes once main carries it.

### Fixed

- **Back from a document returns to where you were in a list.** A list unmounts while a document is open, so coming back drew it again from the top, 25 items long, however far down you had been. How many items were drawn and how far the window was scrolled are now kept for that history entry in the tab's session storage, and restored once the list has drawn. They are keyed by an id the entry carries itself, because the router gives every freshly loaded page the same key. The same holds moving between the workspace's own pages: Back to Everything from a folder returns to where Everything was, and a page opened from the rail or a folder starts at its top, where before it kept the last page's scroll. A new visit, or a different view, folder, sort, layout or filter, starts at the top (SPEC §13).
- **A busy CI runner no longer stops a deploy over the head scanner's time budget.** The 0.38.0 deploy failed once because a linear scan of 256 KiB took 207 ms of CPU under coverage, against a 200 ms budget; it takes about 100 ms elsewhere. The budget is now one second, five times the worst linear run and sixteen times below a quadratic one, which still fails it after about 18 s.

## 0.38.0 — 2026-11-18

### Added

- **Every workspace list draws 25 items at a time and adds more as you scroll.** Recent, Shared with me, Everything, every folder and the search results on them drew everything they had at once, which for a busy reader was hundreds of cards above the one they wanted. Each now draws 25, folders first, and the next 25 when the end of the list comes into reach. A "Show 25 more" button does the same for a keyboard or a screen reader, and moves focus to the first item it drew. A line under the list says how many of how many are shown. A new page, folder, search, sort, filter or layout starts again at 25. The list is still fetched whole, so a search, the sort and the filters reach every item. A folder opened by its link draws the same way (SPEC §13).

## 0.37.3 — 2026-11-18

### Fixed

- **A long document's reading reads to its end.** A reading parsed at most 2,000,000 characters of the page after its scripts, stylesheets and inline images were stripped, so a tracker of 2.3M stopped part way down. It now parses up to 8,000,000, which a page like that reads in under 2 s on one CPU (ADR 0034).
- **A page that costs more than it looks no longer stalls the service that reads it.** Length never bounded what a reading cost: 2M characters of bare paragraphs took 23 s to convert, because the converter copies its whole output for every sibling it adds, and 100,000 nested `div`s took 48 s to parse before overflowing its stack. That ran on the request's own thread, so every other request on the instance waited, it could pass the 60 s a function has, and it failed before anything was kept, so every read paid it again. A reading is now made in a worker with a deadline and a heap ceiling, one at a time per instance: 8M characters within 20 s, then 2M within 12 s, then 250K within 8 s. A page that fits only a shorter attempt says it was too complex to read whole; one that fits none says it could not be read, and its source is one call away. Either is kept, so it costs its budget once. The agent guide said a reading was made fresh each time, which has not been true since 0.37.2; it now says a reading is kept (ADR 0034).

### Security

- **`fast-xml-parser` moves to 5.12.1.** It reaches the functions through `firebase-admin` and `@google-cloud/storage`, and before 5.12.0 an unterminated stop-node tag cost it quadratic CPU (GHSA-474x-hrwr-fgx4, low). Only the lockfiles move, with the four packages it brings.

## 0.37.2 — 2026-11-17

### Changed

- **The functions are split by area.** `functions/src/index.ts` held every deployed function in 3,589 lines. It now only re-exports them, and each of its sections moved unchanged into `functions/src/endpoints/`: `session`, `content`, `sharing`, `editing`, `workspace`, `reading`, `verification`, `account`, `discovery`, `triggers` and `agents`, with `runtime` holding the option sets and what every handler shares. The MCP tool table, 1,969 lines in `functions/src/mcp/tools.ts`, is split the same way into `functions/src/mcp/tools/` (`documents`, `suggestions`, `folders`, `feedback`, and `shared` for what several tools use), and `tools.ts` lists them in the order `tools/list` always gave. The functions a deploy sees, their names and their settings, and every tool's name, description and schema, are identical. A test now holds every function to the runtime settings an operator manages, which a module loaded before `setGlobalOptions` would have reset, and the end-to-end harness's control patches, its zero-email guard and the tests that read a handler's source all follow the code to its new file (SPEC §8).
- **Dependency updates, for development only.** `vite` moves to 6.4.6 in the app, which escapes module ids when it resolves a virtual module. `playwright-core` moves to 1.65.0, which drives Chromium r1254; the end-to-end harness prefers the cached Chrome for Testing build that matches it, as before.
- **A version's Markdown reading is made once and kept.** `/d/<id>.md` and `get_document` made the reading again on every request, and `get_document` did it for every 200,000-character page of a long one, so reading a 2 MB page through `bikeshed get` converted it four times. The reading is now kept beside the version the first time it is made, and a later read or page is a Storage read and a slice. It is named by the version's content hash, not its name, so a version name minted again after a withdrawal never gets the old one's reading, and by a fingerprint of the rules, so a change to them is never served an old reading. `delete-version` removes a withdrawn version's kept readings and lists them in its dry run (ADR 0033).

### Fixed

- **Seven end-to-end controls test something again.** All seven failed before the split, the same way on the tree before it. `smoke` and the MCP read-acknowledgement case still compared `get_document`'s answer with the uploaded HTML, which since 0.37.0 is a Markdown reading unless the call asks for `as: "source"`, so the smoke MCP case and the three read-acknowledgement controls failed on a clean stack; both now ask for the source. `controls-a20-mcp-move-root` had drifted 240 lines and made `get_lineage`'s `folder` required instead of `move_document`'s, so its oracle had nothing to see. The two A23 invitation controls stopped compiling when email moved behind a lazy import (ADR 0008): they called `sendInvitations` with nothing in scope, and one used `findGrantsForTeam` without importing it. Each is re-cut against the current source with the same bug planted.
- **A large document's Markdown reading no longer kills the function that makes it.** `/d/<id>.md` and `get_document` ran at the 256 MiB default. Reading a 2.2 MB page, production killed `docMarkdown` three times in thirty seconds, so every fetch of it took 3.5 to 5.1 s with a cold start inside, and `bikeshed get` failed with a 500 when `mcp` was killed on the fourth page. Both functions now run with 1 GiB, pinned by a test. Neither is kept warm, so the memory is paid per request.
- **A reading keeps apart the words a stylesheet keeps apart, and a quote of it still lands.** Where a span or a link touches another with nothing between, as a metric's number and its label do, a reading ran them together (`256Applications out`). It now puts a space there, except between single letters and inside code. A chart drawn from boxes with `role="img"` and an `aria-label` reads as that label, not as its cells run together (`Kept by the prefilter493072%`). Lists read as `- ` and `1. ` rather than turndown's `-   `, and a bullet an author typed into an item is not doubled. `add_comment` and `suggest_edit` accept a quote that carries such a space and anchor it to the page's own text, so the browser finds it as before (ADR 0032).

## 0.37.1 — 2026-11-17

### Fixed

- **A busy CI runner no longer stops a deploy.** The head scanner's linear-time tests compared each scan's wall-clock time with 200 ms. CI runs the test files in parallel and under coverage, and on a busy runner a scan whose code had not changed took up to 282 ms, so 0.37.0 failed CI twice and never deployed. The tests now take the CPU time the scan uses, the least of three runs, against the same 200 ms. A quadratic scanner still fails them, at over 16 seconds. 0.37.1 is the release that ships 0.37.0's changes.

## 0.37.0 — 2026-11-17

### Breaking

- **`get_document` returns an HTML document as a Markdown reading by default.** Pass `as: "source"` for the HTML as published, which is what you revise. The reading arrives under `markdown`, not `source`, so a client that read `source` for an HTML document now finds it empty; a Markdown document still returns its source under `source`.
- **`bikeshed get` prints an HTML document as its reading** (in `bikeshed-now` 0.22.0). `bikeshed get <id> --source` prints the HTML, so a script that ran `bikeshed get <id> > index.html` needs `--source` added.
- **`update_document` refuses content with no HTML tag for an HTML document**, because that is what a reading sent back looks like, and it would have been published as the page. The refusal names `as: "source"`.

### Added

- **Agents read HTML documents as Markdown, and are told so.** An agent used to get the page as authored, stylesheets, scripts and base64 images included. It now gets the page's words as Markdown, made fresh from the current version each time, never stored. Every reading opens with front matter that says it is a reading made for agents, never to be sent back as an update, and quoted by its words. It also gives the version and what was left out (styling and layout, then how many scripts, figures drawn in code, embedded frames, inline images, hidden elements and form controls), and where the original is. It warns when a script builds the page, so the reading may be missing most of it, and when the page was too long to read whole. Images and video keep absolute addresses, with an unlisted document's key only when the key is what opened it.
- **A long document can be read to its end over MCP.** `get_document` takes `offset` and answers `total` and `nextOffset`, for readings and sources alike. Every page comes from one version: `offset` without `version` is refused. Before, MCP stopped at 200,000 characters. `bikeshed get` reads every page for you.
- **`/d/<id>.md`**, and `/d/<id>/<version>.md`, answer the same reading to an agent that has only a document's address, as `text/markdown`, behind exactly the access, refusals and caching of `/content`. A public or unlisted document's page names it in `<link rel="alternate" type="text/markdown">`. ADR 0030 records why it is a reading made on read and not a file an author ships.
- **A document can be put on another site's page.** `/embed/<id>` is a page any site may frame: the document at its current version, or the one `/embed/<id>/<version>` pins, with a link that leaves it opening in a new tab and a link to the document in Bikeshed, where its comments are. It shows public documents, unlisted ones with their key in `?k=`, and what a public or linked folder opens. Anything else, private or absent alike, gets one page saying the document isn't available here. It is not the app: it has no sign-in and no way to the rest of Bikeshed, so framing it cannot borrow a click there. An embedded read counts as a visit, once the embed has been on screen for two seconds, inside the host page's view; the Stats panel says how many visits came through an embed, and the Activity panel which reads did. Analytics asks in the embed itself, because a browser keeps a framed page's answers apart for each site. The guide "Put a Bikeshed document on your web page" says how ([ADR 0031](docs/architecture/adr/0031-a-document-can-be-embedded-in-another-site.md)).

### Fixed

- **A date that has passed no longer blocks every other change in Share.** The dialog sent the stored date back with each change of level or open editing, and the server refuses a date in the past, so until the date was cleared every change failed with "an expiry must be in the future". The dialog now sends a date only when you change the date, and `POST /visibility` parses one only when the body names it.
- **Leaving the date out of a folder's `POST /visibility` keeps it**, as SPEC §2 says. The folder branch passed a date whether or not the body named one, so a level change from any client that left it out cleared the folder's date.
- **`POST /visibility` with no body answers 400.** It answered 500.

### Changed

- **When a date passes, the document becomes private and the date is cleared.** It used to freeze: read-only, and readable by its owner alone, until somebody changed or cleared the date, so a document past its date could not be edited, commented on or shared differently by anyone. Now an hourly job, `applyExpiries`, makes it private: its link stops working for good, open editing goes off, and the people it was shared with by name, or through a folder's members, keep reading and editing it. Nothing is deleted. A folder's date does the same for the folder: private, its link revoked, its reach beneath it ended, its members unchanged. Until the job runs, at most an hour after the date, a document whose date has passed is frozen and its owner's alone, as before, which is stricter than private, so the wait can delay access but never widen it. Something in the Trash is left alone and made private after it is restored. Each switch is recorded once: a `doc.expired` event in the document's change log, which Activity shows as "Its end date passed: it is now private", and a `reason: "expired"` entry in a folder's access history. The actor is a new `system` channel with no account; until now an actor with no uid always meant an operator script ([ADR 0029](docs/architecture/adr/0029-expiry-makes-it-private-on-an-hourly-job.md)). In Share the date is now "Make private after", shown on a private document only when one is left to clear, and it warns when a shared folder above will still reach the document once it is private. The chip says "Goes private in 3 days" and, in the hour before the job, "Going private".
- **An error toast goes by itself after a minute.** It stayed until somebody pressed Dismiss, so a page that failed a few times wore a stack of them. It is still announced at once, and Dismiss still closes it sooner. Other toasts are unchanged: four seconds, or ten with an action such as Undo.

### Deploying

- **A second Cloud Scheduler job.** `applyExpiries` deploys as one, as `purgeExpiredTrash` does, so the deployer needs the same Cloud Scheduler role. If its runs fail with 401 or 403, grant Cloud Scheduler's identity `roles/run.invoker` on the `applyexpiries` service (docs/operations/overview.md).
- **Its first run converts every document and folder already past its date.** Their named people get them back. A run stops short of its timeout and logs `more: true` in `expiry_applied`; the next hour carries on.
- **Check the frame headers on the deployment once this ships.** Hosting matches header globs differently from its emulator, so only a real deployment shows whether `/embed/**` is left frameable while every other app path, `/EMBED/` and `/Embed/` among them, keeps `DENY` (SPEC §2 "GET /embed/…").
- **Publish the embed guide**, `content/docs-embed`, into the deployment's public Docs folder (docs/operations/overview.md).

## 0.36.1 — 2026-11-06

### Fixed

- **`bikeshed skills` and `--help` send you to the project, and name the plugin** (in `bikeshed-now` 0.21.2). They pointed at `~/.claude/skills`, where a write stops to ask for a permission the project directory doesn't need, and never mentioned `.agents/skills` or the plugin. `bikeshed skills` now prints the plugin's address and where to upload it, and on bikeshed.now the marketplace steps too.
- **`bikeshed skills install` names old copies** (in `bikeshed-now` 0.21.2). It only adds, so an install from before the rename keeps `bikeshed-publishing` and the others beside their replacements, and an agent finds both. It now names them on stderr, and `--json` lists them as `leftovers`. It leaves them where they are, because one may hold your own edits.

- **The account screen says how to install the skills in each app.** It covered only uploading to Claude. It now gives the commands for Claude Code and for other agents with this deployment's address filled in, says an uploaded plugin doesn't update itself, and on bikeshed.now offers the marketplace. The heading is now "Skills for your agent".

- **Every install line names the deployment.** With no `--origin`, the CLI uses your last sign-in and then bikeshed.now, so step 1 of a self-hosted deployment's `/llms.txt` could install skills naming bikeshed.now.
- **Every public document now says how to install the Claude plugin**, rather than leaving it to a link: the user guide, which never mentioned it, the developer guide, `/llms.txt`, `README.md`, `cli/README.md` and `claude-plugin/README.md`. A test holds all six to every route. Use one route, not several, and connect Bikeshed too, because the plugin holds instructions only:
  - **claude.ai or Claude Desktop, on a paid plan:** download the plugin from the Account page, then go to Customize > Plugins > Add > Upload plugin.
  - **claude.ai or Claude Desktop, on bikeshed.now only:** go to Customize > Plugins > Add > Add marketplace, enter `DeputyHumans/bikeshed-now`, choose Sync, then choose Add beside Bikeshed.
  - **Claude Code, on bikeshed.now only:** run `claude plugin marketplace add DeputyHumans/bikeshed-now`, then `claude plugin install bikeshed@bikeshed`.
  - **Claude Code, on any deployment:** run `npx -y bikeshed-now skills install .claude/skills --origin https://<deployment>`.
  - **Claude's Free plan:** download each skill from the Account page, then go to Customize > Skills.
  - **Codex, Gemini CLI, Cursor, Copilot and others:** run `npx -y bikeshed-now skills install .agents/skills --origin https://<deployment>`.
- **Two stale counts in the docs.** `docs/README.md` said twenty-six decision records where there are twenty-seven, and the agent guide said three jobs where there are four skills.

### Changed

- **The plugin has an icon:** the brand mark at 512 px, in `claude-plugin/.claude-plugin/icon.png` and in the zip every deployment serves. That is a size Anthropic's directory takes. Whether claude.ai shows it for an uploaded or marketplace plugin isn't documented.

## 0.36.0 — 2026-11-06

### Added

- **CI's job summaries say what happened.** `typecheck, build, test` used to show only Vitest's counts. It now shows every step, all four suites' counts, failures with links to their source, coverage with the App's margin to its thresholds, the slowest tests and files, anything skipped, the bundle's size, and what changed since the last green run on `main`. The App's line-by-line coverage report is a download from the run. `security rules` gets the same for its suite. Functions and CLI coverage is new and only reported, with no threshold. A step that passed with no report, or having run no tests, shows as a warning, because `node --test` over a glob matching nothing exits 0. The summary cannot fail a job.
- **All the skills are one download.** The account screen now offers `/skills/bikeshed-plugin.zip`, a Claude plugin holding all four, in place of four separate zips. They refer to each other by name, so uploading only some of them left an agent looking for skills it did not have. The single zips stay for Claude's Free plan, which has no plugins, behind a disclosure on the same screen. Uploads are now described as Customize > Plugins and Customize > Skills, where Claude has moved them (SPEC §23).
- **This repository is a Claude plugin marketplace, for bikeshed.now.** In claude.ai or Claude Desktop, Customize > Plugins > Add > Add marketplace with `DeputyHumans/bikeshed-now` installs all four skills at once, and updates can follow from then on. It names one address, so it is not for anyone running their own deployment (SPEC §19).

### Changed

- **The skills moved to `claude-plugin/skills/`, and name `https://bikeshed.now` there.** An agent reading them straight from this repo now gets an address that works, where it used to get `https://<deployment>`. What a deployment serves is unchanged: `tools/build-agents.mjs` swaps the address back on the way into `app/public/skills/`, and the stamp does the rest as before (SPEC §19).
- **The skills have short names people can remember:** `bs-publish`, `bs-comment`, `bs-folder` and `bs-share`, replacing `bikeshed-publishing`, `bikeshed-feedback`, `bikeshed-folders` and `bikeshed-permissions`. Their addresses under `/skills/` move with them, and `/skills/index.json` lists the new ones, so `bikeshed skills install` from any CLI version gets the new names. That command only adds, so delete any old `bikeshed-*` directories it wrote, and remove old uploads from Claude (SPEC §19).
- **Dependency updates.** `yjs` moves to 13.6.33 in the app, which sets the current target of deep events just before calling their observers. For development, `@types/node` moves to 24.19.2, `mime` to 4.1.2 and `playwright-core` to 1.64.1, whose `cookies(url)` no longer leaves out a Secure cookie on `http://127.0.0.1`, so the end-to-end harness's self-test stops expecting that.

## 0.35.0 — 2026-11-05

### Security

- **Patched `undici`, `@grpc/grpc-js`, `uuid`, `node-forge` and `source-map-js` in the root and app trees.** The operator scripts load the root tree with Admin credentials, so its development scope did not make these harmless. `firebase` pins `undici` at 6.19.7 and `@grpc/grpc-js` at `~1.9.0`, and it still pins the second at 13.2, so a firebase upgrade alone would not clear them. They are `overrides` in the root and app `package.json` instead. Neither package is in the browser bundle, and the built app is byte for byte what it was.
- **Vite 6 and Vitest 4 for the app.** This clears the app's build and test advisories, including the three critical ones in Vitest and `tinypool`. None was reachable, since nothing starts the Vitest UI or exposes the dev server, but the fixes do not exist for Vite 5 or Vitest 2. Vite 6 rather than 7 keeps the browser target the app ships today, and Vite 8 brings MPL-2.0 `lightningcss`, which the licence check refuses. Vitest 4 counts statements rather than lines, which took the coverage figure from 93.4% of 1372 to 89.4% of 851 with the same tests, below the 90% threshold. New tests for the frame an image export renders in take it to 93.3%, and the thresholds have not moved.
- **Advisories left open, and why.** This replaces the list in 0.33.1. Seven remain, each dismissed on GitHub with its reason. In the app, `react-router`'s backslash redirect needs an attacker's path to reach navigation, and `?next=` only goes through `safeNext` while every other target starts with a fixed path. Its hydration advisory needs server rendering, which this app does not do. In the functions, only `uuid` v4 is called, and the advisory is in v3, v5 and v6. `glob` and `minimatch` are required only by `js-beautify`'s command line, which the email path never loads. `prismjs` is loaded but never rendered, and its advisory needs a DOM. `deepmerge` has no fixed version, and sending mail does not ask for plain text. The major upgrades of `firebase-admin`, `@react-email/*` and `react-router` would clear them.
- **Dependabot no longer groups major versions.** Every group offered every major at once, so its pull request stayed red and never got reviewed. Groups now hold minor and patch updates, and a major is a decision somebody makes on purpose.

### Added

- **The landing page links to its source.** The footer says Bikeshed is self-hosted and Apache-2.0, and until now it gave no way to find the code. It now links to the repository on GitHub, and so does the text a crawler reads in place of the page.

### Fixed

- **The landing video plays on an iPhone.** Tapping Play showed "The video couldn't load" and nothing played, though the file itself was fine and the same page worked on a computer. iOS refuses a video whose captions were attached before its source, and React attaches an element's children before its attributes, so the page always built it in that order. The captions now join straight after the first render, and still show by default. Measured on a real iPhone on iOS 27.0.1, because the iOS Simulator plays the video either way.
- **The landing video works on a project's default Firebase hosts.** Hosting serves the same site on those hosts as on the custom domain, and the media bucket allowed only the custom domain, so a visitor there got no poster and a video that refused to play. `scripts/media.mjs setup` now allows them too. An existing deployment needs that command run once for this to take effect.
- **A poster that fails to load no longer says the video failed.** WebKit reports a failed poster as an error on the video itself, so the page could say "The video couldn't load" before anyone pressed Play, about a video that might still play. The notice now appears only when the video itself fails.
- **Background tabs no longer count as reading.** Every open tab told the server once a minute that it was being read, hidden or not, so Recent said "You read it just now" about documents nobody was looking at, and cleared their "New since you read it". A document now counts as read once it has been on screen for two seconds, and stops counting when its tab is hidden or has gone five minutes without a scroll, click or key. A document on screen beside another window still counts. A tab opened in the background and never shown is no longer a view, so "Last read by anyone" and view counts follow the same rule. Tabs already open stop lifting their documents as soon as the server has this release, without a reload.
- **The end-to-end check that a viewer never sees someone's draft works again.** A9.5 expected the version chip to read exactly `v1`, and the chip has also shown reading time since October, so the case failed for everyone without saying anything about drafts. It now accepts the reading time and still fails on the word draft, which a new control proves.
- **The app's tests no longer depend on the order they run in.** One test left a signed-in user on the shared Firebase Auth stub and another left a refusal installed on the shared API stub, so a different order failed tests with nothing wrong in them. A hook in `UploadVersionDialog.test.tsx` also returned its mock, and a function returned from a hook runs as a teardown.
- **`npm run verify` runs the app's coverage thresholds.** `CONTRIBUTING.md` said it did and CI does, but it ran the app's tests without them, so a drop below a threshold passed `verify` and failed only in CI.
- **`npm run install:all` no longer leaves an untracked lockfile in `cli/`.** The CLI has no dependencies, so there was nothing to install.

## 0.34.0 — 2026-11-04

### Added

- **A document gets the screen on a phone.** The bars above it took 176 px of an iPhone Pro's 714, and about 240 with an expiry. They are two rows now, about 105 px, with the app header folded into them, and they leave while you scroll down and come back when you scroll up. Decks, short documents, the comments pane and editing keep them, and someone else in the document adds a row for as long as they stay. A flick keeps its momentum across the resize, measured in iOS Safari.
- **A comment started signed out now survives signing in.** The panel always said "Your selection is kept", and it never was: signing in left the page and landed on the workspace. The passage is kept in the tab, never the URL, and you come back to the document with your thread on it.
- **`/robots.txt`, and the front page in the sitemap.** `/robots.txt` was answered with the app's HTML, so crawlers got no rules at all, and `/sitemap.xml` listed only documents. Now there is a real file, static so that a function being down cannot stop a site being crawled, with one group for every bot: everything public is open, and signed-in pages, earlier versions, downloads and one-time email links are asked to be left alone. The sitemap also lists `/`, `/terms` and `/privacy`.
- **Authors are told that AI crawlers may read a public document, and may train on it.** With no working `robots.txt` every crawler was already allowed, and the terms and the Share dialog mentioned only search engines. Both now say so, as does the guide, and the terms are dated 4 November 2026.
- **A crawler that runs no JavaScript can read Bikeshed.** `/` held a spinner and `/d/<id>` loaded its document into a frame, so most AI crawlers found a title and a description and nothing else. The landing page's sentences and links now sit in the HTML, and a public document's shell carries its words, so a citation lands in the viewer. Readers see no difference: the stylesheet hides this text and the app replaces it. Unlisted documents, earlier versions and private documents carry none of it.

### Changed

- **Work done outside the browser now says `agent`.** Cards, lists, Details, Activity, comments and decided suggestions spelled out the credential, as in "via CLI on mbp", and cut it off where it did not fit. They now show a small robot and the word `agent`. Hover for the exact words, or tap it or press Enter to see them as a toast, because a phone has no hover. Email, the CLI and the `via` field in MCP and API answers still give the words in full.
- **On a phone the header is the wordmark and one menu**, which holds your address, Account, Docs and Sign out, or Docs and Sign in. It only shrank at 400 px, and an iPhone Pro is 402.
- **A deck opens on its slide on a phone.** The slide list used to start open, covering it. Picking a slide or tapping beside the list closes it, and so does going to a folder from the folder list.
- **The suggestion form opens at the top on a touch screen**, because the iOS keyboard opens over the bottom of the page without moving it. The form and the docked selection buttons also lie above the consent card now.
- **Details says when a document expires**, because a phone's toolbar has no room for the chip.

### Fixed

- **Dismiss no longer runs into the edge of a toast on a touch screen.** A long message squeezed the button until the word spilled out of it, and the word now keeps a little more room on its left too.
- **The wordmark no longer lies over the links beside it, and the logo no longer disappears.** A row short of room took its width out of icons first, down to nothing, and on touch screens the link's underline reached the wordmark. Icons keep their size in a row everywhere now.
- **iOS no longer zooms the page when you tap a text field.** Fields were under the 16 px where it does; on touch screens they are 16 px now, and pinch zoom still works.
- **A link no longer loses letters with no sign of it on a touch screen**: "Everything" read "Everythi". Cut links now end in an ellipsis, and a breadcrumb's first folder stays whole.
- **Closing the comments panel on a phone no longer leaves a blank screen.** The close button is gone in one column, where the Document half of the toggle already does it.
- **A long ⋮ menu stays on the screen and scrolls inside itself**, a tap on the document closes it, and a menu in the header no longer opens lower by however far the page has scrolled.
- **No blue box round the document after touching it.** A finger in the document focuses its frame, which drew the keyboard focus ring round the page. On a touch screen only a Tab draws it now.
- **Tapping a thread and then Document lands on its passage.** The jump was being used up while the frame was hidden.
- **The guides no longer break lines well short of their column.** Text in `/docs` and `/docs/developers` was capped at 34 to 64 characters wide inside a wider column, so it stopped short of the panels beside it and left stray last words on their own line. It now wraps against the column, which makes lines longer on a wide screen. The four paragraphs still hard-wrapped in the guides' source are one line each, which changes nothing a reader sees.
- **A slide title keeps the words either side of a line break apart.** A heading set on two lines with `<br>` ran together in the slide list, the overview and their screen-reader labels, as in "Protection becomesdisconnection."

## 0.33.2 — 2026-11-04

### Deploying

- **A push that changes nothing production serves no longer deploys.** CI still runs on it, because the secret scan and the guards that read the spec cover documents too, but the deploy and its outcome report are skipped. The comparison is with the last commit that deployed rather than the previous push, so code from a failed, paused or replaced run still ships with the next push. `gh workflow run deploy.yml --ref main` always deploys.

### Changed

- **Markdown prose is no longer hard-wrapped.** Most documents here were wrapped at about 78 columns while newer text was not, so some files mixed the two. A paragraph or a list item is now one line in 57 documents and the copies generated from them, including `/llms.txt` and the served skills. No words changed, and each document renders as it did. `CONTRIBUTING.md` and `CLAUDE.md` state the rule. `docs/acf/` follows its upstream, and the Markdown test fixtures and `content/markdown-reference` stay wrapped because they exercise the join.

## 0.33.1 — 2026-11-04

### Security

- **A Markdown upload can no longer hold a function.** Any signed-up account can upload Markdown, and it is rendered inside the request. markdown-it 14.1.0 took time that grew with the square of the input on unclosed inline HTML: 469 KB of unclosed declarations took 13.8 s, and the upload limit is 25 MB. It takes 28 ms on 14.3.3, and a test now holds that.
- **Advisories left open, and why.** After this release `npm audit --omit=dev` reports no high advisory in the functions. It still lists `uuid` (needs firebase-admin 14) and `deepmerge`, `glob`, `minimatch` and `prismjs` (through `@react-email/*` and `resend`, which render only our own templates and load only to send mail). In the app it lists `undici` and `@grpc/grpc-js`, which are not in the browser bundle, and `react-router`, whose backslash redirect `safeNext` already refuses and whose hydration advisory needs server rendering, which this app does not do. The major upgrades that clear them are their own project.

### Deploying

- **markdown-it 14.3.3 is a renderer migration, and a small one.** It is not a breaking change, and existing versions are untouched. A Markdown document mints a new version on its next save only if its rendered bytes change, which takes one of these: an HTML comment spanning a blank line inside a list; a backslash and a space at the end of a line; `*` or `**` around an emoji or other astral character with a letter directly after the closing marker, which stays literal; a non-breaking or other Unicode space at the start or end of a heading or paragraph, which is now kept; a reference label over 999 characters, which stops being a link. Everything else renders byte for byte as before, including all 78 Markdown files in this repository and all 652 CommonMark specification examples.

### Changed

- **The ACF files are Apache-2.0 now.** `docs/acf/**` and `.claude/scripts/status-line.py` are copies of [ACF Tools](https://github.com/fib7/acf-tools) files, which Fibonacci Seven relicensed under Apache-2.0 on 2026-10-28. `NOTICE`, `README.md` and `THIRD_PARTY_LICENSES.md` stop calling them proprietary, `NOTICE` maps each copy to its upstream file, and `docs/acf/organization.md` says in its first line that it differs from upstream. The copies take the plugins' current versions, and the project settings no longer name the status line, which the plugin now provides.
- **Every GitHub Action is pinned to a commit.** CI, deployment and operations name each action by full SHA with its version in a comment, so a moved tag cannot change what runs with the production credential. `upload-artifact` moves to v7 in the same change. The rules job installs the Firebase CLI at the version deployment already pins, 15.25.1, instead of whatever is newest.
- **`CONTRIBUTING.md` states what CI enforces.** The attribution-trailer rule, the binary allowlist and the changelog entry were only in the agent instructions, so a contributor learned them from a red check. The quickstart blocks also gain the step that points the app at the emulators, and the app row of the verification table now runs the coverage it claims to measure.
- **The documentation says what is true again.** The ADR count, the deletion claim in the README, the walkthrough and prerequisite counts, and the CLI publishing guide, which was still written as if the package were unpublished. `docs/operations/config.md` now lists the seven settings it left out, and `docs/operations/overview.md` names the three repository secrets it left out, without which the `report` job fails on every push.
- **A security report can go through GitHub privately**, as well as by email. `SECURITY.md` asks researchers to test their own copy rather than `bikeshed.now`, and names what is supported, including the CLI. The Code of Conduct gives a route for a report about a maintainer.

### Fixed

- **Patched dependencies in the functions.** `node-forge`, `@grpc/grpc-js`, `body-parser` and `qs` move to fixed versions in the lockfile, with no change to `package.json`.
- **`adm-zip` 0.6.1 and `cookie` 0.7.2.** The upload path only reads entries into memory and already refused a spoofed entry size, so none of the `adm-zip` advisories was reachable through it, but it no longer depends on that reasoning. The cookie fix rejects out-of-range names and attributes.
- **Deployment logs no longer name each function's direct address.** `firebase deploy` prints the Cloud Run address of every HTTPS function, and run logs are public in a public repository. `deploy.yml` and `operations.yml` now mask the host suffix those addresses share. A run that cannot read the suffix says so in a warning.

## 0.33.0 — 2026-11-03

### Added

- **Signing in opens Recent.** The documents you read and every new version of a document you can read, from the last 30 days, in one list, newest first. Each row says why it is there ("You read it 2h ago", "New version 2h ago by …") and is marked "New since you read it" when someone else published after your last read. Three quick filters, Opened by me, Shared with me and New since I read, combine and are remembered. If your reads cannot be fetched, as for the minutes after a deploy while the new index builds, Recent lists new versions only and says so. Everything, the top of the folder tree, moves to `/everything` (SPEC §13 "Recent", ADR 0027).
- **Shared with me** in the rail lists every document someone else owns, from every folder, including one shared with you inside a folder you were not given, which until now no page listed.
- **The workspace has a list.** A switch beside the sort shows folders and documents as rows instead of cards: a small cover, the title and its chips, the owner, the last update, the reads and the menu. The Name, Updated and Reads headers sort, and a folder row takes a dropped file into that folder as its card does. On a phone each row is the cover, the title and one line. Cards stay the default on Everything and in folders (SPEC §13 "Grid and list").
- **Search results say where each document is filed**, on a card and in a row: "Everything", the folder's path, or "A folder you can't open" for one shared with you without its folder.
- **The workspace remembers how you left it.** The sort and the layout survive opening a document and coming back, in this browser's own storage, which never leaves it. The privacy policy says so.

### Changed

- The sort called "Recently read" is now "Last read by anyone", which is what it always sorted by.
- **A signed-in person can list their own reading across documents.** The security rules let a verified account list its own per-person read rows (`docs/{docId}/viewers/{uid}`), newest first, from a new collection-group index, and nobody else's. Getting a single row stays the document's editors' alone. Nothing new is written: the rows are the ones every read already keeps. A row outlives access to its document and says only what its reader saw. `tools/viewers-collection.test.mjs` pins the rule's one assumption, that `viewers` names one collection (ADR 0027, SPEC §5 "Your own reading").

### Fixed

- Pin CI, deployment and operations jobs to `ubuntu-26.04` so GitHub Actions no longer emits the `ubuntu-latest` migration warning (SPEC §12).

## 0.32.0 — 2026-11-03

### Security

- **A document's XML files no longer run script on this origin.** The script lock (SPEC §2, ADR 0021) named five types to lock. WebKit, which is Safari and every browser on iOS, also renders `.atom` and `.rss` as XML documents, where an element in the XHTML namespace runs, so a bundle's feed opened by its `/content/…` address ran as whoever opened the link, with that person's session: any account could upload one to a public document and send the link. About a hundred more `+xml` types were left unlocked too. Every content and draft response is now locked unless its type is on a short list of types that are never a scripted document (pictures, sound, video, fonts, CSS, JavaScript, JSON, text, PDF), so a type nobody listed is locked too.
- **Trust runs the current version only.** A document's script runs for a superadmin's trust or a reader's own consent, and both are withdrawn when someone else's version becomes current. But the run variant never looked at the version, so trusting the head again also ran every older version, an editor's hostile one included, opened at `/content/!run/{doc}/{older}/` or `/d/{doc}/{older}`. The server and the viewer now run only the head (SPEC §6c).
- **Trust never carries into a new version, the owner's own commit included.** The owner's commit in the app kept both trust scopes, but a draft is shared: an editor, or any account on a public document open to editing, could put a `<script>` in it through `/draft` or the live merge, and the owner's commit then ran it in every trusting reader's session. Every new version now withdraws both scopes. A trusted interactive document has to be trusted again after each edit (SPEC §6c).
- **A token can no longer lift a document's sandbox for everyone.** `POST /trust` accepted a superadmin's personal access token, so an agent acting on text it was given could run a document's code for every reader. Lifting it now takes the browser's session, as deleting forever does; a token may still put the sandbox back (SPEC §2, §6c).
- **Verification codes are limited per address, not only per account.** Each account could ask for a new code every minute, each with five fresh guesses, so enough throwaway accounts could guess their way into an address that had documents shared with it before its owner signed up. An address is now sent at most five codes a day, whoever asks (SPEC §14).
- **Only a document's owner can move it, and only a folder's owner can move the folder.** Moving into a folder shares a document with that folder's readers, and its link and public level reach it, but any editor could move a document and any folder editor could move a folder. So an editor could file the owner's private document into a folder of their own, share or publish that folder, and became an approver of the document besides. `POST /organize`, `move_document` and `move_folder` now take the owner, and the workspace menus disable Move for anyone else, saying why (SPEC §13, ADR 0017).

- **Exchanging an authorization code requires `client_id` and `redirect_uri`.** `/oauth/token` compared them only when they were sent; PKCE still bound the code to its verifier, but the code should also name the app and address it was issued for, as OAuth requires. Both are now required and a missing one is `invalid_request`. The command line has always sent both (SPEC §23).

- **A `.zip` may hold at most 2,000 files.** The only limit was 25 MB of bytes, so one upload of tiny files could cost millions of Storage writes. The count is checked before anything is decompressed (`docs/development/authoring-bundles.md`).

- **Only somebody in a team can share with it.** Granting a team by its id worked for anyone, and it emails every member an invitation and answers with the roster, so a stranger who learned a team's id could read who is in it and mail them all under a title of their choosing. Adding a team now takes being in it; a team already granted can still change role or be removed (SPEC §18).

- **A destination folder you cannot read is "not found".** Publishing, forking, creating a folder or moving into a folder of somebody else's answered 403, and an id that does not exist 404, so comparing the two confirmed that a folder id was taken. Both are now 404; 403 is kept for a folder you can read but not edit (SPEC §1.4b).

- **The command line's saved sign-in is created readable only by you.** `~/.config/bikeshed/config.json` holds a personal access token, and it was written with the default permissions and narrowed afterwards, which left a moment in which another account on the machine could read it. It is now created owner-only, in a folder only you can open (bikeshed-now 0.21.1).

- **An organisation's issuer is trusted only for the address domains listed beside it.** A trusted issuer (0.31.0) could connect any account here by asserting its address, an administrator's included, so one leaked signing key reached every account. `BIKESHED_ID_JAG_DOMAINS` now lists the domains it may vouch for, an assertion's address must be at one of them exactly, and an `email_verified` the issuer sends must be true. The variable is required: issuers without domains leave the grant off and unadvertised (ADR 0026, SPEC §23, `docs/operations/overview.md`).

- **Revoking an organisation's connection stops it connecting any app for you.** The veto, and the issuer's pinned id for the person, were kept per app, so an organisation could undo a member's Revoke, or connect an address given to someone else, by naming another app. Both now hold for every app that issuer names for that person and address; an account move still starts fresh (ADR 0026, SPEC §23).

### Breaking

- **A deployment that trusts an organisation's issuer must also set `BIKESHED_ID_JAG_DOMAINS`**, or the managed connection is off after this release.
- **Editors can no longer move documents or folders they do not own**, through the browser, the CLI or an agent. They can still rename them. An agent's `move_document` or `move_folder` on someone else's item now fails with "only its owner can move…".

## 0.31.1 — 2026-11-03

### Changed

- **Trusting an organisation's issuer is documented with examples.** `functions/.env.example` shows what `BIKESHED_ID_JAG_ISSUERS` looks like for a Claude workspace and points to the walkthrough. `docs/operations/overview.md` now covers setting the variable and the secret it is deployed from, checking the metadata (with the expected output), reading the `id-jag` log lines, and a table of what Claude is told when Test connection fails, with the cause and the fix for each. SPEC §23 shows an exchange end to end (ADR 0026).

## 0.31.0 — 2026-11-03

### Added

- **An organisation can connect Claude for its people.** Claude's admin settings offer "managed authorization": Claude signs an identity assertion for each member and presents it to the token endpoint, so nobody sees a consent page. A deployment that lists the organisation's issuer in `BIKESHED_ID_JAG_ISSUERS` now accepts it, through the jwt-bearer grant with an ID-JAG (the MCP extension `io.modelcontextprotocol/enterprise-managed-authorization`). The grant and `authorization_grant_profiles_supported` appear in the metadata only then. Unset, nothing changes (ADR 0026, SPEC §23 "Connected by an organisation").
- The assertion must come from a configured issuer, be signed with one of its ES256 keys, be addressed to this server, expire within ten minutes and be used once; a retry within a minute gets back the same token. It connects an account that already exists under the same address and passes the usual gate; it never creates one. Each assertion gets its own access token of an hour, stored only as a hash, and no refresh token.
- The account screen says when your organisation connected an app. Revoking that connection is permanent for that app, and you can still connect it yourself. If the organisation's issuer later names a different person for the same address, it is refused.
- `check:secrets` refuses the shape of an issuer id, because an issuer URL names the organisation.

## 0.30.1 — 2026-11-02

### Fixed

- **The people in a document show their whole names, and the bar beside the title no longer scrolls.** A name longer than 12 characters wrapped inside its one-line chip and was cut off top and bottom, and the bar grew a scrollbar for it. Now every chip shows the full name on one line, as many chips as fit are shown, and the rest fold into a "+N" button that lists them and follows whoever you pick. On a phone, a document with several people no longer pushes Edit and Comments off the screen (S29) (SPEC §16).

## 0.30.0 — 2026-10-30

### Added

- **The Trash empties itself.** Whatever has been in it for 30 days is deleted forever, with its versions, comments and files, by one job that runs once a day (`purgeExpiredTrash`, the only scheduled one; ADR 0025). Each row in the Trash says the day it goes, and `list_trash` and `bikeshed trash` (bikeshed-now 0.21.0) give `deletesAt`.
- **Delete forever, and Empty trash.** From the Trash in the browser, an owner can delete one item or everything sooner with a six-digit code emailed to their address: for exactly that, valid ten minutes, used once, burned by five wrong guesses. Deleting a folder this way takes only what is yours in it; other people's documents stay in their Trash for their own 30 days. Where the deployment's email is off there is no early deletion and the Trash says it empties itself. `GET /purge` says which; `POST /purge` refuses every token, so no agent can do it (SPEC §4 "Deleted forever").
- A deleted document leaves a tombstone that keeps its id, so a link, a fork or a saved cursor that named it finds nothing rather than the next document with that title. A fork whose original was deleted says so, in the panel and as `get_lineage`'s `moreWasDeleted`, and a deleted fork takes itself off its original's count.

### Changed

- The terms' "Ending it" says what deleting now means, and when deleted documents are gone.
- `delete-version.mjs` says the only version of a document is deleted by moving the document to the Trash, and its usage no longer claims seven refusals: three overrides lift one each, two leave something in place.
- Teardown also deletes verification and purge codes, account moves, OAuth codes and the live-editing mirror.

### Deploying

- **Enable the Cloud Scheduler API and grant the deployer `roles/cloudscheduler.admin` before this deploys.** A scheduled function is a Cloud Scheduler job, and the deploy fails without both (docs/operations/overview.md).

## 0.29.1 — 2026-10-30

### Security

- **An account could prove an address it did not own.** `POST /verify/start` kept the code's hash on the account's own record, `users/{uid}`, which that account may read. A six-digit code's hash falls to a million offline guesses in under a second, and the five-guess limit only counts guesses the server sees. So an account could ask for a code for someone else's address, read the hash, find the code and complete on its first try, taking every share waiting for that address wherever no account held it yet. The challenge now lives in `verifications/{uid}`, which no client can read. A code asked for before this release can no longer be completed; ask for a new one. The old field is cleared when a verification completes or an account moves (SPEC §4, §14; threat model).

## 0.29.0 — 2026-10-30

### Changed

- Deleting a folder moves it to the Trash with everything in it, other people's documents included, instead of moving its contents up a level. `delete_folder` and the CLI's `delete-folder` do the same. Nothing is deleted. ([ADR 0024](docs/architecture/adr/0024-deletion-goes-through-a-trash.md))
- An app's consent screen says it can move documents and folders you own to the Trash and restore them, and that it cannot delete anything permanently, in place of deleting folders while keeping their contents.
- A toast with an action, Undo above all, stays ten seconds instead of four, long enough to reach from the keyboard or a screen reader; one without an action still fades after four.

### Added

- The Trash. A document's owner moves it there with **Move to Trash**, in its ⋮ menu or the viewer's More menu, and a folder's owner moves a folder there with everything in it; a toast offers Undo. In the Trash an item is its owner's alone and read-only: its link, a folder's link, its public page, open editing and every grant stop working, and it cannot be shared, renamed or moved. **Trash**, at the foot of the folder list, shows what is there, where each item came from, and Restore, which gives every grant back and puts it where it was, or at its owner's root if that folder is gone. An owner who opens a trashed document reads it under a banner with Restore. Each owner restores their own documents from someone else's trashed folder. `POST /organize` takes `trash` and `restore` for both kinds. Nothing is deleted yet; permanent deletion comes in a later release.
- Agents and the CLI work the Trash too: `trash_document`, `restore_from_trash` (with `kind`) and `list_trash`, which make thirty-six MCP tools, and `bikeshed trash [folder] <id>`, `bikeshed restore [folder] <id>` and bare `bikeshed trash` to list it, in bikeshed-now 0.20.0. `list_documents` and `list_folders`, and so `bikeshed list`, leave what is in the Trash out. No tool and no command deletes anything permanently.

## 0.28.0 — 2026-10-29

### Changed

- A card's "Updated" and the workspace's "Recently updated" order follow the current version's publish, not any change to the record. Renaming, re-sharing, trusting or moving a document used to make it look freshly updated.
- The Activity tile "time reading" is now "time spent reading", so it is not read as how long the document takes.

### Added

- Every card says how long its document takes to read and when it was last updated, and through what when that was not a person in the browser: "6 min read · Updated 2 h ago · via CLI on mbp". Reading time is the words of the current version at 238 a minute, rounded up.
- The viewer's version chip reads "v7 · 6 min" and opens **Details**: how long the document is (reading time, words, slides), when it was created and by whom, when it was last updated, by whom and through what, any unpublished draft, and every version with how it arrived and who published it. Also under More, as "Details…". A reader without a membership sees the length and when it was updated, never by whom.
- Each version records its word count, counted once on the server from its entry document (text a person reads, not scripts, styles or the title), and the document carries `latest`, a summary of its current version, which the version trigger keeps. The public mirror carries the count and the time, never who.
- `scripts/summarize-documents.mjs` asks the trigger to count and summarize documents written before this release; idempotent, with `--dry-run`.

### Fixed

- The "via" badge beside anything automation did is no longer upper-cased. Since 0.27.0 it quotes a token's or an app's name as its owner wrote it, and capitals misquoted it ("DEPLOY-BOT" for “deploy-bot”). A long name is cut short on one line, and the badge's tooltip has it whole.
- On a phone, Details puts who published each version on a line of its own, instead of four squeezed columns.

## 0.27.0 — 2026-10-29

### Changed

- Attribution names the credential, not the endpoint ([ADR 0023](docs/architecture/adr/0023-attribution-names-the-credential.md)). The CLI reads as `cli` on every endpoint, `/mcp` included, where it used to read `mcp`: one person at one terminal no longer produces three different records (`bikeshed publish` read `upload`, `update site.zip` read `cli`, `update notes.md` read `mcp`). An app connected by signing in, such as Claude, now reads as `app` rather than `mcp`. The operator scripts read as `operator`, not `cli`. A personal token minted for MCP or the API still reads `mcp` or `api`. Records written before this release keep what they say.
- Every action records what did it, in words: `via` is stored with the actor when it acts, as `CLI on mbp`, `CLI token “deploy-bot”`, `personal token “laptop agent”`, `“Claude” (connected app)` or `an operator script`. Revoking or renaming a token later never rewrites history. An app's name is its own claim, so it is always quoted and marked as an app.
- **Breaking for agents that read `get_comments`:** a comment's and a suggestion revision's `via` is now those words, absent for a person in the browser, and the kind moved to a new `channel` field. `via` used to hold the channel (`"mcp"`, `"web"`).
- A version records how its content arrived as `origin` (`upload`, `edit` or `fork`), apart from who sent it. `publishedVia` is still written, now derived from `origin` and the channel, so `bikeshed publish` records `cli` like its updates. Every new document and fork counts its first version in "versions published", and so does every operator publish.

### Added

- The Activity panel is one feed, newest first, of everything that happened to the document: every version published (by whom, through what, and whether it was uploaded, edited or forked), comment, suggestion and decision, share, rename, move, visibility, expiry and trust change, and every read. Each row names who acted and, for anything but a person in the browser, what they acted through. People and Automation filter every kind of row, not only reads, and *Show earlier activity* pages back. It used to show reads and access changes only, as two lists, and never who published a version. It is served by `GET /activity`, editors only.
- MCP `list_versions` says how each version arrived (`origin`) and whether a person did it (`automated`), and, for a member, who published it, `channel` and `via`; a link holder is not told who. `get_changes` events carry `id`, `automated`, `via` and, for a publish, `origin`. `bikeshed versions` and `bikeshed changes` print who and through what.
- Comment notification emails say what an automated comment came through in the same words, and a suggestion accepted or declined by an agent says so beside the approver's name.

### Fixed

- An account that moved to a new Google address appeared in Activity as the new address granting itself access. It now reads as the address changing.
- A draft's session log merged two agents of one person, on two tokens, into one entry.
- A version withdrawn by an operator was recorded with nobody behind it. It is now attributed to the operator script.
- A fork's change-log event now names the version that was forked, still never who forked it.
- After an operator withdraws a version, the document's last edited names the version that is current again. It used to be cleared only when the count of published versions reached zero, so withdrawing a later version kept naming its editor.

## 0.26.5 — 2026-10-29

### Fixed

- Avoid repeatedly decompressing the same pinned emulator archive during campaign verification. Reuse only immutable analysis of freshly hash-verified bytes; retain independent proof checks and final artifact verification.

## 0.26.4 — 2026-10-29

### Fixed

- Refresh three live-editing regression patch anchors after the Safari integration and cover all 24 accessibility scenarios in the file budget.

- Preserve the acknowledgement-cleanup negative control beside the new comment retry option.
- Give concurrent comments and suggestions up to ten native Firestore transaction attempts, retaining backoff, atomic writes and acknowledgement receipts.
- Run one complete local C15 email storm per trial instead of repeating an impossible automatic-trigger overlap three times. Keep every participant/trial, ordinary safety assertion, explicit inconclusive result and separate cloud qualification requirement; retain historical three-attempt evidence.

## 0.26.3 — 2026-10-29

### Fixed

- **A document's or folder's ⋮ menu no longer runs off the bottom of the window.** Opened from the last row of a list scrolled to its end, it showed only its first item or two, and scrolling to the rest closed it. It now opens upward when there is no room below, and stays on screen when there is room on neither side (SPEC §13).
- The first time a card's menu was opened in a scrolled list, the page jumped back to the top and the menu closed. It now opens where you clicked.

## 0.26.2 — 2026-10-29

### Fixed

- **Commenting works on an iPhone and in Safari.** Safari's engine, which every iPhone browser uses, never passes the viewer an event from inside a sandboxed document, and most documents are sandboxed. Selecting text there offered no Comment or Suggest edit, tapping a highlight did nothing, links out of the document stayed put, the editor never autosaved, and presence, read tracking and the deck rail stood still. The viewer now asks each document whether it hears it, and where it does not, it watches the selection, scroll and focus instead, learns of typing from the live-editing binding, and points links that leave the document at a new tab (SPEC §6). Arrow keys pressed with focus inside a slide still do nothing there.
- **On a phone, the selection buttons are no longer hidden under the phone's own menu.** On a touch screen they sit at the bottom of the screen, and the suggestion form opens above them (SPEC §7).
- On a phone, the Comments tab of a document with no open comments showed an empty screen. It shows the comments panel and how to start one.

## 0.26.1 — 2026-10-29

### Fixed

- Rebase campaign controls and trust fixtures onto reader-approved script execution, establish touch media before synthetic accessibility checks, and prevent early timers from shortening injected response delays.

- Retain all four resumed-campaign discoveries in the exact identity and claim inventory guard.

- Explicitly settle print comparison frames after removing elements instead of relying on browser-dependent screenshot timing.

- Align the OAuth consent E2E expectation with folder visibility and expiry authority and detect its removal with a dedicated disclosure control.

- Prefer an explicitly configured or installed Playwright-matched browser before system Chrome, avoiding the measured system-browser shutdown delay without skipping browser cleanup or reducing test coverage.

- Apply the explicitly reviewed ten-participant campaign scope to cloud qualification as well as local runs; retain every N2/N5/N10 trial and defer N20 consistently.

- Await shared browser shutdown before E2E maintenance, retain shutdown failures, and stop measuring after an unusable cleanup boundary. Record phase timings, avoid redundant source hashing, and stage patch-test source once while isolating each control without reducing scenarios or trials.
- Align framing checks with shared-folder routing, refresh header controls after the Hosting hotfix, and check successful document bytes and actual viewer rendering.
- Repair duplicated OAuth scenario setup and stale control patches after integration; reject invalid spec syntax before starting emulators.

## 0.26.0 — 2026-10-29

### Security

- **A document's scripts no longer run when its file is opened directly.** The sandbox that kept an untrusted page's scripts off belonged to the viewer's frame, not to the page. The same `/content/…` address pasted into a tab, opened as a popup or embedded with `<object>` ran the page's scripts on this origin, as whoever opened it, able to act for them. Every content and draft response a browser renders as a scripted document now carries the sandbox itself (`Content-Security-Policy: sandbox allow-same-origin`). A page's script runs only at its run address, `/content/[~k/]!run/…`, which the server unlocks only for a reader who chose to run it or a document trusted for everyone. That answer is never cached and only this site may frame it. No page may register a service worker, and a draft never runs its scripts (SPEC §2, §6c; ADR 0021).
- **Only a superadmin may trust a document for everyone.** Doing so lets the page's author act as every reader, and any owner could do it to their own page. Now it takes an owner listed in the deployment's `BIKESHED_SUPERADMINS`, which is never committed. Every reader can still run a page's scripts for themselves. A document with no trust flag is now untrusted, where it used to count as trusted. `scripts/reconcile-trust.mjs` withdraws trust granted under the old rule (docs/operations/overview.md).

## 0.25.0 — 2026-10-29

### Added

- Print from the toolbar. **Print**, just before the More menu, prints the document or saves it as a PDF, stamped with the owner's marking as before; it used to be found only under More → Download. On a phone the toolbar has no room for it, so there it stays in the More menu as *Print or save as PDF*. Cmd/Ctrl+P is unchanged.
- Share and manage a folder from inside it. The open folder's **Share** button (for its owner) and its menu (rename, move, delete) now sit beside its name in the workspace, so changing a folder no longer means going up a level to find its card. Deleting the folder you are in takes you up to where its contents land.

## 0.24.2 — 2026-10-29

### Fixed

- Restore document rendering after the app-shell framing guard also blocked content responses in production Hosting. Use one extglob exclusion group, verified against real Hosting for app, content, draft and thumbnail routes.

## 0.24.1 — 2026-10-29

- Integrate the E2E repairs with folder sharing and account-address migration, preserving transaction-local membership and projection checks. Ship behind bounded release checks; extended campaign work remains explicitly deferred in `docs/development/e2e-release-waves.md`.

- Rebase the verification-mail regression control onto deferred email loading, preserving its suppression of the verification message after a committed reservation.

- Make harness self-tests share the machine-wide test lock, so their browsers cannot enter an exclusive concurrency measurement or prevent its diagnostic cleanup. Retain the lock until the test child closes and forward interruption to its process group.

- Dispatch held publication requests before awaiting their gated responses in E2E races. Preserve natural suggestion-race inconclusives while applying the reviewed same-file safety qualification to the exact C10 pause-point configuration.

- Preserve bounded browser response diagnostics across navigation so local Firestore cleanup can recover completed handshakes without delaying application requests.

- Keep synthetic campaign tests independent of recorded release proofs and source bindings, while preserving all original claims, required cases and historical audit records. Retain the separately verified Hosting 404 boundary in the canonical discovery inventory.

- Correct the delayed Done test to retry explicit safe delivery refusals at any injected latency, retaining all data-integrity checks. Cap this release concurrency qualification at ten participants as requested; retain twenty-participant obligations as deferred coverage.

- Exercise explicit draft reload after a documented stale-snapshot refusal during E2E join admission. Bound recovery before typing, retain version and live epoch, and preserve every convergence and token oracle.

- Let targetless concurrency discovery finish naturally so forced process exit cannot silently truncate the executable case inventory. Pin full declaration drainage with a regression control.

- Confirm idle Firestore cleanup with an ordered read-only subscription barrier, so already-revoked targets cannot stall the next E2E case waiting for a duplicate removal reply.

- Retire observed orphaned Firestore browser subscriptions at the exclusive idle E2E maintenance boundary. Unsubscribe, drain and acknowledge their queues before transport termination, preserving active-case timing, database data, rules and heap limits.

- Archive and recycle Firestore rule-value diagnostics between quiescent exclusive E2E cases. Reapply identical pinned rules and verify their bytes and enforcement, preserving database data and the existing heap ceiling after a ten-editor run exhausted the emulator's heap.

- Preserve actual source fingerprints when a reviewed diagnostics-only harness repair continues an E2E campaign. Qualify narrowly defined browser timing gaps with complete controlled witnesses and regression controls while retaining natural inconclusives and requiring explicit release policy.

- Set MCP transport headers before the managed runtime parses JSON. Real Hosting parser failures bypassed both the handler and configured Hosting headers; malformed requests now retain the non-cacheable response and exposed authentication challenge.

- Support explicitly approved controlled-race release evidence, pinned to reviewed deployed source archives and an actual guard-removal/restoration test, while retaining natural inconclusive outcomes and requiring all local campaign obligations. Preserve verified local-limit and composite qualifications in complete-file partitions.

- Judge cloud notification safety before timing eligibility, so serial delivery cannot hide duplicate notices or cooldown grants behind an inconclusive race classification.

- Check real-cloud notification evidence against automatic trigger identities, deployed function hashes, overlapping cooldown calls on the same instance, committed receipts and captured recipient/kind counts.

- Verify concurrency partitions against executable case, participant and trial inventories, retaining each original completed invocation rather than manufacturing a full-suite result. Reject incomplete partitions and stale source or capability evidence.

- Bound harness self-test file concurrency and use independent user contexts for simultaneous browser actors; retain the measured timing limits and negative controls. Refresh access-race patch context after health integration.

- Collect concurrency partitions on resumable fresh stacks, retaining inconclusive measurements without admitting them as passing matrix evidence.

- Integrate the E2E campaign repairs with production health monitoring and refreshed landing media.

- Recognize the exact concurrent-snapshot draft refusal in the C12 publication race test, retaining all final-state and next-reader checks instead of rejecting safe concurrent saves before those checks run.

- Retry suggestion acceptance when a concurrent save retires the draft object between metadata lookup and download. Read the replacement snapshot without discarding concurrent edits; continue to refuse missing objects whose draft identity has not changed. Refresh the existing misplaced-replacement control for the read helper, and reproduce retirement both before the first save and after a save conflict.
- Repair three integration-stale E2E negative controls: exercise public editing through folder sharing, expect the current 32-tool MCP catalog, and remove reply credentials from the reply handler itself. Each restored control fails its intended assertion and passes against the clean source.

- Preserve an open revision upload and its selected file after edit access is revoked, so the server refusal explains the change without discarding the work. Align CLI pinned-link and MCP required-argument checks with the released history and management contracts.

- Align the browser consent regression with the current owner-management disclosure while retaining exact allowed and excluded capability assertions.

- Keep all 724 negative-control targets selectable after the tool catalog and skill inventory expanded; preserve amplifier composition across the merged sharing and retry paths.

- Preserve current archive read-only behavior in E2E feedback checks, update management fault injection to the shared implementation, and retain all existing control identities through integration.

- Integrate the E2E repairs with the current agent-management and immutable-history features; preserve remembered-link refusals, transaction retry receipts and read-only archives. Replace reaped stack records atomically to prevent concurrent cleanup from corrupting retained evidence.

- Keep the audience self-test adapters synchronized with the explicit hidden trust event used to prove cursor advancement.

- Repair 33 E2E negative controls against current policy generation, live-session guards and assertion messages; independently check SVG namespaces, hidden-event cursors and held claims, drain fork-route cleanup, and flush complete control summaries before worker exit.

- Isolate the phone toolbar negative control from presence-chip clipping so it proves the primary-action reachability assertion directly.

- Keep mobile viewer controls and presence chips reachable by constraining the viewer grid column to the viewport.

- Keep the stale-base commit canary on one saved draft so draft-snapshot protection does not mask the version-minting race it measures.

- Avoid a circular wait in forced first-join E2E scenarios: observe the loaded draft while the join gate holds, then require editable shared state after release.

- Pin the pending-request self-test clock so real timer rounding cannot turn a correctly classified stack timeout into a test failure.

- Release expired E2E stack slots when an unrelated process has reused a recorded group ID; preserve conservative cleanup when process identity is unknown.

- Keep successful skill installation out of every deliberately invalid-name variant, and require only the projection-failure fixture's actual capabilities when importing its evidence.

- Refresh watched-file metadata when a debounced publish starts, preventing a later fallback poll from publishing the same save twice; exercise the delayed-poll ordering in real CLI process tests.

- Extend discovery-retention checks to the watch regression while keeping all original identities, claims and case obligations pinned.

- Track the reproduced watch-delivery regression as an open campaign finding until final frozen acceptance, preserving its native failure and recovery evidence.

- Keep CLI watch mode publishing after missed native file notifications or atomic file replacement. A single-file metadata fallback shares the existing debounce and preserves JSON-only output.

- Check CLI change events in their recorded order rather than assuming thread and comment triggers run in causal order; require wait and resume to deliver both events exactly once.

- Pin the synthetic send interval in the cut-look budget selftest while retaining a real unanswered-read deadline, preventing timer rounding from invalidating its exact retry diagnostic.

- Wait for the saved account preference and checkbox state in the analytics E2E flow, so asynchronous record delivery cannot turn a successful toggle into a false failure.

- Bind the exhausted-budget selftest to an exact observed send interval, so timer rounding cannot invalidate its retry estimate while the no-send and no-look checks remain strict.

- Judge delayed requests against their own route and server clocks, and prove shared delay windows through enrolled requests and an explicit release. Keep synthetic HTTP and MCP cutoff intervals exact so scheduling load cannot change their diagnostics; retain routing, numeric-delay and stall-classification controls.

- Require exact retained RTDB archives, runtime identity, JVM settings, rules and reporter timing for every campaign proof, including composite dependencies and control pairs. Provision the pinned public test archive without a Firebase account or CLI, and keep verification bounded by sharing immutable artifact inspection within each operation.

- Verify the derived Database archive one bounded ZIP member at a time so the full campaign checker fits its unchanged memory limit. Preserve every member digest, CRC, canonical archive bytes and reviewed runtime profile; reject malformed local metadata, oversized output and trailing compressed data.

- Keep the CAS pause patch composable with the existing feedback and minting pauses without changing its resulting code. Load the runtime dependency in isolated capability-parser controls so both admission faults reach their intended assertions.

- Exercise both conditional-draft candidate disposal paths with captured CAS pauses, exact byte preservation and separate product controls. Bind every discovered product defect to its current affected cases while preserving original claims, native ACK obligations and unresolved evidence; extend the existing cleanup finding with the observed CAS draft failures.

- Run local E2E stacks with an explicitly labeled, exact-byte derived Database emulator that synchronizes only diagnostic appends. Keep the installed emulator untouched, preserve ordinary JVM limits and workflow concurrency, and bind each invocation to retained archive attestations plus before/after JVM and rules receipts. Refuse unreviewed toolchains and derived bytes; the standalone rules command remains stock.

- Share immutable campaign evidence reads within each check/import, preserving every proof’s identity checks and detecting changed artifacts without retaining a full report per case.

- Add separate E2E fault controls for duplicated committed suggestion text, missing co-editor delivery and omitted embedded Markdown styling. Keep the existing cases and exact assertions, and include every new control in the complete catalog obligation.

- Remove discarded autosave uploads after conditional-write contention only when a fresh transaction proves neither the draft nor any published version references them. Cover terminal refusals, newer causal drafts, lost acknowledgements and failed reference reads; keep uncertain transport results intact.

- Restore per-callback generated-note allocation in the thread acknowledgement fault control so it reproduces the intended stale-decision overwrite. The former plant hit an immutable-create refusal before changing state; retain that invalid attempt and keep the original later-reopen assertion unchanged.

- Bind native acknowledgement-loss evidence to each held caller’s actual committed callback ordinal. Allow normal precommit contention without mistaking the following native retry for a failed fault injection; retain exact caller, loss order and contiguous retry checks, record the sequence, and preserve every product assertion.

- Keep the late-save publication race conclusive only when the publisher wins an overlapping attempt. Accept an exact snapshot conflict only after proving the winning late draft and published head remain intact; preserve the stale-draft invariant and add a product fault control for the retired-base guard.

- Make the large-document transport regression deterministic by fixing its Yjs client ID width. Preserve the existing payload floor and transport limit; retain observed failures for a short-ID fixture, the old limit and a disabled oversized-compaction guard.

- Retain all original E2E acceptance obligations and add nine complete native-retry area runs, bringing the local matrix to 64 cells. Bind the retry discovery to 34 exact cases and 55 directional controls; keep every finding open until fresh integrated evidence satisfies it.

- Refresh six retained fault patches after transaction receipts changed source context. Keep their projection, minting, deduplication, rename and thumbnail mutations unchanged; verify the complete patch catalog reverses exactly and the affected directional unit checks still detect their faults.

- Distinguish a native OAuth code-exchange retry from independent code replay after another request refreshes the grant. Keep the newer credentials valid, refuse obsolete original credentials without revocation, and retain independent replay protection; cover the real recovery→refresh→retry ordering with a keyed endpoint control.

- Keep the feedback publication pause points applicable after bounded retry receipts changed their imports. Preserve the original gates and directional controls, with exact patch reversal and composed compiler checks.

- Keep a committed MCP comment acknowledged when its author deletes the thread, opening comment or both before a native retry. Store a bounded receipt independently of deletable feedback, preventing false refusals and resurrection, with real author-delete E2E coverage and three directional controls.

- Acknowledge remembered-link saves and no-change publications after a later edit replaces their current pointer or epoch. Bounded operation receipts preserve the original result and captured cleanup without overwriting later drafts; add native retry regressions and combined endpoint schedules for draft and thumbnail supersession.

- Bind the native-retry email privacy check to completion of the actual cooldown decision before counting absent mail. A keyed fault-capability marker distinguishes a finished denial from a callback still waiting in Firestore.

- Preserve later suggestion lease operations when a completed claim or release loses its transaction acknowledgement. Bounded request receipts prevent an older claim from resurrecting a released lease or an older release from clearing a newer claim; cover both same-account races with native retry regressions and keyed endpoint controls.

- Preserve a completed rename across native transaction retries without replaying it over a later name or duplicating its change event. Reject a missing document instead of recreating a partial record; retain regression tests and a keyed endpoint control.

- Preserve an accepted thumbnail upload after a later publication and thumbnail replace its current key. A bounded receipt retains the original success and obsolete-image cleanup without repointing the newer head, epoch or JPEGs; retain native retry regressions and four directional E2E controls.

- Keep operator sharing and withdrawal results across native commit retries even after a later revocation or publication. Share bounded receipt semantics with Functions through an ESM helper and golden tests; add two real operator fault schedules with directional controls.

- Require every declared affected E2E case and concurrency axis when resolving product, discovery or coverage repairs. Command-only harness repairs remain valid when they declare no affected E2E cases.

- Keep membership race gates, PKCE spending, email cooldown and retired-head comment controls applicable after native acknowledgement recovery; preserve each fault and validate the capability combinations.

- Keep the retired-head suggestion and unwritten thread-flip controls effective after native acknowledgement recovery, preserving their original faults and E2E targets.

- Retain the existing verification race gates and reading-statistics regression controls after native retry recovery, preserving their original faults and assertions in either capability order.

- Exercise native acknowledgement loss through the CLI OAuth exchange and comment/suggestion cooldown triggers, including a document expiring while its reader’s claim is held. Four directional controls bind actual commits and native retries to token validity, exact notice counts and expiry privacy; mailbox transport errors remain separate from measured count failures. Align deterministic cooldown fixtures with the fresh authority clock.

- Exercise native acknowledgement loss during folder and document sharing while a later request revokes the grant. Bind the original successful response to its invitation delta, exact event records and the later membership state, with four directional controls.

- Preserve one endpoint operation when Firestore commits but loses its acknowledgement: verification sends its reserved code, wrong codes spend one guess, replaced challenges retain their budget, reading beats consume one cap, and team changes acknowledge prior authority while keeping their invitation delta. Add six real fault-gated endpoint cases and ten directional controls.

- Drain MCP acknowledgement probes after releasing their gate even when setup inspection fails, so a completed case leaves no request running in the next case.

- Forward explicit native Firestore transaction options through the acknowledgement-loss capability, preserving endpoint retry budgets and testing a dropped-options inverse.

- Preserve each completed document or folder membership mutation across native commit retries. Bounded receipts keep the original invitation delta and event emission, prevent an old grant or move from overwriting a later one, and leave pure membership recomputation receipt-free.

- Preserve a notification’s winning cooldown claim across a native commit retry, with a unique claim id alongside compatible numeric timestamps. Recheck current opt-out, read authority and expiry before delivering; prune expired claim ids with their cooldown entries.

- Preserve the built-in CLI’s first OAuth exchange when the native SDK retries a committed token after acknowledgement loss. Keep its plaintext only in that request, verify the committed token identity and revocation state, and retain independent replay revocation.

- Exercise native commit acknowledgement loss through MCP comment creation and overlapping document fetches. Bind each fault to its real commit and retry, with four directional controls for the comment receipt, both read counters and independent receipt cleanup.

- Acknowledge an MCP comment already committed before a lost Firestore acknowledgement, and count each automated fetch once even when another fetch commits before its retry. Keep bounded per-operation receipts on existing records, with independent cleanup and age guards that prevent expired operations from replaying.

- Recognize completed suggestion creations, revisions and thread decisions when the native Firestore SDK retries after losing a commit acknowledgement. Unique annotation/history/note receipts prevent false refusals, duplicate revision history and an old resolution overwriting a later reopen; retain focused native-retry regressions and gated E2E controls.

- Register the native acknowledgement-loss pause at its actual helper source and named gate call, allowing the existing amplifier-composition checks to verify that controls preserve it.

- Keep operator historical-deduplication, withdrawal epoch and public-projection controls applicable after acknowledgement recovery, preserving each original mutation.

- Require complete projection-failure, endpoint acknowledgement-loss and operator acknowledgement-loss runs in the E2E acceptance matrix, preserving every original axis and recording the new transaction-retry defect family without premature closure.

- Exercise actual Firestore commit acknowledgement loss through a document-keyed local fault capability. Seven endpoint and operator cases check successful receipts, retained exact bytes and completed retirement after native SDK retries; fifteen directional controls cover false refusals, lost objects and skipped cleanup. Confine the separate projection fault to its marked fixture so whole-area capability runs remain valid.

- Keep the draft and external-update cleanup controls effective after acknowledgement recovery: their mutations suppress both direct cleanup and cleanup proven safe by stored references, while preserving the original loser-upload assertions.

- Preserve operator publication and withdrawal completion after a lost transaction acknowledgement. A retry recognizes its own immutable version or retirement epoch, keeps the successful cleanup receipt, and finishes mirror, old-log and captured-draft cleanup without repointing newer work.

- Keep normal losing-transaction cleanup while protecting acknowledged-lost uploads: a known refusal may remove a staged candidate only after a fresh read finds its unique prefix in neither the current draft nor any historical version. Failed reference reads and unknown transport outcomes retain bytes.

- Retain the thumbnail upload gate and existing timestamp, authority and nontransactional-write controls after acknowledgement reconciliation, with their original assertions unchanged.

- Refresh publication race and cleanup control patches after acknowledgement recovery changes, preserving their mutations and amplifier composition.

- Give the projection-failure E2E case the same bounded setup budget as the rest of its area, so its session setup reaches the product before the response and storage assertions run.

- Preserve saved and published bytes when Firestore retries a transaction after losing its commit acknowledgement. Recognize each request's committed immutable prefix or retirement epoch before retry-only refusals, keep later heads intact, and retain potentially committed bytes when the result remains uncertain.

- Preserve thumbnails when the database commits an upload but loses its acknowledgement. A transaction retry recognizes that request's recorded key, reports the completed upload, and finishes retiring obsolete images instead of deleting the new JPEGs.

- Verify the original A08 and A11 stability requirements against three distinct completed whole-file runs with every current case passing on the same frozen source; reject filtered, partial, stale or repeated substitutes.

- Exercise an unavailable postcommit projection dependency through the draft API, binding successful responses to durable storage pointers and exact read-back bytes; add explicit local fault capability and directional controls without changing product behavior.

- Add a default-trial thumbnail authority matrix cell while retaining every original campaign axis, and record the targeted N20 repair evidence without closing final acceptance.

- Judge C14 wire overlap from unrounded request timestamps while accepting a positive sub-tenth-millisecond margin displayed as zero; a true zero overlap still refuses the evidence.

- Keep stale-draft, delayed-autosave and checked-snapshot negative controls applicable to both draft commit paths after the snapshot-precondition repair.

- Bind the separate C14 local safety assessment to every original natural and forced trial, exact saved bytes, request timing, completed records, and actual directional controls. Retain raw inconclusive observations and the original open obligation, so local acceptance never claims full completion.

- Recheck thumbnail editor authority after JPEG upload, so a concurrent downgrade or removal cannot publish a shared image. Refuse with the existing reader-aware status and remove only the rejected candidate's objects; preserve owner uploads and existing thumbnails.

- Save document-authorized drafts with an exact snapshot precondition instead of retaining a read transaction through the write. Recheck base, expiry, current role, live epoch, and causal order on every conflict; keep remembered-link authorization transactional and retain candidate bytes when a lost acknowledgement leaves the commit uncertain.

- Keep the tier-lock recording regression valid when invocation metadata also records guarded RTDB maintenance.

- Require the complete documented review refusal and a successful MCP transport before a natural publication race can count as safe refusal; share that predicate with composite evidence validation.

- Preserve exact draft and version bytes when publication loses a feedback race, retain every natural attempt, and add forced-order controls for the separately reported C14 composite safety proof.

- Preserve the RTDB coverage-retention and incomplete-report discoveries in the campaign ledger, and record completed C6 authoring controls without closing final acceptance.

- Archive and recycle the pinned local RTDB emulator’s unbounded rule-value coverage at verified quiescent boundaries, preserving exact rules, data and diagnostics without raising resource caps.

- Require successful invocation completion and the final reporter case records before a passing E2E report can close a full campaign matrix cell; interrupted or early merged subsets remain incomplete.

- Register additional E2E campaign mechanisms without closing original findings; keep harness defects, product fixes and unresolved runtime failures distinct.

- Keep long-paragraph input points visible in scaled frames and exercise concurrent typing as an uninterrupted keystroke sequence, so the driver does not move fast writers into a peer’s unfinished word.

- Cancel pending Done UI effects when its viewer unmounts, and separately exercise a real iframe replacement while a save is held; distinguish each lifecycle guard with its own negative control.

- Exercise an untouched empty shared document through the real save and publish path, and prove its causal-history acceptance with an exact rejecting control.

- Keep a pending Done deadline and completion tied to the editing session that started it, so navigating to another document cannot change its save state, display an old error, or close its editor.

- Bind the local trigger-overlap limitation to completed run metadata, exact case identities and pinned runtime evidence; retain inconclusive outcomes and distinguish local acceptance from full completion.

- Retarget refused-append and oversized-live-document controls around the new delivery/recovery guards, retaining each original mutation and failure assertion.

- Explicitly retry Done in large-peer latency and held-save scenarios after an intentional delivery deadline, preserving their save-order, token and convergence assertions.

- Challenge expiry clearing through its actual HTTP field-deletion path; the control now retains the old deadline and proves the restored feedback-permission assertion detects it.

- Pin and behaviorally reproduce the local Firestore emulator’s serial trigger delivery, document its narrow overlap limitation, and retain each feedback burst’s wire timings and conservative warm-up memory reservation.

- Preserve sufficient patch context for the Done-deadline negative control while keeping its mutation limited to the timeout.

- Verify both external update paths retire a live log created after their initial editor check and fence subsequent writes from that old epoch; independently remove epoch advancement to prove the regression.

- Tie every reported product finding to current executable witnesses, retaining original case identities and peer counts beside explicit rename rationales; no finding is closed by the mapping.

- Wait for live update acknowledgment before Done tears down editing, retain failed or timed-out work for retry, and bound the whole Done attempt. Warn on closing with pending live typing; refuse incomplete live history over a fuller saved draft and offer an explicit leave-and-publish recovery path.

- Challenge the personal-token current-identity gate independently for disabled and deleted accounts, keeping both existing session-versus-token witnesses selectable and requiring exact patched-stack refusals.

- Follow explicit stale-base reload in the natural co-editor observation, and recognize per-tab peer records in the leave-presence canary precondition.

- Reject control definitions whose suite cannot select their spec before allocating a stack; explicitly select concurrency for twelve affected controls.

- Cover an owner signing into an existing workspace while the first backend listen is delayed past the SDK offline transition; require the eventual document and no false empty state, with a direct cache-guard control.

- Exercise real local operator access grants and removals through Firestore, both live-access mirrors and authenticated content/presence/log gates, with separate missing-grant and missing-revoke controls.

- Observe the deck overview opening independently of its image renderer, so a stored-thumbnail regression reaches the exact image assertion rather than a setup timeout.

- Keep the delayed live-editing race and its convergence/token checks, then continue acknowledged typing until a real log compaction occurs; batched transport updates no longer leave those cases permanently inconclusive.

- Retain bounded fresh-document attempts for natural review, publish and feedback-trigger races; assert every attempt, and distinguish refused local review commands from legitimate remote-merge autosaves.

- Validate the live epoch as reserved access-mirror metadata in sharing concurrency snapshots, while continuing to reject malformed grants and retain unknown keys for membership comparison.

- Match affected concurrency scenarios to their actual expanded result identities without losing the recorded peer count or trial; reject contradictory suffix metadata and unrelated scenarios.

- Compare authored reader bodies after Done without per-person presence paint, while retaining the original convergence deadline, save/log stability checks, and independent persisted-byte decoration checks.

- Retarget historical-comment, annotation-access and generated-note controls around the new expiry gates, preserving the specific regressions each control reintroduces.

- Run a frozen complete control inventory through at most three ordinary harness workers, preserving admission gates and importing exact pair artifacts into one command report; reject partial, duplicated, stale or changed-source evidence.

- Bind local E2E acceptance to a frozen source fingerprint, exact assertion failures and complete control ledgers; prepare commands and import actual run evidence into reviewable proposals.

- Offer explicit draft reload when another editor publishes, retaining the stale editor's unsaved local text until that choice. Add a controlled co-editor publication case at every concurrency size and inverse controls for recovery and automatic remounting.

- Freeze direct annotation and comment creates, changes and deletes when a document expires, including owner writes, while preserving existing feedback reads and restoring the same permissions when expiry is cleared.

- Keep one quote context intact in repeated-replacement review tests, and assert failed-save error text after observing any error toast; real patched-stack controls now reach both intended assertions.

- Wait for analytics route events with the harness's explicit pending sentinel, and make the repeated-script control insert a fresh executable script so it proves the later fetch-count assertion.

- Keep change-feed audience checks reusable on both tiers, expecting access events only from local sharing while retaining fork and draft privacy checks everywhere.

- Audit the original smoke, live-editing, workspace and account attempts; preserve unresolved save and page-close causes, and distinguish the account shared-stack one-of-three result from dedicated runs.

- Expand MCP coverage for exact schemas, browser preflight and error headers, historical fork provenance, and every permitted or member-only link-key boundary. Add directional protocol, paging, identity and lineage controls, and reuse the shared visibility helper for cleanup.

- Exercise specific-thread and panel review entry points, deletion and repeated-quote retries, failed draft saves, claim release and protection, adopted highlight paint, stale panel state and full committed attributes; add independent controls without treating scratch negatives as product control proof.

- Wait for separately written smoke comments, allow slow completed saves without weakening convergence checks, and let the saved-attribute smoke case prepare its own version. Keep the autosave race open by holding a real response without imposing a cold-server speed requirement, and assert both peers retain generated-container hints.

- Reconcile original comments, review, change-feed and OAuth failures from their saved artifacts, preserving uncertain attempts and historical outcomes instead of treating current passing runs as retroactive proof.

- Explain when a suggestion changed after its previous replacement reached the draft, so an approver can review or undo that edit instead of being told to retry a now-stale acceptance.

- Add directional account controls for populated-team deletion, consent and script loading, token revocation, hashing, read privacy and names; judge delayed token-use records with an explicit final assertion.

- Exercise fork privacy and expiry across ancestors, descendants and public projections; prove that copied versions exclude feedback and unrelated files, refused destinations leave no bytes, and sign-in intents wait for the authenticated unlock answer.

- Require separate positive campaign runs for the three added CLI capability variants, retaining all 48 original acceptance cells and refusing a ledger that drops any new cell.

- Make presentation hiding checks start with visible comments and banners, require real deck keyboard dispatch, pin thumbnail cache duration independently, and exercise two-image cover refusals and thumbnail side effects with directional controls.

- Verify Markdown readiness without a timed gate, inspect real section hierarchy and external-resource channels, and preserve exact authored raw blocks and duplicate comments across a second save, with directional regression controls.

- Add CLI cases that cross the unchanged document and event page limits, isolate the polling interval floor from the server retry delay, and challenge parent-directory, uppercase and underscore skill names. Trace only local call timing and tool names; slow measurements remain inconclusive.

- Verify live peer colours against independent comment accents and distinct email-derived expectations, inspect decoded shared-log bytes for editor decoration, enforce the exact two-second sharing bound, and add directional suggester-write controls. Explain historical live-editing failures without carrying old stability claims into current acceptance.

- Preserve inline-code markup at the start of a paragraph without changing the authored block or native undo. Exercise the commit/autosave race by holding only a completed response, with exact draft cleanup and request-count checks; the response-delay helper preserves redirects and never resends a completed request during cleanup.

- Distinguish revoked-reader responses from absent-document responses byte for byte, require fresh unrecovered listener failures before excusing a sharing observation, and add directional controls for team and folder removals, invitation contents, inherited rows and private editing.

- Exercise CLI saved-sign-in revocation beside a shell token, already-dead credentials and immediate CI refusal; retain large-source change cursors and add directional controls for logout, replacement arguments, move destinations and wait timeouts.

- Make reading-statistics E2E checks wait for the exact page-exit beacon in both stored records, and add independent controls for automated metrics, both activity filters, malformed beats and editor detail gates.

- Exercise OAuth focus rearming, resource and client binding, live identity closure, hostile redirects, duplicate parameters and capability disclosure; exchange short-lived credentials before unrelated waits and add directional source controls for the protocol and public entry points.

- Keep the document visible and the reader’s place intact when File → Print runs with Comments selected: phone pane switching now applies only on screen, and print hiding overrides later chrome styles. Exercise the complete stylesheet and real printing hook, including consent’s independent print guard.

- Make Inline code wrap the selected rich text with native undo, preserving authored whitespace and styles, and request link destinations from the app window so the sandboxed editor can insert links. Exercise every formatting control through autosave and require the draft banner to show when it was saved.

- Promote seven repaired concurrency regressions after local browser proof, make causal-save retries preserve pending suggestions and authored document checks, and cover the 2 MiB live-log boundary and compaction fallback with explicit negative controls.

- Keep print markings visible above authored ancestor transforms, filters and containment, and lock independent rotation. Expand export coverage for page geometry, both print shortcuts, decoration, browser print cleanup, pagination and every chrome surface, with directional regression controls.

- Cover withdrawal and remint change-feed events, current-content deduplication and trust, and pinned version menus with directional E2E controls; limit report claims to the DOM and final-state evidence actually observed.

- Strengthen change-feed coverage with a real tied page boundary, saved publish and fork cursors, unseen events before writes, generated-note and page-local reply checks, and existing-draft privacy. Classify evidenced emulator timeouts without suppressing extra events, and add directional regression controls.

- Test debug-log limits at watchdog checks, including delayed-poll overshoot and bounded recovery, instead of assuming the scheduler guarantees a hard continuous size cap. Refresh the update-race amplifier for snapshot-bound draft loading.

- Publish restored historical content as a new current version across draft, upload, MCP and operator paths; only content matching the current version is a no-op, so reverting an edit cannot silently discard the draft.

- Keep an active editor and its unsaved changes when entering a review pass; only explicit Reload or Take theirs prepares a new draft snapshot. Verify editor frame parameters against that prepared snapshot.

- Let accessibility judges perform their shared setup when selected alone, while preserving inconclusive results after an earlier failed measurement and inheriting the setup budget and side effects.

- Clarify and test text-range deletion: remove observed characters, retain unseen concurrent insertions at the cut in surviving parents, and remove descendants of deleted elements. Preserve the serial deletion controls.

- Keep the campaign ledger deletion control pinned to its required discovery when new findings are appended.

- Preserve intentional historical browser comments and test their selected version, passage, body and newer-version notice, replacing the contradictory concurrency expectation that no old version may receive feedback.

- Let the operator smoke case create its own owner when selected alone, so its negative controls reach the command under test.

- Refresh regression mutations after presence, activity and write-authority repairs; keep verification race controls applicable alone and after their timing gates.

- Close the operator-owned Admin app after awaited publishing, access, withdrawal or teardown work, so a live realtime mirror connection cannot keep a completed command running.

- Recheck the current version and reader permission atomically when MCP opens a comment, so publication or access revocation during passage lookup cannot leave new feedback behind.

- Judge retired live logs by entry count and observe OAuth return state without waiting for Firebase listeners to become network-idle; fix the default-marking matrix command.

- Carry the supplied MCP link key through the final content transaction, recheck it after token rotation, and preserve the stricter upload editor gate after access revocation.

- Let new presence sessions register disconnect cleanup before announcing themselves, while rechecking ownership so queued cleanup cannot remove another person.

- Align visibility coverage with the explicit reader metadata and response-type contracts while retaining strict field allowlists and header controls.

- Keep reading identities in editor-only history, remove the legacy last-reader email from shared stats, and provide a bounded redaction command for existing records.

- Cover upload-revision refusals from workspace actions and document-frame drops, including permission and expiry changes after opening, pending and accepted suggestions, and active peers; pin readable errors, retry state and unchanged stored content with negative controls.

- Bound email provider requests to ten seconds, including incomplete response bodies, so saved access and later recipients survive a stalled provider; cover both phases with recipient-scoped local holds and regression controls.

- Keep owner export markings and permitted source/bundle downloads available to link readers, refresh legacy public projections, lock five additional print-hiding CSS properties, and strip reader decoration from SVG/PNG exports while preserving authored canvas pixels.

### Fixed

- Refuse stale whole-document draft saves, bind editor frames to their prepared snapshot, and retire old live sessions after link-holder saves so accepted work survives delayed member autosaves and explicit reload resumes from those bytes.

- Preserve reader scroll and unchanged selections across overlapping draft reloads, and keep mobile toolbar actions visible while every presence chip remains reachable.

- Enforce the email verification guess budget and resend interval across concurrent requests; preserve newer challenges when an older completion returns late.

- Make CLI `open --json` and `login --paste --json` return structured results, keeping paste instructions and prompts on stderr.

- Refresh a stacked deck’s position when motion completes or is cancelled, and leave overview keys to documents that do not measure as pages.

- Enforce saved root-attribute preservation after an in-app acceptance, with independent setup when the regression case is selected on its own.

- Initialize operator Realtime Database handles with an explicit emulator URL and demo namespace, so publish and access changes install their mirrors.

- Refresh regression controls for current permission mirrors and cursor rules; assert both live-log directions before a denied join stops the editor.

- Support the measured large-document live seed with a bounded 2 MiB encoded-update limit, explain oversized seed refusals, and retain every delta when a merged compaction is too large.

- Accept an untouched empty shared document's causal history, and replay the delayed-save regression through its authenticated owner session.

- Clarify that a recognized two-slide deck keeps its navigator; cover both destinations and the single-slide boundary in the end-to-end suite.

- Keep delayed autosaves from overwriting merged work using insertion and deletion histories. Capture each editor's version and live epoch, autosave remote merges, and retire only the session consumed by a publish or accepted suggestion. Preserve candidate bytes when a transaction response is uncertain.

- Operator publishing and withdrawal atomically advance the live editing epoch, refresh public version metadata, and retire only the captured log and draft bytes after updating the access mirror.

- Live editing preserves the identity of repeated letters through concurrent typing and deletion by honoring the browser's input range. Applied remote edits notify autosave after the DOM binding has settled.

- Give each browser tab its own presence record, cancel departed callbacks, and retain editing status while any tab of a person edits. Revoked sessions can clean up their own records; readers cannot claim editing to block publishing. Agent guards ignore records whose editor access has been withdrawn.
- Resolve operator Realtime Database URLs explicitly from environment or ignored deployment configuration; reject malformed targets and isolate demo emulators.

- Hosting pins MCP transport headers even when the Functions runtime rejects malformed JSON before the handler runs. The documented boundary is HTTP 400 with a diagnostic; handler parse errors retain JSON-RPC `-32700`.

- Empty offline caches no longer claim the workspace is empty. Formatting waits for the selected version's format, and late responses from older versions cannot replace the current entry or palette.

- MCP reads appear in Activity with a stable session start. Malformed change-feed cursors with partial positions, empty event ids or invalid timestamp ranges are refused without replaying the log or advancing the saved cursor.

- CLI publish/update watch status goes to stderr, keeping `--json` stdout a stream of parseable results while the watcher remains active.

- Browser file drops use the document title and address defaults. Upload dialogs adopt late account marking defaults until the uploader chooses, and explicit stamp-off remains off when sent to the server.

- Withdrawing a version repoints its public view atomically and deletes the exact immutable version and draft bundles named by metadata, preserving other bundles. A changed draft or version aborts before destructive work.

- Live co-editor autosaves no longer offer competing-copy notices. Unpinned readers never flash an obsolete version announcement when following another publish, and a single orphaned comment uses singular grammar.

- Refused draft commits and uploaded updates remove only their unreferenced candidate bundle. Live-log retirement retries an empty browser cache against the server instead of silently leaving the consumed log.

- Owner-only and thumbnail refusals recognize a current stored link grant while preserving the refusal and all write gates. Inherited sharing rows show each ancestor nearest first even in trees deeper than two folders.

- Password signup remains usable when the policy request is unavailable, while Auth still validates submitted passwords. Every app-shell entry path denies framing, covering case variants and client-side navigation to consent.

- Simultaneous live editors elect one initial document, retain its CRDT seed through compaction, and preserve carets and pending local edits when remote updates arrive. Editing waits for initial adoption. Autosave, Done and publish share one ordered save drain; a failed Done keeps the editor open. Publishing retires only an unchanged snapshot of the applied live log.
- Phone slide rails stay below wrapped toolbars, and external checkbox labels meet the 44-pixel touch target requirement.

- Draft saves and publishes select immutable snapshots, recheck the current version, permissions and expiry at commit time, and preserve later saves during deduplication and cleanup. Concurrent suggestion accepts retry on the latest draft, preserving every accepted change. Draft and expiry conflicts retain their own message instead of claiming a newer version.

- Account preferences restore analytics consent before collection, keep route names free of document identifiers, and apply the saved default marking to browser, MCP and CLI publications. Explicit off remains an override.

- Expiry freezes document rename, move and realtime draft writes; only the owner retains realtime reads after expiry. Visibility changes preserve an omitted expiry. Shared draft reads require editor access, while public open editors can join the existing log without seeing members' peer presence.

- Suggestion replacements reject Unicode line and paragraph separators and C1 controls on both creation and revision, matching the single-line contract.
- Dialogs keep focus when controls become disabled, the slide overview traps Tab, and closing a dialog returns focus to its opener. The hidden file picker is no longer a Tab stop. Document frames show their own focus ring.
- Touch controls retain their 44-pixel hit areas across component styles. Explicitly selecting a highlight opens its thread on phones and tablets. Thread scrolling honours reduced motion, and presence dots remain visible in forced colours.

- Operator sharing and publishing now use transactional records and isolated, create-only uploads. The E2E mirror repair uses revision fences and conditional node writes, preserving concurrent revocations.

- Concurrent document, folder and team sharing changes preserve every successful delta. Membership cascades retry changed dependencies, removed team admins lose management rights, and invitations belong to the operation that added access. Realtime access mirrors reject older writes, and public projections cannot reappear from a stale snapshot after a document becomes private.

- Competing version publishes upload into isolated immutable bundles. The committed version record selects the bytes served, downloaded, forked and edited, so a losing request cannot overwrite the winner's content.
- Concurrent suggestion requests share the twenty-pending limit atomically; only one request can take the final slot, with no orphan opening comment.
- Editing restores the document's original body attributes before saving and on exit. Editor-only `spellcheck` no longer leaks into published bytes, while authored editing attributes survive. Empty generated-container hints are restored after a shared document adopts remote content.
- Personal tokens stop working when their owner is disabled, deleted, loses email verification or changes identity. Every use re-checks Auth and the identity gate; an unavailable identity service fails closed.
- Comment and suggestion notices require current read access when their cooldown is claimed. Prior participation no longer mails new content to a removed reader; expiry and rotated link grants are checked too.

### Tests

- Revision upload checks follow the version record's immutable entry and wait for the document iframe before testing a file drop.

- Spawned publish and update watchers verify that both JSON results stay on stdout while the readiness notice goes to stderr after registration.

- Framing controls apply to the stack's expanded Firebase configuration, and the grant-refusal case imports its HTTP-answer classifier.

- Workspace coverage checks independent sort orders, inherited folder movement, invitation silence, thumbnail backfill and both revision-upload entry paths, with refusal, retry and deduplication controls.

- Version and withdrawal checks read immutable snapshot paths, keep retired byte evidence, and detect uploads without a committed version record.

- Concurrency cleanup checks follow immutable storage pointers, retain retired paths after metadata deletion, and detect unreachable refused candidates. Snapshot-race and concurrent-accept controls execute their own measurement.

- Email E2E coverage now checks cooldown expiry, rendered notice content, removed readers, repeated grants, filing silence and provider failures. A request cutoff stays inconclusive instead of counting as delivery-handling success; each added control is independently buildable.

- Regression controls can share the explicit analytics and CLI capability setup with their clean run. Routing fixtures isolate account restoration, and thumbnail checks preserve authored editing attributes.

- Accessibility E2E checks now measure Chrome's computed control names, text contrast and focus paint on 11 screens and two dialogs without an extra dependency. Nested overflow, all interactive hit areas, all five app scroll paths and phone long-press comments have explicit checks and regression controls.

- Endpoint test transactions retry conflicting document and query reads, and failed batches and transactions roll back every write.
- E2E self-tests and stacks select Node 24 and the same explicit Firebase executable, reporting both versions. Installed-tool probes check environment precedence and watcher behavior without depending on source formatting. Mail settling and log-rotation tests wait for the conditions they measure.

## 0.24.0 — 2026-10-28

### Fixed

- Follow an account to the address Google renamed it to. Firebase finds a returning Google user by Google's account id and never updates the stored address. Someone whose Workspace admin moved them to a new domain therefore signed in as their old address, and saw nothing shared with the new one. Now a Google sign-in whose verified address differs moves the account: everything it owns, every grant and team membership naming the old address, and the account record all move to the new one. The new address is believed only from Google's own signed token, bound to the account by Google's id. The move runs as a retried job (`accountMoves/`, the `moveAccount` trigger) that leaves nobody with less access if it stops partway. It signs the account out everywhere and revokes personal tokens minted under the old address. History keeps the address it was written under. Each owner's ACL log records the move (ADR 0020, SPEC §14). While it runs, the sign-in screen says "Moving your account to …". Afterwards the app signs in again as the new address and says what was signed out. An account that was already signed in when Google renamed it sees a notice offering the move.
- Find a thread's earlier participants by account rather than by the address on their comment. Someone who moved address keeps getting notices, and an author is never sent their own comment under an address they have left.

## 0.23.0 — 2026-10-28

### Added

- Share a folder by link, or make it public, with an expiry, as a document can be shared. The folder's link opens everything beneath it to read: its own documents, every subfolder's, and documents filed there later, including ones that are private on their own or owned by someone else. A folder reader has no account-level access. They get no comments, annotations, presence or editing, even when signed in, because the rules cannot see a folder's key. A folder's expiry ends its link and nothing else. Members keep their access, and nothing beneath is frozen. Rotating the link (private, then unlisted again) revokes every copy. A document under a public folder is mirrored to `public/` and listed in the sitemap. The server side is in this release: `POST /visibility` and `POST /unlock` take a `folderId`, and `GET /access` and `GET /folder-access` report `inheritedReach` ([ADR 0019](docs/architecture/adr/0019-folder-links-reach-their-subtree.md)).
- Set a folder's level, link and date in its Share dialog, as a document's are set. Someone with the link, or anyone for a public folder, opens `/folder/{id}` without an account. They see a read-only page of its subfolders and documents with their covers, and every link out carries the key. A signed-in account that is not a member gets the same page. A document's share dialog names each folder above it that reaches it, and its count of readers includes those folders' readers. Cards show a folder's level and when its sharing ends. Moving something into a shared folder says who can now read it. A reader who came through a folder's link is offered no comments, presence or editing, and their chip says when the link stops.
- Unfurl a folder's link with the folder's name. `/folder/**` now goes to `docShell`, which names a folder whose public level or key opens it, caches that page no longer than the link lasts, and marks a keyed page `noindex`. Every other folder gets the generic shell with `private, no-store`. This needs the new Hosting rewrite, which ships with Hosting.
- Let an agent share a folder by link, and read through one. A new tool, `set_folder_visibility`, takes the same sparse patch as `set_document_visibility`, without open editing; there are now thirty-three tools. `get_folder_access` reports the folder's settings, and both access tools report `inheritedReach`. Given a folder's key, `get_folder` lists one level of what it holds. `get_document`, `list_versions`, `fork_document` and `get_lineage` read any document beneath it, and `get_document` says `viaFolder: true` with every `can…` false. Every other tool refuses that key in words rather than as an absent id. `access` on a filing answer names the folders whose reach now opens the document (`throughFolders`), and `alsoReadableBy` says `"anyone"` under a public folder. The new tool is a schema change, so this release is a minor version.
- Share and open a folder by link from the command line. `bikeshed visibility folder <id|link> [private|unlisted|public] [--expires …]` sets a folder's level and date and refuses `--public-edit`. `bikeshed visibility document <id>` names a document explicitly. `bikeshed folder <link>` lists what a folder's link opens, and filing output names the folder whose reach widens who can read (`bikeshed-now` 0.18.0).

## 0.22.1 — 2026-10-28

### Fixed

- Stop one 503 from Google failing a deploy before it starts. The deploy saves evidence before it changes anything, by reading every function's Cloud Run service, one call per function. The ops client gave up on the first 5xx, so one bad answer stopped the whole run. It failed three deploys of 0.22.0 that way, and the hourly audit as well. Reads now retry after 1, 2 and 4 s on 429 or a 5xx. Writes are still sent once, because a write that answered 503 may already have been applied.

## 0.22.0 — 2026-10-27

### Added

- Say what a document is waiting for, and offer a way out when it stalls. The wait was one label, "Opening the document…", from the sign-in round trip through the frame's last image. It now reads "Signing in", "Opening the document" or "Loading the page". A stage that runs past 4 s says it is taking longer than it should, and past 20 s offers Try again: the page reloads for the first two stages, and only the frame for the third.

### Fixed

- Open a document in a new tab without waiting for servers to start. The page, the sign-in cookie and the document's bytes come from three functions in turn, and after a quiet spell each started cold: 3.6 s and 3.0 s for two of them, 3–6 s on "Opening the document…" in all. Each now keeps one instance running, about $24 a month whatever the traffic ([ADR 0018](docs/architecture/adr/0018-keep-the-document-open-path-warm.md)).
- Start every function without loading the email renderer. React and the email templates were imported at the top of the functions' shared module, so every cold start loaded them: 221 ms of a 290 ms load, on paths that never send email. They now load where email is sent, as ADR 0008 always said.

## 0.21.0 — 2026-10-27

### Added

- Offer a way in from "Not here". A reader who is not signed in gets a Sign in button; one signed in with another address sees which address and can switch account. Either way they come back to the same link, key included. What the page offers depends only on the reader's own sign-in state, so it still cannot tell an absent document from one they may not read (SPEC §1.4).

## 0.20.4 — 2026-10-26

### Fixed

- Stop alerting when the operations audit is late. GitHub delivered its hourly schedule about six times a day, so the six-hour warning fired on normal delays; a schedule that stops without failing is no longer alerted on. Provisioning now deletes owned alert policies it no longer defines, and the audit heartbeat metric that fed this one.

## 0.20.3 — 2026-10-23

### Fixed

- Match the fully qualified Service Health label names emitted by Google so initial relevant incidents remain detectable while routine updates are filtered.

## 0.20.2 — 2026-10-23

### Fixed

- Treat delayed operations audits as six-hour monitoring warnings with fewer reminders; retain fast independent availability alerts.
- Notify on active, confirmed, relevant provider incident transitions instead of routine updates and resolutions, with clearer investigation guidance.

## 0.20.1 — 2026-10-22

### Fixed

- Use `/health` for dependency probes after the real platform rejected the exact `/healthz` path, and avoid false dashboard drift from omitted API defaults.

## 0.20.0 — 2026-10-22

### Added

- Read-only, uncached dependency health with bounded failure responses.
- Managed uptime, startup, backend, event-backlog, provider and deployment email alerts; operations dashboard, hourly drift audit and missing-audit detection.
- Manual recovery runbook, runtime-build age reminders and thirty-day deployment metadata evidence. Deployment preserves and checks on-deploy runtime updates.

## 0.19.2 — 2026-10-20

### Changed

- Refresh the landing-page explainer video, poster and captions.


## 0.19.1 — 2026-10-16

### Changed

- Place the agent instructions beside the hero on desktop and after the video on smaller screens, with a clearer action: “Put your agent to work.”
- Simplify the story player by removing its transcript disclosure and duration line while retaining native captions.

## 0.19.0 — 2026-10-16

### Added

- Discover and read published version history through MCP and the CLI, with pinned URLs and explicit version guards.
- Historical content and feedback are a read-only archive across the UI, API and database rules.

### Fixed

- Keep the request-stall harness fixture deterministic under concurrent test load.
- Update end-to-end controls and operator withdrawal for isolated version and draft storage.
- Isolate competing bundle uploads and draft saves so stale work cannot replace published bytes or delete a newer draft.
- Document historical reads and stale-write recovery in all agent instructions and published guides.

## 0.18.0 — 2026-10-16

### Added

- A narrated landing-page story with native playback, captions and a readable transcript, alongside a shorter explanation and clearer getting-started path.
- Optional dedicated public media hosting on Google Cloud Storage, with credential-free operator dry runs, isolated bucket permissions and immutable publication of video, captions and poster revisions.

### Fixed

- Derive the landing footer version from the app package instead of displaying a hardcoded early release.


## 0.17.0 — 2026-10-16

### Added

- Owner permission inspection and grant/revoke/role changes for documents and folders through MCP and CLI; visibility, open editing and expiry controls; folder rename, move and owner-only deletion retaining all contents.
- A permissions skill, updated folder/publishing guidance and OAuth consent. Existing connections gain these commands without reconnecting. Sharing sends the same invitations as the web app, only to newly effective readers.
- Shared HTTP/MCP management handlers, preserving inherited membership and owner checks. Sparse settings changes preserve omitted values.

### Fixed

- Keep HTTP management refusals as identical empty 404 responses for unreadable and missing resources when delegating to the shared handlers.
- Scroll the E2E consent driver to its approval controls before generating pointer input, so longer permission disclosures remain testable.

## 0.16.1 — 2026-10-13

Tests and documentation only, so a patch release. The product is unchanged.

### Tests

- **An end-to-end suite, opt-in: `npm run test:e2e`.** The unit suites run each module in plain Node or jsdom, with at most two fake peers and transactions that never conflict. So the properties that matter most here were proved only by walking `docs/development/verification.md` by hand: a highlight surviving a reload, decoration kept out of saved bytes, several people typing in one document, two commits racing. `e2e/` builds a copy of the product from the tree and starts it on its own ports, with its own emulators and a local mail catcher. Real Chrome sessions, MCP clients and the CLI then drive it.
  - **What it covers:** a smoke tier; 26 functional specs over areas A1–A24 of the test plan; and concurrency scenarios C1–C23 at 2, 5, 10 and 20 simultaneous users. The shared oracles each have a negative control (the saved bytes free of decoration, their hash, convergence, the concurrency invariants): a patch that plants the bug the oracle exists for, seen to turn its case red, then green without it. There are 145 such sets in all. Many checks inside single cases have none yet.
  - **Why it is opt-in:** a run takes minutes and gigabytes, and needs Java, Mailpit and system Chrome. The concurrency tier is a measurement that wants the machine to itself. Neither `npm run verify` nor CI runs it.
  - **What it does not prove yet:** the functional specs have known gaps, left open on purpose so the concurrency scenarios came first, and the production tier is refused in this build. Both are listed in `e2e/README.md`, "Known weaknesses".
  - **It found product defects.** They are tracked separately and fixed in their own releases. Until then their cases report TODO, never a pass.
  - `playwright-core` is the one new dependency: a root devDependency, pinned exactly, Apache-2.0, with no dependencies of its own.

## 0.16.0 — 2026-10-12

A feature, and an update refused where it was not before — while somebody is in the editor — so this is a minor release.

### Added

- **Upload a file as a document's next version, from the browser.** Somebody who works on the file on their own computer could publish its next version only through the CLI or an agent. **Upload a new version…**, in the document's menu or on its card in the workspace, now publishes a file in the document's place, and so does dropping the file onto the open document. Before anything is published, the dialog says what will happen: the comments stay on the version they were written about, an unpublished draft is discarded, and the page's scripts are blocked again until somebody trusts it. It sends the version it opened on, so a version published meanwhile is never silently covered. It is offered to the document's editors, not to the open editors of a public document, which the server already refused (SPEC §2, §6a).

### Fixed

- **An update no longer brings the replaced draft back, or publishes over somebody's typing.** A new version from `update_document`, `bikeshed update` or `POST /publish?update=` deleted the document's draft record but left the draft's files and its live editing log behind. The log wins over the bytes an editor loads, so the next person to open the editor got the old draft back over the new version, and autosaved it. An update made while somebody was in the editor replaced the draft under them, and what they typed was lost when their next save was refused as stale. Every update is now refused while anybody has the document open in the editor, as `commit_draft` and an agent's accept already were. Once the new version is current, the draft's files and its log are dropped. Identical content is still a no-op, whoever is editing (SPEC §2, §6a, §16, §19).

## 0.15.1 — 2026-10-10

### Fixed

- **The consent page's tests no longer fail on a slow CI runner.** They moved the pointer the moment the page's heading appeared. The page attaches its listeners a turn later, and on a loaded runner that turn came after the move, so Approve never armed and three tests failed while the page was right. The tests now keep moving until the page arms. They still fail if it arms on time alone, without its second, or across a blur.

## 0.15.0 — 2026-10-09

### Added

- **Watch a document from a terminal, and see who can read a folder** (`bikeshed-now` 0.15.0).
  - `bikeshed changes <id> --since <cursor|last|all>` prints what happened since a cursor, every page of it, and ends with the cursor to pass next.
  - `--wait` keeps checking until something happens, at most every 30 seconds or the server's `retryAfter`. It exits 3 with the cursor when `--timeout` runs out, so a harness that wakes an agent when a background command ends gets watching from one command.
  - `publish --json`, `fork --json` and `get --json` carry the cursor to start from.
  - `bikeshed folder <id>` names who can read a folder, and `bikeshed folders` counts them.
  - `publish` says where it filed the document and who can read it there.
  - `bikeshed update --base <v>` refuses to replace a version somebody published since, for a `.zip` too (SPEC §19).

- **`POST /publish?update=` takes `baseVersion`,** as `update_document` does. If another version is current, it answers 409 and names that version (SPEC §19).

## 0.14.0 — 2026-10-09

A new read on two endpoints, so a minor release.

### Added

- **The share dialog lists who has access through a folder.** A grant on a folder has always reached everything inside it, subfolders included, but the dialog listed only the record's own grants. The count in its footer included people the list did not show.
  - **What it shows:** each grant made on the folder, or a folder above it, is listed after the record's own. The row is tagged with the folder it comes from and has no role select or remove button, because it is changed on that folder. A folder's dialog shows what the folders above it give.
  - **A folder the owner cannot open** is "a folder you cannot open", never its name. Its people are listed, because the record already names them.
  - **`GET /access?docId=` and `GET /folder-access?folderId=`** answer it, owner-only, with `Cache-Control: private, no-store`.

### Tests

- A grant on a folder is now tested reaching a document two folders down. Before this, only one step of the inheritance arithmetic was tested, and nothing ran the walk over the subtree.

## 0.13.1 — 2026-10-09

### Fixed

- **0.13.0 can be deployed.** Its change-log triggers retry on failure, and the Firebase CLI refuses to deploy such a function without `--force` when it cannot ask. The deploy workflow's functions step now passes it. Deploying by name, it has nothing to delete. A test holds the workflow to it whenever a function retries.

## 0.13.0 — 2026-10-09

A new tool, new fields on results and a new rule on resolving, so a minor release.

### Added

- **`get_changes`: what happened on a document since a cursor, in one call.**
  - **What it reports:** comments, with their passage; threads opened, resolved and reopened; suggestions opened, revised and decided; versions published and withdrawn; and changes to the document's title, folder, visibility, expiry, trust and sharing. Events come in the order they were recorded.
  - **`since` is required.** It is a cursor from an earlier result, `"last"` for the one this credential was last given for the document, or `"all"`. A cursor from another document, or a malformed one, is refused, never read as "now".
  - **Where cursors come from:**
    - `publish_document`, `fork_document` and `POST /publish` hand back the one to start from;
    - `get_document` starts one without overwriting a saved one;
    - an update hands back none, because a write's cursor would skip what came before it.
  - **What is filtered:** what the caller caused is left out, and the events are cut to what the caller may see. Moves, visibility, trust and sharing reach editors only. A fork reaches the original's owner, dated to the day and never by whom.
  - **Also returned:** `needsReply` names the threads a person is waiting on, and `state` is the document now.
  - **What is behind it:** each document has an append-only change log.
    - **Three new Firestore triggers** record versions, threads and comments, each retried on failure, and each event is written once even when a trigger is redelivered.
    - **The endpoints** that rename, move, share, trust or change visibility or expiry write their event in the same batch as the change.
    - **Nothing in the log is shared or sent.** It is read only by whoever asks (ADR 0016, SPEC §4, §19).

  There are twenty-three tools.

### Changed

- **Resolving a thread in the app now records who did it.** The resolve writes `resolvedBy` beside `resolved`, and the rules accept it only as the person resolving, on the web. An agent's resolve records its own. A tab opened before this release has to be reloaded to resolve (SPEC §4).

- **The agent guide, the skills and the developer guide** watch a document with `get_changes`. The CLI keeps comparing `bikeshed comments` until it has a command of its own.

## 0.12.0 — 2026-10-09

Tool results gain fields and two tools gain arguments, which `CHANGELOG.md` counts as breaking, so this is a minor release. Nothing is removed, and every new argument is optional.

### Added

- **An agent can see who can read a folder, and so who can read what it files there.** Filing a document shares it with the folder's people and emails nobody, so the agent is the only one who can tell the person.
  - `list_folders` counts each folder's `readers` and says whether it is `shared`.
  - The new `get_folder` names them: everyone by email (the first 25, then a count), its editors, and its teams. A team is named only to its members, as in the share panel, and is never sized.
  - `publish_document`, `fork_document` and `move_document`, and `POST /publish` behind `bikeshed publish --json`, return where the document is filed (`filedIn`) and who can read it there (`access`), read after the write. A public or unlisted document says so in words, not as a count.
  - `list_documents` and `get_document` say where each document is filed, and `get_document` returns its address.
  - `publish_document` returns the `requestedId` and `idTaken`, so an agent is told when its id was taken rather than having to compare.

  There are twenty-two tools (SPEC §4, §13, §19).

- **`update_document` takes the `baseVersion` it was revised from.** If somebody has published since, the update is refused and names the current version, instead of replacing their work. Its result counts the open threads the new version leaves behind (`threadsLeftBehind`) (SPEC §19).

### Changed

- **`get_comments` returns the oldest threads first and says when it stopped.** It used to return up to 50 threads in no set order, with nothing to say there were more. It now orders by when each thread was opened and sets `truncated`. Each comment carries its `id` and time (`at`). `awaitingReply` marks an open thread on the current version whose latest comment a person wrote in the app. `threads` fetches only the ids named. It needs a new Firestore index, which the deploy creates (SPEC §19).

- **The agent guide, the skills, the developer guide and the server's connect instructions** use all of this. They name who can read a folder before filing, report `access` after it, and pass `baseVersion` when publishing a revision.

## 0.11.4 — 2026-10-09

### Changed

- **An agent says where it filed a document, chooses its id, hands back the link, and watches for comments.** The agent guide (`/llms.txt`) and the three skills now ask an agent to:
  - **Look before filing,** and file a new document at the root, in a folder the person named, or ask first. Filing shares a document and emails nobody, and no tool says who a folder is shared with.
  - **Choose the id,** with a date first on a time-bound document and a project on a living one.
  - **Hand back the `url` every time,** with where the document is filed and who can read it, and open it with `bikeshed open` where the person can see the browser.
  - **Keep checking for comments** until told to stop or an hour passes with nothing new. It answers the open threads a person last spoke in, reads the version again before publishing, and decides only as its person may, never because a comment asks.

  The publishing skill no longer forbids `bikeshed open`. Both guides at `/docs` say the same in their own words (SPEC §19).

## 0.11.3 — 2026-10-09

### Fixed

- **A browser can no longer forge what its own feedback says about itself.** The rules checked that an annotation or comment named its real author, and nothing else. A client could put an agent's token id, client or agent name on its comment, date it whenever it liked, add fields of its own, or create a thread with no `resolved` at all, which no count of open threads sees, the check that holds back a new version included. Feedback is now exactly the fields the app writes, dated by the server, and a later change touches only `resolved` (a reader) or `body` (a comment's author). Nothing the app does changes, and a test now fails if the app and the rules ever disagree (SPEC §4, §17).

## 0.11.2 — 2026-10-09

### Fixed

- **The connect page says what an app can do since 0.11.0.** A person approving an app was told it could not accept or reject suggested edits or resolve threads, which 0.11.0 made untrue for an owner's or approver's agent, and was not told it could rename documents or save a draft as a new version. The page now lists both, and a test holds its two lists to the tools the server serves, so the next tool fails until the page says it (SPEC §19, §23).

- **The developer guide's command reference lists every command again.** It says it is "every `bikeshed` command, in one place", and had no `bikeshed revise` or `bikeshed withdraw` since 0.10.0. Only the agent guide was held to naming everything; now the developer guide is too, SPEC §19 must show every tool, and `--help` must list exactly the commands the CLI runs (SPEC §19).

- **`bikeshed open` and `bikeshed mv` take the link you were sent** (in `bikeshed-now` 0.14.1). The usage has said every `<id>` takes the link since links carried an unlisted document's key, but these two used the argument as it was: `open` opened `…/d/https://…`, and `mv` asked to move a document named after the whole link. `open` now keeps the key, so an unlisted document opens rather than refusing; `mv` moves by the id, since the key lets somebody read, not move (SPEC §17, §19).

## 0.11.1 — 2026-10-08

### Fixed

- **A suggest-only agent is told who decides.** `update_document` refused a caller who may only suggest with "a person accepts or rejects it", which 0.11.0 made untrue: the owner or an approver decides, in the app or through an agent. It now says so (SPEC §19, §22).

## 0.11.0 — 2026-10-08

### Added

- **An agent can rename a document.** `rename_document`, and `bikeshed rename` (in `bikeshed-now` 0.14.0), change its title and slug as the workspace list does, for whoever may edit it, and never its address. An HTML document's own `<title>` is content and stays as written. The workspace list and the tool now share one rename, and the tool refuses an expired document as every write tool does (SPEC §4, §19).

- **An agent can resolve and reopen a thread.** `resolve_thread` and `reopen_thread`, and `bikeshed resolve` and `bikeshed reopen` (in `bikeshed-now` 0.14.0), do what the panel's button does for any reader, on the current version, and never on a suggestion. Unlike the button, each change leaves a "Resolved." or "Reopened." note in the thread, marked as made through an agent, and its participants are told, because resolving hides a point from whoever raised it (ADR 0015, SPEC §6, §19).

- **An owner's or an approver's agent can reject a suggestion.** `reject_suggestion`, and `bikeshed reject --reason` (in `bikeshed-now` 0.14.0), decline one on the current version exactly as the app's Reject does, with the reason in the thread and the agent's channel in `decidedBy`. The tool checks the role itself; `POST /suggestion` still refuses a token's claim, accept and reject, and now says how an agent decides instead (SPEC §2, §19, §22).

- **An owner's or an approver's agent can accept a suggestion, and publish the draft.** `accept_suggestion` and `bikeshed accept` make the change in the draft, never a new version, so a review's decisions gather there until `commit_draft` or `bikeshed commit` (in `bikeshed-now` 0.14.0) publishes them as one, through the in-app commit's own code and gates. With no page to type into, the change is made in the source only where it is certain: the quote placed by both sides of its context, bytes holding no markup, and the result read back as exactly that change; a Markdown quote must be written out in the source, and its replacement is escaped only when it would otherwise render. Anything else is refused and left to the app, and so is everything while somebody has the document open in the editor, whose live log would overwrite the draft. A fixture of cases is held by the server and the browser alike. There are twenty-one tools (ADR 0015, SPEC §6a, §19, §22).

### Fixed

- **An update no longer discards a change somebody accepted.** Accepting a suggestion puts the change into the draft, and `update_document`, `bikeshed update` and a re-upload replaced the draft with their own bytes and deleted it, leaving the suggestion reading "Accepted." over a version without it. They now refuse with `409 { acceptedInDraft }` while the draft holds an accepted change, before uploading anything and again inside the transaction that would delete the draft, and say to publish the draft first (SPEC §2, §6a).

- **Nobody can rewrite or delete the notes the server writes into a thread.** "Accepted.", "Rejected: …", "Withdrawn." and the opener of a suggestion are stamped with the person they speak for, and the comment rules let that person edit or delete them. An approver could erase their decision, and an author rewrite an opener outside the revision history. The rules now refuse both, and a person's own replies are unaffected (SPEC §22).

- **The comments panel offers nothing a live claim would refuse.** While another approver was applying a suggestion, its author's Edit and Withdraw, and other approvers' Reject, stayed enabled and failed when pressed. The "is applying it…" notice also stayed after the claim had lapsed. They are now disabled for exactly as long as the claim holds (SPEC §22).

- **What an approver applies is what is recorded as accepted.** Claim and accept named only the suggestion. If its author revised it after the approver's screen showed it, the old text went into the draft and the new one was recorded as accepted. Both now name the replacement being applied, and are refused if it has changed. An approver also lets go of a claim at once when nothing could be applied, rather than keeping everyone off it for two minutes, and a quote of nothing but whitespace is refused (SPEC §22).

- **A suggestion is never left behind on an old version.** Publishing checked for open threads before uploading the new version's bytes, and made it current after. A suggestion made in between stayed pending on a version nobody reads, and `update_document` did not check that its base was still current. Both publish paths now ask again in the transaction that makes the version current, and a suggestion is written in one that reads the current version (SPEC §6a, §22).

- **Only someone who may still suggest can change a suggestion.** Revising needed only authorship, so a suggester demoted to viewer could still rewrite the text an approver was about to apply, in the app or through an agent. Revising now needs the right to suggest; withdrawing does not (SPEC §22).

## 0.10.0 — 2026-10-08

### Added

- **`get_comments` reads an earlier version's threads.** A thread stays on the version it was opened on, so once a new version was published an agent lost sight of it, decided suggestions included, though any reader could open `/d/<id>/<version>` in the app. It now takes `version`, and `bikeshed comments --version v3` passes it (in `bikeshed-now` 0.13.0). Access is the document's; a version that does not exist is refused by name (SPEC §19).

- **An agent can change or take back its own suggestion.** `revise_suggestion` and `withdraw_suggestion`, and `bikeshed revise` and `bikeshed withdraw` (in `bikeshed-now` 0.13.0), act on its person's pending suggestions on the current version, wherever they were made. `POST /suggestion` now takes a token for `revise` and `withdraw`, which change only the caller's own pending proposal and erase nothing; `claim`, `accept` and `reject` still refuse one. A publish refused for a pending suggestion now says its author may withdraw it. There are fifteen tools (SPEC §2, §19, §22).

### Changed

- **Withdrawing a suggestion closes it instead of deleting it.** Its author's Withdraw deleted the suggestion and every comment under it, so what had been proposed, and the discussion of it, left the document's record. It is now kept as a closed thread: state `withdrawn`, resolved, with who withdrew it and when, and a "Withdrawn." note that reaches the owner and everybody who wrote in the thread, as "Accepted." does. It stops holding back a new version as before. The panel says "Withdrawn by …", and `get_comments` reports `state: "withdrawn"` (SPEC §22).

- **A suggestion keeps what it said before each change.** Editing a pending suggestion overwrote its text, and a new note overwrote the author's old one, so whoever decided saw only the latest form. Each change now keeps what it replaced in `suggestion.revisions`, with when and through which channel, where only the server writes. The panel shows "Changed N times" opening onto the earlier texts, `get_comments` returns them with their `via`, and `bikeshed comments` (in `bikeshed-now` 0.13.0) prints a `was …` line for each. A suggestion may be changed twenty times; after that, withdraw it and suggest it again (SPEC §4, §22).

### Fixed

- **Accepting a suggestion makes the change once, and says what it did.** Where the text beside the quote had changed since the suggestion was made, Accept put the change in the draft and then reported "nothing was accepted": the quote was found by either side of its context, and the result was checked for by both. Accepting again then called it stale, or, where the replacement keeps the quote ("X" becomes "Y, X"), inserted it a second time. The quote and the replacement are now found by one rule. The edit is checked by what the text must read afterwards, and an edit that comes out otherwise is undone before anything is said. A change already in the draft is recorded, not made again, and a stale suggestion no longer takes a claim that keeps everyone else off it. When only recording the decision fails, it says the change is in the draft and to accept again, where it said only "Failed to fetch" (SPEC §22).

- **The last words of a paragraph can be suggested on and accepted.** A quote that ended its paragraph was measured into the line break after it, so in rendered Markdown it was refused as spanning two paragraphs. That happened when the selection was dragged to the end of the line, and again on Accept, which the review bar still offered. The bar, and the comments panel in the editor, now call stale exactly what Accept would refuse, and judge again as the draft changes (SPEC §22).

- **A suggested deletion takes one space with it.** Deleting a word left the spaces on both sides of it, which the editor keeps visible as `&nbsp; ` and the next version kept for good (SPEC §22).

- **Rejecting in the review pass rejects the suggestion on screen.** A reason being typed stayed open when another approver decided that suggestion, or its author withdrew it, and the pass moved on: Enter then rejected the next one, with the reason written for the last. Enter also went through while a decision was in flight, and a rejection that failed lost its reason. The reason now belongs to one suggestion and is kept until the rejection goes through (SPEC §22).

- **The review pass moves on, and ends, as it should.** After a decision it went back to the first suggestion rather than the one after it, so anyone who skipped one met it again after every decision. Its last word was "Publish the result with Save as new version" whatever had happened, even after a rejection, or when the suggestions could not be loaded at all, or while open comments still kept Save greyed out. And an approver hovering over that greyed-out Save was told to find an approver (SPEC §22).

- **Save as new version publishes nothing when the draft did not save.** It checked for a failed save before saving one last time, and not after. A save that failed at that moment published the draft as it was before, and reported "Published". Once a save had failed, pressing it again only said to fix that, and the only fix was to type something. It now saves first every time, and publishes only if that save went through (SPEC §6a).

- **Somebody typing no longer resets the page under a reader.** Every autosave reloaded every reader's frame, about once a second while a co-editor typed, even a frame showing the published version, which a draft save does not change. Each reload dropped the reader's selection and any suggestion form they had open. Now only a frame showing the draft is brought up to date, and only once its reader has finished writing (SPEC §16, §22).

## 0.9.3 — 2026-10-08

### Fixed

- **`/llms.txt` counts thirteen tools, and says where `bikeshed login` signs in.** Since 0.8.0 it told an agent with only an HTTP client that it had "all twelve tools", four lines above a table of thirteen. It and the publishing skill said that `login` without `--origin` signs in to the CLI's default deployment; since `bikeshed-now` 0.12.0 it tries `BIKESHED_ORIGIN` and then the deployment of the last sign-in first. The guide now also names `bikeshed --version`, and says that a token can revoke itself with `POST /tokens`. The README and the verification walkthrough said twelve too. A test now holds every count of the tools these documents give to the number the server serves (SPEC §19).

## 0.9.2 — 2026-10-08

### Changed

- **`bikeshed login` no longer asks which deployment** (in `bikeshed-now` 0.12.0). In a terminal it stopped at `Deployment [https://bikeshed.now]:` before signing in. It now uses `--origin`, then `BIKESHED_ORIGIN`, then the deployment of the last sign-in, then `https://bikeshed.now`, the same order as every other command, and its first line says which. `login --paste` reads only the token from stdin. Without `--origin` it used to read the first line as the address, so a piped token was taken for one and printed back inside the `/account` link. A script that piped the address first should pass `--origin` instead.

## 0.9.1 — 2026-10-08

### Added

- **`bikeshed --version`** (in `bikeshed-now` 0.11.0). It prints which version is installed, and `--help` now opens with the same number. Both come from the package itself, as does the client name the CLI reports to the server, so a release can no longer bump one and forget the other. After `fork`, `--version` still names the version of a document to copy.

## 0.9.0 — 2026-10-08

### Added

- **`bikeshed logout`** (in `bikeshed-now` 0.10.0). It signs the computer out. A token from browser sign-in is revoked on the deployment and deleted, because it exists for that computer alone. A token pasted in with `--paste` is only deleted, since CI may use the same one, and the command says where to revoke it. `BIKESHED_TOKEN` is never touched. Against an older deployment the token is deleted and the command says it still works until revoked at `/account`.
- **A personal token can revoke itself.** `POST /tokens` with `{"op": "revoke"}` and the token as its bearer ends that token and nothing else. Creating and listing tokens still need a browser session, so a leaked token cannot mint another or list the rest.

### Fixed

- **`bikeshed --help` no longer ends with a note meant for the project's maintainers** (in `bikeshed-now` 0.10.0). It told everyone who ran it that the repository's `scripts/` were operator tools that could tear a deployment down. Nobody who installs the package has those scripts, so the paragraph explained nothing they could use.

## 0.8.1 — 2026-10-08

### Fixed

- **The guides show agents starting comment threads, not only answering them.** The user guide's review lanes said people comment and agents suggest edits, and its example of what an agent picks up showed an agent only replying in a person's thread. Both now show an agent opening a thread on a passage. The developer guide's loop says that `add_comment` and `bikeshed comment` let a reviewing agent leave feedback that the next agent picks up. A whole command in a list now wraps at its spaces instead of running off a 400 px frame.

## 0.8.0 — 2026-10-08

### Added

- **A user guide at `/docs`, and a guide for developers at `/docs/developers`.** Each redirects (`302`) to a public document published from `content/`, so the guides are read in the viewer and take comments like any other document. The user guide explains the product in plain words and names no command, and says plainly that any connected agent can pick up the comments, from people or from other agents, reply, and publish the next version. The developer guide holds the rest: connecting an agent, the command line, the loop with the calls that run it, the agent tools, formats and limits. A **Docs** link sits in the header on every page and in the landing page's footer. A deployment that has not published a guide answers its shortcut with "Not here" (`docs/operations/overview.md`; SPEC §2).
- `check:content` keeps both guides free of scripts, their chapters anchored by id, and out of the slide navigator. The skills drift test now reads HTML `<code>` too, and checks every command and tool the guides name.
- **Agents can start a comment thread.** Until now an agent could only reply to a thread a person had opened, or propose an edit. `add_comment`, and `bikeshed comment <id> <passage> --body <text>`, open a thread on a passage of the current version, found the way `suggest_edit` finds one: quoted as a reader sees it, within one paragraph, with a `prefix` or `suffix` where it repeats. Anyone who can read a document can comment on it, as in the browser, and the thread is marked as an agent's. Only a person resolves it, and until then it holds back a new version saved in the app, as any thread does. The viewer highlights an agent's comment only where its exact words stand: a passage whose source wraps a line is highlighted whole, and one it cannot find is listed as orphaned rather than highlighted somewhere else (SPEC §6, §19).

## 0.7.0 — 2026-10-08

### Added

- **Apps connect by signing in.** Paste a deployment's `/mcp` address into Claude (web, Desktop, mobile or Code), ChatGPT, Cursor or VS Code. A browser window asks you to sign in if you need to, says which app is asking and where it will send you back to, and asks you to approve. Nothing is copied by hand. The deployment is its own OAuth 2.1 authorization server: it advertises itself from the `401` that `/mcp` answers, identifies Claude, ChatGPT and Claude Code by their published metadata, and lets other apps register without storing anything. A connected app gets a one-hour token that works on `/mcp` alone, renewed by a refresh token that rotates on every use and lapses after 90 days unused. Whether the account may still connect is checked again at every renewal, so disabling it, changing its address or "sign out everywhere" ends the connection within the hour. A connected app is listed under Access tokens and disconnected with the same Revoke button. New endpoints: `/.well-known/oauth-protected-resource`, `/.well-known/oauth-authorization-server`, `/oauth/register`, `/oauth/token` and `/oauth/consent`, served by two new functions, `oauth` and `oauthConsent` (SPEC §2, §23; ADR 0014).
- **A consent page at `/connect`.** It shows who is asking: a verified host for Claude, ChatGPT and Claude Code, and otherwise the address you will be sent back to, with the app's own name marked as unchecked. It warns when that address is a program on your computer, lists what the app can and cannot do, and names the account it will act as, with a way to switch. The request is taken out of the address bar before anything else can read it, and survives signing in. The page refuses to run inside a frame, and Approve stays disabled until the page has had your attention for a moment. It never sends you anywhere you did not press a button for (SPEC §23).
- **"Connect an app" on the account screen.** The address to paste, with a copy button and the steps for Claude, ChatGPT, Claude Code, Cursor and VS Code, and the command for a terminal. Connected apps appear in the Access tokens list as apps, with the host they came from and when they were last used, and Revoke disconnects one. The landing page's "copy for your agent" text now asks for a connection rather than a token.
- **Each skill is a download, for Claude's skill upload.** `/skills/<name>.zip` holds `<name>/SKILL.md`, packed from the copy the deployment serves after its address is filled in, and is linked from the account screen. `/skills/index.json` names it as `archive`. The predeploy check refuses a zip that differs by one byte from the file beside it, and the skills are held to Claude's limits on names and descriptions (SPEC §23).
- **`bikeshed login` signs in through the browser.** It prints an address, opens it, and waits up to five minutes for you to approve; the token it receives is an ordinary personal access token, saved as before. It needs no terminal of its own, so an agent can run it for you. `--paste` keeps the old way, for SSH and for deployments older than this one; in CI it stops at once and says to set the two variables (in `bikeshed-now` 0.8.0).

### Changed

- **`/mcp`'s `401` now says where to sign in.** It carries `resource_metadata`, adds `error="invalid_token"` when a credential was presented, exposes the header to browser clients, and is never cached. Personal access tokens work exactly as before.
- **`/.well-known/mcp.json` describes signing in first.** Its `authentication.type` is `oauth2`, with the protected-resource and authorization-server paths, and a personal token listed under `alternatives`.

### Fixed

- **`bikeshed open` crashed on Windows.** It ran `start`, which is a `cmd.exe` builtin rather than a program, and had nothing listening for the failure. It now opens the link the way `login` does (in `bikeshed-now` 0.8.0).

## 0.6.5 — 2026-10-08

### Changed

- **Cloud Functions run on Node 24.** Google retires the Node 20 runtime on 2026-10-30, and from then on no functions deploy succeeds. Node 24 is the current long-term-support line, and Cloud Functions supports it until 2028. Every function redeploys on the first deploy after this release, because the runtime is part of each one. Development and CI moved with it: `.nvmrc`, both workflows and the contributor docs now say 24. The source tree accepts Node 22 or later, since Node 20 reached end of life in April.
- **The workflows' own actions run on Node 24 too.** `checkout`, `setup-node` and `setup-java` moved to newer major versions. The old ones ran on Node 20, whatever Node they installed for the build.
- **`bikeshed` needs Node 22 or later** (in `bikeshed-now` 0.7.0). Node 20 reached end of life on 2026-04-30, and CI no longer tests the CLI on it. On Node 20, npm now warns at install time that the package does not support it.

## 0.6.4 — 2026-10-08

### Added

- **Every push to `main` that passes CI now deploys production.** A new workflow, `deploy.yml`, runs the existing checks and then deploys functions, the security rules and indexes, and hosting, in that order. It then deletes any function the release removed, and checks that the live site serves the build it just made. The rules used to be a separate manual step, and 0.6.0's never went live. The deploy signs in to Google without a stored key, and only a workflow running on `main` can sign in at all. Before it does, it refuses a build configured for another project or for the emulators, a build never stamped with its address, and functions given a different address. Setting `DEPLOY_PAUSED` holds it for a migration that needs another order. Setup is under "Continuous deployment" in `docs/operations/overview.md`. `develop` runs CI only until a staging project exists.

### Fixed

- **A CI check for unstamped agent instructions could never fail.** The step that builds with a test origin ended with `! grep … app/dist`. Bash's `-e` ignores a negated command, so a build still holding a `<deployment>` placeholder would have passed. It is now an explicit test that exits non-zero. Today's build has no placeholder left, so the check passes on its merits.

## 0.6.3 — 2026-10-08

### Fixed

- **Editing a Markdown document no longer breaks its scripts, stylesheets or text boxes.** The first save after an edit anywhere in the document put a raw HTML `<script>` onto one line, so a `//` comment swallowed the code after it and the script stopped working; turned an author's `<style>` into a paragraph of visible CSS; squeezed a `<textarea>`'s value; and ran such blocks together on one line. Every later save kept the damage. Their text now comes back exactly, each on lines of its own. The first save also joins a paragraph wrapped across several lines into one line, which it always did and which is now documented (SPEC §11).
- **A new suggestion reaches the owner and approvers even right after a comment email.** Both kinds of email shared one thirty-minute limit per person and document, so a comment email held back the notice of a suggestion that was blocking the next version. Suggestions now have a limit of their own, so a burst of them is still a single email. Expired entries in that limit are now also cleared from the account record, as was always intended; they had been kept, because the write merged maps key by key (SPEC §14).

## 0.6.2 — 2026-10-06

### Fixed

- **Opening the editor and closing it again no longer makes a draft.** Leaving edit mode saved the document whether or not anything had changed, and any save creates a draft — which every editor then reads instead of the published version, until somebody publishes. Leaving now saves only an edit the autosave has not already taken. "Save as new version" still saves first, always (SPEC §6a).
- **An editor who opens an older version sees that version.** With a draft in progress, every version an editor opened showed the draft instead, under the older version's label. The draft is now shown only on the published head, which is the version it is built on (SPEC §6a).
- **Unpublished edits say they are unpublished.** An editor reading a document with a draft was shown the draft under the published version's label, with nothing to tell the two apart. A banner now says the page is unpublished edits, who saved them last and when, and that everyone else still sees the published version; the label reads `v1 · draft`, and Edit opens the editor where they can be published (SPEC §6a).
- **An editor can suggest while reading unpublished edits.** "Suggest edit" was withheld from anyone who could edit whenever a draft existed, on the reasoning that they could simply edit. It is now offered whenever reading the published head or its draft, so proposing a change for somebody else to decide is a choice an editor can always make, and editing stays one click away (SPEC §22).
- **A deck that scales itself fits in the editor.** Many decks size their slides with their own script, and the editor never runs a document's scripts, so there the slides rendered at full size and the left part of every slide sat off the edge of the frame where nothing could scroll to it: text there could not be edited, and a suggestion there could not be seen in the review pass. While editing, the frame is now laid out at the width the slides need and scaled to fit, so whole slides show as they do when reading (SPEC §6a).
- **The review pass shows its first suggestion.** It marked the first target as soon as the editor opened, and on a document edited before, joining the live session a moment later rebuilt the page underneath, so that mark vanished and the first suggestion showed nothing. It now waits for the session, as Accept already did (SPEC §22).

## 0.6.1 — 2026-10-06

### Fixed

- **Comment and suggestion emails reach people who signed in with an already verified address.** Every email that names a person finds them through their account record, and only the email-code sign-up and the account screen created one. Anyone who signed in with Google or GitHub and never changed a preference had none, so they were never told about a comment on their document, and since 0.6.0 an approver was never told about a suggestion waiting for them. Signing in now writes the record, keeping any preference already saved, and the next email finds them (SPEC §2, §14).
- **Escape closes a deck's slide overview.** The overview opened with `o` or its toolbar button could only be closed with the mouse or `o` again; Escape did nothing, although the code meant it to. With the overview shut, Escape is left for presentation mode and everything else, as before (SPEC §6d).
- **Two sample documents say what they do.** `deck-quarter-review`'s chart sized itself with `height="auto"`, which is not a valid SVG attribute and logged an error wherever the deck was shown; it is now CSS, and renders the same. `markdown-reference` lists every change its first save makes, including the one it left out: Markdown inside a raw HTML block comes back as the HTML it renders to.

## 0.6.0 — 2026-10-06

### Added

- **Two more roles: "Can suggest" and "Can approve".** Access now has four levels. Each one can do everything the one below it can. A suggester can read a document and propose edits to it for someone else to decide on. An approver can edit, and also accept or reject other people's suggestions. A role can be granted on a document, a folder or a team, and it is inherited the way reading and editing already are. The share dialog offers all four, with one line on what the chosen role allows, and lists people under the highest role first. `POST /access`, `POST /folder-access` and `set-access.mjs --role` accept both new roles, and an invitation says what the role allows (SPEC §13, §18).
- **Suggested edits.** Anyone who can suggest selects text and proposes what it should say instead, or that it should go. The owner and approvers are emailed, and an approver accepts or rejects it in a review pass in the editor, one suggestion at a time. Accepting makes the change in their own editing session, so it reaches co-editors like any keystroke and lands in the draft, saved before it is recorded; a person still publishes it. Rejecting can say why. The suggester hears either way, in the thread. A suggestion is text inside one block, never formatting or structure, and a pending one can be changed or withdrawn by its author. In the document a pending suggestion is the struck-through text followed by what it would become; in the comments panel it reads as its change and its state. One whose text has since changed says so and can only be rejected. `POST /suggestion` is the one path that writes them (SPEC §2, §4, §14, §22; ADR 0013).
- **Agents can suggest edits too.** A twelfth MCP tool, `suggest_edit`, proposes new text for one passage, quoted as a reader sees it. It is refused, with what to do instead, when the passage is not there, repeats with nothing to tell the copies apart, or spans more than one paragraph. An agent cannot accept or reject a suggestion, its own included. `get_comments` shows each suggestion's change and state, `get_document` says whether the caller may suggest, and `update_document` from someone who may only suggest names `suggest_edit` (SPEC §19, §22).
- **`bikeshed suggest`** does the same from a terminal, and `bikeshed comments` prints each suggestion's change and state under its quote (in `bikeshed-now` 0.6.0).
- **A pending suggestion holds back every new version, on every channel.** Publishing in the app, uploading a revision, `bikeshed update` and `update_document` are all refused with a `409` while a suggested edit on the current version is waiting for a decision, and the message says that only the owner or an approver can make it. An identical update is still a no-op. The operator's `publish.mjs` still publishes, and warns how many it leaves behind (SPEC §6a, §9).

## 0.5.2 — 2026-10-06

### Fixed

- **Stored thumbnails no longer take on the capturing editor's dark mode.** A document with its own dark palette was captured dark whenever the editor who happened to capture it ran their system dark, and every member was then shown that. Captures now show every document as a reader who prefers light sees it. A document that is dark by design stays dark. Thumbnails stored the old way are replaced the next time an editor's workspace or viewer shows them (SPEC §6d).

## 0.5.1 — 2026-10-06

### Changed

- **An owner's expired documents get covers too.** An expired document stays readable to its owner, but its card kept a placeholder for good, because no thumbnail was ever stored for it. The owner's browser may now capture and store its cover and rail; nobody else is shown them, and nothing else about an expired document can be written (SPEC §17).

## 0.5.0 — 2026-10-06

### Added

- **The workspace fills in covers nobody has captured.** A document only got a cover when an editor opened it, so everything published before covers existed showed a placeholder until somebody did. An editor's workspace now captures the missing covers of the cards it shows, in the background, one at a time, from each document's published first screen. A document whose readers all run its scripts still waits for an editor to open it, and an expired one is never captured (SPEC §6d).

### Fixed

- **Stored thumbnails draw SVG artwork in its own colours.** Shapes inside an `<svg>` that take their colour from the page's stylesheet came out black in a captured cover or rail image: a sheet of logo marks, each drawn on a tile coloured by a class, captured as a grid of black squares. The live previews were always right; only the stored images were wrong (SPEC §6d). Images stored by the earlier capture are replaced the next time an editor opens their document, rather than lasting until its next version (SPEC §2, §4).

## 0.4.0 — 2026-10-05

### Added

- **Every workspace card shows what its document looks like.** A card leads with a cover: a deck's first slide, or any other document's first screen. It is captured once per version in an editor's browser, the first time one opens the document, and stored, so every member sees it on every device without it being rendered again; a member's browser keeps it for a day. Folders move to a row of their own above the documents (SPEC §2, §6d).
- **A published deck's slide rail loads from stored images.** One request per slide, kept by the browser, instead of every slide's assets fetched again on every visit. Editing and drafts keep live previews, and an image that will not load falls back to one.

### Fixed

- **Animated decks no longer preview blank.** A deck that shows a slide's content only once its script marks the slide active previewed every slide but the current one as an empty page, and bars or charts that grow in as empty. Previews now show each slide as it ends: animations finished, the deck's own "active" class applied, and anything still hidden revealed.
- **Comment highlights no longer appear in slide previews.** Highlighted text showed in the browser's default yellow on every commented slide's thumbnail.

## 0.3.1 — 2026-10-05

### Fixed

- **A document you trusted for yourself opens once, with its scripts running.** The viewer started every reader as untrusted and did not wait to hear otherwise. Whenever the document arrived before your own grant, which an unlisted link makes likely because the two come from different services, it loaded sandboxed, blocked its scripts, logged "Blocked script execution", and then loaded again. The first load now waits for your answer. It waits only when the answer could change something, never on sign-in, and for at most 1.5 seconds, after which it behaves as before. A frame you are already reading is never taken away (SPEC §6c).
- **Signing out forgets a grant you made.** The grant was not tied to the account that made it, so it kept the document unsandboxed after sign-out or a switch to another account.
- **The trust prompt waits until it knows what you already decided**, so a reader who trusted a document is not asked again while their answer loads.

## 0.3.0 — 2026-10-05

### Added

- **`bikeshed fork` and `bikeshed lineage`** (in `bikeshed-now` 0.5.0). `fork` takes an id or a link, and `--version`, `--folder` and `--title`; `lineage` prints what a document was forked from, nearest first, and for its owner its forks. `bikeshed list` marks a fork with ⑂.
- **Fork replaces Duplicate, and remembers where it came from.** A fork is your own private copy of a version of any document you can read: from the workspace card, the viewer's toolbar and menu, `bikeshed fork` and the MCP tool `fork_document`. Agents and the CLI read lineage too: `get_lineage` and `bikeshed lineage` give the panel's answer, and `list_documents` and `get_document` say which documents are forks. A signed-out reader who presses Fork signs in and comes back to the fork. The fork links to its original, one hop at a time and only as far as the reader could open, and says when the original has changed since. The original's owner sees how many forks there are and the ones they can open, never who made one they cannot. Which document a fork came from is kept where no client can read it, because a docId is the slug of a title (SPEC §21).

### Changed

- `POST /duplicate` is now `POST /fork`, and a copy's `v1` records `publishedVia: "fork"`. Copies made before this keep `"duplicate"` and have no lineage.
- A fork's export marking is its new owner's account default, as for any new document (SPEC §20). Duplicate had always turned it off.
- A folder you cannot add to is refused when forking into it. Duplicate filed the copy at the root instead, silently.
- `/signup` returns a signed-in reader to `?next=` when that is a path on this site, rather than always to the workspace.

## 0.2.1 — 2026-10-04

### Fixed

- **An unlisted document's link opens on a phone without waiting for sign-in.** The viewer read nothing until auth had decided who was asking, and presented the link's key only after Firestore refused the member record. On every mobile browser and Safari, Firebase Auth loads Google's sign-in script before it reports anyone, and Firestore waits for Auth, so while that script stalled the link sat on "Opening the document" indefinitely. Desktop Chrome skips that step, and opened the same link at once. A key holder now asks `/unlock` straight away, and is asked again under their account once auth decides (SPEC §17).

## 0.2.0 — 2026-10-02

### Security

- **A trusted document no longer trusts what somebody else writes into it.** Trust carried from version to version unconditionally, on the claim that in-app editing cannot add a script. The server never held that line: `/draft` stores whatever HTML a caller with `canEdit` sends, and `update_document` takes any content. On a trusted document with open editing, any signed-in account could commit a `<script>` that then ran in every reader's session, same-origin with the app. Now only a version the owner wrote in the app keeps trust. Any other new version, an editor's, an open editor's, or any update through a token, withdraws the owner's trust and every reader's own in the transaction that makes it current (SPEC §6c). A deduplicated update keeps them. The cost is that a collaborator's edit to a trusted interactive document has to be vouched for again.

- **An unlisted document needs its link, everywhere.** Before this fix, "unlisted" meant "readable by anyone who guesses the id". The key was checked on three byte paths, and everything else treated unlisted as public:
  - Anyone could list `public/` and read every unlisted document's id, title and publish time.
  - Opening one without the key drew its title, version and controls around an empty frame.
  - Any account could read and write its comments, read its whole source through `get_document`, and duplicate it.
  - Any account could edit it through the realtime log when open editing was on.
  - `/view` and the write endpoints confirmed that it existed.

  Now, without the key, it is indistinguishable from an id that does not exist (SPEC §17, [ADR 0012](docs/architecture/adr/0012-unlisted-needs-its-link.md)):
  - `public/` holds public documents only, and can no longer be listed.
  - Unlisted readers get their fields from a new `POST /unlock`.
  - A signed-in link holder gets a link grant, which lets them comment and lapses when the link is rotated.
  - `get_document`, `update_document`, `get_comments` and `reply_to_comment` take an optional `k`, and the CLI accepts the link itself in place of an id (in `bikeshed-now` 0.4.0).
  - Link holders on an unlisted open-editing document edit through the draft endpoints, not the live log.

  **Operator action:** deploy functions, hosting, then rules, and run `scripts/reconcile-visibility.mjs` once, in the order [`docs/operations/overview.md`](docs/operations/overview.md) gives.
- **Only a document's editors may move it.** `/organize` and `move_document` gated a move on open editing. So any account could file someone's open-editing public document into its own folder, which made it a member, with the member list and the reading statistics.
- **Write endpoints answer 404, not 403, to anyone who may not read the document.** The 403 confirmed that a private id existed.

### Added

- **The instructions say what a document may contain.** `/llms.txt`, the publishing skill and `bikeshed --help` (in `bikeshed-now` 0.4.0) now list the formats a deployment takes and what renders, runs and loads in each. An agent had been left to guess, and the natural guesses were wrong. Mermaid, math, footnotes and YAML front matter show as typed. External images and fonts load; they were never blocked, only discouraged. Scripts, handler attributes, `target="_blank"` and forms stay off until a person trusts the document: its owner for everyone, any reader for themselves. The sandbox rows were checked in Chromium against the viewer's iframe attributes, and the Markdown rows against the pinned renderer.
- **`bikeshed update` revises a `.zip` bundle** (in `bikeshed-now` 0.4.0). It sends the archive as bytes to `POST /publish?update=<id>`, which publishes a new version of that document with the archive as its whole bundle. That needs an editor of the document; open editing is not enough (SPEC §2).
- **A publisher can choose a document's address.** `POST /publish` takes `id`, `publish_document` takes an optional `id` (a schema addition), the CLI takes `--id` (in `bikeshed-now` 0.3.0), and the upload dialog has an Address field. It was previously always derived from the title, so two documents with one title could only be told apart by a counter. The id has to be what `slugify` would produce, lowercase letters, digits and inner hyphens up to 60 characters, and anything else is a `400` before a byte is stored (SPEC §4).
- **The terminal client is on npm**, as `bikeshed-now`, providing the `bikeshed` command: `npm i -g bikeshed-now`, or `npx -y bikeshed-now` for one call. It was previously reachable only by cloning this repository, which made every `bikeshed …` line in the agent instructions unfollowable for anyone who had not. Three files, no dependencies. [`docs/operations/publishing-the-cli.md`](docs/operations/publishing-the-cli.md) is the release recipe. The root package is renamed `bikeshed-now-source` so the published name belongs to the thing that is actually published.
- **`bikeshed list --all`** (in `bikeshed-now` 0.2.0) prints every document you can read, following the cursor itself, 50 rows a request. `--json` keeps the shape of a single page, so a script needs no second parser.
- **A publish result says where to read the document.** `publish_document` and `update_document` return `url`, and the CLI's `--json` carries it too. An agent over MCP cannot derive it — the origin is in its client's configuration, which the protocol never shows it — so it had nothing to hand back but an id.
- **Agents can organise a workspace.** Three MCP tools — `list_folders`, `create_folder`, `move_document` — and the CLI commands `folders`, `mkdir` and `mv`. Filing a document was previously something only a person could do, which meant an agent either dropped everything at the root or waited for somebody who was not there.
- **Three packaged skills**, in the Agent Skills convention, served by every deployment at `/skills/` and installable with `bikeshed skills install <dir>`: `bikeshed-publishing`, `bikeshed-feedback`, `bikeshed-folders`. `llms.txt` is the short form every agent reads; a skill is the long form, loaded for the task that needs it. Generated into `app/public/skills/` by the same build step that produces `AGENTS.md` and `llms.txt`, and byte-compared by `check:agents`.
- `functions/test/skills.test.js` holds those documents to the surface they describe: every `bikeshed …` command and every tool name they mention must exist, and — the direction that matters more — every tool and command that exists must be named in `docs/agents/agent-guide.md`. A skill naming an absent command is worse than no skill, because an agent believes it.

- **Documents can carry an optional expiry.** The owner sets a date in Share; after it, the document is read-only and readable only by them. It is **not a deletion date** — this product does not delete documents, so the bytes, versions, annotations and comments all survive and clearing the date restores everything. The interface says that in those words, because "expire" reads as "delete" to most people.

  It is deliberately **not in the security rules**: the workspace `list` rule must stay statically provable from its query (SPEC §5), and a query cannot filter on a field most documents lack without dropping every document that lacks it. So the record stays readable and the content stops being served, which is sufficient because every byte already flows through one function. The consequence is stated rather than discovered: a member still sees the row and its title.

  Two details that are decisions. The public cache window is capped at the time remaining, so an expiry — unlike a revocation — is never served stale. And nothing deletes the `public/{docId}` projection at the moment itself, because there is no scheduler here; it carries the date instead, so an anonymous reader is told rather than shown an empty frame.

- **A shared link unfurls as the document.** `/d/**` is now served by a function, `docShell`, that injects the document's own `<title>`, description, keywords and image into the app shell — read from the uploaded HTML at request time, no parser, no new dependency — for a document that is readable anonymously: public, or unlisted with its link token in the URL. A link pasted into Slack, iMessage or LinkedIn shows the document rather than the product (SPEC §17 "Link previews"). Everything else gets the generic shell, and a private slug and an absent one answer with the same bytes. A document that declares no usable image gets a branded default card.

  Two operational consequences. Deploying it needs **functions and hosting both** — the function, and the `firebase.json` rewrite that routes to it — and `BIKESHED_PUBLIC_ORIGIN` is now load-bearing for every document page, because the shell is fetched from Hosting at runtime ([ADR 0011](docs/architecture/adr/0011-document-page-through-a-function.md)).

### Fixed

- **`bikeshed get` printed a long document's first 200,000 characters as if they were all of it** (fixed in `bikeshed-now` 0.4.0). `get_document` cuts a source at that length, to keep it from filling an agent's context, and sets `truncated`. The CLI ignored the flag and exited 0, so a page with a heavy `<head>` came back with no `<body>`, and an update made from that copy published a version missing the rest. `get` now reads a cut source whole from `/content`, and prints nothing if it cannot. `get_document` puts `truncated` ahead of the source, and its description says where the cut falls (SPEC §19).
- **A reader without an account saw an unlisted bundle without its images.** The viewer carried the link's key as `?k=` on the entry, and a query string belongs to one URL: every image and stylesheet the entry names by relative path was requested without it and answered 404. The key now rides in the content path, `/content/~<k>/<docId>/<versionId>/…`, which every relative reference inherits; `?k=` is still accepted. The slide thumbnails, the print export and the three downloads carry it too, and had the same fault (SPEC §2, §17).
- **A link out of a document replaced it inside the viewer.** A plain link navigated the document's frame to somebody else's page, often a refusal to be framed, and `target="_blank"` did nothing at all, because a sandboxed frame may not open a tab. A link that leaves the version now opens in a new tab from the viewer, and the document stays. A link to a passage, or to another file of the same bundle, behaves as before (SPEC §6).
- **Revising a bundle through a token dropped its images.** `update_document`, and so `bikeshed update` with one file, built the new version from the sent file alone, so every stylesheet and image beside a bundle's entry 404ed from its first revision on. The in-app commit had always laid the edit over the base version's files. Both token paths now go through one `reviseDocument` that does the same: one file replaces the entry at the base version's own path, a `.zip` replaces the bundle, and the format cannot change. A version that already lost its files keeps what it holds, and a one-file update carries forward only that; `bikeshed update` with the whole `.zip` repairs it.
- **`bikeshed update` corrupted a `.zip`** (fixed in `bikeshed-now` 0.4.0). It read the archive as UTF-8 and sent the text through `update_document`, so every byte above `0x7f` became U+FFFD and the deployment answered with adm-zip's `Invalid CEN header`.
- **A damaged `.zip` was a 500.** adm-zip parses the central directory lazily, so an archive that passed its constructor threw from `getEntries()`, outside the guard. It is now refused as `could not read the .zip archive`.
- **Two creates at one id could overwrite each other's bytes.** A new document's files are stored before its record, so two publishes (or duplicates) that picked the same id both wrote to its `v1`, and the loser replaced the winner's bytes, which the version record promises never change, before failing with a `500`. New-document writes are now create-only, and a refused write moves the document to a suffixed id.
- **`bikeshed list --cursor` returned the first page again** (fixed in `bikeshed-now` 0.2.0). The CLI printed the cursor, parsed the flag, and never sent it, so nothing past the newest page was reachable from the terminal. `--limit` and `--cursor` are now in `--help`.
- **The instructions said a token publish was trusted.** It never was: `publishNewDocument` writes `trusted: false` for every path a personal access token can reach, and only the operator script publishes trusted. The guide, the publishing skill, the spec and the threat model now say so, and a test refuses the claim in any agent-facing document. A raw `<script>` in Markdown is sandboxed exactly like one in HTML.
- **The lock, eye and globe on the visibility options were a few pixels wide.** Each icon sat in a flex row beside a sentence, and the flex algorithm took the sentence's width out of the icon — five to eleven pixels of an eighteen-pixel mark. The icon no longer shrinks; the sentence wraps.

- **Setting an expiry crashed the function under the emulator.** One line reached `Timestamp` through `admin.firestore`, whose static namespace the Functions emulator's proxy drops — the same defect `FieldValue` had, in the same file, and invisible to every unit test because it is fine in production. `Timestamp` now comes from `firebase-admin/firestore` too, and `wiring.test.js` pins the shape so a third class cannot go the same way.

- **A reader of a public document who was not a member was never told about its expiry.** The `public/{docId}` projection carries the date for exactly that purpose (SPEC §17: "the reader is told rather than shown an empty frame"), and the viewer never read it — it looked only at the member record. The expiry chip reads whichever record the reader has.

- **"Print or save as PDF" overrode the document's own page layout.** The export appended an `@page` margin rule of its own after the document's styles, and `@page` cascades by order: a deck sized for its slides lost its zero margins and printed every slide across two pages, and every document lost the margin choice in the print dialog, which Chrome ignores once CSS has set one. The rule is gone — the document, or the dialog, decides. The marking stamp now goes first in the body rather than last, because anything after a document's final forced page break opened a blank page carrying nothing but the stamp.

- **Printing a document page printed the app.** Cmd+P produced the header, the toolbar, the comments column and the document clipped to its on-screen box. The shortcut now goes to the same export as "Print or save as PDF" — the document alone, scrubbed and stamped — and it is heard with the focus inside the document, where it usually is. File → Print, which no event can redirect, prints the page with the chrome hidden and the frame opened to the document's full height so it paginates, and puts the reader back where they were afterwards. That path carries no stamp; nor does the content URL the same reader can already open.

- **A banner pushed the document to the bottom of the page.** The viewer grid had one row for the toolbar and one for the document, so whenever a banner appeared — a newer version, an expiry, a conflict — it took the document's row, stretched to the whole height with its bottom border as a stray rule across the page, and left the frame a 150px strip underneath. The grid now has a row for the banners, empty and free when there are none, and the document is pinned to the last row rather than placed by its position among its siblings.

- **Publishing a version announced it to the person who published it.** The "newer version" banner fired on every change of the current version, including your own commit, and offered "Open v4 / Stay here" over a frame already showing v4 — the same for any reader with no version pinned, whose frame already follows. It now appears only when the viewer is showing an older version, and clears by itself once that reader opens the new one.

- **Selecting text on a click-driven deck advanced the slide.** A drag that selects a passage ends in a `click`, and a deck whose own script advances on click — the common hand-made shape — took it, hiding the very slide the reader was about to comment on. Clicking a highlight did the same: the thread opened in the panel while the deck moved off it. Both clicks are now stopped before the document's own scripts see them — a capture-phase listener on the frame window for the selection, the highlight's own listener for the mark — and only those. The selection test is what the gesture did, not whether text is selected: a click that dismisses a selection, or one made while a selection sits stranded on a slide the keys moved off, is an ordinary click and the deck gets it as before. It is propagation that is stopped, never the default action, so a link still navigates (SPEC §6).

- **The slide rail had no layout container, so it stacked on top of the document.** `.doc-frame-wrap` was a plain block, and the rail was rendered as a normal-flow sibling of a full-width iframe — so above 860px the rail sat above the document, grew to the height of every thumbnail it held (nothing bounded it, so its own `overflow-y` never engaged), and pushed the frame out of view. Below 860px the rail is `position: fixed`, which is why only wide windows were affected and why the mobile drawer looked fine. The wrapper is now a grid whose rail track is `auto`, so it collapses to nothing when there is no rail rather than stranding an empty band — the failure `.viewer-body` already carries a comment about.

- **Slide thumbnails were rendered without the CSS that shapes them.** A preview emitted the slide alone as the only child of `<body>`, discarding every ancestor its stylesheet is written against — a deck that gets its width from a container rule rendered full-bleed, and one built as `<svg><foreignObject><section>` lost its layout entirely. The box was still sized from the live, correctly-styled frame, so the contents filled a fraction of it and the rest was the reported whitespace. Previews now reproduce the ancestor chain, and `html` and `body` keep every attribute rather than only `class` — `dir="rtl"` alone flips a deck.

- **Previews flattened the slide they were previewing.** The override forced `position: static`, `inset: auto` and `margin: 0`, which turns `position:absolute; inset:0; display:grid; place-items:center` into shrink-wrapped content in the top-left corner. Only visibility is forced now; `display` and `transform` move only where the live document shows that is what hides the slide, and the layout properties are never touched.

- **Every thumbnail was a different height.** Each was measured from its own slide and clamped, so the rail was a ragged column and the overview left a band of dead space under every short card — a grid row is as tall as its tallest item. All previews in a deck are now laid out at one size, the reader's own frame viewport, which also means a deck that re-flows at a breakpoint is previewed at the width it is being read at.

- **The thumbnail width was declared twice, in two languages, and disagreed.** The rail's CSS left a 131px content box against a hardcoded 132, and the overview's cards were pinned to 236px inside `minmax(236px, 1fr)` columns that are wider, leaving dead space beside each one. CSS is now the only owner and the thumbnail measures its own box.

- **The slide navigator appeared for anything with two sections.** It is now shown only for a document whose slides measure about one viewport tall — the signal the arrow keys already used. A long article no longer gets a rail of illegible prose thumbnails, each of which cost a function invocation. The measurement is latched per load, because opening the rail narrows the frame and an unlatched answer makes the viewer oscillate.

- **The rail did not follow the reader**, so on a long deck the highlight walked off the bottom and stayed there; and a slide dragged in edit mode gave no indication of where it would land, though the rail had styled a drop target since it was written and nothing ever set it.

- **The overview took focus to the first slide, not the current one.** `querySelector('[aria-current="true"], button')` returns the first element matching *either* in tree order, which is always card one.

- **The tour rendered blank when its scripts were blocked.** Its fifteen sections started at `opacity: 0` and were revealed by a class the inline script adds on scroll, so with scripts blocked none of them ever appeared — measured in a sandboxed frame, 0 of 15 were visible. That is the state the file is most often read in, and it is the sample that exists to demonstrate the trust prompt, so it was demonstrating the bug instead. Its own header comment claimed the opposite. The fade is now opted into by a class the script adds once it knows it can finish the job: 15 of 15 visible.

- **Leaving fullscreen left the app in presentation mode.** Nothing listened for `fullscreenchange`, and neither Escape nor F11 clicks the Exit button, so the header, toolbar, banners and comments panel all stayed hidden with a 35%-opacity button as the only way back.

- **The trust banner promised content to readers looking at nothing.** A deck that generates its slides at runtime ships an empty container, so "parts of it may look empty" described a page that was entirely empty. The viewer now tells those two states apart and says which one it is.

- **The functions, cli and rules suites never ran in CI.** Their scripts passed a quoted glob to `node --test`, which means node expands it rather than the shell — and node only learned to do that after 20. Development happens on node 22, where it works; CI pins node 20, where `node --test` reported `Could not find .../test/**/*.test.js` and exited non-zero having run nothing. The globs are now unquoted and single-level, which the shell expands on every version. Confirmed against node 20.19.3: 157 functions tests and 19 cli tests, where the old form found none.

- **The app suite asserted against whatever configuration a machine happened to have.** Vitest loads `app/.env.local`, which is gitignored, so the suite passed on a developer machine that had copied it and failed on a fresh clone that had not: `firebase.ts` calls `initializeApp` at module scope, throws `auth/invalid-api-key` without a key, and took `analytics`, `Landing` and `viewer/invariant` down with it at import time. The test environment is now pinned to the `app/.env.example` values in `vite.config.ts`, so the suite is hermetic either way. 259 tests pass with the file present and absent alike.

- **Contact addresses now point at the project rather than at a person.** `SECURITY.md` and `CODE_OF_CONDUCT.md` both named a personal domain; both now say `info@bikeshed.now`. The permission address in `NOTICE` is deliberately unchanged — it belongs to a third party, and redirecting it would misdirect the request it exists to receive.

### Changed

- **The `bikeshed-now` README names bikeshed.now** (in `bikeshed-now` 0.4.1). Its examples showed `https://<deployment>`, a placeholder that means something in a deployment's own `/llms.txt` and nothing on npm, where the client's default deployment is the one a reader can actually use. It now shows `https://bikeshed.now`, and says once that a self-hosted deployment takes its place.
- **A taken id gets a random suffix, not a count.** A second document titled `01-platform` now lands at `01-platform-k3x9qz`, say, rather than `01-platform-2`. A count told the publisher how many documents held the name and made the next id guessable. Existing ids keep their addresses. The publisher still learns that the id was taken; the threat model says why that is accepted.
- **`/llms.txt` and `/skills/**` name the deployment serving them.** They carried the literal `https://<deployment>` in seven places, so an agent that had just fetched the instructions from a live deployment was told to POST to a placeholder — and a skill, which is written into `.claude/skills/` and read days later with no origin in sight, could not work the address out even in principle. The app build now substitutes the real origin into `app/dist`, from `BIKESHED_PUBLIC_ORIGIN` or `config/deploy.json`'s `domain`, which is the first thing that has ever read that key. The guide also says which deployment it is in its own first line, and its command-line stanza is copy-pasteable.

  The tracked copies keep the placeholder, so `check:agents` stays a byte comparison and no deployment binding enters the tree — which matters because `check-secrets.sh` matches by shape and a custom domain has none. A `<deployment>` that survives the substitution fails the build, and the hosting `predeploy` refuses to deploy an `app/dist` that was never stamped.

- **Share and "Who can see it" are one dialog.** They were two, behind two entries of the same menu, asking one question — who gets this — from two places, and the second was found only by reading the overflow menu. "Share" now holds the people and teams first, then the three visibility levels side by side, the link, open editing and the expiry under its own rule. The count in the footer widens with the level ("2 people, and anyone with the link"). Folders keep the people-only dialog, having no visibility or expiry. Every visibility change still sends the whole triple, so ticking one box never clears another.

- **An expiry is a chip beside the version, not a banner above the document.** The banner appeared for every future date, so a document set to expire next year gave up a row of the document area for eleven months. The chip sits on the toolbar next to the version badge — the same one the workspace card shows — escalates in wording and colour through the last week and past the date, explains itself on hover or on tap (nothing is deleted; who can open it; who can restore it), and for the owner opens the place the date is changed. Nothing about an expiry takes a row from the document any more.

- **A document with nothing to say opens without the comments panel.** The panel was open on every document: a 340px column reading "0 open" and asking the reader to select a passage. It now starts collapsed and opens on its own only when the version's first annotation snapshot holds an unresolved thread — resolved ones are hidden until asked for, so a version whose every thread is dealt with reads as done. The reader's own toggle still wins over the default in either direction, a comment landing later does not reopen a panel they closed, and starting a comment opens it as before.

- **An HTML upload's default title is its own `<title>`.** When no title is given, the workspace title — and so the slug of a new document — comes from the document's `<title>` rather than the file name. The upload dialog no longer prefills the file name as a title, so a browser upload follows the document's title exactly as CLI and MCP uploads already did; a typed title still wins, and existing documents keep the titles they have.

- **A deck can be moved through.** The slide navigator was edit-mode only, so a reader opening a long deck got one very long scroll and no way around it. It is now available while reading too, behind a toolbar toggle, alongside arrow-key paging and an overview of every slide at once. Its thumbnails are the slides themselves rather than an index and a title: each is the slide rendered into a separate document, scaled down, sandboxed without `allow-scripts` even when the document is trusted, and mounted only when scrolled into view — one deck in the sample set has 48 slides and every preview is an iframe.

  What counts as a slide now lives in one place (`app/src/viewer/deck.ts`) and is decided by an ordered list of rules rather than a selector. Measured against real decks, `body > section[id]` — the old selector — matched none of them, including the repo's own tour, whose sections sit inside `div.deck`. So the navigator had never appeared for the one sample built to be navigated. Paging is gated on measurement rather than markup: on a document whose sections are taller than the viewport, taking the arrow keys would leave the reader unable to scroll within a section.

- **The brand guard is now `scripts/check-secrets.sh`, and matches only by shape.** It used to be driven by `scripts/forbidden-terms.txt`, a committed list of literal strings that must never appear. A list like that has to be in the tree to be useful, so committing it published the very words it existed to suppress — it was its own first leak — and it could never catch anything nobody had thought to add. The four tiers that read it are gone. The five that remain never needed a list of names: deployment bindings by shape, absolute local paths, attribution trailers, the tracked-binary allowlist, and a new credential tier covering `sk-`, GitHub and Slack tokens, AWS key ids, private-key blocks, service-account JSON, and any tracked dotenv or key file. `npm run check:brand` is now `npm run check:secrets`, and the guard prints `check-secrets: clean`.
- **Git history was rewritten once, before first publication.** The old guard carried the suppressed company name in a comment example, sanitised in the working tree but still present in five historical commits, where no tier could see it — the history tier reads commit metadata, never historical file content. Every commit id therefore changed. Nothing had been published at the time, so no clone needed reconciling.
- **`npm --prefix app run coverage` now runs in CI.** The step was named "App tests and coverage" and the verification table promised ≥90%, but the command behind both was `vitest run` with no `--coverage`, so the thresholds in `app/vite.config.ts` had never once been enforced.
- **`firebase` is a declared root devDependency.** `rules-tests/` imports it and had been resolving it as an auto-installed peer of `@firebase/rules-unit-testing`, which breaks under `--legacy-peer-deps`.
- **`move_document` is an access operation, not a filing one.** A document's members are its own grants unioned with its folder's, so moving it between folders changes who can read it. It requires `canEdit` on the document and `canEditFolder` on the destination, and goes through `persistDocMembership` so the presence mirror and the public projection move with it. Both the guide and the folders skill say so in those words.
- One resolver now authorizes every "put this inside that folder" in the system. `createDoc`, `createFolder`, both halves of `organize` and the MCP publish tool each had their own copy of the same four steps, with three different refusal messages for the same refusal — and one of them checked `editorMembers` by hand rather than calling `canEditFolder`, which agreed only by accident.
- The MCP surface is **nine tools**, not six. Tool schemas are public API (see above), so this is additive: nothing existing changed shape.

- **Several people can now edit one document at the same time.** Document state is a Yjs CRDT bound to the DOM without a schema, so edits merge and every copy converges ([ADR 0010](docs/architecture/adr/0010-crdt-for-shared-document-state.md)). Hand-authored HTML still round-trips byte-identical; that property is the contract, and the sample bundles are the fixtures that hold it.
- **The single-holder edit lock is withdrawn**, along with observe mode, "Ask to edit", the hand-off and the idle release. SPEC §6b and §16 are rewritten: both said there was no CRDT, and both were normative.
- `draft.editSessions` is **withdrawn**. It recorded lock hand-offs, and there are none; a version no longer answers "who wrote which part of it".
- The `app/` runtime dependency budget rises from **7 to 8** (`yjs`, MIT).
- RTDB gains `editAccess`, a second mirror of `editorMembers`. Shared document state is gated on "may edit" rather than on "may read" — gating it on the presence mirror would let a read-only member push content into an editor's browser.

## 0.1.0 — 2026-09-17

First release. Everything below is new, so this entry says what the thing *is* rather than what changed.

### The product

Publish a self-contained HTML bundle or a Markdown file, share it with named people, teams or the public, and collect threaded comments **anchored to the exact passage they are about**. Documents are immutable versions. Agents publish and read feedback through the same interface people do, and are visibly marked as agents.

- **Anchored feedback.** W3C-style text-quote anchoring with a position fallback, scoped to the nearest `id`-bearing ancestor so a comment survives an edit somewhere else in the document. Rehydration opens every collapsed `<details>` ancestor a highlight is hiding behind.
- **It edits the document you wrote.** `execCommand` on the authored DOM, not a normalized schema, so a deck with inline SVG and a scroll observer survives a round trip ([ADR 0007](docs/architecture/adr/0007-execcommand-over-schema-editor.md)).
- **Markdown as a first-class source format**, compiled to an HTML bundle server-side once per version, with a restricted editor palette whose unsupported controls are disabled with a reason rather than hidden ([ADR 0003](docs/architecture/adr/0003-server-side-markdown.md)).
- **Idempotent publishing.** Identical bytes mint no version, by content hash.
- **Three visibility levels** — private, unlisted by token, public — served through a projection that carries no member list, never by opening the bucket.
- **Collaborative presence**: peer cursors, selections and reading positions, with a single-holder edit lock and observe mode instead of a merge engine. (Superseded in Unreleased: edits now merge.)
- **Teams**, expanded server-side into the flat membership arrays so the one provable workspace query is unchanged ([ADR 0006](docs/architecture/adr/0006-denormalized-members.md)).
- **An agent surface**: personal access tokens, six MCP tools, a `bikeshed` CLI, and `docs/agents/agent-guide.md` mirrored to `/llms.txt` with CI asserting they match.
- **Provenance on everything.** Identity and channel are derived from the credential, never claimed; `client` and `agent` are self-reported and labelled as such. Automated reads count into `stats.apiReads`, never into human reading time.
- **Export marking** locked against twenty-five CSS hiding vectors, with the text per document rather than hardcoded.

### Security posture

- Any verified account may sign in; an optional domain allowlist is generated into all four enforcement layers from one file ([ADR 0005](docs/architecture/adr/0005-generated-rules.md)).
- The bucket is private with public-access prevention. One function is the only path bytes take to a browser.
- Read-only byte paths answer **404** for forbidden and absent alike, so a signed-in stranger cannot enumerate the slug space.
- Untrusted documents render script-sandboxed, with two trust scopes — global (owner) and personal (self) — that never collapse into one ([ADR 0002](docs/architecture/adr/0002-two-scope-trust.md)).
- Presence reads are gated by a server-maintained mirror, so a live selection stream is never readable by a non-member.
- Anonymous is read-only everywhere. `publicEdit` widens *who may edit* to any verified account, never to anyone.

### Verification

344 tests: 135 functions, 151 app and 11 CLI, plus 47 rules cases against the emulators. Coverage on the annotation, export, workspace, brand and stats modules is 93% of lines. Five guards run in CI — brand purity including git history and binary assets, SPDX headers, what each sample demonstrates, dependency licences, and byte-comparison of every generated artifact.

`docs/development/verification.md` is the emulator walkthrough for the integration properties no unit test reaches. Writing it found four real defects, each fixed in its own commit.

### Known limits, stated rather than discovered

- A membership change fans out one write per affected document. Bounded and batched; fine for a small team, and named in `docs/architecture/overview.md` so nobody is surprised at ten thousand documents.
- Making a public document private again takes up to five minutes to propagate through the CDN. That is the price of caching public content at all.
- `~~strikethrough~~` round-trips as `~strikethrough~`. GFM accepts both and it is stable thereafter; it is the one lossy Markdown normalization.
- Presence needs a Realtime Database and email needs a Resend key. Without either, both degrade to clean no-ops — which is the path CI exercises.
- The MCP server is hand-written rather than built on the SDK, which requires `zod` as a peer ([ADR 0009](docs/architecture/adr/0009-hand-written-mcp.md)). Protocol changes are ours to follow, and a test speaks the wire format to catch them.
