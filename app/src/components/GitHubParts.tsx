// SPDX-License-Identifier: Apache-2.0
// What the connect flow and the manage view of a GitHub connection share beyond words: an error's text, a banner for it, a root's live state, a mapping's line and its preview (SPEC §27).

import { useState, type ReactNode } from "react";

import { renameItem } from "../folders";
import { syncRootOf, type PreviewRow } from "../github";
import type { FolderMeta, SyncState } from "../types";
import { previewLines, previewPageLine, type LineParts } from "../workspace/sync";

export const messageOf = (e: unknown) => (e instanceof Error ? e.message : String(e));

/** A root's live state, from its marker, where the person's list holds it. */
export function liveState(folder: FolderMeta | undefined): { state: SyncState; reason?: string } | null {
  const marker = syncRootOf(folder);
  return marker?.state ? { state: marker.state, ...(marker.reason ? { reason: marker.reason } : {}) } : null;
}

/**
 * A mapping's line, which wraps on a phone instead of being cut: its second part, from ⇄, is one inline box (dialogs.css
 * .sync-pair), so it moves to a line of its own whole. Its text is the two parts joined, as the line has always read.
 */
export function SyncLine({ parts, id }: { parts: LineParts; id?: string }) {
  return (
    <span className="share-name sync-line" id={id}>
      {parts[0]}
      <span className="sync-pair">{parts[1]}</span>
    </span>
  );
}


export function ErrorBanner({
  children,
  names = [],
  folders = [],
  onRenamed,
}: {
  children: ReactNode;
  names?: string[];
  /** The folders to rename in place, which stand in for the names that list them. */
  folders?: UnportableFolder[];
  onRenamed?: () => void;
}) {
  const renaming = folders.length > 0 && onRenamed !== undefined;
  return (
    <div className="banner banner-error" role="alert">
      {names.length > 0 || renaming ? <p>{children}</p> : children}
      {renaming ? <RenameFolders folders={folders} onRenamed={onRenamed} /> : null}
      {!renaming && names.length > 0 ? (
        <ul>
          {names.map((n) => (
            <li key={n}>{n}</li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

/** A folder a refusal asks to have renamed: its id, its name now and what is wrong with it. */
export interface UnportableFolder {
  id: string;
  name: string;
  why: string;
}

/**
 * The folders a refusal over names lists, each with its name in a box and a
 * Rename beside it, which renames that folder where it stands and then calls
 * `onRenamed`, for the caller to judge the names again. A folder outside a
 * synced tree takes any name here, so nothing is judged until then; a rename
 * the server refuses says why beside its folder and changes nothing.
 */
export function RenameFolders({ folders, onRenamed }: { folders: UnportableFolder[]; onRenamed: () => void }) {
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [refused, setRefused] = useState<Record<string, string>>({});
  const rename = async (f: UnportableFolder) => {
    const name = (drafts[f.id] ?? f.name).trim();
    if (busy !== null || name === "") return;
    setBusy(f.id);
    setRefused((r) => ({ ...r, [f.id]: "" }));
    try {
      await renameItem("folder", f.id, name);
      onRenamed();
    } catch (e) {
      setRefused((r) => ({ ...r, [f.id]: messageOf(e) }));
    } finally {
      setBusy(null);
    }
  };
  return (
    <ul className="rename-folders">
      {folders.map((f) => (
        <li key={f.id}>
          <span className="share-name">{f.name}</span> <span className="share-sub">{f.why}</span>
          <span className="rename-folder-row">
            <input
              type="text"
              className="field-input"
              aria-label={`New name for ${f.name}`}
              value={drafts[f.id] ?? f.name}
              disabled={busy !== null}
              onChange={(e) => setDrafts((d) => ({ ...d, [f.id]: e.target.value }))}
            />
            <button type="button" className="btn btn-quiet" disabled={busy !== null} aria-busy={busy === f.id} onClick={() => void rename(f)}>
              Rename
            </button>
          </span>
          {refused[f.id] ? <span className="field-hint" role="status">{refused[f.id]}</span> : null}
        </li>
      ))}
    </ul>
  );
}

/** What connecting a mapping brings in, under its line: the counts, then each page the preview names that won't sync, with why. */
export function PreviewLines({ row }: { row: PreviewRow }) {
  const pages = Array.isArray(row.notSynced) ? row.notSynced : [];
  return (
    <>
      {previewLines(row).map((line) => (
        <span key={line} className="share-sub">
          {line}
        </span>
      ))}
      {pages.map((page) => (
        <span key={page.path} className="share-sub">
          {previewPageLine(page)}
        </span>
      ))}
    </>
  );
}
