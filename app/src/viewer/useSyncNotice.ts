// SPDX-License-Identifier: Apache-2.0
// What the viewer says about where a document stands with GitHub, and to whom (SPEC §27).

import { useEffect, useRef, useState } from "react";
import { githubAvailability, nudge, onGitHubUrl, pullUrl } from "../github";
import { isDocEditor as isDocEditorOf } from "../roles";
import { givenName, usePeople } from "../people";
import { adderOf, docChip, rootOf, syncBanner, type ChipWords } from "../workspace/sync";
import type { DocMeta, FolderMeta } from "../types";

/**
 * The chip is every reader's, with its fact. The banner, which says the fix,
 * is the owner's and an editor's alone: a reader cannot act on it. That split
 * is decided here, from the record and the account, so no caller can widen it.
 * GitHub's web address is asked for only when there is a link to draw: the
 * file on GitHub, or a conflict's pull request.
 *
 * Opening a document that carries a marker asks once for a pass over its
 * connection, so what GitHub changed since is brought in even if no push
 * was seen. Nothing else asks: a list, a card or a row never does (O3).
 */
export function useSyncNotice(
  meta: DocMeta | null | undefined,
  folders: readonly FolderMeta[],
  emailLower: string,
  uid?: string | null,
): { chip: ChipWords | null; banner: { fact: string; fix: string; link: string | null; pull: { url: string; label: string } | null; removed: boolean } | null } {
  const docId = meta?.docId;
  const synced = Boolean(meta?.sync?.conn);
  // Once per opening: the record changing under the reader, or flickering without its marker for a moment, is not another one.
  const nudged = useRef<string | null>(null);
  useEffect(() => {
    if (!docId || !synced || nudged.current === docId) return;
    nudged.current = docId;
    void nudge(docId);
  }, [docId, synced]);
  const root = rootOf(meta?.sync, folders);
  // A document listed in somebody's folder names who added it when it is held for something only they can do.
  const adder = meta ? adderOf(meta) : undefined;
  usePeople(adder && adder !== uid ? [{ uid: adder, email: "" }] : []);
  const names = { folders, uid: uid ?? undefined, nameOf: (by: string) => givenName({ uid: by, email: "" }) };
  const chip = meta ? docChip(meta, root, { quiet: false, viewer: true, ...names }) : null;
  const canFix = Boolean(meta) && (meta?.ownerEmail === emailLower || isDocEditorOf(meta, emailLower));
  const banner = meta ? syncBanner(meta, root, canFix, names) : null;
  const link = banner?.link ?? null;
  const wantsWeb = link !== null;
  const pull = banner?.pull ?? null;
  const asks = wantsWeb || pull !== null;
  const [web, setWeb] = useState<string | null>(null);
  useEffect(() => {
    if (!asks) return;
    let live = true;
    void githubAvailability(emailLower).then((answer) => {
      if (live) setWeb(answer.web);
    });
    return () => {
      live = false;
    };
  }, [asks, emailLower]);
  return {
    chip,
    banner: banner
      ? {
          fact: banner.fact,
          fix: banner.fix,
          link: link && web ? onGitHubUrl(web, link.repo, link.branch, link.path) : null,
          pull: pull && web ? { url: pullUrl(web, pull.repo, pull.number), label: pull.label } : null,
          removed: banner.removed === true,
        }
      : null,
  };
}
