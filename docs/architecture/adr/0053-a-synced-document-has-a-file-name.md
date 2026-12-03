# 0053 — A synced document has a file name, and nothing else renames it

**Status** Accepted · Amended 2026-12-02, before release (the machinery exists from stage 3b; how a name is seeded, as built) · **Spec** §4, §27 · **Amends** [0048](0048-a-documents-address-can-change-its-id-cannot.md)'s account of what an address affects

## Context

A document has two names today. Its title is how it reads, and its address (`/d/{slug}`) is its link, which its owner can change at any time and which a fork gets made from its own title (ADR 0048). Neither is a file name, because nothing outside Bikeshed ever needed one: the page is stored as `index.md` or `index.html`, whatever the document is called.

A folder kept in step with a GitHub repository needs a third kind of name, because a repository is made of files. `handbook/onboarding.md` has to stay `handbook/onboarding.md` on both sides, or every sync is a rename, every rename is a diff in somebody's pull request, and every relative link between pages breaks the moment either side tidies its titles. The obvious shortcuts are both wrong. Deriving the file name from the title makes a retitle a rename, which on GitHub is a deleted file and a new one, with the history cut in two. Deriving it from the address does the same for an address change, and an address can also be changed to anything free on the platform, which says nothing about what the file is.

It also had to be decided before anything syncs, because a document's name in its folder is the one thing both sides write and neither may overwrite by accident.

## Decision

A document inside a synced tree has one **file name**, the same in Bikeshed and on GitHub, stored as `docs/{docId}.fileName` and written only by the server. A folder's name is its directory's name, exactly. The nine rules that make that hold:

1. **Only an explicit rename changes a name,** made on either side, and it travels to the other. A title change, an address change, a version, a restyle, a move (which changes the directory and not the name) and the sync itself never rename anything.
2. **A name from GitHub is kept exactly,** its case and extension included.
3. **A Bikeshed item gets its name once,** when it first enters a synced tree. It is taken from its title: portable, lower-case kebab-case, letters of every script kept, the extension from the document's format. A collision takes `-2`, and a folder's README takes `README.md`.
4. **A folder's README is its document named `README.md`,** in any case and with `.markdown` too. There is no flag for it, there is at most one, and `folders/{id}.readme` is a pointer the server keeps, never a second source.
5. **A name is unique within its folder,** across files, bundle directories and subfolders, ignoring case. A rename or move that collides is refused, naming the other item.
6. **A name inside a synced tree is portable.** Not allowed: `/ \ : * ? " < > |`, control characters, a leading dot, a trailing dot or space, a Windows-reserved stem, or more than 255 bytes; and the extension must match the format. Bikeshed refuses such a name when it is typed. A name that arrives from GitHub is kept, and connecting lists the folder names that are not portable and waits until somebody fixes them.
7. **A rename is metadata.** It mints no version, waits for nothing, leaves trust alone, and is logged as a new `file.renamed` event. How a version stores its page stays internal.
8. **Inside a bundle's directory,** the inner paths are the version's own paths, on both sides.
9. **An address that arrives from GitHub is seeded from the title,** never from "README", and can change afterwards with no effect on GitHub.

The rest of ADR 0048 stands: the docId is the key, an address resolves through the registry, and a change of address redirects nothing. What this adds to its account of what an address affects is a limit: an address change touches links, the registry and what is copied or sent out, and never a file name, a path in a repository or a commit. A rename of the file does not touch the address either.

*Amended 2026-12-02, before release:* the machinery exists from stage 3b, when sending to GitHub was built (SPEC §27 "Sending"). `docs/{docId}.fileName` is written by the first pass that finds the document live in a connected tree, whether or not anything of it can then be sent, in a transaction on its folder that reads the folder's subfolders and the other documents' names, and never moves `updatedAt`. Rule 3 is seeded as follows. What nobody can see goes first: a code point that draws nothing, an enclosing mark, and a combining mark with no letter or number to sit on. Then the title is lower-cased, letters, numbers and the marks on them are kept, of every script, and every other run is one hyphen, none at either end. The stem is cut by what a reader takes for one character, at 100 of them and 200 bytes, and is `untitled` when nothing is left. A document gets `.md` or `.html` by its format, and a template or a design no extension, since it is always a directory. Only a Markdown document titled `README`, in any case and with or without `.md`, takes `README.md`. A stem Windows keeps for itself, by Microsoft's current list, which adds COM0, LPT0, COM¹ to COM³, LPT¹ to LPT³, CONIN$ and CONOUT$, takes a suffix as a collision does. A collision is a subfolder's name, another document's name, or either's form without its extension, ignoring case, so a document yields to a folder. Rule 5 holds on the request path inside a synced tree for folders, and for a document that has a name moving into a marked folder; an item restored from the Trash is not checked, and sending refuses a document whose path then clashes. Rule 6 holds for folder names, typed or brought in by a move, and connecting refuses a tree holding a folder name that isn't portable, or two beside each other that share a name in any case, listing up to ten. Rule 8 is how a version's files are laid out, and a version's file whose path a clone could not hold is left out, named, never renamed. Not built yet: a rename made on either side (rules 1 and 7), names that arrive from GitHub (rules 2 and 9), and the README pointer (rule 4).

## Consequences

- A repository's history reads as the history of its files. A retitled page, a page given a better link and a page moved to another folder are each one thing, not a delete and an add.
- A document in a synced tree has three names, and a reader can see two of them differ. That is accepted: the title is for people, the address for links, the file name for the repository, and they change for different reasons and on different days.
- A rename made on both sides at once is a conflict, not a merge, and Bikeshed's name wins (SPEC §27 says how, when the reconcile exists).
- Names that arrive from GitHub and are not portable are kept, so a repository written on a Mac can hold a file Windows cannot check out. Bikeshed does not fix what it did not write; it says so, and refuses only to write such a name itself.
- A document that leaves a synced tree keeps its name, stored and unused, so moving it back needs no new one. Disconnecting does the same for everything.
- Unique ignoring case stops two files being one on a case-insensitive disk, at the price of refusing a pair GitHub itself allows. Such a pair is listed at connect and left for somebody to settle.

## What would change this

If people routinely want a title change to rename the file, because the two drift apart in practice and the drift is read as a bug, offer the rename as one explicit step beside the title rather than make it automatic: an automatic one reintroduces the delete-and-add this exists to avoid. If a deployment's names keep failing the portability rules from GitHub's side, loosen rule 6 to what GitHub itself accepts and let the platform that cannot check them out be told so.
