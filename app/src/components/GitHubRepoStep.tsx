// SPDX-License-Identifier: Apache-2.0
// Which repository: one Bikeshed's GitHub App can see, more of them given on GitHub, or a new one made there (SPEC §27).

import { useId } from "react";

import { newRepositoryUrl, type GitHubRepo, type Verified } from "../github";
import type { FolderMeta } from "../types";
import { repositoryName, suggestedRepository, type Draft } from "./githubDraft";
import { Icon } from "./Icon";

const INCOMPLETE =
  "Only the first 1,000 repositories in each account or organisation are listed. If yours isn't here, ask an organisation owner to give Bikeshed's GitHub App access to fewer repositories, or to yours alone.";

/** The trips to GitHub this step makes, as the window around it runs them. */
export interface Trips {
  busy: boolean;
  /** GitHub's page for choosing the repositories Bikeshed may use, in a new tab. */
  access: () => void;
  /** Sign in again, at once for someone signed in, for a fresh list of repositories. */
  check: () => void;
  /** A page of GitHub's has been opened, and this window is waiting for what was done there. */
  waiting: boolean;
  waitNow: () => void;
}

/** A repository can be made only where the App's reach is known: GitHub's own page makes it, and the App never could (ADR 0054). */
function NewRepository({ folder, proof, web, making, onChange, trips }: { folder: FolderMeta; proof: Verified; web: string; making: NonNullable<Draft["making"]>; onChange: (making: Draft["making"]) => void; trips: Trips }) {
  const id = useId();
  const accounts = proof.accounts ?? [];
  const name = repositoryName(making.name);
  const account = accounts.find((a) => a.login === making.owner);
  const full = making.owner ? `${making.owner}/${name}` : name;
  return (
    <>
      <div className="field">
        <label className="field-label" htmlFor={`${id}-name`}>
          Name
        </label>
        <input
          id={`${id}-name`}
          className="input"
          value={making.name}
          autoComplete="off"
          spellCheck={false}
          onChange={(e) => onChange({ owner: making.owner, name: e.target.value })}
        />
        {name !== making.name.trim() ? <span className="field-hint">{`On GitHub: ${name || suggestedRepository(folder)}`}</span> : null}
      </div>
      {accounts.length > 1 ? (
        <div className="field">
          <label className="field-label" htmlFor={`${id}-owner`}>
            Owner
          </label>
          <select id={`${id}-owner`} className="select" value={making.owner} onChange={(e) => onChange({ owner: e.target.value, name: making.name })}>
            {accounts.map((a) => (
              <option key={a.login} value={a.login}>
                {a.login}
              </option>
            ))}
          </select>
        </div>
      ) : null}
      {making.looked ? (
        <div className="banner banner-warn github-not-yet" role="status">
          {`Bikeshed can't see ${full} yet. Check that it's on GitHub under that name${account?.all ? "" : ", and that Bikeshed has access to it"}, then check again.`}
        </div>
      ) : null}
      <ol className="github-steps">
        <li>
          <div>
            <a
              className="btn btn-sm"
              aria-disabled={name === "" ? true : undefined}
              href={name === "" ? undefined : newRepositoryUrl(web, { owner: making.owner || undefined, name })}
              target="_blank"
              rel="noopener noreferrer"
              onClick={trips.waitNow}
            >
              Create it on GitHub
            </a>
            <span className="field-hint">Opens GitHub with the name filled in, as a private repository. Leave it empty or add a README: either works.</span>
          </div>
        </li>
        {account?.all ? null : (
          <li>
            <div>
              <button type="button" className="btn btn-sm" disabled={trips.busy} onClick={trips.access}>
                Give Bikeshed access
              </button>
              <span className="field-hint">{`On GitHub, add ${name || "it"} to the repositories Bikeshed may use, and save.`}</span>
            </div>
          </li>
        )}
        <li>
          <div>
            <button type="button" className="btn btn-primary btn-sm" disabled={trips.busy || name === ""} onClick={trips.check}>
              I've done this
            </button>
            <span className="field-hint">{`Finds ${name || "it"} and carries on from here.`}</span>
          </div>
        </li>
      </ol>
    </>
  );
}

export function GitHubRepoStep({
  folder,
  proof,
  web,
  draft,
  onChoose,
  onMaking,
  trips,
}: {
  folder: FolderMeta;
  proof: Verified;
  web: string;
  draft: Draft;
  onChoose: (repo: GitHubRepo | null) => void;
  /** Start making a new one, change what it is called, or, undefined, go back to the list. */
  onMaking: (making: Draft["making"]) => void;
  trips: Trips;
}) {
  const id = useId();
  const { repos } = proof;
  const accounts = proof.accounts ?? [];
  const owner = accounts.find((a) => a.login === proof.login)?.login ?? accounts[0]?.login ?? "";
  const check = (size: string) => (
    <button type="button" className={`btn ${trips.waiting ? "btn-primary" : "btn-quiet"}${size}`} disabled={trips.busy} onClick={trips.check}>
      Check again
    </button>
  );
  return (
    <>
      <fieldset className="github-which">
        <legend className="field-label">Repository</legend>
        <label className="checkbox-row">
          <input type="radio" name={`${id}-which`} checked={!draft.making} onChange={() => onMaking(undefined)} />
          Use an existing repository
        </label>
        <label className="checkbox-row">
          <input type="radio" name={`${id}-which`} checked={draft.making !== undefined} onChange={() => onMaking({ owner, name: suggestedRepository(folder) })} />
          Create a new one
        </label>
      </fieldset>
      {draft.making ? (
        <NewRepository folder={folder} proof={proof} web={web} making={draft.making} onChange={onMaking} trips={trips} />
      ) : repos.length === 0 ? (
        <div className="github-none" role="group" aria-labelledby={`${id}-none`}>
          <h4 id={`${id}-none`}>Bikeshed can't see any of your repositories yet</h4>
          <p>Choose which ones it may use on GitHub, then come back here.</p>
          <div className="member-actions">
            <button type="button" className={trips.waiting ? "btn" : "btn btn-primary"} disabled={trips.busy} onClick={trips.access}>
              Choose repositories on GitHub
            </button>
            {check("")}
          </div>
          <p className="field-hint">Only repositories you can push to are listed here.</p>
        </div>
      ) : (
        <div className="field">
          <select className="select" aria-label="Repository" value={draft.repoId ?? ""} onChange={(e) => onChoose(repos.find((r) => String(r.id) === e.target.value) ?? null)}>
            <option value="">Choose a repository</option>
            {repos.map((r) => (
              <option key={r.id} value={r.id}>
                {`${r.fullName} · ${r.visibility}`}
              </option>
            ))}
          </select>
          {proof.incomplete ? (
            // Giving access lists nothing more: the App is on them already, past what the server reads (functions/src/lib/github/connect.ts).
            <p className="field-hint">{INCOMPLETE}</p>
          ) : null}
          <div className="github-more">
            <span className="field-hint">Not listed?</span>
            <button type="button" className="btn btn-sm" disabled={trips.busy} onClick={trips.access}>
              <Icon name="key" size={14} /> Give Bikeshed access to more repositories
            </button>
            {trips.waiting ? check(" btn-sm") : null}
          </div>
        </div>
      )}
      {trips.waiting && !draft.making ? (
        <p className="field-hint" role="status">
          GitHub is open in another tab. When you've saved your choice there, come back and press Check again.
        </p>
      ) : null}
    </>
  );
}
