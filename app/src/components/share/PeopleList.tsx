// SPDX-License-Identifier: Apache-2.0
// Who has access, and what each may do there: the owner, who reads it on GitHub, direct grants, folders above, and people's folders (SPEC §2, §13, §18, §27, ADR 0055).

import { Icon } from "../Icon";
import { givenName, usePeople } from "../../people";
import { GRANT_LIST, ROLES, ROLE_LABEL, shareRefusal, type RoleGrants, type ShareCap } from "../../roles";
import { teamLabels } from "../../teams";
import type { Placement } from "../../access";
import type { InheritedGrant, Role, TeamMeta } from "../../types";
import { listingOnGitHub, removalWords } from "../../workspace/sync";

/** What a grant's row calls it, for a direct grant and an inherited one alike. */
export function describePrincipal(principal: string, teams: readonly TeamMeta[]) {
  const isTeam = principal.startsWith("team:");
  const team = isTeam ? teams.find((t) => t.teamId === principal.slice(5)) : undefined;
  // What this row IS, said once. It is also what the accessible names use: a
  // screen reader was being read "Remove team colon" and twenty characters of
  // base-62, which is the same defect as showing the id, only worse.
  // Two teams with one name are told apart here as they are in the picker.
  const named = team ? [...teamLabels(teams)].find(([, t]) => t.teamId === team.teamId)?.[0] : undefined;
  const label = isTeam ? (named ?? `team ${principal.slice(5)}`) : principal;
  const size = !isTeam
    ? null
    : team
      ? `${team.members.length} ${team.members.length === 1 ? "person" : "people"}`
      : // A team is readable only by its own members, so an unresolved
        // grant means one of two things and the interface cannot tell
        // them apart. Saying which it might be beats asserting the
        // wrong one.
        "deleted, or a team you are not in";
  return { isTeam, team, label, size };
}

/** A folder's path as the server masked it: `…` for a level the caller may not open. */
export function placementLabel(path: string): string {
  return path === "…" || path.endsWith("/…") ? "a folder you cannot open" : path;
}

/**
 * The address is who somebody is; a name they gave sits beside it, never in
 * its place (ADR 0040). With no name known the address stands alone, rather
 * than a name made up from it saying the same thing twice.
 */
function Person({ email, uid, you }: { email: string; uid?: string | null; you?: boolean }) {
  const name = givenName({ uid, email });
  return (
    <>
      {name ? (
        <span className="share-name">
          {name}
          {you ? " (you)" : ""}
        </span>
      ) : null}
      <span className={name ? "share-sub" : "share-name"}>
        {email}
        {you && !name ? " (you)" : ""}
      </span>
    </>
  );
}

/** The options a row offers: the whole ladder, with what this person may not give greyed out. */
function RoleSelect({
  id,
  label,
  value,
  allowed,
  none,
  disabled,
  onChange,
}: {
  id: string;
  label: string;
  value: Role | "none";
  allowed: (role: Role) => boolean;
  /** Offer "Listed only", for a folder it is filed in. */
  none?: boolean;
  disabled?: boolean;
  onChange: (role: Role | "none") => void;
}) {
  return (
    <span className="share-role">
      <label className="visually-hidden" htmlFor={id}>
        Access for {label}
      </label>
      <select
        id={id}
        className="toolbar-select"
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value as Role | "none")}
      >
        {none ? <option value="none">Listed only</option> : null}
        {ROLES.map((r) => (
          <option key={r} value={r} disabled={r !== value && !allowed(r)}>
            {ROLE_LABEL[r]}
          </option>
        ))}
      </select>
    </span>
  );
}

/**
 * A grant made on a folder above, so it is changed there and not here: no
 * select and no remove. A person granted directly as well gets both rows,
 * because removing the direct grant leaves this one, and the dialog must not
 * let that look like removing them.
 */
function InheritedRow({ grant, teams, me }: { grant: InheritedGrant; teams: readonly TeamMeta[]; me?: string }) {
  const { isTeam, label, size } = describePrincipal(grant.principal, teams);
  const hidden = grant.path === "…" || grant.path.endsWith("/…");
  const via = hidden ? "via a folder you cannot open" : `via ${grant.path}`;
  return (
    <li className="share-row">
      <Icon name={isTeam ? "team" : "eye"} />
      <span className="share-principal">
        {isTeam ? <span className="share-name">{label}</span> : <Person email={label} you={label === me} />}
        {size ? <span className="share-sub">{size}</span> : null}
        <span className="share-sub">{via}</span>
      </span>
      <span className="share-role share-sub">{ROLE_LABEL[grant.role]}</span>
    </li>
  );
}

function PrincipalRow({
  principal,
  role,
  teams,
  me,
  allowed,
  removable,
  disabled,
  onRole,
  onRemove,
}: {
  principal: string;
  role: Role;
  teams: readonly TeamMeta[];
  me?: string;
  /** Null when this row cannot be changed by whoever is looking. */
  allowed: ((role: Role) => boolean) | null;
  removable: boolean;
  disabled?: boolean;
  onRole: (role: Role) => void;
  onRemove: () => void;
}) {
  const { isTeam, team, label, size } = describePrincipal(principal, teams);
  return (
    <li className="share-row">
      <Icon name={isTeam ? "team" : "eye"} />
      <span className="share-principal">
        {isTeam ? <span className="share-name">{label}</span> : <Person email={label} you={label === me} />}
        {size ? <span className="share-sub">{size}</span> : null}
      </span>
      {allowed ? (
        <RoleSelect
          id={`role-${principal}`}
          label={label}
          value={role}
          allowed={allowed}
          disabled={disabled}
          onChange={(next) => next !== "none" && onRole(next)}
        />
      ) : (
        <span className="share-role share-sub">{ROLE_LABEL[role]}</span>
      )}
      {removable ? (
        <button type="button" className="icon-btn" aria-label={`Remove ${label}`} disabled={disabled} onClick={onRemove}>
          <Icon name="close" />
        </button>
      ) : null}
      {isTeam && team ? (
        <details className="team-expansion">
          <summary>Who that is</summary>
          {team.members.join(", ")}
        </details>
      ) : null}
    </li>
  );
}

/**
 * A folder somebody filed the document in (ADR 0055). It is listed there,
 * and when it gives access, that folder's people read it up to the role here,
 * each no more than their own in that folder. Its link and public level never
 * reach it, so this row counts people, never "anyone".
 */
function PlacementRow({
  placement,
  me,
  allowed,
  removable,
  repo,
  disabled,
  onRole,
  onRemove,
}: {
  placement: Placement;
  me?: string;
  allowed: ((role: Role) => boolean) | null;
  removable: boolean;
  /** The repository this listing sends it to, when it is the one that does (SPEC §27). */
  repo?: string;
  disabled?: boolean;
  onRole: (role: Role | "none") => void;
  onRemove: () => void;
}) {
  usePeople(placement.by ? [{ uid: placement.byUid, email: placement.by }] : []);
  const label = placementLabel(placement.path);
  const filer = placement.mine || (me && placement.by === me)
    ? "you"
    : placement.by
      ? (givenName({ uid: placement.byUid, email: placement.by }) ?? placement.by)
      : "someone no longer here";
  const count = placement.people.length;
  return (
    <li className="share-row" data-placement={placement.folderId}>
      <Icon name="folder" />
      <span className="share-principal">
        <span className="share-name">{label}</span>
        <span className="share-sub">
          Added by {filer}
          {placement.role ? ` · ${count} ${count === 1 ? "person" : "people"}` : ""}
          {repo ? ` · ${listingOnGitHub(repo)}` : ""}
        </span>
        {repo && removable && placement.role ? (
          <span className="share-sub" data-github-removal="">
            {removalWords(repo)}
          </span>
        ) : null}
      </span>
      {allowed ? (
        <RoleSelect
          id={`role-folder-${placement.folderId}`}
          label={label}
          value={placement.role ?? "none"}
          allowed={allowed}
          none
          disabled={disabled}
          onChange={onRole}
        />
      ) : (
        <span className="share-role share-sub">{placement.role ? ROLE_LABEL[placement.role] : "Listed only"}</span>
      )}
      {removable && placement.role ? (
        <button
          type="button"
          className="icon-btn"
          aria-label={`Remove access through ${label}`}
          title="Its people lose the access this gave them. It stays listed there."
          disabled={disabled}
          onClick={onRemove}
        >
          <Icon name="close" />
        </button>
      ) : null}
    </li>
  );
}

export function PeopleList({
  ownerEmail,
  ownerUid,
  me,
  grants,
  teams,
  inherited,
  placements,
  github,
  cap,
  busy,
  onChange,
}: {
  ownerEmail: string;
  ownerUid?: string | null;
  me?: string;
  grants: RoleGrants;
  teams: readonly TeamMeta[];
  inherited: readonly InheritedGrant[];
  /** Null until the server has said where it is filed; a folder's grant is drawn once it has. */
  placements: readonly Placement[] | null;
  /** Who reads it on GitHub, for an item in a synced tree (SPEC §27). Absent for anything else. */
  github?: { line: string; who: string; via?: string; repo?: string };
  /** Who is looking may change grants up to this, or nothing. */
  cap: ShareCap | null;
  busy: boolean;
  onChange: (change: { add?: { principal: string; role: Role }[]; remove?: string[] }) => void;
}) {
  // Highest role first: who can do the most is what anyone checks first. A
  // folder's grant is drawn with where it is filed, not as a person.
  const principals = [...ROLES]
    .reverse()
    .flatMap((r) => grants[GRANT_LIST[r]].map((p) => ({ principal: p, role: r })));
  const direct = principals.filter((p) => !p.principal.startsWith("folder:"));
  const filed: Placement[] = placements
    ? [
        ...placements.map((p) => ({ ...p, role: principals.find((g) => g.principal === `folder:${p.folderId}`)?.role ?? null })),
        // A folder's grant with no filing to show for it: said, never hidden.
        ...principals
          .filter((g) => g.principal.startsWith("folder:") && !placements.some((p) => `folder:${p.folderId}` === g.principal))
          .map((g) => ({ folderId: g.principal.slice(7), path: "…", byUid: "", by: null, at: null, role: g.role, people: [], mine: false, canRemove: false })),
      ]
    : [];
  usePeople([{ uid: ownerUid, email: ownerEmail }, ...direct.filter((p) => !p.principal.startsWith("team:")).map((p) => ({ email: p.principal }))]);

  const refusal = (change: { add?: { principal: string; role: Role }[]; remove?: string[] }) =>
    cap === null ? "no" : shareRefusal(grants, ownerEmail, change, cap);
  const allowedFor = (principal: string) => {
    if (cap === null) return null;
    const allowed = (role: Role) => refusal({ add: [{ principal, role }] }) === null;
    // A row whose holder can do more than this person is drawn as it is, unchangeable.
    return ROLES.some(allowed) ? allowed : null;
  };
  const removable = (principal: string) => cap !== null && refusal({ remove: [principal] }) === null;

  return (
    <>
      <ul className="share-list">
        <li className="share-row">
          <Icon name="shield" />
          <span className="share-principal">
            <Person email={ownerEmail} uid={ownerUid} you={ownerEmail === me} />
            <span className="share-sub">Owner — cannot be removed</span>
          </span>
        </li>
        {github ? (
          <li className="share-row" data-github="">
            <Icon name="sync" />
            <span className="share-principal">
              <span className="share-name">{github.line}</span>
              <span className="share-sub">{github.who}</span>
            </span>
          </li>
        ) : null}
        {direct.map(({ principal, role }) => (
          <PrincipalRow
            key={principal}
            principal={principal}
            role={role}
            teams={teams}
            me={me}
            allowed={allowedFor(principal)}
            removable={removable(principal)}
            disabled={busy}
            onRole={(next) => onChange({ add: [{ principal, role: next }] })}
            onRemove={() => onChange({ remove: [principal] })}
          />
        ))}
        {inherited.map((grant) => (
          <InheritedRow key={`${grant.folderId}:${grant.principal}`} grant={grant} teams={teams} me={me} />
        ))}
      </ul>
      {filed.length > 0 ? (
        <>
          <h3 className="share-group" id="share-filed-heading">
            In people’s folders
          </h3>
          <ul className="share-list" aria-labelledby="share-filed-heading">
            {filed.map((placement) => {
              const principal = `folder:${placement.folderId}`;
              // Changed like any grant, never added here: a folder is given
              // access by filing the document in it.
              const allowed = placement.role ? allowedFor(principal) : null;
              return (
                <PlacementRow
                  key={placement.folderId}
                  placement={placement}
                  me={me}
                  allowed={allowed}
                  removable={removable(principal)}
                  repo={github?.via === placement.folderId ? github.repo : undefined}
                  disabled={busy}
                  onRole={(next) => onChange(next === "none" ? { remove: [principal] } : { add: [{ principal, role: next }] })}
                  onRemove={() => onChange({ remove: [principal] })}
                />
              );
            })}
          </ul>
        </>
      ) : null}
    </>
  );
}
