// SPDX-License-Identifier: Apache-2.0
// Adding people to a team: many addresses at once, typed or pasted (SPEC §18).

import { useId, useState } from "react";
import { Icon } from "../Icon";
import { MAX_TEAM_ADD, countPeople, parsePeople } from "../../teams";

const MAX_SUGGESTED = 4;

/** What is still being typed: the text after the last separator. */
const lastPart = (text: string) => text.split(/[,;\s]+/).pop() ?? "";

/**
 * One box for one address or fifty, because the list somebody has is already
 * written down somewhere: a calendar invitation, a chat, a spreadsheet column.
 *
 * What was typed stays until it has worked. A box emptied before the server
 * answered lost a pasted list to one bad address in it.
 */
export function PeopleBox({
  label = "Add people",
  already,
  suggestions,
  busy,
  submit = "Add",
  hint,
  optional = false,
  autoFocus,
  onAdd,
  onCancel,
}: {
  label?: string;
  /** In the team now, so not sent again. */
  already: readonly string[];
  /** People to offer as somebody types. */
  suggestions: readonly string[];
  busy: boolean;
  /** The button's first word: how many people follow it. */
  submit?: string;
  hint?: string;
  /** The button may be pressed with nobody typed. */
  optional?: boolean;
  autoFocus?: boolean;
  /** True once they are in, which empties the box. */
  onAdd: (emails: string[]) => Promise<boolean>;
  onCancel?: () => void;
}) {
  const id = useId();
  const [text, setText] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const { emails, bad } = parsePeople(text);
  const fresh = emails.filter((e) => !already.includes(e));

  const typing = lastPart(text).toLowerCase();
  const offered = typing
    ? suggestions.filter((e) => e.includes(typing) && !emails.includes(e) && !already.includes(e)).slice(0, MAX_SUGGESTED)
    : [];

  const send = async () => {
    if (busy) return;
    if (bad.length > 0) {
      setProblem(`${bad.map((b) => `“${b}”`).join(", ")} ${bad.length === 1 ? "isn’t an email address" : "aren’t email addresses"}. Fix or remove ${bad.length === 1 ? "it" : "them"}, then try again.`);
      return;
    }
    if (fresh.length > MAX_TEAM_ADD) {
      setProblem(`That’s ${fresh.length} people. Add up to ${MAX_TEAM_ADD} at a time.`);
      return;
    }
    if (fresh.length === 0 && !optional) {
      if (emails.length > 0) setProblem(emails.length === 1 ? `${emails[0]} is already in the team.` : "They’re all in the team already.");
      return;
    }
    setProblem(null);
    if (await onAdd(fresh)) setText("");
  };

  return (
    <div className="field people-box">
      <label className="field-label" htmlFor={id}>
        {label}
      </label>
      <textarea
        id={id}
        className="input people-box-input"
        rows={2}
        placeholder="ana@example.com, bo@example.com"
        value={text}
        disabled={busy}
        autoFocus={autoFocus}
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        aria-describedby={`${id}-hint`}
        aria-invalid={problem ? true : undefined}
        onChange={(e) => {
          setText(e.target.value);
          setProblem(null);
        }}
        onKeyDown={(e) => {
          // Enter sends, as in any one-line box; Shift+Enter still makes a line.
          if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault();
            void send();
          }
        }}
      />
      {offered.length > 0 ? (
        <div className="people-box-offers" role="group" aria-label="People on your documents">
          {offered.map((email) => (
            <button
              key={email}
              type="button"
              className="btn btn-sm btn-quiet"
              onClick={() => setText(`${text.slice(0, text.length - lastPart(text).length)}${email}, `)}
            >
              <Icon name="plus" size={13} /> {email}
            </button>
          ))}
        </div>
      ) : null}
      {problem ? (
        <p className="field-error" role="alert">
          {problem}
        </p>
      ) : null}
      <div className="people-box-foot">
        <span className="field-hint" id={`${id}-hint`}>
          {hint ?? `Paste up to ${MAX_TEAM_ADD} addresses. Each person gets an email, and can open what’s shared with the team right away.`}
        </span>
        {onCancel ? (
          <button type="button" className="btn" disabled={busy} onClick={onCancel}>
            Cancel
          </button>
        ) : null}
        <button type="button" className="btn btn-primary" disabled={busy || (!optional && text.trim() === "")} aria-busy={busy} onClick={() => void send()}>
          {fresh.length > 0 && bad.length === 0 ? `${submit}${optional ? " with" : ""} ${countPeople(fresh.length)}` : submit}
        </button>
      </div>
    </div>
  );
}
