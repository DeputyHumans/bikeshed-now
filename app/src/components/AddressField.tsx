// SPDX-License-Identifier: Apache-2.0
// An address as it is typed: the host and /d/ before it, a check once typing pauses, and what the check said, in words (SPEC §13, ADR 0048).

import { useCallback, useEffect, useState } from "react";
import { ADDRESS_RULE, addressFree, addressWords, checkAddress, isOverBudget, isValidAddress, type AddressCheck } from "../address";

/** How long typing pauses before an address is checked. */
export const CHECK_DELAY_MS = 300;

/** What is known about the address in the field. */
export type CheckState =
  /** The address it has now: nothing to check. */
  | { kind: "same" }
  /** Not how an address is written: said without asking. */
  | { kind: "invalid" }
  | { kind: "checking" }
  | { kind: "answered"; check: AddressCheck }
  /** The account has used its checks for the day. */
  | { kind: "over" }
  | { kind: "failed" };

export interface AddressStatus {
  state: CheckState;
  /** It may be saved: its own now, or checked and free or one of its own. */
  ok: boolean;
  words: string | null;
  tone: "ok" | "bad" | "wait" | null;
  /** A free address close to a taken or reserved one, from the check. */
  suggestion: string | null;
  /** What a save learned about a candidate, which outranks an earlier check. */
  settle: (candidate: string, check: AddressCheck) => void;
}

/**
 * Checks `candidate` against `POST /address` once typing has paused, and
 * only what could be saved: not the address it has now, not one that breaks
 * the rule, not its own id. Every check counts against the account's day, so
 * once that is used up nothing more is asked in this dialog.
 */
export function useAddressCheck(
  candidate: string,
  { id, current, enabled = true }: { id?: string; current?: string; enabled?: boolean } = {},
): AddressStatus {
  const [answer, setAnswer] = useState<{ for: string; state: CheckState } | null>(null);
  const [over, setOver] = useState(false);
  const local: CheckState | null =
    !enabled || candidate === current
      ? { kind: "same" }
      : !isValidAddress(candidate)
        ? { kind: "invalid" }
        : id && candidate === id
          ? { kind: "answered", check: { status: "yours" } }
          : over
            ? { kind: "over" }
            : null;
  const asks = local === null;

  useEffect(() => {
    if (!asks) return;
    let live = true;
    const timer = setTimeout(() => {
      checkAddress(candidate, id).then(
        (check) => {
          if (live) setAnswer({ for: candidate, state: { kind: "answered", check } });
        },
        (error) => {
          if (!live) return;
          if (isOverBudget(error)) setOver(true);
          else setAnswer({ for: candidate, state: { kind: "failed" } });
        },
      );
    }, CHECK_DELAY_MS);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [asks, candidate, id]);

  const settle = useCallback((asked: string, check: AddressCheck) => setAnswer({ for: asked, state: { kind: "answered", check } }), []);

  const state: CheckState = local ?? (answer?.for === candidate ? answer.state : { kind: "checking" });
  switch (state.kind) {
    case "same":
      return { state, ok: true, words: null, tone: null, suggestion: null, settle };
    case "invalid":
      return { state, ok: false, words: ADDRESS_RULE, tone: "bad", suggestion: null, settle };
    case "checking":
      return { state, ok: false, words: "Checking…", tone: "wait", suggestion: null, settle };
    case "over":
      return { state, ok: false, words: "Today's address checks are used up. Try again tomorrow.", tone: "bad", suggestion: null, settle };
    case "failed":
      return { state, ok: false, words: "Couldn't check it just now.", tone: "bad", suggestion: null, settle };
    case "answered": {
      const free = addressFree(state.check);
      const offered = state.check.suggestion;
      return {
        state,
        ok: free,
        words: addressWords(state.check),
        tone: free ? "ok" : "bad",
        suggestion: !free && offered && offered !== candidate && isValidAddress(offered) ? offered : null,
        settle,
      };
    }
  }
}

/** The field: `host/d/` and the address, with what is known about it beneath. */
export function AddressField({
  id,
  value,
  status,
  onChange,
}: {
  id: string;
  value: string;
  status: AddressStatus;
  onChange: (value: string) => void;
}) {
  return (
    <>
      <div className="address-field">
        <span className="address-prefix" aria-hidden="true">
          {window.location.host}/d/
        </span>
        <input
          id={id}
          className="input mono"
          value={value}
          maxLength={60}
          spellCheck={false}
          autoCapitalize="none"
          autoComplete="off"
          autoCorrect="off"
          aria-invalid={status.tone === "bad" ? true : undefined}
          aria-describedby={`${id}-status`}
          onChange={(event) => onChange(event.target.value)}
        />
      </div>
      {/* Always in the page, so a screen reader hears each new status. */}
      <span id={`${id}-status`} className="address-status" data-tone={status.tone ?? undefined} aria-live="polite">
        {status.words}
        {status.suggestion ? (
          <>
            {" "}
            <button type="button" className="btn btn-quiet btn-sm" onClick={() => onChange(status.suggestion as string)}>
              Use {status.suggestion}
            </button>
          </>
        ) : null}
      </span>
    </>
  );
}
