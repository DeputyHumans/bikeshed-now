// SPDX-License-Identifier: Apache-2.0
// The one design picker, for hundreds, and the template picker on its machinery: where to look with counts, a search and facets, a grid that loads as it scrolls, a listbox a keyboard drives (SPEC §25).

import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from "react";

import { coverUrl } from "../thumbs";
import { fetchCataloguePage, type Catalogue, type CatalogueItem, type CataloguePage, type DesignFacets, type DesignRef, type SourceCounts } from "../templates";
import { Icon } from "./Icon";

/** Which space it picks from. */
export type PickerSpace = "designs" | "templates";

/**
 * What a space's picker says. A template has no facets and is never applied,
 * so where a design picker lists what was applied lately, a template picker
 * lists what was used before.
 */
const SPACE_WORDS: Record<PickerSpace, { one: string; many: string; finding: string; search: string; searchLabel: string; recent: string; recentGroup: string; mark: "design" | "template"; kind: "design" | "template" }> = {
  designs: {
    one: "design",
    many: "designs",
    finding: "Finding design systems…",
    search: "Search by name, mood or use",
    searchLabel: "Search designs",
    recent: "Recent",
    recentGroup: "Applied lately",
    mark: "design",
    kind: "design",
  },
  templates: {
    one: "template",
    many: "templates",
    finding: "Finding templates…",
    search: "Search by name or use",
    searchLabel: "Search templates",
    recent: "Used before",
    recentGroup: "Used before",
    mark: "template",
    kind: "template",
  },
};

/** The key the card for wearing none goes by: no design id is ever this. */
export const NONE_KEY = ":none";

/** Cards drawn at a time; the next lot when the last one scrolls into view. */
export const PICKER_PAGE = 25;

/** At most this many designs applied lately are suggested. */
export const SUGGESTED_RECENT = 3;

/** How a choice was made: an arrow previews it, a click or Enter picks it. */
export interface ChoiceHow {
  commit: boolean;
}

/** Where the picker looks: what it suggests, a person's lists, all of Built in, one Built in folder, or everything. */
export type SourceKey = "suggested" | "recent" | "team" | "yours" | "builtin" | "all" | `builtin:${string}`;

type FacetKey = keyof DesignFacets;
type Filter = Partial<DesignFacets>;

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

/** The facets, as people name them; the hues with a colour each to draw them by. */
const FACETS: Array<{ key: FacetKey; label: string; values: Array<{ value: string; label: string; colour?: string }> }> = [
  { key: "ground", label: "Ground", values: [{ value: "light", label: "Light" }, { value: "dark", label: "Dark" }] },
  {
    key: "hue",
    label: "Colour",
    values: [
      { value: "red", label: "Red", colour: "#d64545" },
      { value: "orange", label: "Orange", colour: "#e8833a" },
      { value: "yellow", label: "Yellow", colour: "#e2b93b" },
      { value: "green", label: "Green", colour: "#3f9a5c" },
      { value: "teal", label: "Teal", colour: "#2a9d8f" },
      { value: "blue", label: "Blue", colour: "#3a6fd8" },
      { value: "violet", label: "Violet", colour: "#7b5cd6" },
      { value: "pink", label: "Pink", colour: "#d6569a" },
      { value: "neutral", label: "Neutral", colour: "#8a8a8a" },
    ],
  },
  { key: "type", label: "Type", values: [{ value: "serif", label: "Serif" }, { value: "sans", label: "Sans" }, { value: "mono", label: "Mono" }, { value: "display", label: "Display" }] },
  { key: "energy", label: "Energy", values: [{ value: "calm", label: "Calm" }, { value: "lively", label: "Lively" }, { value: "loud", label: "Loud" }] },
];
const facetLabel = (key: FacetKey, value: string) => FACETS.find((f) => f.key === key)?.values.find((v) => v.value === value)?.label ?? value;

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

/** The facets chosen as the server reads them, in a fixed order: "ground:dark,type:serif". */
function facetParam(filter: Filter): string {
  return FACETS.flatMap((f) => (filter[f.key] ? [`${f.key}:${filter[f.key]}`] : [])).join(",");
}

/**
 * The catalogue's lists that hold less than the server counts in them. A
 * whole answer cuts each list, so these are the ones the rest of is asked
 * for a page at a time. With no counts, nothing is taken to be cut.
 */
function cutLists(c: Catalogue) {
  const s = c.sources;
  return { yours: !!s && s.yours > c.yours.length, team: !!s && s.team > c.shared.length, builtIn: !!s && s.builtIn > c.builtIn.length };
}

/**
 * What the server paged for where the picker looks, past what the catalogue
 * carries, and whether a page brought nothing new or failed, either of which
 * ends the asking.
 */
interface Paged {
  items: CatalogueItem[];
  ended?: true;
}

/** Each list's pages asked for, by where, words and facets; and each search's counts, by words and facets. */
interface Asked {
  pages: Map<string, Paged>;
  counts: Map<string, SourceCounts>;
}

const NOTHING_ASKED: Asked = { pages: new Map(), counts: new Map() };

/** One page asked for: where, under which words and facets, of which catalogue, from which cursor. */
interface Job {
  key: string;
  qf: string;
  of: Catalogue;
  args: { source: string; q: string; facets: string; cursor: string };
}

const tagOf = (job: Job) => `${job.key}\u0001${job.args.cursor}`;

/**
 * A page landed, or failed, added to what was asked, each item once. A
 * failure, or a page with nothing new in it, ends the asking where it is, so
 * nothing is asked again and again. Its counts are the search's, wherever it
 * looked.
 */
function took(a: Asked, job: Job, page: CataloguePage | null): Asked {
  const had = a.pages.get(job.key);
  if (had?.ended) return a;
  const pages = new Map(a.pages);
  const counts = new Map(a.counts);
  const items = had?.items ?? [];
  if (!page) pages.set(job.key, { items, ended: true });
  else {
    const seen = new Set(items.map((i) => i.id));
    const fresh = (Array.isArray(page.items) ? page.items : []).filter((i) => !seen.has(i.id) && seen.add(i.id));
    pages.set(job.key, { items: [...items, ...fresh], ...(fresh.length ? {} : { ended: true as const }) });
    if (page.sources && typeof page.sources === "object") counts.set(job.qf, page.sources);
  }
  return { pages, counts };
}

/** Every word of the search in the name, what it is for, its folder or its Purpose; and every facet chosen. */
function matches(o: Option, words: string[], filter: Filter, noneLabel: string): boolean {
  const facetKeys = Object.keys(filter) as FacetKey[];
  if (facetKeys.length && (!o.design || !o.item?.facets || facetKeys.some((k) => o.item!.facets![k] !== filter[k]))) return false;
  if (!words.length) return true;
  const hay = `${o.design?.title ?? noneLabel} ${o.description ?? ""} ${o.item?.folder ?? ""} ${o.item?.purpose ?? ""}`.toLowerCase();
  return words.every((w) => hay.includes(w));
}

/** The Built in folders that hold designs (or templates), below the root, in the order the catalogue lists them, each with its id. */
function families(catalogue: Catalogue, kind: "design" | "template" = "design"): Array<{ folderId: string; name: string; under: Set<string> }> {
  const roots = new Set(catalogue.folders.filter((f) => f.platform).map((f) => f.folderId));
  return catalogue.folders
    .filter((f) => f.kind === kind && f.parentId !== null && roots.has(f.parentId))
    .map((f) => ({
      folderId: f.folderId,
      name: f.name,
      under: new Set(catalogue.folders.filter((g) => g.folderId === f.folderId || g.ancestors.includes(f.folderId)).map((g) => g.folderId)),
    }));
}

/**
 * What each source holds, before any search. Suggested is what this page
 * wears, its folder's and the last few applied; a design is listed once in
 * each source, and a built-in once, under Built in, even to a superadmin
 * who is a member of it. `more` is what the server paged past the
 * catalogue's cut, each after its own list's, in the server's order: a
 * built-in comes with its folder, and the rest are theirs or the team's.
 */
function sourcesOf(catalogue: Catalogue, folder: DesignRef | null, current: DesignRef | null | undefined, more: CatalogueItem[] = []) {
  const moreBuiltIn = more.filter((i) => i.folderId !== undefined);
  const moreYours = more.filter((i) => i.folderId === undefined && i.mine);
  const moreTeam = more.filter((i) => i.folderId === undefined && !i.mine);
  // Later wins: a design's entry in its own list, which carries its cover, facets and purpose, over Recent's.
  const all = [...(catalogue.recent ?? []), ...catalogue.shared, ...moreTeam, ...catalogue.yours, ...moreYours, ...catalogue.builtIn, ...moreBuiltIn];
  const byId = new Map(all.map((i) => [i.id, i]));
  const builtIn = new Set([...catalogue.builtIn, ...moreBuiltIn].map((i) => i.id));
  const option = (design: DesignRef, item = byId.get(design.id)): Option => ({
    key: design.id,
    design: { id: design.id, title: item?.title ?? design.title },
    item,
    description: item?.description ?? null,
    builtIn: builtIn.has(design.id),
  });
  const once = (designs: DesignRef[]) => {
    const seen = new Set<string>();
    return designs.filter((d) => !seen.has(d.id) && seen.add(d.id)).map((d) => option(d));
  };
  const suggested = once([
    ...(current ? [current] : []),
    ...(folder ? [folder] : []),
    ...(catalogue.recent ?? []).filter((i) => i.id !== current?.id && i.id !== folder?.id).slice(0, SUGGESTED_RECENT),
  ]);
  const recent = once(catalogue.recent ?? []);
  const team = once([...catalogue.shared, ...moreTeam].filter((i) => !builtIn.has(i.id)));
  const yours = once([...catalogue.yours, ...moreYours].filter((i) => !builtIn.has(i.id)));
  const built = once([...catalogue.builtIn, ...moreBuiltIn]);
  return { suggested, recent, team, yours, builtIn: built, byId };
}

/** Built-ins grouped by their folder's path, in the catalogue's order. */
function byFamily(options: Option[], catalogue: Catalogue): Group[] {
  const groups: Group[] = [];
  for (const o of options) {
    const path = o.item ? builtInPath(o.item, catalogue) : "Built in";
    const g = groups.find((x) => x.title === path);
    if (g) g.options.push(o);
    else groups.push({ title: path, options: [o] });
  }
  return groups;
}

function Visual({ item, mark = "design" }: { item?: CatalogueItem; mark?: "design" | "template" }) {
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
  return <Icon name={mark} size={20} />;
}

/**
 * One picker for Design…, Folder design… and the Use panel, made for hundreds
 * of designs. On the side, where to look, each with how many it holds under
 * the search: Suggested (what this page wears, its folder's and the last few
 * applied), Recent, Your team, Yours and Built in by folder. Above the cards,
 * a search over names, what each is for and its Purpose, and facets drawn
 * from each design's own tokens: its ground, its colour, its type and its
 * energy. A search from Suggested looks everywhere. The cards come 25 at a
 * time as the list scrolls. It is a listbox with one tab stop, on the card
 * chosen: the arrows, Home and End move to a card and preview it, a hover
 * previews without choosing, a click, Enter or Space picks it, and Ctrl or ⌘
 * + Enter does what the dialog's primary button does, from the search too.
 *
 * With `space="templates"` it picks a template instead, from `GET
 * /template?space=templates`, the same way: covers 25 at a time, the same
 * sources, paged and searched by the server, but no facets, and Used before
 * where a design picker has what was applied lately.
 */
export function DesignPicker({
  catalogue: given,
  value,
  onChoose,
  onPreview,
  folder = null,
  current,
  updateAvailable = false,
  none,
  onSubmit,
  focusSearch = false,
  label = "Design",
  space = "designs",
}: {
  catalogue: Catalogue | null;
  /** The one chosen; undefined while none has been. */
  value: DesignRef | null | undefined;
  onChoose: (design: DesignRef | null, how: ChoiceHow) => void;
  /** A card hovered, to preview without choosing it; null when the pointer leaves the cards. */
  onPreview?: (design: DesignRef | null) => void;
  /** The design the folder in question carries or inherits. */
  folder?: DesignRef | null;
  /** What it wears now, or null for none; undefined marks nothing. */
  current?: DesignRef | null;
  /** The one it wears has a newer version than the one it wears. */
  updateAvailable?: boolean;
  /** Wearing none, offered last where it is possible: a Markdown page, or a folder's own. */
  none?: { label: string; description: string } | null;
  onSubmit?: () => void;
  /** Put the cursor in the search once the dialog has opened. */
  focusSearch?: boolean;
  label?: string;
  /** Designs, unless it is asked to pick a template. */
  space?: PickerSpace;
}) {
  const said = SPACE_WORDS[space];
  // A template is never applied, so its picker's Recent is what was used before.
  const catalogue = useMemo(() => (given && space === "templates" ? { ...given, recent: given.usedBefore } : given), [given, space]);
  const id = useId();
  const listRef = useRef<HTMLDivElement | null>(null);
  const searchRef = useRef<HTMLInputElement | null>(null);
  const moreRef = useRef<HTMLDivElement | null>(null);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>({});
  const [chosenSource, setSource] = useState<SourceKey | null>(null);
  const [pages, setPages] = useState(1);
  const currentKey = current === undefined ? undefined : current ? current.id : NONE_KEY;
  // Keyed on what the designs are, not on the objects, which callers make anew each render.
  const folderKey = folder ? `${folder.id}\u0000${folder.title}` : "";
  const wornKey = current ? `${current.id}\u0000${current.title}` : String(current);
  const fams = useMemo(() => (catalogue ? families(catalogue, said.kind) : []), [catalogue, said.kind]);
  const noneOption: Option | null = none ? { key: NONE_KEY, design: null, description: none.description, builtIn: false } : null;
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const searching = words.length > 0 || Object.keys(filter).length > 0;
  const keep = (o: Option) => matches(o, words, filter, none?.label ?? "");

  // Where it opens: what it suggests, else what is built in.
  const suggests = !!current || !!folder || (catalogue?.recent ?? []).length > 0;
  const opening: SourceKey = catalogue && (suggests || noneOption) ? "suggested" : "builtin";
  const source: SourceKey = chosenSource ?? opening;
  // A search from Suggested looks everywhere: what to suggest is no place to
  // search. So does one from where the picker opened, Built in when it had
  // nothing to suggest, because the person never chose to look only there.
  const looking: SourceKey = searching && (source === "suggested" || chosenSource === null) ? "all" : source;

  // A list the catalogue carries cut short is paged from the server where the
  // picker looks, from where the catalogue stops, and a search counts there.
  const cut = useMemo(() => (catalogue ? cutLists(catalogue) : { yours: false, team: false, builtIn: false }), [catalogue]);
  const anyCut = cut.yours || cut.team || cut.builtIn;
  const paged =
    looking === "yours" ? cut.yours
    : looking === "team" ? cut.team
    : looking === "builtin" || looking.startsWith("builtin:") ? cut.builtIn
    : looking === "all" ? anyCut
    : false;
  const qf = `${words.join(" ")}\u0000${facetParam(filter)}`;
  const pageKey = `${looking}\u0000${qf}`;
  const [asked, setAsked] = useState<Asked>(NOTHING_ASKED);
  const here = paged ? asked.pages.get(pageKey) : undefined;
  const sources = useMemo(() => (catalogue ? sourcesOf(catalogue, folder, current, here?.items) : null), [catalogue, folderKey, wornKey, here]);

  const base = catalogue?.sources;

  const groups: Group[] = useMemo(() => {
    if (!sources || !catalogue) return [];
    const kept = (options: Option[]) => options.filter(keep);
    if (looking === "suggested") return [{ title: "Suggested", options: kept(sources.suggested) }];
    if (looking === "recent") return [{ title: said.recentGroup, options: kept(sources.recent) }];
    if (looking === "team") return [{ title: "Your team", options: kept(sources.team) }];
    if (looking === "yours") return [{ title: "Yours", options: kept(sources.yours) }];
    if (looking === "builtin") return byFamily(kept(sources.builtIn), catalogue);
    if (looking.startsWith("builtin:")) {
      const fam = fams.find((f) => `builtin:${f.folderId}` === looking);
      return byFamily(kept(sources.builtIn.filter((o) => !!o.item?.folderId && !!fam?.under.has(o.item.folderId))), catalogue);
    }
    const seen = new Set<string>();
    const fresh = (options: Option[]) => kept(options).filter((o) => !seen.has(o.key) && seen.add(o.key));
    return [
      { title: "Yours", options: fresh(sources.yours) },
      { title: "Your team", options: fresh(sources.team) },
      ...byFamily(fresh(sources.builtIn), catalogue),
    ];
  }, [sources, catalogue, fams, looking, query, filter]);
  const shownGroups = groups.filter((g) => g.options.length);
  const shownCount = shownGroups.reduce((n, g) => n + g.options.length, 0);

  // How many where it looks holds in all under the search, where a list is cut: what the server counted, once it has.
  const counted = searching ? asked.counts.get(qf) : base;
  const total: number | null =
    !paged || !counted ? null
    : looking === "yours" ? counted.yours
    : looking === "team" ? counted.team
    : looking === "builtin" ? counted.builtIn
    : looking.startsWith("builtin:") ? (counted.folders?.[looking.slice("builtin:".length)] ?? 0)
    : counted.yours + counted.team + counted.builtIn;
  const serverMore = paged && !here?.ended && total !== null && shownCount < total;
  // A search past the cut, before the server has answered it.
  const waiting = paged && searching && !here;

  /**
   * Where the next page starts: how much of where it looks is in hand from
   * its start, in the server's order. A cut list is the start of the whole
   * one, so what of it matches is the start of what matches, and each page
   * carries on from there. Everything is theirs, then the team's, then what
   * is built in, each counted only once the one before it is whole.
   */
  const known = () => {
    if (looking !== "all" || !sources) return shownCount;
    const n = (options: Option[]) => options.filter(keep).length;
    const whole = (have: number, of: number | undefined, isCut: boolean) => (of === undefined ? !isCut : have >= of);
    const yours = n(sources.yours);
    const team = n(sources.team);
    return yours + (whole(yours, counted?.yours, cut.yours) ? team + (whole(team, counted?.team, cut.team) ? n(sources.builtIn) : 0) : 0);
  };

  // One request at a time, the latest asked waiting behind it: a burst of keys asks for the last.
  const live = useRef(true);
  const queued = useRef<Job | null>(null);
  const flying = useRef<string | null>(null);
  const askedFor = useRef(catalogue);
  const endedRef = useRef(new Set<string>());
  endedRef.current = new Set([...asked.pages].filter(([, p]) => p.ended).map(([k]) => k));
  const pump = () => {
    const job = queued.current;
    if (flying.current !== null || !job) return;
    queued.current = null;
    flying.current = tagOf(job);
    fetchCataloguePage(space, job.args)
      .then(
        (page) => live.current && askedFor.current === job.of && setAsked((a) => took(a, job, page)),
        () => live.current && askedFor.current === job.of && setAsked((a) => took(a, job, null)),
      )
      .finally(() => {
        flying.current = null;
        pump();
      });
  };
  const request = (cursor: string) => {
    if (!catalogue) return;
    const job: Job = { key: pageKey, qf, of: catalogue, args: { source: looking, q: words.join(" "), facets: facetParam(filter), cursor } };
    if (endedRef.current.has(job.key) || flying.current === tagOf(job)) return;
    queued.current = job;
    pump();
  };
  useEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
    };
  }, []);
  // What was asked of one catalogue says nothing of the next.
  useEffect(() => {
    if (askedFor.current === catalogue) return;
    askedFor.current = catalogue;
    setAsked(NOTHING_ASKED);
  }, [catalogue]);
  // A search with any list cut asks the server: for its first page where it looks, and every list's count.
  useEffect(() => {
    if (!catalogue || !searching || !anyCut) return;
    if (paged ? asked.pages.has(pageKey) : asked.counts.has(qf)) return;
    request(String(known()));
  }, [catalogue, pageKey, anyCut]);

  // No design is offered with what it suggests and with everything, and found by a search for it: last, once the list is whole.
  const tail = noneOption && (looking === "suggested" || looking === "all") && (!searching || keep(noneOption)) && !serverMore ? noneOption : null;
  const all = [...shownGroups.flatMap((g) => g.options), ...(tail ? [tail] : [])];
  // Drawn 25 at a time: the rest when the last of them scrolls into view.
  const limit = pages * PICKER_PAGE;
  const visible = all.slice(0, limit);
  const more = all.length > limit || serverMore;
  const found = total ?? shownCount;
  const remaining = Math.max(found + (tail ? 1 : 0), all.length) - visible.length;
  const chosenKey = value === undefined ? null : value ? value.id : NONE_KEY;
  const stop = visible.some((o) => o.key === chosenKey) ? chosenKey : visible[0]?.key ?? null;
  // The next lot: drawn from what is in hand, else asked for from where what is in hand stops.
  const loadMore = () => {
    setPages((p) => p + 1);
    if (all.length <= limit && serverMore) request(String(known()));
  };
  const loadMoreRef = useRef(loadMore);
  loadMoreRef.current = loadMore;

  // How many each source holds under the search, for the side: what the server counted, where a list is cut.
  const counts = useMemo(() => {
    if (!sources) return null;
    const n = (options: Option[]) => options.filter(keep).length;
    const perFamily = new Map(fams.map((f) => [f.folderId, n(sources.builtIn.filter((o) => !!o.item?.folderId && f.under.has(o.item.folderId)))]));
    const everything = new Set([...sources.yours, ...sources.team, ...sources.builtIn].filter(keep).map((o) => o.key)).size;
    const held = { suggested: n(sources.suggested), recent: n(sources.recent), team: n(sources.team), yours: n(sources.yours), builtIn: n(sources.builtIn), everything, perFamily };
    const server = counted;
    if (!server) return held;
    const atLeast = (shown: number, counted: number | undefined) => Math.max(shown, counted ?? 0);
    return {
      ...held,
      team: atLeast(held.team, server.team),
      yours: atLeast(held.yours, server.yours),
      builtIn: atLeast(held.builtIn, server.builtIn),
      everything: atLeast(everything, server.team + server.yours + server.builtIn),
      perFamily: new Map([...perFamily].map(([k, shown]) => [k, atLeast(shown, server.folders?.[k])])),
    };
  }, [sources, fams, query, filter, counted]);

  useEffect(() => setPages(1), [looking, query, filter]);
  useEffect(() => {
    const el = moreRef.current;
    if (!el || !more || typeof IntersectionObserver === "undefined") return;
    const seen = new IntersectionObserver((entries) => entries.some((e) => e.isIntersecting) && loadMoreRef.current(), { root: listRef.current, rootMargin: "200px" });
    seen.observe(el);
    return () => seen.disconnect();
  }, [more, visible.length]);

  // The one chosen in view once the list has landed, as the explorer brings the open document.
  const landed = catalogue !== null;
  useEffect(() => {
    if (!landed) return;
    listRef.current?.querySelector<HTMLElement>('[aria-selected="true"]')?.scrollIntoView?.({ block: "nearest" });
  }, [landed]);
  // After the dialog has placed its own focus.
  useEffect(() => {
    if (!focusSearch) return;
    const t = setTimeout(() => searchRef.current?.focus(), 0);
    return () => clearTimeout(t);
  }, [focusSearch]);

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
    if (to === visible.length - 1 && more) loadMore();
    focusKey(next.key);
  };

  if (!catalogue || !sources || !counts) return <p className="field-hint">{said.finding}</p>;

  const pick = (key: SourceKey) => {
    setSource(key);
    listRef.current?.scrollTo?.({ top: 0 });
  };
  const toggle = (key: FacetKey, v: string) =>
    setFilter((f) => {
      const next = { ...f };
      if (next[key] === v) delete next[key];
      else (next as Record<string, string>)[key] = v;
      return next;
    });

  const sourceButton = (key: SourceKey, name: string, count: number, extra = "") => (
    <li key={key}>
      <button
        type="button"
        className={`design-source${extra}`}
        aria-current={looking === key ? "true" : undefined}
        onClick={() => pick(key)}
      >
        <span className="design-source-name">{name}</span>
        <span className="design-source-count" aria-label={`${count} ${count === 1 ? said.one : said.many}`}>
          {count}
        </span>
      </button>
    </li>
  );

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
        onMouseEnter={onPreview ? () => onPreview(o.design) : undefined}
      >
        <span className="design-card-visual" aria-hidden="true">
          {o.design ? <Visual item={o.item} mark={said.mark} /> : <Icon name="doc" size={20} />}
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

  // The groups as drawn: only the cards inside the limit.
  let left = limit;
  const drawn = shownGroups
    .map((g) => {
      const options = g.options.slice(0, Math.max(0, left));
      left -= options.length;
      return { ...g, options };
    })
    .filter((g) => g.options.length);
  const tailDrawn = tail && left > 0 ? tail : null;
  const active = Object.entries(filter) as Array<[FacetKey, string]>;

  return (
    <div className="design-picker">
      <div className="design-picker-layout">
        <nav className="design-sources" aria-label="Where to look">
          <ul>
            {sourceButton("suggested", "Suggested", counts.suggested)}
            {sources.recent.length ? sourceButton("recent", said.recent, counts.recent) : null}
            {sources.team.length ? sourceButton("team", "Your team", counts.team) : null}
            {sources.yours.length ? sourceButton("yours", "Yours", counts.yours) : null}
            {sourceButton("all", "Everything", counts.everything)}
            {sourceButton("builtin", "Built in", counts.builtIn)}
            {fams.map((f) => sourceButton(`builtin:${f.folderId}`, f.name, counts.perFamily.get(f.folderId) ?? 0, " design-source-family"))}
          </ul>
        </nav>
        <div className="design-browse">
          <input
            ref={searchRef}
            type="search"
            className="input design-filter"
            placeholder={said.search}
            aria-label={said.searchLabel}
            aria-controls={`${id}-list`}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
                e.preventDefault();
                onSubmit?.();
                return;
              }
              if (e.key === "Enter" && visible[0]) {
                e.preventDefault();
                onChoose(visible[0].design, { commit: true });
                return;
              }
              if (e.key !== "ArrowDown" || !stop) return;
              e.preventDefault();
              focusKey(stop);
            }}
          />
          {space === "designs" ? (
            <div className="design-facets" role="group" aria-label="Narrow by">
              {FACETS.map((f) => (
                <span key={f.key} className={`design-facet design-facet-${f.key}`} role="group" aria-label={f.label}>
                  {f.values.map((v) => (
                    <button
                      key={v.value}
                      type="button"
                      className="chip design-facet-chip"
                      aria-pressed={filter[f.key] === v.value}
                      aria-label={v.colour ? v.label : undefined}
                      title={v.colour ? v.label : undefined}
                      onClick={() => toggle(f.key, v.value)}
                    >
                      {v.colour ? <span className="design-hue" style={{ background: v.colour }} aria-hidden="true" /> : v.label}
                    </button>
                  ))}
                </span>
              ))}
            </div>
          ) : null}
          <p className="visually-hidden" role="status" aria-live="polite">
            {searching && !waiting ? `${found} ${found === 1 ? said.one : said.many} found` : ""}
          </p>
          <div ref={listRef} id={`${id}-list`} className="design-cards" role="listbox" aria-label={label} onKeyDown={onKeyDown} onMouseLeave={onPreview ? () => onPreview(null) : undefined}>
            {drawn.map((g, i) => (
              <div key={g.title} role="group" className="design-group" aria-labelledby={`${id}-g${i}`}>
                <div className="design-group-title" id={`${id}-g${i}`} role="presentation">
                  {g.title}
                </div>
                {g.options.map(card)}
              </div>
            ))}
            {tailDrawn ? card(tailDrawn) : null}
            {more ? (
              <div ref={moreRef} className="design-more">
                <button type="button" className="btn btn-quiet btn-sm" onClick={loadMore}>
                  Show more ({remaining} left)
                </button>
              </div>
            ) : null}
            {all.length === 0 && waiting ? <p className="field-hint">Searching…</p> : null}
            {all.length === 0 && !waiting ? (
              <div className="design-empty">
                <p className="field-hint">
                  {searching
                    ? `No ${said.one} here is ${[...active.map(([k, v]) => facetLabel(k, v)), ...(words.length ? [`“${query.trim()}”`] : [])].join(", ")}.`
                    : "Nothing here yet."}
                </p>
                <div className="design-empty-actions">
                  {active.map(([k, v]) => (
                    <button key={k} type="button" className="btn btn-quiet btn-sm" onClick={() => toggle(k, v)}>
                      Clear {facetLabel(k, v)}
                    </button>
                  ))}
                  {words.length ? (
                    <button type="button" className="btn btn-quiet btn-sm" onClick={() => setQuery("")}>
                      Clear the search
                    </button>
                  ) : null}
                  {looking !== "all" && searching ? (
                    <button type="button" className="btn btn-quiet btn-sm" onClick={() => pick("all")}>
                      Look everywhere
                    </button>
                  ) : null}
                </div>
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
