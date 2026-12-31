// SPDX-License-Identifier: Apache-2.0
// The three trust scopes, and who bears the risk of each (SPEC §6c, ADR 0066).

import { useEffect, useMemo, useState } from "react";
import { Modal } from "./Modal";
import { Person } from "./Person";
import { useToast } from "./Toast";
import { setTrustedForTeam, trustChoices, trustForEveryone, type TrustChoices } from "../trust";
import { answerTeamScripts, countPeople } from "../teams";
import { agreedToScripts, teamsBehind, trustedTeamsOf } from "../viewer/frameMode";
import type { DocMeta, TeamMeta } from "../types";
import { logEvent } from "../analytics";

type Scope = "global" | "team" | "personal";

const NOTHING: TrustChoices = { everyone: false, teams: [] };

/**
 * Whose scripts run, and for whom.
 *
 * It is offered only when it would change something: the document is still
 * sandboxed for this reader AND its page actually contains a script. A prompt
 * that never matters is a prompt people learn to click through, and then the
 * one that does matter gets clicked through too. Once the scripts run, the
 * same dialog is under ⋮ › Settings › Scripts…, which is the way back.
 *
 * A member of a team that runs them is asked first, because that is what they
 * are here for. Then each scope in the order of increasing consequence:
 * themselves, a team the owner runs, everyone.
 */
export function TrustDialog({
  docId,
  versionId,
  meta,
  me,
  teams,
  running,
  othersEdit,
  personallyTrusted,
  onClose,
  onPersonalTrust,
}: {
  docId: string;
  /** The version on screen, the one an owner vouches for. */
  versionId: string;
  /** Null for a reader who is not a member: only their own browser is theirs to decide. */
  meta: DocMeta | null;
  me: string;
  teams: readonly TeamMeta[];
  /** Its scripts run for this reader now. */
  running: boolean;
  /** Somebody besides the owner can change what its scripts do. */
  othersEdit: boolean;
  personallyTrusted: boolean;
  onClose: () => void;
  onPersonalTrust: (value: boolean) => Promise<void>;
}) {
  const toast = useToast();
  const isOwner = meta?.ownerEmail === me;
  // Which choice is in flight, so the button that was pressed is the one that spins.
  const [busy, setBusy] = useState<string | null>(null);
  // Owning a document does not let you run its code for everyone: only a
  // deployment's superadmins may (ADR 0021). Nor for every team it is shared
  // with (ADR 0066). The server says which; until it has, and if it cannot,
  // neither is offered.
  const [choices, setChoices] = useState<TrustChoices>(NOTHING);
  useEffect(() => {
    if (!isOwner) return;
    let live = true;
    trustChoices(docId).then(
      (answer) => live && setChoices(answer),
      () => {},
    );
    return () => {
      live = false;
    };
  }, [docId, isOwner]);

  const behind = useMemo(() => teamsBehind(meta, teams), [meta, teams]);
  const asking = isOwner ? [] : behind.filter((t) => t.members.includes(me) && !agreedToScripts(t, me));
  const agreed = isOwner ? [] : behind.filter((t) => agreedToScripts(t, me));
  // The ones on now are listed whether or not they are offered any more, so there is always a way to stop.
  const on = new Set(trustedTeamsOf(meta));
  const mine = isOwner
    ? [...choices.teams, ...teams.filter((t) => on.has(t.teamId) && !choices.teams.some((c) => c.teamId === t.teamId))]
    : [];

  // `scope` is null for taking something back, which grants nothing to count.
  const run = async (key: string, scope: Scope | null, fn: () => Promise<unknown>) => {
    setBusy(key);
    try {
      await fn();
      if (scope) logEvent({ name: "trust_grant", params: { scope } });
      onClose();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  return (
    <Modal
      title={running ? "This document’s scripts" : "This document wants to run its own code"}
      onClose={onClose}
      footer={
        <>
          <span className="spacer" />
          <button type="button" className="btn" onClick={onClose}>
            {running ? "Leave it as it is" : "Keep it sandboxed"}
          </button>
        </>
      }
    >
      {running ? (
        <p>
          Its scripts are running for you
          {personallyTrusted ? ", because you chose to run them" : agreed.length > 0 ? `, because you agreed to run scripts from ${agreed.map((t) => t.name).join(" and ")}` : ""}.
        </p>
      ) : (
        <p>
          It contains scripts, which are currently blocked. Parts of it may look
          empty until they run — a chart, a reveal, an interactive diagram.
        </p>
      )}

      <div className="trust-scopes">
        {meta
          ? asking.map((team) => (
              <div key={team.teamId} className="trust-scope" data-scope="team">
                <div className="trust-scope-title">Run scripts from {team.name}</div>
                <p className="trust-scope-note">
                  {/* What agreeing gives away, said before the button: it is not
                      this document they agree to, it is these people. */}
                  <Person uid={meta.ownerUid} email={meta.ownerEmail} /> runs this document’s scripts for {team.name}. Agree
                  once, and documents that {team.name}’s owner and admins turn on will run their scripts for you, now and
                  later. A script can do anything you can do in Bikeshed. You can take it back on the team’s page.
                </p>
                <button
                  type="button"
                  className="btn"
                  disabled={busy !== null}
                  aria-busy={busy === team.teamId}
                  onClick={() => void run(team.teamId, "team", () => answerTeamScripts(team.teamId, true))}
                >
                  Agree for {team.name}
                </button>
              </div>
            ))
          : null}

        {agreed.map((team) => (
          <div key={team.teamId} className="trust-scope" data-scope="team">
            <div className="trust-scope-title">Scripts from {team.name}</div>
            <p className="trust-scope-note">
              You run the scripts {team.name}’s owner and admins turn on. Stopping covers every document they turned on, not only this one.
            </p>
            <button
              type="button"
              className="btn"
              disabled={busy !== null}
              aria-busy={busy === team.teamId}
              onClick={() => void run(team.teamId, null, () => answerTeamScripts(team.teamId, false))}
            >
              Stop running them
            </button>
          </div>
        ))}

        {/* Once something else runs them, choosing it for yourself would change nothing. */}
        {personallyTrusted || !running ? (
          <div className="trust-scope" data-scope="personal">
            <div className="trust-scope-title">{asking.length > 0 ? "Run only this document" : "Run it in my browser"}</div>
            <p className="trust-scope-note">
              {/* Self-regarding, which is exactly why any reader may do it: the
                  only session exposed to this document's code is their own. */}
              Affects only you, on this account. Nobody else's view changes.
            </p>
            <button
              type="button"
              className="btn"
              disabled={busy !== null}
              aria-busy={busy === "personal"}
              onClick={() => void run("personal", "personal", () => onPersonalTrust(!personallyTrusted))}
            >
              {personallyTrusted ? "Sandbox it again for me" : asking.length > 0 ? "Only this document" : "Run it for me"}
            </button>
          </div>
        ) : null}

        {mine.map(({ teamId, name }) => {
          const team = teams.find((t) => t.teamId === teamId);
          const others = team ? team.members.filter((e) => e !== me) : [];
          const yes = team ? others.filter((e) => agreedToScripts(team, e)).length : 0;
          return (
            <div key={teamId} className="trust-scope" data-scope="team">
              <div className="trust-scope-title">{on.has(teamId) ? `Running for ${name}` : `Run it for ${name}`}</div>
              <p className="trust-scope-note">
                {/* Everything the button does not do by itself: it reaches only
                    those who agreed, and only this version. */}
                It runs for you, and for everyone in {name} who has agreed to its scripts
                {others.length > 0 ? `: ${yes} of ${countPeople(others.length)} so far` : ""}. The others are asked when they open
                it. A new version turns it off until you run it again.
                {othersEdit ? " Other people can edit this document, so check what its scripts do first." : ""}
              </p>
              <button
                type="button"
                className="btn"
                disabled={busy !== null}
                aria-busy={busy === teamId}
                onClick={() => void run(teamId, on.has(teamId) ? null : "team", () => setTrustedForTeam(docId, teamId, versionId, !on.has(teamId)))}
              >
                {on.has(teamId) ? `Stop for ${name}` : `Run it for ${name}`}
              </button>
            </div>
          );
        })}

        {choices.everyone ? (
          <div className="trust-scope" data-scope="global">
            <div className="trust-scope-title">Run it for everyone</div>
            <p className="trust-scope-note">
              {/* A decision made on other people's behalf, so it is a
                  superadmin's, on their own document. A trusted document's
                  code runs same-origin for every reader. */}
              This document's code will run for every reader. Only do this if you
              know where it came from.
            </p>
            <button
              type="button"
              className="btn btn-primary"
              disabled={busy !== null}
              aria-busy={busy === "global"}
              onClick={() => void run("global", "global", () => trustForEveryone(docId, versionId))}
            >
              Trust it for everyone
            </button>
          </div>
        ) : null}
      </div>
    </Modal>
  );
}
