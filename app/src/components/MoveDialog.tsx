// SPDX-License-Identifier: Apache-2.0
// Move a document or folder, within its own space (SPEC §13, §26).

import { useMemo, useState } from "react";
import { Modal } from "./Modal";
import { useToast } from "./Toast";
import { moveItem, type OrganizeKind } from "../folders";
import { buildTree, flattenTree, validMoveTargets } from "../workspace/tree";
import { kindOf, SPACE, type Kind } from "../workspace/spaces";
import type { FolderMeta } from "../types";

export function MoveDialog({
  kind,
  id,
  title,
  currentFolderId,
  space,
  folders,
  onClose,
  onMoved,
}: {
  kind: OrganizeKind;
  id: string;
  title: string;
  currentFolderId: string | null;
  /** The space the item is in, and so the only one it can be filed in (SPEC §26). */
  space: Kind;
  folders: FolderMeta[];
  onClose: () => void;
  onMoved: (folderId: string | null) => void;
}) {
  const toast = useToast();
  const [target, setTarget] = useState<string | null>(currentFolderId);
  const [busy, setBusy] = useState(false);

  /**
   * A folder cannot move into itself or its own subtree, and nothing moves
   * into another space's folders.
   *
   * The server refuses both too — that check is the real one — but offering the
   * option and then rejecting it teaches people the interface is unreliable.
   */
  const candidates = useMemo(() => {
    const own = folders.filter((f) => kindOf(f) === space);
    const allowed = kind === "folder" ? validMoveTargets(id, own) : own;
    const allowedIds = new Set(allowed.map((f) => f.folderId));
    return flattenTree(
      buildTree(own),
      new Set(own.map((f) => f.folderId)),
    ).filter((node) => allowedIds.has(node.folder.folderId));
  }, [kind, id, folders, space]);

  const move = async () => {
    setBusy(true);
    try {
      await moveItem(kind, id, target);
      onMoved(target);
      onClose();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      title={`Move “${title}”`}
      onClose={onClose}
      footer={
        <>
          <span className="spacer" />
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={busy || target === currentFolderId}
            aria-busy={busy}
            onClick={() => void move()}
          >
            Move
          </button>
        </>
      }
    >
      <ul className="folder-tree" role="listbox" aria-label="Destination">
        <li>
          <button
            type="button"
            className="folder-link"
            role="option"
            aria-selected={target === null}
            aria-current={target === null ? "page" : undefined}
            onClick={() => setTarget(null)}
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
              aria-selected={target === node.folder.folderId}
              aria-current={target === node.folder.folderId ? "page" : undefined}
              style={{ ["--folder-depth" as string]: node.depth }}
              onClick={() => setTarget(node.folder.folderId)}
            >
              <span className="folder-name">{node.folder.name}</span>
            </button>
          </li>
        ))}
      </ul>
      <p className="field-hint" style={{ marginTop: "var(--s-3)" }}>
        {/* The consequence people do not expect, so it is said before the move
            rather than discovered after it. */}
        Moving changes who can see this: a folder's readers can read everything
        inside it.
      </p>
    </Modal>
  );
}
