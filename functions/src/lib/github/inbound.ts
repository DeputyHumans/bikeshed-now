// SPDX-License-Identifier: Apache-2.0
// What a push changed in documents Bikeshed already syncs, decided from both sides and the record between them (SPEC §27).

import { isLeftOut, safeBundleRelPath } from "../bundle";
import { PathIndex, SortedPaths } from "./directories";
import { DESIGN_WRITTEN, directoryOf } from "./layout";
import { nameKey } from "./names";

/**
 * Ingest's plan compares the same three states the send's plan does, from
 * the other side: what GitHub holds now, what each record last agreed, and
 * what Bikeshed holds now. It is pure, like `outbound.ts`: no read, no clock,
 * the same answer however its paths are spelled or its input ordered.
 *
 * Only a document with a record is decided here, and only when GitHub has
 * changed it. Where GitHub has it is the first question: at its recorded
 * place, or renamed. A rename is one compare names (`renames`) once nothing
 * is left at its own place, or the place its record keeps (`moved`) while
 * that place holds its files, whatever compare says now. Once its files have
 * left that place for its recorded one, the recorded place is where it is,
 * and the rename is over. A directory document is renamed only when its page
 * is among its renamed files, all of them to one new directory. A rename
 * lands within the mapping its record is in, or in another mapping of this
 * pass that the same person owns, who could make that move by hand: there it
 * is followed as within one, and its record becomes that mapping's (ruling
 * R85). One that mapping's compare names is a rename too, since each mapping
 * compares from its own base, but a place within its own mapping comes first
 * (ruling 4b-R59). One into a mapping of the same owner that takes no
 * changes this pass (`resting`), whose part of the branch isn't read, waits
 * for it, held `folder-paused`, its record keeping GitHub's place, and
 * follows from there once that mapping takes changes (ruling 5a-R12). The
 * other way round, a record of a resting mapping whose files GitHub moved
 * into a served one of the same owner is claimed there, never new there, and
 * that mapping remembers where (`parked`), which the record follows from once
 * its own mapping is served; a mapping paused `path-gone` this pass (`gone`)
 * is planned only to follow such a move, every other record of it left as it
 * is (ruling 5a-R15). No
 * rename lands in another owner's mapping, on a folder's directory, nor at,
 * inside or around a path another record names: such a place is read as no
 * rename at all, so a deletion stays one, behind the breaker, and a file in
 * another owner's mapping is new there.
 *
 * - **At its place, in place**: when Bikeshed has changed it too (a newer
 *   version, a saved draft, the Trash, or a pull request of Bikeshed's open
 *   for it, whose merge GitHub's change is left to), it is left to the send, which
 *   holds it `changed-on-github` or finds the two already agree; but a file
 *   GitHub added to a directory document that has a draft, which the send,
 *   weighing only what a record names, would never see, holds it
 *   `changed-on-github` here. Otherwise a
 *   revise with exactly the files that differ and the recorded files that are
 *   gone. A directory document whose page is gone while other files remain is
 *   held `page-gone-on-github`, and one whose recorded file became a link or a
 *   submodule `link-on-github`.
 * - **Renamed**: renamed if only its name changed, moved otherwise, and
 *   revised too if its files changed on the way. It waits instead, keeping
 *   GitHub's place as `moved`, while there is a reason: `changed-on-github`
 *   while Bikeshed has changed it, or has moved it somewhere else since (one
 *   moved to the same place on both sides only takes GitHub's edit, if any),
 *   and `moved-on-github`, moved to another directory, unless it is the
 *   mapping owner's own at home or a listing they made of somebody else's:
 *   renamed where it is, its name is anybody's who can edit it, which the
 *   rename judges as the mapping's owner, holding it `no-access` when they
 *   can't. One a pass already took
 *   to the place its record keeps, `moved`, before its record caught up, is
 *   where GitHub had it, never moved by Bikeshed: GitHub's next rename is
 *   followed from there. When GitHub has it somewhere else again, its record
 *   keeps that place beside GitHub's new one (`followed`), so while it waits,
 *   or once a move there is refused, the place the pass took it to still
 *   reads as GitHub's, never as Bikeshed's move (ruling R93). One GitHub
 *   moved to where Bikeshed has it already only takes GitHub's edit, if any,
 *   and its record keeps GitHub's place as `moved` (`metAt`) until the send
 *   agrees it there: a loop that can't, its folder paused by the breaker in
 *   the same loop, or a send that dies, would otherwise leave GitHub's next
 *   rename to a compare that no longer starts before the first.
 * - **Gone, and not renamed**: the Trash, which counts towards the mapping's
 *   breaker, or for someone else's document `removed-on-github`, which
 *   doesn't: only its owner can put it in the Trash. One Bikeshed has changed
 *   too is left to the send.
 * - **Its pull request merged or closed** (`settling`, call 6): GitHub's copy
 *   becomes the document's, weighed against the copy the pull request last
 *   carried rather than the record, Bikeshed's side read as unchanged since,
 *   so even a copy equal to what the record agrees comes in. Where the pull
 *   request carried it, GitHub's copy there is revised onto the version it
 *   carried, the page a draft was laid over always taken; elsewhere it is
 *   decided as above, renamed or put in the Trash, a directory whose page
 *   GitHub moved to the place its record keeps (`moved`) decided there, what
 *   the merge left of it where it was coming with it, never held as a page
 *   gone where it was. One Bikeshed changed since it was carried, carried
 *   further after GitHub closed it or that GitHub can't say wasn't, or a
 *   merged one GitHub has no more or won't show (`stale`), no longer live,
 *   or never sent whose file GitHub moved away, is let go of instead
 *   (`letGo`), nothing in Bikeshed dropped. Let go of as
 *   stale, what the pull request left on GitHub where it has the document
 *   becomes its record's GitHub side (`left`): merged, the files it carried
 *   there, and closed by a person, a never-sent document's file it was taken
 *   by, which its close keeps. At the record's own place, or for a record
 *   naming no file, each joins it agreeing nothing (`UNAGREED`); elsewhere
 *   the record keeps that place as GitHub's (`moved`). So nothing it left is
 *   new, in the document's way, or written beside, and the document, changed
 *   on both sides, is the send's to weigh as any such document is: in a new
 *   pull request, or waiting where such a document waits.
 * - **Never sent, its record naming what a pull request left**: agreeing
 *   nothing, GitHub's side of a document changed on both sides. Removed
 *   whole, it waits as any document removed there while changed here does
 *   (ruling 5a-R19), never sent again at its place (ruling 6a-R11). Renamed
 *   or moved, it is the document's file renamed or moved on GitHub, followed
 *   under the rename rules, its record naming GitHub's place once Bikeshed
 *   has it there (`reclaimed`), and otherwise waiting, keeping GitHub's place
 *   (ruling 6a-R12): Bikeshed never moves GitHub's file back.
 * - **Never sent, its pull request open**: a record of the pull request's
 *   alone names no file, but the file it is taken by is the document's claim
 *   while it is open. GitHub's rename of that file is followed as a claim
 *   only, its record keeping GitHub's place (`moved`), so the file is never
 *   new beside the document. The claim goes with the pull request.
 *
 * A record whose document left its tree, listed in no folder of it any more
 * (moved out, taken out of its folder, or syncing from another tree now), is
 * no longer decided as if it were there: nothing of GitHub's comes home for
 * it, and it is never put in the Trash or moved. Only where GitHub has it is
 * found, by the place its record keeps or a rename compare names once nothing
 * is left at its own place, all its renamed files to one place, which its
 * record then keeps as `moved` (`leftAt`), so the send removes its files
 * there too (ruling R64). But one a pass took into another mapping of the
 * same owner, following GitHub, that stopped before its record became that
 * mapping's, is where GitHub had it, at the place its record keeps: its record
 * becomes that mapping's first (`rehome`), and it is decided there, so
 * GitHub's edit that came with the move comes in, and a hold holds it (ruling
 * R85). And one whose record keeps a place in a mapping that takes no changes
 * this pass waits exactly as it is, held `folder-paused` (`waiting`): nothing
 * there may be written or deleted for it until that mapping takes changes
 * (ruling 5a-R13).
 *
 * A document somebody other than its owner listed in a folder here, its home
 * elsewhere (`placedBy`, ADR 0055), is only ever that listing to this plan:
 * its home is never moved and it is never put in the Trash. Gone from GitHub,
 * it is taken out of that folder (`unplace`), which counts towards the
 * breaker as the Trash does. Renamed where it is, its file is renamed, as
 * anybody who can edit it may. Moved to another directory, the listing moves
 * (`place`) only when the mapping's owner made it, and the document isn't
 * theirs; otherwise it waits `moved-on-github`, for whoever made it.
 *
 * A folder moves as one when nothing of it is left on GitHub, every file of
 * it compare names renamed went to one new directory keeping its place
 * inside, that directory is a place a rename may land on (in its own mapping
 * or another of the same owner's, no other folder's, nothing another record
 * names), the folder and all it holds are the mapping owner's, and each of
 * its documents is unchanged in Bikeshed, where its record says, with no
 * rename waiting, one in the Trash included, and one listed in it whose
 * record still names where the folder was before counting among them
 * (rulings 4b-R55, 4b-R56); its documents then move with it, and
 * are revised or put in the Trash by what they hold there. A folder goes to
 * the Trash as one when nothing of it is left on GitHub and every live
 * document in it is the owner's and gone. A document listed in it by somebody
 * else is no one's to keep it from either: its listing names the folder, so
 * it goes with it, moved or to the Trash, and its home stays where it is; in
 * the Trash, the listing stays, and comes back with the folder (ruling R49).
 *
 * A page that came from GitHub loose (its record's `shown`,
 * lib/github/shown.ts) is one file at its place, but its footprint holds the
 * files its record writes and the copies it holds too, each where it is,
 * whatever its page's place: GitHub's change to any of them revises it, at
 * the path its version holds it at (`InboundDoc.rels`), and one GitHub
 * deleted leaves its version. It is gone, renamed or moved by its page alone,
 * and a copy Bikeshed changed counts as Bikeshed changing it (`differs`).
 *
 * Only files of mode 100644 and 100755 are a document's: a link or a
 * submodule is left alone. An LFS pointer is an ordinary blob until its bytes
 * are read, which ingest does, not this plan.
 *
 * What .bikeshedignore leaves alone (`ignored`, lib/github/ignore.ts) is
 * none of this plan's. A record whose main path or page matches, or whose
 * document Bikeshed has at a place, or with a page, that matches
 * (`pageOfRecord`), is planned nothing at all, whatever
 * GitHub did (`alone`): it keeps its record, and is decided from there once
 * the line goes, or once the send has taken a document moved out of such a
 * place to where it is now and its record names only that (ruling 4b-R14).
 * A pull request of its, merged or closed by a person, is let go of, never
 * settled, since this plan plans nothing for such a record: it is forgotten,
 * as when its document leaves sync, and what a merge left where Bikeshed has
 * the document becomes its record's GitHub side, as for any pull request let
 * go of (decisions 4 and 8, ruling 6a-R20). The record otherwise stays as it
 * was, and the send refuses the document `ignored` while the line stands.
 * Once the line no longer matches a file its record agrees, the file counts
 * as changed in Bikeshed when its bytes there are something else (`differs`),
 * as a file sent while it was would be, so GitHub's change to it then waits
 * as changed on both sides rather than replace Bikeshed's.
 * A file that matches is no document's file, recorded or not, so GitHub's
 * new, changed or deleted file there changes nothing, and a place that
 * matches is no place a rename lands, so a document GitHub moved there reads
 * as gone, behind the breaker, as one moved out of its mapping does. A folder
 * holding a record left alone never moves as one.
 */

export type InboundHold =
  | "editing"
  | "suggestion"
  | "accepted"
  | "expired"
  | "no-access"
  | "credential-on-github"
  | "too-large-on-github"
  | "lfs-on-github"
  | "link-on-github"
  | "page-gone-on-github"
  | "removed-on-github"
  | "moved-on-github"
  | "move-refused-on-github"
  | "changed-on-github"
  | "invalid-on-github"
  | "unreadable-on-github"
  /** Waiting for a mapping that takes no changes this pass, by its path: GitHub moved it there (rulings 5a-R12, 5a-R13). */
  | "folder-paused";

/** What one branch entry is, as the tree listing gives it. */
export interface InboundEntry {
  sha: string;
  mode: string;
  type: "blob" | "commit";
}

/**
 * A document as Bikeshed holds it now. `docs` holds every document in the
 * mapped trees, with a record or not, live or not: a folder goes to the Trash
 * as one only when nothing else is in it.
 */
export interface InboundDoc {
  root: string;
  folder: string;
  ownerUid: string;
  live: boolean;
  currentVersion: string | null;
  draft: boolean;
  /** The version's path of the page: the file a one-file document is. */
  page: string;
  /** Its record's shape (`shapeOf`), which sticks: a directory stays a directory. */
  shape: "file" | "directory";
  fileName: string;
  /** A design's `index.html`, `exports/` and `_design/` are written by its build, never its own files. Absent is a document. */
  kind?: "document" | "template" | "design";
  /** Listed in `folder` by somebody other than its owner, its home elsewhere (ADR 0055): who listed it there. Absent at home. */
  placedBy?: string;
  /**
   * Files its record agrees, by repository path, whose bytes in its current version are something else: one .bikeshedignore left
   * out of what was sent while the version moved on, or a loose page's copy Bikeshed changed. Each counts as changed in Bikeshed
   * once the line no longer matches it. A directory's file over the 20 MB Bikeshed syncs that its record never named, one `tooLarge`
   * lists, is among them once GitHub has an ordinary file at its place, which is never what Bikeshed holds there.
   */
  differs?: string[];
  /**
   * A directory's files over the 20 MB Bikeshed syncs that its record never names, by their path in its current version: none of them
   * ever went, so GitHub's file at one, wherever GitHub has the document, is Bikeshed's file replaced, never GitHub's edit to it.
   */
  tooLarge?: string[];
  /**
   * A loose page's (its record's `shown`): the path in its current version of each other file its record writes and each copy it
   * holds, by repository path, for those its version holds (lib/github/shown.ts `placedAt`). Absent while its version isn't read,
   * which it isn't while GitHub holds just what its record agrees: each is then known by its repository path alone.
   */
  rels?: Record<string, string>;
  /**
   * A saved draft of its current version, by its storage prefix: given for a document whose pull request is being settled, to tell
   * the draft that pull request carried from one saved since (call 6).
   */
  currentDraft?: string;
  /**
   * Set when its current version is newer than its record's but differs from it only in files that are never sent: a loose page's
   * copy, a file .bikeshedignore leaves out, a Markdown page's rendering, what a build writes (ruling 4b-R35). It holds the copies
   * among them, by repository path. Such a version is no change of Bikeshed's against GitHub's change to the rest, which is
   * revised onto it; GitHub's change to one of those copies still makes the whole a change on both sides.
   */
  unsent?: string[];
}

export interface InboundRecord {
  root: string;
  path: string;
  paths: Record<string, string>;
  version: string | null;
  /**
   * GitHub's new main path for a document whose rename waits: GitHub's rename, while that path holds its files, whatever compare says
   * now. Its own `path` only beside `followed`, where GitHub moved it back from the place a pass took it to (ruling R93).
   */
  moved?: string;
  /** Where a pass took it following GitHub, before its record caught up, kept once `moved` names a newer place of GitHub's: GitHub's place, never Bikeshed's move (ruling R93). */
  followed?: string;
  /**
   * A page that came from GitHub loose (lib/github/shown.ts): `copies` are the files it shows but another page writes, each with
   * its agreed git SHA. They and the files its record writes are in its footprint wherever they are, whatever its page's place.
   */
  shown?: { base: string; copies: Record<string, string> };
  /** A pull request of Bikeshed's, open, carries it: Bikeshed's change stands until it settles, so GitHub's is never taken (call 5). */
  pr?: true;
  /**
   * A pull request of Bikeshed's that GitHub merged or a person closed, which this plan settles (call 6): the working copy it last
   * carried, its version, each repository path with its git SHA, and the storage prefix of the draft laid over the page, if one was;
   * its kind; and `merged` when GitHub merged it. The document becomes exactly GitHub's copy at its place, weighed against that copy,
   * never the record's. `stale`: Bikeshed carried it further after GitHub closed it, or GitHub can't say for good whether it did, or
   * what its head held at the close is not shown to be the copy it records, or GitHub has a merged one no more or refuses for good to
   * show it, so what it last carried may never have been in what was merged or closed: it is let go of as stale, whatever Bikeshed
   * holds now.
   */
  settling?: { version: string; paths: Record<string, string>; draft?: string; kind: "changed" | "taken"; merged?: true; stale?: true };
  /**
   * The repository paths a pull request of Bikeshed's carries, open or waiting to settle: claimed for this record, so once GitHub merges
   * it, or has a file there meanwhile, none of them is ever a new file (call 6).
   */
  carries?: string[];
}

export interface InboundInput {
  /**
   * The mappings this pass plans. `gone`: paused `path-gone` this pass, its folder no longer on the branch; its records are planned
   * only to follow GitHub's move of them into another mapping of the same owner, which nothing else could ever answer, and are
   * otherwise left exactly as they are (ruling 5a-R15).
   */
  mappings: { folderId: string; path: string; ownerUid: string; live: number; gone?: true }[];
  docs: Record<string, InboundDoc>;
  records: Record<string, InboundRecord>;
  /** The mappings' entries, by repository path, case twins of a mapping's path included: a footprint takes its exact prefix only. */
  github: Map<string, InboundEntry>;
  /** Per mapping, the files compare names `renamed`, as `[from, to]`; null when compare can't be used. */
  renames: Record<string, [string, string][] | null>;
  /** Every folder in the mapped trees, each mapping's root included, with its directory on the branch. */
  folders: Record<string, { parentId: string | null; name: string; dir: string; ownerUid: string }>;
  /** What .bikeshedignore leaves alone: a repository path, a directory when `dir` says so (`BranchRead.ignored`). Nothing when absent. */
  ignored?: (path: string, dir: boolean) => boolean;
  /**
   * The connection's other mappings, which take no changes this pass: paused, not connected yet, or left out of this loop. Nothing
   * of the branch beneath one is read. GitHub's move into one of the same owner's waits for it, and a record keeping a place in any
   * of them waits too, so nothing there is written or deleted for it until that mapping takes changes (rulings 5a-R12, 5a-R13).
   */
  resting?: { folderId: string; path: string; ownerUid: string }[];
  /**
   * Where a served mapping remembers a record of a resting one's went, by its document: the place in that mapping holding what GitHub
   * moved there, which no arrival takes, and which the record follows once its own mapping is served (ruling 5a-R15).
   */
  parked?: Record<string, { root: string; place: string }>;
  /** Records of a resting mapping whose documents are deleted for good: none waits anywhere for them (call 8, ruling 5a-R15). */
  forgotten?: string[];
}

/**
 * `into`, on a move: the mapping it lands in, when GitHub moved it into another mapping of the same owner, whose record it then is
 * (ruling R85). Absent within its own.
 */
export type InboundAction =
  /**
   * `settle`: a pull request's settling (call 6), even with nothing to put or remove, its record agreeing GitHub's copy at `place`;
   * `draft`, the draft it carried, which goes with it.
   */
  | { kind: "revise"; docId: string; put: { repoPath: string; rel: string; sha: string }[]; remove: string[]; baseVersion: string; settle?: { place: string; draft?: string } }
  | { kind: "rename"; docId: string; fileName: string }
  | { kind: "move"; docId: string; toDir: string; fileName: string; into?: string }
  /** A listing the mapping's owner made, moved to another folder: the listing moves, its home stays. */
  | { kind: "place"; docId: string; toDir: string; fileName: string; into?: string }
  | { kind: "moveFolder"; folderId: string; toDir: string; name: string; into?: string }
  /** `as`: settling a pull request (call 6), the version and the draft it carried, which Bikeshed's side is weighed against instead. */
  | { kind: "trash"; docId: string; as?: { version: string; draft?: string } }
  /** A listing gone from GitHub: taken out of its folder, never put in the Trash. */
  | { kind: "unplace"; docId: string }
  | { kind: "trashFolder"; folderId: string };

/**
 * Why a document waits, what that names, and for a rename that waits, GitHub's new main path, which its record keeps as `moved`.
 * `pullable`: changed on both sides, Bikeshed's change against GitHub's addition or rename, which the send's plan may carry in a
 * pull request instead (lib/github/outbound.ts, call 2). `there`: for a reason that says where GitHub has it now (changed, moved, or
 * its page gone there), GitHub's place for it, which the send names beside what of its record GitHub still has (ruling 5a-R57).
 */
export interface InboundHoldEntry {
  reason: InboundHold;
  detail?: string[];
  moved?: string;
  pullable?: true;
  there?: string[];
}

export interface InboundPlan {
  /** In the order ingest applies them: folder moves, moves and listings moved, renames, revises, folders to the Trash, documents to the Trash, then listings taken out. */
  actions: InboundAction[];
  holds: Record<string, InboundHoldEntry>;
  /** Per mapping, the documents the Trash would take or their folders lose, in path order: what the breaker weighs. */
  deletes: Record<string, { count: number; items: { docId: string; path: string }[] }>;
  /** GitHub's place for a record whose document left its tree, where GitHub moved it: its record keeps it as `moved` (ruling R64). */
  leftAt: Record<string, string>;
  /**
   * Where a pass took a document following GitHub, before its record caught
   * up, for one GitHub has somewhere else again, held or moved on from there:
   * its record keeps it as `followed` beside `moved` while it waits (ruling R93).
   */
  followed: Record<string, string>;
  /**
   * GitHub's place for a document it moved to where Bikeshed has it, while its
   * record names another: its record keeps it as `moved` until the send agrees
   * it there, so no later compare must find the rename again.
   */
  metAt: Record<string, string>;
  /**
   * The records .bikeshedignore leaves alone, which this plan planned nothing for: each stays exactly as it is, but for a pull request
   * GitHub merged or a person closed, let go of with what a merge left as its record's GitHub side (`letGo`, `left`, decision 8,
   * ruling 6a-R20). Absent when there are none.
   */
  alone?: string[];
  /**
   * Records whose pull request GitHub merged or a person closed, never settled: Bikeshed changed the document since the pull request
   * last carried it, or carried it past the close (`stale`), it is no longer live, or, never sent, GitHub's file went from its place;
   * or .bikeshedignore leaves the record alone (`alone`), so this plan plans nothing for it, and it is forgotten (decision 8).
   * Each pull request is let go of, nothing in Bikeshed dropped, and the document stands as it would with none (call 6), its record as
   * `left` leaves it. Absent when there are none.
   */
  letGo?: string[];
  /**
   * Of those, each whose record changes with the let-go: its place, files and `moved` from now on, none when absent (call 6). Let go of
   * as stale, Bikeshed having changed it since, or forgotten, its record left alone (ruling 6a-R20), what its pull request left on
   * GitHub where it has the document becomes its record's GitHub side, a file it names that nothing was agreed for agreeing `UNAGREED`;
   * a never-sent document's file gone from where its pull request carried it, the claim its record kept of GitHub's place for that file
   * goes. Absent when there are none.
   */
  left?: Record<string, { path: string; paths: Record<string, string>; moved?: string }>;
  /**
   * Records of a document never sent that name what a pull request let go of left on GitHub, agreeing nothing (`UNAGREED`), whose
   * files GitHub renamed or moved since within their mapping, which this plan follows (ruling 6a-R12): GitHub's place and its files
   * there, which each names from now on, no `moved` with it. Written under the lease while its record still names what this plan
   * read: at once where Bikeshed has the document there already, and otherwise once the move this plan makes is made, never before.
   * Absent when there are none.
   */
  reclaimed?: Record<string, { path: string; paths: Record<string, string> }>;
  /**
   * Records this plan planned nothing for but a hold, `folder-paused`: each one's document is no longer in its tree, and its record
   * keeps a place on GitHub inside a mapping that takes no changes this pass, where nothing may be written or deleted for it. Each
   * stays exactly as it is until that mapping takes changes (ruling 5a-R13). Absent when there are none.
   */
  waiting?: string[];
  /**
   * Records whose documents a pass took into another mapping of the same owner, which stopped before each became that mapping's: the
   * mapping each is now, which this plan decided it as, written before anything else (ruling R85). Absent when there are none.
   */
  rehome?: Record<string, string>;
  /**
   * Records of a resting mapping whose files GitHub moved into a served mapping of the same owner, by the compare of the mapping they
   * went into or what it remembers: where each is there, which that mapping claims and remembers, the file waiting there, and from
   * which mapping's path. Absent when there are none (ruling 5a-R15).
   */
  parked?: Record<string, { root: string; place: string; from: string }>;
  /** Records of a `gone` mapping this plan follows into another, or holds there: every other record of it stays exactly as it is. */
  departing?: string[];
  /**
   * Records this plan found where a served mapping remembers they went (`InboundInput.parked`), their own mapping served now: that
   * place, which each record keeps as `moved` from before anything else is done, so forgetting the claim never loses it, whether
   * or not this loop gets as far as the move (ruling 5a-R16).
   */
  adopted?: Record<string, string>;
  /**
   * Every path a record of this pass accounts for on the branch, in path
   * order: the files of its footprint, and a directory document's directory,
   * at its place, at the place its record keeps (`moved`), and where this plan
   * finds GitHub renamed it. What the classifier leaves to the records
   * (`ClassifyInput.known.claimed`, ruling 4b-R20), so nothing GitHub has of a
   * document Bikeshed already has is ever new.
   */
  claims: string[];
}

/**
 * A record of an open pull request's alone, for a document never sent: no file, no version, no place of GitHub's kept yet and nothing
 * to settle, only what the pull request carries. The file it is taken by is its claim while it is open (call 6).
 */
const pullAlone = (rec: InboundRecord): boolean =>
  rec.pr === true && (rec.carries?.length ?? 0) > 0 && rec.version === null && Object.keys(rec.paths ?? {}).length === 0 && rec.moved === undefined && rec.settling === undefined;

/** The only modes a document's file has on GitHub. */
export const IMPORTED_MODES: readonly string[] = ["100644", "100755"];

/**
 * The git SHA a record agrees for a file nothing was agreed for: one a pull request let go of as stale left on GitHub, which became
 * its record's GitHub side (call 6). Git's null object id, which no blob has, so GitHub's file there always reads as changed since,
 * and Bikeshed's version, never having agreed it, never reads as changing it (lib/github/ingest.ts `differs`).
 */
export const UNAGREED = "0".repeat(40);

/** Whether a mapping's deletions are too many to take without asking: more than five, or two or more that are a fifth of its live documents. */
export function trips(count: number, live: number): boolean {
  return count > 5 || (count >= 2 && count * 5 >= live);
}

/** A record's shape: a file when its main path is one of its files, a directory otherwise. */
export function shapeOf(record: { path: string; paths: Record<string, string> }): "file" | "directory" {
  return Object.hasOwn(record.paths, record.path) ? "file" : "directory";
}

const ORDER: InboundAction["kind"][] = ["moveFolder", "move", "place", "rename", "revise", "trashFolder", "trash", "unplace"];

/** Code-unit order, never the locale's, so a plan is the same on every machine. */
const byString = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);
const join = (...parts: string[]) => parts.flatMap((p) => p.split("/")).filter((p) => p !== "").join("/");
const dirOf = (p: string) => p.slice(0, Math.max(p.lastIndexOf("/"), 0));
const baseOf = (p: string) => p.slice(p.lastIndexOf("/") + 1);
/** Strictly beneath a directory, the repository root `""` included. */
const beneath = (dir: string, p: string) => (dir === "" ? p !== "" : p.startsWith(dir + "/"));
const keyOf = (p: string) => nameKey(p);
const imported = (e: InboundEntry) => e.type === "blob" && IMPORTED_MODES.includes(e.mode);

/** A document's files by the path its version gives each, with where each is on the branch. */
type Files = Map<string, { repoPath: string; sha: string }>;

interface Revise {
  put: { repoPath: string; rel: string; sha: string }[];
  remove: string[];
}

/** A document's files at one place, and the recorded files that are now a link or a submodule there. */
interface Footprint {
  files: Files;
  blocked: string[];
}

/**
 * `followed`, on a hold or a relocation: where a pass took it following GitHub, which its record keeps while it waits. `met`, on
 * nothing to do or a revise: GitHub's place, where Bikeshed has it too, which its record keeps until the send agrees it there.
 */
type Decision =
  | { kind: "none"; met?: string }
  | { kind: "hold"; hold: InboundHoldEntry; followed?: string }
  | { kind: "trash" }
  | { kind: "unplace" }
  | { kind: "revise"; revise: Revise; met?: string; settle?: { place: string } }
  | { kind: "relocate"; target: string; revise: Revise | null; from: string; followed?: string };

/** The branch's entries, by path and by directory. */
class Branch {
  private paths: SortedPaths;
  constructor(private entries: Map<string, InboundEntry>) {
    this.paths = new SortedPaths(entries.keys());
  }
  get(path: string) {
    return this.entries.get(path);
  }
  /** Every entry strictly beneath `dir`, by its exact spelling, in path order. */
  beneath(dir: string): [string, InboundEntry][] {
    return this.paths.beneath(dir).map((p) => [p, this.entries.get(p)!]);
  }
  /** Whether there is one. */
  any(dir: string): boolean {
    return this.paths.any(dir);
  }
}

/** A version's path that is never a directory document's own file on GitHub: what every folder leaves out, and what a build writes. */
export function leftOut(rel: string, kind: InboundDoc["kind"]): boolean {
  if (safeBundleRelPath(rel) === null || isLeftOut(rel) || rel.startsWith("_design/")) return true;
  return kind === "design" && DESIGN_WRITTEN(rel);
}

/** What a plan leaves alone: nothing, unless .bikeshedignore says so. */
type Ignored = (path: string, dir: boolean) => boolean;

/** The names a directory's page has, as the layout names it, in the order a record without its version is read for one. */
const PAGE_NAMES: readonly string[] = ["index.md", "index.html", "index.htm", "DESIGN.md"];

/**
 * A record's page, the file a person reads and edits, as the layout names it
 * (lib/github/layout.ts): a one-file record's own file; in a directory, the
 * version's `page` when it is known, else the first of `PAGE_NAMES` the
 * record names. Undefined for a directory with none of them.
 */
export function pageOfRecord(rec: { path: string; paths: Record<string, string> }, page?: string): string | undefined {
  if (shapeOf(rec) === "file") return rec.path;
  if (page) return join(rec.path, page);
  return PAGE_NAMES.map((name) => join(rec.path, name)).find((p) => Object.hasOwn(rec.paths, p));
}

/**
 * Whether .bikeshedignore leaves a record alone by what it names: one naming files or a version whose place the line matches, as a
 * directory when it names one, or whose page does, the document's own `page` beneath a directory's place (`pageOfRecord`), since
 * without its page a directory reads as no document at all (ruling 4b-R16). A pull request's record alone, for a document never sent,
 * names no file, and nothing it names is the document's (ruling 5a-R42). The one test both this plan (`partition`) and the send
 * (lib/github/send.ts `leftAlone`) read a record by, so no record this plan plans nothing for is one the send weighs (decision 8).
 */
export function recordLeftAlone(rec: { path: string; paths: Record<string, string>; version: string | null }, page: string | undefined, ignored: Ignored): boolean {
  if (Object.keys(rec.paths).length === 0 && rec.version === null) return false;
  if (rec.path !== "" && ignored(rec.path, shapeOf(rec) === "directory")) return true;
  const at = pageOfRecord(rec, page || undefined);
  return at !== undefined && ignored(at, false);
}

/** What a footprint reads of a document: its shape, its page, its kind, and a loose page's version paths. */
type Shaped = Pick<InboundDoc, "shape" | "page" | "kind" | "rels">;

/**
 * The files a record names, by version path, but any .bikeshedignore leaves alone, which are no file of the document's (ruling
 * 4b-R14). A loose page's other files and copies are among them, each at its path in the version, or by its repository path while
 * the version isn't read; one the version no longer holds is no file of it.
 */
function recordedFiles(doc: Shaped, rec: InboundRecord, ignored: Ignored): Files {
  const out: Files = new Map();
  if (doc.shape === "file") {
    if (Object.hasOwn(rec.paths, rec.path)) out.set(doc.page, { repoPath: rec.path, sha: rec.paths[rec.path] });
    if (!rec.shown) return out;
    for (const [p, sha] of [...Object.entries(rec.paths), ...Object.entries(rec.shown.copies)]) {
      if (p === rec.path || ignored(p, false)) continue;
      const rel = doc.rels === undefined ? p : Object.hasOwn(doc.rels, p) ? doc.rels[p] : undefined;
      if (rel !== undefined && rel !== doc.page) out.set(rel, { repoPath: p, sha });
    }
    return out;
  }
  for (const [p, sha] of Object.entries(rec.paths)) if (beneath(rec.path, p) && !ignored(p, false)) out.set(p.slice(rec.path.length + 1), { repoPath: p, sha });
  return out;
}

/**
 * A document's footprint at a main path: a one-file document's file there,
 * or every file beneath a directory document's directory that is its, none
 * that .bikeshedignore leaves alone. A recorded file that is now a link or a
 * submodule is `blocked`.
 */
function footprintAt(doc: Shaped, at: string, recorded: Files, branch: Branch, ignored: Ignored): Footprint {
  const files: Files = new Map();
  const blocked: string[] = [];
  if (doc.shape === "file") {
    const e = branch.get(at);
    if (e && imported(e)) files.set(doc.page, { repoPath: at, sha: e.sha });
    else if (e) blocked.push(at);
    // A loose page's other files are where they are, wherever its page goes: each is in it while GitHub has it as a file.
    for (const [rel, f] of recorded) {
      if (rel === doc.page) continue;
      const there = branch.get(f.repoPath);
      if (there && imported(there)) files.set(rel, { repoPath: f.repoPath, sha: there.sha });
    }
    return { files, blocked };
  }
  for (const [p, e] of branch.beneath(at)) {
    const rel = p.slice(at.length + 1);
    if (!imported(e)) {
      if (recorded.has(rel)) blocked.push(p);
    } else if (!leftOut(rel, doc.kind) && !ignored(p, false)) {
      files.set(rel, { repoPath: p, sha: e.sha });
    }
  }
  return { files, blocked: blocked.sort(byString) };
}

/** What makes `recorded` into `now`, by version path. */
function diff(now: Files, recorded: Files): Revise {
  const put = [...now].filter(([rel, f]) => recorded.get(rel)?.sha !== f.sha).map(([rel, f]) => ({ repoPath: f.repoPath, rel, sha: f.sha }));
  const remove = [...recorded.keys()].filter((rel) => !now.has(rel));
  return { put: put.sort((a, b) => byString(a.repoPath, b.repoPath)), remove: remove.sort(byString) };
}

const same = (r: Revise) => r.put.length === 0 && r.remove.length === 0;

/**
 * Where compare says a document at `at` went: a one-file document's file
 * renamed, or a directory document whose page is among its renamed files,
 * every one of them keeping its place inside one new directory. Its files
 * GitHub deleted on the way don't count against it: the revise removes them.
 * Null when it isn't renamed, its page stayed or went, or its renamed files
 * part ways.
 */
function renamedFrom(at: string, doc: InboundDoc, rels: string[], renames: Map<string, string | null>): string | null {
  if (doc.shape === "file") return renames.get(at) ?? null;
  let target: string | null = null;
  let page = false;
  for (const rel of rels) {
    const from = `${at}/${rel}`;
    if (!renames.has(from)) continue;
    const to = renames.get(from);
    if (to == null || !to.endsWith("/" + rel)) return null;
    const dir = to.slice(0, to.length - rel.length - 1);
    if (target !== null && target !== dir) return null;
    target = dir;
    if (rel === doc.page) page = true;
  }
  return page ? target : null;
}

/** Where compare says what a record placed at `at` went: one file renamed, or every renamed file of a directory to one new directory, keeping its place inside. */
function movedOn(rec: InboundRecord, at: string, rn: Map<string, string | null>): string | null {
  if (shapeOf(rec) === "file") return rn.get(at) ?? null;
  let target: string | null = null;
  for (const p of Object.keys(rec.paths)) {
    if (!beneath(rec.path, p)) continue;
    const rel = p.slice(rec.path.length + 1);
    const from = `${at}/${rel}`;
    if (!rn.has(from)) continue;
    const to = rn.get(from);
    if (to == null || !to.endsWith("/" + rel)) return null;
    const dir = to.slice(0, to.length - rel.length - 1);
    if (target !== null && target !== dir) return null;
    target = dir;
  }
  return target;
}

/** A mapping's own compare, the renames into it alone, as `movedOn` reads them: a file named with two places is no rename. */
function renamesInto(list: [string, string][] | null | undefined, path: string): Map<string, string | null> {
  const map = new Map<string, string | null>();
  for (const [from, to] of list ?? []) if (beneath(path, to)) map.set(from, map.has(from) && map.get(from) !== to ? null : to);
  return map;
}

type Mapping = InboundInput["mappings"][number];
type Resting = NonNullable<InboundInput["resting"]>[number];

/** A document the plan decides: its id, what Bikeshed holds of it, and its record. */
type Decided = [string, InboundDoc, InboundRecord];

/**
 * The input as each part of the plan reads it, and the rules they share:
 * where Bikeshed has a document now, whether Bikeshed changed it since its
 * record, whether the mapping's owner may follow GitHub's rename of it, each
 * folder's ancestors and what lies in its subtree, and where a rename may
 * not land.
 */
interface Scope {
  branch: Branch;
  ignored: Ignored;
  mappings: Map<string, Mapping>;
  docs: Map<string, InboundDoc>;
  records: Map<string, InboundRecord>;
  folders: Map<string, InboundInput["folders"][string]>;
  /** Compare's renames per mapping, from → to; null when compare can't be used. */
  renames: Map<string, Map<string, string | null> | null>;
  /** The mapping a rename of a record in `root` may land in at `p`: its own, or another of the same owner's (ruling R85). */
  landing: (root: string, p: string) => Mapping | undefined;
  /** Whether a rename of a record in `root` may land at `p` at all: beneath its own mapping or another of the same owner's. */
  insideOwn: (root: string, p: string) => boolean;
  /** The mapping taking no changes this pass whose path holds `p`, whoever owns it. */
  restingAt: (p: string) => Resting | undefined;
  /** The one of those a rename of a record in `root` to `p` waits for: the same owner's (ruling 5a-R12). */
  waitsFor: (root: string, p: string) => Resting | undefined;
  /** Each mapping's own compare, as given, null when it can't be used. */
  lists: Map<string, [string, string][] | null>;
  /** Where a served mapping remembers each record of a resting one's went (ruling 5a-R15). */
  remembered: Map<string, { root: string; place: string }>;
  currentPath: (doc: InboundDoc) => string | undefined;
  bikeshedChanged: (doc: InboundDoc, rec: InboundRecord) => boolean;
  unsentLarge: (doc: InboundDoc, rec: InboundRecord) => string[];
  keptCopies: (doc: InboundDoc, rec: InboundRecord) => string[];
  mayFollow: (doc: InboundDoc, ownerUid: string, from: string, to: string) => boolean;
  chain: (id: string) => string[];
  subFolders: Map<string, string[]>;
  subDocs: Map<string, string[]>;
  mappingOfFolder: (id: string) => Mapping | undefined;
  refusedPlace: (place: string, own: ReadonlySet<string>, folder?: string) => boolean;
}

function scopeOf(input: InboundInput): Scope {
  const branch = new Branch(input.github);
  const ignored: Ignored = input.ignored ?? (() => false);
  const mappings = new Map(input.mappings.map((m) => [m.folderId, m]));
  const docs = new Map(Object.entries(input.docs ?? {}));
  const records = new Map(Object.entries(input.records ?? {}));
  const folders = new Map(Object.entries(input.folders ?? {}));
  /**
   * The mapping a rename of a record in `root` may land in at `p`: its own, when `p` lies beneath its path, or another of this pass's
   * mappings whose path `p` lies beneath, when one person owns both, who could make that move by hand (ruling R85, as stage 5 fixed
   * it). Undefined anywhere else, another owner's mapping included: such a place is read as no rename at all. Paths of one connection
   * never nest, so at most one mapping holds a place.
   */
  const landing = (root: string, p: string): Mapping | undefined => {
    const own = mappings.get(root);
    if (own === undefined) return undefined;
    if (beneath(own.path, p)) return own;
    if (own.ownerUid === "") return undefined;
    return input.mappings.find((m) => m.folderId !== root && !m.gone && m.ownerUid === own.ownerUid && beneath(m.path, p));
  };
  const insideOwn = (root: string, p: string) => landing(root, p) !== undefined;
  const resting = input.resting ?? [];
  const restingAt = (p: string) => resting.find((r) => beneath(r.path, p));
  const waitsFor = (root: string, p: string) => {
    const own = mappings.get(root);
    const r = restingAt(p);
    return own !== undefined && own.ownerUid !== "" && r?.ownerUid === own.ownerUid ? r : undefined;
  };

  // Compare's renames per mapping, from → to: from its own compare, and, for a place in another mapping of the same owner, from that
  // mapping's compare too, whose base is its own, which names what came into it from outside (ruling R85). A place within its own
  // mapping comes first: a file renamed there is renamed there, whatever else a compare pairs it with, since a compare spanning
  // Bikeshed's own commit can pair it with an identical copy that commit sent into another mapping's folder (ruling 4b-R59). Otherwise
  // a file named with two places is no rename at all.
  const lists = new Map(input.mappings.map((m) => [m.folderId, Object.hasOwn(input.renames ?? {}, m.folderId) ? input.renames[m.folderId] : null]));
  const renames = new Map<string, Map<string, string | null> | null>();
  const pair = (map: Map<string, Set<string>>, from: string, to: string) => (map.get(from) ?? map.set(from, new Set()).get(from)!).add(to);
  for (const m of input.mappings) {
    const own = new Map<string, Set<string>>();
    const across = new Map<string, Set<string>>();
    const list = lists.get(m.folderId);
    for (const [from, to] of list ?? []) {
      // A place in a mapping of the same owner that takes no changes this pass is one too: the move waits for it (ruling 5a-R12).
      const at = landing(m.folderId, to);
      if (at === m) pair(own, from, to);
      else if (at !== undefined || waitsFor(m.folderId, to) !== undefined) pair(across, from, to);
    }
    for (const o of input.mappings) {
      if (o.folderId === m.folderId || o.gone || m.ownerUid === "" || o.ownerUid !== m.ownerUid) continue;
      for (const [from, to] of lists.get(o.folderId) ?? []) if (beneath(o.path, to) && !beneath(o.path, from)) pair(across, from, to);
    }
    if (!list && across.size === 0) {
      renames.set(m.folderId, null);
      continue;
    }
    const one = (to: Set<string>) => (to.size === 1 ? [...to][0] : null);
    const map = new Map<string, string | null>();
    for (const [from, to] of own) map.set(from, one(to));
    for (const [from, to] of across) if (!own.has(from)) map.set(from, one(to));
    renames.set(m.folderId, map);
  }

  /** Where Bikeshed has a document now, laid out as the send lays it out; undefined when its folder isn't known. */
  const placeOf = (doc: InboundDoc): string | undefined => {
    const f = folders.get(doc.folder);
    if (!f) return undefined;
    return doc.shape === "file" ? join(f.dir, doc.fileName) : join(f.dir, directoryOf(doc.kind, doc.fileName));
  };
  /** The same, worked out once for each: every folder above a document asks (`wholeFolderMoves`). */
  const places = new Map<InboundDoc, string | undefined>();
  const currentPath = (doc: InboundDoc): string | undefined => {
    if (!places.has(doc)) places.set(doc, placeOf(doc));
    return places.get(doc);
  };
  /**
   * A directory's files over the 20 MB Bikeshed syncs that its record never named (`tooLarge`), since none of them ever went, where
   * GitHub now has a file (`differs`): Bikeshed's own, which GitHub's file there would replace. Each is found at its place in the
   * directory the record names, as ingest lays it out, never by what else `differs` holds.
   */
  const unsentLarge = (doc: InboundDoc, rec: InboundRecord): string[] => {
    const large = new Set((doc.tooLarge ?? []).map((rel) => join(rec.path, rel)));
    return (doc.differs ?? []).filter((p) => large.has(p) && !ignored(p, false));
  };
  /**
   * Changed in Bikeshed since its record: a newer version, a draft, the Trash, or, in the version the record names, a file the record
   * agrees that holds something else there now and that the line no longer leaves alone, as a file sent while it was would be, or
   * one over GitHub's limit it never named where GitHub has a file (`unsentLarge`). One a pull request of Bikeshed's carries is, for
   * as long as it is open, whatever Bikeshed holds now: GitHub's changes to it are left to that pull request's merge (call 5).
   */
  const bikeshedChanged = (doc: InboundDoc, rec: InboundRecord) =>
    doc.currentVersion !== rec.version ||
    doc.draft ||
    !doc.live ||
    (doc.differs ?? []).some((p) => Object.hasOwn(rec.paths, p) && !ignored(p, false)) ||
    unsentLarge(doc, rec).length > 0 ||
    rec.pr === true;
  /**
   * A loose page's copies Bikeshed changed (`differs`), which hold back GitHub's change to those files alone (ruling 4b-R33): the
   * rest of GitHub's change comes in beside them, and one to such a copy too is a change on both sides, which waits whole.
   */
  const keptCopies = (doc: InboundDoc, rec: InboundRecord): string[] =>
    rec.shown ? [...new Set([...(doc.differs ?? []), ...(doc.unsent ?? [])])].filter((p) => Object.hasOwn(rec.shown!.copies, p) && !ignored(p, false)) : [];
  /**
   * Whether the mapping's owner may follow GitHub's rename of a document from
   * `from` to `to`. Renamed where it is, any document, at home or listed, whoever
   * owns it: a name is anybody's who can edit it, which `renameFile`, run as
   * the mapping's owner, judges, holding it `no-access` when they can't. Moved
   * to another directory, a new name or not: one of their own at home, or a
   * listing that is theirs of a document that isn't, so that only the listing
   * ever moves. A home is its owner's alone to move, and a new name that
   * comes with a move waits with it.
   */
  const mayFollow = (doc: InboundDoc, ownerUid: string, from: string, to: string) =>
    dirOf(to) === dirOf(from) || (doc.placedBy === undefined ? doc.ownerUid === ownerUid : doc.placedBy === ownerUid && doc.ownerUid !== ownerUid);

  // Each folder's ancestors, itself first, and what lies in each folder's subtree.
  const chain = (id: string): string[] => {
    const out: string[] = [];
    const seen = new Set<string>();
    for (let at: string | null = id; at !== null && folders.has(at) && !seen.has(at); at = folders.get(at)!.parentId) {
      seen.add(at);
      out.push(at);
    }
    return out;
  };
  const subFolders = new Map<string, string[]>();
  for (const id of folders.keys()) for (const a of chain(id)) (subFolders.get(a) ?? subFolders.set(a, []).get(a)!).push(id);
  const subDocs = new Map<string, string[]>();
  for (const [docId, doc] of docs) for (const a of chain(doc.folder)) (subDocs.get(a) ?? subDocs.set(a, []).get(a)!).push(docId);
  const roots = new Set(input.mappings.map((m) => m.folderId));
  /** A folder beneath a mapping's root, and that mapping. */
  const mappingOfFolder = (id: string) => {
    const f = folders.get(id)!;
    if (roots.has(id)) return undefined;
    return input.mappings.find((m) => beneath(m.path, f.dir));
  };
  // What a place a rename lands on must not be: a folder's directory, or at, inside or around what another record names.
  const add = (map: Map<string, Set<string>>, key: string, id: string) => (map.get(key) ?? map.set(key, new Set()).get(key)!).add(id);
  const folderDirs = new Map<string, Set<string>>();
  for (const [id, f] of folders) add(folderDirs, keyOf(f.dir), id);
  const named = new PathIndex<{ key: string; docId: string }>();
  const mains = new PathIndex<{ key: string; docId: string }>();
  for (const [docId, rec] of records) {
    // A pull request's record alone, for a document never sent, names no file: its `path` is only where the pull request opened, and
    // a rename landing there is weighed as it is with no record at all (ruling 5a-R42).
    if (Object.keys(rec.paths ?? {}).length === 0 && rec.version === null) continue;
    for (const p of [rec.path, ...Object.keys(rec.paths ?? {})]) {
      if (typeof p !== "string" || p === "") continue;
      named.add({ key: keyOf(p), docId });
    }
    if (typeof rec.path === "string" && rec.path !== "") mains.add({ key: keyOf(rec.path), docId });
  }
  /**
   * Whether a rename may not land at `place`, in any letter case: it is a
   * folder's directory (but `folder`'s own), a path or directory another
   * record names, a directory holding a path another record names, or inside
   * another record's directory. `own` are the records moving there.
   */
  const refusedPlace = (place: string, own: ReadonlySet<string>, folder?: string): boolean => {
    const key = keyOf(place);
    const other = (named: { docId: string }) => !own.has(named.docId);
    if ([...(folderDirs.get(key) ?? [])].some((id) => id !== folder)) return true;
    return named.someFrom(key, other) || mains.someAbove(key, other);
  };

  return { branch, ignored, mappings, docs, records, folders, renames, landing, insideOwn, restingAt, waitsFor, lists, remembered: new Map(Object.entries(input.parked ?? {})), currentPath, bikeshedChanged, unsentLarge, keptCopies, mayFollow, chain, subFolders, subDocs, mappingOfFolder, refusedPlace };
}

/**
 * The documents this plan decides: those with a record that names files or a rename, in a mapping of this pass, listed in
 * that mapping's tree, or in the Trash wherever it is listed. One whose record is here but which is listed in no folder of it
 * any more has left it.
 */
function partition(s: Scope): { decided: Decided[]; left: [string, InboundRecord][]; alone: Set<string>; forgotten: Set<string>; waiting: Map<string, string>; rehome: Record<string, string> } {
  const { mappings, docs, records, ignored, currentPath, landing, restingAt } = s;
  const decided: Decided[] = [];
  const left: [string, InboundRecord][] = [];
  /** Records waiting for a mapping that takes no changes this pass, by its path (ruling 5a-R13). */
  const waiting = new Map<string, string>();
  /** Records decided as the mapping their documents were taken into, which each becomes first (ruling R85). */
  const rehome: Record<string, string> = {};
  /** Records .bikeshedignore leaves alone: planned nothing, and kept as they are. */
  const alone = new Set<string>();
  /** Of those, each whose pull request GitHub merged or a person closed, which nothing can settle while the line stands (decision 8). */
  const forgotten = new Set<string>();
  for (const [docId, rec] of records) {
    if (!mappings.has(rec.root)) continue;
    // A pull request being settled is decided, one never sent naming no file included (call 6), and so is one an open pull request
    // carries: GitHub's rename of the file it is taken by moves its claim (`pullAlone`).
    if (Object.keys(rec.paths ?? {}).length === 0 && rec.moved === undefined && rec.settling === undefined && !pullAlone(rec)) continue;
    const doc = docs.get(docId);
    // Where its record has it, or where Bikeshed has it now, is left alone: so is it, until the send moves it out (ruling 4b-R14).
    // So is one whose page is, at either place, since without its page a directory reads as no document at all (ruling 4b-R16).
    // One in the Trash goes nowhere until it is restored, so only its record's place counts, as the send weighs it there: its
    // folder at a place the line leaves alone never hides GitHub's move of it, a conflict that keeps its record (ruling R72).
    // A pull request's record alone, for a document never sent, names no file: its `path` is only where the pull request opened, no
    // place of the document's that the line could leave alone, and its shape is the document's (ruling 5a-R42).
    const named = Object.keys(rec.paths ?? {}).length > 0 || rec.version !== null;
    const directory = named ? shapeOf(rec) === "directory" : doc?.shape === "directory";
    const now = doc?.live ? currentPath(doc) : undefined;
    const nowAlone = now !== undefined && now !== "" && (ignored(now, directory) || (directory && !!doc?.page && ignored(join(now, doc.page), false)));
    if (recordLeftAlone(rec, doc?.page, ignored) || nowAlone) {
      alone.add(docId);
      // Planned nothing, its pull request merged or closed by a person is never settled: it is forgotten, as when its document leaves
      // sync, nothing in Bikeshed dropped and nothing of GitHub's taken in. What a merge left where Bikeshed has the document becomes
      // its record's GitHub side, as for any pull request let go of instead of settled, so it is never a copy no record names
      // (decisions 4 and 8, ruling 6a-R20).
      if (rec.settling !== undefined) forgotten.add(docId);
      continue;
    }
    // One a pass took into another mapping of the same owner, following GitHub, that stopped before its record became that mapping's:
    // where GitHub had it, never a move of Bikeshed's out of the tree. Its record becomes that mapping's first, as the pass would have
    // made it, and it is decided as that mapping's, so GitHub's edit that came with the move comes in, and a hold holds it: read as
    // having left, it would be sent over GitHub's edit whatever held it (ruling R85).
    const carried = !!doc?.live && now !== undefined && (now === rec.moved || now === rec.followed) && landing(rec.root, now)?.folderId === doc.root;
    // One in the Trash, wherever it is listed, has not left: GitHub's change to it is a conflict, decided as ever (ruling R69).
    if (doc && (doc.root === rec.root || !doc.live)) decided.push([docId, doc, rec]);
    else if (carried) {
      decided.push([docId, doc!, { ...rec, root: doc!.root }]);
      rehome[docId] = doc!.root;
    } else {
      // Out of its tree, or in no tree this pass reads, while its record keeps GitHub's place in a mapping that takes no changes, a
      // pass having stopped after taking it there, say: nothing there is read, or may be written or deleted for it, so it waits for
      // that mapping, its record exactly as it is, and the move completes once that mapping takes changes (ruling 5a-R13).
      const at = [rec.moved, rec.followed].find((p) => p !== undefined && restingAt(p) !== undefined);
      if (at !== undefined) waiting.set(docId, restingAt(at)!.path);
      else left.push([docId, rec]);
    }
  }
  decided.sort(([a], [b]) => byString(a, b));
  left.sort(([a], [b]) => byString(a, b));
  return { decided, left, alone, forgotten, waiting, rehome };
}

/** The folders GitHub moved whole, each with its new directory, and where each document in one goes with it. */
function wholeFolderMoves(s: Scope, decided: Decided[], alone: ReadonlySet<string>): { movedFolders: Map<string, string>; folderTarget: Map<string, string> } {
  const { branch, ignored, docs, records, folders, renames, insideOwn, currentPath, bikeshedChanged, keptCopies, subFolders, subDocs, mappingOfFolder, refusedPlace } = s;
  const folderTarget = new Map<string, string>();
  /** The moved folders, by id, with their new directory. */
  const moved = new Map<string, string>();
  // Only the outermost moves: a folder inside one that moves goes with it, so the ones above are read first, and nothing in one that
  // moves is read at all.
  const within = new Set<string>();
  /** A document Bikeshed neither moved nor changed since its record, and whose rename doesn't wait: what every folder above it asks. */
  const still = new Map<string, boolean>();
  const isStill = ([docId, doc, rec]: Decided): boolean => {
    let is = still.get(docId);
    if (is === undefined) {
      // One whose rename waits, in the Trash too, keeps where GitHub has it: moved with the folder, its record would name a place
      // GitHub has nothing of it, and the conflict GitHub's copy is would be forgotten (rulings R72, 4b-R55). One Bikeshed moved
      // since its record is decided where Bikeshed has it, and one it changed on its own.
      is = rec.moved === undefined && (!doc.live || (currentPath(doc) === rec.path && !bikeshedChanged(doc, rec) && keptCopies(doc, rec).length === 0));
      still.set(docId, is);
    }
    return is;
  };
  for (const id of [...folders.keys()].sort((a, b) => folders.get(a)!.dir.length - folders.get(b)!.dir.length || byString(a, b))) {
    if (within.has(id)) continue;
    const f = folders.get(id)!;
    const m = mappingOfFolder(id);
    const rn = m ? renames.get(m.folderId) : null;
    if (!m || !rn || f.ownerUid !== m.ownerUid) continue;
    // Nothing of it is left on GitHub.
    if (branch.any(f.dir)) continue;
    // Its documents by where their records have them, and any listed in it whose rename waits while its record still names where
    // the folder was before: moving whole, the folder would take that one where GitHub never put it (ruling 4b-R56).
    const inside = new Set(subFolders.get(id) ?? []);
    // A record of an open pull request's alone names nothing that moves: its claim follows GitHub's rename on its own.
    const members = decided.filter(([, doc, rec]) => !pullAlone(rec) && (beneath(f.dir, rec.path) || (doc.live && inside.has(doc.folder) && rec.moved !== undefined)));
    if (members.length === 0 || !members.every(isStill)) continue;
    // Every renamed file of it went to one new directory, keeping its place inside.
    let next: string | null = null;
    let parted = false;
    for (const [, , rec] of members) {
      for (const p of Object.keys(rec.paths)) {
        if (!rn.has(p)) continue;
        const to = rn.get(p);
        const tail = p.slice(f.dir.length);
        if (to == null || !to.endsWith(tail) || to.length === tail.length) parted = true;
        else if (next === null) next = to.slice(0, to.length - tail.length);
        else if (next !== to.slice(0, to.length - tail.length)) parted = true;
      }
    }
    if (parted || next === null || next === f.dir || !insideOwn(m.folderId, next) || ignored(next, true)) continue;
    // A record left alone stays where it is, and so does its folder.
    if ([...alone].some((docId) => beneath(f.dir, records.get(docId)!.path))) continue;
    // A new directory Bikeshed already has a folder for is a move into it, document by document; one another record
    // holds is no folder of this one's.
    const own = new Set([...records].filter(([, rec]) => beneath(f.dir, rec.path)).map(([docId]) => docId));
    if (refusedPlace(next, own, id)) continue;
    // Everything in it is the mapping owner's, unchanged in Bikeshed and where its record says, and lands whole.
    // A listing of somebody else's document goes with the folder it names, its home where it is.
    const ownersOk = (subDocs.get(id) ?? []).every((d) => {
      const x = docs.get(d)!;
      return !x.live || x.ownerUid === m.ownerUid || x.placedBy !== undefined;
    });
    let lands = 0;
    const whole = members.every(([, doc, rec]) => {
      if (!doc.live) return true;
      // One listed elsewhere, out of it.
      if (!inside.has(doc.folder)) return false;
      const recorded = recordedFiles(doc, rec, ignored);
      const at = footprintAt(doc, next + rec.path.slice(f.dir.length), recorded, branch, ignored);
      // A one-file document lands with its page, whatever a loose page showed beside it.
      const landed = doc.shape === "file" ? at.files.has(doc.page) || at.blocked.length > 0 : at.files.size > 0 || at.blocked.length > 0;
      if (!landed) return true;
      lands++;
      return at.blocked.length === 0 && (doc.shape === "file" || at.files.has(doc.page));
    });
    if (!ownersOk || !whole || lands === 0) continue;
    moved.set(id, next);
    for (const inner of inside) within.add(inner);
  }
  const movedFolders = new Map([...moved].sort(([a], [b]) => byString(a, b)));
  for (const [id, next] of movedFolders) {
    const dir = folders.get(id)!.dir;
    for (const [docId, , rec] of decided) if (beneath(dir, rec.path)) folderTarget.set(docId, next + rec.path.slice(dir.length));
  }
  return { movedFolders, folderTarget };
}

/**
 * Where Bikeshed has a live document a pass took away from its record's
 * place following GitHub, before its record caught up: the place its record
 * keeps as `moved`, or as `followed` beside a newer one of GitHub's (ruling
 * R93). Undefined anywhere else.
 */
function followedAway(s: Scope, doc: InboundDoc, rec: InboundRecord): string | undefined {
  if (!doc.live || rec.moved === undefined) return undefined;
  const current = s.currentPath(doc);
  return current !== undefined && current !== rec.path && (current === rec.moved || current === rec.followed) ? current : undefined;
}

/**
 * Where a served mapping remembers a record of a resting one went, that
 * mapping's own compare naming where it went since first: a rename there in
 * the window before the record's own mapping is served is followed, whatever
 * that mapping's compare can say (rulings 5a-R15, 5a-R16).
 */
function rememberedPlaces(s: Scope, docId: string, rec: InboundRecord): string[] {
  const memory = s.remembered.get(docId);
  if (memory === undefined) return [];
  const m = s.mappings.get(memory.root);
  const list = s.lists.get(memory.root);
  const on = m !== undefined && list ? movedOn(rec, memory.place, renamesInto(list, m.path)) : null;
  return on !== null && on !== memory.place ? [on, memory.place] : [memory.place];
}

/**
 * Where GitHub has a document it renamed, and what it holds there: where its
 * folder went (`inFolder`), the place its record keeps, the place a pass took
 * it to beside that, or once nothing is left at its own place, where a
 * mapping remembers it went or a rename compare names; each only while that
 * place holds its files. Nulls when it is at its own place, or gone. Its own
 * place counts only for one a pass took away from there (`followedAway`):
 * GitHub moved it back. A place in a mapping of the same owner that takes no
 * changes this pass, whose part of the branch is never read, is where it
 * went, unread (`waits`): it waits there, keeping that place, and follows
 * once that mapping takes changes, whatever compare says by then (ruling
 * 5a-R12).
 */
function renamedTo(
  s: Scope,
  docId: string,
  doc: InboundDoc,
  rec: InboundRecord,
  recorded: Files,
  gone: boolean,
  inFolder: string | undefined,
): { target: string; there: Footprint; waits?: undefined } | { target: string; there: null; waits: Resting } | { target: null; there: null; waits?: undefined } {
  const { branch, ignored, renames, insideOwn, waitsFor, refusedPlace } = s;
  const rn = renames.get(rec.root);
  const rels = [...recorded.keys()];
  const places: (string | null)[] = [];
  const away = followedAway(s, doc, rec);
  if (inFolder !== undefined) places.push(inFolder);
  else {
    if (rec.moved !== undefined) places.push((rn ? renamedFrom(rec.moved, doc, rels, rn) : null) ?? rec.moved);
    // Where a pass took it, kept beside GitHub's newer place: GitHub may have moved it back there, which no compare need name, one
    // that spans none of the way or can't be used (ruling R93).
    if (rec.followed !== undefined) places.push(rec.followed);
    // Where a mapping it was moved into remembers it went while its own mapping took no changes, whatever compare says (ruling 5a-R15).
    if (gone) places.push(...rememberedPlaces(s, docId, rec));
    if (gone && rn) places.push(renamedFrom(rec.path, doc, rels, rn));
    // Back at its record's place, away from where a pass took it: GitHub's move, followed from there as any is (ruling R93).
    if (away !== undefined) places.push(rec.path);
  }
  const self = new Set([docId]);
  for (const place of places) {
    // Back at its own place is no rename, compare may name the way home, but for one a pass took away from there. Nor is a place
    // another folder or document has: it is read as if nothing were renamed, so a deletion stays one, behind the breaker.
    if (place === null || (place === rec.path && away === undefined)) continue;
    const waits = insideOwn(rec.root, place) ? undefined : waitsFor(rec.root, place);
    if (!insideOwn(rec.root, place) && waits === undefined) continue;
    if (place !== inFolder && refusedPlace(place, self)) continue;
    // A place .bikeshedignore leaves alone is no rename: the document reads as gone, behind the breaker.
    if (ignored(place, doc.shape === "directory")) continue;
    if (waits !== undefined) return { target: place, there: null, waits };
    const at = footprintAt(doc, place, recorded, branch, ignored);
    // A one-file document is where its page is, whatever a loose page shows beside it.
    if (doc.shape === "file" ? !at.files.has(doc.page) && at.blocked.length === 0 : at.files.size === 0 && at.blocked.length === 0) continue;
    return { target: place, there: at };
  }
  return { target: null, there: null };
}

/**
 * A record whose pull request GitHub merged or a person closed (call 6). It settles only while Bikeshed's side is still what the pull
 * request last carried: the document live, at the version it carried, with the draft it carried and no other, or none when it carried
 * none, and what it carried last in what GitHub closed (`stale` says it may not be). Otherwise it is let go of,
 * and nothing in Bikeshed is dropped. Where the pull request carried the document, at the place Bikeshed has it, GitHub's copy there
 * becomes the document's, weighed against the copy carried, so the version is exactly GitHub's copy and none when the bytes are the
 * same. The page a draft was laid over is always taken, so the draft's bytes are never mistaken for the version's. Not there: one
 * never sent is let go of, GitHub's file having gone, and any other is decided at the place GitHub has it, renamed or removed as any
 * change of GitHub's is, against the copy carried (`against`). A directory whose page is not there but at the place its record keeps
 * as GitHub's (`moved`) is not there either: GitHub moved it, and it is decided at GitHub's place, never held as a page gone where it
 * was, what the merge left of it behind there coming with it (`beside`), since the settle takes GitHub's copy whole. Let go of, it says
 * why: `stale`, Bikeshed having changed it since, or `gone`, a never-sent document's file having left where it carried it.
 */
function settling(s: Scope, doc: InboundDoc, rec: InboundRecord, st: NonNullable<InboundRecord["settling"]>): { decision: Decision } | { against: Files; beside?: Files } | { letGo: "stale" | "gone" } {
  const { branch, ignored, currentPath } = s;
  // A draft saved since, or the one it carried discarded: the working copy changed after it was last carried. Carried further after
  // GitHub closed it, or GitHub unable to say: what it carried last may never have been in what was closed.
  if (st.stale || !doc.live || doc.currentVersion !== st.version || doc.currentDraft !== st.draft) return { letGo: "stale" };
  const place = currentPath(doc);
  if (place === undefined) return { letGo: "stale" };
  // The copy it carried, by its paths in the version, at the place Bikeshed has the document: one it carried elsewhere moved since.
  const carried = recordedFiles(doc, { ...rec, path: place, paths: st.paths, ...(rec.shown ? { shown: { base: rec.shown.base, copies: {} } } : {}) }, ignored);
  const named = Object.keys(st.paths).filter((p) => !ignored(p, false));
  const whole = doc.shape === "file" ? carried.has(doc.page) : carried.size > 0 && named.every((p) => beneath(place, p));
  if (!whole) return { letGo: "stale" };
  const against: Files = new Map([...carried].map(([rel, f]) => [rel, st.draft !== undefined && rel === doc.page ? { ...f, sha: "" } : f]));
  const here = footprintAt(doc, place, carried, branch, ignored);
  const movedAway = doc.shape === "directory" && !here.files.has(doc.page) && rec.moved !== undefined && rec.moved !== place && footprintAt(doc, rec.moved, carried, branch, ignored).files.has(doc.page);
  const there = doc.shape === "file" ? here.files.has(doc.page) || here.blocked.length > 0 : !movedAway && (here.files.size > 0 || here.blocked.length > 0);
  if (there) {
    if (here.blocked.length > 0) return { decision: { kind: "hold", hold: { reason: "link-on-github", detail: here.blocked } } };
    if (doc.shape === "directory" && !here.files.has(doc.page)) return { decision: { kind: "hold", hold: { reason: "page-gone-on-github", detail: [join(place, doc.page)] } } };
    // GitHub's place, where Bikeshed has it too, which its record keeps until the send agrees it there.
    const met = place !== rec.path && rec.moved !== place ? { met: place } : {};
    return { decision: { kind: "revise", revise: diff(here.files, against), settle: { place }, ...met } };
  }
  if (st.kind === "taken") return { letGo: "gone" };
  // Its page where GitHub moved it, what the merge left of it here is GitHub's copy too, which the settle takes whole (`beside`).
  return movedAway && here.files.size > 0 ? { against, beside: here.files } : { against };
}

/**
 * What a pull request let go of as stale left on GitHub where it has the document, which becomes its record's GitHub side (call 6):
 * merged, the files it carried, at the place it carried them, where Bikeshed has the document or where its record has it, or where
 * its record keeps GitHub's place for what it carried at the record's own, where the merge carries it; closed by a person, a
 * never-sent document's file it was taken by, which its close keeps, where it still carried it.
 * A place counts only while GitHub has the document's page there, and never one .bikeshedignore leaves alone or another record or
 * folder has (`refusedPlace`). At the record's own place, or for a record naming no file, its place is that one and each such file it
 * doesn't name joins it agreeing nothing (`UNAGREED`), so GitHub's copy reads as changed since; elsewhere the record keeps that place
 * as GitHub's (`moved`), its files and version as they were. Bikeshed having changed it since too, the next pass reads it as changed
 * on both sides, and a new pull request carries it: nothing the merge left is ever new, in the document's way, or written beside.
 * Undefined when there is nothing to add, or GitHub has nothing of it there; a changed pull request a person closed leaves GitHub's
 * copy at the place its record already names, so it reads as changed since what that record agrees, with nothing to add.
 */
function leftOnGitHub(s: Scope, docId: string, doc: InboundDoc, rec: InboundRecord, st: NonNullable<InboundRecord["settling"]>): { path: string; paths: Record<string, string>; moved?: string } | undefined {
  const { branch, ignored, currentPath, refusedPlace } = s;
  const named = Object.keys(rec.paths ?? {}).length > 0;
  // Only where it carried the document: a taken one carried on to a new name since no longer has GitHub's file where it was taken.
  // Merged, a merge carries its change to where GitHub moved what it carried, so the place its record keeps as GitHub's counts too.
  const carries = (place: string) => Object.hasOwn(st.paths, doc.shape === "file" ? place : join(place, doc.page));
  const carriedAt = (place: string | undefined): place is string => place !== undefined && place !== "" && carries(place);
  const followed = (place: string | undefined): place is string => place !== undefined && place === rec.moved && carriedAt(rec.path);
  const places = st.merged ? [currentPath(doc), rec.path, rec.moved].filter((p): p is string => carriedAt(p) || followed(p)) : st.kind === "taken" ? [rec.path, rec.moved].filter(carriedAt) : [];
  for (const place of places) {
    // Never a place .bikeshedignore leaves alone, or one another record or folder has.
    if (ignored(place, doc.shape === "directory") || refusedPlace(place, new Set([docId]))) continue;
    const at = footprintAt(doc, place, new Map(), branch, ignored);
    if (!at.files.has(doc.page)) continue;
    // Moved from its record's place, its files and version stay what was agreed, and GitHub's place is kept beside them.
    if (named && place !== rec.path) return rec.moved === place ? undefined : { path: rec.path, paths: rec.paths, moved: place };
    // Merged, the files it carried, where GitHub moved them by what it carried at its record's place; closed, a never-sent document's
    // files where it was taken, all of them, which its close keeps.
    const asCarried = (p: string) => (carries(place) ? p : doc.shape === "file" ? rec.path : join(rec.path, p.slice(place.length + 1)));
    const add = [...at.files.values()].map((f) => f.repoPath).filter((p) => !Object.hasOwn(rec.paths, p) && (!st.merged || Object.hasOwn(st.paths, asCarried(p))));
    if (add.length === 0 && place === rec.path) return undefined;
    const paths = { ...(place === rec.path ? rec.paths : {}), ...Object.fromEntries(add.map((p) => [p, UNAGREED])) };
    // GitHub's place kept there is its own place now. One a never-sent document kept elsewhere was the claim of a file it was taken by,
    // which goes with the pull request: that file is GitHub's own.
    return { path: place, paths, ...(rec.version !== null && rec.moved !== undefined && rec.moved !== place ? { moved: rec.moved } : {}) };
  }
  return undefined;
}

/**
 * Each decided document's decision, one in a folder GitHub moved whole going where the folder went (`folderTarget`). A record whose
 * pull request is let go of instead of settled goes in `letGo`, and is decided as any other record is, its document changed in
 * Bikeshed since. `left` gets each record whose place and files this plan changes: what a let-go leaves it, and what a never-sent
 * document's claim GitHub renamed or moved names now. `movedFolders` are the folders this plan moves whole, by id, to their new
 * directory.
 */
function decisionsOf(
  s: Scope,
  decided: Decided[],
  folderTarget: ReadonlyMap<string, string>,
  letGo: Set<string>,
  movedFolders: ReadonlyMap<string, string>,
  left: Map<string, NonNullable<InboundPlan["left"]>[string]>,
): Map<string, Decision> {
  const { mappings, branch, ignored, currentPath, bikeshedChanged, unsentLarge, keptCopies, mayFollow, chain, folders, landing } = s;
  const decide = (docId: string, doc: InboundDoc, rec: InboundRecord): Decision => {
    const m = mappings.get(rec.root)!;
    // Settling a pull request (call 6): at the place it carried the document, or let go of; otherwise decided as below, at the place
    // GitHub has it, Bikeshed's side unchanged since the copy it carried, which GitHub's copy is weighed against (`against`).
    const st = rec.settling;
    let against: Files | undefined;
    let beside: Files | undefined;
    if (st) {
      const settled = settling(s, doc, rec, st);
      if ("letGo" in settled) {
        letGo.add(docId);
        const { settling: _settling, moved: _moved, ...bare } = rec;
        // Let go of as stale, what it left on GitHub becomes its record's GitHub side, and the document is decided with it. Otherwise,
        // a never-sent document's claim its record kept of GitHub's place for the file it was taken by goes with the pull request: the
        // document is sent as new, and GitHub's file there is a page of its own (call 6).
        const claim = rec.version === null && Object.keys(rec.paths ?? {}).length === 0 && rec.moved !== undefined;
        const kept = (settled.letGo === "stale" ? leftOnGitHub(s, docId, doc, rec, st) : undefined) ?? (claim ? { path: rec.path, paths: rec.paths } : undefined);
        if (!kept) return decide(docId, doc, { ...bare, ...(rec.moved !== undefined ? { moved: rec.moved } : {}) });
        left.set(docId, kept);
        return decide(docId, doc, { ...bare, ...kept });
      }
      if ("decision" in settled) return settled.decision;
      against = settled.against;
      beside = settled.beside;
    }
    // Never sent, its pull request open: the file it is taken by is its claim. GitHub's rename of that file moves the claim, which its
    // record keeps as GitHub's place, so the file is never new beside the document; nothing else of GitHub's is weighed while the pull
    // request is open, and the claim goes with it (call 6).
    if (!st && rec.version === null && Object.keys(rec.paths ?? {}).length === 0) {
      if (rec.pr !== true || !doc.live) return { kind: "none" };
      const page = doc.shape === "file" ? rec.path : join(rec.path, doc.page);
      if (!(rec.carries ?? []).includes(page)) return { kind: "none" };
      const taken: Files = new Map(
        (rec.carries ?? []).flatMap((p): [string, { repoPath: string; sha: string }][] => (doc.shape === "file" ? (p === rec.path ? [[doc.page, { repoPath: p, sha: "" }]] : []) : beneath(rec.path, p) ? [[p.slice(rec.path.length + 1), { repoPath: p, sha: "" }]] : [])),
      );
      const at = footprintAt(doc, rec.path, taken, branch, ignored);
      if (doc.shape === "file" ? at.files.has(doc.page) || at.blocked.length > 0 : at.files.size > 0 || at.blocked.length > 0) return { kind: "none" };
      const found = renamedTo(s, docId, doc, rec, taken, true, folderTarget.get(docId));
      if (found.target === null || found.waits !== undefined) return { kind: "none" };
      return { kind: "hold", hold: { reason: "changed-on-github", detail: [], moved: found.target, there: [found.target] } };
    }
    // A copy Bikeshed changed is no file of this change: what GitHub did to the rest comes in beside Bikeshed's bytes for it, and
    // GitHub's change to it too makes the whole a change on both sides (ruling 4b-R33). Settling, what is weighed is the copy carried.
    const ownCopies = st ? [] : keptCopies(doc, rec);
    const recorded = against ?? new Map([...recordedFiles(doc, rec, ignored)].filter(([, f]) => !ownCopies.includes(f.repoPath)));
    const here = footprintAt(doc, rec.path, recorded, branch, ignored);
    // Just what was agreed, where it was agreed: nothing to bring home, and any rename that waited is over. But for one a pass took
    // away from there following GitHub: GitHub moved it back, which is followed (ruling R93).
    const agreedHere = here.blocked.length === 0 && same(diff(here.files, recorded));
    if (!st && agreedHere && followedAway(s, doc, rec) === undefined) return { kind: "none" };
    // Never sent, its record naming what a pull request let go of left on GitHub, agreeing nothing (`UNAGREED`, call 6): GitHub's side
    // of a document changed on both sides, which the send weighs. No version of the document's ever agreed it, so nothing of GitHub's
    // comes in onto one, but GitHub's own changes to that copy stand as they would for any document. Removed whole, renamed nowhere, it
    // is changed on both sides by a removal, which the send holds `changed-on-github` with nothing on GitHub (ruling 5a-R19): put back
    // there, a pull request carries Bikeshed's side; moved to the Trash, the document leaves sync. Never sent again at its place, which
    // would put back what a person removed (ruling 6a-R11). Renamed or moved, it is the document's file renamed or moved on GitHub,
    // which travels under the rename rules (ruling 6a-R12): followed as far as the mapping's owner may follow it, its record naming
    // GitHub's place once Bikeshed has it there, and otherwise waiting, its record keeping GitHub's place as `moved`, so the copy there
    // is never new; Bikeshed never moves GitHub's file back. While a pull request is open for it, or it is in the Trash, the move waits
    // too, for the settle to follow as it follows any document's, or for Restore.
    if (!st && rec.version === null) {
      const vanished = doc.shape === "file" ? !here.files.has(doc.page) && here.blocked.length === 0 : here.files.size === 0 && here.blocked.length === 0;
      if (!vanished) return { kind: "none" };
      const found = renamedTo(s, docId, doc, rec, recorded, true, folderTarget.get(docId));
      if (found.target === null) return { kind: "none" };
      const target = found.target;
      const waits = (reason: "changed-on-github" | "moved-on-github"): Decision => ({
        kind: "hold",
        hold: { reason, detail: reason === "moved-on-github" ? [target] : [...recorded.values()].map((f) => f.repoPath).sort(byString), moved: target, there: [target] },
      });
      if (found.there === null || rec.pr === true || !doc.live || landing(rec.root, target)?.folderId !== rec.root) return waits("changed-on-github");
      const at = found.there;
      // What it claims at GitHub's place: each recorded file there, still agreeing nothing.
      const claim = { path: target, paths: Object.fromEntries([...recorded.keys()].filter((rel) => at.files.has(rel)).map((rel) => [at.files.get(rel)!.repoPath, UNAGREED])) };
      const current = currentPath(doc);
      // Where Bikeshed has it already: its record names GitHub's place now.
      if (current === target) {
        left.set(docId, claim);
        return { kind: "none" };
      }
      // Moved in Bikeshed too, elsewhere: a move on both sides, which waits (ruling R87).
      if (current !== rec.path) return waits("changed-on-github");
      if (folderTarget.get(docId) === undefined && !mayFollow(doc, m.ownerUid, rec.path, target)) return waits("moved-on-github");
      // Its record names GitHub's place once the move is made there (lib/github/ingest.ts `relocate`), never before: a move refused
      // leaves it naming where it was, and keeping GitHub's place, so nothing reads as a move of Bikeshed's.
      left.set(docId, claim);
      return { kind: "relocate", target, revise: null, from: rec.path };
    }
    const theirs = (p: string) => branch.get(p);
    // A newer version that differs from its record only in files never sent is no change of Bikeshed's against GitHub's change to
    // the rest, which is revised onto it (ruling 4b-R35); a draft still is one.
    const agreed = doc.unsent !== undefined ? { ...doc, currentVersion: rec.version } : doc;
    const changed = !st && (bikeshedChanged(agreed, rec) || ownCopies.some((p) => theirs(p)?.sha !== rec.shown!.copies[p] || !imported(theirs(p)!)));
    // A one-file document is gone with its page, whatever a loose page showed beside it.
    const gone = doc.shape === "file" ? !here.files.has(doc.page) && here.blocked.length === 0 : here.files.size === 0 && here.blocked.length === 0;
    const inFolder = folderTarget.get(docId);
    const found = renamedTo(s, docId, doc, rec, recorded, gone, inFolder);
    if (found.waits !== undefined) {
      // Moved into a mapping of the same owner that takes no changes this pass: by 4a's rules as far as they need nothing of GitHub's
      // there, which isn't read, it waits for that mapping, its record keeping GitHub's place, never put in the Trash (ruling 5a-R12).
      const current = currentPath(doc);
      const followed = rec.moved !== undefined && current !== undefined && (current === rec.moved || current === rec.followed);
      const kept = followed && current !== found.target ? { followed: current } : {};
      if (changed || (current !== rec.path && current !== found.target && !followed)) {
        return { kind: "hold", hold: { reason: "changed-on-github", detail: [...recorded.values()].map((f) => f.repoPath).sort(byString), moved: found.target, there: [found.target] }, ...kept };
      }
      if (!mayFollow(doc, m.ownerUid, followed ? current : rec.path, found.target)) return { kind: "hold", hold: { reason: "moved-on-github", detail: [found.target], moved: found.target, there: [found.target] }, ...kept };
      return { kind: "hold", hold: { reason: "folder-paused", detail: [found.waits.path], moved: found.target }, ...kept };
    }
    const { target, there } = found;
    if (target === null || there === null) {
      // At its own place, or gone from GitHub. A newer version only in files never sent lets GitHub's edit in (ruling 4b-R35), never
      // its removal: the Trash's own transaction counts any newer version as Bikeshed's change, so gone, it is left to the send.
      if (changed || (!st && gone && bikeshedChanged(doc, rec))) {
        // A draft is a change of Bikeshed's that the send never carries, and the send weighs only the files a record names: a file
        // GitHub added beside them would read as nothing for as long as the draft stands. So would GitHub's file where Bikeshed holds
        // one over GitHub's limit that never went, for as long as Bikeshed holds it. So it waits here, naming every file GitHub
        // changed, as an edit there waits in the send.
        if (doc.live && (doc.draft || unsentLarge(doc, rec).length > 0) && !gone) {
          const change = diff(here.files, recorded);
          if (change.put.some((f) => !recorded.has(f.rel))) {
            const detail = [...change.put.map((f) => f.repoPath), ...change.remove.map((rel) => recorded.get(rel)!.repoPath)].sort(byString);
            return { kind: "hold", hold: { reason: "changed-on-github", detail, pullable: true } };
          }
        }
        return { kind: "none" };
      }
      if (here.blocked.length > 0) return { kind: "hold", hold: { reason: "link-on-github", detail: here.blocked } };
      if (!gone) {
        if (doc.shape === "directory" && !here.files.has(doc.page)) return { kind: "hold", hold: { reason: "page-gone-on-github", detail: [join(rec.path, doc.page)] } };
        // Back where it was agreed, from where a pass took it, but no rename may land there: nothing to bring home.
        if (!st && agreedHere) return { kind: "none" };
        return { kind: "revise", revise: diff(here.files, recorded) };
      }
      // A listing is taken out of its folder: its home, and the document, are no part of it.
      if (doc.placedBy !== undefined) return { kind: "unplace" };
      return doc.ownerUid === m.ownerUid ? { kind: "trash" } : { kind: "hold", hold: { reason: "removed-on-github" } };
    }
    const current = currentPath(doc);
    // Where Bikeshed has it once this plan moves its folder whole, as GitHub moved that folder: a move of Bikeshed's into the folder,
    // which GitHub made too, meets GitHub's place there, agreed, never a move on both sides (ruling R87). One that goes with the
    // folder from its record's place (`inFolder`) is where it was.
    const movedIn = current === undefined || inFolder !== undefined ? undefined : chain(doc.folder).find((a) => movedFolders.has(a));
    const landed = movedIn === undefined ? current : movedFolders.get(movedIn)! + current!.slice(folders.get(movedIn)!.dir.length);
    // Where GitHub had it when a pass followed it there, before its record caught up: GitHub's move, never Bikeshed's, so GitHub's
    // next one is followed from there. The record keeps that place as `moved` until GitHub has it somewhere else again, and then as
    // `followed`, beside GitHub's new place, for as long as it waits (ruling R93).
    const followed = rec.moved !== undefined && current !== undefined && (current === rec.moved || current === rec.followed);
    const from = followed ? current : rec.path;
    const kept = followed && current !== target ? { followed: current } : {};
    // GitHub's file where Bikeshed holds one over GitHub's limit that never went, at the place GitHub moved it to: following GitHub
    // would replace Bikeshed's file, so the move waits as a change on both sides.
    const takesLarge = (doc.tooLarge ?? []).some((rel) => there.files.has(rel));
    if (changed || takesLarge || (current !== rec.path && landed !== target && !followed)) {
      // Renamed on GitHub while Bikeshed changed it, or moved it somewhere else: it waits, remembering GitHub's place. A change of
      // Bikeshed's against the rename may go in a pull request instead (call 2); a move against it never does, which the send judges.
      // Changed only by a file over GitHub's limit that never went, it names GitHub's file at that file's place there, which is what
      // following would replace, never its record's files, which GitHub no longer has where they were.
      const taken = changed ? [] : (doc.tooLarge ?? []).filter((rel) => there.files.has(rel)).map((rel) => there.files.get(rel)!.repoPath);
      const detail = taken.length > 0 ? taken.sort(byString) : [...recorded.values()].map((f) => f.repoPath).sort(byString);
      return { kind: "hold", hold: { reason: "changed-on-github", detail, moved: target, there: [target], ...(st ? {} : { pullable: true as const }) }, ...kept };
    }
    // Where its folder went, it went with it; anywhere else, only as far as the mapping's owner may follow.
    if (landed !== target && inFolder === undefined && !mayFollow(doc, m.ownerUid, from, target)) return { kind: "hold", hold: { reason: "moved-on-github", detail: [target], moved: target, there: [target] }, ...kept };
    if (there.blocked.length > 0) return { kind: "hold", hold: { reason: "link-on-github", detail: there.blocked, moved: target }, ...kept };
    if (doc.shape === "directory" && !there.files.has(doc.page)) return { kind: "hold", hold: { reason: "page-gone-on-github", detail: [join(target, doc.page)], moved: target, there: [target] }, ...kept };
    // Settled where GitHub moved its page, what the merge left of it where it was comes with it, each file where GitHub has it and put
    // whatever its bytes, so its record names it there and the send moves it to the rest: the settle takes GitHub's copy whole, and
    // nothing of it is left on GitHub that no record names (call 6).
    const behind = [...(beside ?? [])].filter(([rel]) => !there.files.has(rel));
    const change = diff(new Map([...behind, ...there.files]), recorded);
    for (const [rel, f] of behind) if (!change.put.some((p) => p.rel === rel)) change.put.push({ repoPath: f.repoPath, rel, sha: f.sha });
    change.put.sort((a, b) => byString(a.repoPath, b.repoPath));
    // Settling, the record agrees GitHub's copy there even when Bikeshed holds it already.
    const revise = same(change) && !st ? null : change;
    // Where Bikeshed has it: GitHub's edit comes in, if any, and its record keeps GitHub's place until the send agrees it there.
    if (landed === target) {
      const met = rec.moved !== target ? { met: target } : {};
      return revise ? { kind: "revise", revise, ...met, ...(st ? { settle: { place: target } } : {}) } : { kind: "none", ...met };
    }
    return { kind: "relocate", target, revise, from, ...kept };
  };
  const decisions = new Map<string, Decision>();
  for (const [docId, doc, rec] of decided) decisions.set(docId, decide(docId, doc, rec));
  return decisions;
}

/** GitHub's place for each record whose document left its tree, where GitHub moved it: its record keeps it as `moved`, so the send removes it there too (ruling R64). */
function leftPlaces(s: Scope, left: [string, InboundRecord][]): Record<string, string> {
  const { branch, ignored, renames, insideOwn, refusedPlace } = s;
  const leftAt: Record<string, string> = {};
  for (const [docId, rec] of left) {
    const holdsAt = (place: string) => (shapeOf(rec) === "file" ? branch.get(place) !== undefined : branch.any(place));
    // Still where its record says: the send removes it there.
    if (holdsAt(rec.path)) continue;
    const rn = renames.get(rec.root);
    const places: (string | null)[] = [];
    if (rec.moved !== undefined) places.push((rn ? movedOn(rec, rec.moved, rn) : null) ?? rec.moved);
    if (rn) places.push(movedOn(rec, rec.path, rn));
    const self = new Set([docId]);
    for (const place of places) {
      // A place another folder or document has is not its to remove, whatever compare says, nor one .bikeshedignore leaves alone.
      if (place === null || place === rec.path || !insideOwn(rec.root, place) || refusedPlace(place, self) || ignored(place, shapeOf(rec) === "directory") || !holdsAt(place)) continue;
      leftAt[docId] = place;
      break;
    }
  }
  return leftAt;
}

/** The folders GitHub removed whole, the outermost only: nothing of each is left on GitHub, and every live document in it goes. */
function wholeFolderTrash(scope: Scope, decisions: ReadonlyMap<string, Decision>): Set<string> {
  const { branch, docs, folders, chain, subFolders, subDocs, mappingOfFolder } = scope;
  const trashedFolders = new Set<string>();
  for (const id of [...folders.keys()].sort(byString)) {
    const f = folders.get(id)!;
    const m = mappingOfFolder(id);
    if (!m || branch.any(f.dir)) continue;
    if (!(subFolders.get(id) ?? []).every((s) => folders.get(s)!.ownerUid === m.ownerUid)) continue;
    const live = (subDocs.get(id) ?? []).filter((d) => docs.get(d)!.live);
    // A listing gone too goes with it, as a document of the owner's does (ruling R49).
    const goes = (d: string) => decisions.get(d)?.kind === "trash" || decisions.get(d)?.kind === "unplace";
    if (live.length > 0 && live.every(goes)) trashedFolders.add(id);
  }
  for (const id of [...trashedFolders]) if (chain(id).slice(1).some((a) => trashedFolders.has(a))) trashedFolders.delete(id);
  return trashedFolders;
}

/** Where a decision finds GitHub renamed a document, whatever it does there: follows it, waits, or only takes GitHub's edit. */
function renamedPlace(d: Decision | undefined): string | undefined {
  if (d?.kind === "relocate") return d.target;
  if (d?.kind === "hold") return d.hold.moved;
  if (d?.kind === "none" || d?.kind === "revise") return d.met;
  return undefined;
}

/**
 * Every path the records of this pass account for on the branch (ruling
 * 4b-R20): each one's footprint, and a directory document's directory, at its
 * place, at the place its record keeps (`moved`), and at the place this plan
 * finds GitHub renamed it to. A directory is claimed whatever is beneath it,
 * since anything there is that record's as inbound reads it. A record
 * .bikeshedignore leaves alone, or whose document left its tree, claims its
 * places too: until the send has moved or removed what GitHub has of it, none
 * of it is new. Only where it is, though: a record left alone has no decision,
 * so where GitHub renamed its file to a place the line doesn't match is no
 * place of its, and the page there comes in as a new document, a visible page
 * no active record covers (ruling 4b-R23). A record a pull request let go of
 * claims as the let-go leaves it (`left`): what the pull request left on
 * GitHub, and no claim a never-sent document kept for it.
 */
function claimsOf(s: Scope, decisions: ReadonlyMap<string, Decision>, leftAt: Record<string, string>, left: ReadonlyMap<string, NonNullable<InboundPlan["left"]>[string]>): string[] {
  const { branch, ignored, mappings, docs, records, currentPath } = s;
  const claims = new Set<string>();
  for (const [docId, had] of records) {
    // A record a pull request let go of changes: its place, files and GitHub's place are what the let-go leaves.
    const now = left.get(docId);
    const { moved: _moved, ...bare } = had;
    const rec: InboundRecord = now ? { ...bare, ...now } : had;
    // The records this pass plans for: none of another pass's mapping, and no reservation, which names no file yet.
    if (!mappings.has(rec.root)) continue;
    // What its pull request carries, a directory document's directory where Bikeshed has it included: merged, it is its own (call 6).
    if (rec.carries) {
      for (const p of rec.carries) claims.add(p);
      const d = docs.get(docId);
      const at = d && d.shape === "directory" && rec.carries.length > 0 ? currentPath(d) : undefined;
      if (at !== undefined && at !== "") claims.add(at);
    }
    // A record of an open pull request's alone claims where this plan finds GitHub renamed the file it is taken by (call 6).
    const renamed = renamedPlace(decisions.get(docId)) ?? (Object.hasOwn(leftAt, docId) ? leftAt[docId] : undefined);
    if (Object.keys(rec.paths ?? {}).length === 0 && rec.moved === undefined && rec.settling === undefined && renamed === undefined) continue;
    const doc: Shaped = docs.get(docId) ?? { shape: shapeOf(rec), page: "", kind: undefined, rels: undefined };
    const recorded = recordedFiles(doc, rec, ignored);
    for (const place of [rec.path, rec.moved, renamed]) {
      if (place === undefined || place === "") continue;
      if (doc.shape === "directory") claims.add(place);
      const at = footprintAt(doc, place, recorded, branch, ignored);
      for (const f of at.files.values()) claims.add(f.repoPath);
      for (const p of at.blocked) claims.add(p);
    }
  }
  return [...claims].sort(byString);
}

/** The version a revise goes onto: its record's, or a newer one that differs from it only in files never sent (ruling 4b-R35). */
const onto = (doc: InboundDoc, recorded: string): string => (doc.unsent !== undefined && doc.currentVersion !== null ? doc.currentVersion : recorded);

/**
 * What a revise goes onto, and, settling a pull request (call 6), the version it carried and the draft that goes with it, its record
 * agreeing GitHub's copy at `place`. One let go of instead is no settle.
 */
function ontoSettled(doc: InboundDoc, rec: InboundRecord, letGo: boolean, recorded: string, place: string): Pick<Extract<InboundAction, { kind: "revise" }>, "baseVersion" | "settle"> {
  const st = letGo ? undefined : rec.settling;
  if (!st) return { baseVersion: onto(doc, recorded) };
  return { baseVersion: st.version, settle: { place, ...(st.draft !== undefined ? { draft: st.draft } : {}) } };
}

/**
 * A `gone` mapping's records, its folder no longer on the branch: each keeps
 * only a decision that takes it into another mapping of the same owner,
 * followed or waiting there, since nothing else could ever answer GitHub's
 * move of it, and every other is no decision at all, so it stays exactly as
 * a folder gone from GitHub leaves it (ruling 5a-R15). Answers those kept.
 */
function departing(s: Scope, input: InboundInput, decided: Decided[], decisions: Map<string, Decision>): string[] {
  const { landing, waitsFor } = s;
  const gone = new Set(input.mappings.filter((m) => m.gone).map((m) => m.folderId));
  const out: string[] = [];
  for (const [docId, , rec] of decided) {
    if (!gone.has(rec.root)) continue;
    const elsewhere = (p: string | undefined) => {
      const at = p === undefined ? undefined : (landing(rec.root, p) ?? waitsFor(rec.root, p));
      return at !== undefined && at.folderId !== rec.root;
    };
    const d = decisions.get(docId)!;
    if ((d.kind === "relocate" && elsewhere(d.target)) || (d.kind === "hold" && elsewhere(d.hold.moved))) out.push(docId);
    else decisions.set(docId, { kind: "none" });
  }
  return out.sort(byString);
}

/**
 * Where each record of a mapping taking no changes this pass went, when
 * GitHub moved it into a served mapping of the same owner: by what that
 * mapping remembers, kept up with that mapping's own compare, else by the
 * place its record keeps, else by that mapping's own compare, the files of
 * one renamed from its place to one place there. Only a place that holds
 * its files, a rename may land on and .bikeshedignore doesn't leave alone,
 * and never for a document deleted for good. That mapping claims each, so
 * no arrival takes it, and remembers it, so the claim outlasts its own
 * compare moving on, until the record's own mapping is served and follows
 * it (ruling 5a-R15). Answers them, and the paths they claim.
 */
function parkedOf(s: Scope, input: InboundInput): { parked: NonNullable<InboundPlan["parked"]>; claims: string[] } {
  const { branch, ignored, records, lists, remembered, refusedPlace } = s;
  const parked: NonNullable<InboundPlan["parked"]> = {};
  const claims: string[] = [];
  const forgotten = new Set(input.forgotten ?? []);
  const served = input.mappings.filter((m) => !m.gone && m.ownerUid !== "").sort((a, b) => byString(a.folderId, b.folderId));
  // Each served mapping's own compare, the renames into it alone, as `movedOn` reads them.
  const into = new Map(served.map((m) => [m.folderId, renamesInto(lists.get(m.folderId), m.path)]));
  for (const docId of [...records.keys()].sort(byString)) {
    const rec = records.get(docId)!;
    const from = (input.resting ?? []).find((r) => r.folderId === rec.root);
    if (!from || from.ownerUid === "" || forgotten.has(docId) || Object.keys(rec.paths ?? {}).length === 0) continue;
    const shaped: Shaped = { shape: shapeOf(rec), page: "", kind: undefined, rels: undefined };
    const recorded = recordedFiles(shaped, rec, ignored);
    for (const m of served.filter((x) => x.ownerUid === from.ownerUid)) {
      const rn = into.get(m.folderId)!;
      const kept = remembered.get(docId)?.root === m.folderId ? remembered.get(docId)!.place : undefined;
      const places = [kept !== undefined ? (movedOn(rec, kept, rn) ?? kept) : undefined, rec.moved, movedOn(rec, rec.path, rn)];
      const place = places.find((p) => {
        if (p === undefined || p === null || !beneath(m.path, p) || refusedPlace(p, new Set([docId])) || ignored(p, shaped.shape === "directory")) return false;
        const at = footprintAt(shaped, p, recorded, branch, ignored);
        return at.files.size > 0 || at.blocked.length > 0;
      });
      if (place === undefined || place === null) continue;
      parked[docId] = { root: m.folderId, place, from: from.path };
      const at = footprintAt(shaped, place, recorded, branch, ignored);
      if (shaped.shape === "directory") claims.push(place);
      claims.push(...[...at.files.values()].map((f) => f.repoPath), ...at.blocked);
      break;
    }
  }
  return { parked, claims };
}

export function planInbound(input: InboundInput): InboundPlan {
  const s = scopeOf(input);
  const { chain } = s;
  const { decided, left, alone, forgotten, waiting, rehome } = partition(s);
  const { movedFolders, folderTarget } = wholeFolderMoves(s, decided, alone);
  // A pull request .bikeshedignore leaves alone, merged or closed, is let go of, never settled: what a merge left where Bikeshed has the
  // document becomes its record's GitHub side, as a stale let-go's does, its record otherwise as it is (decisions 4 and 8, ruling
  // 6a-R20). While the line stands the send refuses it `ignored`; once it goes, the record is decided with that side.
  const letGoSet = new Set<string>(forgotten);
  const leftMap = new Map<string, NonNullable<InboundPlan["left"]>[string]>();
  for (const docId of [...forgotten].sort(byString)) {
    const doc = s.docs.get(docId);
    const rec = s.records.get(docId)!;
    const kept = doc ? leftOnGitHub(s, docId, doc, rec, rec.settling!) : undefined;
    if (kept) leftMap.set(docId, kept);
  }
  const decisions = decisionsOf(s, decided, folderTarget, letGoSet, movedFolders, leftMap);
  const leaving = departing(s, input, decided, decisions);
  const gone = new Set(input.mappings.filter((m) => m.gone).map((m) => m.folderId));
  const leftAt = leftPlaces(s, left.filter(([, rec]) => !gone.has(rec.root)));
  const trashedFolders = wholeFolderTrash(s, decisions);
  const inTrashedFolder = (doc: InboundDoc) => chain(doc.folder).some((a) => trashedFolders.has(a));
  const { parked, claims: parkedClaims } = parkedOf(s, input);

  // ── The plan ───────────────────────────────────────────────────────────
  const claims = [...new Set([...claimsOf(s, decisions, leftAt, leftMap), ...parkedClaims])].sort(byString);
  const actions: InboundAction[] = [];
  const holds: Record<string, InboundHoldEntry> = {};
  const followedAt: Record<string, string> = {};
  const metAt: Record<string, string> = {};
  const deletes: InboundPlan["deletes"] = {};
  for (const m of input.mappings) deletes[m.folderId] = { count: 0, items: [] };
  const deleting = (docId: string, rec: InboundRecord) => deletes[rec.root].items.push({ docId, path: rec.path });
  const letGo = [...letGoSet].sort(byString);
  // What each let-go leaves its record, written with the let-go, and what a never-sent document's claim is now, written alone.
  const changedRecords = [...leftMap].sort(([a], [b]) => byString(a, b));
  const letGone = changedRecords.filter(([docId]) => letGoSet.has(docId));
  const reclaimed = changedRecords.filter(([docId]) => !letGoSet.has(docId));

  for (const [id, next] of movedFolders) {
    // Into another mapping of the same owner, it is that mapping's from then on, and so is everything it holds (ruling R85).
    const from = s.mappingOfFolder(id)!.folderId;
    const into = s.landing(from, next)!.folderId;
    actions.push({ kind: "moveFolder", folderId: id, toDir: dirOf(next), name: baseOf(next), ...(into !== from ? { into } : {}) });
  }
  for (const id of trashedFolders) actions.push({ kind: "trashFolder", folderId: id });
  for (const [docId, doc, rec] of decided) {
    const d = decisions.get(docId)!;
    const baseVersion = rec.version as string;
    if ((d.kind === "hold" || d.kind === "relocate") && d.followed !== undefined) followedAt[docId] = d.followed;
    if ((d.kind === "none" || d.kind === "revise") && d.met !== undefined) metAt[docId] = d.met;
    if (d.kind === "hold") {
      holds[docId] = d.hold;
    } else if (d.kind === "trash" || d.kind === "unplace") {
      // Settling, the Trash weighs Bikeshed's side against what the pull request carried (call 6).
      const st = letGoSet.has(docId) ? undefined : rec.settling;
      const as = d.kind === "trash" && st ? { as: { version: st.version, ...(st.draft !== undefined ? { draft: st.draft } : {}) } } : {};
      if (!inTrashedFolder(doc)) actions.push({ kind: d.kind, docId, ...as });
      deleting(docId, rec);
    } else if (d.kind === "revise") {
      // Settling, at its own place unless the plan names another.
      actions.push({ kind: "revise", docId, ...d.revise, ...ontoSettled(doc, rec, letGoSet.has(docId), baseVersion, d.settle?.place ?? rec.path) });
    } else if (d.kind === "relocate") {
      if (!folderTarget.has(docId)) {
        // A directory document's file name keeps its page's extension, so its directory is the one GitHub named. A template's or a
        // design's directory is its name, so its new name is GitHub's directory, exactly.
        const stem = directoryOf(doc.kind, doc.fileName);
        const extension = doc.shape === "directory" && doc.fileName.startsWith(stem) ? doc.fileName.slice(stem.length) : "";
        const fileName = baseOf(d.target) + extension;
        // Into another mapping of the same owner, it is that mapping's from then on (ruling R85).
        const into = s.landing(rec.root, d.target)!.folderId;
        if (dirOf(d.target) === dirOf(d.from)) actions.push({ kind: "rename", docId, fileName });
        else actions.push({ kind: doc.placedBy !== undefined ? "place" : "move", docId, toDir: dirOf(d.target), fileName, ...(into !== rec.root ? { into } : {}) });
      }
      if (d.revise) actions.push({ kind: "revise", docId, ...d.revise, ...ontoSettled(doc, rec, letGoSet.has(docId), baseVersion, d.target) });
    }
  }

  for (const d of Object.values(deletes)) {
    d.count = d.items.length;
    d.items.sort((a, b) => byString(a.path, b.path) || byString(a.docId, b.docId));
  }
  const idOf = (a: InboundAction) => ("docId" in a ? a.docId : a.folderId);
  actions.sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind) || byString(idOf(a), idOf(b)));
  // Each waits for the mapping that takes no changes this pass, by its path, as one moving from a paused one does (ruling R70).
  for (const [docId, path] of waiting) holds[docId] = { reason: "folder-paused", detail: [path] };
  // Where a served mapping remembered a record went, or where its own compare says it went since, found again now the record's own
  // mapping is served: its record keeps it from now on.
  const adopted: Record<string, string> = {};
  for (const [docId, , rec] of decided) {
    const at = renamedPlace(decisions.get(docId));
    if (at !== undefined && rememberedPlaces(s, docId, rec).includes(at)) adopted[docId] = at;
  }
  return {
    actions,
    holds,
    deletes,
    leftAt,
    followed: followedAt,
    metAt,
    ...(alone.size > 0 ? { alone: [...alone].sort(byString) } : {}),
    ...(letGo.length > 0 ? { letGo } : {}),
    ...(letGone.length > 0 ? { left: Object.fromEntries(letGone) } : {}),
    ...(reclaimed.length > 0 ? { reclaimed: Object.fromEntries(reclaimed) } : {}),
    ...(waiting.size > 0 ? { waiting: [...waiting.keys()].sort(byString) } : {}),
    ...(Object.keys(rehome).length > 0 ? { rehome } : {}),
    ...(Object.keys(parked).length > 0 ? { parked } : {}),
    ...(leaving.length > 0 ? { departing: leaving } : {}),
    ...(Object.keys(adopted).length > 0 ? { adopted } : {}),
    claims,
  };
}
