// SPDX-License-Identifier: Apache-2.0
// The one design picker: each design as a card, grouped the same way wherever one is chosen, a listbox a keyboard drives (SPEC §25).

import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from "react";

import { coverUrl } from "../thumbs";
import type { Catalogue, CatalogueItem, DesignRef } from "../templates";
import { Icon } from "./Icon";

/** The key the card for wearing none goes by: no design id is ever this. */
export const NONE_KEY = ":none";

/** Above this many designs a filter is offered; at it, the list is short enough to read. */
export const FILTER_FROM = 8;

/** How a choice was made: an arrow previews it, a click or Enter picks it. */
export interface ChoiceHow {
  commit: boolean;
}

interface Option {
  key: string;
  design: DesignRef | null;
  item?: CatalogueItem;
  description: string | null;
  builtIn: boolean;
}

interface Group {
  title: string;
  options: Option[];
}

const HEX = /^#[0-9a-f]{6}$/i;
const FAMILY = /^[A-Za-z0-9][A-Za-z0-9 \-]{0,63}$/;

/** A swatch as it may be drawn: five colours as #rrggbb, and a family name or none. Anything else draws the mark. */
function swatchOf(item: CatalogueItem | undefined): { colors: string[]; font: string | null } | null {
  const s = item?.swatch;
  if (!s || !Array.isArray(s.colors) || s.colors.length !== 5 || !s.colors.every((c) => typeof c === "string" && HEX.test(c))) return null;
  return { colors: s.colors, font: typeof s.font === "string" && FAMILY.test(s.font) ? s.font : null };
}

/** The platform folder path a built-in is listed under: the answer's own, else its folder's names root first. */
function builtInPath(item: CatalogueItem, catalogue: Catalogue): string {
  if (item.folder) return item.folder;
  const byId = new Map(catalogue.folders.map((f) => [f.folderId, f]));
  const folder = item.folderId ? byId.get(item.folderId) : undefined;
  if (!folder) return "Built in";
  return [...folder.ancestors.map((id) => byId.get(id)?.name ?? "…"), folder.name].join(" ▸ ");
}

/**
 * This folder's design first, then the person's own, those shared with them,
 * and what is built in, by its folder. A design listed twice is listed once,
 * first; a built-in is listed as one, though a superadmin is a member of it
 * and so is answered it among what is shared too. The one it wears now comes
 * first of all when no list holds it, so it can be seen and kept.
 */
function groupsOf(catalogue: Catalogue, folder: DesignRef | null, current: DesignRef | null | undefined): Group[] {
  const all = [...catalogue.yours, ...catalogue.shared, ...catalogue.builtIn];
  const byId = new Map(all.map((i) => [i.id, i]));
  const builtIn = new Set(catalogue.builtIn.map((i) => i.id));
  const seen = new Set<string>();
  const option = (design: DesignRef, item = byId.get(design.id)): Option => ({
    key: design.id,
    design: { id: design.id, title: item?.title ?? design.title },
    item,
    description: item?.description ?? null,
    builtIn: builtIn.has(design.id),
  });
  const fresh = (designs: DesignRef[]) => designs.filter((d) => !seen.has(d.id) && seen.add(d.id)).map((d) => option(d));
  const groups: Group[] = [];
  const add = (title: string, options: Option[]) => {
    if (options.length) groups.push({ title, options });
  };
  add("This folder's", fresh(folder ? [folder] : []));
  if (current && !byId.has(current.id) && !seen.has(current.id)) {
    // Worn, but not offered here: shown so the person sees what they would leave.
    add("Worn now", fresh([current]));
  }
  add("Yours", fresh(catalogue.yours.filter((i) => !builtIn.has(i.id))));
  add("Shared with you", fresh(catalogue.shared.filter((i) => !builtIn.has(i.id))));
  const paths: string[] = [];
  const byPath = new Map<string, CatalogueItem[]>();
  for (const i of catalogue.builtIn) {
    const path = builtInPath(i, catalogue);
    if (!byPath.has(path)) {
      byPath.set(path, []);
      paths.push(path);
    }
    byPath.get(path)!.push(i);
  }
  for (const path of paths) add(path, fresh(byPath.get(path)!));
  return groups;
}

function Visual({ item }: { item?: CatalogueItem }) {
  const cover = item ? coverUrl(item.id, item.thumb) : null;
  const swatch = swatchOf(item);
  if (cover) return <img src={cover} alt="" loading="lazy" decoding="async" />;
  if (swatch) {
    const [, , , surface, ink] = swatch.colors;
    return (
      <span className="design-swatch">
        <span
          className="design-swatch-type"
          style={{ background: surface, color: ink, fontFamily: swatch.font ? `"${swatch.font}", var(--font-sans)` : undefined }}
        >
          Aa
        </span>
        <span className="design-swatch-stripes">
          {swatch.colors.map((c, i) => (
            <span key={i} style={{ backgroundColor: c }} />
          ))}
        </span>
      </span>
    );
  }
  return <Icon name="design" size={20} />;
}

/**
 * One picker for Design…, Folder design… and the Use panel. Each design is a
 * card: its cover, else its swatch, else the design mark; its name and what
 * it is for in a line; and what it is to this page, as badges. It is a
 * listbox with one tab stop, on the card chosen: the arrows, Home and End
 * move to a card and preview it, a click, Enter or Space picks it, and Ctrl
 * or ⌘ + Enter does what the dialog's primary button does.
 */
export function DesignPicker({
  catalogue,
  value,
  onChoose,
  folder = null,
  current,
  updateAvailable = false,
  none,
  onSubmit,
  label = "Design",
}: {
  catalogue: Catalogue | null;
  /** The one chosen; undefined while none has been. */
  value: DesignRef | null | undefined;
  onChoose: (design: DesignRef | null, how: ChoiceHow) => void;
  /** The design the folder in question carries or inherits. */
  folder?: DesignRef | null;
  /** What it wears now, or null for none; undefined marks nothing. */
  current?: DesignRef | null;
  /** The one it wears has a newer version than the one it wears. */
  updateAvailable?: boolean;
  /** Wearing none, offered last where it is possible: a Markdown page, or a folder's own. */
  none?: { label: string; description: string } | null;
  onSubmit?: () => void;
  label?: string;
}) {
  const id = useId();
  const listRef = useRef<HTMLDivElement | null>(null);
  const [query, setQuery] = useState("");
  const currentKey = current === undefined ? undefined : current ? current.id : NONE_KEY;
  // Keyed on what the designs are, not on the objects, which callers make anew each render.
  const folderKey = folder ? `${folder.id}\u0000${folder.title}` : "";
  const wornKey = current ? `${current.id}\u0000${current.title}` : String(current);
  const groups = useMemo(
    () => (catalogue ? groupsOf(catalogue, folder, current) : []),
    [catalogue, folderKey, wornKey],
  );
  const noneOption: Option | null = none ? { key: NONE_KEY, design: null, description: none.description, builtIn: false } : null;
  const count = groups.reduce((n, g) => n + g.options.length, 0);
  const filtering = count > FILTER_FROM;
  const q = filtering ? query.trim().toLowerCase() : "";
  const matches = (o: Option) =>
    !q || (o.design?.title ?? none?.label ?? "").toLowerCase().includes(q) || (o.description ?? "").toLowerCase().includes(q);
  const shown = groups.map((g) => ({ ...g, options: g.options.filter(matches) })).filter((g) => g.options.length);
  const tail = noneOption && matches(noneOption) ? noneOption : null;
  const visible = [...shown.flatMap((g) => g.options), ...(tail ? [tail] : [])];
  const chosenKey = value === undefined ? null : value ? value.id : NONE_KEY;
  const stop = visible.some((o) => o.key === chosenKey) ? chosenKey : visible[0]?.key ?? null;

  // The one chosen in view once the list has landed, as the explorer brings the open document.
  const landed = catalogue !== null;
  useEffect(() => {
    if (!landed) return;
    listRef.current?.querySelector<HTMLElement>('[aria-selected="true"]')?.scrollIntoView?.({ block: "nearest" });
  }, [landed]);

  const focusKey = (key: string) => {
    const options = Array.from(listRef.current?.querySelectorAll<HTMLElement>('[role="option"]') ?? []);
    const el = options.find((o) => o.dataset.key === key);
    if (!el) return;
    // The tab stop moves before the focus does: a dialog's focus guard takes
    // a focused element that is no stop for one that went astray.
    for (const o of options) o.tabIndex = o === el ? 0 : -1;
    el.focus();
    el.scrollIntoView?.({ block: "nearest" });
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const at = visible.findIndex((o) => o.key === (e.target as HTMLElement).dataset?.key);
    if (at < 0) return;
    if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      onSubmit?.();
      return;
    }
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onChoose(visible[at].design, { commit: true });
      return;
    }
    const to =
      e.key === "ArrowDown" || e.key === "ArrowRight"
        ? Math.min(at + 1, visible.length - 1)
        : e.key === "ArrowUp" || e.key === "ArrowLeft"
          ? Math.max(at - 1, 0)
          : e.key === "Home"
            ? 0
            : e.key === "End"
              ? visible.length - 1
              : null;
    if (to === null) return;
    e.preventDefault();
    const next = visible[to];
    if (next.key !== visible[at].key) onChoose(next.design, { commit: false });
    focusKey(next.key);
  };

  if (!catalogue) return <p className="field-hint">Finding design systems…</p>;

  const card = (o: Option) => {
    const name = o.design?.title ?? none?.label ?? "";
    const isCurrent = currentKey === o.key;
    const badges = [
      ...(isCurrent ? ["Current"] : []),
      ...(folder && o.design?.id === folder.id ? ["This folder's"] : []),
      ...(updateAvailable && isCurrent && o.design ? ["Update available"] : []),
      ...(o.builtIn ? ["Built in"] : []),
    ];
    const descId = `${id}-${o.key}-d`;
    const badgeId = `${id}-${o.key}-b`;
    const describedBy = [o.description ? descId : null, badges.length ? badgeId : null].filter(Boolean).join(" ");
    return (
      <div
        key={o.key}
        role="option"
        className="design-card"
        data-key={o.key}
        data-current={isCurrent || undefined}
        aria-selected={o.key === chosenKey}
        aria-label={name}
        aria-describedby={describedBy || undefined}
        tabIndex={o.key === stop ? 0 : -1}
        onClick={() => onChoose(o.design, { commit: true })}
      >
        <span className="design-card-visual" aria-hidden="true">
          {o.design ? <Visual item={o.item} /> : <Icon name="doc" size={20} />}
        </span>
        <span className="design-card-text">
          <span className="design-card-name">{name}</span>
          {o.description ? (
            <span className="design-card-description" id={descId}>
              {o.description}
            </span>
          ) : null}
          {badges.length ? (
            <span className="design-card-badges" id={badgeId}>
              {badges.map((b) => (
                <span key={b} className={b === "Current" ? "chip chip-accent" : "chip"}>
                  {b}
                </span>
              ))}
            </span>
          ) : null}
        </span>
      </div>
    );
  };

  return (
    <div className="design-picker">
      {filtering ? (
        <input
          type="search"
          className="input design-filter"
          placeholder="Filter by name"
          aria-label="Filter designs"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key !== "ArrowDown" || !stop) return;
            e.preventDefault();
            focusKey(stop);
          }}
        />
      ) : null}
      <div ref={listRef} className="design-cards" role="listbox" aria-label={label} onKeyDown={onKeyDown}>
        {shown.map((g, i) => (
          <div key={g.title} role="group" className="design-group" aria-labelledby={`${id}-g${i}`}>
            <div className="design-group-title" id={`${id}-g${i}`} role="presentation">
              {g.title}
            </div>
            {g.options.map(card)}
          </div>
        ))}
        {tail ? card(tail) : null}
        {visible.length === 0 ? <p className="field-hint">No design has that in its name.</p> : null}
      </div>
    </div>
  );
}
