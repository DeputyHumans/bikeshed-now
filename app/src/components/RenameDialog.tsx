// SPDX-License-Identifier: Apache-2.0
// Renaming a document, its title and, for its owner, its address: one dialog for the viewer, the explorer and the workspace, refused in the server's words (SPEC §13, ADR 0048).

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { renameItem } from "../folders";
import { changeAddress, isTaken, listAddresses, OWNER_ONLY, retireAddress, suggestAddress, type AddressBook } from "../address";
import { AddressField, useAddressCheck } from "./AddressField";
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
 * and Save waits until nothing is and something has changed.
 *
 * The title is the workspace's name for the document: the lists, the tab, the
 * public projection. Who may rename is decided where the dialog is offered
 * (`offersRename`); the server decides again, and a refusal is said here, in
 * its words, with the title still as typed.
 *
 * The address is its owner's alone, and never a built-in's. A new title
 * offers the address it suggests, until the owner types one; nothing moves
 * unless they take it, since a title is fixed far more often than a link is
 * worth changing, and a document has only ten addresses in its life. The
 * check says whether an address is free as typing pauses, and Save waits for
 * that. Every address it had keeps reaching it, listed with Retire for each,
 * and its id always does. Saving moves the address first, the one change that
 * can be refused for being taken, so a refusal leaves the title as it was too.
 */
export function RenameDialog({
  docId,
  title,
  address,
  owner = false,
  builtIn = false,
  onClose,
  onRenamed,
  onAddress,
}: {
  docId: string;
  title: string;
  /** Its address now; absent means its id. */
  address?: string;
  /** The person renaming owns it: only they may change the address. */
  owner?: boolean;
  /** Filed in Built in, which keeps its catalogue's addresses. */
  builtIn?: boolean;
  onClose: () => void;
  /** After the server has taken it. A member's own record follows by itself; this is for anything that does not. */
  onRenamed?: (title: string) => void;
  /** After the server has moved it: where the viewer's bar goes. */
  onAddress?: (address: string) => void;
}) {
  const formId = useId();
  const titleId = useId();
  const addressId = useId();
  const aliasesId = useId();
  const field = useRef<HTMLInputElement | null>(null);
  const [value, setValue] = useState(title);
  const [busy, setBusy] = useState(false);
  const sending = useRef(false);
  const [refused, setRefused] = useState<string | null>(null);

  const movable = owner && !builtIn;
  // Its address now, which a save moves.
  const [current, setCurrent] = useState(address || docId);
  const [target, setTarget] = useState(address || docId);
  const [typed, setTyped] = useState(false);
  const [addressRefused, setAddressRefused] = useState<string | null>(null);
  const check = useAddressCheck(target, { id: docId, current, enabled: movable });
  const [book, setBook] = useState<AddressBook | null>(null);
  const [bookFailed, setBookFailed] = useState(false);
  const [retiring, setRetiring] = useState<string | null>(null);
  const [retireRefused, setRetireRefused] = useState<string | null>(null);

  const next = value.trim();
  const problem = titleProblem(value);
  const titleChanged = next !== title.trim();
  const addressChanged = movable && target !== current;
  const ready = problem === null && (titleChanged || addressChanged) && (!addressChanged || check.ok);

  // After the dialog's own focus, which goes to its first control: renaming
  // starts in the field, with the old title ready to be typed over.
  useEffect(() => {
    field.current?.focus();
    field.current?.select();
  }, []);

  // Its old addresses, for the owner to see and retire. Asking costs no check.
  useEffect(() => {
    if (!movable) return;
    let live = true;
    listAddresses(docId).then(
      (answer) => {
        if (live) setBook(answer);
      },
      () => {
        if (live) setBookFailed(true);
      },
    );
    return () => {
      live = false;
    };
  }, [movable, docId]);

  const retitle = (raw: string) => {
    setValue(raw);
    setRefused(null);
  };

  const readdress = (raw: string, byHand = true) => {
    setTarget(raw);
    if (byHand) setTyped(true);
    setAddressRefused(null);
  };

  // The address a new title suggests, offered until the owner types one of
  // their own. Offered, not put in the field: a new title alone moves nothing.
  const fromTitle = movable && !typed && titleChanged && problem === null ? suggestAddress(next) : null;
  const offered = fromTitle && fromTitle !== target && fromTitle !== current ? fromTitle : null;

  const retire = async (old: string) => {
    if (retiring) return;
    setRetiring(old);
    setRetireRefused(null);
    try {
      setBook(await retireAddress(docId, old));
    } catch (e) {
      setRetireRefused((e as Error).message);
    } finally {
      setRetiring(null);
    }
  };

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (sending.current || !ready) return;
    sending.current = true;
    setBusy(true);
    setRefused(null);
    setAddressRefused(null);
    try {
      if (addressChanged) {
        try {
          const moved = await changeAddress(docId, target);
          setBook(moved);
          setCurrent(moved.address);
          setTarget(moved.address);
          onAddress?.(moved.address);
        } catch (e) {
          // Taken since it was checked: said where the check is said.
          if (isTaken(e)) check.settle(target, { status: "taken" });
          else setAddressRefused((e as Error).message);
          setBusy(false);
          return;
        }
      }
      if (titleChanged) {
        try {
          await renameItem("doc", docId, next);
        } catch (e) {
          setRefused((e as Error).message);
          setBusy(false);
          return;
        }
        onRenamed?.(next);
      }
      onClose();
    } finally {
      sending.current = false;
    }
  };

  const aliases = book?.aliases ?? [];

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
          <button type="submit" form={formId} className="btn btn-primary" disabled={busy || !ready} aria-busy={busy}>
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
            onChange={(event) => retitle(event.target.value)}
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

        {movable ? (
          <div className="field">
            <label className="field-label" htmlFor={addressId}>
              Address
            </label>
            <AddressField id={addressId} value={target} status={check} onChange={readdress} />
            {addressRefused ? (
              <span className="field-error" role="alert">
                {addressRefused}
              </span>
            ) : null}
            {offered || target !== current ? (
              <span className="address-actions">
                {offered ? (
                  <button type="button" className="btn btn-quiet btn-sm" onClick={() => readdress(offered, false)}>
                    Use {offered}
                  </button>
                ) : null}
                {target !== current ? (
                  <button type="button" className="btn btn-quiet btn-sm" onClick={() => readdress(current, false)}>
                    Keep {current}
                  </button>
                ) : null}
              </span>
            ) : null}
            {target !== docId ? (
              <span className="field-hint">
                {`Old links keep working. Its first address, ${docId}, can still be seen by anyone who inspects the page.`}
              </span>
            ) : current !== docId ? (
              <span className="field-hint">Old links keep working.</span>
            ) : null}
          </div>
        ) : (
          <div className="field">
            <span className="field-label">Address</span>
            <span className="address-readonly mono">
              {window.location.host}/d/{current}
            </span>
            <span className="field-hint">{builtIn ? "A built-in keeps its catalogue address." : OWNER_ONLY}</span>
          </div>
        )}

        {movable && aliases.length > 0 ? (
          <section className="address-aliases" aria-labelledby={aliasesId}>
            <h3 id={aliasesId} className="field-label">
              Old addresses keep reaching it
            </h3>
            <ul>
              {aliases.map((alias) => (
                <li key={alias.address}>
                  <span className="mono">{alias.address}</span>
                  {alias.retired ? (
                    <span className="field-hint">Retired</span>
                  ) : (
                    <button
                      type="button"
                      className="btn btn-quiet btn-sm"
                      aria-label={`Retire ${alias.address}`}
                      disabled={retiring !== null}
                      aria-busy={retiring === alias.address}
                      onClick={() => void retire(alias.address)}
                    >
                      Retire
                    </button>
                  )}
                </li>
              ))}
            </ul>
            <p className="field-hint">A retired address stops reaching it, and stays its own so nobody else can take it.</p>
            {retireRefused ? (
              <p className="field-error" role="alert">
                {retireRefused}
              </p>
            ) : null}
          </section>
        ) : null}
        {movable && bookFailed ? <p className="field-hint">Its old addresses couldn't be listed just now.</p> : null}
      </form>
    </Modal>
  );
}
