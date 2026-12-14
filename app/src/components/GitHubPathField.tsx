// SPDX-License-Identifier: Apache-2.0
// Where in the repository a folder syncs: the whole of it, a folder it has, or a new one (SPEC §27).

import { useEffect, useState } from "react";

import type { RepoFolders } from "../github";
import { normalPath } from "./GitHubNewFolder";
import { SearchList } from "./SearchList";
import type { Asked } from "./useGitHubLists";

const WHOLE = "Whole repository";
const TOP = "Top of the repository";

export function GitHubPathField({
  label,
  name,
  path,
  folders,
  empty,
  onChange,
  onNaming,
}: {
  label: string;
  /** The Bikeshed folder's name, for the words; "" while the row has none. */
  name: string;
  path: string;
  folders: Asked<RepoFolders>;
  /** The repository has no commit, so no folders either. */
  empty: boolean;
  onChange: (path: string) => void;
  /** 1 as a new folder starts being named here, -1 once it is used, cancelled or gone. */
  onNaming: (by: 1 | -1) => void;
}) {
  // A new folder being named: its name, and the folder it goes in.
  const [making, setMaking] = useState<{ name: string; within: string } | null>(null);
  // With the folders unread a path is typed instead, and this form isn't shown.
  const naming = making !== null && folders.error === undefined;
  useEffect(() => {
    // Until it is used the row still holds its last path, and Next would take that one without a word.
    if (!naming) return;
    onNaming(1);
    return () => onNaming(-1);
  }, [naming, onNaming]);
  const known = folders.answer?.folders ?? [];
  const at = normalPath(path);
  const fresh = at !== "" && (empty || (folders.answer !== undefined && !folders.answer.incomplete && !known.includes(at)));
  const hint =
    at === ""
      ? `Everything in the repository syncs with ${name || "this folder"}, not just one folder of it.`
      : fresh
        ? `${at} is a new folder. It appears on GitHub with its first file.`
        : null;

  if (folders.error !== undefined) {
    return (
      <div className="path-field">
        <input className="input" aria-label={label} placeholder="docs/handbook" value={path} autoComplete="off" spellCheck={false} onChange={(e) => onChange(e.target.value)} />
        <span className="field-hint">The repository's folders couldn't be read, so type the path. Leave it empty for the whole repository.</span>
      </div>
    );
  }

  if (making) {
    const made = normalPath(making.name) === "" ? "" : normalPath(`${making.within}/${normalPath(making.name)}`);
    const use = () => {
      if (made === "") return;
      setMaking(null);
      onChange(made);
    };
    return (
      <div className="path-field" role="group" aria-label="New folder on GitHub">
        <input
          className="input"
          aria-label="New folder's name"
          placeholder="Folder name"
          value={making.name}
          autoFocus
          autoComplete="off"
          spellCheck={false}
          onChange={(e) => setMaking({ ...making, name: e.target.value })}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              use();
            } else if (e.key === "Escape") {
              e.preventDefault();
              e.stopPropagation();
              setMaking(null);
            }
          }}
        />
        {known.length > 0 ? (
          <SearchList
            label="Inside"
            value={making.within}
            shown={making.within === "" ? TOP : `Inside ${making.within}`}
            options={[{ value: "", label: TOP }, ...known.map((f) => ({ value: f, label: f }))]}
            onChoose={(within) => setMaking({ ...making, within })}
          />
        ) : null}
        <span className="member-actions">
          <button type="button" className="btn btn-sm" disabled={made === ""} onClick={use}>
            Use this folder
          </button>
          <button type="button" className="btn btn-quiet btn-sm" onClick={() => setMaking(null)}>
            Cancel
          </button>
        </span>
        {made ? <span className="field-hint">{`On GitHub: ${made}. Press Use this folder to choose it.`}</span> : null}
      </div>
    );
  }

  return (
    <div className="path-field">
      <SearchList
        label={label}
        value={at}
        shown={at === "" ? WHOLE : fresh ? `${at} (new folder)` : at}
        busy={folders.answer === undefined && !empty}
        options={[{ value: "", label: WHOLE }, ...known.map((f) => ({ value: f, label: f }))]}
        onChoose={onChange}
        unlisted={folders.answer?.incomplete ? (typed) => `Use ${normalPath(typed)}` : undefined}
        action={{ label: (typed) => (typed && !known.includes(typed) ? `New folder “${typed}”…` : "New folder…"), onChoose: (typed) => setMaking({ name: known.includes(typed) ? "" : typed, within: "" }) }}
      />
      {hint ? <span className="field-hint">{hint}</span> : null}
    </div>
  );
}
