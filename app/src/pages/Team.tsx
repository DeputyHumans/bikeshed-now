// SPDX-License-Identifier: Apache-2.0
// One team: who is in it, what it can open, and everything that changes either (SPEC §18).

import { useCallback, useId, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Icon } from "../components/Icon";
import type { MenuEntry } from "../components/Menu";
import { MoreMenu } from "../components/MoreMenu";
import { Person } from "../components/Person";
import { Loading } from "../components/Spinner";
import { useToast } from "../components/Toast";
import { MemberRow } from "../components/team/MemberRow";
import { TEAM_NAME_LIMIT } from "../components/team/NewTeam";
import { PeopleBox } from "../components/team/PeopleBox";
import { TeamConfirm } from "../components/team/TeamConfirm";
import { TeamsFrame, useTeamRecords } from "../components/team/TeamsFrame";
import { givenName, usePeople } from "../people";
import { ROLE_LABEL } from "../roles";
import { agreedToScripts } from "../viewer/frameMode";
import {
  answerTeamScripts,
  countPeople,
  countShares,
  deleteTeam,
  handTeamOver,
  knownPeople,
  leaveTeam,
  memberState,
  orderedMembers,
  renameTeam,
  sharedWithTeam,
  teamRoleOf,
  updateTeamMembers,
} from "../teams";
import type { TeamMeta } from "../types";
import { SPACE, kindOf } from "../workspace/spaces";

type Asking = { kind: "remove"; email: string } | { kind: "leave" | "handover" | "delete" | "rename" };

export function Team() {
  const { teamId = "" } = useParams();
  const { teams, settled, docs, folders, me } = useTeamRecords();
  const team = teams?.find((t) => t.teamId === teamId) ?? null;
  const shares = useMemo(() => sharedWithTeam(teamId, docs ?? [], folders ?? []), [teamId, docs, folders]);
  const loaded = docs !== null && folders !== null;

  if (!team) {
    return (
      <TeamsFrame folders={folders} head={<h1 className="workspace-title">{settled ? "No such team" : "Team"}</h1>}>
        {settled ? (
          <p className="empty-state">
            You’re not in this team, or it was deleted. <Link to="/teams">See your teams</Link>
          </p>
        ) : (
          <Loading label="Opening the team" />
        )}
      </TeamsFrame>
    );
  }
  return <OneTeam key={teamId} team={team} me={me} shares={shares} loaded={loaded} folders={folders} people={knownPeople([...(docs ?? []), ...(teams ?? [])], [])} />;
}

function OneTeam({
  team,
  me,
  shares,
  loaded,
  folders,
  people,
}: {
  team: TeamMeta;
  me: string;
  shares: ReturnType<typeof sharedWithTeam>;
  loaded: boolean;
  folders: Parameters<typeof TeamsFrame>[0]["folders"];
  people: string[];
}) {
  const toast = useToast();
  const navigate = useNavigate();
  const role = teamRoleOf(team, me);
  const manages = role !== "member";
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState<Asking | null>(null);
  const close = useCallback(() => setAsking(null), []);
  // A team of one is a team waiting to be filled, so its box is already open.
  const boxOpen = manages && (adding || team.members.length === 1);
  const has = countShares(shares);
  const agrees = agreedToScripts(team, me);
  // The others, as the dialog on a document counts them: whoever is looking knows their own answer.
  const agreedCount = team.members.filter((e) => e !== me && agreedToScripts(team, e)).length;

  /** A change made in place, with a sentence for how it went. True once it has worked. */
  const change = async (what: () => Promise<unknown>, done: string): Promise<boolean> => {
    setBusy(true);
    try {
      await what();
      toast.show(done);
      return true;
    } catch (e) {
      toast.error((e as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  };

  const entries: MenuEntry[] = [
    ...(manages ? [{ id: "rename", label: "Rename…", onSelect: () => setAsking({ kind: "rename" }) }] : []),
    ...(role === "owner" ? [{ id: "handover", label: "Hand over…", onSelect: () => setAsking({ kind: "handover" }) }] : []),
    { id: "sep", separator: true },
    role === "owner"
      ? { id: "leave", label: "Leave the team…", disabled: true, reason: "You own it. Hand it over first." }
      : { id: "leave", label: "Leave the team…", danger: true, onSelect: () => setAsking({ kind: "leave" }) },
    ...(role === "owner" ? [{ id: "delete", label: "Delete the team…", danger: true, onSelect: () => setAsking({ kind: "delete" }) }] : []),
  ];

  /** What somebody out of the team can no longer open, said before it happens. */
  const loses = (who: "you" | "they") =>
    has
      ? `${who === "you" ? "You" : "They"} lose access to ${has} shared with ${team.name}, except anything ${who} can open another way.`
      : `Nothing is shared with ${team.name} yet, so ${who} lose no access.`;

  return (
    <TeamsFrame
      folders={folders}
      head={
        <>
          <h1 className="workspace-title team-title">{team.name}</h1>
          <div className="workspace-head-actions">
            {manages && !boxOpen ? (
              <button type="button" className="btn btn-primary btn-sm" onClick={() => setAdding(true)}>
                <Icon name="plus" size={15} /> Add people
              </button>
            ) : null}
            <MoreMenu label="Team actions" menuLabel={`Actions for ${team.name}`} entries={entries} />
          </div>
        </>
      }
    >
      <p className="field-hint teams-hint">
        {[countPeople(team.members.length), loaded ? countShares(shares, " · ") : ""].filter(Boolean).join(" · ")}
        {manages ? "" : `. ${team.ownerEmail} and its admins can change who is in it.`}
      </p>

      {boxOpen ? (
        <PeopleBox
          already={team.members}
          suggestions={people}
          busy={busy}
          autoFocus={adding}
          onCancel={adding ? () => setAdding(false) : undefined}
          onAdd={async (emails) => {
            const added = await change(
              () => updateTeamMembers(team.teamId, { add: emails }),
              `${emails.length === 1 ? emails[0] : countPeople(emails.length)} added to ${team.name}.`,
            );
            if (added) setAdding(false);
            return added;
          }}
        />
      ) : null}

      <section className="team-section" aria-labelledby="team-people">
        <h2 id="team-people">People</h2>
        <ul className="member-list">
          {orderedMembers(team).map((email) => (
            <MemberRow
              key={email}
              team={team}
              email={email}
              me={me}
              busy={busy}
              onAdmin={(isAdmin) =>
                void change(
                  () => updateTeamMembers(team.teamId, { admin: { email, isAdmin } }),
                  isAdmin ? `${email} is an admin now, and can add and remove people.` : `${email} is no longer an admin.`,
                )
              }
              onRemove={() => setAsking({ kind: "remove", email })}
            />
          ))}
        </ul>
      </section>

      <section className="team-section" aria-labelledby="team-shared">
        <h2 id="team-shared">Shared with this team</h2>
        {!loaded ? (
          <Loading label="Looking for what it can open" />
        ) : has === "" ? (
          <p className="field-hint">Nothing yet. Open Share on a document or a folder and type {team.name}.</p>
        ) : (
          <ul className="teams-list">
            {shares.folders.map(({ item, role: gives }) => (
              <SharedRow key={item.folderId} icon="folder" to={`/folder/${item.folderId}`} title={item.name} owner={item.ownerEmail} me={me} gives={ROLE_LABEL[gives]} note="Folder, with everything in it" />
            ))}
            {shares.docs.map(({ item, role: gives }) => (
              <SharedRow key={item.docId} icon={SPACE[kindOf(item)].icon} to={`/d/${item.address ?? item.docId}`} title={item.title} owner={item.ownerEmail} ownerUid={item.ownerUid} me={me} gives={ROLE_LABEL[gives]} />
            ))}
          </ul>
        )}
      </section>

      {/* Only once it means something: nobody agrees here, they agree on the
          document that asks (TrustDialog), and this is the way back. */}
      {agrees || (manages && agreedCount > 0) ? (
        <section className="team-section" aria-labelledby="team-scripts">
          <h2 id="team-scripts">Scripts</h2>
          {agrees ? (
            <>
              <p className="field-hint">When {team.name}’s owner or an admin turns on a document’s scripts for the team, they run for you.</p>
              <button
                type="button"
                className="btn btn-sm"
                disabled={busy}
                onClick={() => void change(() => answerTeamScripts(team.teamId, false), `Scripts from ${team.name} no longer run for you.`)}
              >
                Stop running them
              </button>
            </>
          ) : null}
          {manages && agreedCount > 0 ? (
            <p className="field-hint">
              {agreedCount} of {team.members.length - 1} other {team.members.length === 2 ? "person" : "people"} {agreedCount === 1 ? "runs" : "run"} scripts from {team.name}.
            </p>
          ) : null}
        </section>
      ) : null}

      {asking?.kind === "remove" ? (
        <TeamConfirm
          title={`Remove ${asking.email}?`}
          action="Remove"
          onClose={close}
          run={async () => {
            await updateTeamMembers(team.teamId, { remove: [asking.email] });
            toast.show(`${asking.email} is out of ${team.name}.`);
          }}
        >
          <p>{loses("they")}</p>
        </TeamConfirm>
      ) : asking?.kind === "leave" ? (
        <TeamConfirm
          title={`Leave ${team.name}?`}
          action="Leave"
          onClose={close}
          run={async () => {
            await leaveTeam(team.teamId);
            toast.show(`You left ${team.name}.`);
            navigate("/teams");
          }}
        >
          <p>{loses("you")}</p>
          <p>To come back, somebody who runs it has to add you again.</p>
        </TeamConfirm>
      ) : asking?.kind === "delete" ? (
        <TeamConfirm
          title={`Delete ${team.name}?`}
          action="Delete the team"
          onClose={close}
          run={async () => {
            await deleteTeam(team.teamId);
            toast.show(`${team.name} is deleted.`);
            navigate("/teams");
          }}
        >
          <p>
            {has
              ? `The ${has} shared with it stay where they are, and nobody can open them through the team any more. What was shared with somebody by name stays shared with them.`
              : "Nothing is shared with it, so nobody loses access to anything."}
          </p>
          <p>A deleted team can’t be brought back.</p>
        </TeamConfirm>
      ) : asking?.kind === "handover" ? (
        <HandOver team={team} me={me} onClose={close} />
      ) : asking?.kind === "rename" ? (
        <Rename team={team} onClose={close} />
      ) : null}
    </TeamsFrame>
  );
}

function SharedRow({ icon, to, title, owner, ownerUid, me, gives, note }: { icon: Parameters<typeof Icon>[0]["name"]; to: string; title: string; owner: string; ownerUid?: string | null; me: string; gives: string; note?: string }) {
  return (
    <li className="teams-row">
      <Icon name={icon} size={16} />
      <span className="trash-name">
        <Link to={to}>{title}</Link>
        <span className="caption">
          {note ? `${note} · ` : ""}
          {owner === me ? "Yours" : <Person uid={ownerUid} email={owner} />}
        </span>
      </span>
      <span className="caption team-gives">{gives}</span>
    </li>
  );
}

/** Only to somebody who has been here: the server refuses the rest, so they are shown and cannot be picked. */
function HandOver({ team, me, onClose }: { team: TeamMeta; me: string; onClose: () => void }) {
  const toast = useToast();
  const id = useId();
  const others = orderedMembers(team).filter((e) => e !== me);
  const [to, setTo] = useState("");
  const ready = others.filter((e) => memberState(team, e).uid !== null);
  const who = others.map((email) => ({ uid: memberState(team, email).uid, email }));
  usePeople(who.filter((p) => p.uid));
  return (
    <TeamConfirm
      title={`Hand over ${team.name}`}
      action="Hand over"
      danger={false}
      disabled={!to}
      onClose={onClose}
      run={async () => {
        await handTeamOver(team.teamId, to);
        toast.show(`${team.name} belongs to ${to} now. You’re still an admin.`);
      }}
    >
      <p>The new owner can delete the team or hand it to somebody else. You stay on as an admin.</p>
      {ready.length === 0 ? (
        <p className="field-hint">Nobody else in {team.name} has opened Bikeshed as a member yet. Once somebody has, you can hand it to them.</p>
      ) : (
        <fieldset className="team-choices">
          <legend className="field-label">New owner</legend>
          {who.map(({ uid, email }) => {
            const name = givenName({ uid, email });
            return (
              <label key={email} htmlFor={`${id}-${email}`} className="team-choice">
                <input id={`${id}-${email}`} type="radio" name={id} value={email} checked={to === email} disabled={!ready.includes(email)} onChange={() => setTo(email)} />
                <span className="share-principal">
                  <span className="share-name">{name ?? email}</span>
                  {name ? <span className="share-sub">{email}</span> : null}
                  {ready.includes(email) ? null : <span className="share-sub">Hasn’t opened Bikeshed as a member yet</span>}
                </span>
              </label>
            );
          })}
        </fieldset>
      )}
    </TeamConfirm>
  );
}

function Rename({ team, onClose }: { team: TeamMeta; onClose: () => void }) {
  const id = useId();
  const [name, setName] = useState(team.name);
  const wanted = name.trim();
  return (
    <TeamConfirm title="Rename the team" action="Rename" danger={false} disabled={!wanted || wanted === team.name} onClose={onClose} run={() => renameTeam(team.teamId, wanted)}>
      <div className="field">
        <label className="field-label" htmlFor={id}>
          Name
        </label>
        <input id={id} className="input" value={name} maxLength={TEAM_NAME_LIMIT} onChange={(e) => setName(e.target.value)} />
      </div>
    </TeamConfirm>
  );
}
