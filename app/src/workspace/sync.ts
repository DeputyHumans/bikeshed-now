// SPDX-License-Identifier: Apache-2.0
// Every word GitHub sync says about an item, in one place: chips, reasons, pauses, audiences, filings, what connecting brings in, the comments banner, a file name and a folder's README (SPEC §27).

import type { DocMeta, DocSync, FolderMeta, ItemReason, ItemState, PageReason, Role, SyncState } from "../types";
import { gitHubHas, placeOnGitHub, syncRootOf as rootMarker, type GitHubRepo, type PreviewCounts, type PreviewRow } from "../github";
import type { IconName } from "../components/Icon";
import { isTrashed } from "../trash";
import { isDocEditor, type RoleRecord } from "../roles";
import { isExpired } from "../expiry";
import { kindOf } from "./spaces";

/**
 * Nothing else in the app spells a sync sentence. The server says a reason as
 * a code and these words say it, so there is one copy to keep right.
 */

/** "Handbook", "Handbook and Policies", "Handbook, Policies and Eng notes". */
function listed(names: string[]): string {
  if (names.length <= 1) return names[0] ?? "";
  return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

/** The repository an item's root names, or null where the root isn't in the list or names none: a link to a commit needs it. */
export function repoOf(sync: { root: string } | undefined, folders: readonly FolderMeta[]): string | null {
  return rootMarker(rootOf(sync, folders))?.repo ?? null;
}

/** A mapping being disconnected, by its root's marker: it sends nothing more, so no sentence may promise that it will. */
export function disconnecting(root: FolderMeta | null | undefined): boolean {
  return rootMarker(root)?.state === "removing";
}

/** The root folder an item's marker names, if the person's list holds it. A shared item may sit in a tree whose root they cannot see. */
export function rootOf(marker: { root: string } | undefined, folders: readonly FolderMeta[]): FolderMeta | null {
  if (!marker) return null;
  return folders.find((f) => f.folderId === marker.root) ?? null;
}

/**
 * Why a mapping is paused and what to fix, as words that follow "is paused:",
 * or null for a reason this page does not know. Every reason but the owner's
 * own is the reconciler's to clear, and a pass checks it again on Sync now,
 * so where that button is beside the words (`act`), they end by saying to
 * choose it once the cause is put right (functions/src/lib/github/mappings.ts
 * `why`). A branch's rules, a branch gone, a .bikeshedignore too large, a
 * folder gone from GitHub and many documents removed at once say what to do
 * instead: the last ends only by one of the two answers the manage view
 * offers in Sync now's place.
 */
export function pauseWhy(reason: string | undefined, repo: string, name: string, act = true, branch?: string): string | null {
  const then = act ? ", then choose Sync now" : "";
  switch (reason) {
    case "by-owner":
      // Neutral: whoever manages it may have paused it, its owner or the person who connected it.
      return "it was paused by hand. Resume it to carry on.";
    case "flag-off":
      return `GitHub sync was turned off on this Bikeshed. Wait until it's back on${then}.`;
    case "app-removed":
      return `Bikeshed's GitHub App can't reach ${repo} any more. Install the App on ${repo} again${then}.`;
    case "repo-gone":
      return `${repo} was deleted, or Bikeshed's GitHub App can't see it any more. Bring it back${then}; if it's gone for good, remove this folder's sync.`;
    case "archived":
      return `${repo} is archived on GitHub. Unarchive it${then}.`;
    case "protected":
      // Sync now sits beside it, as for every pause the system makes, and says only what to put right: Bikeshed tries again by itself.
      return `GitHub refused Bikeshed's push to ${branch || "the branch"}. Let Bikeshed's App bypass the branch's rules, or connect another branch.`;
    case "write-refused":
      return `GitHub refused Bikeshed's write to ${repo}. Check that Bikeshed's App can still write to it${then}.`;
    case "tree-too-large":
      // A synced folder's own part of the branch is read whole; the rest of the branch, however large, never is.
      return `A folder synced with ${branch || "the branch"} holds more files on GitHub than Bikeshed can list at once. Keep fewer files in it, or sync a smaller folder${then}.`;
    case "visibility":
      return `${repo} can be read by more people on GitHub than ${name} can here. Make ${name} public, or the repository private${then}.`;
    case "trashed":
      return `${name} is in the Trash. Restore it${then}.`;
    case "owner":
      return `${name} syncs as the account that connected it, which no longer owns it, or can't sign in or use GitHub sync. Put that right${act ? `${then};` : ","} or remove this folder's sync and connect it again yourself.`;
    case "branch-gone":
      // The reconciler clears it when the branch is back, or the connection moves to another: Sync now is not what ends it.
      return `${branch || "The branch"} is gone from ${repo}. Nothing was removed here. Put the branch back, or connect another branch.`;
    case "read-refused":
      return `GitHub refused to let Bikeshed read ${branch || "the branch"} in ${repo}. Check that Bikeshed's App can still read it${then}.`;
    case "ignore-too-large":
      // The push that makes it smaller clears it, as every kick reads it again: Sync now is not what ends it.
      return `.bikeshedignore in ${repo} is too large or too complex for Bikeshed to check, so Bikeshed can't tell what to leave alone. Nothing was changed. Make it smaller or simpler on GitHub.`;
    case "path-gone":
      // Both clear without Sync now: a push putting it back, Put them back on GitHub, or a removal.
      return `Its folder on GitHub is gone from ${branch || "the branch"}. Nothing was removed here. Put it back on GitHub, choose Put them back on GitHub, or remove this folder's sync.`;
    case "deletes":
      return "GitHub removed many of its documents, so the latest weren't removed here. Choose Put them in the Trash to remove them here too, or Put them back on GitHub.";
    default:
      return null;
  }
}

/**
 * What a `deletes` pause names in the manage view: how many documents GitHub removed, from where, and in which commit; and how many
 * it had removed in the day before, which went here too, when any did.
 */
export const removedLine = (count: number, path: string, head: string, earlier = 0) =>
  `GitHub removed ${count} ${count === 1 ? "document" : "documents"} from ${pathWords(path)} in ${head.slice(0, 7)}.${earlier > 0 ? ` ${earlier} more, removed in the day before, ${earlier === 1 ? "was" : "were"} removed here too.` : ""}`;

/** After a list that holds fewer than there are: how many more it would have held. */
export const andMore = (k: number) => `and ${k} more`;

/** A paused mapping's state line: the pause, and what to fix; with `act`, then Sync now, which sits beside it. */
export function pausedWords(reason: string | undefined, repo: string, name: string, act = true, branch?: string): string {
  if (reason === "by-owner") return "Paused. Resume it to carry on.";
  const why = pauseWhy(reason, repo, name, act, branch);
  return why ? `Paused. ${why}` : "Paused.";
}

/**
 * Who can read a repository on GitHub, by its visibility, in the connect
 * dialog. Its sentences name the repository, since a person is choosing one
 * there; `WHO` below says the same of an item whose line already names it, so
 * its words leave the repository out.
 */
export function onGitHub(repo: GitHubRepo): string {
  if (repo.visibility === "public") return `Public: ${repo.fullName}. Anyone can read it.`;
  if (repo.visibility === "internal") return `Internal: ${repo.fullName}. Everyone in its organisation on GitHub can read it.`;
  return `Private: ${repo.fullName}. Only the people with access to it on GitHub can read it.`;
}

const WHO: Record<string, string> = {
  public: "Public: anyone can read it.",
  internal: "Internal: everyone in its organisation on GitHub can read it.",
  private: "Private: only the people with access to it on GitHub can read it.",
};
const WHO_UNKNOWN = "Who can read it there is set on GitHub.";

/** Where an item's repository is said, or its fallback: the repository when the root is known, else GitHub. */
export function gitHubAudience(root: FolderMeta | null): { line: string; who: string } | null {
  if (!root) return { line: "GitHub", who: WHO_UNKNOWN };
  const marker = rootMarker(root);
  if (!marker?.repo) return null;
  return { line: `${marker.repo} on GitHub`, who: (marker.visibility && WHO[marker.visibility]) || WHO_UNKNOWN };
}

/** The first-publish sentence, after the readership's. */
export function audienceSentence(root: FolderMeta | null): string {
  const repo = rootMarker(root)?.repo;
  return repo ? `It also goes to ${repo} on GitHub.` : "It also goes to GitHub.";
}

/** The audience an item with a marker has on GitHub, or undefined for one with none (O2). The root unknown to the caller reads as GitHub alone. */
export function itemAudience(
  sync: { root: string; conn?: string; via?: string } | undefined,
  folders: readonly FolderMeta[],
): { line: string; who: string; via?: string; repo?: string } | undefined {
  if (!sync?.conn) return undefined;
  const audience = gitHubAudience(rootOf(sync, folders)) ?? gitHubAudience(null)!;
  if (!sync.via) return audience;
  // A listing carries it: the Share dialog says which, and where.
  const repo = rootMarker(rootOf(sync, folders))?.repo;
  return { ...audience, via: sync.via, ...(repo ? { repo } : {}) };
}

/** The warning on a synced root whose repository more people can read than the folder, or null for anything else. */
export function visibilityWarning(folder: Pick<FolderMeta, "folderId" | "name" | "sync">): string | null {
  const marker = rootMarker(folder);
  if (!marker || (marker.visibility !== "public" && marker.visibility !== "internal")) return null;
  return `${marker.repo ?? "The repository"} is ${marker.visibility} on GitHub, so ${folder.name} has to stay public. Any other choice pauses its sync.`;
}

/**
 * What moving an item from one folder to another does on GitHub, one sentence
 * for each thing it does; none when neither folder is in a synced tree, or in
 * one whose mapping is being disconnected, which sends nothing more. A
 * document's folder that the person's list doesn't hold (`from` unknown)
 * speaks through the document's own marker unless that marker syncs it through a placement or grant, which moving its home leaves in place, and names the repository only
 * where its root is in the list.
 */
export function moveWords(
  from: FolderMeta | null | undefined,
  to: FolderMeta | null | undefined,
  folders: readonly FolderMeta[],
  doc?: { sync?: { root: string; conn?: string; via?: string } },
): string[] {
  const sending = (f: FolderMeta | null | undefined) => (f?.sync?.conn && !disconnecting(rootOf(f.sync, folders)) ? f.sync : undefined);
  const own = doc?.sync?.conn && !doc.sync.via && !disconnecting(rootOf(doc.sync, folders)) ? doc.sync : undefined;
  const a = from ? sending(from) : own;
  const b = sending(to);
  if (a && b && a.root === b.root) return ["It moves on GitHub too."];
  const lines: string[] = [];
  if (a) {
    const repo = rootMarker(rootOf(a, folders))?.repo;
    lines.push(`Moving it out of ${from ? from.name : "its folder"} removes it from ${repo ? `${repo} on GitHub` : "GitHub"}. GitHub's history keeps it.`);
  }
  if (b && to) {
    const root = rootOf(b, folders);
    const repo = rootMarker(root)?.repo;
    lines.push(`Moving it into ${to.name} sends it to ${repo ? `${repo} on GitHub` : "GitHub"}. ${(gitHubAudience(root) ?? gitHubAudience(null))!.who}`);
  }
  return lines;
}

/** Whether a synced folder is one a document can go to: in a tree, whose mapping is not being taken apart. */
function sendsTo(folder: FolderMeta | null | undefined, folders: readonly FolderMeta[]): boolean {
  return Boolean(folder?.sync?.conn) && !disconnecting(rootOf(folder!.sync, folders));
}

/** The principals a document's grant lists hold, for the folder grants a listing gives (ADR 0055). */
const grantedTo = (doc: Partial<Pick<DocMeta, "viewers" | "editors" | "suggesters" | "approvers">>, folderId: string) =>
  [doc.viewers, doc.editors, doc.suggesters, doc.approvers].some((list) => list?.includes(`folder:${folderId}`));

/**
 * Why a document listed in this synced folder is not on GitHub through it, or
 * null. Decided only from what a list already holds: its placements, its
 * `folder:` grants and its marker, so nothing here asks the server for
 * anything (O3). It says "not on GitHub" only where that is certain: no marker
 * and no grant for this folder, or a marker of a mapping that carries it
 * already and is in step. A grant with no marker yet, or a document held,
 * says nothing here, and its own chip speaks.
 */
export function notOnGitHub(
  doc: Pick<DocMeta, "folderId" | "sync" | "unpublished" | "trashed"> & Partial<Pick<DocMeta, "placements" | "viewers" | "editors" | "suggesters" | "approvers">>,
  folder: FolderMeta | null | undefined,
  folders: readonly FolderMeta[],
): ChipWords | null {
  if (!folder || !sendsTo(folder, folders) || doc.unpublished || isTrashed(doc)) return null;
  if (doc.folderId === folder.folderId || !doc.placements?.some((p) => p.folderId === folder.folderId)) return null;
  const label = "Not on GitHub";
  const sync = doc.sync;
  if (sync?.conn) {
    if (sync.via === folder.folderId || sync.state !== "synced") return null;
    const name = folders.find((f) => f.folderId === (sync.via ?? doc.folderId))?.name;
    return { kind: "notsent", label, explanation: name ? `It's on GitHub through ${name}.` : "It's on GitHub through another folder.", icon: "sync" };
  }
  if (sync || grantedTo(doc, folder.folderId)) return null;
  return { kind: "notsent", label, explanation: `Added without giving ${folder.name}'s people access, so it isn't on GitHub.`, icon: "sync" };
}

/**
 * Why a repository withholds a document somebody else listed in it, by the
 * repository's visibility on its root's marker: public or internal, it takes
 * only a document public now (`public-repo`, SPEC §27). Where that visibility
 * isn't known here, or reads private while the hold stands, a pass behind,
 * only what the hold itself makes certain is said.
 */
function withholding(repo: string, visibility: string | undefined): string {
  if (visibility === "public") return `${repo} is public and this document isn't`;
  if (visibility === "internal") return `${repo} is internal and this document isn't public`;
  return `${repo} isn't private, and this document isn't public`;
}

/** What taking a document out of the listing it syncs through does on GitHub: in Share, on that listing's row, and in Move. */
export const removalWords = (repo: string | undefined) => `Removing it also removes it from ${repo ?? "the repository"} on GitHub. GitHub's history keeps it.`;

/** What Share adds to the row of the listing a document syncs through, after who added it. */
export const listingOnGitHub = (repo: string) => `on GitHub: ${repo}`;

/**
 * What filing a shared document in a folder does on GitHub, before it is done,
 * from what the dry run says: what its people get (`role`; undefined until it
 * has answered), and, for a synced folder, `github`. That is `through`, the
 * folder it would sync through instead, since one copy goes and its home in a
 * synced tree or its oldest listing that gives access comes first, held or
 * refused there or not (ruling R45); or else `withheld`, whether the folder's
 * repository would withhold it by the send's own rule: a public or internal
 * repository takes only a document public now, by its own level or its home
 * folder's, and never one past its date, with `paused` while GitHub sync is
 * turned off. Without that answer no send is promised. The listing it
 * replaces carries nothing once it is gone.
 */
export function filingWords(args: {
  target: FolderMeta | null | undefined;
  role: Role | null | undefined;
  doc: Pick<DocMeta, "sync" | "folderId">;
  current: FolderMeta | null | undefined;
  folders: readonly FolderMeta[];
  github?: { withheld: boolean; paused?: true } | { through: string };
}): string[] {
  const { target, role, doc, current, folders, github } = args;
  if (role === undefined) return [];
  const lines: string[] = [];
  // Only a document GitHub holds is "on GitHub": one held or refused through a listing is not there.
  const sync = doc.sync?.conn && doc.sync.state === "synced" ? doc.sync : undefined;
  if (sync && current && sync.via === current.folderId && target?.folderId !== current.folderId) {
    lines.push(removalWords(rootMarker(rootOf(sync, folders))?.repo));
  }
  if (!target || !sendsTo(target, folders)) return lines;
  const root = rootOf(target.sync, folders);
  const nameOf = (folderId: string | null | undefined) => folders.find((f) => f.folderId === folderId)?.name ?? "another folder";
  // The listing being replaced is not "elsewhere": it is going.
  const elsewhere = sync && !(current && sync.via === current.folderId) ? sync : undefined;
  if (github && "through" in github) {
    // On GitHub through that very folder, it says so; held, refused or not yet sent there, only that it syncs through it.
    if (elsewhere && (elsewhere.via ?? doc.folderId) === github.through) return [...lines, `It's already on GitHub through ${nameOf(github.through)}, so it won't go again.`];
    return [...lines, `It won't go to GitHub from ${target.name}: it syncs through ${nameOf(github.through)} instead.`];
  }
  if (!github && elsewhere) return [...lines, `It's already on GitHub through ${nameOf(elsewhere.via ?? doc.folderId)}, so it won't go again.`];
  if (role === null) return [...lines, `It won't go to GitHub, since ${target.name}'s people get no access.`];
  const marker = rootMarker(root);
  if (!github) return lines;
  if (github.withheld) return [...lines, `It won't go to GitHub: ${withholding(marker?.repo ?? "the repository", marker?.visibility)}.`];
  // A paused mapping, or GitHub sync turned off, which the dry run says: nothing goes until it syncs again, and then this does.
  if (marker?.state === "paused" || github.paused) return [...lines, `It goes to ${marker?.repo ?? "the repository"} on GitHub once ${target.name} syncs again.`];
  return [...lines, audienceSentence(root)];
}

/** What a chip says: its label, the sentence behind it, and its mark; `name` its accessible name where the label alone doesn't say it. */
export interface ChipWords {
  kind: "github" | "syncing" | "waiting" | "refused" | "partial" | "conflict" | "paused" | "connecting" | "disconnecting" | "attention" | "arriving" | "sending" | "notsent";
  label: string;
  explanation: string;
  icon: IconName;
  name?: string;
  /** A conflict's pull request, once it has a number and its repository is known: the chip opens it on GitHub. */
  pull?: { repo: string; number: number };
}

const NOT_AS_HERE = "It isn't on GitHub as it is here.";

/** A document .bikeshedignore leaves alone: nothing of it goes, and nothing of it there is removed, the Trash included. */
const IGNORED_FACT = ".bikeshedignore leaves it out, so it doesn't sync.";

/** When GitHub's waiting change comes in once nothing in Bikeshed holds it: the next pass, which these two start. */
const NEXT_PASS = "the change comes in soon after the document is next opened, or at the next push to GitHub.";

/** Every reason and every state the app words, so what a list from the server says is narrowed rather than cast. */
const REASONS: Record<ItemReason, true> = {
  editing: true,
  suggestion: true,
  accepted: true,
  expired: true,
  "no-access": true,
  "credential-on-github": true,
  "too-large-on-github": true,
  "lfs-on-github": true,
  "link-on-github": true,
  "invalid-on-github": true,
  "unreadable-on-github": true,
  "page-gone-on-github": true,
  "removed-on-github": true,
  "moved-on-github": true,
  "move-refused-on-github": true,
  "changed-on-github": true,
  "taken-on-github": true,
  credential: true,
  "folder-name": true,
  "name-clash": true,
  name: true,
  "too-large": true,
  "paths-too-long": true,
  "public-repo": true,
  "folder-paused": true,
  ignored: true,
  "shared-file": true,
};
const STATES: Record<ItemState, true> = { synced: true, held: true, refused: true, partial: true, conflict: true };
const isReason = (r: unknown): r is ItemReason => typeof r === "string" && Object.hasOwn(REASONS, r);
const isState = (s: unknown): s is ItemState => typeof s === "string" && Object.hasOwn(STATES, s);

/**
 * Names a reason's words may need that the marker does not hold: the repository and who can read it there, the folder that lists
 * the document, and who added it. `pathShown`: the caller prints the document's path before the words (the manage view), so the
 * words that would start with it say "It" instead, naming it once.
 */
export interface ItemContext {
  repo?: string;
  visibility?: string;
  folder?: string;
  adder?: string;
  pathShown?: boolean;
}

/**
 * The fact a reason states, and what to do about it. A chip shows the fact
 * alone; a banner for owners and editors adds the fix. `{file}` is the first
 * entry of `detail`, or `path` when the record names nothing else. A
 * document GitHub removed whole, or renamed, while it waited names its own
 * `path` instead, where Bikeshed last sent it and GitHub has nothing now.
 */
export function itemWords(
  reason: ItemReason | undefined,
  state: ItemState | undefined,
  sync: Pick<DocSync, "path" | "detail" | "pr" | "there" | "shape"> & { via?: string },
  ctx: ItemContext = {},
): { fact: string; fix: string } {
  if (state === "conflict") return conflictWords(reason, sync);
  // A document listed in somebody's folder syncs through that listing: three of its reasons are said for the folder and the person who added it.
  const placed = typeof sync.via === "string" && sync.via !== "";
  const where = ctx.folder ?? "that folder";
  const detail = (sync.detail ?? []).filter((d) => typeof d === "string" && d !== "");
  const file = detail[0] ?? sync.path ?? "";
  const named = detail.length > 0 ? detail : sync.path ? [sync.path] : [];
  const files = listed(named);
  const many = named.length > 1;
  // GitHub's change "to a.md", or just GitHub's change where the record names no file; and a file at the head of a sentence.
  const to = file ? ` to ${file}` : "";
  const aFile = file || "A file";
  switch (reason) {
    // Only a pass brings GitHub's change in, and none of these ways out starts one: opening the document asks for one, and
    // a push to the branch starts one. A draft, or a newer version, is a change here too, and GitHub's change never overwrites one:
    // changed on both sides, it goes in a pull request (lib/github/pulls.ts).
    case "editing":
      return { fact: `Someone is editing it in Bikeshed, so GitHub's change${to} waits until they've finished.`, fix: `Once the editor is closed and no draft is left, ${NEXT_PASS} If a draft is left, Bikeshed opens a pull request on GitHub with its copy instead.` };
    case "suggestion":
      return {
        fact: `A suggestion is waiting on it in Bikeshed, so GitHub's change${to} waits.`,
        fix: `Once the suggestion is rejected or withdrawn, ${NEXT_PASS} If it's accepted, Bikeshed opens a pull request on GitHub with this document's copy instead.`,
      };
    case "accepted":
      return { fact: `Accepted suggestions are waiting in its draft, so GitHub's change${to} waits.`, fix: "Bikeshed opens a pull request on GitHub with this document's copy, its draft included, at the next sync." };
    case "expired":
      return { fact: `It has expired in Bikeshed, so GitHub's change${to} waits.`, fix: "Its owner can change or clear its expiry." };
    case "no-access":
      return {
        fact: `The person who connected this folder can't edit it, so GitHub's change${to} waits.`,
        fix: placed ? `Give them edit access, or take it out of ${where}.` : "Give them edit access, or move it out of this synced folder.",
      };
    case "credential-on-github":
      return { fact: `${aFile} on GitHub looks like it holds a key or token, so Bikeshed won't take this change.`, fix: "Remove it from the file on GitHub." };
    case "too-large-on-github":
      return { fact: `${aFile} on GitHub is larger than Bikeshed takes, so this change waits.`, fix: "Make it smaller on GitHub, or leave it out with .bikeshedignore." };
    case "lfs-on-github":
      return { fact: `${aFile} is in Git LFS on GitHub, which Bikeshed can't read, so this change waits.`, fix: "Keep it in the repository itself, not in LFS." };
    case "link-on-github":
      return { fact: `${aFile} on GitHub is now a link or a submodule, which Bikeshed can't take, so this change waits.`, fix: "Make it an ordinary file on GitHub again." };
    case "invalid-on-github":
      return { fact: `Bikeshed can't take GitHub's change${to} as it stands, so it waits.`, fix: "Correct the file on GitHub, and the change comes in." };
    case "unreadable-on-github":
      // GitHub refused the file, served other bytes, or didn't serve it in time three times over. One it refused or served
      // wrongly is asked for again by the next pass; one it didn't serve in time is not asked for again for an hour, unless
      // Sync now, which makes the connection forget it, so the pass it starts asks at once.
      return {
        fact: file ? `Bikeshed couldn't read ${file} from GitHub, so GitHub's change waits.` : "Bikeshed couldn't read a file of GitHub's change, so it waits.",
        fix: "Choose Sync now to try again at once. Otherwise Bikeshed tries again at a later sync.",
      };
    case "page-gone-on-github":
      return {
        fact: file ? `Its page, ${file}, is gone from GitHub, but other files of it are still there.` : "Its page is gone from GitHub, but other files of it are still there.",
        fix: "Put the page back on GitHub, or remove the rest there too.",
      };
    case "removed-on-github":
      return {
        fact: "It was removed from GitHub, and only its owner can put it in the Trash here.",
        fix: "Its owner can put it in the Trash, or move it out of this synced folder to keep it.",
      };
    case "moved-on-github":
      return {
        fact: file
          ? `It was moved on GitHub to ${file}, and only ${placed ? (ctx.adder ?? "the person who added it") : "its owner"} can move it here.`
          : `It was moved on GitHub, and only ${placed ? (ctx.adder ?? "the person who added it") : "its owner"} can move it here.`,
        fix: placed ? "They can move it to match, or it can be moved back on GitHub." : "Its owner can move it to match, or it can be moved back on GitHub.",
      };
    case "move-refused-on-github":
      // Its owner's own, or the place itself: a name taken there, or a folder they can't put it in. What's in the way, moving it says.
      return {
        fact: file ? `It was moved on GitHub to ${file}, and Bikeshed couldn't make the same move here, so GitHub's change waits.` : "It was moved on GitHub, and Bikeshed couldn't make the same move here, so GitHub's change waits.",
        fix: "Try moving it there in Bikeshed to see what's in the way, or move it back on GitHub.",
      };
    case "public-repo":
      return {
        fact: `${withholding(ctx.repo ?? "The repository", ctx.visibility)}, so it isn't on GitHub.`,
        fix: `Its owner can make it public, or it can be taken out of ${where}.`,
      };
    case "ignored":
      // Left alone whole, or only some of its files, which stay as each side has them while the rest syncs.
      return {
        fact: state === "partial" ? `.bikeshedignore leaves ${file || "a file"} out, so it stays as it is on each side, and the rest of this document syncs.` : IGNORED_FACT,
        fix: "Remove the line that matches it from .bikeshedignore.",
      };
    case "shared-file":
      // A copy of a file another page that came from GitHub writes: Bikeshed's change to it stays here, and that page's goes.
      return {
        fact: `A change here to ${file || "a file"} stays in Bikeshed: another page shows it too, and GitHub takes it only from that page.`,
        fix: `Change ${file || "it"} on GitHub instead.`,
      };
    case "folder-paused": {
      // The folder on GitHub that waits, by its path: never the document's own, which `file` would fall back to.
      const paused = pathWords(detail[0] ?? "");
      return {
        fact: `It waits until ${paused} on GitHub syncs again, and its copy there stays as it is until then.`,
        fix: `Whoever manages ${paused} can see why it's paused and what clears it.`,
      };
    }
    case "changed-on-github": {
      // GitHub holds none of it, or holds it only somewhere other than where Bikeshed last sent it: removed, or renamed, while it
      // waited, which "changed" would misstate (ruling 5a-R57). A status that doesn't say where GitHub has it says what it always said.
      // Where GitHub has it is decided in one place (app/src/github.ts `placeOnGitHub`), which its links use too.
      const place = placeOnGitHub(sync);
      if (place === null) {
        return {
          fact: `${(!ctx.pathShown && (sync.path || file)) || "It"} was removed on GitHub after Bikeshed last sent it, and this document has changed here since. Bikeshed doesn't put back on its own what was removed there, so its newer versions stay here for now.`,
          fix: "To keep it, put it back on GitHub. To let it go, move this document to the Trash.",
        };
      }
      const own = sync.path;
      // A directory GitHub moved to a place its status doesn't name yet: never a file inside it as where it went (ruling 5b-R32).
      if (place === false) {
        return {
          fact: `${ctx.pathShown ? "It" : own || file || "It"} was renamed on GitHub after Bikeshed last sent it, and this document has changed here since. Bikeshed never overwrites a change made there, so its newer versions stay here for now.`,
          fix: "Open it on GitHub to see where it went.",
        };
      }
      if (place !== undefined && own && place !== own) {
        return {
          fact: `${ctx.pathShown ? "It" : own} was renamed on GitHub to ${place} after Bikeshed last sent it, and this document has changed here since. Bikeshed never overwrites a change made there, so its newer versions stay here for now.`,
          fix: "Open it on GitHub to see where it went.",
        };
      }
      return {
        fact: `${file || "A file"} was changed on GitHub after Bikeshed last sent it. Bikeshed never overwrites a change made there, so this document's newer versions stay here for now.`,
        fix: "Open it on GitHub to see the change.",
      };
    }
    case "taken-on-github":
      return {
        fact: `There's already a file at ${file || "that path"} on GitHub that Bikeshed didn't put there, and Bikeshed won't overwrite it.`,
        fix: "Move or delete it on GitHub, and this document goes there next time.",
      };
    case "credential":
      return {
        fact: `${file || "A file"} looks like it holds a key or token, so none of this document goes to GitHub.`,
        fix: "Take it out and publish a new version.",
      };
    case "folder-name":
      return {
        fact: file ? `A folder above it, ${file}, has a name GitHub can't use, so none of this document goes there.` : "A folder above it has a name GitHub can't use, so none of this document goes there.",
        fix: "Rename that folder.",
      };
    case "name-clash":
      return {
        fact: sync.path
          ? `Its name on GitHub, ${sync.path}, is already taken in its folder, by another item or by one in the Trash, so it isn't sent.`
          : "Its name on GitHub is already taken in its folder, by another item or by one in the Trash, so it isn't sent.",
        fix: "Rename its file, or move it to another folder.",
      };
    case "name":
      if (files === "") {
        return {
          fact:
            state === "partial"
              ? "GitHub can't take the names of some of its files, so they stay in Bikeshed. The rest of the document is on GitHub."
              : "GitHub can't take the names of some of its files, so none of this document goes there.",
          fix: "Rename them in a new version.",
        };
      }
      if (!many) {
        return {
          fact:
            state === "partial"
              ? `GitHub can't take this file name, so it stays in Bikeshed: ${files}. The rest of the document is on GitHub.`
              : `GitHub can't take this file name, so none of this document goes there: ${files}.`,
          fix: "Rename it in a new version.",
        };
      }
      return {
        fact:
          state === "partial"
            ? `GitHub can't take these file names, so they stay in Bikeshed: ${files}. The rest of the document is on GitHub.`
            : `GitHub can't take these file names, so none of this document goes there: ${files}.`,
        fix: "Rename them in a new version.",
      };
    case "too-large":
      return many
        ? {
            fact: `${files} are over 20 MB, the most Bikeshed syncs with GitHub, so they stay in Bikeshed. The rest of the document is on GitHub.`,
            fix: "Make them smaller in a new version, or leave them here.",
          }
        : {
            fact: `${files || "A file"} is over 20 MB, the most Bikeshed syncs with GitHub, so it stays in Bikeshed. The rest of the document is on GitHub.`,
            fix: "Make it smaller in a new version, or leave it here.",
          };
    case "paths-too-long":
      return {
        fact: "Its files' paths on GitHub are too long for Bikeshed to keep track of, so none of it goes there.",
        fix: "Shorten the names of the folders above it.",
      };
    default:
      return { fact: NOT_AS_HERE, fix: "" };
  }
}

/** The button a conflict's banner opens its pull request with. */
export const pullButton = (n: number) => `Open pull request #${n}`;

/**
 * A conflict's words (SPEC §27): changed on both sides, Bikeshed's copy carried in a pull request on GitHub, which merging or
 * closing settles. Before its pull request has a number, only that Bikeshed is opening one. For one never sent, `{other}` is the
 * file GitHub has at its path: the first entry of `detail`, or its own path. A directory document never sent whose folder on
 * GitHub holds a file more, or other bytes for one of its own (ruling 5a-R33), names a file inside its own path, which is no file
 * of the same name: its words name the folder there instead, and what merging and closing do to it.
 */
function conflictWords(reason: ItemReason | undefined, sync: Pick<DocSync, "path" | "detail" | "pr">): { fact: string; fix: string } {
  const n = sync.pr;
  if (n === undefined) return { fact: "It changed in Bikeshed and on GitHub. Bikeshed is opening a pull request with its copy.", fix: "" };
  if (reason === "taken-on-github") {
    const other = (sync.detail ?? []).find((d) => typeof d === "string" && d !== "") ?? sync.path ?? "A file";
    if (sync.path && other.startsWith(`${sync.path}/`)) {
      return {
        fact: `${sync.path} on GitHub has this name too, and what's in it differs from this document. Pull request #${n} on GitHub has this document's copy.`,
        fix: "Merge it to make this document the folder there, or close it to make GitHub's folder this document's next version.",
      };
    }
    return {
      fact: `${other} on GitHub has this name too. Pull request #${n} on GitHub has this document's copy.`,
      fix: "Merge it to make this document the file there, or close it to make GitHub's file this document's next version.",
    };
  }
  return {
    fact: `It changed in Bikeshed and on GitHub. Pull request #${n} on GitHub has Bikeshed's copy.`,
    fix: "Merge it to keep Bikeshed's changes, or close it to keep GitHub's.",
  };
}

/** The pull request a mapping's attention entry names: a conflict's number, a whole number above nought, or none. */
export function attentionPull(a: { state: string; pr?: unknown }): number | null {
  return a.state === "conflict" && typeof a.pr === "number" && Number.isSafeInteger(a.pr) && a.pr > 0 ? a.pr : null;
}

/**
 * One entry of a mapping's attention list, as the manage view says it: its
 * reason's fact, naming what the entry's `detail` names and never the
 * document's path, which the view prints before it. An entry written before
 * `detail` was carried names nothing ("A file", "A folder above it"), and a
 * reason or state the app doesn't know is said as any unknown reason is. A
 * conflict's words are told its path, which is how they tell a folder from a
 * file (`conflictWords`), and so are the words of an entry that says where
 * GitHub has it (`there`, the one path that decides them), which say it was
 * removed or renamed there as the banner does, but as "It", since the view
 * prints its path before them, and told the shape its record has it in
 * (`shape`), so a directory named like a page is never said to have gone to a
 * file inside it; one written before `there` was carried says what it always
 * said, and one written before `shape` is read by its path's name.
 */
export function attentionFact(a: { state: string; reason: string; path?: unknown; detail?: readonly unknown[]; there?: readonly unknown[]; shape?: unknown; pr?: unknown }): string {
  const detail = (a.detail ?? []).filter((d): d is string => typeof d === "string");
  const pr = attentionPull(a);
  const there = Array.isArray(a.there) ? { there: a.there.filter((p): p is string => typeof p === "string") } : {};
  const path = (a.state === "conflict" || "there" in there) && typeof a.path === "string" && a.path !== "" ? { path: a.path } : {};
  const shape: Pick<DocSync, "shape"> = a.shape === "file" || a.shape === "directory" ? { shape: a.shape } : {};
  return itemWords(isReason(a.reason) ? a.reason : undefined, isState(a.state) ? a.state : undefined, { detail, ...path, ...there, ...shape, ...(pr !== null ? { pr } : {}) }, { pathShown: true }).fact;
}

/** Every reason a page GitHub has may not come in for, so a list from the server is narrowed rather than cast. */
const PAGE_REASONS: Record<PageReason, true> = {
  "not-a-template": true,
  "not-a-design": true,
  "name-clash-on-github": true,
  "taken-in-bikeshed": true,
  "credential-on-github": true,
  "too-large-on-github": true,
  "lfs-on-github": true,
  "link-on-github": true,
  "invalid-on-github": true,
  "no-access": true,
  "unreadable-on-github": true,
  "folder-paused": true,
};
const isPageReason = (r: unknown): r is PageReason => typeof r === "string" && Object.hasOwn(PAGE_REASONS, r);

/**
 * Why a page GitHub has under a synced folder doesn't come into Bikeshed, and
 * what to do about it. No document holds such a page, so the words are said
 * of the page itself, which the list prints before them; `{other}` is the
 * first entry of `detail`, what its reason names: the twin on GitHub, the
 * name in Bikeshed, or the file too large. An invalid page's second entry is
 * the refusal's own words. `folder` is the name of the folder it would go in.
 */
export function pageWords(reason: PageReason | undefined, page: { detail?: readonly string[] }, ctx: { folder?: string } = {}): { fact: string; fix: string } {
  const detail = (page.detail ?? []).filter((d) => typeof d === "string" && d !== "");
  const other = detail[0];
  switch (reason) {
    case "not-a-template":
      return { fact: "A Templates folder holds only templates, so this doesn't sync.", fix: "Map its folder to a Documents folder, or add it to .bikeshedignore." };
    case "not-a-design":
      return {
        fact: "A Design systems folder holds only design systems, each a folder with a DESIGN.md, so this doesn't sync.",
        fix: "Map its folder to a Documents folder, or add it to .bikeshedignore.",
      };
    case "name-clash-on-github":
      return {
        fact: `${other ?? "A file"} on GitHub has the same name in another letter case or with another extension, and a folder in Bikeshed can't hold both.`,
        fix: "Rename one of them on GitHub.",
      };
    case "taken-in-bikeshed":
      return { fact: `${other ?? "Something"} in Bikeshed already has this name, so this doesn't come in.`, fix: "Rename it on GitHub." };
    case "credential-on-github":
      return { fact: "It looks like it holds a key or token, so Bikeshed won't bring it in.", fix: "Remove it from the file on GitHub." };
    case "too-large-on-github":
      return { fact: `${other ?? "A file of it"} is larger than Bikeshed takes, so this doesn't come in.`, fix: "Make it smaller on GitHub, or leave it out with .bikeshedignore." };
    case "lfs-on-github":
      return { fact: "It's in Git LFS, which Bikeshed can't read.", fix: "Keep it in the repository itself, not in LFS." };
    case "link-on-github":
      return { fact: "It's a symbolic link, which Bikeshed can't bring in.", fix: "Make it an ordinary file on GitHub." };
    case "invalid-on-github":
      return { fact: detail[1] !== undefined ? `Bikeshed can't take it as it is: ${detail[1]}` : "Bikeshed can't take it as it is.", fix: "Fix it on GitHub." };
    case "no-access":
      return { fact: `The person who connected this folder can't add documents to ${ctx.folder ?? "that folder"}.`, fix: "Give them edit access to it." };
    case "unreadable-on-github":
      return { fact: "Bikeshed couldn't read it from GitHub, so it comes in later.", fix: "Choose Sync now to try again at once. Otherwise Bikeshed tries again at a later sync." };
    case "folder-paused":
      // A file GitHub moved here from a folder of the same owner's that is paused: its document follows it here once that folder syncs.
      return other !== undefined
        ? {
            fact: `It was moved here on GitHub from ${pathWords(other)}, and waits until ${pathWords(other)} on GitHub syncs again, when its document follows it here.`,
            fix: `Whoever manages ${pathWords(other)} can see why it's paused and what clears it.`,
          }
        : { fact: "It was moved here on GitHub from a paused folder, and waits until that folder syncs again, when its document follows it here.", fix: "Whoever manages that folder can see why it's paused and what clears it." };
    default:
      return { fact: "It doesn't come into Bikeshed.", fix: "" };
  }
}

/**
 * One page entry of a mapping's attention list, one with no document, as the
 * manage view says it: its own reason's fact, never an item's, with the
 * folder it names by `folderName`. A reason the app doesn't know is said as
 * any unknown page reason is.
 */
export function pageFact(a: { state: string; reason: string; detail?: readonly unknown[]; folder?: string }, folderName: (id: string) => string | undefined = () => undefined): string {
  const detail = (a.detail ?? []).filter((d): d is string => typeof d === "string");
  const folder = a.folder !== undefined ? folderName(a.folder) : undefined;
  return pageWords(isPageReason(a.reason) ? a.reason : undefined, { detail }, folder !== undefined ? { folder } : {}).fact;
}

/** What to do about a page entry, beneath its fact; nothing for a reason the app doesn't know. */
export function pageFix(a: { reason: string }): string {
  return pageWords(isPageReason(a.reason) ? a.reason : undefined, {}).fix;
}

/**
 * What a banner says, or null: the fact then the fix, only to the people who
 * can act on it (an owner or an editor) and only for a document that is held,
 * refused, partly sent or in a conflict. A reader sees the chip and its fact,
 * never this, and nobody sees it on a document in the Trash, whose row there
 * says what happened. `link` is set where Open on GitHub ↗ belongs: the
 * reason is a change made there, or a conflict's pull request has a number,
 * and the repository, branch and path to open are known. `pull` is a
 * conflict's pull request, once it has a number, and the words of the button
 * that opens it, which comes before Open on GitHub ↗ to GitHub's copy.
 */
export function syncBanner(
  doc: Pick<DocMeta, "sync" | "unpublished" | "trashed"> & Partial<Pick<DocMeta, "placements">>,
  root: FolderMeta | null,
  canFix: boolean,
  names: { folders?: readonly FolderMeta[]; uid?: string; nameOf?: (uid: string) => string | null } = {},
): { fact: string; fix: string; link: { repo: string; branch: string; path: string } | null; pull?: { repo: string; number: number; label: string }; removed?: true } | null {
  const sync = doc.sync;
  if (!canFix || !sync || doc.unpublished || isTrashed(doc)) return null;
  if (sync.state !== "held" && sync.state !== "refused" && sync.state !== "partial" && sync.state !== "conflict") return null;
  const words = itemWords(sync.reason, sync.state, sync, contextOf({ sync, placements: doc.placements }, root, names));
  const marker = rootMarker(root);
  // Every fix that is done on GitHub takes people there, and never to a page GitHub would 404 (rulings R53, 5a-R57). A status that
  // says where GitHub has the document (`there`) links only to one of those paths, the file its hold names first, else to the
  // mapping's folder, which is there while the mapping isn't paused: GitHub removed it whole. One written before it said so links as
  // it always did: a document removed from GitHub to the mapping's folder, since the folder that held it may have held it alone,
  // and git keeps no empty folder; a page gone while its document's other files stay to the folder holding that document's
  // directory, which they keep there, else the mapping's folder; any other to the file its hold names, else the mapping's folder.
  // A hold Bikeshed keeps for itself (someone editing, a suggestion, an expiry, no access) has nothing to do there.
  const fromGitHub = typeof sync.reason === "string" && sync.reason.endsWith("-on-github");
  const has = gitHubHas(sync);
  const named = (sync.detail ?? []).filter((d) => typeof d === "string" && d !== "");
  const placed = has === undefined ? undefined : named.find((d) => has.includes(d)) ?? has[0] ?? marker?.path ?? "";
  const parent = typeof sync.path === "string" && sync.path.includes("/") ? sync.path.slice(0, sync.path.lastIndexOf("/")) : "";
  const at =
    placed !== undefined ? placed
    : sync.reason === "removed-on-github" ? marker?.path ?? ""
    : sync.reason === "page-gone-on-github" ? parent || marker?.path || ""
    : named[0] ?? marker?.path ?? "";
  // A conflict's pull request, once it has a number, is opened by a button of its own, with GitHub's copy beside it, to weigh
  // closing it against (ruling 5a-R44): where the status says GitHub has it, else its own path. Before it has a number, there is
  // nothing to weigh yet.
  const pr = sync.state === "conflict" && typeof sync.pr === "number" ? sync.pr : undefined;
  const copy = placed ?? sync.path ?? marker?.path ?? "";
  const repo = marker?.repo && marker.branch ? { repo: marker.repo, branch: marker.branch } : null;
  const link = !repo ? null : sync.state === "conflict" ? (pr !== undefined ? { ...repo, path: copy } : null) : fromGitHub ? { ...repo, path: at } : null;
  const pull = pr !== undefined && marker?.repo ? { pull: { repo: marker.repo, number: pr, label: pullButton(pr) } } : {};
  // Removed whole on GitHub and changed here since: its fix, putting it back or letting it go, is two buttons on the banner.
  const removed = sync.state === "held" && sync.reason === "changed-on-github" && placeOnGitHub(sync) === null ? { removed: true as const } : {};
  return { ...words, link, ...pull, ...removed };
}

/** The banner's buttons for a document removed whole on GitHub and changed here since (`syncBanner`'s `removed`). */
export const PUT_BACK_BUTTON = "Put it back on GitHub";
export const MOVE_TO_TRASH_BUTTON = "Move to Trash";
/** What the banner says once Put it back on GitHub is asked: the pass that does it comes next. */
export const PUT_BACK_ASKED = "Bikeshed puts it back on GitHub on its next sync.";

/** A Put it back on GitHub the server refused, by its code, in the app's words; null for a code it doesn't know, whose sentence is shown. */
export function putBackRefused(reason: string | undefined): string | null {
  if (reason === "not-removed") return "This document isn't waiting to be put back on GitHub any more.";
  if (reason === "busy") return "Too many documents are waiting to be put back on GitHub. Try again in a minute.";
  return null;
}

const GITHUB_ON = (repo: string | undefined) => (repo ? `On GitHub in ${repo}.` : "On GitHub.");

/**
 * A chip's fact: its reason's, except that a credential's names no file.
 * Every member who can read the document sees its chip, so the chip never
 * points at the file holding a secret; the banner and the manage view, for
 * the people who can fix it, still say where it is.
 */
const chipFact = (sync: DocSync, ctx: ItemContext) =>
  itemWords(sync.reason, sync.state, sync.reason === "credential" || sync.reason === "credential-on-github" ? {} : sync, ctx).fact;

/** The names a placed document's words need, from what the list holds; none for a document syncing through its own home. */
function contextOf(
  doc: Pick<DocMeta, "sync" | "placements">,
  root: FolderMeta | null,
  opts: { folders?: readonly FolderMeta[]; uid?: string; nameOf?: (uid: string) => string | null },
): ItemContext {
  const via = doc.sync?.via;
  const ctx: ItemContext = {};
  const marker = rootMarker(root);
  if (marker?.repo) ctx.repo = marker.repo;
  if (marker?.visibility) ctx.visibility = marker.visibility;
  if (!via) return ctx;
  const folder = opts.folders?.find((f) => f.folderId === via)?.name;
  if (folder) ctx.folder = folder;
  const by = doc.placements?.find((p) => p.folderId === via)?.byUid;
  if (by) ctx.adder = by === opts.uid ? "you" : (opts.nameOf?.(by) ?? "someone");
  return ctx;
}

/** The person who added a placed document where its marker says, for a caller that asks for their name to be loaded. */
export function adderOf(doc: Pick<DocMeta, "sync" | "placements">): string | undefined {
  const via = doc.sync?.via;
  return via ? doc.placements?.find((p) => p.folderId === via)?.byUid : undefined;
}

/** A mapping's state as a chip, for the states that are not "connected". */
function mappingChip(root: FolderMeta | null): ChipWords | null {
  const marker = rootMarker(root);
  if (!root || !marker) return null;
  const repo = marker.repo ?? "GitHub";
  if (marker.state === "paused") {
    return { kind: "paused", label: "Paused", explanation: pausedWords(marker.reason, marker.repo ?? "the repository", root.name, false, marker.branch), icon: "pause" };
  }
  if (marker.state === "marking") {
    return { kind: "connecting", label: "Connecting", explanation: `Bikeshed is connecting ${root.name} to ${repo}.`, icon: "sync" };
  }
  if (marker.state === "removing") {
    return {
      kind: "disconnecting",
      label: "Disconnecting",
      explanation: `Bikeshed is disconnecting ${root.name} from GitHub. Nothing is deleted on either side.`,
      icon: "sync",
    };
  }
  return null;
}

/**
 * The chip a document wears, or none. In order: no marker, an unpublished
 * copy, or a document in the Trash, put there itself or with its folder,
 * none, since whether its files leave GitHub depends on its mapping, which
 * its row in the Trash says (`trashWords`); the mapping's own state; held,
 * refused, partial or a conflict; in the viewer, where the root is known, a version that
 * has not reached GitHub reads Syncing, since only a known root can show the
 * mapping is syncing at all; and only then GitHub, which needs the state
 * synced and this very version, so a list never says GitHub for what may not
 * be there.
 */
export function docChip(
  doc: Pick<DocMeta, "sync" | "currentVersion" | "unpublished" | "trashed"> & Partial<Pick<DocMeta, "placements">>,
  root: FolderMeta | null,
  opts: { quiet: boolean; viewer: boolean; folders?: readonly FolderMeta[]; uid?: string; nameOf?: (uid: string) => string | null },
): ChipWords | null {
  const sync = doc.sync;
  if (!sync || doc.unpublished || isTrashed(doc)) return null;
  const mapping = mappingChip(root);
  if (mapping) return mapping;
  const ctx = contextOf(doc, root, opts);
  if (sync.state === "held") return { kind: "waiting", label: "Waiting", explanation: chipFact(sync, ctx), icon: "clock" };
  if (sync.state === "refused") return { kind: "refused", label: "Refused", explanation: chipFact(sync, ctx), icon: "alert" };
  if (sync.state === "partial") return { kind: "partial", label: "Partly sent", explanation: chipFact(sync, ctx), icon: "alert" };
  // Changed on both sides: ⑂ and its pull request's number, said in full to a screen reader; before it has one, the words alone.
  if (sync.state === "conflict") {
    const n = sync.pr;
    return n === undefined
      ? { kind: "conflict", label: "Changed on both sides", explanation: chipFact(sync, ctx), icon: "fork" }
      : {
          kind: "conflict", label: `#${n}`, name: `Changed on both sides, in pull request #${n}`, explanation: chipFact(sync, ctx), icon: "fork",
          ...(rootMarker(root)?.repo ? { pull: { repo: rootMarker(root)!.repo!, number: n } } : {}),
        };
  }
  const current = sync.state === "synced" && sync.version === doc.currentVersion;
  // A known root here is connected: mappingChip answered every other state above.
  if (opts.viewer && !current && rootMarker(root)) {
    return { kind: "syncing", label: "Syncing", explanation: "This version is on its way to GitHub.", icon: "sync" };
  }
  if (current && !opts.quiet) {
    const through = sync.via && ctx.folder ? `On GitHub through ${ctx.folder}` : GITHUB_ON(rootMarker(root)?.repo);
    return { kind: "github", label: "GitHub", explanation: through, icon: "sync" };
  }
  return null;
}

/** A mapped root's row in the Trash: its mapping pauses, and a paused mapping's files stay on GitHub. */
const TRASHED_ROOT = "Its sync with GitHub is paused while it's in the Trash.";

/**
 * What the Trash says about GitHub on an item's row, or null for one with no
 * marker. Only a pass of a connected mapping takes anything off GitHub, so
 * "Removed" is said only where the item's root is known, isn't in the Trash
 * and is connected. Under a root in the Trash or one not syncing its files
 * stay; under a root the person's list doesn't hold, the line says what
 * Bikeshed does, never what it did. A document whose status shows it never
 * reached GitHub says so; one held there stays, as Bikeshed never overwrites
 * a change made on GitHub, or while the folder it waits for is paused; one .bikeshedignore leaves alone stays too, and
 * says why; and Restore is said to send back only what a refusal won't keep
 * home again. A document that never reached GitHub, which no `sent` says,
 * has no line at all. A mapped root's own row says only that its sync is paused.
 */
export function trashWords(
  item: Pick<FolderMeta, "folderId" | "sync"> | Pick<DocMeta, "docId" | "sync">,
  folders: readonly FolderMeta[],
): string | null {
  const sync = item.sync;
  if (!sync?.conn) return null;
  if (!("docId" in item) && rootMarker(item)) return TRASHED_ROOT;
  const status = "docId" in item ? item.sync : undefined;
  // A document that never reached GitHub has nothing taken off it and nothing to send back, whatever its state: it has no line at all.
  // `sent` is the server's, and survives a status cleared with a trashed folder; an older status still holds the version it sent.
  if ("docId" in item && status?.sent !== true && !status?.version) return null;
  // It waits for a paused folder, which need not be its own root: GitHub may have changed nothing of it.
  if (status?.state === "held" && status.reason === "folder-paused") return "Bikeshed takes nothing off GitHub for now.";
  if (status?.state === "held" || status?.state === "conflict") return "GitHub changed it after Bikeshed last sent it, so Bikeshed takes nothing off GitHub for now.";
  if (status?.state === "refused" && status.reason === "ignored") return IGNORED_FACT;
  const back = status?.state !== "refused";
  const root = rootOf(sync, folders);
  if (!root) return back ? "If its sync with GitHub is running, Bikeshed takes it off GitHub, and Restore sends it back." : "If its sync with GitHub is running, it's no longer on GitHub.";
  if (isTrashed(root)) return `It stays on GitHub while ${root.name} is in the Trash.`;
  if (rootMarker(root)?.state !== "connected") return `It stays on GitHub while ${root.name} isn't syncing.`;
  return back ? "Removed from GitHub with it. Restore sends it back." : "It's no longer on GitHub.";
}

/** The documents a folder holds that are not on GitHub as they are here: the root's own count, a folder beneath it its own entry. */
function attentionOf(folder: FolderMeta, root: FolderMeta | null): number {
  const marker = rootMarker(root);
  if (!root || !marker?.attention) return 0;
  if (root.folderId === folder.folderId) return marker.attention.count;
  return marker.attention.folders?.[folder.folderId] ?? 0;
}

/** What a folder wears: at most its state, then a rollup of what needs attention. */
export function folderChips(folder: FolderMeta, folders: readonly FolderMeta[], opts: { quiet: boolean }): ChipWords[] {
  if (!folder.sync) return [];
  const root = rootMarker(folder) ? folder : rootOf(folder.sync, folders);
  const chips: ChipWords[] = [];
  const state = mappingChip(root);
  if (state) chips.push(state);
  else if (!opts.quiet) {
    const marker = rootMarker(root);
    if (root && marker && root.folderId === folder.folderId) {
      if (marker.state === "connected") chips.push({ kind: "github", label: "GitHub", explanation: GITHUB_ON(marker.repo), icon: "sync" });
    } else {
      const repo = marker?.repo;
      chips.push({
        kind: "github",
        label: "GitHub",
        explanation: `Everything in ${folder.name} syncs with ${repo ? `${repo} on GitHub` : "GitHub"}.`,
        icon: "sync",
      });
    }
  }
  const n = attentionOf(folder, root);
  if (n > 0) {
    chips.push({
      kind: "attention",
      label: n === 1 ? "1 needs attention" : `${n} need attention`,
      explanation:
        n === 1
          ? `1 item in ${folder.name} needs attention: a document that isn't on GitHub as it is here, or a page on GitHub that didn't come in.`
          : `${n} items in ${folder.name} need attention: documents that aren't on GitHub as they are here, or pages on GitHub that didn't come in.`,
      icon: "alert",
    });
  }
  // What GitHub has that is still to come in: said of the mapping, so on its root, and only while it is syncing (4b-R43).
  const marker = rootMarker(folder);
  if (marker && root?.folderId === folder.folderId && isArriving(marker.state) && Number.isSafeInteger(marker.arriving) && (marker.arriving ?? 0) > 0) {
    const line = arrivingWords(marker.arriving as number);
    chips.push({ kind: "arriving", label: line, explanation: line, icon: "sync" });
  }
  // What is still to go to GitHub, said the same way: a first pass with hundreds of pictures takes minutes.
  if (marker && root?.folderId === folder.folderId && isArriving(marker.state) && Number.isSafeInteger(marker.sending) && (marker.sending ?? 0) > 0) {
    const line = sendingWords(marker.sending as number);
    chips.push({ kind: "sending", label: line, explanation: line, icon: "sync" });
  }
  return chips;
}

/** What is still to come in from GitHub, as the manage view's row and the folder's header say it. */
export const arrivingWords = (n: number) => `Bringing in ${n} more from GitHub.`;

/** What is still to go to GitHub, as the manage view's row and the folder's header say it. */
export const sendingWords = (n: number) => (n === 1 ? "Sending 1 document to GitHub." : `Sending ${n} documents to GitHub.`);

/** A mapping that is neither paused (by anyone, the connection's pause included) nor being taken apart is the one that brings things in. */
export const isArriving = (state: string | undefined) => state === "connected" || state === "marking";

export const pathWords = (path: string) => (path === "" ? "the whole repository" : path);

/** Each kind a preview counts, in the order a row says them, the folders they sit in last. */
const BROUGHT: [keyof PreviewCounts, string, string][] = [
  ["markdown", "Markdown document", "Markdown documents"],
  ["markdownBundles", "Markdown bundle", "Markdown bundles"],
  ["html", "HTML document", "HTML documents"],
  ["htmlBundles", "HTML bundle", "HTML bundles"],
  ["templates", "template", "templates"],
  ["designs", "design system", "design systems"],
  ["folders", "folder", "folders"],
];

/**
 * What connecting a path brings in, as the last step before Connect says it
 * under the mapping's line: each kind there is any of, then, when there are
 * any, the folder's documents that are the same on both sides and those it
 * sends, the pages that won't sync, the other files a loose page may bring
 * in by showing them, and the other files left alone.
 */
export function previewLines(row: Pick<PreviewRow, "path" | "counts">): string[] {
  const n = (k: keyof PreviewCounts) => (Number.isSafeInteger(row.counts?.[k]) ? row.counts[k] : 0);
  const kinds = BROUGHT.filter(([k]) => n(k) > 0).map(([k, one, many]) => `${n(k)} ${n(k) === 1 ? one : many}`);
  const lines = [`Brings in ${kinds.length > 0 ? listed(kinds) : "nothing"} from ${pathWords(row.path)}.`];
  if (n("matched") > 0) lines.push(n("matched") === 1 ? "1 document is the same on both sides." : `${n("matched")} documents are the same on both sides.`);
  if (n("sent") > 0) lines.push(`Sends ${n("sent")} ${n("sent") === 1 ? "document" : "documents"} to ${pathWords(row.path)}.`);
  if (n("notSynced") > 0) lines.push(n("notSynced") === 1 ? "1 page won't sync." : `${n("notSynced")} pages won't sync.`);
  if (n("ifShown") > 0) lines.push(n("ifShown") === 1 ? "1 other file comes in only with a page that shows it." : `${n("ifShown")} other files come in only with a page that shows them.`);
  if (n("leftAlone") > 0) lines.push(n("leftAlone") === 1 ? "1 other file is left alone." : `${n("leftAlone")} other files are left alone.`);
  return lines;
}

/** One of the pages a preview names that won't sync: its path, then its reason's fact, as the manage view says it once connected. */
export const previewPageLine = (page: { path: string; reason: string }) => `${page.path}: ${pageWords(isPageReason(page.reason) ? page.reason : undefined, {}).fact}`;

/**
 * A line in two parts, the second starting at ⇄: shown with the second as one piece that wraps whole, so ⇄ never ends a line
 * without what it points to (`SyncLine`, dialogs.css .sync-pair). Joined, the line reads as it always has.
 */
export type LineParts = readonly [string, string];

/** One mapping as a line, in its two parts: the repository, its branch and path, then ⇄ and the folder it syncs with. */
export const mappingParts = (repo: string, branch: string, path: string, name: string): LineParts => [`${repo} · ${branch} · ${pathWords(path)} `, `⇄ ${name}`];

/** One mapping as a line: the repository, its branch and path, and the folder it syncs with. */
export const mappingLine = (repo: string, branch: string, path: string, name: string) => mappingParts(repo, branch, path, name).join("");

/** A folder about to connect, as Who can read it lists it: its name, then ⇄ and where it syncs on GitHub. */
export const folderParts = (name: string, path: string): LineParts => [`${name} `, `⇄ ${pathWords(path)}`];

/** A mapping's state as a row shows it: the marker's, or `disconnected` once its root's marker no longer names the connection. */
export type Shown = SyncState | "disconnected";

const STATE_WORDS: Record<Shown, string> = {
  marking: "Connecting",
  connected: "Connected",
  paused: "Paused",
  removing: "Disconnecting",
  disconnected: "Disconnected. It no longer syncs with GitHub.",
};

export function stateWords(state: Shown, reason: string | undefined, repo: string, name: string, act = true, branch?: string): string {
  return state === "paused" ? pausedWords(reason, repo, name, act, branch) : (STATE_WORDS[state] ?? state);
}

/** The GitHub… window once nothing in it syncs any more: that it is over, and that nothing was deleted on either side. */
export function disconnectedWords(names: readonly string[], repo: string): { title: string; line: string } {
  const one = names.length === 1;
  return {
    title: one ? `${names[0]} is disconnected` : `Your ${names.length} folders are disconnected`,
    line: `${one ? "It no longer syncs" : "They no longer sync"} with ${repo}. Nothing was deleted: your documents are still here, and the files are still on GitHub.`,
  };
}

/** While every folder in the window is being disconnected. */
export const DISCONNECTING_HINT = "This takes a moment, and goes on if you close this window. Nothing is deleted on either side.";

/** The comments banner on a version brought in from GitHub: how many open comments stayed, and on which version they were made. */
export function leftBehindWords(count: number, base: string): string {
  return count === 1
    ? `This version came from GitHub. 1 open comment stays on ${base}, where it was made.`
    : `This version came from GitHub. ${count} open comments stay on ${base}, where they were made.`;
}

const named = (v: unknown): v is string => typeof v === "string" && v !== "";

/** Inside a connected tree: its marker names both a root and a connection. A document that left a tree keeps its file name, stored and unused (O5), and a folder its README pointer. */
const inConnectedTree = (item: { sync?: { root?: string; conn?: string } }): boolean => named(item.sync?.root) && named(item.sync?.conn);

/**
 * A document's file name as a row or a card shows it, quiet after the title:
 * only inside a connected tree, and only once it has one (SPEC §27, O2). The
 * explorer's tree keeps titles.
 */
export function shownFileName(doc: Pick<DocMeta, "sync" | "fileName">): string | null {
  return inConnectedTree(doc) && named(doc.fileName) ? doc.fileName : null;
}

/** A README's file name (N4): `README.md` in any case, `.markdown` too, as a sync pass reads it (lib/github/classify.ts `isReadme`). */
export const README_NAME = /^readme\.(md|markdown)$/i;

/**
 * A synced folder's README area while it has none, for its editors: a
 * sentence and a button, and what Add a README says when it made the
 * document but the server wouldn't give it the name, in the server's words.
 */
export const README_WORDS = {
  none: "This folder has no README.",
  add: "Add a README",
  unnamed: (why: string) => `Added the README, but couldn't name it README.md: ${why}`,
} as const;

/**
 * A Markdown document a folder could call its README: at home in that
 * folder, in the same connected tree, not in the Trash, published, and
 * named so. Expired or not is the reader's question, `readmeOf`'s.
 */
function homeReadme(folder: Pick<FolderMeta, "folderId" | "sync">, doc: DocMeta): boolean {
  return (
    inConnectedTree(folder) &&
    doc.folderId === folder.folderId &&
    doc.sync?.root === folder.sync?.root &&
    doc.sync?.conn === folder.sync?.conn &&
    !isTrashed(doc) &&
    !doc.unpublished &&
    kindOf(doc) === "document" &&
    named(doc.fileName) &&
    README_NAME.test(doc.fileName)
  );
}

/**
 * The README a folder shows below its list (SPEC §27): the document its
 * pointer names, when `doc` is that document, at home in the folder, live,
 * and named a README. A pointer the pass hasn't caught up with names a
 * document that moved, went to the Trash or was renamed: then nothing, never
 * a document from somewhere else. A folder outside every connected tree
 * shows none, whatever its record still says (O2).
 */
export function readmeOf(folder: Pick<FolderMeta, "folderId" | "sync" | "readme">, doc: DocMeta | null): DocMeta | null {
  if (!doc || !named(folder.readme) || doc.docId !== folder.readme) return null;
  return homeReadme(folder, doc) && !isExpired(doc.expiresAt) ? doc : null;
}

/** Whether a folder holds a README the pass hasn't pointed at yet: one just added, say, so Add a README isn't offered twice. */
export const readmeWaiting = (folder: Pick<FolderMeta, "folderId" | "sync">, docs: readonly DocMeta[]): boolean => docs.some((d) => homeReadme(folder, d));

/**
 * What the Rename dialog is told of a document's file name: the name it has,
 * inside a connected tree, whether it has one, and whether this person may
 * change it, which only its editors may (`isDocEditor`, as the server's
 * `renameFile` asks), never somebody open editing lets in.
 */
export function renameFileProps(
  doc: Pick<DocMeta, "sync" | "fileName"> & RoleRecord,
  emailLower: string,
): { fileName: string | undefined; synced: boolean; fileEditor: boolean } {
  const synced = inConnectedTree(doc);
  return { fileName: synced && named(doc.fileName) ? doc.fileName : undefined, synced, fileEditor: synced && isDocEditor(doc, emailLower) };
}

/** Under a file name somebody may read but not change, as the server says it when they try (`FILE_NAME_EDITORS`, lib/github/names.ts). */
export const FILE_NAME_EDITORS = "Only the document's editors can change its file name.";

/**
 * The Rename dialog's line under each name inside a connected tree: what
 * changing it changes. Outside one it says what it always has. The server
 * judges a file name and says why it refuses one; the dialog keeps no copy
 * of those rules.
 */
export const RENAME_LINES = {
  title: "The name Bikeshed lists it under. Changing it never renames the file.",
  fileName: "Its name in its folder, here and on GitHub. Changing it renames the file on GitHub too.",
  address: "Its link. Changing it never renames the file.",
} as const;
