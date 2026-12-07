// SPDX-License-Identifier: Apache-2.0
// One chip for where an item stands with GitHub, from the words sync.ts holds (SPEC §27).

import { Icon } from "./Icon";
import { useToast } from "./Toast";
import type { ChipWords } from "../workspace/sync";

/**
 * A button, like the expiry chip: its sentence has to be reachable by a tap,
 * and tooltips do not exist on touch. The label is hidden on a phone, so the
 * accessible name carries it. Nothing moves: a state that is changing is said
 * in words, never animated.
 */
export function SyncChip({ words }: { words: ChipWords }) {
  const toast = useToast();
  return (
    <button
      type="button"
      className="chip sync-chip"
      data-sync={words.kind}
      aria-label={words.name ?? words.label}
      title={words.explanation}
      onClick={() => toast.show(words.explanation)}
    >
      <Icon name={words.icon} size={12} />
      <span className="chip-label">{words.label}</span>
    </button>
  );
}
