// SPDX-License-Identifier: Apache-2.0
// One chip for where an item stands with GitHub, from the words sync.ts holds (SPEC §27).

import { Icon } from "./Icon";
import { useToast } from "./Toast";
import { auth } from "../firebase";
import { githubAvailability, pullUrl, tabForGitHub } from "../github";
import type { ChipWords } from "../workspace/sync";

/**
 * A button, like the expiry chip: its sentence has to be reachable by a tap,
 * and tooltips do not exist on touch. The label is hidden on a phone, so the
 * accessible name carries it. Nothing moves: a state that is changing is said
 * in words, never animated.
 *
 * A tap says its sentence, unless the chip leads somewhere: a conflict's
 * chip that names its pull request opens it on GitHub in a new tab, opened in
 * the tap itself since a browser refuses one opened later, and still says its
 * sentence when the browser allows no tab; and `onOpen`, when given, is what a
 * tap does instead, a folder's chip opening its GitHub window say.
 */
export function SyncChip({ words, onOpen }: { words: ChipWords; onOpen?: (() => void) | null }) {
  const toast = useToast();
  const tap = () => {
    if (onOpen) return onOpen();
    const pull = words.pull;
    if (!pull) return toast.show(words.explanation);
    const tab = tabForGitHub();
    void githubAvailability(auth.currentUser?.email?.toLowerCase() ?? "").then((answer) => {
      if (tab.go(pullUrl(answer.web, pull.repo, pull.number))) return;
      tab.close();
      toast.show(words.explanation);
    });
  };
  return (
    <button
      type="button"
      className="chip sync-chip"
      data-sync={words.kind}
      aria-label={words.name ?? words.label}
      title={words.explanation}
      onClick={tap}
    >
      <Icon name={words.icon} size={12} />
      <span className="chip-label">{words.label}</span>
    </button>
  );
}
