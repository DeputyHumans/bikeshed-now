// SPDX-License-Identifier: Apache-2.0
// What a reader asked for before signing up, carried across it in the address and done once they are back (SPEC §25, §26).

import { useEffect, useRef } from "react";
import type { SetURLSearchParams } from "react-router-dom";

/**
 * Where a signed-out reader goes to sign up, and the address that brings them
 * back to this document asking for `intent` (`use`, `use-design`), with the
 * link key that opened it, as Fork's sign-in does.
 */
export function signUpFor(docId: string, intent: string, linkKey?: string): string {
  const back = new URLSearchParams();
  if (linkKey) back.set("k", linkKey);
  back.set(intent, "1");
  return `/signup?next=${encodeURIComponent(`/d/${docId}?${back.toString()}`)}`;
}

/**
 * Each intent the address carries as `name=1`, done once `ready` (the
 * document resolved as this account), and taken out of the address first, so
 * a reload does none of them twice. Each is its own parameter: the template's
 * `use` never opens the design system's dialog, nor the other way round.
 */
export function useIntents(params: URLSearchParams, setParams: SetURLSearchParams, ready: boolean, handlers: Record<string, () => void>): void {
  const latest = useRef(handlers);
  latest.current = handlers;
  const asked = Object.keys(handlers)
    .filter((name) => params.get(name) === "1")
    .join("\u0000");
  useEffect(() => {
    if (!asked || !ready) return;
    const names = asked.split("\u0000");
    setParams(
      (current) => {
        const next = new URLSearchParams(current);
        for (const name of names) next.delete(name);
        return next;
      },
      { replace: true },
    );
    for (const name of names) latest.current[name]?.();
  }, [asked, ready, setParams]);
}
