// SPDX-License-Identifier: Apache-2.0
// The Teams page: every team this account is in, what each can open, and making a new one (SPEC §18).

import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { GuideLink } from "../components/GuideLink";
import { Icon } from "../components/Icon";
import { Loading } from "../components/Spinner";
import { useToast } from "../components/Toast";
import { NewTeam } from "../components/team/NewTeam";
import { TeamsFrame, useTeamRecords } from "../components/team/TeamsFrame";
import { countPeople, countShares, knownPeople, sharedWithTeam, teamRoleOf, type TeamRole } from "../teams";

/** What you are in a team, where it is more than a member. */
const YOU: Record<TeamRole, string> = { owner: "yours", admin: "you’re an admin", member: "" };

export function Teams() {
  const { teams, settled, docs, folders, me } = useTeamRecords();
  const toast = useToast();
  const navigate = useNavigate();
  const [creating, setCreating] = useState(false);
  const people = useMemo(() => knownPeople([...(docs ?? []), ...(teams ?? [])], [me]), [docs, teams, me]);
  const rows = useMemo(() => [...(teams ?? [])].sort((a, b) => a.name.localeCompare(b.name)), [teams]);

  return (
    <TeamsFrame
      folders={folders}
      head={
        <>
          <h1 className="workspace-title">Teams</h1>
          {creating ? null : (
            <div className="workspace-head-actions">
              <button type="button" className="btn btn-primary btn-sm" onClick={() => setCreating(true)}>
                <Icon name="plus" size={15} /> New team
              </button>
            </div>
          )}
        </>
      }
    >
      <p className="field-hint teams-hint">
        Share with a team once, and everyone in it can open what you shared. Add somebody later and they can open it too. <GuideLink guide="teams" />
      </p>
      {creating ? (
        <NewTeam
          suggestions={people}
          onCancel={() => setCreating(false)}
          onDone={(team) => {
            toast.show(`${team.name} is ready. In Share, type its name to share something with it.`);
            navigate(`/teams/${team.teamId}`);
          }}
        />
      ) : null}
      {teams === null || (teams.length === 0 && !settled) ? (
        <Loading label="Opening your teams" />
      ) : rows.length === 0 ? (
        creating ? null : (
          <p className="empty-state">You’re not in a team yet. Make one when you keep sharing with the same people.</p>
        )
      ) : (
        <ul className="teams-list">
          {rows.map((team) => {
            const role = YOU[teamRoleOf(team, me)];
            // Left out until both listings are in, rather than counted as none.
            const shared = docs && folders ? countShares(sharedWithTeam(team.teamId, docs, folders), " · ") || "nothing shared yet" : "";
            return (
              <li key={team.teamId} className="teams-row">
                <Icon name="team" size={16} />
                <span className="trash-name">
                  <Link to={`/teams/${team.teamId}`}>{team.name}</Link>
                  <span className="caption">{[countPeople(team.members.length), shared, role].filter(Boolean).join(" · ")}</span>
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </TeamsFrame>
  );
}
