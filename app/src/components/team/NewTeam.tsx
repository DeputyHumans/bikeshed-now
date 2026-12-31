// SPDX-License-Identifier: Apache-2.0
// Making a team and filling it in one go, on the Teams page and inside Share (SPEC §18).

import { useId, useRef, useState, type ReactNode } from "react";
import { useToast } from "../Toast";
import { PeopleBox } from "./PeopleBox";
import { createTeam, updateTeamMembers } from "../../teams";

/** The longest name the server takes. */
export const TEAM_NAME_LIMIT = 120;

/**
 * Three calls in an order that matters: make the team, share with it while its
 * maker is the only one in it, then add everybody. Adding them first would
 * email each person twice, once for the team and once for the document.
 *
 * A step that fails leaves what is typed, and the next press carries on with
 * the team already made rather than making a second one with the same name.
 */
export function NewTeam({
  initialName = "",
  suggestions,
  between,
  children,
  onDone,
  onCancel,
}: {
  initialName?: string;
  suggestions: readonly string[];
  /** Run once the team exists and before anybody else is in it. False stops there. */
  between?: (teamId: string) => Promise<boolean>;
  /** What else the maker decides, between its name and its people. */
  children?: ReactNode;
  onDone: (team: { teamId: string; name: string; added: string[] }) => void;
  onCancel: () => void;
}) {
  const toast = useToast();
  const id = useId();
  const [name, setName] = useState(initialName);
  const [busy, setBusy] = useState(false);
  const made = useRef<{ teamId: string; name: string; shared: boolean } | null>(null);
  const [exists, setExists] = useState(false);

  const make = async (emails: string[]): Promise<boolean> => {
    const wanted = name.trim();
    if (!wanted) {
      toast.error("Give the team a name.");
      return false;
    }
    setBusy(true);
    try {
      if (!made.current) {
        made.current = { ...(await createTeam(wanted)), shared: false };
        setExists(true);
      }
      const team = made.current;
      if (between && !team.shared) {
        if (!(await between(team.teamId))) return false;
        team.shared = true;
      }
      if (emails.length > 0) await updateTeamMembers(team.teamId, { add: emails });
      onDone({ teamId: team.teamId, name: team.name, added: emails });
      return true;
    } catch (e) {
      toast.error((e as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="new-team" role="group" aria-label="New team">
      <div className="field">
        <label className="field-label" htmlFor={id}>
          Team name
        </label>
        <input
          id={id}
          className="input"
          placeholder="Design"
          value={name}
          maxLength={TEAM_NAME_LIMIT}
          autoFocus={!initialName}
          disabled={busy || exists}
          onChange={(e) => setName(e.target.value)}
        />
      </div>
      {children}
      <PeopleBox
        label="People in it"
        already={[]}
        suggestions={suggestions}
        busy={busy}
        submit="Create team"
        optional
        autoFocus={Boolean(initialName)}
        hint="You’re in it already, as its owner. Each person you add gets an email."
        onAdd={make}
        onCancel={onCancel}
      />
    </div>
  );
}
