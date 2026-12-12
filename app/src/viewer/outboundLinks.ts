// SPDX-License-Identifier: Apache-2.0
// A link out of the document opens beside it instead of replacing it (SPEC §6).

import { LINK_ATTR } from "../brand/dom";
import { refusesListeners } from "./frameWatch";
import { anchorForFragment, anchorsOf, idReaching } from "./githubSlug";

/**
 * Why the viewer handles these clicks at all
 * -----------------------------------------
 * The document is a frame inside the viewer. A link with no target navigates
 * that frame, so a reader who followed one lost the document, its comments and
 * the viewer around it to somebody else's page — often a refusal, since most
 * sites forbid framing. `target="_blank"` was no way out: a sandboxed frame may
 * not open a tab, so those links did nothing.
 *
 * So a click on a link that leaves the document is taken by the viewer and
 * opened in a new tab from the parent, which is never sandboxed. A link within
 * the document scrolls as it always did, and a link to another file of the same
 * version — a bundle's own pages — still navigates the frame.
 *
 * A page synced with GitHub links its neighbours by their paths in the
 * repository, which name no file here. For those the viewer may hold the
 * server's answer (`useSyncedLinks`): a resolver that gives, for the href as
 * the author wrote it, the other document's address in the app or the file
 * on GitHub. Only those two kinds of address are ever followed (`followable`),
 * whatever a resolver says.
 *
 * Such a page also links its own headings as GitHub names them (`#costs`, or
 * `#user-content-costs`), which no element here has as its id, and an
 * author's own ids under GitHub's prefix (`#user-content-foo`). In a synced
 * Markdown document only, a fragment the browser would find nothing for goes
 * where GitHub's page would take it (githubSlug.ts, `githubAnchor`); every
 * fragment the browser can follow is left to it, as before, and so is every
 * fragment of an HTML page, which GitHub serves as source and never slugs.
 */

/** How a document's links are read beyond the browser's own rules. */
export interface LinkOptions {
  /** A synced Markdown document: a fragment that names no element goes where GitHub's anchor would (`githubAnchor`). */
  githubAnchors?: boolean;
}

/** `/content/[~key/][!run/]{docId}/{versionId}/` or `/draft/{docId}/`: one version's files. */
const VERSION_ROOT = /^\/content\/(?:~[^/]+\/)?(?:!run\/)?[^/]+\/[^/]+\/|^\/draft\/[^/]+\//;

/** Does following `href` from the document at `documentUrl` leave it? */
export function leavesDocument(href: string, documentUrl: string): boolean {
  let url: URL;
  let here: URL;
  try {
    url = new URL(href, documentUrl);
    here = new URL(documentUrl);
  } catch {
    return false;
  }
  // mailto:, tel:, javascript: and the rest are the browser's business, and
  // the sandbox already decides which of them may happen.
  if (url.protocol !== "http:" && url.protocol !== "https:") return false;
  if (url.origin !== here.origin) return true;
  if (url.pathname === here.pathname && url.search === here.search) return false;
  const root = VERSION_ROOT.exec(here.pathname)?.[0];
  return !(root && url.pathname.startsWith(root));
}

/**
 * The page a frame shows, as a path inside its version (`sub/page.html`),
 * decoded; null for a frame that is no version's page.
 */
export function entryOf(documentUrl: string): string | null {
  let url: URL;
  try {
    url = new URL(documentUrl);
  } catch {
    return null;
  }
  const root = VERSION_ROOT.exec(url.pathname)?.[0];
  if (!root || url.pathname.length === root.length) return null;
  try {
    return url.pathname.slice(root.length).split("/").map(decodeURIComponent).join("/");
  } catch {
    return null;
  }
}

/** The app's own page of a document, as the server writes one: `/d/` and its encoded address, and perhaps a fragment. */
const APP_PAGE = /^\/d\/[A-Za-z0-9\-_.!~*'()%]+(?:#[^\u0000-\u0020\u007f]*)?$/;

/**
 * What kind of address a resolved link may be followed to: the app's page of
 * a document (`/d/…`, followed in the app), an http or https address (opened
 * beside), or null for anything else, which is never followed. A
 * `javascript:` or `data:` address, a path elsewhere on this site and a
 * protocol-relative one are all null.
 */
export function followable(url: string): "app" | "web" | null {
  if (APP_PAGE.test(url)) {
    // A dot segment, however it is spelt, would climb out of `/d/`.
    let address: string;
    try {
      address = decodeURIComponent(url.slice(3).split("#")[0]);
    } catch {
      return null;
    }
    return address === "." || address === ".." ? null : "app";
  }
  if (!/^https?:\/\//i.test(url)) return null;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "http:" || parsed.protocol === "https:" ? "web" : null;
  } catch {
    return null;
  }
}

/** A resolver's answer for `raw`, when it is one `followable` accepts. */
function resolvedFor(resolve: ((rawHref: string) => string | undefined) | undefined, raw: string): string | undefined {
  const to = resolve?.(raw);
  return typeof to === "string" && followable(to) !== null ? to : undefined;
}

/**
 * Follow an address a reader's click was handed: the app's page of a
 * document in the app, through `go`, the router's navigate, when there is
 * one, and anything else beside it. What the viewer's reading frame and a
 * synced folder's README frame both do with a click `attachOutboundLinks`
 * takes (useAnnotationLayer.ts, components/ReadmeFrame.tsx).
 */
export function follow(url: string, go?: (path: string) => void): void {
  if (go && followable(url) === "app") go(url);
  else openBeside(url);
}

/**
 * Take every click on a link that leaves `doc` and hand its address to `open`.
 * A link `resolve` answers for, by its href as written, is handed the answer
 * instead, when `followable` accepts it. With `githubAnchors`, a click on a
 * fragment the browser would find nothing for scrolls to what GitHub's anchor
 * names, as following it on GitHub would.
 *
 * On the frame's window, in the capture phase, so it runs before anything the
 * document registered and a trusted document's own handlers cannot let the
 * frame navigate first. Only the default action is taken; the click still
 * reaches the document and the annotation layer.
 */
export function attachOutboundLinks(
  doc: Document,
  open: (url: string) => void,
  resolve?: (rawHref: string) => string | undefined,
  options: LinkOptions = {},
): () => void {
  if (refusesListeners(doc)) return retargetOutboundLinks(doc, resolve, options);
  const target: EventTarget = doc.defaultView ?? doc;
  const onClick = (e: Event) => {
    const el = e.target as Element | null;
    const link = el?.closest?.("a[href], area[href]") as HTMLAnchorElement | HTMLAreaElement | null;
    if (!link) return;
    const raw = link.getAttribute("href") ?? "";
    // Written as a fragment, it means this document whatever a <base> says its
    // address resolves to.
    if (raw.startsWith("#")) {
      const anchor = options.githubAnchors ? anchorForFragment(doc, raw.slice(1)) : null;
      if (!anchor) return;
      e.preventDefault();
      anchor.scrollIntoView({ block: "start" });
      return;
    }
    const resolved = resolvedFor(resolve, raw);
    if (resolved !== undefined) {
      e.preventDefault();
      open(resolved);
      return;
    }
    if (!leavesDocument(link.href, doc.URL)) return;
    e.preventDefault();
    open(link.href);
  };
  target.addEventListener("click", onClick, true);
  return () => target.removeEventListener("click", onClick, true);
}

/**
 * Where the frame delivers the viewer no clicks (viewer/frameWatch.ts), the
 * link has to say it for itself: each one that leaves the document gets
 * `target="_blank" rel="noopener noreferrer"`, which the reading frame's
 * `allow-popups-to-escape-sandbox` lets it act on (frameMode.ts), and a link
 * `resolve` answers for also gets the answer as its `href`, an app page made
 * absolute so no `<base>` in the document can send it elsewhere. With
 * `githubAnchors`, a fragment the browser would find nothing for gets the
 * `#<id>` that reaches what GitHub's anchor names (`idReaching`), and
 * keeps its target and rel, since it stays in the document. The author's own
 * `href`, `target` and `rel` are saved in `LINK_ATTR` first, under this
 * page's `MARK`, and put back by the cleanup, by the strip legs
 * (`restoreLinks`) and so before any edit, seed or save, because they are the
 * author's markup, not ours. Reading only: the annotation layer, the one
 * caller in the viewer, runs it in reading mode alone.
 */
export function retargetOutboundLinks(
  doc: Document,
  resolve?: (rawHref: string) => string | undefined,
  options: LinkOptions = {},
): () => void {
  const save = (link: Element, raw: string) =>
    link.setAttribute(LINK_ATTR, JSON.stringify({ by: MARK, href: raw, target: link.getAttribute("target"), rel: link.getAttribute("rel") }));
  const apply = () => {
    // One pass: its headings slugged once, whatever the number of links.
    const anchors = options.githubAnchors ? anchorsOf(doc) : null;
    for (const link of Array.from(doc.querySelectorAll("a[href], area[href]"))) {
      // Ours already, or the author's own attribute of that name, which is
      // theirs to keep: never overwritten, so such a link keeps its own target.
      if (link.hasAttribute(LINK_ATTR)) continue;
      const raw = link.getAttribute("href") ?? "";
      if (raw.startsWith("#")) {
        const anchor = anchors?.byFragment(raw.slice(1)) ?? null;
        const id = anchor ? idReaching(anchor) : null;
        if (id === null) continue;
        save(link, raw);
        link.setAttribute("href", `#${encodeURIComponent(id)}`);
        continue;
      }
      const resolved = resolvedFor(resolve, raw);
      if (resolved === undefined && !leavesDocument((link as HTMLAnchorElement).href, doc.URL)) continue;
      save(link, raw);
      if (resolved !== undefined) link.setAttribute("href", followable(resolved) === "app" ? new URL(resolved, window.location.origin).href : resolved);
      link.setAttribute("target", "_blank");
      link.setAttribute("rel", "noopener noreferrer");
    }
  };
  apply();
  const MO = doc.defaultView?.MutationObserver;
  const observer = MO && doc.body ? new MO(apply) : null;
  if (observer && doc.body) observer.observe(doc.body, { childList: true, subtree: true });
  return () => {
    observer?.disconnect();
    restoreLinks(doc.documentElement);
  };
}

/**
 * This page's mark on every value `retargetOutboundLinks` saves: 128 random
 * bits, made when the viewer loads and never written anywhere a document can
 * read it first. A value is ours only when it carries this mark, so an
 * author's own `LINK_ATTR`, whatever it holds and in whatever shape, is never
 * taken for one: by VALUE, as every strip is, and a value no document can
 * hold (CLAUDE.md, "Five things", item 4).
 */
const MARK = Array.from(globalThis.crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");

/** What `retargetOutboundLinks` saved on `link`, or null when the attribute is absent or is not ours: not under this page's `MARK`. */
function savedLink(link: Element): { href: string; target: string | null; rel: string | null } | null {
  const raw = link.getAttribute(LINK_ATTR);
  if (raw === null) return null;
  try {
    const v = JSON.parse(raw) as unknown;
    if (typeof v !== "object" || v === null || Array.isArray(v)) return null;
    const { by, href, target, rel } = v as { by?: unknown; href?: unknown; target?: unknown; rel?: unknown };
    const ok = (x: unknown) => x === null || typeof x === "string";
    if (Object.keys(v).sort().join(",") !== "by,href,rel,target" || by !== MARK) return null;
    return typeof href === "string" && ok(target) && ok(rel) ? { href, target: target as string | null, rel: rel as string | null } : null;
  } catch {
    return null;
  }
}

/** The href `link` holds as its author wrote it: what `LINK_ATTR` saved while it is retargeted, its own otherwise. */
export function authorHref(link: Element): string | null {
  return savedLink(link)?.href ?? link.getAttribute("href");
}

/**
 * Put the author's own `href`, `target` and `rel` back wherever `LINK_ATTR`
 * saved them, under `root`. By VALUE, like every strip: an author's own
 * attribute of that name, which never carries this page's `MARK`, is left
 * exactly as it is, and so is the link that holds it.
 */
export function restoreLinks(root: ParentNode): void {
  for (const link of Array.from(root.querySelectorAll(`[${LINK_ATTR}]`))) {
    const saved = savedLink(link);
    if (saved === null) continue;
    if (link.getAttribute("href") !== saved.href) link.setAttribute("href", saved.href);
    for (const name of ["target", "rel"] as const) {
      const value = saved[name];
      if (value === null) link.removeAttribute(name);
      else link.setAttribute(name, value);
    }
    link.removeAttribute(LINK_ATTR);
  }
}

/** True when `root` still holds a link this module retargeted. */
export function hasRetargetedLinks(root: ParentNode): boolean {
  return Array.from(root.querySelectorAll(`[${LINK_ATTR}]`)).some((link) => savedLink(link) !== null);
}

/** Open an address in a new tab that cannot reach back into the viewer. */
export function openBeside(url: string): void {
  window.open(url, "_blank", "noopener,noreferrer");
}
