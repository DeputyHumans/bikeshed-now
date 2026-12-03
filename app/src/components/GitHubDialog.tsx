// SPDX-License-Identifier: Apache-2.0
// Connect to GitHub…: a folder's owner pairs folders with paths on a branch, sees who reads what on each side, and manages the connection once made (SPEC §27).

import { useEffect, useId, useRef, useState, type ReactNode } from "react";

import {
  branchRules,
  connect,
  connectionStatus,
  disconnect,
  finishConnect,
  goToGitHub,
  onGitHubUrl,
  pauseMapping,
  removeMapping,
  resumeMapping,
  startConnect,
  syncNow,
  syncRootOf,
  verifiedRepos,
  type Connected,
  type ConnectionStatus,
  type GitHubRepo,
  type MappingLine,
  type Verified,
} from "../github";
import { ApiError } from "../api";
import { readership } from "../templates";
import type { FolderMeta, SyncMarker, SyncState } from "../types";
import { liveReach } from "../visibility";
import { SPACE, kindOf } from "../workspace/spaces";
import { locationOf } from "../workspace/tree";
import { Icon } from "./Icon";
import { Modal } from "./Modal";

/**
 * Connecting is a round trip: this dialog asks the server for GitHub's
 * address, the browser goes there, and GitHub sends it back to the folder's
 * page, which opens the dialog again at Choose with what GitHub proved. Only
 * the ops decide anything, each as the account on screen; the dialog checks
 * nothing the server does not check again, and shows the server's words for
 * whatever it refuses.
 *
 * Who can read it is asked before anything is made, side by side, because
 * syncing is sharing in both directions: a public repository shows a folder
 * to everyone, so it waits until the folder is public too.
 *
 * Once made, the same dialog opened on a mapping's root manages the
 * connection, and both its progress and that view read each root's state
 * live from the workspace's folder list, which the reconciler writes.
 */

/** One row of Choose: a folder of the person's, and its path in the repository. */
export interface DraftRow {
  folderId: string;
  path: string;
}

/** What has been chosen so far, kept across a detour to Share. */
export interface Draft {
  repoId: number | null;
  branch: string;
  rows: DraftRow[];
}

/** Where the dialog opens. */
export type GitHubStart =
  /** From the folder's menu: what syncing does, or on a mapping's root, its connection. */
  | { kind: "open" }
  /** Back from GitHub with a code, exchanged once. */
  | { kind: "finish"; state: string; code: string }
  /** Back from GitHub without one. */
  | { kind: "failed" }
  /** The same flow again after Share, from where it was left. */
  | { kind: "carryOn"; state: string; at: "choose" | "audience"; draft: Draft };

export interface GitHubDialogProps {
  /** The folder it was opened from, live from the workspace's list. */
  folder: FolderMeta;
  /** The person's folders, live: the ones they may add, and each root's state as the reconciler moves it. */
  folders: readonly FolderMeta[];
  me: string;
  /** What is built in, which never syncs. */
  builtIn: ReadonlySet<string>;
  start: GitHubStart;
  /** "Open Share" on a folder that has to be public first; the flow carries on from `carryOn` once Share closes. */
  onShare: (folder: FolderMeta, carryOn: GitHubStart) => void;
  onClose: () => void;
}

/** The server allows this many in one connect (functions/src/lib/github/connect.ts). */
const MAX_ROWS = 20;
const RETURN_FAILED = "GitHub didn't connect this folder: the sign-in was cancelled, or GitHub said no. You can try again.";
const INCOMPLETE =
  "Only the first 1,000 repositories in each account or organisation are listed. If yours isn't here, ask an organisation owner to give Bikeshed's GitHub App access to fewer repositories, or to yours alone.";

const messageOf = (e: unknown) => (e instanceof Error ? e.message : String(e));
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const pathWords = (path: string) => (path === "" ? "the whole repository" : path);
/** A path as the server keeps it: no spaces around it, no leading or trailing slash. */
const normalPath = (path: string) => path.trim().replace(/^\/+|\/+$/g, "");

/** "Handbook", "Handbook and Policies", "Handbook, Policies and Eng notes". */
function listed(names: string[]): string {
  if (names.length <= 1) return names[0] ?? "";
  return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

/** One mapping as a line: the repository, its branch and path, and the folder it syncs with. */
const mappingLine = (repo: string, branch: string, path: string, name: string) => `${repo} · ${branch} · ${pathWords(path)} ⇄ ${name}`;

/**
 * Why a mapping is paused and what to fix, as words that follow "is paused:",
 * or null for a reason this page does not know. Every reason but the owner's
 * own is the reconciler's to clear, and a pass checks it again on Sync now,
 * so where that button is beside the words (`act`), they end by saying to
 * choose it once the cause is put right (functions/src/lib/github/mappings.ts
 * `why`).
 */
function pauseWhy(reason: string | undefined, repo: string, name: string, act = true, branch?: string): string | null {
  const then = act ? ", then choose Sync now" : "";
  switch (reason) {
    case "by-owner":
      // Neutral: whoever manages it may have paused it, its owner or the person who connected it.
      return "it was paused by hand. Resume it to carry on.";
    case "flag-off":
      return `GitHub sync was turned off on this Bikeshed. Wait until it's back on${then}.`;
    case "app-removed":
      return `Bikeshed's GitHub App can't reach ${repo} any more. Install the App on ${repo} again${then}.`;
    case "repo-gone":
      return `${repo} was deleted, or Bikeshed's GitHub App can't see it any more. Bring it back${then}; if it's gone for good, remove this folder's sync.`;
    case "archived":
      return `${repo} is archived on GitHub. Unarchive it${then}.`;
    case "protected":
      // Sync now sits beside it, as for every pause the system makes, and says only what to put right: Bikeshed tries again by itself.
      return `GitHub refused Bikeshed's push to ${branch || "the branch"}. Let Bikeshed's App bypass the branch's rules, or connect another branch.`;
    case "write-refused":
      return `GitHub refused Bikeshed's write to ${repo}. Check that Bikeshed's App can still write to it${then}.`;
    case "tree-too-large":
      return `The branch holds more files than Bikeshed can read at once. Connect a branch with fewer files${then}.`;
    case "visibility":
      return `${repo} can be read by more people on GitHub than ${name} can here. Make ${name} public, or the repository private${then}.`;
    case "trashed":
      return `${name} is in the Trash. Restore it${then}.`;
    case "owner":
      return `${name} syncs as the account that connected it, which no longer owns it, or can't sign in or use GitHub sync. Put that right${act ? `${then};` : ","} or remove this folder's sync and connect it again yourself.`;
    default:
      return null;
  }
}

/** A paused mapping's state line: the pause, and what to fix; with `act`, then Sync now, which sits beside it. */
export function pausedWords(reason: string | undefined, repo: string, name: string, act = true, branch?: string): string {
  if (reason === "by-owner") return "Paused. Resume it to carry on.";
  const why = pauseWhy(reason, repo, name, act, branch);
  return why ? `Paused. ${why}` : "Paused.";
}

/** A mapping's state as a row shows it: the marker's, or `disconnected` once its root's marker no longer names the connection. */
type Shown = SyncState | "disconnected";

const STATE_WORDS: Record<Shown, string> = {
  marking: "Connecting",
  connected: "Connected",
  paused: "Paused",
  removing: "Disconnecting",
  disconnected: "Disconnected. It no longer syncs with GitHub.",
};

function stateWords(state: Shown, reason: string | undefined, repo: string, name: string, act = true, branch?: string): string {
  return state === "paused" ? pausedWords(reason, repo, name, act, branch) : (STATE_WORDS[state] ?? state);
}

/** Who can read a repository on GitHub, by its visibility. */
function onGitHub(repo: GitHubRepo): string {
  if (repo.visibility === "public") return `Public: ${repo.fullName}. Anyone can read it.`;
  if (repo.visibility === "internal") return `Internal: ${repo.fullName}. Everyone in its organisation on GitHub can read it.`;
  return `Private: ${repo.fullName}. Only the people with access to it on GitHub can read it.`;
}

/** A root's live state, from its marker, where the person's list holds it. */
function liveState(folder: FolderMeta | undefined): { state: SyncState; reason?: string } | null {
  const marker = syncRootOf(folder);
  return marker?.state ? { state: marker.state, ...(marker.reason ? { reason: marker.reason } : {}) } : null;
}

/** The names a refusal lists beside its sentence, when the server lists any. */
const namesOf = (e: unknown): string[] => (e instanceof ApiError && e.names ? e.names : []);

function ErrorBanner({ children, names = [] }: { children: ReactNode; names?: string[] }) {
  return (
    <div className="banner banner-error" role="alert">
      {names.length > 0 ? <p>{children}</p> : children}
      {names.length > 0 ? (
        <ul>
          {names.map((n) => (
            <li key={n}>{n}</li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

export function GitHubDialog(props: GitHubDialogProps) {
  // Decided once: a root that a flow connects meanwhile stays in the flow.
  const [managing] = useState(props.start.kind === "open" && syncRootOf(props.folder) !== null);
  return managing ? <ManageConnection {...props} /> : <ConnectFlow {...props} />;
}

// --- Connecting ----------------------------------------------------------------

type Step = "intro" | "checking" | "choose" | "audience" | "confirm" | "progress";

/** The repository and branch to start from: carried on, the root's own when adding to it, or the only one there is. */
function withRepoDefaults(draft: Draft, repos: GitHubRepo[], adding: SyncMarker | null): Draft {
  if (draft.repoId !== null && repos.some((r) => r.id === draft.repoId)) return draft;
  const same = adding ? repos.find((r) => r.fullName === adding.repo) : undefined;
  const pick = same ?? (repos.length === 1 ? repos[0] : undefined);
  if (!pick) return { ...draft, repoId: null };
  return { ...draft, repoId: pick.id, branch: same && adding?.branch ? adding.branch : pick.defaultBranch };
}

function ConnectFlow({ folder, folders, me, builtIn, start, onShare, onClose }: GitHubDialogProps) {
  // From a mapping's root, the flow adds another folder to a connection.
  const [adding] = useState(() => syncRootOf(folder));
  const [step, setStep] = useState<Step>(start.kind === "finish" || start.kind === "carryOn" ? "checking" : "intro");
  const [error, setError] = useState<string | null>(start.kind === "failed" ? RETURN_FAILED : null);
  // What a refusal lists beside its sentence: the names a synced tree would not take.
  const [errorNames, setErrorNames] = useState<string[]>([]);
  // Whether GitHub holds the chosen branch to rules, asked when Confirm opens; unknown stays quiet.
  const [rules, setRules] = useState<boolean | null>(null);
  const [proof, setProof] = useState<(Verified & { state: string }) | null>(null);
  const [draft, setDraft] = useState<Draft>(() =>
    start.kind === "carryOn"
      ? start.draft
      : { repoId: null, branch: "", rows: [adding ? { folderId: "", path: "" } : { folderId: folder.folderId, path: folder.slug ?? "" }] },
  );
  const [made, setMade] = useState<Connected | null>(null);
  const [busy, setBusy] = useState<"go" | "install" | "connect" | null>(null);
  // The state above disables the buttons on the next render; this stops a second click before it.
  const inFlight = useRef(false);
  // A code is exchanged once: React's second mount in development reuses the first answer.
  const asked = useRef<Promise<Verified> | null>(null);

  useEffect(() => {
    if (start.kind !== "finish" && start.kind !== "carryOn") return;
    const { state } = start;
    const at = start.kind === "carryOn" ? start.at : "choose";
    asked.current ??= start.kind === "finish" ? finishConnect(state, start.code) : verifiedRepos(state);
    let live = true;
    asked.current.then(
      (verified) => {
        if (!live) return;
        setProof({ ...verified, state });
        setDraft((d) => withRepoDefaults(d, verified.repos, adding));
        setStep(at);
      },
      (e: unknown) => {
        if (!live) return;
        setError(messageOf(e));
        setStep("intro");
      },
    );
    return () => {
      live = false;
    };
    // Asked once, for the start the dialog opened with.
  }, []);

  const byId = new Map(folders.map((f) => [f.folderId, f]));
  byId.set(folder.folderId, folder);
  const nameOf = (id: string) => byId.get(id)?.name ?? "";
  const repo = proof?.repos.find((r) => r.id === draft.repoId) ?? null;
  const title = `Connect “${folder.name}” to GitHub`;

  const confirming = step === "confirm" && proof !== null && repo !== null;
  const confirmedBranch = draft.branch.trim();
  useEffect(() => {
    if (!confirming || !proof || !repo) return;
    let live = true;
    setRules(null);
    branchRules({ state: proof.state, repoId: repo.id, branch: confirmedBranch }).then(
      (answer) => {
        if (live) setRules(answer.rules === true);
      },
      () => {
        // A warning, never a gate: the connect itself refuses what it must.
        if (live) setRules(null);
      },
    );
    return () => {
      live = false;
    };
    // Asked for the branch Confirm shows, once for each time it opens.
  }, [confirming, proof?.state, repo?.id, confirmedBranch]);

  const go = async (install: boolean) => {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(install ? "install" : "go");
    setError(null);
    try {
      const { url } = await startConnect({ folderId: folder.folderId, install });
      // The page is leaving; the buttons stay as they are until it has.
      goToGitHub(url);
    } catch (e) {
      setError(messageOf(e));
      inFlight.current = false;
      setBusy(null);
    }
  };

  const connectNow = async () => {
    if (inFlight.current || !proof || !repo) return;
    inFlight.current = true;
    setBusy("connect");
    setError(null);
    setErrorNames([]);
    try {
      const answer = await connect({
        state: proof.state,
        repoId: repo.id,
        branch: draft.branch.trim(),
        mappings: draft.rows.map((r) => ({ folderId: r.folderId, path: normalPath(r.path) })),
      });
      setMade(answer);
      setStep("progress");
    } catch (e) {
      setError(messageOf(e));
      setErrorNames(namesOf(e));
    } finally {
      inFlight.current = false;
      setBusy(null);
    }
  };

  if (step === "checking") {
    return (
      <Modal title={title} wide onClose={onClose}>
        <h3>Back from GitHub</h3>
        <p role="status">Checking which repositories you can push to…</p>
      </Modal>
    );
  }

  if (step === "intro" || !proof) {
    return (
      <Modal
        title={title}
        wide
        onClose={onClose}
        footer={
          <button type="button" className="btn btn-primary" disabled={busy !== null} aria-busy={busy === "go"} onClick={() => void go(false)}>
            Continue on GitHub
          </button>
        }
      >
        {error ? <ErrorBanner>{error}</ErrorBanner> : null}
        <h3>Keep it in step with GitHub</h3>
        <p>
          {folder.name} syncs with a folder in a GitHub repository. Changes here become commits there, and pushes there become new versions here. Comments, suggestions and sharing stay in Bikeshed.
        </p>
        <p className="field-hint">
          GitHub asks you to sign in and pick the repositories Bikeshed's GitHub App may use. Then you come back here to say where {folder.name} goes.
        </p>
      </Modal>
    );
  }

  if (step === "progress" && made) {
    const rows = made.mappings.map((m) => {
      const live = liveState(byId.get(m.folderId));
      return { ...m, name: nameOf(m.folderId), state: live?.state ?? m.state, reason: live?.reason };
    });
    const done = rows.every((r) => r.state === "connected");
    const names = listed(rows.map((r) => r.name));
    const paused = rows.filter((r) => r.state === "paused");
    const going = rows.filter((r) => r.state === "removing");
    const are = (n: number) => (n === 1 ? "is" : "are");
    // Never a step that goes on saying it is connecting: a pause, or a removal
    // made elsewhere meanwhile, is said in words.
    let headline = "Connecting";
    let line = `Connecting ${names} to ${made.repo} on ${made.branch}…`;
    if (done) {
      headline = "Connected";
      line = `${names} ${are(rows.length)} connected to ${made.repo} on ${made.branch}.`;
    } else if (paused.length === 1) {
      // What to fix, without Sync now: that button is in GitHub…, where the folder is managed.
      const why = pauseWhy(paused[0].reason, made.repo, paused[0].name, false, made.branch);
      headline = "Paused";
      line = why ? `${paused[0].name} is paused: ${why}` : `${paused[0].name} is paused.`;
    } else if (paused.length > 1) {
      headline = "Paused";
      line = `${listed(paused.map((r) => r.name))} are paused. Each folder below says what clears it.`;
    } else if (!rows.some((r) => r.state === "marking") && going.length > 0) {
      headline = "Disconnecting";
      line = `${listed(going.map((r) => r.name))} ${are(going.length)} being disconnected.`;
    }
    return (
      <Modal
        title={title}
        wide
        onClose={onClose}
        footer={
          <button type="button" className="btn btn-primary" onClick={onClose}>
            Done
          </button>
        }
      >
        <h3>{headline}</h3>
        <p role="status">{line}</p>
        <ul className="member-list">
          {rows.map((r) => (
            <li key={r.folderId} className="member-row">
              <Icon name="sync" size={16} />
              <span className="share-principal">
                <span className="share-name">{mappingLine(made.repo, made.branch, r.path, r.name)}</span>
                <span className="share-sub">{stateWords(r.state, r.reason, made.repo, r.name, false)}</span>
              </span>
            </li>
          ))}
        </ul>
      </Modal>
    );
  }

  if (step === "audience" && repo) {
    const chosen = draft.rows.map((r) => ({ row: r, f: byId.get(r.folderId) }));
    // A public or internal repository shows what syncs to more people than a folder that isn't public does (SPEC §27).
    const blocked = repo.visibility === "private" ? [] : chosen.filter((c) => c.f && liveReach(c.f) !== "public");
    return (
      <Modal
        title={title}
        wide
        onClose={onClose}
        footer={
          <>
            <button type="button" className="btn btn-primary" disabled={blocked.length > 0} onClick={() => setStep("confirm")}>
              Next
            </button>
            <span className="spacer" />
            <button type="button" className="btn btn-quiet" onClick={() => setStep("choose")}>
              Back
            </button>
          </>
        }
      >
        <h3>Who can read it</h3>
        <p className="field-hint">
          What syncs can be read in both places: here, by whoever can read the folder, and on GitHub, by whoever can read {repo.fullName}.
        </p>
        {blocked.map(({ f }) =>
          f ? (
            <ErrorBanner key={f.folderId}>
              <span>
                {`${repo.fullName} is ${repo.visibility} on GitHub, and ${f.name} isn't public here. Make ${f.name} public first, or choose a private repository.`}
              </span>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => onShare(f, { kind: "carryOn", state: proof.state, at: "audience", draft })}
              >
                Open Share
              </button>
            </ErrorBanner>
          ) : null,
        )}
        <ul className="member-list">
          {chosen.map(({ row, f }) => {
            const here = readership(f, me);
            return (
              <li key={row.folderId} className="member-row">
                <Icon name="sync" size={16} />
                <span className="share-principal">
                  <span className="share-name">{`${f?.name ?? ""} ⇄ ${pathWords(normalPath(row.path))}`}</span>
                  <span className="share-sub">
                    <span className="field-label">Here</span> {`${here.label}. ${capital(here.words)} can read it.`}
                  </span>
                  <span className="share-sub">
                    <span className="field-label">On GitHub</span> {onGitHub(repo)}
                  </span>
                </span>
              </li>
            );
          })}
        </ul>
      </Modal>
    );
  }

  if (step === "confirm" && repo) {
    const branch = draft.branch.trim();
    return (
      <Modal
        title={title}
        wide
        onClose={onClose}
        footer={
          <>
            <button type="button" className="btn btn-primary" disabled={busy !== null} aria-busy={busy === "connect"} onClick={() => void connectNow()}>
              Connect
            </button>
            <span className="spacer" />
            <button type="button" className="btn btn-quiet" disabled={busy !== null} onClick={() => setStep("audience")}>
              Back
            </button>
          </>
        }
      >
        {error ? <ErrorBanner names={errorNames}>{error}</ErrorBanner> : null}
        {rules ? (
          <div className="banner banner-warn" role="status">
            {`${branch} has protection rules. Bikeshed's App must be allowed to push to it, or the first push will be refused.`}
          </div>
        ) : null}
        <h3>Ready to connect</h3>
        <ul className="member-list">
          {draft.rows.map((r) => (
            <li key={r.folderId} className="member-row">
              <Icon name="sync" size={16} />
              <span className="share-name">{mappingLine(repo.fullName, branch, normalPath(r.path), nameOf(r.folderId))}</span>
            </li>
          ))}
        </ul>
        <p>Changes here become commits there, and pushes there become new versions here. Comments, suggestions and sharing stay in Bikeshed.</p>
      </Modal>
    );
  }

  // Choose: the repository, the branch, and each folder's path.
  const free = folders
    .filter((f) => f.ownerEmail === me && !builtIn.has(f.folderId) && !f.trashed && !f.sync?.root && f.folderId !== folder.folderId)
    .map((f) => {
      const kind = kindOf(f);
      const where = locationOf(f.folderId, folders, kind) ?? f.name;
      return { f, label: kind === "document" ? where : `${where} (${SPACE[kind].name})` };
    })
    .sort((a, b) => a.label.localeCompare(b.label));
  const takenElsewhere = (i: number) => new Set(draft.rows.filter((_, j) => j !== i).map((r) => r.folderId));
  const optionsFor = (i: number) => free.filter((o) => !takenElsewhere(i).has(o.f.folderId));
  const canAdd = draft.rows.length < MAX_ROWS && optionsFor(draft.rows.length).length > 0;
  const ready = repo !== null && draft.branch.trim() !== "" && draft.rows.length > 0 && draft.rows.every((r) => r.folderId !== "");
  const setRow = (i: number, next: Partial<DraftRow>) =>
    setDraft((d) => ({ ...d, rows: d.rows.map((r, j) => (j === i ? { ...r, ...next } : r)) }));
  const chooseRepo = (value: string) => {
    const picked = proof.repos.find((r) => String(r.id) === value) ?? null;
    setDraft((d) => ({
      ...d,
      repoId: picked?.id ?? null,
      branch: picked ? (adding && picked.fullName === adding.repo && adding.branch ? adding.branch : picked.defaultBranch) : d.branch,
    }));
  };
  const fixedFirst = !adding;

  return (
    <Modal
      title={title}
      wide
      onClose={onClose}
      footer={
        <button
          type="button"
          className="btn btn-primary"
          disabled={!ready}
          onClick={() => {
            setError(null);
            setStep("audience");
          }}
        >
          Next
        </button>
      }
    >
      {error ? <ErrorBanner>{error}</ErrorBanner> : null}
      <h3>Where it syncs</h3>
      <p className="caption">Signed in to GitHub as @{proof.login}.</p>
      {proof.repos.length === 0 ? (
        <p>Bikeshed's GitHub App isn't on any repository you can push to yet. “Can't see your repository?” installs it, and brings you back here.</p>
      ) : null}
      {proof.incomplete ? (
        // Installing the App again lists nothing more: it is on them already, past what the server reads (functions/src/lib/github/connect.ts).
        <p className="field-hint">{INCOMPLETE}</p>
      ) : null}
      <div className="field">
        <label className="field-label" htmlFor="github-repo">
          Repository
        </label>
        <select id="github-repo" className="select" value={draft.repoId ?? ""} onChange={(e) => chooseRepo(e.target.value)}>
          <option value="">Choose a repository</option>
          {proof.repos.map((r) => (
            <option key={r.id} value={r.id}>
              {`${r.fullName} · ${r.visibility}`}
            </option>
          ))}
        </select>
        <span>
          <button type="button" className="btn btn-quiet btn-sm" disabled={busy !== null} aria-busy={busy === "install"} onClick={() => void go(true)}>
            Can't see your repository?
          </button>
        </span>
      </div>
      <div className="field">
        <label className="field-label" htmlFor="github-branch">
          Branch
        </label>
        <input
          id="github-branch"
          className="input"
          value={draft.branch}
          autoComplete="off"
          spellCheck={false}
          onChange={(e) => setDraft((d) => ({ ...d, branch: e.target.value }))}
        />
      </div>
      <div className="field">
        <span className="field-label">Folders, each with its path in the repository</span>
        {draft.rows.map((row, i) => {
          const name = nameOf(row.folderId);
          return (
            <div key={i} className="field-row">
              {i === 0 && fixedFirst ? (
                <span className="share-name">{folder.name}</span>
              ) : (
                <select
                  // `.input` shares `.select`'s look, and takes the row's share of its width rather than a line of its own.
                  className="input"
                  aria-label={`Folder ${i + 1}`}
                  value={row.folderId}
                  onChange={(e) => {
                    const picked = byId.get(e.target.value);
                    setRow(i, { folderId: e.target.value, ...(row.path === "" && picked ? { path: picked.slug ?? "" } : {}) });
                  }}
                >
                  <option value="">Choose a folder</option>
                  {optionsFor(i).map((o) => (
                    <option key={o.f.folderId} value={o.f.folderId}>
                      {o.label}
                    </option>
                  ))}
                </select>
              )}
              <Icon name="sync" size={16} />
              <input
                className="input"
                aria-label={`Path for ${name || `folder ${i + 1}`}`}
                placeholder="docs/handbook"
                value={row.path}
                autoComplete="off"
                spellCheck={false}
                onChange={(e) => setRow(i, { path: e.target.value })}
              />
              {(i > 0 || !fixedFirst) && draft.rows.length > 1 ? (
                <button
                  type="button"
                  className="btn btn-quiet btn-sm"
                  aria-label={`Remove folder ${i + 1}`}
                  onClick={() => setDraft((d) => ({ ...d, rows: d.rows.filter((_, j) => j !== i) }))}
                >
                  Remove
                </button>
              ) : null}
            </div>
          );
        })}
        <span className="field-hint">A path is a folder in the repository, such as docs/handbook. Leave it empty for the whole repository.</span>
        <span>
          <button
            type="button"
            className="btn btn-sm"
            disabled={!canAdd}
            onClick={() => setDraft((d) => ({ ...d, rows: [...d.rows, { folderId: "", path: "" }] }))}
          >
            <Icon name="plus" size={14} /> Add a mapping
          </button>
        </span>
      </div>
    </Modal>
  );
}

// --- Managing --------------------------------------------------------------------

type Asking = { kind: "remove"; line: MappingLine } | { kind: "disconnect" };

/** A consequential change, asked inline: what it does, and that it deletes nothing. */
function Ask({ title, children, yes, busy, onYes, onNo }: { title: string; children: ReactNode; yes: string; busy: boolean; onYes: () => void; onNo: () => void }) {
  const id = useId();
  return (
    <div className="banner banner-warn" role="group" aria-labelledby={id}>
      <div>
        <p>
          <strong id={id}>{title}</strong>
        </p>
        <p>{children}</p>
        <div className="member-actions">
          <button type="button" className="btn btn-danger btn-sm" disabled={busy} aria-busy={busy} onClick={onYes}>
            {yes}
          </button>
          <button type="button" className="btn btn-quiet btn-sm" disabled={busy} onClick={onNo}>
            Keep syncing
          </button>
        </div>
      </div>
    </div>
  );
}

function ManageConnection({ folder, folders, onClose }: GitHubDialogProps) {
  // The connection this dialog manages, as the root it opened on names it.
  const [conn] = useState(() => syncRootOf(folder)?.conn ?? null);
  const [status, setStatus] = useState<ConnectionStatus | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [asking, setAsking] = useState<Asking | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const inFlight = useRef(false);
  // Read again after each change: the answer is the server's, and the reconciler's to move.
  const [reads, setReads] = useState(0);
  const ids = useId();

  useEffect(() => {
    let live = true;
    connectionStatus(folder.folderId).then(
      (s) => {
        if (live) setStatus(s);
      },
      (e: unknown) => {
        if (live) setError(messageOf(e));
      },
    );
    return () => {
      live = false;
    };
  }, [folder.folderId, reads]);

  const perform = async (what: string, run: () => Promise<unknown>, leaving = false) => {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(what);
    setError(null);
    try {
      await run();
      if (leaving) return;
      setAsking(null);
      setReads((n) => n + 1);
    } catch (e) {
      setError(messageOf(e));
    }
    inFlight.current = false;
    setBusy(null);
  };

  const addFolder = () =>
    void perform(
      "add",
      async () => {
        const { url } = await startConnect({ folderId: folder.folderId });
        goToGitHub(url);
      },
      true,
    );

  /**
   * Each root's live state over the server's answer, which the reconciler
   * moves on from. A mapping's root carries its marker for as long as the
   * mapping lasts, and a removal ends with both gone, so a folder whose live
   * marker no longer names this connection is disconnected, whatever the
   * server last said: removed from another tab or by another manager, or
   * connected again elsewhere, there is nothing left to do here. A folder the
   * person's list doesn't hold has only the server's answer to go on.
   */
  const now = (line: MappingLine): { state: Shown; reason?: string } => {
    const live = line.folderId === folder.folderId ? folder : folders.find((f) => f.folderId === line.folderId);
    if (live && syncRootOf(live)?.conn !== conn) return { state: "disconnected" };
    return liveState(live) ?? line;
  };

  const done = (
    <button type="button" className="btn btn-primary" onClick={onClose}>
      Done
    </button>
  );

  let body: ReactNode;
  if (!status) {
    body = error ? null : <p role="status">Reading where it syncs…</p>;
  } else if (!status.owner) {
    // Someone who can read it but not manage it: where it syncs, and nothing
    // to change. The folder's owner always manages it, whoever connected it,
    // so this is a list gone stale. Its state is the root's live one, as on
    // the rows of those who manage it.
    const shown = liveState(folder) ?? status;
    body = (
      <>
        <h3>{`${status.repoFullName} · ${status.branch}`}</h3>
        <p>{`${folder.name} syncs with ${pathWords(status.path)} on ${status.branch} of ${status.repoFullName}.`}</p>
        <p className="share-sub">{stateWords(shown.state, shown.reason, status.repoFullName, folder.name, false, status.branch)}</p>
        <p className="field-hint">Only the folder's owner can change how it syncs.</p>
      </>
    );
  } else {
    const repo = status.repoFullName;
    const lines = status.mappings ?? [];
    body = (
      <>
        <h3>{`${repo} · ${status.branch}`}</h3>
        <ul className="member-list">
          {lines.map((line, i) => {
            const { state, reason } = now(line);
            const described = `${ids}-line-${i}`;
            const one = busy !== null;
            // A pause of the person's own is Resume's; one the system made, Sync now's, once its cause is put right.
            const mine = state === "paused" && reason === "by-owner";
            return (
              <li key={line.folderId} className="member-row">
                <Icon name="sync" size={16} />
                <span className="share-principal">
                  <span className="share-name" id={described}>
                    {mappingLine(repo, status.branch, line.path, line.name)}
                  </span>
                  <span className="share-sub">{stateWords(state, reason, repo, line.name, true, status.branch)}</span>
                  <span className="share-sub">
                    {"On GitHub: "}
                    <a href={onGitHubUrl(repo, status.branch, line.path)} target="_blank" rel="noopener noreferrer">
                      {pathWords(line.path)}
                    </a>
                  </span>
                </span>
                <span className="member-actions">
                  {mine ? (
                    <button type="button" className="btn btn-sm" aria-describedby={described} disabled={one} onClick={() => void perform("resume", () => resumeMapping(line.folderId))}>
                      Resume
                    </button>
                  ) : state === "marking" || state === "connected" ? (
                    <button type="button" className="btn btn-sm" aria-describedby={described} disabled={one} onClick={() => void perform("pause", () => pauseMapping(line.folderId))}>
                      Pause
                    </button>
                  ) : null}
                  {/* At Connecting too: a pass that stalled is started again by it, where Pause then Resume was the only way. */}
                  {state === "marking" || state === "connected" || (state === "paused" && !mine) ? (
                    <button type="button" className="btn btn-sm" aria-describedby={described} disabled={one} onClick={() => void perform("sync", () => syncNow(line.folderId))}>
                      Sync now
                    </button>
                  ) : null}
                  {state !== "removing" && state !== "disconnected" ? (
                    <button type="button" className="btn btn-quiet btn-sm" aria-describedby={described} disabled={one} onClick={() => setAsking({ kind: "remove", line })}>
                      Remove…
                    </button>
                  ) : null}
                </span>
              </li>
            );
          })}
        </ul>
        {asking?.kind === "remove" ? (
          <Ask
            title={`Stop syncing ${asking.line.name}?`}
            yes="Remove"
            busy={busy === "remove"}
            onYes={() => void perform("remove", () => removeMapping(asking.line.folderId))}
            onNo={() => setAsking(null)}
          >
            {`Nothing is deleted on either side: ${asking.line.name} keeps its documents here, and ${pathWords(asking.line.path)} keeps its files on GitHub. They stop changing each other.`}
          </Ask>
        ) : null}
        <p className="field-hint">Comments, suggestions and sharing stay in Bikeshed.</p>
        <div className="danger-zone">
          {asking?.kind === "disconnect" ? (
            <Ask
              title={`Disconnect from ${repo}?`}
              yes="Disconnect"
              busy={busy === "disconnect"}
              onYes={() => void perform("disconnect", () => disconnect(folder.folderId))}
              onNo={() => setAsking(null)}
            >
              {`${lines.length === 1 ? "Your folder stops" : `Your ${lines.length} folders stop`} syncing with ${repo} on ${status.branch}. Nothing is deleted on either side: each folder keeps its documents here, and the repository keeps its files on GitHub.`}
            </Ask>
          ) : (
            <button type="button" className="btn btn-danger btn-sm" disabled={busy !== null} onClick={() => setAsking({ kind: "disconnect" })}>
              Disconnect…
            </button>
          )}
        </div>
      </>
    );
  }

  return (
    <Modal
      title={`“${folder.name}” on GitHub`}
      wide
      onClose={onClose}
      footer={
        status?.owner ? (
          <>
            <button type="button" className="btn" disabled={busy !== null} aria-busy={busy === "add"} onClick={addFolder}>
              Add a folder
            </button>
            <span className="spacer" />
            {done}
          </>
        ) : (
          done
        )
      }
    >
      {error ? <ErrorBanner>{error}</ErrorBanner> : null}
      {body}
    </Modal>
  );
}
