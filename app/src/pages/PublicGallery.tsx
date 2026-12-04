// SPDX-License-Identifier: Apache-2.0
// `/templates` and `/designs` signed out: what Built in holds, as a gallery to search and filter, each with a preview and a way to use it (SPEC §26).

import { useMemo } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";

import { makeDocumentHandoff } from "../agent/handoff";
import { AgentButton } from "../agent/AgentButton";
import { Icon } from "../components/Icon";
import { CardSkeletons } from "../components/Spinner";
import { useToast } from "../components/Toast";
import { USE_INTENT, type Catalogue, type CatalogueItem, type PlatformFolder } from "../templates";
import { coverUrl } from "../thumbs";
import { usePlatform } from "../workspace/platform";

type Kind = "template" | "design";

const PAGE = {
  template: {
    title: "Templates",
    lead: "Documents worth starting from: decks for every occasion, meeting notes your agent writes from a transcript, invoices, plans and reports. Each one tells an agent what to ask you before it writes a word.",
    search: "Search templates",
    other: { to: "/designs", label: "Design systems" },
    // The public guide, an ordinary document filed in the deployment's Docs folder.
    guide: { to: "/d/docs-templates", label: "How templates work" },
  },
  design: {
    title: "Design systems",
    lead: "A look for your documents: colours, type and a logo, the same on screen, on a slide and on paper, and a voice for the words. Open one to see documents in it.",
    search: "Search design systems",
    other: { to: "/templates", label: "Templates" },
    guide: { to: "/d/docs-design-systems", label: "How design systems work" },
  },
} as const;

/** What a template makes, as a person would say it, from where it is filed and how it is written. */
export function templateShape(item: Pick<CatalogueItem, "folder" | "format">): string {
  const path = item.folder ?? "";
  if (/Pitch and present/.test(path)) return "Deck";
  if (/Meet and decide/.test(path)) return "Meeting notes";
  if (/Market and grow/.test(path)) return "Page";
  if (/Build the product/.test(path)) return "Screens";
  return item.format === "markdown" ? "Markdown" : "Page";
}

/** Where sign-up leads back to, so somebody who chose something lands on it. */
function signUpFor(kind: Kind, item: CatalogueItem): string {
  const back = kind === "template" ? `/templates?${USE_INTENT}=${encodeURIComponent(item.id)}` : `/d/${encodeURIComponent(item.id)}`;
  return `/signup?next=${encodeURIComponent(back)}`;
}

const HEX = /^#[0-9a-f]{6}$/i;

export function Swatch({ item }: { item: CatalogueItem }) {
  const s = item.swatch;
  if (!s || s.colors.length !== 5 || !s.colors.every((c) => HEX.test(c))) return <Icon name="design" size={28} />;
  const [primary, secondary, tertiary, surface, ink] = s.colors;
  return (
    <span className="gallery-swatch" style={{ background: surface, color: ink }}>
      <span className="gallery-swatch-type" style={{ fontFamily: s.font ? `"${s.font}", var(--font-sans)` : undefined }}>
        Aa
      </span>
      <span className="gallery-swatch-chips" aria-hidden="true">
        {[primary, secondary, tertiary].map((c, i) => (
          <span key={i} style={{ background: c }} />
        ))}
      </span>
    </span>
  );
}

function GalleryCard({ kind, item }: { kind: Kind; item: CatalogueItem }) {
  const toast = useToast();
  const navigate = useNavigate();
  const cover = coverUrl(item.id, item.thumb);
  const facets = item.facets;
  const tags = kind === "template" ? [templateShape(item), ...(item.design ? [item.design.title] : [])] : facets ? [facets.ground === "dark" ? "Dark" : "Light", facets.energy[0].toUpperCase() + facets.energy.slice(1)] : [];
  const handoff = {
    text: () => {
      const it = { id: item.id, title: item.title };
      return makeDocumentHandoff({ origin: window.location.origin, ...(kind === "template" ? { template: it } : { design: it }) });
    },
  };
  const offerSignUp = () =>
    toast.show("To keep what your agent makes, sign up.", { label: "Sign up", onSelect: () => navigate(signUpFor(kind, item)) });
  return (
    <article className="gallery-card" data-kind={kind}>
      <Link to={`/d/${item.id}`} className="gallery-card-visual" tabIndex={-1} aria-hidden="true">
        {cover ? <img src={cover} alt="" loading="lazy" decoding="async" /> : kind === "design" ? <Swatch item={item} /> : <span className="gallery-card-placeholder">{item.title}</span>}
      </Link>
      <div className="gallery-card-body">
        <h2 className="gallery-card-title">
          <Link to={`/d/${item.id}`}>{item.title}</Link>
        </h2>
        {item.description ? <p className="gallery-card-description">{item.description}</p> : null}
        {tags.length ? (
          <p className="gallery-card-tags">
            {tags.map((t) => (
              <span key={t} className="chip">
                {t}
              </span>
            ))}
          </p>
        ) : null}
        <div className="gallery-card-actions">
          <Link className="btn btn-sm" to={`/d/${item.id}`}>
            Preview
          </Link>
          <AgentButton
            className="btn btn-primary btn-sm"
            handoff={handoff}
            words={(name) => `Use with ${name ?? "your agent"}`}
            ariaLabel={(name) => `Use ${item.title} with ${name ?? "your agent"}`}
            onSent={offerSignUp}
          />
        </div>
      </div>
    </article>
  );
}

/** The folders under one, those under them included, as a set of ids. */
function within(folders: readonly PlatformFolder[], folderId: string): Set<string> {
  return new Set(folders.filter((f) => f.folderId === folderId || f.ancestors.includes(folderId)).map((f) => f.folderId));
}

/**
 * The gallery: a hero that says what this is, chips for each Built in folder
 * with how many it holds (and a second row for the folders inside the one
 * chosen), a search, and large cards. The folder and the search live in the
 * address, so a filtered gallery can be linked to.
 */
export function PublicGallery({ kind, catalogue }: { kind: Kind; catalogue: Catalogue | null }) {
  const [params, setParams] = useSearchParams();
  const page = PAGE[kind];
  const chosen = params.get("in");
  const query = params.get("q") ?? "";
  const set = (key: string, value: string | null) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  };

  const view = useMemo(() => {
    if (!catalogue) return null;
    const folders = catalogue.folders.filter((f) => f.kind === kind);
    const root = folders.find((f) => f.platform && f.parentId === null);
    const items = catalogue.builtIn.filter((i) => i.kind === kind);
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    const matching = items.filter((i) => words.every((w) => `${i.title} ${i.description ?? ""} ${i.folder ?? ""} ${i.purpose ?? ""}`.toLowerCase().includes(w)));
    const count = (folderId: string) => {
      const under = within(folders, folderId);
      return matching.filter((i) => i.folderId && under.has(i.folderId)).length;
    };
    const top = root ? folders.filter((f) => f.parentId === root.folderId).sort((a, b) => a.name.localeCompare(b.name)) : [];
    const chosenFolder = chosen ? folders.find((f) => f.folderId === chosen) : undefined;
    // The row of folders inside: those of the top-level folder chosen, or of the one a sub-folder is in.
    const parent = chosenFolder ? (top.some((t) => t.folderId === chosenFolder.folderId) ? chosenFolder : folders.find((f) => f.folderId === chosenFolder.parentId)) : undefined;
    const sub = parent ? folders.filter((f) => f.parentId === parent.folderId).sort((a, b) => a.name.localeCompare(b.name)) : [];
    const shown = chosenFolder ? matching.filter((i) => i.folderId && within(folders, chosenFolder.folderId).has(i.folderId)) : matching;
    return { top, sub, parent, shown, count, total: matching.length };
  }, [catalogue, kind, chosen, query]);

  return (
    <div className="gallery">
      <header className="gallery-hero">
        <p className="gallery-kicker">Built in · free to use</p>
        <h1>{page.title}</h1>
        <p className="gallery-lead">
          {page.lead} <Link to={page.guide.to}>{page.guide.label}</Link>
        </p>
        <div className="gallery-hero-actions">
          <Link className="btn btn-primary" to="/signup">
            Start free
          </Link>
          <Link className="btn" to={page.other.to}>
            {page.other.label}
          </Link>
        </div>
        <input
          type="search"
          className="input gallery-search"
          placeholder={kind === "design" ? "Search by name, mood or use" : "Search by name or occasion"}
          aria-label={page.search}
          value={query}
          onChange={(e) => set("q", e.target.value || null)}
        />
      </header>
      {!view ? (
        <CardSkeletons />
      ) : (
        <>
          <nav className="gallery-filters" aria-label="Folders">
            <button type="button" className="chip gallery-filter" aria-pressed={!chosen} onClick={() => set("in", null)}>
              All <span className="gallery-filter-count">{view.total}</span>
            </button>
            {view.top.map((f) => (
              <button
                key={f.folderId}
                type="button"
                className="chip gallery-filter"
                aria-pressed={chosen === f.folderId || view.parent?.folderId === f.folderId}
                onClick={() => set("in", f.folderId)}
              >
                {f.name} <span className="gallery-filter-count">{view.count(f.folderId)}</span>
              </button>
            ))}
          </nav>
          {view.sub.length ? (
            <nav className="gallery-filters gallery-filters-sub" aria-label={`Inside ${view.parent!.name}`}>
              {view.sub.map((f) => (
                <button key={f.folderId} type="button" className="chip gallery-filter" aria-pressed={chosen === f.folderId} onClick={() => set("in", f.folderId)}>
                  {f.name} <span className="gallery-filter-count">{view.count(f.folderId)}</span>
                </button>
              ))}
            </nav>
          ) : null}
          <p className="visually-hidden" role="status" aria-live="polite">
            {query ? `${view.shown.length} found` : ""}
          </p>
          {view.shown.length ? (
            <div className="gallery-grid">
              {view.shown.map((item) => (
                <GalleryCard key={item.id} kind={kind} item={item} />
              ))}
            </div>
          ) : (
            <div className="gallery-empty">
              <p>{query ? `Nothing here matches “${query}”.` : "Nothing here yet."}</p>
              {query || chosen ? (
                <button type="button" className="btn btn-sm" onClick={() => setParams(new URLSearchParams(), { replace: true })}>
                  Show everything
                </button>
              ) : null}
            </div>
          )}
        </>
      )}
    </div>
  );
}

/** The signed-out page itself: it reads nothing but `GET /template`, whose signed-out answer is the same for everybody and cacheable. */
export function PublicGalleryPage({ space }: { space: "templates" | "designs" }) {
  const { catalogue } = usePlatform(true);
  return <PublicGallery kind={space === "designs" ? "design" : "template"} catalogue={catalogue} />;
}
