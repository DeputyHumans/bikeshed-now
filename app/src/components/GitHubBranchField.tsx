// SPDX-License-Identifier: Apache-2.0
// Which branch of the repository: one it has, a new one started from one it has, or an empty repository's first (SPEC §27).

import type { GitHubRepo, RepoBranches } from "../github";
import type { Draft } from "./githubDraft";
import { SearchList } from "./SearchList";
import type { Asked } from "./useGitHubLists";

/** What is wrong with a new branch's name that can be said before GitHub is asked; the rest is the server's to refuse. */
export function newBranchProblem(name: string, known: readonly string[]): string | null {
  const branch = name.trim();
  if (known.includes(branch)) return `There's already a branch ${branch}. Choose it from the list, or use another name.`;
  return /\s/.test(branch) ? "A branch's name can't have spaces." : null;
}

export function GitHubBranchField({
  repo,
  draft,
  branches,
  again,
  onChange,
}: {
  repo: GitHubRepo;
  draft: Draft;
  branches: Asked<RepoBranches>;
  /** Ask for the branches again, after a failure. */
  again: () => void;
  onChange: (next: { branch: string; from?: string }) => void;
}) {
  const known = branches.answer?.branches ?? [];

  if (branches.answer?.empty) {
    return (
      <div className="field">
        <span className="field-label">Branch</span>
        <span>{draft.branch}</span>
        <span className="field-hint">{`${repo.fullName} is empty, so ${draft.branch} starts with Bikeshed's first commit when you press Connect.`}</span>
      </div>
    );
  }

  if (draft.from !== undefined) {
    const problem = newBranchProblem(draft.branch, known);
    return (
      <div className="field" role="group" aria-label="New branch">
        <label className="field-label" htmlFor="github-new-branch">
          New branch
        </label>
        <input
          id="github-new-branch"
          className="input"
          value={draft.branch}
          autoFocus
          autoComplete="off"
          spellCheck={false}
          placeholder="docs"
          aria-invalid={problem ? true : undefined}
          aria-describedby="github-new-branch-hint"
          onChange={(e) => onChange({ branch: e.target.value, from: draft.from })}
        />
        {problem ? (
          <span className="field-error" role="alert">
            {problem}
          </span>
        ) : null}
        <span className="field-label">Starts from</span>
        <SearchList
          label="Starts from"
          value={draft.from}
          shown={draft.from}
          options={known.map((b) => ({ value: b, label: b, ...(b === repo.defaultBranch ? { note: "default" } : {}) }))}
          onChoose={(from) => onChange({ branch: draft.branch, from })}
        />
        <span className="field-hint" id="github-new-branch-hint">
          Created when you press Connect.
        </span>
        <span>
          <button type="button" className="btn btn-quiet btn-sm" onClick={() => onChange({ branch: repo.defaultBranch })}>
            Use an existing branch
          </button>
        </span>
      </div>
    );
  }

  if (branches.error !== undefined) {
    return (
      <div className="field">
        <label className="field-label" htmlFor="github-branch">
          Branch
        </label>
        <input id="github-branch" className="input" value={draft.branch} autoComplete="off" spellCheck={false} onChange={(e) => onChange({ branch: e.target.value })} />
        <span className="field-hint">
          {"The branches couldn't be read, so type the name. "}
          <button type="button" className="btn btn-quiet btn-sm" onClick={again}>
            Try again
          </button>
        </span>
      </div>
    );
  }

  return (
    <div className="field">
      <span className="field-label">Branch</span>
      <SearchList
        label="Branch"
        value={draft.branch}
        shown={draft.branch}
        busy={branches.answer === undefined}
        options={known.map((b) => ({ value: b, label: b, ...(b === repo.defaultBranch ? { note: "default" } : {}) }))}
        onChoose={(branch) => onChange({ branch })}
        unlisted={branches.answer?.incomplete ? (typed) => `Use ${typed}` : undefined}
        action={{
          label: (typed) => (typed && !known.includes(typed) ? `New branch “${typed}”…` : "New branch…"),
          onChoose: (typed) => onChange({ branch: known.includes(typed) ? "" : typed, from: draft.branch || repo.defaultBranch }),
        }}
      />
    </div>
  );
}
