// SPDX-License-Identifier: Apache-2.0
// Which open comments a version brought in from GitHub left on the one before it, for the viewer's banner, whose words are sync.ts's (SPEC §27).

import { useMemo } from "react";
import { useNavigate } from "react-router-dom";
import type { DocVersion } from "../types";
import { leftBehindWords } from "../workspace/sync";

/**
 * Only for a version that names the commit it came from and records open
 * threads left behind: the server writes both, together, when a change from
 * GitHub replaces a version that had open threads (functions/src/lib/github/ingest.ts).
 * The version they stayed on is the one this was made from, or failing a
 * record of that, the one before it. Anything else, a person's version
 * included, says nothing.
 */
export function useLeftBehind(versions: readonly DocVersion[], viewing: string | undefined): { words: string; version: string } | null {
  return useMemo(() => {
    const at = viewing ? versions.findIndex((v) => v.versionId === viewing) : -1;
    if (at < 0) return null;
    const shown = versions[at];
    const count = shown.threadsLeftBehind;
    if (!shown.github?.commit || typeof count !== "number" || !Number.isSafeInteger(count) || count < 1) return null;
    const base = typeof shown.parentVersion === "string" && shown.parentVersion !== "" ? shown.parentVersion : versions[at - 1]?.versionId;
    return base ? { words: leftBehindWords(count, base), version: base } : null;
  }, [versions, viewing]);
}

/**
 * The banner as the viewer's strip takes it: the words, the version they stayed
 * on, and what opening it does, which is to go to that version under the same
 * link key, so a reader who came by a key stays within it.
 */
export function useLeftBehindBanner(
  versions: readonly DocVersion[],
  viewing: string | undefined,
  docId: string,
  linkKey: string,
): { words: string; version: string; onOpen: () => void } | null {
  const left = useLeftBehind(versions, viewing);
  const navigate = useNavigate();
  return useMemo(
    () => (left ? { ...left, onOpen: () => navigate(`/d/${docId}/${left.version}${linkKey ? `?k=${encodeURIComponent(linkKey)}` : ""}`) } : null),
    [left, navigate, docId, linkKey],
  );
}
