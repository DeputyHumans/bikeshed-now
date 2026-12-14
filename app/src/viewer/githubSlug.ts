// SPDX-License-Identifier: Apache-2.0
// GitHub's anchor for a heading, and the heading a GitHub-style link names in a synced document (SPEC §27).

import { OWN_SELECTOR } from "../brand/dom";

/**
 * Markdown written for GitHub links to its own headings by GitHub's anchors:
 * `#costs`, or `#user-content-costs` as GitHub's page spells the id. Bikeshed
 * names a rendered section by a slug of its own, which an anchor GitHub made
 * often is not, so such a link would land nowhere. In a synced document, a
 * fragment that names no element is read as GitHub reads it instead
 * (`githubAnchor`): GitHub's page puts `user-content-` before every id an
 * author writes, so `#user-content-foo` is first the author's own element
 * `foo`, and only then, as any anchor is, the heading whose GitHub slug it
 * is. Bikeshed's own ids never change, and an element that has the id always
 * wins, so every link that worked still lands where it did.
 *
 * It reads the document and writes nothing to it.
 */

/** What GitHub's slug drops: anything but a letter, a mark, a number, a connector punctuation such as `_`, a hyphen or a space. */
const DROPPED = /[^\p{L}\p{M}\p{N}\p{Pc}\- ]/gu;

/** The prefix GitHub's page puts on every id in what it renders, which a link may carry. */
const USER_CONTENT = "user-content-";

/**
 * GitHub's anchor for a heading's text: lower-cased, with every character it
 * drops removed and each space turned into a hyphen. A repeat of a slug
 * `seen` already holds takes `-1`, `-2` and so on, so one `seen` is used for
 * every heading of a page, in document order.
 */
export function githubSlug(text: string, seen: Map<string, number>): string {
  const base = text.toLowerCase().replace(DROPPED, "").replace(/ /g, "-");
  let slug = base;
  while (seen.has(slug)) {
    const n = (seen.get(base) ?? 0) + 1;
    seen.set(base, n);
    slug = `${base}-${n}`;
  }
  seen.set(slug, 0);
  return slug;
}

/** A heading's text as its author wrote it: words of ours inside it, such as a peer's name, are not counted. */
function authoredText(heading: Element): string {
  let text = "";
  const walker = heading.ownerDocument.createTreeWalker(heading, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (!node.parentElement?.closest(OWN_SELECTOR)) text += node.nodeValue ?? "";
  }
  return text;
}

/** An anchor without GitHub's `user-content-` prefix: what a heading's slug is matched against. */
function unprefixed(id: string): string {
  return id.startsWith(USER_CONTENT) ? id.slice(USER_CONTENT.length) : id;
}

/**
 * GitHub's slug of every heading `h1` to `h6` of `doc`, counted in document
 * order as GitHub does, to the heading that has it. Only the document's own
 * headings count: one in a layer of ours is neither matched nor counted.
 * Each heading's text is read once, so a pass makes this once (`anchorsOf`).
 */
function slugsOf(doc: Document): Map<string, Element> {
  const seen = new Map<string, number>();
  const headings = new Map<string, Element>();
  for (const heading of Array.from(doc.querySelectorAll("h1, h2, h3, h4, h5, h6"))) {
    if (heading.closest(OWN_SELECTOR)) continue;
    // GitHub's numbering never gives two headings one slug.
    headings.set(githubSlug(authoredText(heading), seen), heading);
  }
  return headings;
}

/**
 * The heading of `doc` whose GitHub slug is `id`, without any `user-content-`
 * prefix; null when none has it (`slugsOf`).
 */
export function headingByGitHubSlug(doc: Document, id: string): Element | null {
  const wanted = unprefixed(id);
  return wanted === "" ? null : (slugsOf(doc).get(wanted) ?? null);
}

function decoded(fragment: string): string | null {
  try {
    return decodeURIComponent(fragment);
  } catch {
    return null;
  }
}

/** GitHub's anchors in one document, for one pass: an arrival, a click, or one rewrite of its links. */
export interface GitHubAnchors {
  /** What a GitHub-style anchor `id`, decoded, names, where no element has that id itself (`githubAnchor`). */
  byId(id: string): Element | null;
  /** What a link written as `#fragment` reaches by GitHub's anchors, where the browser finds nothing (`anchorForFragment`). */
  byFragment(fragment: string): Element | null;
}

/**
 * GitHub's anchors in `doc` for one pass. Its headings are slugged the first
 * time a lookup needs them and never again through it, so a pass over a long
 * contents list reads each heading once rather than once per link, and a pass
 * whose fragments all name elements reads none. A pass is short: the page may
 * change after it, and the next pass slugs it again.
 */
export function anchorsOf(doc: Document): GitHubAnchors {
  let slugs: Map<string, Element> | null = null;
  const heading = (id: string) => {
    const wanted = unprefixed(id);
    if (wanted === "") return null;
    slugs ??= slugsOf(doc);
    return slugs.get(wanted) ?? null;
  };
  const byId = (id: string) => {
    const own = id.startsWith(USER_CONTENT) ? id.slice(USER_CONTENT.length) : "";
    return (own === "" ? null : doc.getElementById(own)) ?? heading(id);
  };
  const byFragment = (fragment: string) => {
    const id = decoded(fragment);
    if (fragment === "" || id === null) return null;
    for (const name of new Set([fragment, id])) {
      if (doc.getElementById(name)) return null;
      if (Array.from(doc.getElementsByName(name)).some((el) => el.localName === "a")) return null;
    }
    return byId(id);
  };
  return { byId, byFragment };
}

/**
 * What a GitHub-style anchor `id`, decoded, names in `doc`, where no element
 * has that id itself (the caller's to look for first): for
 * `user-content-<rest>`, the author's own element with the id `<rest>`, since
 * GitHub's page prefixes every id it renders; otherwise, or when there is
 * none, the heading whose GitHub slug it is. Null when it names neither. The
 * arrival, a click and the WebKit fallback all come here, through `anchorsOf`.
 */
export function githubAnchor(doc: Document, id: string): Element | null {
  return anchorsOf(doc).byId(id);
}

/**
 * What a link written as `#fragment` reaches by GitHub's anchors
 * (`githubAnchor`), or null where the browser finds a target of its own: an
 * element with that id, or an `<a>` with that name, as written or decoded.
 * Null for an empty fragment, which goes to the top of the page.
 */
export function anchorForFragment(doc: Document, fragment: string): Element | null {
  return anchorsOf(doc).byFragment(fragment);
}

/**
 * The id a link can name to reach `target`, an anchor's element: its own, or
 * else that of the `<section>` around it, where Bikeshed puts a rendered
 * heading's id. Null when neither has one, or when another element has it
 * first and a link would land there instead.
 */
export function idReaching(target: Element): string | null {
  const doc = target.ownerDocument;
  for (const el of [target, target.closest("section")]) {
    if (el?.id && doc.getElementById(el.id) === el) return el.id;
  }
  return null;
}
