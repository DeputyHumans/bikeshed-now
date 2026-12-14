// SPDX-License-Identifier: Apache-2.0
// A choice from a long list: a button that says what is chosen, then a box to search in and the list beneath it (SPEC §27).

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";

import { Icon } from "./Icon";

export interface SearchOption {
  value: string;
  label: string;
  /** Said after the label, quieter: what is particular about it. */
  note?: string;
}

/** The most rows drawn at once; the rest are found by typing. */
const DRAWN = 200;

/**
 * Open, the keyboard stays in the box and moves through the list as a combo
 * box does: the arrows, Home and End, Enter to choose, Escape to leave it as
 * it was, which closes nothing around it. It opens in place rather than over
 * the page, because a dialog scrolls and would cut a panel off.
 *
 * `action` is the list's last row, for what is not in it, and is always
 * there, whatever was typed; what was typed goes with it.
 */
export function SearchList({
  label,
  value,
  shown,
  options,
  onChoose,
  action,
  unlisted,
  busy = false,
  describedBy,
}: {
  label: string;
  value: string | null;
  /** What the button says is chosen. */
  shown: string;
  options: readonly SearchOption[];
  onChoose: (value: string) => void;
  action?: { label: (typed: string) => string; onChoose: (typed: string) => void };
  /** The list isn't all there: whatever is typed and not found is offered as it is. */
  unlisted?: (typed: string) => string;
  /** Still being read: said in the list's place. */
  busy?: boolean;
  describedBy?: string;
}) {
  const [typed, setTyped] = useState<string | null>(null);
  const [at, setAt] = useState(0);
  const id = useId();
  const button = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const whole = useRef<HTMLDivElement>(null);
  const back = useRef(false);
  const pressing = useRef(false);
  const left = useRef(false);
  const open = typed !== null;

  useEffect(() => {
    if (open || !back.current) return;
    back.current = false;
    button.current?.focus();
  }, [open]);

  useEffect(() => {
    // Closing moves what is below up by the list's height. A press beside the list takes the focus as it goes down, so closing
    // then would put the button pressed somewhere else by the time it comes up, and nothing would be clicked.
    if (!open) return;
    pressing.current = false;
    left.current = false;
    const down = () => {
      pressing.current = true;
    };
    const up = () => {
      pressing.current = false;
      // After the click, which follows at once.
      if (left.current) setTimeout(() => setTyped(null));
    };
    document.addEventListener("mousedown", down, true);
    document.addEventListener("mouseup", up, true);
    return () => {
      document.removeEventListener("mousedown", down, true);
      document.removeEventListener("mouseup", up, true);
    };
  }, [open]);

  useEffect(() => {
    // It opens in place, so near the foot of a dialog its rows would open below what is shown.
    if (open) whole.current?.scrollIntoView?.({ block: "nearest" });
  }, [open, busy]);

  useEffect(() => {
    if (open) list.current?.querySelector('[data-active="true"]')?.scrollIntoView?.({ block: "nearest" });
  }, [open, at, typed]);

  const query = (typed ?? "").trim();
  const words = query.toLowerCase();
  const matches = words === "" ? options : options.filter((o) => o.label.toLowerCase().includes(words) || o.value.toLowerCase().includes(words));
  const rows: { key: string; text: string; note?: string; selected: boolean; choose: () => void; action?: true }[] = matches
    .slice(0, DRAWN)
    .map((o) => ({ key: `o:${o.value}`, text: o.label, note: o.note, selected: o.value === value, choose: () => onChoose(o.value) }));
  if (unlisted && query !== "" && !options.some((o) => o.value === query)) rows.push({ key: "unlisted", text: unlisted(query), selected: false, choose: () => onChoose(query) });
  if (action) rows.push({ key: "action", text: action.label(query), selected: false, choose: () => action.onChoose(query), action: true });
  const active = Math.min(at, rows.length - 1);

  const show = () => {
    setTyped("");
    setAt(Math.max(0, Math.min(options.findIndex((o) => o.value === value), DRAWN - 1)));
  };
  const close = () => {
    back.current = true;
    setTyped(null);
  };
  const choose = (row: (typeof rows)[number] | undefined) => {
    if (!row) return;
    close();
    row.choose();
  };
  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    const to = { ArrowDown: active + 1, ArrowUp: active - 1, Home: 0, End: rows.length - 1 }[e.key];
    if (to !== undefined) {
      e.preventDefault();
      setAt(Math.max(0, Math.min(to, rows.length - 1)));
    } else if (e.key === "Enter") {
      e.preventDefault();
      choose(rows[active]);
    } else if (e.key === "Escape") {
      // The list's own Escape: the dialog around it stays open.
      e.preventDefault();
      e.stopPropagation();
      close();
    }
  };

  if (!open) {
    return (
      <button ref={button} type="button" className="select search-list-button" aria-haspopup="listbox" aria-expanded={false} aria-label={`${label}: ${shown}`} aria-describedby={describedBy} onClick={show}>
        <span>{shown}</span>
        <Icon name="chevron" size={14} />
      </button>
    );
  }
  return (
    <div
      ref={whole}
      className="search-list"
      onBlur={(e) => {
        // Gone elsewhere in the window: closed, with what was chosen kept, and the focus left where it went.
        if (e.currentTarget.contains(e.relatedTarget)) return;
        // A select opens as it is pressed, and its menu may keep the release to itself.
        if (pressing.current && !(e.relatedTarget instanceof HTMLSelectElement)) left.current = true;
        else setTyped(null);
      }}
    >
      <input
        className="input"
        role="combobox"
        aria-label={label}
        aria-expanded
        aria-controls={`${id}-list`}
        aria-autocomplete="list"
        aria-activedescendant={rows.length > 0 ? `${id}-${active}` : undefined}
        placeholder={shown}
        autoFocus
        autoComplete="off"
        spellCheck={false}
        value={typed ?? ""}
        onChange={(e) => {
          setTyped(e.target.value);
          setAt(0);
        }}
        onKeyDown={onKeyDown}
      />
      <ul ref={list} id={`${id}-list`} role="listbox" aria-label={label} className="folder-tree search-list-rows">
        {rows.map((row, i) => (
          <li
            key={row.key}
            id={`${id}-${i}`}
            role="option"
            aria-selected={row.selected}
            data-active={i === active}
            className={row.action ? "folder-link search-list-action" : "folder-link"}
            // The press would take the focus from the box, which closes the list before the click lands.
            onPointerDown={(e) => e.preventDefault()}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => choose(row)}
          >
            {row.action ? <Icon name="plus" size={14} /> : null}
            <span className="search-list-text">{row.text}</span>
            {row.note ? <span className="share-sub">{row.note}</span> : null}
            {row.selected ? <Icon name="check" size={14} /> : null}
          </li>
        ))}
      </ul>
      <p className="field-hint" role="status">
        {busy ? "Reading GitHub…" : words !== "" && matches.length === 0 ? "Nothing here has that name." : matches.length > DRAWN ? `${DRAWN} of ${matches.length} shown. Type to find the rest.` : ""}
      </p>
    </div>
  );
}
