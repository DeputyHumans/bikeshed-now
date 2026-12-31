// SPDX-License-Identifier: Apache-2.0
// The owner's one press to run a new version's scripts for the teams the last one ran them for (SPEC §6c, ADR 0066).

import { useEffect, useMemo, useState } from "react";
import { useToast } from "../components/Toast";
import { setTrustedForTeam, trustChoices } from "../trust";
import { trustedTeamsOf } from "./frameMode";

export interface ScriptsAgain {
  /** The teams, named as a sentence names them. */
  teams: string;
  busy: boolean;
  onAgain: () => void;
}

/**
 * Which of those teams may be offered is the server's to say: the document may
 * no longer be shared with one, or its owner may no longer run it, and offering
 * either would only be refused. It is asked only when there is something to
 * offer, so an ordinary document costs nothing.
 */
export function useScriptsAgain(options: {
  docId: string;
  /** The version on screen, which is the one being vouched for. */
  versionId: string;
  /** `trustedTeamsBefore` off the document. */
  before: unknown;
  /** Its owner is reading the head, which has scripts, and nothing runs them for everyone. */
  offer: boolean;
}): ScriptsAgain | null {
  const { docId, versionId, before, offer } = options;
  const toast = useToast();
  const ids = useMemo(() => trustedTeamsOf({ trustedTeams: before }), [before]);
  const wanted = offer ? ids.join(" ") : "";
  const [teams, setTeams] = useState<{ teamId: string; name: string }[]>([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setTeams([]);
    if (!wanted) return;
    const ran = new Set(wanted.split(" "));
    let live = true;
    trustChoices(docId).then(
      (answer) => live && setTeams(answer.teams.filter((t) => ran.has(t.teamId))),
      // Unasked, the plain offer stands, and its dialog asks again.
      () => {},
    );
    return () => {
      live = false;
    };
  }, [docId, wanted]);

  if (!wanted || teams.length === 0) return null;
  const names = teams.map((t) => t.name).join(" and ");
  return {
    teams: names,
    busy,
    onAgain: () => {
      setBusy(true);
      void (async () => {
        try {
          for (const team of teams) await setTrustedForTeam(docId, team.teamId, versionId, true);
          toast.show(`Its scripts run for ${names} again.`);
        } catch (e) {
          toast.error((e as Error).message);
        } finally {
          setBusy(false);
        }
      })();
    },
  };
}
