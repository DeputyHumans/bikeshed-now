// SPDX-License-Identifier: Apache-2.0
// Connect to GitHub…: a folder's owner pairs folders with paths on a branch, sees who reads what on each side, and manages the connection once made (SPEC §27).

import { useCallback, useEffect, useRef, useState } from "react";

import {
  branchRules,
  connect,
  finishConnect,
  GITHUB_WEB,
  goToGitHub,
  preview,
  startConnect,
  syncRootOf,
  tabForGitHub,
  verifiedRepos,
  type Connected,
  type PreviewRow,
  type Verified,
} from "../github";
import { ApiError } from "../api";
import { createFolder } from "../folders";
import { readership } from "../templates";
import type { FolderMeta } from "../types";
import { liveReach } from "../visibility";
import { folderParts, mappingParts, onGitHub, pauseWhy, stateWords } from "../workspace/sync";
import { SPACE, kindOf, type Kind } from "../workspace/spaces";
import { locationOf } from "../workspace/tree";
import { chooseRepository, clearDraft, readDraft, saveDraft, suggestedPath, withRepoDefaults, type Draft, type DraftRow } from "./githubDraft";
import { GitHubBranchField, newBranchProblem } from "./GitHubBranchField";
import { GitHubPathField } from "./GitHubPathField";
import { GuideLink } from "./GuideLink";
import { GitHubRepoStep } from "./GitHubRepoStep";
import { useGitHubLists } from "./useGitHubLists";
import { Icon } from "./Icon";
import { ManageConnection } from "./GitHubManage";
import { NEW_FOLDER, NewFolderOptions, madeFolder, newFolderName, normalPath } from "./GitHubNewFolder";
import { ErrorBanner, PreviewLines, RenameFolders, SyncLine, liveState, messageOf, type UnportableFolder } from "./GitHubParts";
import { Modal } from "./Modal";

/**
 * Connecting is a round trip: this dialog asks the server for GitHub's
 * address, the browser goes there, and GitHub sends it back to the folder's
 * page, which opens the dialog again at Choose with what GitHub proved. Only
 * the ops decide anything, each as the account on screen; the dialog checks
 * nothing the server does not check again, and shows the server's words for
 * whatever it refuses.
 *
 * GitHub's other pages, the one that gives the App more repositories and the
 * one that makes a repository, open in a tab of their own, since GitHub says
 * nothing of coming back from them: this window stays, with Check again,
 * which is the first round trip once more. What was chosen is kept in the
 * browser meanwhile (githubDraft.ts), so whichever tab GitHub comes back to
 * carries on with it. Nothing is made on GitHub until Connect.
 *
 * Who can read it is asked before anything is made, side by side, because
 * syncing is sharing in both directions: a public repository shows a folder
 * to everyone, so it waits until the folder is public too.
 *
 * Once made, the same dialog opened on a mapping's root manages the
 * connection, and both its progress and that view read each root's state
 * live from the workspace's folder list, which the reconciler writes.
 */

/** Where the dialog opens. */
export type GitHubStart =
  /** From the folder's menu: what syncing does, or on a mapping's root, its connection. */
  | { kind: "open" }
  /** Back from GitHub with a code, exchanged once. */
  | { kind: "finish"; state: string; code: string }
  /** Back from GitHub without one. */
  | { kind: "failed" }
  /** Back from GitHub, which asked an organisation's owners to install the App: news, not a failure. */
  | { kind: "requested" }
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
  /** Share on a folder just connected that only its owner can read, opened in place of this window. */
  onShareFolder?: (folder: FolderMeta) => void;
  onClose: () => void;
}

/** The server allows this many in one connect (functions/src/lib/github/connect.ts). */
const MAX_ROWS = 20;
const RETURN_FAILED = "GitHub didn't connect this folder: the sign-in was cancelled, or GitHub said no. You can try again.";
const RETURN_REQUESTED = "Your request is with the organisation's owners. Once they approve it on GitHub, choose Continue on GitHub. Until then nothing is installed and nothing syncs.";
const ONE_WHOLE = "The whole repository can sync with only one folder. Choose a folder on GitHub for each of these.";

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

function ConnectFlow({ folder, folders, me, builtIn, start, web = GITHUB_WEB, onShare, onShareFolder, onClose: closed }: GitHubDialogProps) {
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
      : ((start.kind === "finish" ? readDraft(me, folder.folderId) : null) ?? {
          repoId: null,
          branch: "",
          rows: [adding ? { folderId: "", path: "", auto: true } : { folderId: folder.folderId, path: folder.slug ?? "", auto: true }],
        }),
  );
  // One of GitHub's pages is open in another tab, for something this window will look for once it is done.
  const [waiting, setWaiting] = useState(false);
  /** How many rows are having a new folder on GitHub named, and not yet used. */
  const [naming, setNaming] = useState(0);
  const onNaming = useCallback((by: 1 | -1) => setNaming((n) => n + by), []);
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
  const onClose = () => {
    clearDraft();
    closed();
  };

  const confirmedBranch = draft.branch.trim();
  // Where the new branch starts holds what the new branch will.
  const lists = useGitHubLists(proof?.state ?? null, repo?.id ?? null, draft.from ?? confirmedBranch);
  const empty = lists.branches.answer?.empty === true;
  const suggest = (d: Draft): Draft => {
    const rows = d.rows.map((r, i) => {
      if (!r.auto || r.folderId === "") return r;
      const path = suggestedPath(byId.get(r.folderId), lists.folders.answer ?? null, empty && i === 0);
      return path === r.path ? r : { ...r, path };
    });
    return rows.some((r, i) => r !== d.rows[i]) ? { ...d, rows } : d;
  };
  useEffect(() => {
    // Each path nobody has chosen yet follows what the repository turns out to have.
    if (lists.folders.answer || empty) setDraft(suggest);
  }, [lists.folders.answer, empty]);
  useEffect(() => {
    // Its only branch is its default, whatever was named before GitHub said it has no commit.
    if (empty && repo) setDraft((d) => ({ ...d, branch: repo.defaultBranch, from: undefined }));
  }, [empty, repo?.id]);

  useEffect(() => {
    if (proof && (step === "choose" || step === "audience" || step === "confirm")) saveDraft(me, folder.folderId, draft);
  }, [proof, step, draft, me, folder.folderId]);

  const confirming = step === "confirm" && proof !== null && repo !== null;
  // What is asked of a branch connecting is to make: where it starts, whatever is asked.
  const newBranch = draft.from !== undefined ? { newBranch: { from: draft.from } } : {};
  useEffect(() => {
    if (!confirming || !proof || !repo) return;
    let live = true;
    setRules(null);
    branchRules({ state: proof.state, repoId: repo.id, branch: confirmedBranch, ...(draft.from !== undefined ? { newBranch: true as const } : {}) }).then(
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
  }, [confirming, proof?.state, repo?.id, confirmedBranch, draft.from]);

  const choices = draft.rows.map((r) => ({ folderId: r.folderId, path: normalPath(r.path) }));
  const choicesKey = JSON.stringify(choices);
  useEffect(() => {
    if (!confirming || !proof || !repo) return;
    let live = true;
    setPreviewed(null);
    preview({ state: proof.state, repoId: repo.id, branch: confirmedBranch, ...newBranch, mappings: choices }).then(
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
  }, [confirming, proof?.state, repo?.id, confirmedBranch, draft.from, choicesKey, renamed]);

  const go = async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy("go");
    setError(null);
    try {
      const { url } = await startConnect({ folderId: folder.folderId });
      // The page is leaving; the buttons stay as they are until it has.
      goToGitHub(url);
    } catch (e) {
      setError(messageOf(e));
      inFlight.current = false;
      setBusy(null);
    }
  };

  /** GitHub's page for which repositories the App may use, in a tab beside this one; in this one where the browser allows no tab. */
  const giveAccess = async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy("install");
    setError(null);
    const tab = tabForGitHub();
    try {
      const { url } = await startConnect({ folderId: folder.folderId, install: true });
      if (!tab.go(url)) {
        goToGitHub(url);
        return;
      }
      setWaiting(true);
    } catch (e) {
      tab.close();
      setError(messageOf(e));
    }
    inFlight.current = false;
    setBusy(null);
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
      const answer = await connect({ state: proof.state, repoId: repo.id, branch: confirmedBranch, ...newBranch, mappings: choices });
      clearDraft();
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
      <Modal title={title} wide className="github-window" onClose={onClose}>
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
        className="github-window"
        onClose={onClose}
        footer={
          <button type="button" className="btn btn-primary" disabled={busy !== null} aria-busy={busy === "go"} onClick={() => void go()}>
            Continue on GitHub
          </button>
        }
      >
        {error ? <ErrorBanner>{error}</ErrorBanner> : null}
        {start.kind === "requested" && !error ? (
          <div className="banner banner-unpublished" role="status">
            {RETURN_REQUESTED}
          </div>
        ) : null}
        <h3>Keep it in step with GitHub</h3>
        <p>
          {folder.name} syncs with a folder in a GitHub repository. Changes here become commits there, and pushes there become new versions here. Comments, suggestions and sharing stay in Bikeshed.
        </p>
        <p className="field-hint">
          GitHub asks you to sign in and pick the repositories Bikeshed's GitHub App may use. Then you come back here to say where {folder.name} goes.{" "}
          <GuideLink guide="github" />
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
    // A synced folder that only its owner can read has done nothing for anyone else yet, so Connected is not the end of it.
    const unshared = done ? rows.flatMap((r) => {
      const f = byId.get(r.folderId);
      return f && readership(f, me).level === "private" ? [f] : [];
    }) : [];
    return (
      <Modal
        title={title}
        wide
        className="github-window"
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
                <SyncLine parts={mappingParts(made.repo, made.branch, r.path, r.name)} />
                <span className="share-sub">{stateWords(r.state, r.reason, made.repo, r.name, false)}</span>
              </span>
            </li>
          ))}
        </ul>
        {unshared.length > 0 && onShareFolder ? (
          <div className="github-next">
            <p>
              <strong>{`Only you can read ${listed(unshared.map((f) => f.name))} here.`}</strong>
              {` Share ${unshared.length === 1 ? "it" : "them"} with the people who should read and comment.`}
            </p>
            <span className="github-next-actions">
              {unshared.map((f) => (
                <button
                  key={f.folderId}
                  type="button"
                  className="btn btn-primary"
                  onClick={() => {
                    onClose();
                    onShareFolder(f);
                  }}
                >
                  {`Share ${f.name}`}
                </button>
              ))}
            </span>
          </div>
        ) : null}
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
        className="github-window"
        onClose={onClose}
        footer={
          <>
            <button type="button" className="btn btn-quiet" onClick={() => {
                // A branch or a folder may have been made on GitHub since, to get past what Connect refused.
                lists.again();
                setStep("choose");
              }}>
              Back
            </button>
            <span className="spacer" />
            <button type="button" className="btn btn-primary" disabled={blocked.length > 0} onClick={() => setStep("confirm")}>
              Next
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
                  <SyncLine parts={folderParts(f?.name ?? "", normalPath(row.path))} />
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
    const branch = confirmedBranch;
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
        className="github-window"
        onClose={onClose}
        footer={
          <>
            <button type="button" className="btn btn-quiet" disabled={busy !== null} onClick={() => setStep("audience")}>
              Back
            </button>
            <span className="spacer" />
            <button
              type="button"
              className="btn btn-primary"
              disabled={busy !== null || checking || refusals.length > 0}
              aria-busy={busy === "connect"}
              onClick={() => void connectNow()}
            >
              Connect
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
                {draft.from !== undefined
                  ? `${repo.fullName} has rules that cover ${branch}. Bikeshed's App must be allowed to make it and push to it, or GitHub will refuse.`
                  : `${branch} has protection rules. Bikeshed's App must be allowed to push to it, or the first push will be refused.`}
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
                  <SyncLine parts={mappingParts(repo.fullName, branch, normalPath(r.path), nameOf(r.folderId))} />
                  {/* A refused row says its refusal alone, above: never counts beside it. */}
                  {row && !row.refusal ? <PreviewLines row={row} /> : null}
                </span>
              </li>
            );
          })}
        </ul>
        {draft.from !== undefined ? <p>{`Connect creates the branch ${branch} from ${draft.from}.`}</p> : null}
        {empty ? <p>{`${repo.fullName} is empty, so Connect makes its first commit, on ${branch}.`}</p> : null}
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
  const wholeTwice = draft.rows.length > 1 && choices.some((c) => c.path === "");
  const badBranch = draft.from !== undefined && newBranchProblem(draft.branch, lists.branches.answer?.branches ?? []) !== null;
  const ready = repo !== null && !draft.making && confirmedBranch !== "" && !badBranch && !wholeTwice && naming === 0 && draft.rows.length > 0 && draft.rows.every((r) => r.folderId !== "");
  const setRow = (i: number, next: Partial<DraftRow>) => {
    // A change to the row clears its refusal of New folder.
    setNewFolder((n) => (n?.row === i && n.refused !== undefined ? null : n));
    setDraft((d) => suggest({ ...d, rows: d.rows.map((r, j) => (j === i ? { ...r, ...next } : r)) }));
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
      setDraft((d) => ({ ...d, rows: d.rows.map((r, j) => (j === i ? { ...r, folderId: made.folderId, auto: undefined } : r)) }));
      setNewFolder(null);
    } catch (e) {
      setNewFolder({ row: i, refused: messageOf(e) });
    } finally {
      inFlight.current = false;
      setBusy(null);
    }
  };
  const fixedFirst = !adding;

  return (
    <Modal
      title={title}
      wide
      className="github-window"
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
      <GitHubRepoStep
        folder={folder}
        proof={proof}
        web={web}
        draft={draft}
        onChoose={(picked) => setDraft((d) => chooseRepository(d, picked, adding))}
        onMaking={(making) => {
          setWaiting(false);
          setDraft((d) => ({ ...d, making }));
        }}
        trips={{ busy: busy !== null, access: () => void giveAccess(), check: () => void go(), waiting, waitNow: () => setWaiting(true) }}
      />
      {repo && !draft.making ? (
        <>
          <GitHubBranchField repo={repo} draft={draft} branches={lists.branches} again={lists.again} onChange={(next) => setDraft((d) => ({ ...d, from: undefined, ...next }))} />
          <div className="field">
            <span className="field-label">Folders, each with its place in the repository</span>
            {draft.rows.map((row, i) => {
              const name = nameOf(row.folderId);
              const first = i === 0 && fixedFirst;
              const refused = newFolder?.row === i ? newFolder.refused : undefined;
              return (
                <div key={row.id ?? `first-${i}`} className="github-folder">
                  <div className="field-row github-row">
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
                        setRow(i, { folderId: value });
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
                    <GitHubPathField
                      // Another repository or branch is another list, so a new folder half named for the last one goes.
                      key={`${draft.repoId}:${draft.from ?? confirmedBranch}`}
                      label={`Path for ${name || `folder ${i + 1}`}`}
                      name={name}
                      path={row.path}
                      folders={lists.folders}
                      empty={empty}
                      onChange={(path) => setRow(i, { path, auto: undefined, instead: undefined })}
                      onNaming={onNaming}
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
                </div>
              );
            })}
            {wholeTwice ? (
              <p className="field-error" role="alert">
                {ONE_WHOLE}
              </p>
            ) : null}
            <span>
              <button
                type="button"
                className="btn btn-sm"
                disabled={!canAdd}
                onClick={() => setDraft((d) => ({ ...d, rows: [...d.rows, { folderId: "", path: "", auto: true, id: 1 + Math.max(0, ...d.rows.map((r) => r.id ?? 0)) }] }))}
              >
                <Icon name="plus" size={14} /> Add a folder
              </button>
            </span>
          </div>
        </>
      ) : null}
    </Modal>
  );
}
