// SPDX-License-Identifier: Apache-2.0
// The notice after a copy's first publish: who can read it, and its status as the way to Share (SPEC §17, §26).

import { useCallback } from "react";

import { useToast } from "../components/Toast";
import { firstPublishNotice } from "../templates";
import type { FolderMeta } from "../types";

/**
 * Said once it is out. It used to end on "Anyone with the link…", Share's name
 * for a wider level, which read as an offer rather than where the document
 * stands. Now the button is the status itself, Private unless its folder
 * shares it, and opens Share, which says the same thing (`readership`).
 */
export function useFirstPublishNotice(folder: FolderMeta | null | undefined, me: string, openShare: () => void, root: FolderMeta | null = null): () => void {
  const toast = useToast();
  return useCallback(() => {
    const notice = firstPublishNotice(folder, me, root);
    toast.show(notice.message, { label: notice.label, icon: notice.icon, onSelect: openShare });
  }, [folder, me, openShare, root, toast]);
}
