// SPDX-License-Identifier: Apache-2.0
// Sharing: people and teams, and who else can see it, for everyone it is shared with (SPEC §2, §13, §17, §18).

import { useEffect, useState } from "react";
import { Modal } from "./Modal";
import { Spinner } from "./Spinner";
import { useToast } from "./Toast";
import { VisibilitySection } from "./VisibilitySection";
import { AddPeople } from "./share/AddPeople";
import { PeopleList, describePrincipal, placementLabel } from "./share/PeopleList";
import { ShareSetting } from "./share/ShareSetting";
import { readAccess, setAccess, setReshare, type AccessState, type Placement, type SharePermissions } from "../access";
import { inheritedFolderAccess, setFolderAccess } from "../folders";
import { logEvent } from "../analytics";
import type { VisibilityState } from "../visibility";
import { grantsOf, shareCapOf, shareRefusal, type RoleGrants, type ShareCap } from "../roles";
import type { InheritedGrant, InheritedReach, Role, TeamMeta } from "../types";
import { isExpired } from "../expiry";
import type { Readership } from "../templates";

/**
 * Teams and people live in ONE list, and a team shows its expansion inline.
 *
 * "Who can actually read this" must never require a second screen. A team grant
 * is legible as intent — "the Design team can view this" — but what it MEANS is
 * six named people, and the person deciding whether to share deserves to see
 * both without navigating away.
 *
 * Everyone a document is shared with opens the same dialog: who owns it, who
 * else has access and how. Its owner changes all of it; its editors and
 * approvers, while its owner lets them, change grants up to their own role;
 * everyone else reads it. Who can see it in general stays its owner's, and
 * shows to everyone else as one line.
 */

export interface ShareTarget {
  kind: "doc" | "folder";
  id: string;
  /** A document's address now, which its link names; absent means its id (ADR 0048). */
  address?: string;
  title: string;
  ownerEmail: string;
  ownerUid?: string | null;
  viewers: string[];
  editors: string[];
  /** Absent on a record written before the role existed. */
  suggesters?: string[];
  approvers?: string[];
  /** Effective membership, so the expansion count is the real one. */
  members: string[];
  /** A document's: what the share dialog reads before the server answers, to offer what this person may do. */
  editorMembers?: string[];
  approverMembers?: string[];
  reshare?: boolean;
}

/** What each kind of person may do, before the server has said so. */
const NOTHING: SharePermissions = { role: null, share: false, upTo: null, general: false };
const OWNER: SharePermissions = { role: "owner", share: true, upTo: "approver", general: true };

function guessed(target: ShareTarget, isOwner: boolean, me: string | undefined): SharePermissions {
  if (isOwner) return OWNER;
  const cap = target.kind === "doc" && me ? shareCapOf(target, me) : null;
  if (cap === "owner") return OWNER;
  return cap === null ? NOTHING : { role: cap, share: true, upTo: cap, general: false };
}

/**
 * What the level lets in beyond the people listed, for the footer's count —
 * the record's own, or a folder's above it that has not ended.
 */
function beyondThePeople(visibility: VisibilityState["visibility"], reach: InheritedReach[] = [], filed?: Readership): string {
  const live = reach.filter((r) => r.expiresAt === null || !isExpired(r.expiresAt));
  if (visibility === "public" || filed?.level === "public" || live.some((r) => r.visibility === "public")) return ", and anyone";
  if (visibility === "unlisted" || filed?.level === "unlisted" || live.length > 0) return ", and anyone with the link";
  return "";
}

/** Somebody removed who can still read it another way, and which of those ways this person may take away too. */
interface StillReads {
  email: string;
  ways: { label: string; principal: string | null }[];
}

/**
 * Where else a person's access comes from, after their own grant went: a team
 * they are in, a folder it is filed in that gives its people access, a folder
 * above it. Only what this person can see is named; the rest is "another way".
 */
function otherWays(
  email: string,
  grants: RoleGrants,
  teams: readonly TeamMeta[],
  placements: readonly Placement[],
  inherited: readonly InheritedGrant[],
): StillReads["ways"] {
  const ways: StillReads["ways"] = [];
  for (const principal of Object.values(grants).flat()) {
    if (!principal.startsWith("team:")) continue;
    const team = teams.find((t) => t.teamId === principal.slice(5));
    if (team?.members.includes(email)) ways.push({ label: `the team ${team.name}`, principal });
  }
  for (const p of placements) {
    if (p.people.includes(email) && Object.values(grants).flat().includes(`folder:${p.folderId}`)) {
      ways.push({ label: `the folder ${placementLabel(p.path)}`, principal: `folder:${p.folderId}` });
    }
  }
  for (const g of inherited) {
    const via = g.path === "…" || g.path.endsWith("/…") ? "a folder you cannot open" : `the folder ${g.path}`;
    const team = g.principal.startsWith("team:") ? teams.find((t) => t.teamId === g.principal.slice(5)) : undefined;
    if (g.principal === email || team?.members.includes(email)) ways.push({ label: via, principal: null });
  }
  return ways;
}

export function SharePanel({
  target,
  teams,
  isOwner,
  me,
  visibility,
  filed,
  github,
  syncWarning,
  onClose,
  onChanged,
}: {
  target: ShareTarget;
  teams: TeamMeta[];
  /** Its owner, or a superadmin on what is built in (SPEC §26). */
  isOwner: boolean;
  /** Who is looking, lowercased: what they may do is read off the record until the server says. */
  me?: string;
  /** The record's level, link and expiry, and for a document its open editing. */
  visibility?: VisibilityState;
  /** Who reads a document through the folder it is filed in (`readership`), as the notice after its first publish said. */
  filed?: Readership;
  /** Who reads it on GitHub, for an item in a synced tree (SPEC §27). Absent for anything else. */
  github?: { line: string; who: string; via?: string; repo?: string };
  /** For a synced root whose repository is wider than the folder: what that asks of its visibility. */
  syncWarning?: string;
  onClose: () => void;
  onChanged: (next: RoleGrants) => void;
}) {
  const toast = useToast();
  const [grants, setGrants] = useState<RoleGrants>(() => grantsOf(target));
  const [members, setMembers] = useState<string[]>(target.members);
  const [busy, setBusy] = useState(false);
  // What the folders above give, which only the server can say: the reader
  // may not be able to open them, and the record holds only the flattened result.
  const [inherited, setInherited] = useState<InheritedGrant[]>([]);
  // And which folders above open it beyond those people (SPEC §17).
  const [reach, setReach] = useState<InheritedReach[]>([]);
  const [inheritedFailed, setInheritedFailed] = useState(false);
  // Where other people filed it, null until the server says (ADR 0055).
  const [placements, setPlacements] = useState<Placement[] | null>(null);
  const [may, setMay] = useState<SharePermissions>(() => guessed(target, isOwner, me));
  const [reshare, setReshareState] = useState(target.reshare !== false);
  const [stillReads, setStillReads] = useState<StillReads | null>(null);
  const isDoc = target.kind === "doc";
  // A document's people are read by everyone it is shared with; a folder's
  // by its owner, as its sharing is theirs.
  const reads = isOwner || (isDoc && Boolean(me && members.includes(me)));

  useEffect(() => {
    if (!reads) return;
    let live = true;
    if (isDoc) {
      void readAccess(target.id).then(
        (answer) => {
          if (!live) return;
          setInherited(answer.grants);
          setReach(answer.reach);
          setPlacements(answer.placements ?? []);
          if (answer.may) setMay(answer.may);
          if (typeof answer.reshare === "boolean") setReshareState(answer.reshare);
        },
        () => {
          if (!live) return;
          setInheritedFailed(true);
          setPlacements([]);
        },
      );
    } else {
      void inheritedFolderAccess(target.id).then(
        (rows) => {
          if (!live) return;
          setInherited(rows.grants);
          setReach(rows.reach);
        },
        () => live && setInheritedFailed(true),
      );
    }
    return () => {
      live = false;
    };
    // Asked once per dialog: a change answers with what it changed.
  }, [reads, isDoc, target.id]);
  // Followed here only for the footer: the section owns the editing of it.
  const [level, setLevel] = useState(visibility?.visibility ?? "private");
  const showsVisibility = visibility !== undefined;
  const cap: ShareCap | null = !may.share ? null : may.role === "owner" ? "owner" : (may.upTo as ShareCap | null);

  /** What a change answered: the grants, who has access now, and what this person may do after it. */
  const took = (result: Omit<AccessState, "members"> & { members?: string[] }) => {
    const next = grantsOf(result);
    setGrants(next);
    // A folder's answer names no members: its count stays what the record said.
    if (result.members) setMembers(result.members);
    if (result.placements) setPlacements(result.placements);
    if (result.may) setMay(result.may);
    if (typeof result.reshare === "boolean") setReshareState(result.reshare);
    onChanged(next);
    return next;
  };

  const apply = async (change: { add?: { principal: string; role: Role }[]; remove?: string[] }): Promise<boolean> => {
    setBusy(true);
    setStillReads(null);
    try {
      const result: Omit<AccessState, "members"> & { members?: string[] } = isDoc ? await setAccess(target.id, change) : await setFolderAccess(target.id, change);
      const next = took(result);
      for (const added of change.add ?? []) {
        logEvent({
          name: "share_grant",
          params: { role: added.role, principal: added.principal.startsWith("team:") ? "team" : "person" },
        });
      }
      // Removing somebody who still reads it another way must not look like
      // removing them: say how, and offer to take that away too.
      const person = change.remove?.length === 1 && change.remove[0].includes("@") ? change.remove[0] : null;
      if (person && result.members?.includes(person)) {
        setStillReads({ email: person, ways: otherWays(person, next, teams, result.placements ?? placements ?? [], inherited) });
      }
      return true;
    } catch (e) {
      toast.error((e as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  };

  const switchReshare = async (on: boolean) => {
    // The box shows the choice at once and holds still while it saves: a box
    // that waits for the server looks as if the click missed. A refusal puts
    // it back as it was.
    const was = reshare;
    setReshareState(on);
    setBusy(true);
    try {
      took(await setReshare(target.id, on));
    } catch (e) {
      setReshareState(was);
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const removable = (stillReads?.ways ?? []).filter(
    (w) => w.principal !== null && cap !== null && shareRefusal(grants, target.ownerEmail, { remove: [w.principal] }, cap) === null,
  );
  const people = members.length;
  const beyond = beyondThePeople(level, reach, filed);

  return (
    <Modal
      title={`Share “${target.title}”`}
      onClose={onClose}
      // Wide when the levels are in it, so the three of them sit side by side
      // and a private document's whole dialog fits a laptop screen.
      wide={showsVisibility && may.general}
      footer={
        <>
          <span className="caption">
            {/* The effective set, not the grant list: a grant to a six-person
                team is one row and six readers, and the number that matters is
                the second one. And only the whole truth for a private
                document — the level can let in everybody else. */}
            {people} {beyond ? `${people === 1 ? "person" : "people"}${beyond}` : `${people === 1 ? "person has" : "people have"} access`}
          </span>
          {/* One busy flag covers every row, so one spinner says it. */}
          {busy ? <Spinner label="Saving" /> : null}
          <span className="spacer" />
          <button type="button" className="btn" onClick={onClose}>
            Done
          </button>
        </>
      }
    >
      {cap !== null && may.upTo ? (
        <AddPeople
          teams={teams}
          upTo={may.upTo}
          busy={busy}
          me={me}
          members={members}
          onAdd={(principal, role) => apply({ add: [{ principal, role }] })}
          // The grant was answered while its maker was the only one in the team.
          onTeamFilled={(added) => setMembers((now) => [...new Set([...now, ...added])])}
        />
      ) : (
        <div className="banner" role="note">
          {isDoc && reshare
            ? `Only ${target.ownerEmail}, its editors and its approvers can change who has access.`
            : `Only ${target.ownerEmail} can change who has access.`}
        </div>
      )}

      <PeopleList
        ownerEmail={target.ownerEmail}
        ownerUid={target.ownerUid}
        me={me}
        grants={grants}
        teams={teams}
        inherited={inherited}
        placements={isDoc ? placements : []}
        github={github}
        cap={cap}
        busy={busy}
        onChange={(change) => void apply(change)}
      />
      {stillReads ? (
        <div className="banner" role="status" data-still-reads="">
          {describePrincipal(stillReads.email, teams).label} can still read it through{" "}
          {stillReads.ways.length > 0 ? stillReads.ways.map((w) => w.label).join(", ") : "another way"}.{" "}
          {removable.length > 0 ? (
            <button type="button" className="btn btn-sm" disabled={busy} onClick={() => void apply({ remove: removable.map((w) => w.principal as string) })}>
              Remove that too
            </button>
          ) : stillReads.ways.some((w) => w.principal === null) ? (
            "Change that on the folder."
          ) : null}
        </div>
      ) : null}
      {inheritedFailed ? <p className="caption">Could not load who has access through its folders.</p> : null}

      {showsVisibility ? (
        <VisibilitySection
          target={{ kind: target.kind, id: target.id, address: target.address }}
          current={visibility}
          inheritedReach={reach}
          filed={filed}
          readOnly={!may.general}
          ownerEmail={target.ownerEmail}
          syncWarning={syncWarning}
          onChanged={(next) => setLevel(next.visibility)}
        />
      ) : null}

      {isDoc && may.general ? <ShareSetting reshare={reshare} busy={busy} onChange={(on) => void switchReshare(on)} /> : null}
    </Modal>
  );
}
