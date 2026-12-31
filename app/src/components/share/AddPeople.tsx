// SPDX-License-Identifier: Apache-2.0
// Adding a person or a team, at a role up to the sharer's own, and making the team where there isn't one yet (SPEC §2, §18, ADR 0017).

import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { NewTeam } from "../team/NewTeam";
import { useToast } from "../Toast";
import { ROLES, ROLE_HINT, ROLE_LABEL, roleRank } from "../../roles";
import { knownPeople, pickPrincipal, teamLabels } from "../../teams";
import type { Role, TeamMeta } from "../../types";

/** What a name typed here turned out to be, when it was not one person or one team. */
type Unclear = { kind: "choose"; labels: string[] } | { kind: "create"; name: string };

/**
 * Teams are entered BY NAME and stored as `team:{id}`.
 *
 * The picker used to offer the stored form directly, so choosing a team from
 * the list filled the box with `team:` and twenty-odd random characters, the
 * one string in this dialog that means nothing to the person reading it. The
 * id is an implementation detail of the grant; the name is the grant.
 *
 * Two teams with one name are listed apart and never guessed between, and a
 * name no team has is an offer to make it, so nobody has to leave a document
 * half shared to go and build a team somewhere else.
 */
export function AddPeople({
  teams,
  upTo,
  busy,
  me,
  members,
  onAdd,
  onTeamFilled,
}: {
  teams: readonly TeamMeta[];
  /** The most this person may give: their own role, or approving for the owner. */
  upTo: Role;
  busy: boolean;
  me?: string;
  /** Who can open it now, offered when a new team is filled. */
  members: readonly string[];
  /** True once it is shared. What was typed stays until then. */
  onAdd: (principal: string, role: Role) => Promise<boolean>;
  /** After a team made here has its people: who the grant reaches beyond what it answered. */
  onTeamFilled: (added: string[]) => void;
}) {
  const toast = useToast();
  const [input, setInput] = useState("");
  const [role, setRole] = useState<Role>("viewer");
  const [unclear, setUnclear] = useState<Unclear | null>(null);
  const [making, setMaking] = useState<string | null>(null);
  const offered = ROLES.filter((r) => roleRank(r) <= roleRank(upTo));
  const labels = useMemo(() => [...teamLabels(teams).keys()], [teams]);
  const people = useMemo(() => knownPeople([{ members }, ...teams], me ? [me] : []), [members, teams, me]);

  const add = async (typed: string) => {
    const value = typed.trim();
    if (!value) return;
    const picked = pickPrincipal(value, teams);
    if (picked.kind === "ambiguous") {
      setUnclear({ kind: "choose", labels: picked.labels });
      return;
    }
    if (picked.kind === "unknown") {
      setUnclear({ kind: "create", name: value });
      return;
    }
    setUnclear(null);
    if (await onAdd(picked.principal, role)) setInput("");
  };

  const roleSelect = (
    <select
      className="toolbar-select"
      aria-label="Access level"
      aria-describedby="share-role-hint"
      value={role}
      disabled={busy}
      onChange={(e) => setRole(e.target.value as Role)}
    >
      {offered.map((r) => (
        <option key={r} value={r}>
          {ROLE_LABEL[r]}
        </option>
      ))}
    </select>
  );
  const roleHint = (
    <span className="field-hint" id="share-role-hint">
      {ROLE_LABEL[role]}: {ROLE_HINT[role]}
    </span>
  );

  if (making !== null) {
    return (
      <NewTeam
        initialName={making}
        suggestions={people}
        between={(teamId) => onAdd(`team:${teamId}`, role)}
        onCancel={() => setMaking(null)}
        onDone={(team) => {
          setMaking(null);
          setUnclear(null);
          setInput("");
          onTeamFilled(team.added);
          toast.show(`Shared with ${team.name}. Change who is in it on its page, under Teams.`);
        }}
      >
        <div className="field">
          <span className="field-label">What the team can do here</span>
          <div className="field-row">{roleSelect}</div>
          {roleHint}
        </div>
      </NewTeam>
    );
  }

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
          onChange={(e) => {
            setInput(e.target.value);
            setUnclear(null);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              void add(input);
            }
          }}
        />
        {/* Values, not labels. A datalist shows the VALUE as the primary
            line and fills the box with it on selection, so a label here
            would have been decoration over the id. */}
        <datalist id="bshd-teams">
          {labels.map((label) => (
            <option key={label} value={label} />
          ))}
        </datalist>
        {roleSelect}
        <button type="button" className="btn btn-primary" disabled={busy || !input.trim()} onClick={() => void add(input)}>
          Add
        </button>
      </div>
      {unclear?.kind === "choose" ? (
        <div className="share-unclear" role="alert">
          <span>You’re in more than one team called “{input.trim()}”. Which one?</span>
          {unclear.labels.map((label) => (
            <button key={label} type="button" className="btn btn-sm" disabled={busy} onClick={() => void add(label)}>
              {label}
            </button>
          ))}
        </div>
      ) : unclear?.kind === "create" ? (
        <div className="share-unclear" role="alert">
          <span>You’re not in a team called “{unclear.name}”. To add a person, type their email address.</span>
          <button type="button" className="btn btn-sm" onClick={() => setMaking(unclear.name)}>
            Create the team “{unclear.name}”
          </button>
        </div>
      ) : null}
      {roleHint}
      <span className="field-hint">
        {upTo !== "approver" ? `You can give access up to your own: ${ROLE_LABEL[upTo].toLowerCase()}. ` : null}
        Anything you share reaches them the moment they sign in with this address, whether or not they have an account yet.
        {teams.length > 0 ? (
          <>
            {" "}
            Type a team’s name to share with everyone in it, or <Link to="/teams">manage your teams</Link>.
          </>
        ) : null}
      </span>
      {unclear?.kind === "create" ? null : (
        <span>
          <button type="button" className="btn btn-sm" disabled={busy} onClick={() => setMaking("")}>
            Share with a new team
          </button>
        </span>
      )}
    </div>
  );
}
