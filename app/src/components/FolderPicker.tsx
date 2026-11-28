// SPDX-License-Identifier: Apache-2.0
// Choose a folder within one space: the move dialog's list, and where a new document from a template goes (SPEC §13, §26).

import { useMemo } from "react";
import { buildTree, flattenTree, validMoveTargets } from "../workspace/tree";
import { kindOf, SPACE, type Kind } from "../workspace/spaces";
import type { FolderMeta } from "../types";

/**
 * Only the space's own folders are offered, and for a folder being moved,
 * never itself or anything beneath it. The server refuses both too, and that
 * check is the real one, but offering the option and then rejecting it
 * teaches people the interface is unreliable.
 */
export function FolderPicker({
  space,
  folders,
  value,
  onChange,
  moving,
  label = "Destination",
}: {
  space: Kind;
  folders: readonly FolderMeta[];
  value: string | null;
  onChange: (folderId: string | null) => void;
  /** The folder being moved, when it is one. */
  moving?: string;
  label?: string;
}) {
  const candidates = useMemo(() => {
    const own = folders.filter((f) => kindOf(f) === space);
    const allowed = moving ? validMoveTargets(moving, own) : own;
    const allowedIds = new Set(allowed.map((f) => f.folderId));
    return flattenTree(buildTree(own), new Set(own.map((f) => f.folderId))).filter((node) =>
      allowedIds.has(node.folder.folderId),
    );
  }, [moving, folders, space]);

  return (
    <ul className="folder-tree" role="listbox" aria-label={label}>
      <li>
        <button
          type="button"
          className="folder-link"
          role="option"
          aria-selected={value === null}
          aria-current={value === null ? "page" : undefined}
          onClick={() => onChange(null)}
        >
          {SPACE[space].name} (no folder)
        </button>
      </li>
      {candidates.map((node) => (
        <li key={node.folder.folderId}>
          <button
            type="button"
            className="folder-link"
            role="option"
            aria-selected={value === node.folder.folderId}
            aria-current={value === node.folder.folderId ? "page" : undefined}
            style={{ ["--folder-depth" as string]: node.depth }}
            onClick={() => onChange(node.folder.folderId)}
          >
            <span className="folder-name">{node.folder.name}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}
