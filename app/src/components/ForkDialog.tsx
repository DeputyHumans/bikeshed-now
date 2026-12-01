// SPDX-License-Identifier: Apache-2.0
// Fork asks first: the copy's title, its address and the folder it goes in, before it is made (SPEC §21, ADR 0048).

import { useEffect, useId, useMemo, useRef, useState, type FormEvent } from "react";
import { useAuth } from "../auth";
import { isTaken, suggestAddress } from "../address";
import { audienceOf } from "../templates";
import { AddressField, useAddressCheck } from "./AddressField";
import { breadcrumbFor } from "../workspace/tree";
import { kindOf, SPACE, type Kind } from "../workspace/spaces";
import { FolderPicker, withMade, type MadeFolder } from "./FolderPicker";
import { builtInFolders, NO_PLATFORM } from "../workspace/platform";
import { Modal } from "./Modal";
import { TITLE_LIMIT, titleProblem } from "./RenameDialog";
import type { FolderMeta } from "../types";

/** What a fork asks for before it is made. */
export interface ForkChoice {
  title: string;
  /** A folder of the copy's own space, or null for the space's root. */
  folderId: string | null;
  /** The address it is born at; absent, the server makes one from the title. */
  address?: string;
}

/**
 * The title a fork starts with: the original's, said to be a copy, so the
 * two are told apart in every list from the start. Shortened first where the
 * original's is already near the limit, so the field never opens refused.
 */
export function forkTitle(original: string, kind: Kind): string {
  const suffix = kind === "template" ? " (copy)" : " (fork)";
  const base = original.trim() || "Untitled";
  return `${base.slice(0, TITLE_LIMIT - suffix.length).trimEnd()}${suffix}`;
}

/**
 * A copy is what it copies, so it is filed in its original's space: a
 * document's fork in Documents, a template's copy in Templates (SPEC §26).
 * Its address follows its title until it is typed, and is checked as typing
 * pauses: the fork is born there, or is not made, so a taken one never turns
 * into one with a suffix nobody chose. `onFork` makes it; a refusal is said
 * here, in the server's words, and the dialog stays open with what was chosen.
 */
export function ForkDialog({
  title,
  kind,
  folders,
  fromFolderId = null,
  onFork,
  onClose,
}: {
  /** The original's title. */
  title: string;
  /** The original's space, and so the copy's. */
  kind: Kind;
  folders: readonly FolderMeta[];
  /** Where it goes unless the person chooses: the folder they are looking at, when it is of this space. */
  fromFolderId?: string | null;
  onFork: (choice: ForkChoice) => Promise<unknown>;
  onClose: () => void;
}) {
  const { emailLower } = useAuth();
  const me = emailLower ?? "";
  const formId = useId();
  const titleId = useId();
  const addressId = useId();
  const field = useRef<HTMLInputElement | null>(null);
  // Folders made from Put in, named and placed here until the folder list holds them.
  const [made, setMade] = useState<MadeFolder[]>([]);
  // The original's space, and never Built in: a copy is its maker's, and Built in is everyone's to read (SPEC §26).
  const spaceFolders = useMemo(() => {
    const builtIn = builtInFolders(folders, NO_PLATFORM);
    return withMade(folders.filter((f) => kindOf(f) === kind && !builtIn.has(f.folderId)), made, kind, me);
  }, [folders, kind, made, me]);
  const [value, setValue] = useState(() => forkTitle(title, kind));
  const [address, setAddress] = useState(() => suggestAddress(forkTitle(title, kind)));
  const [typed, setTyped] = useState(false);
  const check = useAddressCheck(address);
  const [folderId, setFolderId] = useState<string | null>(
    fromFolderId && spaceFolders.some((f) => f.folderId === fromFolderId) ? fromFolderId : null,
  );
  const [picking, setPicking] = useState(false);
  const [busy, setBusy] = useState(false);
  const sending = useRef(false);
  const [refused, setRefused] = useState<string | null>(null);

  const problem = titleProblem(value);
  const folder = folderId ? spaceFolders.find((f) => f.folderId === folderId) : undefined;
  const place = [SPACE[kind].name, ...breadcrumbFor(folderId, spaceFolders).map((f) => f.name)].join(" ▸ ");
  const who = audienceOf(folder, me);
  const action = kind === "template" ? "Copy" : "Fork";

  // After the dialog's own focus: the title is what most people change.
  useEffect(() => {
    field.current?.focus();
    field.current?.select();
  }, []);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (sending.current || problem || !check.ok) return;
    sending.current = true;
    setBusy(true);
    setRefused(null);
    try {
      await onFork({ title: value.trim(), folderId, address });
    } catch (e) {
      // Taken since it was checked, and nothing was made: said where the check is said.
      if (isTaken(e)) check.settle(address, { status: "taken" });
      else setRefused((e as Error).message);
      setBusy(false);
    } finally {
      sending.current = false;
    }
  };

  return (
    <Modal
      title={`${action} “${title}”`}
      onClose={onClose}
      footer={
        <>
          <span className="spacer" />
          <button type="button" className="btn" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" form={formId} className="btn btn-primary" disabled={busy || problem !== null || !check.ok} aria-busy={busy}>
            {action}
          </button>
        </>
      }
    >
      <form id={formId} onSubmit={(event) => void submit(event)} noValidate>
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
            aria-describedby={problem ? `${titleId}-note` : undefined}
            onChange={(event) => {
              setValue(event.target.value);
              setRefused(null);
              if (!typed) setAddress(suggestAddress(event.target.value));
            }}
          />
          {problem ? (
            <span id={`${titleId}-note`} className="field-error">
              {problem}
            </span>
          ) : null}
        </div>

        <div className="field">
          <label className="field-label" htmlFor={addressId}>
            Address
          </label>
          <AddressField
            id={addressId}
            value={address}
            status={check}
            onChange={(next) => {
              setAddress(next);
              setTyped(true);
              setRefused(null);
            }}
          />
        </div>

        <div className="field">
          <span className="field-label" id={`${formId}-put-in`}>
            Put in
          </span>
          <button
            type="button"
            className="btn fork-put-in"
            aria-labelledby={`${formId}-put-in ${formId}-place`}
            aria-expanded={picking}
            onClick={() => setPicking((v) => !v)}
          >
            <span id={`${formId}-place`}>{place}</span>
          </button>
          {picking ? (
            <FolderPicker
              space={kind}
              folders={spaceFolders}
              value={folderId}
              label="Put in"
              allowCreate
              onChange={(next, created) => {
                if (created) setMade((list) => [...list, created]);
                setFolderId(next);
                setPicking(false);
              }}
            />
          ) : null}
          {/* A fork is published as it is made, so who reads it is said now. */}
          <span className="field-hint">{`${who.charAt(0).toUpperCase()}${who.slice(1)} will be able to read it.`}</span>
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
