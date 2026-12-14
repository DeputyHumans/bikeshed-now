// SPDX-License-Identifier: Apache-2.0
// The branches and folders the connect window offers, read from GitHub as the repository and the branch are chosen (SPEC §27).

import { useEffect, useState } from "react";

import { repoBranches, repoFolders, type RepoBranches, type RepoFolders } from "../github";
import { messageOf } from "./GitHubParts";

/** A question to GitHub: neither while it is being asked, then one of them. */
export interface Asked<T> {
  answer?: T;
  error?: string;
}

/** The answer to the question `key` names, asked again when it changes; no key asks nothing, and an answer to an earlier one is never shown. */
function useAsked<T>(key: string | null, ask: () => Promise<T>): Asked<T> {
  const [got, setGot] = useState<{ key: string; asked: Asked<T> } | null>(null);
  useEffect(() => {
    if (key === null) return;
    let live = true;
    ask().then(
      (answer) => {
        if (live) setGot({ key, asked: { answer } });
      },
      (e: unknown) => {
        if (live) setGot({ key, asked: { error: messageOf(e) } });
      },
    );
    return () => {
      live = false;
    };
    // `ask` is what the key says.
  }, [key]);
  return got !== null && got.key === key ? got.asked : {};
}

export function useGitHubLists(state: string | null, repoId: number | null, branch: string): { branches: Asked<RepoBranches>; folders: Asked<RepoFolders>; again: () => void } {
  const [tries, setTries] = useState(0);
  const on = state !== null && repoId !== null;
  const branches = useAsked(on ? JSON.stringify([state, repoId, tries]) : null, async () => {
    const answer = await repoBranches({ state: state!, repoId: repoId! });
    if (!Array.isArray(answer?.branches)) throw new Error("GitHub's branches couldn't be read.");
    return answer;
  });
  // A branch is asked about once it is one the repository has, so an empty repository's, not there yet, never is.
  const there = branches.answer ? branches.answer.branches.includes(branch) || branches.answer.incomplete === true : branches.error !== undefined;
  const folders = useAsked(on && there && branch !== "" ? JSON.stringify([state, repoId, branch, tries]) : null, async () => {
    const answer = await repoFolders({ state: state!, repoId: repoId!, branch });
    if (!Array.isArray(answer?.folders)) throw new Error("GitHub's folders couldn't be read.");
    return answer;
  });
  return { branches, folders, again: () => setTries((n) => n + 1) };
}
