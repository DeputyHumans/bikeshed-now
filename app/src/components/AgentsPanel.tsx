// SPDX-License-Identifier: Apache-2.0
// Instructions for agents: an item's AGENTS.md, shown as its readers' agents are told it, and the way to add or edit it (SPEC §26).

import { useEffect, useState } from "react";

import { readSourceFile, type SourceFile } from "../designs";
import type { Kind } from "../workspace/spaces";
import { Modal } from "./Modal";

/**
 * The current version's `AGENTS.md` (`POST /design` `op: "file"`): undefined
 * while it is asked for, null when it could not be read. An item without one
 * answers `exists: false`, and the starting shape a new one would have.
 */
export function useAgentsFile(docId: string, k?: string, version?: string): SourceFile | null | undefined {
  const key = `${docId}@${version ?? ""}`;
  const [got, setGot] = useState<{ key: string; file: SourceFile | null } | null>(null);
  useEffect(() => {
    let live = true;
    readSourceFile(docId, "AGENTS.md", k).then(
      (file) => live && setGot({ key, file }),
      () => live && setGot({ key, file: null }),
    );
    return () => {
      live = false;
    };
  }, [key, docId, k]);
  return got && got.key === key ? got.file : undefined;
}

/**
 * The file as the renderer renders it, in a frame that runs nothing and
 * reaches nothing of the app's: it is somebody's Markdown. Headed by who reads
 * it, because what an agent is told here, every reader can see.
 */
export function AgentsInstructions({ html }: { html: string }) {
  return (
    <div className="agents-instructions">
      <p className="field-hint">Readers and their agents see these.</p>
      <iframe className="agents-frame" title="Instructions for agents" sandbox="" tabIndex={-1} srcDoc={html} />
    </div>
  );
}

const NOUN: Record<Kind, string> = { document: "document", template: "template", design: "design system" };

export function AgentsPanel({
  docId,
  kind,
  version,
  linkKey,
  canEdit,
  editBlocked,
  onEdit,
  onClose,
}: {
  docId: string;
  kind: Kind;
  /** The version on screen, which the file is read from again when it changes. */
  version: string;
  linkKey?: string;
  /** Its editors add or edit them; everyone else reads them. */
  canEdit: boolean;
  /** Why an editor cannot change them just now, said on the button. */
  editBlocked?: string;
  onEdit: () => void;
  onClose: () => void;
}) {
  const file = useAgentsFile(docId, linkKey, version);
  return (
    <Modal
      title="Instructions for agents"
      wide
      onClose={onClose}
      footer={
        canEdit && file ? (
          <button type="button" className="btn btn-primary" disabled={Boolean(editBlocked)} title={editBlocked} onClick={onEdit}>
            {file.exists ? "Edit" : "Add instructions for agents"}
          </button>
        ) : undefined
      }
    >
      {file === undefined ? (
        <span className="skeleton agents-skeleton" aria-hidden="true" />
      ) : file === null ? (
        <p>They couldn't be loaded. Try again in a moment.</p>
      ) : file.exists ? (
        <AgentsInstructions html={file.html} />
      ) : (
        <p className="field-hint">
          This {NOUN[kind]} has no instructions for agents.
          {canEdit ? " Add some to tell agents how to work with it." : ""}
        </p>
      )}
      {editBlocked && canEdit ? <p className="field-hint">{editBlocked}</p> : null}
    </Modal>
  );
}
