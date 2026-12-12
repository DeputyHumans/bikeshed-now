// SPDX-License-Identifier: Apache-2.0
// "Syncing a folder with GitHub is paused", to the folder's owner, and the sentence each pause says (SPEC §14, §27).

import { Button, Text } from "@react-email/components";
import { Layout, textStyles } from "./Layout";

/**
 * Sent once when Bikeshed pauses a folder's sync with GitHub, at most once a
 * day for each folder (email/notify.ts `claimPauseMail`), to the folder's
 * owner, the person who can act on every pause. It names the folder, the
 * repository and the branch, says why in one sentence, and links the folder.
 * It never names a file, a path, a document or anybody's address: the owner
 * opens the folder for those, where the manage view says them to whoever may
 * read them.
 */
export interface SyncPausedProps {
  origin: string;
  /** The folder's name. */
  folder: string;
  /** The repository and branch, as the root's marker names them; absent when it names none. */
  repo?: string;
  branch?: string;
  /** The pause's code, as the root carries it (lib/github/reconcile.ts `ConnectionReason`, `MappingReason`). */
  reason?: string;
  /** The folder's page, where its GitHub… view is. */
  url: string;
}

type Words = { folder: string; repo: string; branch: string; Branch: string };

/**
 * Why, and what to put right, for each pause Bikeshed makes and mails: the
 * app's words for the same pause (app/src/workspace/sync.ts `pauseWhy`), told
 * to the folder's owner, who has Sync now beside them in GitHub…. Each says
 * what was left alone only where the app's does, and only of Bikeshed's side,
 * since for a folder, a branch or a repository gone, or many files removed,
 * GitHub's side did change. `by-owner`, `trashed` and `flag-off` are not here,
 * because they are never mailed: a person chose the first two, and the third
 * is the deployment's.
 */
export const PAUSE_WHY: Readonly<Record<string, (w: Words) => string>> = {
  deletes: () => 'GitHub removed many of its documents at once, so nothing was removed here yet. Choose "Put them in the Trash" to remove them here too, or "Put them back on GitHub".',
  "path-gone": (w) => `Its folder on GitHub is gone from ${w.branch}. Nothing was removed here. Put it back on GitHub, choose "Put them back on GitHub", or remove ${w.folder}'s sync.`,
  protected: (w) => `GitHub refused Bikeshed's push to ${w.branch}. Let Bikeshed's App bypass the branch's rules, or connect another branch.`,
  "write-refused": (w) => `GitHub refused Bikeshed's write to ${w.repo}. Check that Bikeshed's App can still write to it, then choose "Sync now".`,
  "read-refused": (w) => `GitHub refused to let Bikeshed read ${w.branch} in ${w.repo}. Check that Bikeshed's App can still read it, then choose "Sync now".`,
  "tree-too-large": (w) => `A folder synced with ${w.branch} holds more files on GitHub than Bikeshed can list at once. Keep fewer files in it, or sync a smaller folder, then choose "Sync now".`,
  "branch-gone": (w) => `${w.Branch} is gone from ${w.repo}. Nothing was removed here. Put the branch back, or connect another branch.`,
  "ignore-too-large": (w) => `.bikeshedignore in ${w.repo} is too large or too complex for Bikeshed to check, so Bikeshed can't tell what to leave alone. Nothing was changed. Make it smaller or simpler on GitHub.`,
  visibility: (w) => `${w.repo} can be read by more people on GitHub than ${w.folder} can here. Make ${w.folder} public, or the repository private, then choose "Sync now".`,
  owner: (w) => `${w.folder} syncs as the account that connected it, which no longer owns it, or can't sign in or use GitHub sync. Put that right, then choose "Sync now"; or remove its sync and connect it again yourself.`,
  "app-removed": (w) => `Bikeshed's GitHub App can't reach ${w.repo} any more. Install the App on ${w.repo} again, then choose "Sync now".`,
  "repo-gone": (w) => `${w.repo} was deleted, or Bikeshed's GitHub App can't see it any more. Bring it back, then choose "Sync now"; if it's gone for good, remove ${w.folder}'s sync.`,
  archived: (w) => `${w.repo} is archived on GitHub. Unarchive it, then choose "Sync now".`,
};

/** A pause this message doesn't know, one added later or a record that holds none. */
const GENERIC = "Open it to see why, and what to put right.";

/** The sentence for a pause: its own, or the generic one. */
export function pauseWhy(reason: string | undefined, p: { folder: string; repo?: string; branch?: string }): string {
  const say = reason !== undefined && Object.hasOwn(PAUSE_WHY, reason) ? PAUSE_WHY[reason] : null;
  return say ? say({ folder: p.folder, repo: p.repo || "the repository", branch: p.branch || "the branch", Branch: p.branch || "The branch" }) : GENERIC;
}

function where(p: SyncPausedProps): string {
  return p.repo && p.branch ? `${p.repo} on ${p.branch}` : "GitHub";
}

function opening(p: SyncPausedProps): string {
  return `Bikeshed paused syncing ${p.folder} with ${where(p)}. ${pauseWhy(p.reason, p)} To see the pause and what you can choose, open ${p.folder} and choose "GitHub…" from its menu.`;
}

const subject = (p: Pick<SyncPausedProps, "folder">) => `Syncing ${p.folder} with GitHub is paused`;
const footer = (p: Pick<SyncPausedProps, "folder">) => `You received this because you own ${p.folder}. Bikeshed sends at most one a day for each folder.`;

export function syncPausedSubject(p: Pick<SyncPausedProps, "folder">): string {
  return subject(p);
}

export function SyncPaused(p: SyncPausedProps) {
  return (
    // Not governed by email preferences: like an invitation, it is about something the person owns that has stopped.
    <Layout origin={p.origin} preview={subject(p)} footnote={footer(p)} preferences={false}>
      <Text style={textStyles.heading}>{subject(p)}</Text>
      <Text style={textStyles.paragraph}>{opening(p)}</Text>
      <Button href={p.url} style={textStyles.button}>
        Open {p.folder}
      </Button>
    </Layout>
  );
}

/** The plain-text alternative. Built alongside so the two cannot drift. */
export function syncPausedText(p: SyncPausedProps): string {
  return [opening(p), ``, `Open ${p.folder}: ${p.url}`, ``, footer(p)].join("\n");
}
