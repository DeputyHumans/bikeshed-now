// SPDX-License-Identifier: Apache-2.0
// Renaming a document: one dialog for the viewer, the explorer and the workspace, refused in the server's words (SPEC §13).

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { renameItem } from "../folders";
import { Modal } from "./Modal";

/** The longest title a document may have, as the server holds it (functions/src/lib/rename.ts TITLE_LIMIT, lib/fork.ts). */
export const TITLE_LIMIT = 200;

/** What is wrong with a title as typed, in words, or null when nothing is. The server checks the same, trimmed. */
export function titleProblem(raw: string): string | null {
  const title = raw.trim();
  if (!title) return "Give it a title.";
  if (title.length > TITLE_LIMIT) return `A title can be up to ${TITLE_LIMIT} characters. This one has ${title.length}.`;
  return null;
}

/**
 * One form and one Save. Each field says what is wrong with it under itself,
 * and Save waits until nothing is and something has changed. The title is the
 * only field today; the address, when it can change, is a section of its own
 * below it in the same form.
 *
 * The title is the workspace's name for the document: the lists, the tab, the
 * public projection. Its address is not touched, so every link already sent
 * keeps working. Who may rename is decided where the dialog is offered
 * (`offersRename`); the server decides again, and a refusal is said here, in
 * its words, with the title still as typed.
 */
export function RenameDialog({
  docId,
  title,
  onClose,
  onRenamed,
}: {
  docId: string;
  title: string;
  onClose: () => void;
  /** After the server has taken it. A member's own record follows by itself; this is for anything that does not. */
  onRenamed?: (title: string) => void;
}) {
  const formId = useId();
  const titleId = useId();
  const field = useRef<HTMLInputElement | null>(null);
  const [value, setValue] = useState(title);
  const [busy, setBusy] = useState(false);
  const sending = useRef(false);
  const [refused, setRefused] = useState<string | null>(null);

  const next = value.trim();
  const problem = titleProblem(value);
  const changed = next !== title.trim();

  // After the dialog's own focus, which goes to its first control: renaming
  // starts in the field, with the old title ready to be typed over.
  useEffect(() => {
    field.current?.focus();
    field.current?.select();
  }, []);

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (sending.current || problem || !changed) return;
    sending.current = true;
    setBusy(true);
    setRefused(null);
    try {
      await renameItem("doc", docId, next);
      onRenamed?.(next);
      onClose();
    } catch (e) {
      setRefused((e as Error).message);
      setBusy(false);
    } finally {
      sending.current = false;
    }
  };

  return (
    <Modal
      title="Rename"
      onClose={onClose}
      footer={
        <>
          <span className="spacer" />
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" form={formId} className="btn btn-primary" disabled={busy || problem !== null || !changed} aria-busy={busy}>
            Save
          </button>
        </>
      }
    >
      <form id={formId} className="rename-form" onSubmit={(event) => void save(event)} noValidate>
        <div className="field">
          <label className="field-label" htmlFor={titleId}>
            Title
          </label>
          <input
            ref={field}
            id={titleId}
            className="input"
            value={value}
            aria-invalid={problem ? true : undefined}
            aria-describedby={`${titleId}-note`}
            onChange={(event) => {
              setValue(event.target.value);
              setRefused(null);
            }}
          />
          {problem ? (
            <span id={`${titleId}-note`} className="field-error">
              {problem}
            </span>
          ) : (
            <span id={`${titleId}-note`} className="field-hint">
              Links to it keep working.
            </span>
          )}
        </div>
        {refused ? (
          <p className="field-error" role="alert">
            {refused}
          </p>
        ) : null}
      </form>
    </Modal>
  );
}
