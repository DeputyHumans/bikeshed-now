// SPDX-License-Identifier: Apache-2.0
// Move a document or folder within its own space, or file a document shared with you in a folder of yours (SPEC §13, §26, ADR 0055).

import { useEffect, useState } from "react";
import { FolderPicker } from "./FolderPicker";
import { Modal } from "./Modal";
import { Spinner } from "./Spinner";
import { useToast } from "./Toast";
import { fileDocument, moveItem, type AccessShift, type FilingOutcome, type OrganizeKind } from "../folders";
import { ROLES, ROLE_LABEL, roleRank } from "../roles";
import { SPACE, type Kind } from "../workspace/spaces";
import type { DocMeta, FolderMeta, Role } from "../types";
import { filingWords, moveWords } from "../workspace/sync";

/** Who a move gives access or more of it, and who it takes it from, in one line each. */
function Shifts({ outcome }: { outcome: FilingOutcome }) {
  const said = (shift: AccessShift) => (shift.to ? `${shift.email} (${ROLE_LABEL[shift.to].toLowerCase()})` : shift.email);
  if (outcome.gains.length === 0 && outcome.loses.length === 0) {
    return <p className="field-hint" data-shifts="none">Nobody gains or loses access.</p>;
  }
  return (
    <div className="move-shifts" data-shifts="">
      {outcome.gains.length > 0 ? (
        <p className="field-hint">
          <strong>Gains access:</strong> {outcome.gains.map(said).join(", ")}
        </p>
      ) : null}
      {outcome.loses.length > 0 ? (
        <p className="field-hint">
          <strong>Loses access:</strong> {outcome.loses.map(said).join(", ")}
        </p>
      ) : null}
    </div>
  );
}

export function MoveDialog({
  kind,
  id,
  title,
  currentFolderId,
  space,
  folders,
  filing = false,
  ownerName,
  doc,
  me,
  upTo = null,
  onClose,
  onMoved,
}: {
  kind: OrganizeKind;
  id: string;
  title: string;
  /** Its home for its owner; for anyone else, the folder they filed it in, if any. */
  currentFolderId: string | null;
  /** The space the item is in, and so the only one it can be filed in (SPEC §26). */
  space: Kind;
  folders: FolderMeta[];
  /** A document shared with this person, which they file in a folder of theirs while its home stays its owner's. */
  filing?: boolean;
  ownerName?: string;
  /** For a filing: where the document stands with GitHub; whether a repository takes it is the dry run's to say. */
  doc?: Pick<DocMeta, "sync" | "folderId">;
  /** Who is moving it: only folders they can edit are offered. */
  me?: string;
  /** For a filing: the most its folder's people may get, the filer's own role, or null when they may give nothing. */
  upTo?: Role | null;
  onClose: () => void;
  onMoved: (folderId: string | null, outcome?: FilingOutcome) => void;
}) {
  const toast = useToast();
  const [target, setTarget] = useState<string | null>(currentFolderId);
  // What a filing gives that folder's people; undefined until chosen, which
  // the server reads as the filer's own role, or nothing (ADR 0055).
  const [role, setRole] = useState<Role | "none" | undefined>(undefined);
  const [busy, setBusy] = useState(false);
  // Who would gain and lose access, from the server: teams and folders this
  // person cannot read decide it, so the browser cannot.
  const [preview, setPreview] = useState<FilingOutcome | null>(null);
  const [previewFailed, setPreviewFailed] = useState<string | null>(null);
  const moved = target !== currentFolderId;
  const asks = kind === "doc" && moved;

  useEffect(() => {
    setPreview(null);
    setPreviewFailed(null);
    if (!asks) return;
    let live = true;
    void fileDocument(id, { targetFolderId: target, ...(filing && role !== undefined ? { role } : {}), dryRun: true }).then(
      (outcome) => live && setPreview(outcome),
      (e) => live && setPreviewFailed((e as Error).message),
    );
    return () => {
      live = false;
    };
  }, [asks, id, target, role, filing]);

  const move = async () => {
    setBusy(true);
    try {
      if (kind === "doc") {
        // Exactly what the preview showed: its role, not the server's default again.
        const chosen = filing ? (role ?? preview?.role ?? "none") : undefined;
        const outcome = await fileDocument(id, { targetFolderId: target, ...(filing && target !== null ? { role: chosen } : {}) });
        // A filing never reaches the folder's link or public level, so this
        // never says it does: where it is listed now, and who got access there.
        if (filing) {
          const name = folders.find((f) => f.folderId === target)?.name ?? "your folder";
          const gained = outcome.gains.length;
          toast.show(
            target === null
              ? `“${title}” is no longer in your folder. It stays where ${ownerName ?? "its owner"} keeps it.`
              : `“${title}” is in “${name}” now, and stays where ${ownerName ?? "its owner"} keeps it.${gained > 0 ? ` ${gained} ${gained === 1 ? "person there has" : "people there have"} access now.` : ""}`,
          );
        }
        onMoved(target, outcome);
      } else {
        await moveItem(kind, id, target);
        onMoved(target);
      }
      onClose();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const from = currentFolderId ? folders.find((f) => f.folderId === currentFolderId) : null;
  const to = target ? folders.find((f) => f.folderId === target) : null;
  // A filing goes to GitHub only when it gives that folder's people access, nothing else is where it syncs from, and its
  // repository takes it: the dry run says all three.
  const onGitHub =
    target === currentFolderId
      ? []
      : filing
        ? doc && preview
          ? filingWords({ target: to, role: preview.role, doc, current: from, folders, github: preview.github })
          : []
        : moveWords(from, to, folders, doc);
  const shownRole: Role | "none" = role ?? preview?.role ?? "none";
  return (
    <Modal
      title={filing ? `Add “${title}” to a folder` : `Move “${title}”`}
      onClose={onClose}
      footer={
        <>
          {asks && !preview && !previewFailed ? <Spinner label="Working out who gains access" /> : null}
          <span className="spacer" />
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className="btn btn-primary"
            // Nothing moves before its preview has said who gains access.
            disabled={busy || !moved || (asks && !preview)}
            aria-busy={busy}
            onClick={() => void move()}
          >
            {filing ? (target === null && currentFolderId !== null ? "Take out" : "Add") : "Move"}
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
        editableBy={me}
        rootLabel={filing ? `None of my folders (it stays in ${SPACE[space].name})` : undefined}
      />
      {filing ? (
        <>
          <p className="field-hint" style={{ marginTop: "var(--s-3)" }}>
            It stays where {ownerName ?? "its owner"} keeps it, and is listed in your folder too. That folder’s link and public level don’t reach it, and nobody is emailed.
          </p>
          {target !== null && upTo ? (
            <div className="field">
              <label className="field-label" htmlFor="move-role">
                That folder’s people
              </label>
              <select
                id="move-role"
                className="toolbar-select"
                value={shownRole}
                disabled={busy}
                onChange={(e) => setRole(e.target.value as Role | "none")}
              >
                <option value="none">No one new: only list it there</option>
                {ROLES.filter((r) => roleRank(r) <= roleRank(upTo)).map((r) => (
                  <option key={r} value={r}>
                    {ROLE_LABEL[r]}, each no more than they can there
                  </option>
                ))}
              </select>
            </div>
          ) : target !== null ? (
            <p className="field-hint">
              It gives nobody new access: only its owner, editors and approvers can give a folder’s people access to it.
            </p>
          ) : null}
        </>
      ) : (
        <p className="field-hint" style={{ marginTop: "var(--s-3)" }}>
          {/* The consequence people do not expect, so it is said before the move
              rather than discovered after it. */}
          Moving changes who can see this: a folder's readers can read everything
          inside it.
        </p>
      )}
      {onGitHub.map((line) => (
        <p key={line} className="field-hint" data-github-move="">
          {line}
        </p>
      ))}
      {preview ? <Shifts outcome={preview} /> : null}
      {previewFailed ? (
        <p className="field-hint" role="alert">
          {previewFailed}
        </p>
      ) : null}
    </Modal>
  );
}
