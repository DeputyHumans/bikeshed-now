// SPDX-License-Identifier: Apache-2.0
// The agent a hand-off opens: the account's choice signed in, this browser's signed out (SPEC §26, ADR 0050).

import { useViewChoice } from "../workspace/prefs";
import { isAgentChoice, type AgentChoice } from "./targets";

/**
 * One choice for every hand-off button, kept with the account's view choices
 * (`users/{uid}.view.agent`, ADR 0041), so it follows the person to every
 * device; signed out, in this browser (`SIGNED_OUT_KEYS`). Its own module so a
 * test that renders a button outside the app's providers can stand in for it
 * (`choiceStub.ts`).
 */
export function useAgentChoice(): [AgentChoice, (next: AgentChoice) => Promise<boolean>] {
  return useViewChoice<AgentChoice>("agent", "copy", isAgentChoice);
}
