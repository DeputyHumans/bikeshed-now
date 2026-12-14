// SPDX-License-Identifier: Apache-2.0
// The menu entry that opens a synced document on GitHub's own page, the same words in the workspace and the viewer (SPEC §27).

import { useMemo } from "react";
import type { MenuEntry } from "../components/Menu";
import { docOnGitHub } from "../github";
import { useGitHubWeb } from "../hooks/useGitHubWeb";
import type { DocMeta, FolderMeta } from "../types";
import { openBeside } from "./outboundLinks";

/**
 * Open on GitHub ↗, opening beside this page, as a synced folder's header says it: one entry, since GitHub's own page for the
 * file has its Edit and History a click away (ADR 0057). Nothing when the document has no page there.
 */
export function githubEntries(on: ReturnType<typeof docOnGitHub>): MenuEntry[] {
  if (!on) return [];
  return [{ id: "gh-open", label: "Open on GitHub ↗", onSelect: () => openBeside(on.view) }];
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
