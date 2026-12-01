// SPDX-License-Identifier: Apache-2.0
// A stand-in for the agent choice, for a test that renders a hand-off button outside the app's providers: one choice shared by every button, as the real one is (SPEC §26, ADR 0050).

import { useSyncExternalStore } from "react";
import type { AgentChoice } from "./targets";

let current: AgentChoice = "copy";
const listeners = new Set<() => void>();

/** What the stand-in holds, for a test to set before rendering or to read after a pick. */
export const agentChoice = {
  get: (): AgentChoice => current,
  set(next: AgentChoice) {
    current = next;
    for (const listener of listeners) listener();
  },
  reset() {
    current = "copy";
  },
};

export function useAgentChoice(): [AgentChoice, (next: AgentChoice) => Promise<boolean>] {
  const value = useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    () => current,
  );
  return [value, async (next) => (agentChoice.set(next), true)];
}
