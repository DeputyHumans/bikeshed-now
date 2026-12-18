// SPDX-License-Identifier: Apache-2.0
// Every sync word, word for word, and the order in which a chip is chosen (SPEC §27).

import { describe, expect, it } from "vitest";
import {
  attentionFact,
  arrivingWords,
  sendingWords,
  audienceSentence,
  docChip,
  filingWords,
  folderChips,
  gitHubAudience,
  itemAudience,
  itemWords,
  leftBehindWords,
  listingOnGitHub,
  moveWords,
  notOnGitHub,
  pageFact,
  pageWords,
  pausedWords,
  previewLines,
  previewPageLine,
  removalWords,
  removedLine,
  FILE_NAME_EDITORS,
  RENAME_LINES,
  renameFileProps,
  rootOf,
  shownFileName,
  syncBanner,
  trashWords,
  visibilityWarning,
} from "./sync";
import type { DocSync, FolderMeta, ItemReason, PageReason, SyncMarker } from "../types";

const marker = (extra: Partial<SyncMarker> = {}): SyncMarker => ({
  root: "hb",
  conn: "c1",
  isRoot: true,
  state: "connected",
  repo: "acme/handbook",
  branch: "main",
  path: "",
  visibility: "private",
  ...extra,
});
const folder = (folderId: string, name: string, sync?: SyncMarker | undefined): FolderMeta => ({ folderId, name, sync }) as unknown as FolderMeta;
const root = (extra: Partial<SyncMarker> = {}) => folder("hb", "Handbook", marker(extra));
const doc = (sync: DocSync | undefined, extra: { currentVersion?: string; unpublished?: object | null; trashed?: object | null } = {}) =>
  ({ sync, currentVersion: "v2", unpublished: null, ...extra }) as Parameters<typeof docChip>[0];
/** In the Trash: put there itself, or with the folder it was in, which marks it too (SPEC §4). */
const TRASHED = { at: null, by: "u1", batch: "b1" };
const TRASHED_WITH_FOLDER = { ...TRASHED, with: { folderId: "sub", name: "Policies" } };
const item = (extra: Partial<DocSync> = {}): DocSync => ({ root: "hb", conn: "c1", state: "synced", version: "v2", ...extra });
const loud = { quiet: false, viewer: false };

describe("the chip table", () => {
  const rows: [string, Parameters<typeof docChip>[0], FolderMeta | null, { quiet: boolean; viewer: boolean }, [string, string, string, string] | null][] = [
    ["synced and current", doc(item()), root(), loud, ["github", "GitHub", "sync", "On GitHub in acme/handbook."]],
    ["synced, root unknown", doc(item()), null, loud, ["github", "GitHub", "sync", "On GitHub."]],
    ["synced, but quiet inside a connected folder", doc(item()), root(), { quiet: true, viewer: false }, null],
    ["version behind, in a list", doc(item({ version: "v1" })), root(), loud, null],
    ["version behind, in the viewer", doc(item({ version: "v1" })), root(), { quiet: false, viewer: true }, ["syncing", "Syncing", "sync", "This version is on its way to GitHub."]],
    ["version behind, in the viewer, quiet", doc(item({ version: "v1" })), root(), { quiet: true, viewer: true }, ["syncing", "Syncing", "sync", "This version is on its way to GitHub."]],
    ["marked, not yet sent, in the viewer", doc({ root: "hb", conn: "c1" }), root(), { quiet: false, viewer: true }, ["syncing", "Syncing", "sync", "This version is on its way to GitHub."]],
    ["marked, not yet sent, in a list", doc({ root: "hb", conn: "c1" }), root(), loud, null],
    ["held", doc(item({ state: "held", reason: "changed-on-github", detail: ["docs/a.md"] })), root(), loud, ["waiting", "Waiting", "clock", itemWords("changed-on-github", "held", item({ detail: ["docs/a.md"] })).fact]],
    ["refused", doc(item({ state: "refused", reason: "credential", detail: ["a.env"] })), root(), loud, ["refused", "Refused", "alert", "A file looks like it holds a key or token, so none of this document goes to GitHub."]],
    ["partial", doc(item({ state: "partial", reason: "too-large", detail: ["a.mp4"] })), root(), loud, ["partial", "Partly sent", "alert", "a.mp4 is over 20 MB, the most Bikeshed syncs with GitHub, so it stays in Bikeshed. The rest of the document is on GitHub."]],
    ["paused", doc(item()), root({ state: "paused", reason: "archived" }), loud, ["paused", "Paused", "pause", pausedWords("archived", "acme/handbook", "Handbook", false, "main")]],
    ["marking", doc(item()), root({ state: "marking" }), loud, ["connecting", "Connecting", "sync", "Bikeshed is connecting Handbook to acme/handbook."]],
    ["removing", doc(item()), root({ state: "removing" }), loud, ["disconnecting", "Disconnecting", "sync", "Bikeshed is disconnecting Handbook from GitHub. Nothing is deleted on either side."]],
    ["unpublished", doc(item(), { unpublished: { template: "x" } }), root(), loud, null],
    ["unpublished, held", doc(item({ state: "held", reason: "changed-on-github" }), { unpublished: {} }), root(), loud, null],
    ["no marker", doc(undefined), root(), { quiet: false, viewer: true }, null],
    ["in the Trash, version behind, in the viewer", doc(item({ version: "v1" }), { trashed: TRASHED }), root(), { quiet: false, viewer: true }, null],
    ["in the Trash, marked and never sent, in the viewer", doc({ root: "hb", conn: "c1" }, { trashed: TRASHED }), root(), { quiet: false, viewer: true }, null],
    ["in the Trash with its folder, synced and current, in a list", doc(item(), { trashed: TRASHED_WITH_FOLDER }), root(), loud, null],
    ["in the Trash with its folder, held", doc(item({ state: "held", reason: "changed-on-github" }), { trashed: TRASHED_WITH_FOLDER }), root(), { quiet: false, viewer: true }, null],
    ["in the Trash, under a paused mapping", doc(item(), { trashed: TRASHED }), root({ state: "paused", reason: "archived" }), loud, null],
    ["restored, which writes null", doc(item({ version: "v1" }), { trashed: null }), root(), { quiet: false, viewer: true }, ["syncing", "Syncing", "sync", "This version is on its way to GitHub."]],
    // A root the person's list doesn't hold can't show whether its mapping is syncing, so nothing says a version is on its way.
    ["version behind, in the viewer, root unknown", doc(item({ version: "v1" })), null, { quiet: false, viewer: true }, null],
    ["marked, not yet sent, in the viewer, root unknown", doc({ root: "hb", conn: "c1" }), null, { quiet: false, viewer: true }, null],
    ["synced and current, in the viewer, root unknown", doc(item()), null, { quiet: false, viewer: true }, ["github", "GitHub", "sync", "On GitHub."]],
  ];
  it.each(rows)("%s", (_name, d, r, opts, want) => {
    const got = docChip(d, r, opts);
    expect(got ? [got.kind, got.label, got.icon, got.explanation] : null).toEqual(want);
  });

  it("puts the mapping's state before the item's own, and the item's before Syncing", () => {
    expect(docChip(doc(item({ state: "refused", reason: "credential" })), root({ state: "paused" }), loud)?.kind).toBe("paused");
    expect(docChip(doc(item({ state: "held", reason: "changed-on-github", version: "v1" })), root(), { quiet: false, viewer: true })?.kind).toBe("waiting");
    expect(docChip(doc(item({ state: "refused", reason: "credential" })), root(), { quiet: true, viewer: false })?.kind).toBe("refused");
  });

  it("never says GitHub for a state that is not synced, and tells the viewer so", () => {
    const d = doc(item({ state: undefined }));
    expect(docChip(d, root(), loud)).toBeNull();
    expect(docChip(d, root(), { quiet: false, viewer: true })?.label).toBe("Syncing");
  });
});

describe("a conflict: changed on both sides, Bikeshed's copy in a pull request", () => {
  const conflict = (extra: Partial<DocSync> = {}) => item({ state: "conflict", reason: "changed-on-github", path: "docs/plan.md", detail: ["docs/plan.md"], version: "v1", ...extra });
  it("says its words for both reasons, with a number and before one", () => {
    expect(itemWords("changed-on-github", "conflict", conflict({ pr: 7 }))).toEqual({
      fact: "It changed in Bikeshed and on GitHub. Pull request #7 on GitHub has Bikeshed's copy.",
      fix: "Merge it to keep Bikeshed's changes, or close it to keep GitHub's.",
    });
    expect(itemWords("taken-on-github", "conflict", conflict({ reason: "taken-on-github", pr: 7 }))).toEqual({
      fact: "docs/plan.md on GitHub has this name too. Pull request #7 on GitHub has this document's copy.",
      fix: "Merge it to make this document the file there, or close it to make GitHub's file this document's next version.",
    });
    const before = { fact: "It changed in Bikeshed and on GitHub. Bikeshed is opening a pull request with its copy.", fix: "" };
    expect(itemWords("changed-on-github", "conflict", conflict())).toEqual(before);
    expect(itemWords("taken-on-github", "conflict", conflict({ reason: "taken-on-github" }))).toEqual(before);
    // The same reason held says what it always said.
    expect(itemWords("changed-on-github", "held", conflict({ state: "held", pr: 7 })).fact).toMatch(/^docs\/plan\.md was changed on GitHub after Bikeshed last sent it\./);
  });
  it("wears ⑂ and its number, named in full, and before the number the words alone", () => {
    const n = docChip(doc(conflict({ pr: 7 })), root(), loud);
    expect(n).toEqual({ kind: "conflict", label: "#7", name: "Changed on both sides, in pull request #7", icon: "fork", explanation: "It changed in Bikeshed and on GitHub. Pull request #7 on GitHub has Bikeshed's copy.", pull: { repo: "acme/handbook", number: 7 } });
    expect(docChip(doc(conflict({ pr: 7 })), null, loud)?.pull, "with no root to name its repository, nothing to open").toBeUndefined();
    const none = docChip(doc(conflict()), root(), loud);
    expect(none).toEqual({ kind: "conflict", label: "Changed on both sides", icon: "fork", explanation: "It changed in Bikeshed and on GitHub. Bikeshed is opening a pull request with its copy." });
    expect(docChip(doc(conflict({ pr: 7 })), root(), { quiet: true, viewer: true })?.kind, "quiet or not, in the viewer or not").toBe("conflict");
    expect(docChip(doc(conflict({ pr: 7 })), root({ state: "paused", reason: "archived" }), loud)?.kind, "the mapping's state first").toBe("paused");
  });
  it("its banner opens the pull request by its number, for the people who can act on it", () => {
    const b = syncBanner(doc(conflict({ pr: 7 })), root(), true);
    expect(b?.pull).toEqual({ repo: "acme/handbook", number: 7, label: "Open pull request #7" });
    expect(b?.fact).toBe("It changed in Bikeshed and on GitHub. Pull request #7 on GitHub has Bikeshed's copy.");
    expect(syncBanner(doc(conflict()), root(), true)?.pull, "none before it has a number").toBeUndefined();
    expect(syncBanner(doc(conflict({ pr: 7 })), root(), false), "a reader sees the chip alone").toBeNull();
    expect(syncBanner(doc(item({ state: "held", reason: "changed-on-github", pr: 7 })), root(), true)?.pull, "only a conflict's").toBeUndefined();
  });
  it("a conflict's chip shows ⑂ #12, says its state in words to a screen reader, and shows inside a connected folder", () => {
    const quiet = { quiet: true, viewer: false };
    expect(docChip(doc(conflict({ pr: 12 })), root(), quiet)).toEqual({
      kind: "conflict",
      label: "#12",
      name: "Changed on both sides, in pull request #12",
      icon: "fork",
      explanation: "It changed in Bikeshed and on GitHub. Pull request #12 on GitHub has Bikeshed's copy.",
      pull: { repo: "acme/handbook", number: 12 },
    });
    // The control: a synced sibling in the same folder says nothing.
    expect(docChip(doc(item()), root(), quiet)).toBeNull();
  });
  it("a conflict's banner has Open on GitHub to GitHub's copy beside Open pull request", () => {
    const at = (path: string) => ({ repo: "acme/handbook", branch: "main", path });
    const pull = { repo: "acme/handbook", number: 12, label: "Open pull request #12" };
    // GitHub's copy, from where the status says GitHub has it: renamed there while changed here, at GitHub's new path (ruling 5a-R44).
    expect(syncBanner(doc(conflict({ pr: 12, there: ["docs/roadmap.md"] })), root(), true)).toEqual({
      fact: "It changed in Bikeshed and on GitHub. Pull request #12 on GitHub has Bikeshed's copy.",
      fix: "Merge it to keep Bikeshed's changes, or close it to keep GitHub's.",
      link: at("docs/roadmap.md"),
      pull,
    });
    // Of a directory GitHub has several files of, the file GitHub changed.
    expect(syncBanner(doc(conflict({ pr: 12, path: "docs/guide", detail: ["docs/guide/index.md"], there: ["docs/guide/a.png", "docs/guide/index.md"] })), root(), true)?.link).toEqual(at("docs/guide/index.md"));
    // A status written before `there` was carried, and a taken one, which never has it: its own path, where GitHub's copy is.
    expect(syncBanner(doc(conflict({ pr: 12 })), root(), true)?.link).toEqual(at("docs/plan.md"));
    expect(syncBanner(doc(conflict({ reason: "taken-on-github", path: "docs/guide", detail: ["docs/guide/notes.md"], pr: 12 })), root(), true)?.link).toEqual(at("docs/guide"));
    // Before it has a number there is nothing to weigh yet, so nowhere to go; and a reader has the chip alone.
    expect(syncBanner(doc(conflict({ there: ["docs/plan.md"] })), root(), true)).toEqual({ fact: "It changed in Bikeshed and on GitHub. Bikeshed is opening a pull request with its copy.", fix: "", link: null });
    expect(syncBanner(doc(conflict({ pr: 12, there: ["docs/plan.md"] })), root(), false)).toBeNull();
    expect(syncBanner(doc(conflict({ pr: 12 })), null, true)?.link, "nowhere without the repository").toBeNull();
    // The same reason held still links to the file on GitHub.
    expect(syncBanner(doc(item({ state: "held", reason: "changed-on-github", detail: ["docs/plan.md"] })), root(), true)?.link).toEqual(at("docs/plan.md"));
  });
  it("a never-sent directory GitHub holds other files in names its folder, not a file that has this name (ruling 5a-R33)", () => {
    const dir = conflict({ reason: "taken-on-github", path: "docs/guide", detail: ["docs/guide/notes.md"], pr: 4 });
    const words = {
      fact: "docs/guide on GitHub has this name too, and what's in it differs from this document. Pull request #4 on GitHub has this document's copy.",
      fix: "Merge it to make this document the folder there, or close it to make GitHub's folder this document's next version.",
    };
    expect(itemWords("taken-on-github", "conflict", dir)).toEqual(words);
    // A file of its own GitHub has other bytes for is the same: its folder there differs.
    expect(itemWords("taken-on-github", "conflict", conflict({ reason: "taken-on-github", path: "docs/guide", detail: ["docs/guide/index.md", "docs/guide/notes.md"], pr: 4 }))).toEqual(words);
    // The manage view's entry carries the document's path, and says the same.
    expect(attentionFact({ state: "conflict", reason: "taken-on-github", path: "docs/guide", detail: ["docs/guide/notes.md"], pr: 4 })).toBe(words.fact);
    // A file at exactly its name keeps the name's words, and so does a folder that names nothing more.
    expect(itemWords("taken-on-github", "conflict", conflict({ reason: "taken-on-github", path: "docs/plan.md", detail: ["docs/plan.md"], pr: 4 })).fact).toBe("docs/plan.md on GitHub has this name too. Pull request #4 on GitHub has this document's copy.");
    expect(itemWords("taken-on-github", "conflict", conflict({ reason: "taken-on-github", path: "docs/guide", detail: undefined, pr: 4 })).fact).toBe("docs/guide on GitHub has this name too. Pull request #4 on GitHub has this document's copy.");
    // A path that merely starts the same is no folder of its own: docs/guide-old is not inside docs/guide.
    expect(itemWords("taken-on-github", "conflict", conflict({ reason: "taken-on-github", path: "docs/guide", detail: ["docs/guide-old/a.md"], pr: 4 })).fact).toBe("docs/guide-old/a.md on GitHub has this name too. Pull request #4 on GitHub has this document's copy.");
  });
  it("its attention entry names its number, and the Trash keeps it on GitHub", () => {
    expect(attentionFact({ state: "conflict", reason: "taken-on-github", detail: ["docs/plan.md"], pr: 3 })).toBe("docs/plan.md on GitHub has this name too. Pull request #3 on GitHub has this document's copy.");
    expect(attentionFact({ state: "conflict", reason: "changed-on-github", detail: ["docs/plan.md"] })).toBe("It changed in Bikeshed and on GitHub. Bikeshed is opening a pull request with its copy.");
    expect(trashWords({ docId: "d", sync: conflict({ pr: 3, sent: true }) } as never, [root()])).toBe("GitHub changed it after Bikeshed last sent it, so Bikeshed takes nothing off GitHub for now.");
  });
});

describe("every reason", () => {
  const cases: [ItemReason, DocSync, string, string][] = [
    ["changed-on-github", item({ state: "held", detail: ["notes/a.md"] }), "notes/a.md was changed on GitHub after Bikeshed last sent it. Bikeshed never overwrites a change made there, so this document's newer versions stay here for now.", "Open it on GitHub to see the change."],
    ["taken-on-github", item({ state: "held", detail: ["notes/a.md"] }), "There's already a file at notes/a.md on GitHub that Bikeshed didn't put there, and Bikeshed won't overwrite it.", "Move or delete it on GitHub, and this document goes there next time."],
    ["credential", item({ state: "refused", detail: [".env"] }), ".env looks like it holds a key or token, so none of this document goes to GitHub.", "Take it out and publish a new version."],
    ["folder-name", item({ state: "refused", detail: ["a:b"] }), "A folder above it, a:b, has a name GitHub can't use, so none of this document goes there.", "Rename that folder."],
    ["name-clash", item({ state: "refused", path: "docs/plan.md" }), "Its name on GitHub, docs/plan.md, is already taken in its folder, by another item or by one in the Trash, so it isn't sent.", "Rename its file, or move it to another folder."],
    ["name", item({ state: "refused", detail: ["a:b", "c?d"] }), "GitHub can't take these file names, so none of this document goes there: a:b and c?d.", "Rename them in a new version."],
    ["name", item({ state: "partial", detail: ["a:b", "c?d"] }), "GitHub can't take these file names, so they stay in Bikeshed: a:b and c?d. The rest of the document is on GitHub.", "Rename them in a new version."],
    ["name", item({ state: "refused", detail: ["a:b"] }), "GitHub can't take this file name, so none of this document goes there: a:b.", "Rename it in a new version."],
    ["name", item({ state: "partial", detail: ["a:b"] }), "GitHub can't take this file name, so it stays in Bikeshed: a:b. The rest of the document is on GitHub.", "Rename it in a new version."],
    ["too-large", item({ state: "partial", detail: ["a.mp4"] }), "a.mp4 is over 20 MB, the most Bikeshed syncs with GitHub, so it stays in Bikeshed. The rest of the document is on GitHub.", "Make it smaller in a new version, or leave it here."],
    ["too-large", item({ state: "partial", detail: ["a.mp4", "b.mov"] }), "a.mp4 and b.mov are over 20 MB, the most Bikeshed syncs with GitHub, so they stay in Bikeshed. The rest of the document is on GitHub.", "Make them smaller in a new version, or leave them here."],
    ["paths-too-long", item({ state: "refused" }), "Its files' paths on GitHub are too long for Bikeshed to keep track of, so none of it goes there.", "Shorten the names of the folders above it."],
    ["ignored", item({ state: "refused", path: "docs/drafts/a.md" }), ".bikeshedignore leaves it out, so it doesn't sync.", "Remove the line that matches it from .bikeshedignore."],
    [
      "ignored",
      item({ state: "partial", path: "docs/guide", detail: ["docs/guide/art.psd"] }),
      ".bikeshedignore leaves docs/guide/art.psd out, so it stays as it is on each side, and the rest of this document syncs.",
      "Remove the line that matches it from .bikeshedignore.",
    ],
    [
      "shared-file",
      item({ state: "partial", path: "docs/beta.md", detail: ["docs/img/map.png"] }),
      "A change here to docs/img/map.png stays in Bikeshed: another page shows it too, and GitHub takes it only from that page.",
      "Change docs/img/map.png on GitHub instead.",
    ],
  ];
  it.each(cases)("%s says its fact and its fix", (reason, sync, fact, fix) => {
    expect(itemWords(reason, sync.state, sync)).toEqual({ fact, fix });
  });

  const inbound: [ItemReason, DocSync, string, string][] = [
    [
      "editing",
      item({ state: "held", detail: ["docs/a.md"] }),
      "Someone is editing it in Bikeshed, so GitHub's change to docs/a.md waits until they've finished.",
      "Once the editor is closed and no draft is left, the change comes in soon after the document is next opened, or at the next push to GitHub. If a draft is left, Bikeshed opens a pull request on GitHub with its copy instead.",
    ],
    [
      "suggestion",
      item({ state: "held", detail: ["docs/a.md"] }),
      "A suggestion is waiting on it in Bikeshed, so GitHub's change to docs/a.md waits.",
      "Once the suggestion is rejected or withdrawn, the change comes in soon after the document is next opened, or at the next push to GitHub. If it's accepted, Bikeshed opens a pull request on GitHub with this document's copy instead.",
    ],
    [
      "accepted",
      item({ state: "held", detail: ["docs/a.md"] }),
      "Accepted suggestions are waiting in its draft, so GitHub's change to docs/a.md waits.",
      "Bikeshed opens a pull request on GitHub with this document's copy, its draft included, at the next sync.",
    ],
    ["expired", item({ state: "held", detail: ["docs/a.md"] }), "It has expired in Bikeshed, so GitHub's change to docs/a.md waits.", "Its owner can change or clear its expiry."],
    ["no-access", item({ state: "held", detail: ["docs/a.md"] }), "The person who connected this folder can't edit it, so GitHub's change to docs/a.md waits.", "Give them edit access, or move it out of this synced folder."],
    ["credential-on-github", item({ state: "held", detail: [".env"] }), ".env on GitHub looks like it holds a key or token, so Bikeshed won't take this change.", "Remove it from the file on GitHub."],
    ["too-large-on-github", item({ state: "held", detail: ["a.mp4"] }), "a.mp4 on GitHub is larger than Bikeshed takes, so this change waits.", "Make it smaller on GitHub, or leave it out with .bikeshedignore."],
    ["lfs-on-github", item({ state: "held", detail: ["a.psd"] }), "a.psd is in Git LFS on GitHub, which Bikeshed can't read, so this change waits.", "Keep it in the repository itself, not in LFS."],
    ["link-on-github", item({ state: "held", detail: ["docs/a.md"] }), "docs/a.md on GitHub is now a link or a submodule, which Bikeshed can't take, so this change waits.", "Make it an ordinary file on GitHub again."],
    ["invalid-on-github", item({ state: "held", detail: ["docs/a.md"] }), "Bikeshed can't take GitHub's change to docs/a.md as it stands, so it waits.", "Correct the file on GitHub, and the change comes in."],
    ["page-gone-on-github", item({ state: "held", detail: ["docs/a/index.md"] }), "Its page, docs/a/index.md, is gone from GitHub, but other files of it are still there.", "Put the page back on GitHub, or remove the rest there too."],
    ["removed-on-github", item({ state: "held" }), "It was removed from GitHub, and only its owner can put it in the Trash here.", "Its owner can put it in the Trash, or move it out of this synced folder to keep it."],
    ["moved-on-github", item({ state: "held", detail: ["docs/b.md"] }), "It was moved on GitHub to docs/b.md, and only its owner can move it here.", "Its owner can move it to match, or it can be moved back on GitHub."],
    [
      "unreadable-on-github",
      item({ state: "held", detail: ["docs/a.png"] }),
      "Bikeshed couldn't read docs/a.png from GitHub, so GitHub's change waits.",
      "Choose Sync now to try again at once. Otherwise Bikeshed tries again at a later sync.",
    ],
    [
      "move-refused-on-github",
      item({ state: "held", detail: ["docs/b.md"] }),
      "It was moved on GitHub to docs/b.md, and Bikeshed couldn't make the same move here, so GitHub's change waits.",
      "Try moving it there in Bikeshed to see what's in the way, or move it back on GitHub.",
    ],
  ];
  it.each(inbound)("%s says its fact and its fix, word for word", (reason, sync, fact, fix) => {
    expect(itemWords(reason, sync.state, sync)).toEqual({ fact, fix });
  });

  it("every new reason has its fact and fix, says something without a file, and is known to a manager's list", () => {
    for (const [reason] of inbound) {
      const bare = itemWords(reason, "held", item({ state: "held" }));
      expect(bare.fact, reason).not.toBe("It isn't on GitHub as it is here.");
      expect(bare.fact, reason).not.toContain("undefined");
      expect(bare.fact, reason).not.toMatch(/ ,|\{file\}/);
      expect(bare.fix, reason).not.toBe("");
      expect(attentionFact({ state: "held", reason, detail: ["x.md"] }), reason).toBe(itemWords(reason, "held", { detail: ["x.md"] }).fact);
    }
  });

  it("a chip never names the file of a credential GitHub holds, and the banner for those who can fix it does", () => {
    const sync = item({ state: "held", reason: "credential-on-github", detail: ["docs/keys/AGENTS.md"] });
    const chip = docChip(doc(sync), root(), loud)!;
    expect(chip.explanation).toBe("A file on GitHub looks like it holds a key or token, so Bikeshed won't take this change.");
    expect(chip.explanation).not.toContain("docs/keys");
    expect(syncBanner(doc(sync), root(), true)).toMatchObject({
      fact: "docs/keys/AGENTS.md on GitHub looks like it holds a key or token, so Bikeshed won't take this change.",
      fix: "Remove it from the file on GitHub.",
    });
  });

  it("falls back to the document's path for the file, and says something for a reason it does not know", () => {
    expect(itemWords("credential", "refused", item({ path: "x/y.md" })).fact).toMatch(/^x\/y\.md looks like/);
    expect(itemWords(undefined, "held", item()).fact).toBe("It isn't on GitHub as it is here.");
  });

  it("says a manager's attention entry by what it names, never the document's path, and narrows what it doesn't know", () => {
    expect(attentionFact({ state: "refused", reason: "folder-name", detail: ["docs/Q1: plans"] })).toBe("A folder above it, docs/Q1: plans, has a name GitHub can't use, so none of this document goes there.");
    expect(attentionFact({ state: "refused", reason: "folder-name" })).toBe("A folder above it has a name GitHub can't use, so none of this document goes there.");
    expect(attentionFact({ state: "partial", reason: "name", detail: [] })).toBe("GitHub can't take the names of some of its files, so they stay in Bikeshed. The rest of the document is on GitHub.");
    // Something other than a string in detail is left out, and an unknown state is no state.
    expect(attentionFact({ state: "someday", reason: "name", detail: [7, "a:b", null] })).toBe("GitHub can't take this file name, so none of this document goes there: a:b.");
    expect(attentionFact({ state: "held", reason: "something-new", detail: ["x"] })).toBe("It isn't on GitHub as it is here.");
  });

  it("a manager's attention entry says removed or renamed when there says so, and what it always said without it", () => {
    // The view prints the entry's path before its fact, so the words that would start with that path say "It" (GitHubManage.test.tsx says the same lines).
    const removed = "It was removed on GitHub after Bikeshed last sent it, and this document has changed here since. Bikeshed doesn't put back on its own what was removed there, so its newer versions stay here for now.";
    const renamed = "It was renamed on GitHub to docs/roadmap.md after Bikeshed last sent it, and this document has changed here since. Bikeshed never overwrites a change made there, so its newer versions stay here for now.";
    const changed = "docs/plan.md was changed on GitHub after Bikeshed last sent it. Bikeshed never overwrites a change made there, so this document's newer versions stay here for now.";
    const held = { state: "held", reason: "changed-on-github", path: "docs/plan.md", detail: ["docs/plan.md"] };
    expect(attentionFact({ ...held, there: [] })).toBe(removed);
    expect(attentionFact({ ...held, there: ["docs/roadmap.md"] })).toBe(renamed);
    expect(attentionFact({ ...held, there: ["docs/plan.md"] })).toBe(changed);
    // An entry written before `there` was carried says what it always said, and so does one a reason never reads it for.
    expect(attentionFact(held)).toBe(changed);
    expect(attentionFact({ state: "held", reason: "link-on-github", path: "docs/plan.md", detail: ["docs/plan.md"], there: [] })).toBe("docs/plan.md on GitHub is now a link or a submodule, which Bikeshed can't take, so this change waits.");
    // A conflict's words are its own, whatever `there` says.
    expect(attentionFact({ ...held, state: "conflict", pr: 4, there: ["docs/roadmap.md"] })).toBe("It changed in Bikeshed and on GitHub. Pull request #4 on GitHub has Bikeshed's copy.");
  });

  it("a manager's attention entry of a directory named like a page names the directory, never a file in it, by the shape it carries", () => {
    // A template named notes.md, which GitHub moved: its entry carries the directory and a file in it, or, in the pass that sees a move
    // on both sides, only a file in it (ruling R87), and beside them the shape its record has it in.
    const held = { state: "held", reason: "changed-on-github", path: "docs/Guides/notes.md", detail: ["docs/Guides/notes.md/index.md"] };
    const unknown = "It was renamed on GitHub after Bikeshed last sent it, and this document has changed here since. Bikeshed never overwrites a change made there, so its newer versions stay here for now.";
    const toDirectory = "It was renamed on GitHub to docs/Manuals/notes.md after Bikeshed last sent it, and this document has changed here since. Bikeshed never overwrites a change made there, so its newer versions stay here for now.";
    expect(attentionFact({ ...held, shape: "directory", there: ["docs/Manuals/notes.md/index.md"] })).toBe(unknown);
    expect(attentionFact({ ...held, shape: "directory", there: ["docs/Manuals/notes.md", "docs/Manuals/notes.md/index.md"] })).toBe(toDirectory);
    // An entry written before `shape` was carried is read by its path's name, as a page.
    expect(attentionFact({ ...held, there: ["docs/Manuals/notes.md/index.md"] })).toBe(unknown.replace("renamed on GitHub after", "renamed on GitHub to docs/Manuals/notes.md/index.md after"));
    // A shape the app doesn't know is no shape.
    expect(attentionFact({ ...held, shape: "folder", there: ["docs/Manuals/notes.md/index.md"] })).toBe(unknown.replace("renamed on GitHub after", "renamed on GitHub to docs/Manuals/notes.md/index.md after"));
  });

  it("a chip explains with the fact alone", () => {
    const sync = item({ state: "held", reason: "changed-on-github", detail: ["docs/a.md"] });
    const got = docChip(doc(sync), root(), loud)!;
    expect(got.explanation).toBe(itemWords("changed-on-github", "held", sync).fact);
    expect(got.explanation).not.toContain("Open it on GitHub");
  });

  it("a credential's chip, which every member sees, names no file; the banner for those who can fix it names the file", () => {
    for (const sync of [item({ state: "refused", reason: "credential", detail: ["docs/keys/AGENTS.md"] }), item({ state: "refused", reason: "credential", path: "docs/keys" })]) {
      const chip = docChip(doc(sync), root(), loud)!;
      expect(chip.explanation).toBe("A file looks like it holds a key or token, so none of this document goes to GitHub.");
      expect(chip.explanation).not.toContain("docs/keys");
      expect(docChip(doc(sync), root(), { quiet: false, viewer: true })!.explanation).toBe(chip.explanation);
    }
    expect(syncBanner(doc(item({ state: "refused", reason: "credential", detail: ["docs/keys/AGENTS.md"] })), root(), true)?.fact).toBe(
      "docs/keys/AGENTS.md looks like it holds a key or token, so none of this document goes to GitHub.",
    );
  });
});

describe("a page on GitHub that doesn't come in", () => {
  // Each reason's words, as the plan states them, naming what the entry's detail names.
  const cases: [PageReason, string[], string, string][] = [
    ["not-a-template", [], "A Templates folder holds only templates, so this doesn't sync.", "Map its folder to a Documents folder, or add it to .bikeshedignore."],
    ["not-a-design", [], "A Design systems folder holds only design systems, each a folder with a DESIGN.md, so this doesn't sync.", "Map its folder to a Documents folder, or add it to .bikeshedignore."],
    ["name-clash-on-github", ["docs/Plan.md"], "docs/Plan.md on GitHub has the same name in another letter case or with another extension, and a folder in Bikeshed can't hold both.", "Rename one of them on GitHub."],
    ["taken-in-bikeshed", ["Plan.md"], "Plan.md in Bikeshed already has this name, so this doesn't come in.", "Rename it on GitHub."],
    ["credential-on-github", ["docs/CLAUDE.md"], "It looks like it holds a key or token, so Bikeshed won't bring it in.", "Remove it from the file on GitHub."],
    ["too-large-on-github", ["docs/guide/film.mov"], "docs/guide/film.mov is larger than Bikeshed takes, so this doesn't come in.", "Make it smaller on GitHub, or leave it out with .bikeshedignore."],
    ["lfs-on-github", ["docs/a.md"], "It's in Git LFS, which Bikeshed can't read.", "Keep it in the repository itself, not in LFS."],
    ["link-on-github", [], "It's a symbolic link, which Bikeshed can't bring in.", "Make it an ordinary file on GitHub."],
    ["invalid-on-github", ["docs/pitch/index.html", "a design system needs a DESIGN.md at its root"], "Bikeshed can't take it as it is: a design system needs a DESIGN.md at its root", "Fix it on GitHub."],
    ["unreadable-on-github", ["docs/slow.md"], "Bikeshed couldn't read it from GitHub, so it comes in later.", "Choose Sync now to try again at once. Otherwise Bikeshed tries again at a later sync."],
    ["folder-paused", ["docs"], "It was moved here on GitHub from docs, and waits until docs on GitHub syncs again, when its document follows it here.", "Whoever manages docs can see why it's paused and what clears it."],
  ];
  it.each(cases)("%s says its fact and its fix, word for word", (reason, detail, fact, fix) => {
    expect(pageWords(reason, { detail })).toEqual({ fact, fix });
  });

  it("no-access names the folder the person who connected it can't add to", () => {
    expect(pageWords("no-access", {}, { folder: "Policies" })).toEqual({
      fact: "The person who connected this folder can't add documents to Policies.",
      fix: "Give them edit access to it.",
    });
    expect(pageWords("no-access", {}).fact).toBe("The person who connected this folder can't add documents to that folder.");
  });

  it("says something whole without what it would name, and for a reason it doesn't know", () => {
    for (const [reason] of cases) {
      const bare = pageWords(reason, {});
      expect(bare.fact, reason).not.toMatch(/undefined|\{|^ | :|: $/);
      expect(bare.fix, reason).not.toBe("");
    }
    expect(pageWords("name-clash-on-github", {}).fact).toBe("A file on GitHub has the same name in another letter case or with another extension, and a folder in Bikeshed can't hold both.");
    expect(pageWords("taken-in-bikeshed", {}).fact).toBe("Something in Bikeshed already has this name, so this doesn't come in.");
    expect(pageWords("too-large-on-github", {}).fact).toBe("A file of it is larger than Bikeshed takes, so this doesn't come in.");
    expect(pageWords("invalid-on-github", { detail: ["docs/x.md"] }).fact).toBe("Bikeshed can't take it as it is.");
    expect(pageWords(undefined, {}).fact).toBe("It doesn't come into Bikeshed.");
  });

  it("a manager's list says a page entry by its own reason's words, narrowing what it doesn't know, never an item's", () => {
    expect(pageFact({ state: "refused", reason: "credential-on-github", detail: ["docs/CLAUDE.md"] })).toBe("It looks like it holds a key or token, so Bikeshed won't bring it in.");
    expect(pageFact({ state: "refused", reason: "credential-on-github", detail: ["docs/CLAUDE.md"] })).not.toBe(attentionFact({ state: "refused", reason: "credential-on-github", detail: ["docs/CLAUDE.md"] }));
    expect(pageFact({ state: "refused", reason: "no-access", folder: "sub" }, (id) => (id === "sub" ? "Policies" : undefined))).toBe("The person who connected this folder can't add documents to Policies.");
    expect(pageFact({ state: "refused", reason: "taken-in-bikeshed", detail: [7, "Plan.md"] })).toBe("Plan.md in Bikeshed already has this name, so this doesn't come in.");
    expect(pageFact({ state: "held", reason: "something-new" })).toBe("It doesn't come into Bikeshed.");
  });
});

describe("the breaker, and a folder gone from GitHub", () => {
  it("says each pause's fact and its fix, word for word", () => {
    expect(pausedWords("path-gone", "acme/handbook", "Handbook", true, "main")).toBe(
      "Paused. Its folder on GitHub is gone from main. Nothing was removed here. Put it back on GitHub, choose Put them back on GitHub, or remove this folder's sync.",
    );
    expect(pausedWords("deletes", "acme/handbook", "Handbook", true, "main")).toBe(
      "Paused. GitHub removed many of its documents, so the latest weren't removed here. Choose Put them in the Trash to remove them here too, or Put them back on GitHub.",
    );
  });

  it("says the connection's pauses, word for word", () => {
    expect(pausedWords("branch-gone", "acme/handbook", "Handbook", true, "main")).toBe(
      "Paused. main is gone from acme/handbook. Nothing was removed here. Put the branch back, or connect another branch.",
    );
    expect(pausedWords("read-refused", "acme/handbook", "Handbook", true, "main")).toBe(
      "Paused. GitHub refused to let Bikeshed read main in acme/handbook. Check that Bikeshed's App can still read it, then choose Sync now.",
    );
    // Where Sync now is not beside the words, as on a chip, they stop short of it.
    expect(pausedWords("read-refused", "acme/handbook", "Handbook", false, "main")).toBe(
      "Paused. GitHub refused to let Bikeshed read main in acme/handbook. Check that Bikeshed's App can still read it.",
    );
    // Put right by a push, which clears it: Sync now is never what ends it.
    for (const act of [true, false]) {
      expect(pausedWords("ignore-too-large", "acme/handbook", "Handbook", act, "main")).toBe(
        "Paused. .bikeshedignore in acme/handbook is too large or too complex for Bikeshed to check, so Bikeshed can't tell what to leave alone. Nothing was changed. Make it smaller or simpler on GitHub.",
      );
    }
  });

  it("says the same on a paused root's chip", () => {
    for (const reason of ["path-gone", "deletes", "branch-gone", "read-refused", "ignore-too-large"]) {
      expect(folderChips(root({ state: "paused", reason }), [], { quiet: false })[0].explanation, reason).toBe(pausedWords(reason, "acme/handbook", "Handbook", false, "main"));
    }
  });

  it("says how many documents GitHub removed, from where, and in which commit", () => {
    const head = "abcdef0123456789abcdef0123456789abcdef01";
    expect(removedLine(6, "docs/handbook", head)).toBe("GitHub removed 6 documents from docs/handbook in abcdef0.");
    expect(removedLine(1, "docs/handbook", head, 5)).toBe("GitHub removed 1 document from docs/handbook in abcdef0. 5 more, removed in the day before, were removed here too.");
    expect(removedLine(5, "docs/handbook", head, 1)).toBe("GitHub removed 5 documents from docs/handbook in abcdef0. 1 more, removed in the day before, was removed here too.");
    expect(removedLine(55, "", head)).toBe("GitHub removed 55 documents from the whole repository in abcdef0.");
  });
});

describe("a root that the person's list does not hold", () => {
  it("finds the root only when it is listed", () => {
    expect(rootOf({ root: "hb" }, [root()])?.folderId).toBe("hb");
    expect(rootOf({ root: "hb" }, [])).toBeNull();
    expect(rootOf(undefined, [root()])).toBeNull();
  });
  it("says GitHub, never the repository, and never that it isn't there", () => {
    expect(docChip(doc(item()), null, loud)?.explanation).toBe("On GitHub.");
    expect(gitHubAudience(null)).toEqual({ line: "GitHub", who: "Who can read it there is set on GitHub." });
    expect(audienceSentence(null)).toBe("It also goes to GitHub.");
    const sub = folder("sub", "Plans", { root: "hb", conn: "c1" });
    expect(folderChips(sub, [], loud).map((c) => c.explanation)).toEqual(["Everything in Plans syncs with GitHub."]);
  });
});

describe("audiences", () => {
  it.each([
    ["public", "Public: anyone can read it."],
    ["internal", "Internal: everyone in its organisation on GitHub can read it."],
    ["private", "Private: only the people with access to it on GitHub can read it."],
    [undefined, "Who can read it there is set on GitHub."],
  ] as const)("%s", (visibility, who) => {
    expect(gitHubAudience(root({ visibility }))).toEqual({ line: "acme/handbook on GitHub", who });
  });
  it("names the repository in the first-publish sentence", () => {
    expect(audienceSentence(root())).toBe("It also goes to acme/handbook on GitHub.");
  });
});

describe("folders", () => {
  const sub = folder("sub", "Plans", { root: "hb", conn: "c1" });
  it("a connected root wears GitHub, unless quiet", () => {
    expect(folderChips(root(), [root()], loud).map((c) => [c.label, c.explanation])).toEqual([["GitHub", "On GitHub in acme/handbook."]]);
    expect(folderChips(root(), [root()], { quiet: true })).toEqual([]);
  });
  it("a subfolder wears GitHub with its own sentence, unless quiet", () => {
    expect(folderChips(sub, [root(), sub], loud).map((c) => c.explanation)).toEqual(["Everything in Plans syncs with acme/handbook on GitHub."]);
    expect(folderChips(sub, [root(), sub], { quiet: true })).toEqual([]);
  });
  it("shows the mapping's state in place of GitHub, in a root and beneath it", () => {
    const paused = root({ state: "paused", reason: "trashed" });
    expect(folderChips(paused, [paused], loud).map((c) => c.label)).toEqual(["Paused"]);
    expect(folderChips(sub, [paused, sub], loud).map((c) => c.label)).toEqual(["Paused"]);
    expect(folderChips(sub, [paused, sub], { quiet: true }).map((c) => c.label)).toEqual(["Paused"]);
  });
  it("rolls up what needs attention, singular and plural, with the root's own count for itself", () => {
    // A document gone from the tree but still held counts at the root and in no folder.
    const r = root({ attention: { count: 3, folders: { sub: 1 } } });
    const one = folderChips(sub, [r, sub], { quiet: true });
    expect(one).toEqual([
      { kind: "attention", label: "1 needs attention", explanation: "1 item in Plans needs attention: a document that isn't on GitHub as it is here, or a page on GitHub that didn't come in.", icon: "alert" },
    ]);
    const many = folderChips(r, [r], { quiet: true });
    expect(many).toEqual([
      { kind: "attention", label: "3 need attention", explanation: "3 items in Handbook need attention: documents that aren't on GitHub as they are here, or pages on GitHub that didn't come in.", icon: "alert" },
    ]);
    expect(folderChips(folder("other", "Other", { root: "hb", conn: "c1" }), [r], { quiet: true })).toEqual([]);
  });
  it("says how many more are coming from GitHub on the root, once, until the mapping is paused or going", () => {
    const LINE = "Bringing in 4 more from GitHub.";
    const r = root({ arriving: 4 });
    expect(arrivingWords(4)).toBe(LINE);
    expect(folderChips(r, [r], { quiet: true }).map((c) => [c.kind, c.label, c.explanation])).toEqual([["arriving", LINE, LINE]]);
    expect(folderChips(r, [r], loud).map((c) => c.kind)).toEqual(["github", "arriving"]);
    // After the rollup of what needs attention, which the pages that aren't synced are counted in.
    const both = root({ arriving: 4, attention: { count: 2, folders: {} } });
    expect(folderChips(both, [both], { quiet: true }).map((c) => c.kind)).toEqual(["attention", "arriving"]);
    // Said of the mapping, so of its root alone: a folder beneath it has none of its own to count.
    expect(folderChips(sub, [r, sub], { quiet: true })).toEqual([]);
    // A paused or tripped mapping is not bringing anything in; the count stays stored, and the line comes back with the mapping.
    for (const state of ["paused", "removing"] as const) {
      const held = root({ state, reason: state === "paused" ? "by-owner" : undefined, arriving: 4 });
      expect(folderChips(held, [held], loud).map((c) => c.kind), state).not.toContain("arriving");
    }
    expect(folderChips(root({ state: "marking", arriving: 1 }), [], loud).map((c) => c.label)).toContain("Bringing in 1 more from GitHub.");
    expect(folderChips(root({ arriving: 0 }), [], { quiet: true })).toEqual([]);
  });
  it("says how many documents are still to go to GitHub on the root, until the mapping is paused or going", () => {
    expect(sendingWords(1)).toBe("Sending 1 document to GitHub.");
    const LINE = "Sending 11 documents to GitHub.";
    const r = root({ sending: 11 });
    expect(folderChips(r, [r], { quiet: true }).map((c) => [c.kind, c.label, c.explanation])).toEqual([["sending", LINE, LINE]]);
    // A first pass, where it is said most: beside Connecting.
    const first = root({ state: "marking", sending: 11 });
    expect(folderChips(first, [first], { quiet: true }).map((c) => c.kind)).toEqual(["connecting", "sending"]);
    expect(folderChips(sub, [r, sub], { quiet: true })).toEqual([]);
    for (const state of ["paused", "removing"] as const) {
      const held = root({ state, reason: state === "paused" ? "by-owner" : undefined, sending: 11 });
      expect(folderChips(held, [held], loud).map((c) => c.kind), state).not.toContain("sending");
    }
    expect(folderChips(root({ sending: 0 }), [], { quiet: true })).toEqual([]);
  });
  it("puts the state before the rollup", () => {
    const r = root({ state: "paused", attention: { count: 2, folders: {} } });
    expect(folderChips(r, [r], loud).map((c) => c.kind)).toEqual(["paused", "attention"]);
  });
  it("wears nothing outside a synced tree", () => {
    expect(folderChips(folder("f", "Free"), [], loud)).toEqual([]);
  });
});

describe("the banner, for the people who can fix it", () => {
  const held = (extra: Partial<DocSync> = {}) => doc(item({ state: "held", reason: "changed-on-github", path: "docs/plan.md", ...extra }));

  it("says the fact then the fix, to an owner or an editor", () => {
    const b = syncBanner(held(), root(), true)!;
    expect(b.fact).toBe("docs/plan.md was changed on GitHub after Bikeshed last sent it. Bikeshed never overwrites a change made there, so this document's newer versions stay here for now.");
    expect(b.fix).toBe("Open it on GitHub to see the change.");
  });

  it("is never shown to a reader, who has the chip and its fact alone", () => {
    expect(syncBanner(held(), root(), false)).toBeNull();
    expect(docChip(held(), root(), { quiet: false, viewer: true })?.explanation).toContain("was changed on GitHub");
  });

  it("is for held, refused and partial only, and never for an unpublished copy", () => {
    expect(syncBanner(doc(item({ state: "synced" })), root(), true)).toBeNull();
    expect(syncBanner(doc(undefined), root(), true)).toBeNull();
    expect(syncBanner(doc(item({ state: "refused", reason: "credential", detail: [".env"] })), root(), true)?.fix).toBe("Take it out and publish a new version.");
    expect(syncBanner(doc(item({ state: "partial", reason: "name", detail: ["a:b"] })), root(), true)?.fix).toBe("Rename it in a new version.");
    expect(syncBanner(doc(item({ state: "partial", reason: "name", detail: ["a:b", "c?d"] })), root(), true)?.fix).toBe("Rename them in a new version.");
    expect(syncBanner(doc(item({ state: "held", reason: "changed-on-github" }), { unpublished: {} }), root(), true)).toBeNull();
  });

  it("is never shown for a document in the Trash, put there itself or with its folder", () => {
    expect(syncBanner(doc(item({ state: "held", reason: "changed-on-github", path: "docs/plan.md" }), { trashed: TRASHED }), root(), true)).toBeNull();
    expect(syncBanner(doc(item({ state: "refused", reason: "credential", detail: [".env"] }), { trashed: TRASHED_WITH_FOLDER }), root(), true)).toBeNull();
  });

  it("links to GitHub only for a change made there, and only when the repository is known", () => {
    expect(syncBanner(held({ detail: ["docs/plan.md"] }), root(), true)?.link).toEqual({ repo: "acme/handbook", branch: "main", path: "docs/plan.md" });
    expect(syncBanner(held({ reason: "taken-on-github" }), root(), true)?.link).not.toBeNull();
    expect(syncBanner(held(), null, true)?.link).toBeNull();
    expect(syncBanner(held({ reason: "credential", detail: [".env"] }), root(), true)?.link).toBeNull();
  });

  it("every reason whose fix is on GitHub links there, and never to a file GitHub no longer has; Bikeshed's own holds link nowhere", () => {
    const at = (path: string) => ({ repo: "acme/handbook", branch: "main", path });
    // The file its hold names, else the mapping's folder.
    for (const reason of ["credential-on-github", "too-large-on-github", "lfs-on-github", "link-on-github", "invalid-on-github", "unreadable-on-github", "moved-on-github", "move-refused-on-github", "changed-on-github", "taken-on-github"] as const) {
      expect(syncBanner(held({ reason, detail: ["docs/a/x.md"], path: "docs/a/y.md" }), root(), true)?.link, reason).toEqual(at("docs/a/x.md"));
      expect(syncBanner(held({ reason, detail: undefined, path: "docs/a/y.md" }), root({ path: "docs" }), true)?.link, reason).toEqual(at("docs"));
    }
    // A page gone while the rest of its document stays: the folder holding that document's directory, which those files keep there,
    // else the mapping's folder. Never the file.
    expect(syncBanner(held({ reason: "page-gone-on-github", detail: ["docs/a/plan/index.md"], path: "docs/a/plan" }), root(), true)?.link).toEqual(at("docs/a"));
    expect(syncBanner(held({ reason: "page-gone-on-github", detail: undefined, path: undefined }), root({ path: "docs" }), true)?.link).toEqual(at("docs"));
    // A document removed from GitHub: the mapping's folder, which is there while the mapping isn't paused. The folder that held it may
    // have held it alone, and git keeps no empty folder (ruling R53).
    for (const path of ["docs/a/plan.md", "plan.md", undefined]) {
      expect(syncBanner(held({ reason: "removed-on-github", detail: undefined, path }), root({ path: "docs" }), true)?.link, String(path)).toEqual(at("docs"));
    }
    for (const reason of ["editing", "suggestion", "accepted", "expired", "no-access"] as const) {
      expect(syncBanner(held({ reason, detail: ["docs/a/x.md"] }), root(), true)?.link, reason).toBeNull();
    }
  });

  it("the removed words say removed, never changed", () => {
    // GitHub removed it whole while it waited, changed here: nothing of it there to open, so Open on GitHub ↗ goes to the mapping's folder.
    const removed = {
      fact: "docs/plan.md was removed on GitHub after Bikeshed last sent it, and this document has changed here since. Bikeshed doesn't put back on its own what was removed there, so its newer versions stay here for now.",
      fix: "To keep it, put it back on GitHub. To let it go, move this document to the Trash.",
    };
    const b = syncBanner(held({ detail: ["docs/plan.md"], there: [] }), root({ path: "docs" }), true)!;
    expect({ fact: b.fact, fix: b.fix }).toEqual(removed);
    expect(b.link).toEqual({ repo: "acme/handbook", branch: "main", path: "docs" });
    expect(b.removed, "its fix is the banner's two buttons").toBe(true);
    expect(syncBanner(held({ detail: ["docs/plan.md"], there: ["docs/roadmap.md"] }), root(), true)?.removed, "renamed on GitHub: nothing to put back").toBeUndefined();
    expect(syncBanner(held({ detail: ["docs/plan.md"] }), root(), true)?.removed, "a status that doesn't say where GitHub has it").toBeUndefined();
    expect(syncBanner(held({ reason: "removed-on-github", detail: ["docs/plan.md"], there: [] }), root(), true)?.removed, "removed and unchanged here: it goes to the Trash on its own").toBeUndefined();
    expect(b.fact).not.toMatch(/changed on GitHub/);
    expect(docChip(held({ detail: ["docs/plan.md"], there: [] }), root(), { quiet: false, viewer: true })?.explanation, "every reader's chip says it too").toBe(removed.fact);
    // A directory names itself, never the first of its files, and so does a loose page, never a file it writes beside it.
    expect(itemWords("changed-on-github", "held", { path: "docs/guide", detail: ["docs/guide/a.png", "docs/guide/index.md"], there: [] }).fact).toMatch(/^docs\/guide was removed on GitHub after Bikeshed last sent it, /);
    expect(itemWords("changed-on-github", "held", { path: "docs/beta.md", detail: ["docs/beta.md", "docs/img/map.png"], there: [] }).fact).toMatch(/^docs\/beta\.md was removed on GitHub /);
    // A status written before `there` was carried says what it always said, until the next pass writes it again.
    expect(syncBanner(held({ detail: ["docs/plan.md"] }), root(), true)?.fact).toMatch(/^docs\/plan\.md was changed on GitHub after Bikeshed last sent it\./);
  });

  it("the renamed words name GitHub's path", () => {
    const renamed = (from: string, to: string) => ({
      fact: `${from} was renamed on GitHub to ${to} after Bikeshed last sent it, and this document has changed here since. Bikeshed never overwrites a change made there, so its newer versions stay here for now.`,
      fix: "Open it on GitHub to see where it went.",
    });
    expect(itemWords("changed-on-github", "held", { path: "docs/plan.md", detail: ["docs/plan.md"], there: ["docs/roadmap.md"] })).toEqual(renamed("docs/plan.md", "docs/roadmap.md"));
    // A directory, GitHub's place for it, which its status names beside the files in it; and one moved on both sides, whose detail
    // names where GitHub moved it (ruling R87).
    expect(itemWords("changed-on-github", "held", { path: "docs/guide", detail: ["docs/guide/film.mp4"], there: ["docs/manual", "docs/manual/film.mp4"] })).toEqual(renamed("docs/guide", "docs/manual"));
    expect(itemWords("changed-on-github", "held", { path: "docs/old/plan.md", detail: ["docs/x/plan.md"], there: ["docs/x/plan.md"] })).toEqual(renamed("docs/old/plan.md", "docs/x/plan.md"));
    expect(syncBanner(held({ detail: ["docs/plan.md"], there: ["docs/roadmap.md"] }), root(), true)?.link).toEqual({ repo: "acme/handbook", branch: "main", path: "docs/roadmap.md" });
    // Still where it was, it was changed: a file, a directory's file, a loose page with the copy GitHub changed beside it.
    const changed = (file: string) => `${file} was changed on GitHub after Bikeshed last sent it. Bikeshed never overwrites a change made there, so this document's newer versions stay here for now.`;
    expect(itemWords("changed-on-github", "held", { path: "docs/plan.md", detail: ["docs/plan.md"], there: ["docs/plan.md"] }).fact).toBe(changed("docs/plan.md"));
    expect(itemWords("changed-on-github", "held", { path: "docs/guide", detail: ["docs/guide/a.png"], there: ["docs/guide/index.md"] }).fact).toBe(changed("docs/guide/a.png"));
    expect(itemWords("changed-on-github", "held", { path: "docs/beta.md", detail: ["docs/img/map.png"], there: ["docs/beta.md", "docs/img/map.png"] }).fact).toBe(changed("docs/img/map.png"));
    // A path that only starts the same is no place of its own: docs/plan.md.bak is not docs/plan.md.
    expect(itemWords("changed-on-github", "held", { path: "docs/plan.md", detail: ["docs/plan.md"], there: ["docs/plan.md.bak"] })).toEqual(renamed("docs/plan.md", "docs/plan.md.bak"));
  });

  it("never names a file inside a directory as where GitHub moved the directory: it says it was renamed, and not where", () => {
    // Moved on both sides in one pass (ruling R87): its status names the files where GitHub moved them, not the directory.
    const somewhere = (from: string) => ({
      fact: `${from} was renamed on GitHub after Bikeshed last sent it, and this document has changed here since. Bikeshed never overwrites a change made there, so its newer versions stay here for now.`,
      fix: "Open it on GitHub to see where it went.",
    });
    expect(itemWords("changed-on-github", "held", { path: "docs/Guides/a", detail: ["docs/Manuals/a/README.md"], there: ["docs/Manuals/a/README.md", "docs/Manuals/a/img/a.png", "docs/Manuals/a/index.md"] })).toEqual(somewhere("docs/Guides/a"));
    expect(itemWords("changed-on-github", "held", { path: "docs/guide", detail: ["docs/guide/a.png"], there: ["docs/guide-old/a.png"] })).toEqual(somewhere("docs/guide"));
    // Where the path is already shown, it is "It".
    expect(attentionFact({ state: "held", reason: "changed-on-github", path: "docs/guide", detail: ["docs/guide/a.png"], there: ["docs/guide-old/a.png"] })).toBe(somewhere("It").fact);
    // The manage view's entry carries the directory and one file inside it, and so names where it went (send.ts attentionThere).
    expect(attentionFact({ state: "held", reason: "changed-on-github", path: "docs/guide", detail: ["docs/guide/a.png"], there: ["docs/manual", "docs/manual/a.png"] })).toBe(
      "It was renamed on GitHub to docs/manual after Bikeshed last sent it, and this document has changed here since. Bikeshed never overwrites a change made there, so its newer versions stay here for now.",
    );
  });

  it("the banner never links a path outside there", () => {
    const cases: [DocSync, string][] = [
      // The file its hold names that GitHub still has, else the first GitHub has, else the mapping's folder.
      [item({ state: "held", reason: "changed-on-github", path: "docs/plan", detail: ["docs/plan/gone.png", "docs/plan/index.md"], there: ["docs/plan/a.png", "docs/plan/index.md"] }), "docs/plan/index.md"],
      [item({ state: "held", reason: "changed-on-github", path: "docs/plan", detail: ["docs/plan/gone.png"], there: ["docs/plan/a.png", "docs/plan/index.md"] }), "docs/plan/a.png"],
      [item({ state: "held", reason: "changed-on-github", path: "docs/plan.md", detail: ["docs/plan.md"], there: [] }), "docs"],
      [item({ state: "held", reason: "moved-on-github", path: "docs/plan.md", detail: ["docs/x/plan.md"], there: ["docs/x/plan.md"] }), "docs/x/plan.md"],
      [item({ state: "held", reason: "page-gone-on-github", path: "docs/plan", detail: ["docs/plan/index.md"], there: ["docs/plan/a.png"] }), "docs/plan/a.png"],
      [item({ state: "conflict", reason: "changed-on-github", path: "docs/plan.md", detail: ["docs/plan.md"], there: ["docs/roadmap.md"], pr: 3 }), "docs/roadmap.md"],
      [item({ state: "conflict", reason: "changed-on-github", path: "docs/plan.md", detail: ["docs/plan.md"], there: [], pr: 3 }), "docs"],
    ];
    for (const [sync, want] of cases) {
      const link = syncBanner(doc(sync), root({ path: "docs" }), true)?.link;
      expect(link?.path, JSON.stringify(sync)).toBe(want);
      expect([...(sync.there ?? []), "docs"], JSON.stringify(sync)).toContain(link?.path);
    }
    // Whatever its reason, a status that says where GitHub has it links only there: the server writes one for a hold of any reason
    // whose record keeps GitHub's place, here a link where GitHub moved it, and never keeps one past its hold.
    expect(syncBanner(doc(item({ state: "held", reason: "link-on-github", path: "docs/plan.md", detail: ["docs/x/plan.md"], there: ["docs/x/plan.md"] })), root(), true)?.link?.path).toBe("docs/x/plan.md");
    expect(syncBanner(doc(item({ state: "held", reason: "link-on-github", path: "docs/plan.md", detail: ["docs/plan.md"], there: ["docs/elsewhere.md"] })), root(), true)?.link?.path).toBe("docs/elsewhere.md");
    expect(itemWords("link-on-github", "held", { path: "docs/plan.md", detail: ["docs/plan.md"], there: [] }).fact).toBe("docs/plan.md on GitHub is now a link or a submodule, which Bikeshed can't take, so this change waits.");
  });
});

describe("the Trash", () => {
  const REMOVED = "Removed from GitHub with it. Restore sends it back.";
  const inTrash = (r: FolderMeta) => ({ ...r, trashed: TRASHED }) as FolderMeta;
  const sub = folder("sub", "Plans", { root: "hb", conn: "c1" });
  const trashedDoc = (sync: DocSync | undefined) => ({ docId: "d", sync });
  const rows: [string, Parameters<typeof trashWords>[0], FolderMeta[], string | null][] = [
    ["a document, root connected", trashedDoc(item({ version: "v1" })), [root()], REMOVED],
    ["a document whose status went once its files left, root connected", trashedDoc({ root: "hb", conn: "c1", sent: true }), [root()], REMOVED],
    // Trashed with its folder before its first pass: nothing of it ever reached GitHub, so there is nothing to say.
    ["a document never sent, with no status", trashedDoc({ root: "hb", conn: "c1" }), [root()], null],
    ["a document never sent, root not in the list", trashedDoc({ root: "hb", conn: "c1" }), [], null],
    // Synced before the field existed: its status still holds the version it sent, which says as much.
    ["a document synced before the field, its status still there", trashedDoc({ root: "hb", conn: "c1", state: "synced", version: "v1" }), [root()], REMOVED],
    ["a document sent in part, root connected", trashedDoc(item({ state: "partial", reason: "too-large", version: "v1" })), [root()], REMOVED],
    ["a subfolder, root connected", sub, [root()], REMOVED],
    ["a document, root in the Trash", trashedDoc(item({ version: "v1" })), [inTrash(root({ state: "paused", reason: "trashed" }))], "It stays on GitHub while Handbook is in the Trash."],
    ["a subfolder, root in the Trash", sub, [inTrash(root({ state: "paused", reason: "trashed" }))], "It stays on GitHub while Handbook is in the Trash."],
    ["a document, root in the Trash before its marker says so", trashedDoc(item({ version: "v1" })), [inTrash(root())], "It stays on GitHub while Handbook is in the Trash."],
    ["a document, root paused", trashedDoc(item({ version: "v1" })), [root({ state: "paused", reason: "by-owner" })], "It stays on GitHub while Handbook isn't syncing."],
    ["a document, root connecting", trashedDoc(item({ version: "v1" })), [root({ state: "marking" })], "It stays on GitHub while Handbook isn't syncing."],
    ["a document, root disconnecting", trashedDoc(item({ version: "v1" })), [root({ state: "removing" })], "It stays on GitHub while Handbook isn't syncing."],
    ["a subfolder, root paused", sub, [root({ state: "paused", reason: "archived" })], "It stays on GitHub while Handbook isn't syncing."],
    ["a document, its root listed with no marker left", trashedDoc(item({ version: "v1" })), [folder("hb", "Handbook")], "It stays on GitHub while Handbook isn't syncing."],
    ["a document, root not in the list", trashedDoc(item({ version: "v1" })), [], "If its sync with GitHub is running, Bikeshed takes it off GitHub, and Restore sends it back."],
    ["a subfolder, root not in the list", sub, [], "If its sync with GitHub is running, Bikeshed takes it off GitHub, and Restore sends it back."],
    ["refused with an earlier version on GitHub, root connected", trashedDoc(item({ state: "refused", reason: "credential", version: "v1" })), [root()], "It's no longer on GitHub."],
    ["refused with an earlier version on GitHub, root not in the list", trashedDoc(item({ state: "refused", reason: "credential", version: "v1" })), [], "If its sync with GitHub is running, it's no longer on GitHub."],
    ["refused, never sent", trashedDoc(item({ state: "refused", reason: "credential", version: undefined })), [root()], null],
    // .bikeshedignore leaves it alone, so the Trash removes nothing from GitHub.
    ["left alone by .bikeshedignore, an earlier version on GitHub, root connected", trashedDoc(item({ state: "refused", reason: "ignored", version: "v1" })), [root()], ".bikeshedignore leaves it out, so it doesn't sync."],
    ["left alone by .bikeshedignore, root not in the list", trashedDoc(item({ state: "refused", reason: "ignored", version: "v1" })), [], ".bikeshedignore leaves it out, so it doesn't sync."],
    ["left alone by .bikeshedignore, never sent", trashedDoc(item({ state: "refused", reason: "ignored", version: undefined })), [root()], null],
    // Sent once, its status since without a version (withheld, for instance): the words of its state, never "never on GitHub".
    ["refused after it was sent, no version now", trashedDoc(item({ state: "refused", reason: "public-repo", version: undefined, sent: true })), [root()], "It's no longer on GitHub."],
    ["held after it was sent, no version now", trashedDoc(item({ state: "held", reason: "taken-on-github", version: undefined, sent: true })), [root()], "GitHub changed it after Bikeshed last sent it, so Bikeshed takes nothing off GitHub for now."],
    ["left alone by .bikeshedignore after it was sent, no version now", trashedDoc(item({ state: "refused", reason: "ignored", version: undefined, sent: true })), [root()], ".bikeshedignore leaves it out, so it doesn't sync."],
    // Only a file of it left alone: the rest goes from GitHub with it, as any document sent in part.
    ["a file of it left alone by .bikeshedignore, root connected", trashedDoc(item({ state: "partial", reason: "ignored", detail: ["docs/guide/art.psd"], version: "v1" })), [root()], REMOVED],
    ["refused, never sent, root in the Trash", trashedDoc(item({ state: "refused", reason: "credential", version: undefined })), [inTrash(root())], null],
    ["held, never sent", trashedDoc(item({ state: "held", reason: "taken-on-github", version: undefined })), [root()], null],
    ["held, changed on GitHub", trashedDoc(item({ state: "held", reason: "changed-on-github", version: "v1" })), [root()], "GitHub changed it after Bikeshed last sent it, so Bikeshed takes nothing off GitHub for now."],
    // Waiting for a paused folder (`folder-paused`): nothing of it is taken off GitHub yet, and GitHub need not have changed it.
    ["held for a paused folder, root connected", trashedDoc(item({ state: "held", reason: "folder-paused", detail: ["ben"], version: "v1" })), [root()], "Bikeshed takes nothing off GitHub for now."],
    ["held for a paused folder, its root paused", trashedDoc(item({ state: "held", reason: "folder-paused", detail: ["docs"], version: "v1" })), [root({ state: "paused", reason: "by-owner" })], "Bikeshed takes nothing off GitHub for now."],
    ["held for a paused folder, never sent", trashedDoc(item({ state: "held", reason: "folder-paused", version: undefined })), [root()], null],
    ["a mapped root's own row", inTrash(root({ state: "paused", reason: "trashed" })), [], "Its sync with GitHub is paused while it's in the Trash."],
    ["a mapped root's own row, before its marker says so", inTrash(root()), [], "Its sync with GitHub is paused while it's in the Trash."],
    ["a document with no marker", trashedDoc(undefined), [root()], null],
    ["a folder with no marker", folder("free", "Free"), [root()], null],
  ];
  it.each(rows)("%s", (_name, it_, folders, want) => {
    expect(trashWords(it_, folders)).toBe(want);
  });
});

describe("where an item is said to be read on GitHub", () => {
  const f = (id: string, name: string, sync?: SyncMarker) => folder(id, name, sync);
  const inside = f("a", "Plans", { root: "hb", conn: "c1" });
  const other = f("o", "Notes", { root: "ot", conn: "c2" });
  const otherRoot = f("ot", "Other", marker({ root: "ot", conn: "c2", repo: "acme/other", visibility: "public" }));
  const folders = [root(), inside, other, otherRoot];

  it("warns on a public or internal root only", () => {
    expect(visibilityWarning(root({ visibility: "public" }))).toBe("acme/handbook is public on GitHub, so Handbook has to stay public. Any other choice pauses its sync.");
    expect(visibilityWarning(root({ visibility: "internal" }))).toBe("acme/handbook is internal on GitHub, so Handbook has to stay public. Any other choice pauses its sync.");
    expect(visibilityWarning(root({ visibility: "private" }))).toBeNull();
    // A subfolder that carries the same facts is still not a root.
    expect(visibilityWarning(f("sub", "Sub", marker({ root: "hb", isRoot: false, visibility: "public" })))).toBeNull();
    expect(visibilityWarning(f("sub", "Sub", marker({ root: "sub", isRoot: false, visibility: "public" })))).toBeNull();
    expect(visibilityWarning(f("sub", "Sub", marker({ root: "hb", isRoot: undefined, visibility: "public" })))).toBeNull();
    expect(visibilityWarning(inside)).toBeNull();
    expect(visibilityWarning(f("x", "Free"))).toBeNull();
  });

  it("says the move hints, live, for into, out of, within, and two trees", () => {
    const free = f("free", "Free");
    expect(moveWords(free, inside, folders)).toEqual(["Moving it into Plans sends it to acme/handbook on GitHub. Private: only the people with access to it on GitHub can read it."]);
    expect(moveWords(inside, free, folders)).toEqual(["Moving it out of Plans removes it from acme/handbook on GitHub. GitHub's history keeps it."]);
    expect(moveWords(inside, root(), folders)).toEqual(["It moves on GitHub too."]);
    expect(moveWords(inside, other, folders)).toEqual([
      "Moving it out of Plans removes it from acme/handbook on GitHub. GitHub's history keeps it.",
      "Moving it into Notes sends it to acme/other on GitHub. Public: anyone can read it.",
    ]);
    expect(moveWords(free, null, folders)).toEqual([]);
    expect(moveWords(null, f("free2", "Free2"), folders)).toEqual([]);
  });

  it("moving a synced document out says so when its folder isn't in the person's list, from the document's own marker", () => {
    const free = f("free", "Free");
    const docIn = { sync: { root: "hb", conn: "c1" } };
    // The root is readable: the repository is named. The folder itself is not, so its name is not either.
    expect(moveWords(undefined, free, folders, docIn)).toEqual(["Moving it out of its folder removes it from acme/handbook on GitHub. GitHub's history keeps it."]);
    // The root is not readable either: no repository is named.
    expect(moveWords(null, free, [free], docIn)).toEqual(["Moving it out of its folder removes it from GitHub. GitHub's history keeps it."]);
    // Into a folder of the same tree it moves on GitHub too; into another, out and in.
    expect(moveWords(undefined, inside, folders, docIn)).toEqual(["It moves on GitHub too."]);
    expect(moveWords(undefined, other, folders, docIn)).toEqual([
      "Moving it out of its folder removes it from acme/handbook on GitHub. GitHub's history keeps it.",
      "Moving it into Notes sends it to acme/other on GitHub. Public: anyone can read it.",
    ]);
    // A document with no marker, or whose tree is being disconnected, says nothing out of it.
    expect(moveWords(undefined, free, folders, { sync: undefined })).toEqual([]);
    expect(moveWords(undefined, free, [root({ state: "removing" }), inside], docIn)).toEqual([]);
    // A marker that syncs it through a placement or grant is not the home's: moving the home leaves it there, as a known home says nothing.
    expect(moveWords(undefined, free, folders, { sync: { root: "hb", conn: "c1", via: "somewhere" } })).toEqual([]);
    expect(moveWords(f("home", "Home"), free, folders, { sync: { root: "hb", conn: "c1", via: "somewhere" } })).toEqual([]);
    // A folder the list does hold speaks for itself.
    expect(moveWords(inside, free, folders, docIn)).toEqual(["Moving it out of Plans removes it from acme/handbook on GitHub. GitHub's history keeps it."]);
  });

  it("promises nothing of a tree whose mapping is being disconnected, into it, out of it or within it", () => {
    const free = f("free", "Free");
    const going = [root({ state: "removing" }), inside, other, otherRoot];
    expect(moveWords(free, inside, going)).toEqual([]);
    expect(moveWords(inside, free, going)).toEqual([]);
    expect(moveWords(inside, root({ state: "removing" }), going)).toEqual([]);
    expect(moveWords(inside, other, going)).toEqual(["Moving it into Notes sends it to acme/other on GitHub. Public: anyone can read it."]);
    // Paused still sends once it resumes, so it still says so.
    expect(moveWords(free, inside, [root({ state: "paused", reason: "by-owner" }), inside])).toEqual(["Moving it into Plans sends it to acme/handbook on GitHub. Private: only the people with access to it on GitHub can read it."]);
  });

  it("drops the repository, and throws nothing, when the root is not in the list", () => {
    expect(moveWords(f("free", "Free"), inside, [])).toEqual(["Moving it into Plans sends it to GitHub. Who can read it there is set on GitHub."]);
    expect(itemAudience({ root: "hb", conn: "c1" }, [])).toEqual({ line: "GitHub", who: "Who can read it there is set on GitHub." });
    expect(itemAudience(undefined, folders)).toBeUndefined();
    // A marker with no connection is no marker, as everywhere else.
    expect(itemAudience({ root: "hb", conn: "" }, folders)).toBeUndefined();
    expect(itemAudience({ root: "hb" }, folders)).toBeUndefined();
    // A root the list holds but whose marker names no repository yet reads the same way.
    const bare = [root({ repo: undefined })];
    expect(moveWords(f("free", "Free"), inside, bare)).toEqual(["Moving it into Plans sends it to GitHub. Who can read it there is set on GitHub."]);
    expect(itemAudience({ root: "hb", conn: "c1" }, bare)).toEqual({ line: "GitHub", who: "Who can read it there is set on GitHub." });
  });
});

describe("a document someone filed in a synced folder (ADR 0055)", () => {
  const HB = root();
  const dana = folder("dh", "Dana's Handbook", { root: "hb", conn: "c1" });
  const inHandbook = [HB, dana];

  it("says why a placed document is held public-repo, and what to do", () => {
    expect(itemWords("public-repo", "held", { via: "dh" }, { repo: "acme/handbook", visibility: "public", folder: "Dana's Handbook" })).toEqual({
      fact: "acme/handbook is public and this document isn't, so it isn't on GitHub.",
      fix: "Its owner can make it public, or it can be taken out of Dana's Handbook.",
    });
  });

  it("says internal for an internal repository, and claims no visibility it doesn't know", () => {
    expect(itemWords("public-repo", "held", { via: "dh" }, { repo: "acme/handbook", visibility: "internal", folder: "Dana's Handbook" })).toEqual({
      fact: "acme/handbook is internal and this document isn't public, so it isn't on GitHub.",
      fix: "Its owner can make it public, or it can be taken out of Dana's Handbook.",
    });
    // The root's marker not read yet, or the root out of the person's sight: only what the hold itself says is certain.
    expect(itemWords("public-repo", "held", { via: "dh" }, { repo: "acme/handbook" }).fact).toBe("acme/handbook isn't private, and this document isn't public, so it isn't on GitHub.");
    expect(itemWords("public-repo", "held", { via: "dh" }).fact).toBe("The repository isn't private, and this document isn't public, so it isn't on GitHub.");
    // A marker that says private while the status still holds public-repo is a pass behind: the hold is what was decided.
    expect(itemWords("public-repo", "held", { via: "dh" }, { repo: "acme/handbook", visibility: "private" }).fact).toBe("acme/handbook isn't private, and this document isn't public, so it isn't on GitHub.");
    // The chip and the banner take the visibility from the root's marker.
    const held = doc(item({ via: "dh", state: "held", reason: "public-repo", version: undefined }));
    expect(docChip(held, root({ visibility: "internal" }), { ...loud, folders: [root({ visibility: "internal" }), dana] })?.explanation).toBe("acme/handbook is internal and this document isn't public, so it isn't on GitHub.");
    expect(syncBanner(held, root({ visibility: "internal" }), true, { folders: [root({ visibility: "internal" }), dana] })?.fact).toBe("acme/handbook is internal and this document isn't public, so it isn't on GitHub.");
  });

  it("gives no-access its placed fix and leaves the home fix alone", () => {
    expect(itemWords("no-access", "held", { via: "dh", detail: ["a.md"] }, { folder: "Dana's Handbook" }).fix).toBe("Give them edit access, or take it out of Dana's Handbook.");
    expect(itemWords("no-access", "held", { detail: ["a.md"] }).fix).toBe("Give them edit access, or move it out of this synced folder.");
  });

  it("names who can move a placed document that GitHub moved", () => {
    expect(itemWords("moved-on-github", "held", { via: "dh", detail: ["docs/b.md"] }, { adder: "Dana" })).toEqual({
      fact: "It was moved on GitHub to docs/b.md, and only Dana can move it here.",
      fix: "They can move it to match, or it can be moved back on GitHub.",
    });
    expect(itemWords("moved-on-github", "held", { via: "dh", detail: ["docs/b.md"] }, { adder: "you" }).fact).toBe("It was moved on GitHub to docs/b.md, and only you can move it here.");
    expect(itemWords("moved-on-github", "held", { detail: ["docs/b.md"] })).toEqual({
      fact: "It was moved on GitHub to docs/b.md, and only its owner can move it here.",
      fix: "Its owner can move it to match, or it can be moved back on GitHub.",
    });
  });

  it("says a paused folder's wait, naming it by its path on GitHub, or the whole repository", () => {
    expect(itemWords("folder-paused", "held", { path: "docs/a.md", detail: ["handbook/policies"] })).toEqual({
      fact: "It waits until handbook/policies on GitHub syncs again, and its copy there stays as it is until then.",
      fix: "Whoever manages handbook/policies can see why it's paused and what clears it.",
    });
    expect(itemWords("folder-paused", "held", { path: "docs/a.md" })).toEqual({
      fact: "It waits until the whole repository on GitHub syncs again, and its copy there stays as it is until then.",
      fix: "Whoever manages the whole repository can see why it's paused and what clears it.",
    });
    expect(attentionFact({ state: "held", reason: "folder-paused", detail: ["handbook"] })).toContain("handbook on GitHub");
  });

  it("explains a placed document's chip as through the folder, and the banner with its words", () => {
    const placed = { ...doc(item({ via: "dh" })), placements: [{ folderId: "dh", byUid: "u-dana" }] } as Parameters<typeof docChip>[0];
    expect(docChip(placed, HB, { quiet: false, viewer: true, folders: inHandbook })?.explanation).toBe("On GitHub through Dana's Handbook");
    // A folder the person cannot see falls back to the repository's own words.
    expect(docChip(placed, HB, { quiet: false, viewer: true, folders: [HB] })?.explanation).toBe("On GitHub in acme/handbook.");
    const held = { ...doc(item({ via: "dh", state: "held", reason: "moved-on-github", detail: ["b.md"] })), placements: [{ folderId: "dh", byUid: "u-dana" }] } as Parameters<typeof docChip>[0];
    expect(docChip(held, HB, { ...loud, folders: inHandbook, uid: "u-dana" })?.explanation).toBe("It was moved on GitHub to b.md, and only you can move it here.");
    expect(docChip(held, HB, { ...loud, folders: inHandbook, uid: "u-sam", nameOf: (u) => (u === "u-dana" ? "Dana" : null) })?.explanation).toBe(
      "It was moved on GitHub to b.md, and only Dana can move it here.",
    );
    const publicRepo = doc(item({ via: "dh", state: "held", reason: "public-repo", version: undefined }));
    const PUB = root({ visibility: "public" });
    expect(docChip(publicRepo, PUB, { ...loud, folders: [PUB, dana] })?.explanation).toBe("acme/handbook is public and this document isn't, so it isn't on GitHub.");
    expect(syncBanner(publicRepo, PUB, true, { folders: [PUB, dana] })?.fix).toBe("Its owner can make it public, or it can be taken out of Dana's Handbook.");
  });

  describe("Not on GitHub, from what the list already has", () => {
    const placedDoc = (extra: object = {}) =>
      ({ docId: "d1", folderId: "home", currentVersion: "v2", unpublished: null, viewers: [], editors: ["sam@example.com"], placements: [{ folderId: "dh", byUid: "u-dana" }], ...extra }) as Parameters<typeof notOnGitHub>[0];
    const home = folder("home", "Travel");
    const all = [HB, dana, home];

    it("says a placement that gave no access never reached GitHub", () => {
      const chip = notOnGitHub(placedDoc(), dana, all);
      expect(chip).toEqual({ kind: "notsent", label: "Not on GitHub", explanation: "Added without giving Dana's Handbook's people access, so it isn't on GitHub.", icon: "sync" });
    });

    it("says where it is instead when another folder carries it", () => {
      expect(notOnGitHub(placedDoc({ sync: item({ root: "tr", via: "other" }) }), dana, [...all, folder("other", "Team notes")])?.explanation).toBe("It's on GitHub through Team notes.");
      expect(notOnGitHub(placedDoc({ sync: item({ root: "tr" }) }), dana, all)?.explanation).toBe("It's on GitHub through Travel.");
    });

    it("claims nothing it cannot know", () => {
      // Carried by this very folder.
      expect(notOnGitHub(placedDoc({ sync: item({ via: "dh" }), editors: ["folder:dh"] }), dana, all)).toBeNull();
      // Granted, and the server has not marked it yet.
      expect(notOnGitHub(placedDoc({ editors: ["folder:dh"] }), dana, all)).toBeNull();
      expect(notOnGitHub(placedDoc({ approvers: ["folder:dh"] }), dana, all)).toBeNull();
      // Elsewhere but not in step: the chip for its state speaks, not this one.
      expect(notOnGitHub(placedDoc({ sync: item({ state: "held", reason: "editing", via: "other" }) }), dana, all)).toBeNull();
      // At home, not placed; unpublished; in the Trash; a folder that is not synced; one being disconnected.
      expect(notOnGitHub(placedDoc({ folderId: "dh", placements: [] }), dana, all)).toBeNull();
      expect(notOnGitHub(placedDoc({ unpublished: { template: "x" } }), dana, all)).toBeNull();
      expect(notOnGitHub(placedDoc({ trashed: TRASHED }), dana, all)).toBeNull();
      expect(notOnGitHub(placedDoc(), folder("plain", "Plain"), all)).toBeNull();
      expect(notOnGitHub(placedDoc(), dana, [root({ state: "removing" }), dana])).toBeNull();
    });
  });

  describe("the filing preview", () => {
    // `github` is the dry run's answer, decided on the server: `{ through }`, the folder the document would sync through
    // instead of this listing (its home or an older listing, ruling R45), or else `{ withheld }`, the send's own rule for this
    // folder's repository. A synced folder's dry run that gives its people access always carries one, so the cases below give
    // it unless they are about its absence.
    const filing = (over: Partial<Parameters<typeof filingWords>[0]> = {}) =>
      filingWords({ target: dana, role: "editor", doc: { sync: undefined, folderId: "home" }, current: null, folders: [HB, dana, folder("home", "Travel")], github: { withheld: false }, ...over });
    const withheld = (w: boolean) => ({ github: { withheld: w } });

    it("says it also goes to the repository when its people get access", () => {
      expect(filing()).toEqual(["It also goes to acme/handbook on GitHub."]);
    });

    it("says it won't go when no one new gets access", () => {
      expect(filing({ role: null })).toEqual(["It won't go to GitHub, since Dana's Handbook's people get no access."]);
    });

    it("says what the send decides for each repository, never from the document's own level alone", () => {
      const repo = (visibility?: SyncMarker["visibility"]) => [root({ visibility }), dana];
      // A private repository holds any document the folder's people get: the server answers withheld false.
      expect(filing({ folders: repo("private") })).toEqual(["It also goes to acme/handbook on GitHub."]);
      // A public or internal one holds only a document public now, by its own level or its home folder's reach.
      expect(filing({ folders: repo("public") })).toEqual(["It also goes to acme/handbook on GitHub."]);
      expect(filing({ folders: repo("internal") })).toEqual(["It also goes to acme/handbook on GitHub."]);
      // And withholds one that isn't, private, or past its date whatever reaches it: said by the repository's visibility.
      expect(filing({ folders: repo("public"), ...withheld(true) })).toEqual(["It won't go to GitHub: acme/handbook is public and this document isn't."]);
      expect(filing({ folders: repo("internal"), ...withheld(true) })).toEqual(["It won't go to GitHub: acme/handbook is internal and this document isn't public."]);
      // Where the visibility isn't known here, only what the send's answer makes certain.
      expect(filing({ folders: repo(undefined), ...withheld(true) })).toEqual(["It won't go to GitHub: acme/handbook isn't private, and this document isn't public."]);
      expect(filing({ folders: [dana], ...withheld(true) })).toEqual(["It won't go to GitHub: the repository isn't private, and this document isn't public."]);
    });

    it("never decides from the document's own level: the server's answer does", () => {
      // A whole record, as the dialog has one: its own level is there to be misread.
      const own = (visibility: "private" | "public") => ({ sync: undefined, folderId: "home", visibility });
      // Private itself, public through its home folder: it goes to a public repository.
      expect(filing({ folders: [root({ visibility: "public" }), dana], doc: own("private"), ...withheld(false) })).toEqual(["It also goes to acme/handbook on GitHub."]);
      // Public itself but withheld, its date passed: it doesn't.
      expect(filing({ folders: [root({ visibility: "public" }), dana], doc: own("public"), ...withheld(true) })).toEqual(["It won't go to GitHub: acme/handbook is public and this document isn't."]);
    });

    it("promises no send when the dry run said nothing of GitHub", () => {
      expect(filing({ github: undefined })).toEqual([]);
      expect(filing({ github: undefined, folders: [root({ state: "paused", reason: "archived" }), dana] })).toEqual([]);
      // What it is certain of still stands.
      expect(filing({ github: undefined, role: null })).toEqual(["It won't go to GitHub, since Dana's Handbook's people get no access."]);
    });

    it("says it goes once the folder syncs again while GitHub sync is off, as for a paused folder", () => {
      // The dry run says `paused` while the flag is off: a tree connected before still says where it stands.
      expect(filing({ github: { withheld: false, paused: true } })).toEqual(["It goes to acme/handbook on GitHub once Dana's Handbook syncs again."]);
      expect(filing({ folders: [dana], github: { withheld: false, paused: true } })).toEqual(["It goes to the repository on GitHub once Dana's Handbook syncs again."]);
      // What the flag doesn't change is said as ever.
      expect(filing({ folders: [root({ visibility: "public" }), dana], github: { withheld: true, paused: true } })).toEqual(["It won't go to GitHub: acme/handbook is public and this document isn't."]);
    });

    it("says a paused mapping's repository withholds it too, rather than that it goes once resumed", () => {
      expect(filing({ folders: [root({ state: "paused", reason: "archived", visibility: "public" }), dana], ...withheld(true) })).toEqual([
        "It won't go to GitHub: acme/handbook is public and this document isn't.",
      ]);
    });

    it("says a document already on GitHub does not go twice, through its home or another listing", () => {
      // The dry run says where it syncs from (`through`), and the record says it is on GitHub there.
      expect(filing({ doc: { sync: item({ root: "tr" }), folderId: "home" }, github: { through: "home" } })).toEqual(["It's already on GitHub through Travel, so it won't go again."]);
      expect(filing({ doc: { sync: item({ via: "other" }), folderId: "home" }, folders: [HB, dana, folder("other", "Team notes")], github: { through: "other" } })).toEqual([
        "It's already on GitHub through Team notes, so it won't go again.",
      ]);
    });

    it("says a document held or refused through an older listing still syncs through it, so it won't go from here", () => {
      // Held or refused, that listing is still its sync home, the oldest that gives access (ruling R45): the dry run says so.
      const folders = [HB, dana, folder("other", "Team notes"), folder("home", "Travel")];
      for (const sync of [item({ via: "other", state: "held", reason: "public-repo" }), item({ via: "other", state: "refused", reason: "credential" }), item({ via: "other", state: "partial", reason: "name" })]) {
        expect(filing({ doc: { sync, folderId: "home" }, folders, github: { through: "other" } })).toEqual(["It won't go to GitHub from Dana's Handbook: it syncs through Team notes instead."]);
      }
      // Its home in a synced tree comes first, whatever its status there.
      expect(filing({ doc: { sync: item({ root: "tr", state: "held", reason: "changed-on-github" }), folderId: "home" }, folders, github: { through: "home" } })).toEqual([
        "It won't go to GitHub from Dana's Handbook: it syncs through Travel instead.",
      ]);
      // A folder the person's list doesn't hold is named as another folder.
      expect(filing({ doc: { sync: item({ via: "x", state: "held", reason: "no-access" }), folderId: "home" }, folders, github: { through: "x" } })).toEqual([
        "It won't go to GitHub from Dana's Handbook: it syncs through another folder instead.",
      ]);
      // Synced there, it is on GitHub, and says so.
      expect(filing({ doc: { sync: item({ via: "other" }), folderId: "home" }, folders, github: { through: "other" } })).toEqual(["It's already on GitHub through Team notes, so it won't go again."]);
    });

    it("says where it syncs once the listing it replaces goes, by the dry run's answer, not by the listing going", () => {
      // Synced through the filer's own listing in Dana's Handbook, moved to Next: an older listing of somebody else's takes over.
      const leaving = { sync: item({ via: "dh" }), folderId: "home" };
      const next = folder("nx", "Next", { root: "nr", conn: "c9" });
      const nextRoot = folder("nr", "Next root", marker({ root: "nr", conn: "c9", repo: "acme/next" }));
      expect(filing({ doc: leaving, target: next, current: dana, folders: [HB, dana, next, nextRoot, folder("other", "Team notes")], github: { through: "other" } })).toEqual([
        "Removing it also removes it from acme/handbook on GitHub. GitHub's history keeps it.",
        "It won't go to GitHub from Next: it syncs through Team notes instead.",
      ]);
    });

    it("says a held current listing removes nothing from GitHub", () => {
      const held = { sync: item({ via: "dh", state: "held", reason: "no-access" }), folderId: "home" };
      expect(filing({ doc: held, target: null, current: dana })).toEqual([]);
    });

    it("says a document already on GitHub is there, even when no one new gets access", () => {
      // Giving nobody access, the dry run says nothing of GitHub: the record alone says where it is.
      expect(filing({ role: null, github: undefined, doc: { sync: item({ root: "tr" }), folderId: "home" } })).toEqual(["It's already on GitHub through Travel, so it won't go again."]);
    });

    it("says a paused mapping sends it once it syncs again", () => {
      expect(filing({ folders: [root({ state: "paused", reason: "archived" }), dana] })).toEqual(["It goes to acme/handbook on GitHub once Dana's Handbook syncs again."]);
    });

    it("leaves the listing it replaces out of 'already', and says what leaving it does", () => {
      const leaving = { sync: item({ via: "dh" }), folderId: "home" };
      const next = folder("nx", "Next", { root: "nr", conn: "c9" });
      const nextRoot = folder("nr", "Next root", marker({ root: "nr", conn: "c9", repo: "acme/next" }));
      expect(filing({ doc: leaving, target: next, current: dana, folders: [HB, dana, next, nextRoot] })).toEqual([
        "Removing it also removes it from acme/handbook on GitHub. GitHub's history keeps it.",
        "It also goes to acme/next on GitHub.",
      ]);
      expect(filing({ doc: leaving, target: null, current: dana })).toEqual(["Removing it also removes it from acme/handbook on GitHub. GitHub's history keeps it."]);
    });

    it("says nothing for a folder that is not synced, or being disconnected", () => {
      expect(filing({ target: folder("plain", "Plain") })).toEqual([]);
      expect(filing({ folders: [root({ state: "removing" }), dana] })).toEqual([]);
      expect(filing({ role: undefined })).toEqual([]);
    });
  });
});

describe("the words said where they show, kept here with the rest (SPEC §27)", () => {
  it("says the Share row of the listing a document syncs through, and what removing it does", () => {
    expect(listingOnGitHub("acme/handbook")).toBe("on GitHub: acme/handbook");
    expect(removalWords("acme/handbook")).toBe("Removing it also removes it from acme/handbook on GitHub. GitHub's history keeps it.");
    expect(removalWords(undefined)).toBe("Removing it also removes it from the repository on GitHub. GitHub's history keeps it.");
  });

  it("says the comments banner's count and the version they stayed on, word for word", () => {
    expect(leftBehindWords(3, "v2")).toBe("This version came from GitHub. 3 open comments stay on v2, where they were made.");
    expect(leftBehindWords(1, "v2")).toBe("This version came from GitHub. 1 open comment stays on v2, where it was made.");
  });
});

describe("what connecting a path brings in, as the last step before Connect says it (SPEC §27)", () => {
  const NONE = { markdown: 0, markdownBundles: 0, html: 0, htmlBundles: 0, folders: 0, templates: 0, designs: 0, notSynced: 0, ifShown: 0, leftAlone: 0, matched: 0, sent: 0 };

  it("says what is the same on both sides and what goes, after what comes in, each only when there is any", () => {
    expect(previewLines({ path: "docs", counts: { ...NONE, markdown: 2, matched: 3, sent: 4, notSynced: 1 } })).toEqual([
      "Brings in 2 Markdown documents from docs.",
      "3 documents are the same on both sides.",
      "Sends 4 documents to docs.",
      "1 page won't sync.",
    ]);
    expect(previewLines({ path: "", counts: { ...NONE, matched: 1, sent: 1 } })).toEqual([
      "Brings in nothing from the whole repository.",
      "1 document is the same on both sides.",
      "Sends 1 document to the whole repository.",
    ]);
    expect(previewLines({ path: "docs", counts: { ...NONE, sent: 2 } })).toEqual(["Brings in nothing from docs.", "Sends 2 documents to docs."]);
    expect(previewLines({ path: "docs", counts: { ...NONE, matched: 2 } })).toEqual(["Brings in nothing from docs.", "2 documents are the same on both sides."]);
  });

  it("names each kind that comes in, joined, then from where, and what won't sync or is left alone only when there is any", () => {
    expect(previewLines({ path: "docs/handbook", counts: { ...NONE, markdown: 12, htmlBundles: 2, folders: 3 } })).toEqual([
      "Brings in 12 Markdown documents, 2 HTML bundles and 3 folders from docs/handbook.",
    ]);
    expect(previewLines({ path: "docs", counts: { ...NONE, markdown: 2, markdownBundles: 3, html: 4, htmlBundles: 5, templates: 6, designs: 7, folders: 8, notSynced: 7, ifShown: 4, leftAlone: 3 } })).toEqual([
      "Brings in 2 Markdown documents, 3 Markdown bundles, 4 HTML documents, 5 HTML bundles, 6 templates, 7 design systems and 8 folders from docs.",
      "7 pages won't sync.",
      "4 other files come in only with a page that shows them.",
      "3 other files are left alone.",
    ]);
    expect(previewLines({ path: "docs", counts: { ...NONE, markdown: 1, ifShown: 2 } })).toEqual([
      "Brings in 1 Markdown document from docs.",
      "2 other files come in only with a page that shows them.",
    ]);
  });

  it("says one as one, the whole repository by name, and nothing as nothing", () => {
    expect(previewLines({ path: "", counts: { markdown: 1, markdownBundles: 1, html: 1, htmlBundles: 1, templates: 1, designs: 1, folders: 1, notSynced: 1, ifShown: 1, leftAlone: 1, matched: 0, sent: 0 } })).toEqual([
      "Brings in 1 Markdown document, 1 Markdown bundle, 1 HTML document, 1 HTML bundle, 1 template, 1 design system and 1 folder from the whole repository.",
      "1 page won't sync.",
      "1 other file comes in only with a page that shows it.",
      "1 other file is left alone.",
    ]);
    expect(previewLines({ path: "docs", counts: { ...NONE, templates: 1 } })).toEqual(["Brings in 1 template from docs."]);
    expect(previewLines({ path: "docs/new", counts: NONE })).toEqual(["Brings in nothing from docs/new."]);
  });

  it("says a page that won't sync by its path and its reason's fact", () => {
    expect(previewPageLine({ path: "docs/link.md", reason: "link-on-github" })).toBe("docs/link.md: It's a symbolic link, which Bikeshed can't bring in.");
    expect(previewPageLine({ path: "docs/README.md", reason: "not-a-template" })).toBe("docs/README.md: A Templates folder holds only templates, so this doesn't sync.");
    expect(previewPageLine({ path: "docs/x.md", reason: "something-new" })).toBe("docs/x.md: It doesn't come into Bikeshed.");
  });
});

describe("a synced document's file name", () => {
  const MARK = { root: "hb", conn: "c1" };

  it("is shown only inside a connected tree, once it has one", () => {
    expect(shownFileName({ fileName: "travel.md", sync: MARK })).toBe("travel.md");
    // One that left a tree keeps its name stored, unused (O5); a marker needs both its root and its connection.
    expect(shownFileName({ fileName: "travel.md" })).toBeNull();
    expect(shownFileName({ fileName: "travel.md", sync: { root: "hb" } as never })).toBeNull();
    expect(shownFileName({ fileName: "travel.md", sync: { root: "", conn: "c1" } })).toBeNull();
    expect(shownFileName({ fileName: "travel.md", sync: { root: "hb", conn: "" } })).toBeNull();
    expect(shownFileName({ sync: MARK })).toBeNull();
    expect(shownFileName({ fileName: "", sync: MARK })).toBeNull();
  });

  it("goes to the Rename dialog with whether it has one, and whether this person may change it: its editors alone", () => {
    const mine = { ownerEmail: "me@example.com" };
    expect(renameFileProps({ ...mine, fileName: "travel.md", sync: MARK }, "me@example.com")).toEqual({ fileName: "travel.md", synced: true, fileEditor: true });
    expect(renameFileProps({ ...mine, sync: MARK }, "me@example.com")).toEqual({ fileName: undefined, synced: true, fileEditor: true });
    expect(renameFileProps({ ...mine, fileName: "travel.md" }, "me@example.com")).toEqual({ fileName: undefined, synced: false, fileEditor: false });
    expect(renameFileProps({ ...mine, fileName: "travel.md", sync: { root: "hb" } as never }, "me@example.com")).toEqual({ fileName: undefined, synced: false, fileEditor: false });
    // An editor by name, by a folder's grant, or as an approver; never a reader, nor somebody open editing lets in.
    const theirs = { ownerEmail: "ana@example.com", fileName: "travel.md", sync: MARK };
    expect(renameFileProps({ ...theirs, editors: ["me@example.com"] }, "me@example.com").fileEditor).toBe(true);
    expect(renameFileProps({ ...theirs, editorMembers: ["me@example.com"] }, "me@example.com").fileEditor).toBe(true);
    expect(renameFileProps({ ...theirs, approvers: ["me@example.com"] }, "me@example.com").fileEditor).toBe(true);
    expect(renameFileProps({ ...theirs, viewers: ["me@example.com"], members: ["me@example.com"] } as never, "me@example.com")).toEqual({ fileName: "travel.md", synced: true, fileEditor: false });
    expect(renameFileProps({ ...theirs, visibility: "public", publicEdit: true } as never, "me@example.com").fileEditor).toBe(false);
    expect(renameFileProps({ ...theirs, editors: ["me@example.com"] }, "").fileEditor).toBe(false);
  });

  it("is said in the Rename dialog's three lines, word for word", () => {
    expect(RENAME_LINES).toEqual({
      title: "The name Bikeshed lists it under. Changing it never renames the file.",
      fileName: "Its name in its folder, here and on GitHub. Changing it renames the file on GitHub too.",
      address: "Its link. Changing it never renames the file.",
    });
    expect(FILE_NAME_EDITORS).toBe("Only the document's editors can change its file name.");
  });
});
