// SPDX-License-Identifier: Apache-2.0
// Move a document or folder, within its own space (SPEC §13, §26).

import { useState } from "react";
import { FolderPicker } from "./FolderPicker";
import { Modal } from "./Modal";
import { useToast } from "./Toast";
import { moveItem, type OrganizeKind } from "../folders";
import type { Kind } from "../workspace/spaces";
import type { FolderMeta } from "../types";
import { moveWords } from "../workspace/sync";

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

  const onGitHub = target === currentFolderId ? [] : moveWords(
    currentFolderId ? folders.find((f) => f.folderId === currentFolderId) : null,
    target ? folders.find((f) => f.folderId === target) : null,
    folders,
  );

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
      {/* Nothing moves into another space's folders, nor a folder into itself. */}
      <FolderPicker
        space={space}
        folders={folders}
        value={target}
        onChange={setTarget}
        moving={kind === "folder" ? id : undefined}
      />
      <p className="field-hint" style={{ marginTop: "var(--s-3)" }}>
        {/* The consequence people do not expect, so it is said before the move
            rather than discovered after it. */}
        Moving changes who can see this: a folder's readers can read everything
        inside it.
      </p>
      {onGitHub.map((line) => (
        <p key={line} className="field-hint" data-github-move="">
          {line}
        </p>
      ))}
    </Modal>
  );
}
