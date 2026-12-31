// SPDX-License-Identifier: Apache-2.0
// Telling each team, once, that this account has opened Bikeshed as a member (SPEC §18).

import { useEffect } from "react";
import { arriveInTeam, memberState } from "../../teams";
import type { TeamMeta } from "../../types";

/** Asked for already on this page load, by account and team. */
const asked = new Set<string>();

/**
 * Until a member has been here their team shows an address and says so, which
 * is how an owner finds a mistyped one. The person's own browser says it, when
 * the workspace or a document has loaded their teams, and never again once the
 * record holds their uid. A refusal or a lost request is left for the next
 * load: nothing on screen waits for it.
 */
export function useTeamArrival(teams: readonly TeamMeta[] | null, uid: string | undefined, emailLower: string | null) {
  useEffect(() => {
    if (!teams || !uid || !emailLower) return;
    for (const team of teams) {
      const key = `${uid}/${team.teamId}`;
      if (memberState(team, emailLower).uid === uid) {
        // Taken out and added again, they start over, so this may ask again.
        asked.delete(key);
      } else if (!asked.has(key)) {
        asked.add(key);
        arriveInTeam(team.teamId).catch(() => {});
      }
    }
  }, [teams, uid, emailLower]);
}
