// SPDX-License-Identifier: Apache-2.0
// Adding a person or a team, at a role up to the sharer's own (SPEC §2, §18, ADR 0017).

import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useToast } from "../Toast";
import { ROLES, ROLE_HINT, ROLE_LABEL, roleRank } from "../../roles";
import type { Role, TeamMeta } from "../../types";

/**
 * What somebody typed, as the server wants it stored.
 *
 * Three accepted forms, in the order they are distinguishable: the stored
 * `team:{id}` verbatim, because the CLI and the agent surface document it and
 * somebody pasting one should not be second-guessed; anything with an `@` as an
 * address; and everything else as a team NAME. An address is the only one of
 * the three whose shape is unambiguous, which is why it is tested before the
 * lookup rather than after.
 */
function resolvePrincipal(value: string, teamByName: Map<string, TeamMeta>): string | null {
  if (value.startsWith("team:")) return value;
  if (value.includes("@")) return value.toLowerCase();
  const team = teamByName.get(value.toLowerCase());
  return team ? `team:${team.teamId}` : null;
}

export function AddPeople({
  teams,
  upTo,
  busy,
  onAdd,
}: {
  teams: readonly TeamMeta[];
  /** The most this person may give: their own role, or approving for the owner. */
  upTo: Role;
  busy: boolean;
  onAdd: (principal: string, role: Role) => Promise<void>;
}) {
  const toast = useToast();
  const [input, setInput] = useState("");
  const [role, setRole] = useState<Role>("viewer");
  const offered = ROLES.filter((r) => roleRank(r) <= roleRank(upTo));

  /**
   * Teams are entered BY NAME and stored as `team:{id}`.
   *
   * The picker used to offer the stored form directly, so choosing a team from
   * the list filled the box with `team:` and twenty-odd random characters — the
   * one string in this dialog that means nothing to the person reading it. The
   * id is an implementation detail of the grant; the name is the grant.
   */
  const teamByName = useMemo(() => {
    const byName = new Map<string, TeamMeta>();
    for (const t of teams) byName.set(t.name.trim().toLowerCase(), t);
    return byName;
  }, [teams]);

  const add = async () => {
    const value = input.trim();
    if (!value) return;
    const principal = resolvePrincipal(value, teamByName);
    if (!principal) {
      toast.error(`No team called “${value}”. Add a person by email address, or a team by its name.`);
      return;
    }
    setInput("");
    await onAdd(principal, role);
  };

  return (
    <div className="field">
      <label className="field-label" htmlFor="share-input">
        Add a person or a team
      </label>
      <div className="field-row">
        <input
          id="share-input"
          className="input"
          placeholder="name@example.com"
          list="bshd-teams"
          value={input}
          disabled={busy}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              void add();
            }
          }}
        />
        {/* Values, not labels. A datalist shows the VALUE as the primary
            line and fills the box with it on selection, so a label here
            would have been decoration over the id. */}
        <datalist id="bshd-teams">
          {teams.map((t) => (
            <option key={t.teamId} value={t.name} />
          ))}
        </datalist>
        <select
          className="toolbar-select"
          aria-label="Access level"
          aria-describedby="share-role-hint"
          value={role}
          onChange={(e) => setRole(e.target.value as Role)}
        >
          {offered.map((r) => (
            <option key={r} value={r}>
              {ROLE_LABEL[r]}
            </option>
          ))}
        </select>
        <button type="button" className="btn btn-primary" disabled={busy || !input.trim()} onClick={() => void add()}>
          Add
        </button>
      </div>
      <span className="field-hint" id="share-role-hint">
        {ROLE_LABEL[role]}: {ROLE_HINT[role]}
      </span>
      <span className="field-hint">
        {upTo !== "approver" ? `You can give access up to your own: ${ROLE_LABEL[upTo].toLowerCase()}. ` : null}
        Anything you share reaches them the moment they sign in with this address, whether or not they have an account yet.
        {teams.length > 0 ? (
          <>
            {" "}
            Type a team’s name to share with everyone in it — <Link to="/account">manage your teams</Link>.
          </>
        ) : null}
      </span>
    </div>
  );
}
