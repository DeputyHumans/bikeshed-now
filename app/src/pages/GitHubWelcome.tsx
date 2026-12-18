// SPDX-License-Identifier: Apache-2.0
// Installed from GitHub: the page someone lands on after installing the GitHub App from GitHub's own page, and where a flow started there comes back to (SPEC §27).

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";

import { ApiError } from "../api";
import { useAuth } from "../auth";
import type { GitHubSyncBuild } from "../config";
import { listMyFolders } from "../firestore";
import { createFolder } from "../folders";
import { GITHUB_WEB, finishConnect, githubAvailability, goToGitHub, startConnect, type Availability, type GitHubRepo, type Verified, type WelcomeReturn } from "../github";
import { handOff } from "../components/githubDraft";
import { normalPath } from "../components/GitHubNewFolder";
import { messageOf } from "../components/GitHubParts";
import { GitHubPathField } from "../components/GitHubPathField";
import { GuideLink } from "../components/GuideLink";
import { Icon } from "../components/Icon";
import { Loading } from "../components/Spinner";
import { useToast } from "../components/Toast";
import { useGitHubLists } from "../components/useGitHubLists";
import type { FolderMeta } from "../types";
import { setFolderVisibility } from "../visibility";
import { SPACE, kindOf } from "../workspace/spaces";
import { locationOf } from "../workspace/tree";

/**
 * Someone who presses Install on the App's page on GitHub has just given an
 * app write access, and most have never seen Bikeshed. So the page says that
 * it worked and that nothing has happened yet, then what it is for, with one
 * next step. GitHub documents only a `code` on this return and anyone can
 * forge the address, so nothing on it is shown or trusted: the server sends
 * no code on that came without this page's own state, and no account or
 * repository is named until GitHub has confirmed the person through a flow
 * this page started. From Choose, the connect window carries on in the folder
 * chosen, at Who can read it, which is where a flow from a folder goes too.
 */

export const WELCOME_PATH = "/welcome/github";

/** The sign-in screen's address, coming back here with the same welcome; never with a code. */
export function signInHere(arrived: WelcomeReturn | null): string {
  const word = arrived && arrived.kind !== "finish" ? `#github=${arrived.kind}` : "";
  return `/signup?next=${encodeURIComponent(`${WELCOME_PATH}${word}`)}`;
}

/** The App's page on GitHub, where it is uninstalled, and its install page; none while the server names no App. */
function appPages(available: Availability | null): { page: string; install: string } | null {
  if (!available?.app) return null;
  const page = `${available.web || GITHUB_WEB}/apps/${encodeURIComponent(available.app)}`;
  return { page, install: `${page}/installations/new` };
}

/** This page's own address, for a note someone sends: this deployment's, whatever it is called. */
const here = () => `${window.location.origin}${WELCOME_PATH}`;

const teamNote = () =>
  `Bikeshed's GitHub App is installed on our repositories. If you can push to one, you can connect it to a folder where people read and comment: ${here()}`;
const OWNER_NOTE =
  "I've asked to install Bikeshed's GitHub App in our organisation. It keeps a folder in a repository in step with a folder in Bikeshed, where people read and comment. Installing it changes nothing: somebody still has to connect a repository, and only one they can push to. It can't change workflows or repository settings.";

const EMAIL_HINT = "GitHub may ask you to approve once more, this time so Bikeshed can see your email address. It's the address people will share documents with.";

/** Whether sync is on for this account, and which App: asked once per account for the tab (github.ts). */
function useAvailability(account: string): Availability | null {
  const [answer, setAnswer] = useState<Availability | null>(null);
  useEffect(() => {
    let live = true;
    setAnswer(null);
    void githubAvailability(account).then((a) => {
      if (live) setAnswer(a);
    });
    return () => {
      live = false;
    };
  }, [account]);
  return answer;
}

/** To GitHub's sign-in, or its install page, for a flow of this page's own; the error in words when the server refuses. */
function useGoToGitHub(): { go: (install?: boolean) => void; going: boolean; error: string | null } {
  const [going, setGoing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const once = useRef(false);
  const go = useCallback((install = false) => {
    if (once.current) return;
    once.current = true;
    setGoing(true);
    setError(null);
    startConnect(install ? { install: true } : {}).then(
      ({ url }) => goToGitHub(url),
      (e: unknown) => {
        once.current = false;
        setGoing(false);
        setError(messageOf(e));
      },
    );
  }, []);
  return { go, going, error };
}

function useCopy(): (text: string) => void {
  const toast = useToast();
  return (text) => {
    void navigator.clipboard?.writeText(text);
    toast.show("Note copied");
  };
}

/** What the repository becomes: drawn, so someone who has never seen Bikeshed sees it before reading about it. */
function Picture() {
  const arrow = (d: string) => (
    <svg className="welcome-way" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  );
  return (
    <div className="welcome-picture" aria-hidden="true">
      <div className="welcome-pane">
        <div className="welcome-pane-head">
          <Icon name="folder" size={16} />
          <b>docs</b>
          <span>in your repository</span>
        </div>
        {["onboarding.md", "pricing.md", "travel.md"].map((f) => (
          <p key={f} className="welcome-file">
            <Icon name="doc" size={14} />
            {f}
          </p>
        ))}
      </div>
      <div className="welcome-ways">
        <p>
          {arrow("M4 12h16M14 6l6 6-6 6")}
          <span>You push, and it becomes the document's next version.</span>
        </p>
        <p>
          {arrow("M20 12H4M10 6l-6 6 6 6")}
          <span>Your team publishes, and it becomes a commit.</span>
        </p>
      </div>
      <div className="welcome-pane">
        <div className="welcome-pane-head">
          <Icon name="folder" size={16} />
          <b>docs</b>
          <span>in Bikeshed</span>
        </div>
        <div className="welcome-sheet">
          <strong>Onboarding</strong>
          <p>
            Your laptop arrives <mark>two weeks before you start</mark>, with your accounts set up.
          </p>
        </div>
        <p className="welcome-note">
          <b>Ana</b> It was four days for me. Say “the week before”?
        </p>
      </div>
    </div>
  );
}

/** For whoever installed it: the team's note, and the way out. Not for a colleague, whose neither is. */
function Foot({ pages }: { pages: { page: string } | null }) {
  const copy = useCopy();
  return (
    <div className="welcome-foot">
      <div>
        <h2>Installed it for your team?</h2>
        <p>You're done here. Anyone who can push to a repository you chose can connect it from their own Bikeshed account.</p>
        <button type="button" className="btn btn-sm" onClick={() => copy(teamNote())}>
          <Icon name="copy" size={14} />
          Copy a note for them
        </button>
      </div>
      <div>
        {pages ? (
          <>
            <h2>Changed your mind?</h2>
            <p>
              <a href={pages.page} target="_blank" rel="noopener noreferrer">
                Uninstall it on GitHub ↗
              </a>
              , and there is nothing to undo here.
            </p>
          </>
        ) : null}
        <p>
          <GuideLink guide="github" />
        </p>
      </div>
    </div>
  );
}

function Hero({ heading, lead, children }: { heading: string; lead?: string; children?: ReactNode }) {
  return (
    <div className="welcome-hero">
      <h1>{heading}</h1>
      {lead ? <p className="welcome-lead">{lead}</p> : null}
      {children}
    </div>
  );
}

function Card({ heading, children }: { heading: string; children?: ReactNode }) {
  return (
    <div className="welcome-center">
      <div className="welcome-card">
        <h1>{heading}</h1>
        {children}
      </div>
    </div>
  );
}

const Problem = ({ error }: { error: string | null }) =>
  error ? (
    <div className="banner banner-error" role="alert">
      {error}
    </div>
  ) : null;

/** 5. Asked an owner: help the request along, promise nothing, and offer something that needs nobody's approval. */
function Requested({ pages }: { pages: { install: string } | null }) {
  const copy = useCopy();
  return (
    <div className="welcome">
      <Hero
        heading="Your request is with the organisation's owners"
        lead="They approve it on GitHub. Once they have, come back to this page and choose a repository. Until then nothing is installed and nothing syncs."
      >
        <p className="welcome-cta">
          <button type="button" className="btn btn-primary" onClick={() => copy(OWNER_NOTE)}>
            <Icon name="copy" size={14} />
            Copy a note for the owner
          </button>
        </p>
        <p className="welcome-hint">
          This page: <span className="mono">{`${window.location.host}${WELCOME_PATH}`}</span>
        </p>
      </Hero>
      <div className="welcome-foot">
        {pages ? (
          <div>
            <h2>Don't want to wait?</h2>
            <p>
              <a href={pages.install} target="_blank" rel="noopener noreferrer">
                Install it on your own GitHub account ↗
              </a>{" "}
              and try it with a repository of yours.
            </p>
          </div>
        ) : null}
        <div>
          <h2>No repository needed</h2>
          <p>
            <Link to="/">Publish a document</Link> and ask someone to comment on it.
          </p>
        </div>
      </div>
    </div>
  );
}

/**
 * 8. Not open to everyone yet: the truth, with no date. Somebody who only
 * asked an organisation's owners has nothing installed, so they are told
 * where their request is and offered no uninstall.
 */
function Closed({ pages, signIn, requested }: { pages: { page: string } | null; signIn: string | null; requested: boolean }) {
  return (
    <div className="welcome">
      <Hero heading="GitHub sync isn't open to everyone yet">
        {requested ? (
          <p className="welcome-lead">
            A few people are trying it first. Your request is with your organisation's owners. Until sync opens, the App does nothing, even once they approve it, and your repositories are as you left them.
          </p>
        ) : (
          <p className="welcome-lead">
            A few people are trying it first. Until it opens, the App does nothing, and your repositories are as you left them. Keep it installed or{" "}
            {pages ? (
              <a href={pages.page} target="_blank" rel="noopener noreferrer">
                uninstall it on GitHub ↗
              </a>
            ) : (
              "uninstall it on GitHub"
            )}
            .
          </p>
        )}
        {signIn !== null ? (
          <p className="welcome-cta">
            <Link className="btn btn-primary" to="/">
              See what Bikeshed does
            </Link>
            <Link className="welcome-quiet" to={signIn}>
              Trying it already? Sign in
            </Link>
          </p>
        ) : null}
      </Hero>
    </div>
  );
}

/**
 * Signed out: screens 1 and 9, or 5 and 8. Continue with GitHub signs in
 * here, in GitHub's window, and the page carries on by itself once signed in;
 * every other way of signing in comes back to this page.
 */
export function GitHubWelcomeSignedOut({ arrived, build, onContinue }: { arrived: WelcomeReturn | null; build: GitHubSyncBuild; onContinue: () => void }) {
  const { signIn, error, linkPrompt } = useAuth();
  const navigate = useNavigate();
  const available = useAvailability("");
  const pages = appPages(available);
  const signInPath = signInHere(arrived);
  // An address another account signs in with is settled on the sign-in screen, which comes back here.
  useEffect(() => {
    if (linkPrompt) navigate(signInPath);
  }, [linkPrompt, navigate, signInPath]);

  if (build === "superadmins") return <Closed pages={pages} signIn={signInPath} requested={arrived?.kind === "requested"} />;
  if (arrived?.kind === "requested") return <Requested pages={pages} />;
  const installed = arrived?.kind === "installed";
  return (
    <div className="welcome">
      <Hero
        heading={installed ? "Bikeshed is installed. Nothing syncs yet." : "Connect a repository to a folder here"}
        lead={
          installed
            ? "Your repositories are as you left them. Choose one, connect it to a folder here, and your team can read it in the browser and comment on the exact words. They don't need a GitHub account."
            : "Your team reads it in the browser and comments on the exact words. They don't need a GitHub account. Nothing syncs until you connect it."
        }
      >
        <Problem error={error} />
        <p className="welcome-cta">
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              onContinue();
              void signIn("github");
            }}
          >
            Continue with GitHub
          </button>
          <Link className="welcome-quiet" to={signInPath}>
            Other ways to sign in
          </Link>
        </p>
        <p className="welcome-hint">{EMAIL_HINT}</p>
      </Hero>
      <Picture />
      {installed ? <Foot pages={pages} /> : null}
    </div>
  );
}

/** A Bikeshed folder the person may connect: their own, not built in, not in the Trash and in no synced tree already. */
function freeFolders(folders: readonly FolderMeta[], me: string): { f: FolderMeta; label: string }[] {
  const builtInRoots = new Set(folders.filter((f) => f.platform === true && !f.parentId).map((f) => f.folderId));
  return folders
    .filter((f) => f.ownerEmail === me && !f.trashed && !f.sync?.root && !builtInRoots.has(f.ancestors[0] ?? f.folderId))
    .map((f) => {
      const kind = kindOf(f);
      const where = locationOf(f.folderId, folders, kind) ?? f.name;
      return { f, label: kind === "document" ? where : `${where} (${SPACE[kind].name})` };
    })
    .sort((a, b) => a.label.localeCompare(b.label));
}

/** The repository's docs folder at the top, as GitHub spells it, or the whole repository. */
function docsOf(folders: readonly string[] | undefined): string {
  return folders?.find((f) => !f.includes("/") && f.toLowerCase() === "docs") ?? "";
}

/** 3. Back from GitHub: what to sync. The first screen that names a repository, since GitHub has confirmed the person. */
function Choose({ proof }: { proof: Verified & { state: string } }) {
  const { emailLower } = useAuth();
  const navigate = useNavigate();
  const github = useGoToGitHub();
  const [repoId, setRepoId] = useState<number | null>(proof.repos.length === 1 ? proof.repos[0].id : null);
  const repo: GitHubRepo | null = proof.repos.find((r) => r.id === repoId) ?? null;
  const lists = useGitHubLists(proof.state, repo?.id ?? null, repo?.defaultBranch ?? "");
  const empty = lists.branches.answer?.empty === true;
  // Null until the person chooses: until then each follows the repository chosen.
  const [path, setPath] = useState<string | null>(null);
  const [name, setName] = useState<string | null>(null);
  const [where, setWhere] = useState<"new" | "mine">("new");
  const [mine, setMine] = useState("");
  const [folders, setFolders] = useState<FolderMeta[]>([]);
  const [naming, setNaming] = useState(0);
  const onNaming = useCallback((by: 1 | -1) => setNaming((n) => n + by), []);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // A folder made here and not yet handed on: a second press uses it rather than make another.
  const made = useRef<string | null>(null);

  useEffect(() => (emailLower ? listMyFolders(emailLower, setFolders, () => setFolders([])) : undefined), [emailLower]);
  const free = useMemo(() => freeFolders(folders, emailLower), [folders, emailLower]);

  if (proof.repos.length === 0) {
    return (
      <Card heading="Bikeshed can't see a repository you can push to">
        <p className="welcome-lead">Either GitHub hasn't given Bikeshed any of your repositories, or you can read them but not push to them.</p>
        <Problem error={github.error} />
        <p className="welcome-cta">
          <button type="button" className="btn btn-primary" disabled={github.going} onClick={() => github.go(true)}>
            Choose repositories on GitHub ↗
          </button>
          <button type="button" className="btn" disabled={github.going} onClick={() => github.go()}>
            Check again
          </button>
        </p>
      </Card>
    );
  }

  const listed = lists.folders.answer !== undefined || lists.folders.error !== undefined || lists.branches.error !== undefined || empty;
  const chosenPath = path ?? (empty ? "" : docsOf(lists.folders.answer?.folders));
  const newName = name ?? (repo ? (repo.fullName.split("/").at(-1) ?? "") : "");
  const folderName = where === "new" ? newName.trim() : (free.find((o) => o.f.folderId === mine)?.f.name ?? "");
  const publicRepo = repo?.visibility === "public";
  const ready = repo !== null && listed && naming === 0 && (where === "new" ? newName.trim() !== "" : mine !== "");

  const go = async () => {
    if (busy || !repo || !ready) return;
    setBusy(true);
    setError(null);
    try {
      let folderId = mine;
      if (where === "new") {
        made.current ??= (await createFolder(newName.trim(), null, SPACE.document.param)).folderId;
        folderId = made.current;
        // A public repository shows what syncs to everyone, so its new folder is public from the start, as its button says.
        if (publicRepo) await setFolderVisibility(folderId, "public");
      }
      handOff({ folderId, state: proof.state, draft: { repoId: repo.id, branch: repo.defaultBranch, rows: [{ folderId, path: normalPath(chosenPath) }] } });
      navigate(`/folder/${encodeURIComponent(folderId)}`);
    } catch (e) {
      setError(messageOf(e));
      setBusy(false);
    }
  };

  return (
    <div className="welcome-center">
      <div className="welcome-card">
        <h1>Choose what to sync</h1>
        <p className="welcome-hint">{`Signed in to GitHub as @${proof.login}.`}</p>
        <Problem error={error ?? github.error} />
        <div className="field">
          <label className="field-label" htmlFor="welcome-repo">
            Repository
          </label>
          <select
            id="welcome-repo"
            className="input"
            value={repoId ?? ""}
            onChange={(e) => {
              setRepoId(e.target.value === "" ? null : Number(e.target.value));
              setPath(null);
            }}
          >
            {repo === null ? <option value="">Choose a repository</option> : null}
            {proof.repos.map((r) => (
              <option key={r.id} value={r.id}>{`${r.fullName} · ${r.visibility}`}</option>
            ))}
          </select>
          <span className="field-hint">
            Not listed?{" "}
            <button type="button" className="link-btn" disabled={github.going} onClick={() => github.go(true)}>
              Give Bikeshed access to more repositories ↗
            </button>
          </span>
        </div>
        {repo ? (
          <>
            <div className="field">
              <span className="field-label">Folder on GitHub</span>
              <GitHubPathField key={repo.id} label="Folder on GitHub" name={folderName} path={chosenPath} folders={lists.folders} empty={empty} onChange={setPath} onNaming={onNaming} />
            </div>
            <fieldset className="field welcome-where">
              <legend className="field-label">Folder in Bikeshed</legend>
              <label className="welcome-radio">
                <input type="radio" name="welcome-where" checked={where === "new"} onChange={() => setWhere("new")} />
                A new folder
                {where === "new" ? (
                  <input className="input" aria-label="New folder's name" value={newName} autoComplete="off" onChange={(e) => setName(e.target.value)} />
                ) : null}
              </label>
              <label className="welcome-radio">
                <input type="radio" name="welcome-where" checked={where === "mine"} disabled={free.length === 0} onChange={() => setWhere("mine")} />
                One of your folders
                {where === "mine" ? (
                  <select className="input" aria-label="Your folder" value={mine} onChange={(e) => setMine(e.target.value)}>
                    <option value="">Choose a folder</option>
                    {free.map((o) => (
                      <option key={o.f.folderId} value={o.f.folderId}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                ) : null}
              </label>
            </fieldset>
            {publicRepo ? (
              <p className="welcome-say welcome-warn">{`${repo.fullName} is public on GitHub, so its folder here has to be public too. Anyone will be able to read the documents in it.`}</p>
            ) : where === "new" ? (
              <p className="welcome-say">Only you can read the new folder until you share it. Who can read it on GitHub stays the same.</p>
            ) : null}
          </>
        ) : null}
        <div className="welcome-end">
          <span className="welcome-hint">Nothing syncs yet. Next, you see who can read it and what comes in.</span>
          <button type="button" className="btn btn-primary" disabled={!ready || busy} aria-busy={busy} onClick={() => void go()}>
            {publicRepo && where === "new" ? "Create a public folder" : "Continue"}
          </button>
        </div>
      </div>
    </div>
  );
}

/** The code exchanged once, even when React mounts twice: Choose, or why not. */
function Finish({ state, code }: { state: string; code: string }) {
  const asked = useRef<Promise<Verified> | null>(null);
  const [proof, setProof] = useState<(Verified & { state: string }) | "gone" | "failed" | null>(null);
  useEffect(() => {
    asked.current ??= finishConnect(state, code);
    let live = true;
    asked.current.then(
      (verified) => {
        if (live) setProof({ ...verified, state });
      },
      (e: unknown) => {
        // Run out, or used already: the server says only 404.
        if (live) setProof(e instanceof ApiError && e.status === 404 ? "gone" : "failed");
      },
    );
    return () => {
      live = false;
    };
    // Asked once, for the code the page arrived with.
  }, []);
  if (proof === null) {
    return (
      <Card heading="Back from GitHub">
        <p role="status">Checking which repositories you can push to…</p>
      </Card>
    );
  }
  if (proof === "gone") return <Expired />;
  if (proof === "failed") return <Cancelled />;
  return <Choose proof={proof} />;
}

/** 6. Took longer than 30 minutes. */
function Expired() {
  const github = useGoToGitHub();
  return (
    <Card heading="That took longer than 30 minutes">
      <p className="welcome-lead">Bikeshed stops waiting after that. Nothing was connected, and whatever you chose on GitHub is still chosen.</p>
      <Problem error={github.error} />
      <p className="welcome-cta">
        <button type="button" className="btn btn-primary" disabled={github.going} onClick={() => github.go()}>
          Choose a repository
        </button>
      </p>
    </Card>
  );
}

/** 7. Cancelled on GitHub, or GitHub said no. */
function Cancelled() {
  const github = useGoToGitHub();
  return (
    <Card heading="GitHub didn't sign you in">
      <p className="welcome-lead">The sign-in was cancelled, or GitHub said no. Nothing was connected.</p>
      <Problem error={github.error} />
      <p className="welcome-cta">
        <button type="button" className="btn btn-primary" disabled={github.going} onClick={() => github.go()}>
          Try again
        </button>
      </p>
    </Card>
  );
}

/**
 * Signed in. Everything here waits for the server to say sync is on for the
 * account; until it does, nothing of a flow is asked for, and a code that
 * came back is not exchanged.
 */
export function GitHubWelcome({ arrived, continuing }: { arrived: WelcomeReturn | null; continuing: boolean }) {
  const { emailLower, user, signOut } = useAuth();
  const available = useAvailability(emailLower);
  const github = useGoToGitHub();
  const pages = appPages(available);
  const word = arrived?.kind ?? null;
  // Continue with GitHub on the page signed out: straight on, with nothing more to press.
  const straightOn = continuing && available?.available === true && (word === null || word === "installed");
  useEffect(() => {
    if (straightOn) github.go();
  }, [straightOn, github.go]);

  if (available === null) return <Loading />;
  if (!available.available) return <Closed pages={pages} signIn={null} requested={word === "requested"} />;
  if (arrived?.kind === "finish") return <Finish state={arrived.state} code={arrived.code} />;
  if (word === "requested") return <Requested pages={pages} />;
  if (word === "expired") return <Expired />;
  if (word === "failed") return <Cancelled />;
  // Should the server refuse, the screen with its button says why, to try again from.
  if (straightOn && !github.error) {
    return (
      <Card heading="Taking you to GitHub">
        <p role="status">GitHub checks that it's you and sends you straight back.</p>
      </Card>
    );
  }
  const installed = word === "installed";
  return (
    <div className="welcome">
      <Hero
        heading={installed ? "Bikeshed is installed. Nothing syncs yet." : "Connect a repository to a folder here"}
        lead={
          installed
            ? "Your repositories are as you left them. Choose the first one to connect. GitHub checks that it's you and sends you straight back."
            : "Choose a repository to connect. GitHub checks that it's you and sends you straight back."
        }
      >
        <Problem error={github.error} />
        <p className="welcome-cta">
          <button type="button" className="btn btn-primary" disabled={github.going} onClick={() => github.go()}>
            Choose a repository
          </button>
        </p>
        <p className="welcome-hint">
          {`Signed in as ${user?.email ?? emailLower}. `}
          <button type="button" className="link-btn" onClick={() => void signOut()}>
            Use another account
          </button>
        </p>
      </Hero>
      {installed ? <Foot pages={pages} /> : null}
    </div>
  );
}
