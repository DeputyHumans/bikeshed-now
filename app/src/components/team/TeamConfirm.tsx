// SPDX-License-Identifier: Apache-2.0
// The question before a change to a team that takes something away (SPEC §18).

import { useState, type ReactNode } from "react";
import { Modal } from "../Modal";
import { useToast } from "../Toast";

/**
 * Asked before, not undone after: taking somebody out closes what they had at
 * once, and putting them back would email them again and lose that they were an
 * admin. The body says what goes, which is the part nobody can see from here.
 */
export function TeamConfirm({
  title,
  children,
  action,
  danger = true,
  disabled = false,
  run,
  onClose,
}: {
  title: string;
  children: ReactNode;
  action: string;
  danger?: boolean;
  disabled?: boolean;
  run: () => Promise<unknown>;
  onClose: () => void;
}) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const go = async () => {
    setBusy(true);
    try {
      await run();
      onClose();
    } catch (e) {
      // It stays open, so the same press is there to try again.
      toast.error((e as Error).message);
      setBusy(false);
    }
  };
  return (
    <Modal
      title={title}
      onClose={onClose}
      footer={
        <>
          <span className="spacer" />
          <button type="button" className="btn" disabled={busy} onClick={onClose}>
            Cancel
          </button>
          <button type="button" className={danger ? "btn btn-danger" : "btn btn-primary"} disabled={busy || disabled} aria-busy={busy} onClick={() => void go()}>
            {action}
          </button>
        </>
      }
    >
      {children}
    </Modal>
  );
}
