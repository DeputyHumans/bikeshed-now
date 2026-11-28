// SPDX-License-Identifier: Apache-2.0
// The catalogue's views over a space: Built in, by category, and Used before, as cards (SPEC §26 "The Templates space is the gallery").

import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { agentHandoff } from "../agent/handoff";
import { useSendToAgent } from "../agent/send";
import { byCategory, fetchCatalogue, NO_CATALOGUE, type Catalogue, type CatalogueItem } from "../templates";
import { coverUrl } from "../thumbs";
import { Icon } from "./Icon";

/**
 * Built in and Used before are views, not folders: what the person's own
 * folders and items are is the workspace's to list, as it lists any space.
 * `null` while the answer is on its way; a failed answer is an empty one,
 * because the gallery is an offer, and the page works without it.
 */
export function useCatalogue(space: "templates" | "designs" | null): Catalogue | null {
  const [catalogue, setCatalogue] = useState<Catalogue | null>(null);
  useEffect(() => {
    setCatalogue(null);
    if (!space) return;
    let live = true;
    fetchCatalogue(space).then(
      (c) => live && setCatalogue(c),
      () => live && setCatalogue(NO_CATALOGUE),
    );
    return () => {
      live = false;
    };
  }, [space]);
  return catalogue;
}

/**
 * A card in the workspace's look, with what the page says it is for. Its cover
 * when one was captured, else its title set as a card, so the grid never shows
 * a row of blanks.
 */
export function TemplateCard({
  item,
  onUse,
  useLabel = "Use this template",
}: {
  item: CatalogueItem;
  /** Absent for a design system, whose card opens its page. */
  onUse?: (item: CatalogueItem) => void;
  useLabel?: string;
}) {
  const send = useSendToAgent();
  const cover = coverUrl(item.id, item.thumb);
  return (
    <div className="doc-card template-card" data-kind={item.kind}>
      <Link to={`/d/${item.id}`} className="doc-card-thumb" tabIndex={-1} aria-hidden="true">
        {cover ? (
          <img src={cover} alt="" loading="lazy" decoding="async" />
        ) : (
          <span className="template-card-cover">
            <Icon name={item.kind === "design" ? "design" : "template"} size={18} />
            <span>{item.title}</span>
          </span>
        )}
      </Link>
      <div className="doc-card-head">
        <Link to={`/d/${item.id}`} className="doc-card-title">
          {item.title}
        </Link>
      </div>
      {item.description ? <p className="template-card-description">{item.description}</p> : null}
      <div className="template-card-actions">
        {onUse ? (
          <button type="button" className="btn btn-primary btn-sm" onClick={() => onUse(item)}>
            {useLabel}
          </button>
        ) : null}
        <button
          type="button"
          className="btn btn-sm"
          aria-label={`Send ${item.title} to your agent`}
          onClick={() =>
            send(agentHandoff({ origin: window.location.origin, item: { id: item.id, title: item.title, kind: item.kind }, role: "reader" }))
          }
        >
          <Icon name="agent" size={15} />
          Send to your agent
        </button>
      </div>
    </div>
  );
}

/** Built in, grouped by category, then Used before; nothing at all when both are empty. */
export function TemplateGallery({
  catalogue,
  onUse,
}: {
  catalogue: Catalogue | null;
  /** Absent for design systems. */
  onUse?: (item: CatalogueItem) => void;
}) {
  if (!catalogue) return <div className="template-gallery" aria-busy="true" />;
  const groups = byCategory(catalogue.builtIn);
  if (!groups.length && !catalogue.usedBefore.length) return null;
  return (
    <div className="template-gallery">
      {groups.length ? (
        <section aria-labelledby="gallery-built-in">
          <h2 id="gallery-built-in" className="template-gallery-title">
            Built in
          </h2>
          {groups.map((group) => (
            <section key={group.category} aria-label={group.category} className="template-gallery-group">
              <h3 className="template-gallery-category">{group.category}</h3>
              <div className="doc-grid">
                {group.items.map((item) => (
                  <TemplateCard key={item.id} item={item} onUse={onUse} />
                ))}
              </div>
            </section>
          ))}
        </section>
      ) : null}
      {catalogue.usedBefore.length ? (
        <section aria-labelledby="gallery-used-before">
          <h2 id="gallery-used-before" className="template-gallery-title">
            Used before
          </h2>
          <div className="doc-grid">
            {catalogue.usedBefore.map((item) => (
              <TemplateCard key={item.id} item={item} onUse={onUse} />
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
