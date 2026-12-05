# 0055 — A shared document can be filed in its readers' folders

**Status** Accepted · Amended 2026-12-04, before release (a listing that gives a synced folder's people access sends the document to GitHub, once) · **Spec** §2, §4, §13, §17, §18, §19, §27 · **Amends** [0017](0017-agent-management-with-owner-permissions.md), [0039](0039-the-viewer-has-an-explorer.md), [0040](0040-a-person-is-shown-by-a-short-name.md)

## Context

A document has one folder, its home, and only its owner moves it, because filing it shares it with that folder's people and lets the folder's link and public level reach it (0.32.0). So a document somebody shared with you sat at the root of your Documents, apart from the work it belonged with, and you could not put it anywhere. Its owner, meanwhile, had filed it where they wanted it, and must not find it moved.

Nor could anyone but its owner see who had access, or who owned it. Every member's browser already held the record, and the rules let members read it whole, but the Share dialog opened only for the owner, and the viewer put Fork in its place for everyone else. A reader could not tell whom to ask, and an editor could not bring in the colleague who needed it.

## Decision

**A document is listed in more than one folder: its home, and one placement per person who filed it.** `placements: [{ folderId, byUid, at }]` and `placedIn: [folderId]` sit on the document beside `folderId`. Anyone it is shared with by name, through a team or through a folder (`isMember`) files it in a folder they can edit, of its own space and never a built-in one. For anyone but its owner, Move sets, moves or takes out their own placement, and its home stays where its owner keeps it. Each person has one placement and each folder holds one, so "it is in that folder already" names who put it there. At most 200 placements, of which at most 20 give access, because each grant is a read in every recompute and adds that folder's people to a record capped at 1 MiB.

**A placement gives that folder's people access only as a sharer could.** The grant is a principal `folder:{id}` in one of the four grant lists, and each person in the folder gets the lower of their role there and that grant's role. Only an editor or approver may set a role, while its owner allows re-sharing, and never above their own. Anyone else's placement lists the document and gives nobody anything. The role is chosen by filing, never added in Share, where its owner and sharers change or remove it like any grant; removing it keeps the listing. A folder in the Trash gives nothing until it is restored, and one deleted forever is taken out of every listing and grant.

**A placement never carries a folder's link or public level.** Reach and the public projection read the home folder alone (`folderOfDoc` reads `folderId`), so filing a private document into a public folder leaves it private. Nobody is emailed, as filing never emailed anyone.

*Amended 2026-12-04, before release, by decision: a listing syncs as far as it shares.* A document somebody else filed in a folder kept in step with GitHub ([ADR 0054](0054-a-folder-can-be-kept-in-step-with-github.md), SPEC §27) goes to that repository only when their listing gave the folder's people access, through a `folder:` grant, and to a public or internal repository only while the document is public itself, by its own level or its home folder's reach, and never once past its date: a listing never carries a folder's link or public level, so it cannot make a document public on GitHub either. A document has one copy there, through its home when its home is in a synced tree, and otherwise through its oldest such listing, which its marker names as `via`; filing it again with another role keeps the listing's age, so the copy stays where it is. GitHub never gets past Bikeshed's permissions: GitHub's edits to it come in only while the folder's owner can edit it, a rename where it is on the same terms, and a move on GitHub moves the listing only when the folder's owner made it, and otherwise waits. A deletion on GitHub takes it out of that folder, never into the Trash and never moving its home, and the breaker counts it as it counts the Trash. A commit about it names only the person who added it, never its owner. Share says which listing sends it, and that removing that listing removes it from the repository, whose history keeps it.

**What a move would do is said before it is done.** `dryRun` on the same operation (`POST /organize`, `move_document`) answers who would gain and who would lose access, from the same computation the write uses, so the preview cannot disagree with it. The browser cannot work it out alone: teams and folders the mover cannot read decide it. Into a folder of a synced tree the browser's dry run, never an agent's, also answers what goes to GitHub, for the same reason: whether another folder stays where the document syncs from (`github.through`: its home, or an older listing that gives access, which the mover may not see), and otherwise whether that folder's repository would withhold it (`github.withheld`), by the rule the send holds it by, which the home folder's reach decides, a folder the mover often cannot read.

**Everyone it is shared with sees who has access, and its editors and approvers share it** (amends 0017). `GET /access` and `get_document_access` answer every member with the owner, every grant, the folders it is filed in and by whom, and what the caller may change (`may`). Its owner changes any grant. Its editors and approvers change any grant but the owner's, at or below their own role, unless its owner turns `reshare` off; absent means on, so no record needed rewriting. A link holder and an open editor see nothing, having been given nothing by name. Who can see it in general, its link, expiry, open editing and the switch itself stay its owner's. Removing a sharer keeps what they gave.

**One rule for a space's root** (amends 0039). A document is listed in a folder when that folder is its home or holds its placement, and at the root of its space when no folder the reader can open holds it, on the Documents page and in the explorer alike. The wordmark goes where it is listed.

**A person's address stays beside their name** (amends 0040). In Share the address is the identity being given access, so a name sits beside it and never replaces it.

## Consequences

- A document can appear in several folders, each listing marked "Added by" whoever filed it there. Its breadcrumb and wordmark follow its home when the reader can open it, and their own placement otherwise.
- A folder's people can read a document filed there without its owner having named them. The owner sees every placement in Share and every change in Activity (`doc.placed`), and can remove any of them; the re-sharing switch turns new ones that give access off.
- Recomputing a folder's membership now also recomputes the documents placed there with a grant, found the way a team's grants are (`findGrantsForFolder`).
- The ESM and CommonJS membership twins both read `folder:` grants, held together by a golden file (`folder-grant-vectors.json`), and the server's and the app's share caps by another (`share-caps.json`).
- A placed document is not filed in a synced folder, so it does not sync to GitHub. *Amended 2026-12-04:* it does, as far as its listing shares it (above).

## What would change this

- People expecting a placement to follow the folder's link: if a public folder's readers are told they can read everything in it and then cannot read a document placed there, the folder page must say which listings are not public, or placements stop being listed there for readers without access.
- Placements outgrowing the record: a document near 200 placements, or 20 that grant, in ordinary use means the listing belongs in a collection of its own, as a folder's membership does not.
- Owners turning re-sharing off by default: if most owners switch it off, the default is wrong, and it should start off for new documents.
