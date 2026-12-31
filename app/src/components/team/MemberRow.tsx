// SPDX-License-Identifier: Apache-2.0
// One person in a team: who they are, what they may do in it, and what may be done about them (SPEC §18).

import { Icon } from "../Icon";
import { Menu, type MenuEntry } from "../Menu";
import { givenName, usePeople } from "../../people";
import { memberState, teamRoleOf, type TeamRole } from "../../teams";
import type { TeamMeta } from "../../types";

export const TEAM_ROLE_LABEL: Record<TeamRole, string> = { owner: "Owner", admin: "Admin", member: "Member" };

/**
 * The address is who somebody is here, and a name they gave sits beside it, as
 * in Share (ADR 0040, ADR 0055). A name shows once they have opened Bikeshed as
 * a member; until then the row says they have not, which is how a mistyped
 * address is noticed.
 */
export function MemberRow({
  team,
  email,
  me,
  busy,
  onAdmin,
  onRemove,
}: {
  team: TeamMeta;
  email: string;
  me: string;
  busy: boolean;
  onAdmin: (isAdmin: boolean) => void;
  onRemove: () => void;
}) {
  const { uid, waiting } = memberState(team, email);
  usePeople(uid ? [{ uid, email }] : []);
  const name = givenName({ uid, email });
  const role = teamRoleOf(team, email);
  const you = email === me;
  const manages = teamRoleOf(team, me) !== "member";

  // The owner's row has nothing to change: a team whose owner could be demoted
  // or taken out could end up with nobody able to put it right. Leaving is in
  // the page's own menu, so your own row does not offer to remove you.
  const entries: MenuEntry[] =
    manages && role !== "owner"
      ? [
          {
            id: "admin",
            label: role === "admin" ? "Remove as admin" : "Make admin",
            onSelect: () => onAdmin(role !== "admin"),
          },
          ...(you ? [] : [{ id: "remove", label: "Remove from the team…", danger: true, onSelect: onRemove }]),
        ]
      : [];

  return (
    <li className="member-row team-member">
      <span className="share-principal">
        <span className="share-name">
          {name ?? email}
          {you ? " (you)" : ""}
        </span>
        {name ? <span className="share-sub">{email}</span> : null}
        {waiting ? <span className="share-sub">Hasn’t opened Bikeshed since being added</span> : null}
      </span>
      {entries.length > 0 ? (
        <Menu
          label={`${email} in ${team.name}`}
          entries={entries}
          trigger={(props) => (
            <button {...props} type="button" className="btn btn-sm btn-quiet team-role" disabled={busy} aria-haspopup="menu" aria-label={`${TEAM_ROLE_LABEL[role]}: change ${email}`}>
              {TEAM_ROLE_LABEL[role]} <Icon name="chevronDown" size={13} />
            </button>
          )}
        />
      ) : (
        <span className="share-sub team-role">{TEAM_ROLE_LABEL[role]}</span>
      )}
    </li>
  );
}
