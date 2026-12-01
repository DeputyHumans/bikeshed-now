// SPDX-License-Identifier: Apache-2.0
// Forking from the viewer, and where the document came from (SPEC §21).

import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import type { ForkChoice } from "../components/ForkDialog";
import { forkDoc, getLineage, type Lineage } from "../forks";

/** The query parameter that carries "fork this" across a sign-in. */
export const FORK_INTENT = "fork";

/**
 * Fork asks first: `fork` opens the dialog (components/ForkDialog.tsx), and
 * `confirm` makes the fork it asked for, with its title and folder, and opens
 * it. However often `confirm` is called while one is on its way, one fork is
 * made.
 *
 * A signed-out reader is sent to sign in with the intent IN THE URL, and the
 * viewer opens the dialog when they come back. The URL, not component state,
 * because signing in leaves this page: state would be gone, and the reader
 * would land in the workspace wondering where their fork went. It opens once,
 * and only after the document has been resolved AS this account — on an
 * unlisted document, that is what records the link grant the server checks
 * when the fork is made. The parameter is removed first, so a reload does not
 * ask again.
 */
export function useFork(
  docId: string,
  opts: {
    /** The version on screen, when it is not the current one. */
    versionId?: string;
    linkKey: string;
    uid: string | null;
    resolvedFor: string | null;
  },
): {
  fork: () => void;
  /** The dialog is open. */
  asking: boolean;
  cancel: () => void;
  confirm: (choice: ForkChoice) => Promise<void>;
  forking: boolean;
} {
  const { versionId, linkKey, uid, resolvedFor } = opts;
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [asking, setAsking] = useState(false);
  const [forking, setForking] = useState(false);
  const inFlight = useRef<Promise<void> | null>(null);

  const confirm = useCallback(
    (choice: ForkChoice): Promise<void> => {
      if (inFlight.current) return inFlight.current;
      setForking(true);
      const made = forkDoc(docId, {
        ...(versionId ? { versionId } : {}),
        ...(linkKey ? { linkKey } : {}),
        title: choice.title,
        folderId: choice.folderId,
        ...(choice.address ? { address: choice.address } : {}),
      })
        .then((fork) => {
          setAsking(false);
          navigate(`/d/${fork.docId}`);
        })
        .finally(() => {
          inFlight.current = null;
          setForking(false);
        });
      inFlight.current = made;
      return made;
    },
    [docId, versionId, linkKey, navigate],
  );

  const fork = useCallback(() => {
    if (uid) {
      setAsking(true);
      return;
    }
    const back = new URLSearchParams();
    if (linkKey) back.set("k", linkKey);
    back.set(FORK_INTENT, "1");
    const path = `/d/${docId}${versionId ? `/${versionId}` : ""}?${back.toString()}`;
    navigate(`/signup?next=${encodeURIComponent(path)}`);
  }, [uid, docId, versionId, linkKey, navigate]);

  const cancel = useCallback(() => setAsking(false), []);

  const intent = params.get(FORK_INTENT) === "1";
  useEffect(() => {
    if (!intent || !uid || resolvedFor !== uid) return;
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        next.delete(FORK_INTENT);
        return next;
      },
      { replace: true },
    );
    setAsking(true);
  }, [intent, uid, resolvedFor, setParams]);

  return { fork, asking, cancel, confirm, forking };
}

/**
 * Where this document came from, as far as this reader may see, and — for its
 * owner — its forks.
 *
 * Asked for on its own only for a fork (`auto`), so a document that is not one
 * costs no extra request. `refresh` asks regardless, for the panel, which is
 * where an owner's inventory is wanted and the only place it is shown.
 */
export function useLineage(
  docId: string,
  opts: {
    linkKey: string;
    /**
     * Signed in AND resolved as that account. Lineage is per caller, and on an
     * unlisted document the account's link grant is what the server checks.
     */
    ready: boolean;
    auto: boolean;
  },
): { lineage: Lineage | null; failed: boolean; refresh: () => void } {
  const { linkKey, ready, auto } = opts;
  const [lineage, setLineage] = useState<Lineage | null>(null);
  const [failed, setFailed] = useState(false);
  // A late answer for a document the reader has already left must not land.
  const latest = useRef(0);

  const refresh = useCallback(() => {
    if (!ready) return;
    const ask = ++latest.current;
    setFailed(false);
    getLineage(docId, linkKey || undefined).then(
      (answer) => {
        if (ask === latest.current) setLineage(answer);
      },
      () => {
        if (ask === latest.current) setFailed(true);
      },
    );
  }, [docId, linkKey, ready]);

  useEffect(() => {
    setLineage(null);
    if (auto) refresh();
  }, [auto, refresh]);

  return { lineage, failed, refresh };
}
