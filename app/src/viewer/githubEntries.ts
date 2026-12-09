// SPDX-License-Identifier: Apache-2.0
// The menu entries that open a synced document on GitHub's own pages, the same words in the workspace and the viewer (SPEC §27).

import { useMemo } from "react";
import type { MenuEntry } from "../components/Menu";
import { docOnGitHub } from "../github";
import { useGitHubWeb } from "../hooks/useGitHubWeb";
import type { DocMeta, FolderMeta } from "../types";
import { openBeside } from "./outboundLinks";

/** View, Edit and History on GitHub, each opening beside this page; Edit only where the path is a page. Nothing when the document has no pages there. */
export function githubEntries(on: ReturnType<typeof docOnGitHub>): MenuEntry[] {
  if (!on) return [];
  return [
    { id: "gh-view", label: "View on GitHub ↗", onSelect: () => openBeside(on.view) },
    ...(on.edit ? [{ id: "gh-edit", label: "Edit on GitHub ↗", onSelect: () => openBeside(on.edit!) }] : []),
    { id: "gh-history", label: "History on GitHub ↗", onSelect: () => openBeside(on.history) },
  ];
}

/**
 * The open document's entries: asked of the server only once the record says
 * the document reached GitHub, so an unsynced document makes no request (O2).
 */
export function useDocGitHubEntries(meta: Pick<DocMeta, "sync"> | null | undefined, folders: readonly FolderMeta[], emailLower: string): MenuEntry[] {
  const sync = meta?.sync;
  const reached = Boolean(sync?.conn) && (sync?.sent === true || (sync?.there?.length ?? 0) > 0);
  const web = useGitHubWeb(reached, emailLower);
  return useMemo(() => (web && meta ? githubEntries(docOnGitHub(meta, folders, web)) : []), [web, meta, folders]);
}
