// SPDX-License-Identifier: Apache-2.0
// Connect to GitHub…: a folder's owner pairs folders with paths on a branch, sees who reads what on each side, and manages the connection once made (SPEC §27).

import { Fragment, useEffect, useRef, useState } from "react";

import {
  branchRules,
  connect,
  finishConnect,
  goToGitHub,
  preview,
  startConnect,
  syncRootOf,
  verifiedRepos,
  type Connected,
  type GitHubRepo,
  type PreviewRow,
  type Verified,
} from "../github";
import { ApiError } from "../api";
import { createFolder } from "../folders";
import { readership } from "../templates";
import type { FolderMeta, SyncMarker } from "../types";
import { liveReach } from "../visibility";
import { mappingLine, onGitHub, pathWords, pauseWhy, stateWords } from "../workspace/sync";
import { SPACE, kindOf, type Kind } from "../workspace/spaces";
import { locationOf } from "../workspace/tree";
import { Icon } from "./Icon";
import { ManageConnection } from "./GitHubManage";
import { NEW_FOLDER, NewFolderOptions, madeFolder, newFolderName, normalPath } from "./GitHubNewFolder";
import { ErrorBanner, PreviewLines, RenameFolders, liveState, messageOf, type UnportableFolder } from "./GitHubParts";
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
  /** GitHub's website, from the server, for the links to a mapping's folder there; GitHub's own when absent. */
  web?: string;
  /** "Open Share" on a folder that has to be public first; the flow carries on from `carryOn` once Share closes. */
  onShare: (folder: FolderMeta, carryOn: GitHubStart) => void;
  onClose: () => void;
}

/** The server allows this many in one connect (functions/src/lib/github/connect.ts). */
const MAX_ROWS = 20;
const RETURN_FAILED = "GitHub didn't connect this folder: the sign-in was cancelled, or GitHub said no. You can try again.";
const INCOMPLETE =
  "Only the first 1,000 repositories in each account or organisation are listed. If yours isn't here, ask an organisation owner to give Bikeshed's GitHub App access to fewer repositories, or to yours alone.";

const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** "Handbook", "Handbook and Policies", "Handbook, Policies and Eng notes". */
function listed(names: string[]): string {
  if (names.length <= 1) return names[0] ?? "";
  return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

/** The names a refusal lists beside its sentence, when the server lists any. */
const namesOf = (e: unknown): string[] => (e instanceof ApiError && e.names ? e.names : []);

/** The folders a refusal asks to have renamed, when the server lists any. */
const foldersOf = (e: unknown): UnportableFolder[] => (e instanceof ApiError && e.folders ? e.folders : []);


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
  const [errorFolders, setErrorFolders] = useState<UnportableFolder[]>([]);
  // Whether GitHub holds the chosen branch to rules, asked when Confirm opens; unknown stays quiet.
  const [rules, setRules] = useState<boolean | null>(null);
  const [proof, setProof] = useState<(Verified & { state: string }) | null>(null);
  const [draft, setDraft] = useState<Draft>(() =>
    start.kind === "carryOn"
      ? start.draft
      : { repoId: null, branch: "", rows: [adding ? { folderId: "", path: "" } : { folderId: folder.folderId, path: folder.slug ?? "" }] },
  );
  const [made, setMade] = useState<Connected | null>(null);
  // What each row would bring in: null while Confirm asks, then the rows, or why it failed, which is said and gates nothing.
  const [previewed, setPreviewed] = useState<{ rows: PreviewRow[] } | { error: string; folders?: UnportableFolder[] } | null>(null);
  // Counted up when a folder has been renamed, to have the preview judge the names again.
  const [renamed, setRenamed] = useState(0);
  // Folders New folder made here, until the person's list holds them.
  const [madeHere, setMadeHere] = useState<FolderMeta[]>([]);
  // The row New folder is making a folder for, and the server's refusal of it.
  const [newFolder, setNewFolder] = useState<{ row: number; refused?: string } | null>(null);
  const [busy, setBusy] = useState<"go" | "install" | "connect" | "folder" | null>(null);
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

  const listedIds = new Set(folders.map((f) => f.folderId));
  const pool = [...folders, ...madeHere.filter((f) => !listedIds.has(f.folderId))];
  const byId = new Map(pool.map((f) => [f.folderId, f]));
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

  const choices = draft.rows.map((r) => ({ folderId: r.folderId, path: normalPath(r.path) }));
  const choicesKey = JSON.stringify(choices);
  useEffect(() => {
    if (!confirming || !proof || !repo) return;
    let live = true;
    setPreviewed(null);
    preview({ state: proof.state, repoId: repo.id, branch: confirmedBranch, mappings: choices }).then(
      (answer) => {
        if (live) setPreviewed({ rows: Array.isArray(answer?.rows) ? answer.rows : [] });
      },
      (e: unknown) => {
        // Said, never a gate: the connect itself refuses what it must.
        if (live) setPreviewed({ error: messageOf(e), folders: foldersOf(e) });
      },
    );
    return () => {
      live = false;
    };
    // Asked for the rows Confirm shows, once for each time it opens: the dialog never mounts at Confirm, so even React's second
    // run of a mount in development never asks twice.
  }, [confirming, proof?.state, repo?.id, confirmedBranch, choicesKey, renamed]);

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

  // A folder renamed: what was refused is judged again, from the preview.
  const renamedFolder = () => {
    setError(null);
    setErrorNames([]);
    setErrorFolders([]);
    setRenamed((n) => n + 1);
  };

  const connectNow = async () => {
    if (inFlight.current || !proof || !repo) return;
    inFlight.current = true;
    setBusy("connect");
    setError(null);
    setErrorNames([]);
    setErrorFolders([]);
    try {
      const answer = await connect({ state: proof.state, repoId: repo.id, branch: draft.branch.trim(), mappings: choices });
      setMade(answer);
      setStep("progress");
    } catch (e) {
      setError(messageOf(e));
      setErrorNames(namesOf(e));
      setErrorFolders(foldersOf(e));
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
    // The server answers in the request's order; a row it answered for another folder is none of this row's.
    const seen = draft.rows.map((r, i) => {
      const row = previewed && "rows" in previewed ? previewed.rows[i] : undefined;
      return row?.folderId === r.folderId ? row : undefined;
    });
    const refusals = seen.flatMap((row) => (row?.refusal ? [row.refusal] : []));
    // Connect waits for the preview's answer, whatever it is, so the counts are seen first and connecting never races the ask.
    const checking = previewed === null;
    return (
      <Modal
        title={title}
        wide
        onClose={onClose}
        footer={
          <>
            <button
              type="button"
              className="btn btn-primary"
              disabled={busy !== null || checking || refusals.length > 0}
              aria-busy={busy === "connect"}
              onClick={() => void connectNow()}
            >
              Connect
            </button>
            <span className="spacer" />
            <button type="button" className="btn btn-quiet" disabled={busy !== null} onClick={() => setStep("audience")}>
              Back
            </button>
          </>
        }
      >
        {error || refusals.length > 0 || (previewed && "error" in previewed) || rules ? (
          <div className="dialog-notices">
            {error ? (
              <ErrorBanner names={errorNames} folders={errorFolders} onRenamed={renamedFolder}>
                {error}
              </ErrorBanner>
            ) : null}
            {refusals.map((words, i) => (
              <ErrorBanner key={i}>{words}</ErrorBanner>
            ))}
            {previewed && "error" in previewed ? (
              <div className="banner banner-warn" role="status">
                {previewed.folders && previewed.folders.length > 0 ? <p>{previewed.error}</p> : previewed.error}
                {previewed.folders && previewed.folders.length > 0 ? <RenameFolders folders={previewed.folders} onRenamed={renamedFolder} /> : null}
              </div>
            ) : null}
            {rules ? (
              <div className="banner banner-warn" role="status">
                {`${branch} has protection rules. Bikeshed's App must be allowed to push to it, or the first push will be refused.`}
              </div>
            ) : null}
          </div>
        ) : null}
        <h3>Ready to connect</h3>
        {checking ? (
          <p className="field-hint" role="status">
            Checking what each folder brings in…
          </p>
        ) : null}
        <ul className="member-list">
          {draft.rows.map((r, i) => {
            const row = seen[i];
            return (
              <li key={r.folderId} className="member-row">
                <Icon name="sync" size={16} />
                <span className="share-principal">
                  <span className="share-name">{mappingLine(repo.fullName, branch, normalPath(r.path), nameOf(r.folderId))}</span>
                  {/* A refused row says its refusal alone, above: never counts beside it. */}
                  {row && !row.refusal ? <PreviewLines row={row} /> : null}
                </span>
              </li>
            );
          })}
        </ul>
        <p>Changes here become commits there, and pushes there become new versions here. Comments, suggestions and sharing stay in Bikeshed.</p>
      </Modal>
    );
  }

  // Choose: the repository, the branch, and each folder's path.
  const labelOf = (f: FolderMeta) => {
    const kind = kindOf(f);
    const where = locationOf(f.folderId, folders, kind) ?? f.name;
    return kind === "document" ? where : `${where} (${SPACE[kind].name})`;
  };
  const free = pool
    .filter((f) => f.ownerEmail === me && !builtIn.has(f.folderId) && !f.trashed && !f.sync?.root && f.folderId !== folder.folderId)
    .map((f) => ({ f, label: labelOf(f) }))
    .sort((a, b) => a.label.localeCompare(b.label));
  const takenElsewhere = (i: number) => new Set(draft.rows.filter((_, j) => j !== i).map((r) => r.folderId));
  const optionsFor = (i: number) => free.filter((o) => !takenElsewhere(i).has(o.f.folderId));
  // The folder it was opened on starts the first row; only a folder New folder made replaces it there, carried on after Share too.
  const firstOptions = () => [
    { f: folder, label: folder.name },
    ...optionsFor(0).filter((o) => o.f.folderId === draft.rows[0]?.folderId || madeHere.some((m) => m.folderId === o.f.folderId)),
  ];
  // A row can always be added: with no folder free, its only choice is New folder.
  const canAdd = draft.rows.length < MAX_ROWS;
  const ready = repo !== null && draft.branch.trim() !== "" && draft.rows.length > 0 && draft.rows.every((r) => r.folderId !== "");
  const setRow = (i: number, next: Partial<DraftRow>) => {
    // A change to the row clears its refusal of New folder.
    setNewFolder((n) => (n?.row === i && n.refused !== undefined ? null : n));
    setDraft((d) => ({ ...d, rows: d.rows.map((r, j) => (j === i ? { ...r, ...next } : r)) }));
  };
  /**
   * New folder: an empty folder at the root of the space chosen, named after
   * the row's path, selected in the row. A name the server refuses is said in
   * the row as it says it, and nothing is selected: no other name is tried,
   * since a name never changes behind the person's back.
   */
  const makeFolder = async (i: number, kind: Kind) => {
    const name = newFolderName(draft.rows[i]?.path ?? "", repo);
    if (inFlight.current || name === null) return;
    inFlight.current = true;
    setBusy("folder");
    setNewFolder({ row: i });
    try {
      const made = await createFolder(name, null, SPACE[kind].param);
      setMadeHere((m) => [...m, madeFolder({ folderId: made.folderId, name: made.name || name }, kind, me)]);
      setDraft((d) => ({ ...d, rows: d.rows.map((r, j) => (j === i ? { ...r, folderId: made.folderId } : r)) }));
      setNewFolder(null);
    } catch (e) {
      setNewFolder({ row: i, refused: messageOf(e) });
    } finally {
      inFlight.current = false;
      setBusy(null);
    }
  };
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
          disabled={!ready || busy === "folder"}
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
          const first = i === 0 && fixedFirst;
          const refused = newFolder?.row === i ? newFolder.refused : undefined;
          return (
            <Fragment key={i}>
              <div className="field-row">
                <select
                  // `.input` shares `.select`'s look, and takes the row's share of its width rather than a line of its own.
                  className="input"
                  aria-label={`Folder ${i + 1}`}
                  value={row.folderId}
                  disabled={busy === "folder"}
                  aria-busy={busy === "folder" && newFolder?.row === i}
                  onChange={(e) => {
                    const value = e.target.value;
                    if (value.startsWith(NEW_FOLDER)) {
                      void makeFolder(i, value.slice(NEW_FOLDER.length) as Kind);
                      return;
                    }
                    const picked = byId.get(value);
                    setRow(i, { folderId: value, ...(row.path === "" && picked ? { path: picked.slug ?? "" } : {}) });
                  }}
                >
                  {first ? null : <option value="">Choose a folder</option>}
                  {(first ? firstOptions() : optionsFor(i)).map((o) => (
                    <option key={o.f.folderId} value={o.f.folderId}>
                      {o.label}
                    </option>
                  ))}
                  <NewFolderOptions named={newFolderName(row.path, repo) !== null} />
                </select>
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
                    onClick={() => {
                      setNewFolder(null);
                      setDraft((d) => ({ ...d, rows: d.rows.filter((_, j) => j !== i) }));
                    }}
                  >
                    Remove
                  </button>
                ) : null}
              </div>
              {refused ? (
                <p className="field-error" role="alert">
                  {refused}
                </p>
              ) : null}
            </Fragment>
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
