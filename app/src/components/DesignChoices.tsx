// SPDX-License-Identifier: Apache-2.0
// The design systems a person may choose from, grouped the same way wherever one is chosen (SPEC §25).

import type { Catalogue, DesignRef } from "../templates";

/**
 * One list for the Use panel, Design… and a folder's design: the folder's
 * design first, then the person's own, those shared with them, the built-ins,
 * and choosing none last where none is possible. A design listed twice, as a
 * folder's and as one's own, is listed once, first.
 */
export function DesignChoices({
  catalogue,
  value,
  onChoose,
  folder = null,
  noneLabel,
}: {
  catalogue: Catalogue | null;
  /** The one chosen; undefined while none has been. */
  value: DesignRef | null | undefined;
  onChoose: (design: DesignRef | null) => void;
  /** The design the folder in question carries or inherits. */
  folder?: DesignRef | null;
  /** Offered last where wearing none is possible: a Markdown page, or a folder's own. */
  noneLabel?: string;
}) {
  if (!catalogue) return <p className="field-hint">Finding design systems…</p>;
  const seen = new Set<string>();
  const groups: Array<[string, DesignRef[]]> = [
    ["This folder's design", folder ? [folder] : []],
    ["Yours", catalogue.yours],
    ["Shared with you", catalogue.shared],
    ["Built in", catalogue.builtIn],
  ];
  const option = (id: string | null, label: string) => (
    <li key={id ?? "none"}>
      <button
        type="button"
        className="folder-link"
        role="option"
        aria-selected={value !== undefined && (value?.id ?? null) === id}
        onClick={() => onChoose(id === null ? null : { id, title: label })}
      >
        <span className="folder-name">{label}</span>
      </button>
    </li>
  );
  return (
    <ul className="folder-tree use-designs" role="listbox" aria-label="Design">
      {groups.flatMap(([heading, items]) => {
        const fresh = items.filter((item) => !seen.has(item.id) && seen.add(item.id));
        return fresh.length
          ? [
              <li key={heading} className="use-designs-heading" role="presentation">
                {heading}
              </li>,
              ...fresh.map((item) => option(item.id, item.title)),
            ]
          : [];
      })}
      {noneLabel ? option(null, noneLabel) : null}
    </ul>
  );
}
