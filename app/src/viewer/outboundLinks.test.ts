// SPDX-License-Identifier: Apache-2.0
// A link out of the document opens beside it instead of replacing it (SPEC §6).

import { afterEach, describe, expect, it, vi } from "vitest";
import { attachOutboundLinks, authorHref, entryOf, followable, hasRetargetedLinks, leavesDocument, restoreLinks, retargetOutboundLinks } from "./outboundLinks";
import { serializeCleanHtml } from "../annotation/highlighter";
import { LINK_ATTR } from "../brand/dom";

const DOC = "https://bikeshed.example/content/d1/v2/index.html";
const KEYED = "https://bikeshed.example/content/~tok_123/d1/v2/index.html";

describe("leavesDocument", () => {
  it("is true for another site", () => {
    expect(leavesDocument("https://example.com/report", DOC)).toBe(true);
  });

  it("is true for the deployment's own app, which would load inside the frame", () => {
    expect(leavesDocument("https://bikeshed.example/d/other-doc", DOC)).toBe(true);
  });

  it("is true for another version of the same document", () => {
    expect(leavesDocument("https://bikeshed.example/content/d1/v1/index.html", DOC)).toBe(true);
  });

  it("is false for a passage in the document itself", () => {
    expect(leavesDocument(`${DOC}#rollout-plan`, DOC)).toBe(false);
  });

  it("is false for another file of the same version, which is the bundle's own navigation", () => {
    expect(leavesDocument("https://bikeshed.example/content/d1/v2/appendix.html", DOC)).toBe(false);
    expect(leavesDocument("https://bikeshed.example/content/~tok_123/d1/v2/appendix.html", KEYED)).toBe(
      false,
    );
  });

  it("is false for a draft's own files", () => {
    const draft = "https://bikeshed.example/draft/d1/index.html?r=3";
    expect(leavesDocument("https://bikeshed.example/draft/d1/appendix.html", draft)).toBe(false);
  });

  it("leaves every scheme but http and https to the browser", () => {
    expect(leavesDocument("mailto:ana@example.com", DOC)).toBe(false);
    expect(leavesDocument("javascript:void(0)", DOC)).toBe(false);
  });
});

const frames: HTMLIFrameElement[] = [];

function mountFrame(body: string): Document {
  const frame = document.createElement("iframe");
  document.body.appendChild(frame);
  frames.push(frame);
  const doc = frame.contentDocument!;
  doc.open();
  doc.write(`<!doctype html><body>${body}</body>`);
  doc.close();
  return doc;
}

afterEach(() => {
  frames.splice(0).forEach((f) => f.remove());
});

function click(doc: Document, selector: string): MouseEvent {
  const event = new MouseEvent("click", { bubbles: true, cancelable: true });
  doc.querySelector(selector)!.dispatchEvent(event);
  return event;
}

describe("attachOutboundLinks", () => {
  it("opens a link to another site beside the document and keeps the frame where it is", () => {
    // A sandboxed frame cannot open a tab, so a plain link replaced the
    // document inside the viewer, and target="_blank" did nothing at all.
    const doc = mountFrame(`<a id="out" href="https://example.com/x" target="_blank"><b id="in">x</b></a>`);
    const open = vi.fn();
    attachOutboundLinks(doc, open);
    expect(click(doc, "#out").defaultPrevented).toBe(true);
    expect(click(doc, "#in").defaultPrevented).toBe(true);
    expect(open.mock.calls).toEqual([["https://example.com/x"], ["https://example.com/x"]]);
  });

  it("leaves a link within the document alone", () => {
    const doc = mountFrame(`<a id="here" href="#section">here</a>`);
    const open = vi.fn();
    attachOutboundLinks(doc, open);
    expect(click(doc, "#here").defaultPrevented).toBe(false);
    expect(open).not.toHaveBeenCalled();
  });

  it("stops when detached", () => {
    const doc = mountFrame(`<a id="out" href="https://example.com/x">x</a>`);
    const open = vi.fn();
    attachOutboundLinks(doc, open)();
    expect(click(doc, "#out").defaultPrevented).toBe(false);
    expect(open).not.toHaveBeenCalled();
  });
});

describe("followable", () => {
  it("is the app's own document page, or an http or https address, and nothing else", () => {
    expect(followable("/d/travel-policy")).toBe("app");
    expect(followable("/d/travel-policy#costs")).toBe("app");
    expect(followable("/d/caf%C3%A9#Caf%C3%A9-cr%C3%A8me")).toBe("app");
    expect(followable("https://github.com/acme/handbook/blob/main/docs/x.md#a")).toBe("web");
    expect(followable("http://127.0.0.1:9999/acme/handbook/blob/main/x.md")).toBe("web");
    for (const url of [
      "javascript:alert(1)",
      "JavaScript:alert(1)",
      " javascript:alert(1)",
      "data:text/html,x",
      "//evil.example/d/x",
      "/d//evil.example",
      "/d/",
      "/d/x/../../content/d1/v1/index.html",
      "/d/..",
      "/d/%2e%2E#x",
      "/d/%zz",
      "/content/d1/v1/index.html",
      "/d/x?k=1",
      "/d/x#a b",
      "d/x",
      "",
      "mailto:ana@example.com",
    ]) {
      expect(followable(url), url).toBeNull();
    }
  });
});

describe("entryOf", () => {
  it("is the frame's page inside its version, decoded, or null where the frame is no version's", () => {
    expect(entryOf("https://bikeshed.example/content/d1/v2/index.html")).toBe("index.html");
    expect(entryOf("https://bikeshed.example/content/~tok_1/!run/d1/v2/sub/my%20page.html#x")).toBe("sub/my page.html");
    expect(entryOf("https://bikeshed.example/draft/d1/README.html?r=3")).toBe("README.html");
    expect(entryOf("https://bikeshed.example/content/d1/v2/")).toBeNull();
    expect(entryOf("https://bikeshed.example/d/travel")).toBeNull();
    expect(entryOf("https://bikeshed.example/content/d1/v2/%zz.html")).toBeNull();
    expect(entryOf("about:blank")).toBeNull();
  });
});

/**
 * A synced page's links, as Markdown wrote them: by their paths in the
 * repository, which the server has resolved for this reader (functions/src/lib/github/links.ts).
 */
const SYNCED = `<a id="app" href="../policies/travel.md#costs" target="_self" rel="author">travel</a>
  <a id="gh" href="../elsewhere/x.md">elsewhere</a>
  <a id="bad" href="../worse.md" rel="next">worse</a>
  <a id="out" href="https://example.com/y">out</a>
  <a id="frag" href="#costs">costs</a>`;
const RESOLVED: Record<string, string> = {
  "../policies/travel.md#costs": "/d/travel-policy#costs",
  "../elsewhere/x.md": "https://github.com/acme/handbook/blob/main/docs/elsewhere/x.md",
  // Whatever a server says, nothing but an app page or an http(s) address is followed.
  "../worse.md": "javascript:alert(1)",
};
const resolve = (raw: string) => (Object.hasOwn(RESOLVED, raw) ? RESOLVED[raw] : undefined);

describe("a link between synced pages, resolved by the server", () => {
  it("hands a resolved app page and a resolved GitHub file to open, and keeps the frame where it is", () => {
    const doc = mountFrame(SYNCED);
    const open = vi.fn();
    attachOutboundLinks(doc, open, resolve);
    expect(click(doc, "#app").defaultPrevented).toBe(true);
    expect(click(doc, "#gh").defaultPrevented).toBe(true);
    expect(click(doc, "#frag").defaultPrevented).toBe(false);
    expect(open.mock.calls).toEqual([["/d/travel-policy#costs"], ["https://github.com/acme/handbook/blob/main/docs/elsewhere/x.md"]]);
  });

  it("follows no answer that is neither, and the link behaves as it did before", () => {
    const doc = mountFrame(SYNCED);
    const open = vi.fn();
    attachOutboundLinks(doc, open, resolve);
    click(doc, "#bad");
    expect(open.mock.calls.flat().join(" ")).not.toContain("javascript");
  });

  it("without a resolver, opens nothing new", () => {
    const doc = mountFrame(SYNCED);
    const open = vi.fn();
    attachOutboundLinks(doc, open);
    click(doc, "#app");
    expect(open.mock.calls.flat().join(" ")).not.toContain("/d/travel-policy");
  });
});

describe("a link between synced pages, where no click arrives", () => {
  /** WebKit, in a frame sandboxed without scripts: every listener the parent adds is accepted and never called (frameWatch.ts). */
  function deafFrame(body: string): Document {
    const doc = mountFrame(body);
    const never = () => {};
    Object.defineProperty(doc, "addEventListener", { configurable: true, value: never });
    Object.defineProperty(doc.defaultView!, "addEventListener", { configurable: true, value: never });
    return doc;
  }
  const tags = (html: string) => html.match(/<a\b[^>]*>/g) ?? [];

  it("sets the resolved href with the target, and puts the author's href, target and rel back", () => {
    const doc = deafFrame(SYNCED);
    const authored = tags(doc.body.innerHTML);
    const detach = attachOutboundLinks(doc, vi.fn(), resolve);
    const app = doc.getElementById("app")!;
    const gh = doc.getElementById("gh")!;
    expect([app.getAttribute("href"), app.getAttribute("target"), app.getAttribute("rel")]).toEqual([
      `${window.location.origin}/d/travel-policy#costs`,
      "_blank",
      "noopener noreferrer",
    ]);
    expect(gh.getAttribute("href")).toBe("https://github.com/acme/handbook/blob/main/docs/elsewhere/x.md");
    // Never an answer that is neither an app page nor an http(s) address.
    expect(doc.getElementById("bad")!.getAttribute("href")).toBe("../worse.md");
    // A fragment alone scrolls as it always did.
    expect(doc.getElementById("frag")!.hasAttribute(LINK_ATTR)).toBe(false);
    // The page's own links are still asked about as the author wrote them.
    expect(authorHref(app)).toBe("../policies/travel.md#costs");

    // What a save writes is the author's markup, byte for byte.
    expect(tags(serializeCleanHtml(doc))).toEqual(authored);
    detach();
    expect(tags(doc.body.innerHTML)).toEqual(authored);
  });

  it("re-applies to a link the page adds later, and restores by value", () => {
    const doc = mountFrame(SYNCED);
    const authored = tags(doc.body.innerHTML);
    const undo = retargetOutboundLinks(doc, resolve);
    expect(doc.getElementById("app")!.getAttribute("href")).toBe(`${window.location.origin}/d/travel-policy#costs`);
    restoreLinks(doc);
    expect(tags(doc.body.innerHTML)).toEqual(authored);
    undo();
    expect(tags(doc.body.innerHTML)).toEqual(authored);
  });

  it("leaves an author's own attribute of that name exactly as it is, whatever it holds, through resolving, saving and detaching", () => {
    // Look-alikes of every shape this module has written, on links it would otherwise retarget or resolve.
    const theirs = `<a id="two" href="https://example.com/z" target="_blank" rel="noopener noreferrer" ${LINK_ATTR}='{"target":"_self","rel":null}'>z</a>
      <a id="three" href="../policies/travel.md#costs" ${LINK_ATTR}='{"href":"y.md","target":null,"rel":null}'>y</a>
      <a id="extra" href="x.md" ${LINK_ATTR}='{"href":"y.md","target":null,"rel":null,"extra":1}'>x</a>`;
    const doc = deafFrame(`${theirs}<a id="app" href="../policies/travel.md#costs">travel</a>`);
    const authored = tags(doc.body.innerHTML);
    const detach = attachOutboundLinks(doc, vi.fn(), resolve);
    // Ours is resolved; theirs never is.
    expect(doc.getElementById("app")!.getAttribute("href")).toBe(`${window.location.origin}/d/travel-policy#costs`);
    expect(doc.getElementById("three")!.getAttribute("href")).toBe("../policies/travel.md#costs");
    expect(authorHref(doc.getElementById("three")!)).toBe("../policies/travel.md#costs");
    expect(hasRetargetedLinks(doc)).toBe(true);
    expect(tags(serializeCleanHtml(doc))).toEqual(authored);
    restoreLinks(doc);
    expect(tags(doc.body.innerHTML)).toEqual(authored);
    expect(hasRetargetedLinks(doc)).toBe(false);
    detach();
    expect(tags(doc.body.innerHTML)).toEqual(authored);
  });

  it("knows its own saved values by a mark no document can hold, never by their shape", () => {
    const doc = deafFrame(`<a id="app" href="../policies/travel.md#costs" rel="author">travel</a>`);
    const detach = attachOutboundLinks(doc, vi.fn(), resolve);
    const app = doc.getElementById("app")!;
    const saved = JSON.parse(app.getAttribute(LINK_ATTR)!) as Record<string, unknown>;
    expect(Object.keys(saved).sort()).toEqual(["by", "href", "rel", "target"]);
    expect(saved).toMatchObject({ href: "../policies/travel.md#costs", target: null, rel: "author" });
    expect(saved.by).toMatch(/^[0-9a-f]{32}$/);
    // The same values under any other mark are somebody else's.
    const copy = doc.createElement("a");
    copy.setAttribute("href", "elsewhere.md");
    copy.setAttribute(LINK_ATTR, JSON.stringify({ ...saved, by: "0".repeat(32) }));
    doc.body.appendChild(copy);
    restoreLinks(doc);
    expect(app.getAttribute("href")).toBe("../policies/travel.md#costs");
    expect(app.hasAttribute(LINK_ATTR)).toBe(false);
    expect([copy.getAttribute("href"), JSON.parse(copy.getAttribute(LINK_ATTR)!).by]).toEqual(["elsewhere.md", "0".repeat(32)]);
    detach();
  });
});

/**
 * A synced Markdown page as the server renders it, with links GitHub's own
 * pages would follow: by GitHub's slug of a heading, with or without its
 * `user-content-` prefix. Bikeshed's ids are on the sections; a heading has
 * none unless its author gave it one.
 */
const ANCHORED = `<nav><a id="toc" href="#costs">Costs</a> <a id="uc" href="#user-content-costs" rel="author">Costs</a>
  <a id="half" href="#half-price" target="_self">Half</a> <a id="mine" href="#spending-money">Spending</a>
  <a id="own" href="#notes">Notes</a> <a id="named" href="#old">Old</a> <a id="none" href="#nowhere">Nowhere</a>
  <a id="inst" href="#user-content-install">Install</a></nav>
  <a name="old"></a>
  <section id="setup"><h2>Install</h2></section><p><a id="install"></a>Run the installer.</p>
  <section id="travel-costs"><h2>Costs</h2><p>Spend wisely.</p></section>
  <section id="50%-off"><h2>Half price</h2><p>Sometimes.</p></section>
  <section id="spend"><h2 id="spend-heading">Spending money</h2><p>Less.</p></section>
  <section id="notes"><h2>Notes</h2><p>One.</p></section>`;

describe("a GitHub-style anchor in a synced document", () => {
  /** jsdom lays nothing out and has no `scrollIntoView`: what is asserted is the call, and on which element. */
  function scrolling(doc: Document) {
    const scroll = vi.fn();
    doc.defaultView!.Element.prototype.scrollIntoView = scroll;
    return scroll;
  }

  it("takes a click to the heading GitHub's slug names, and leaves every fragment the browser can follow alone", () => {
    const doc = mountFrame(ANCHORED);
    const scroll = scrolling(doc);
    const open = vi.fn();
    attachOutboundLinks(doc, open, undefined, { githubAnchors: true });
    for (const id of ["toc", "uc"]) {
      scroll.mockClear();
      expect(click(doc, `#${id}`).defaultPrevented, id).toBe(true);
      expect(scroll.mock.contexts, id).toEqual([doc.querySelector("#travel-costs h2")]);
      expect(scroll).toHaveBeenCalledWith({ block: "start" });
    }
    // GitHub's prefix on an author's own id goes to that element, before the heading it would also slug to.
    scroll.mockClear();
    expect(click(doc, "#inst").defaultPrevented).toBe(true);
    expect(scroll.mock.contexts).toEqual([doc.getElementById("install")]);
    scroll.mockClear();
    // An element of that id, an <a> of that name, and a slug no heading has: the browser's, as before.
    for (const id of ["own", "named", "none"]) expect(click(doc, `#${id}`).defaultPrevented, id).toBe(false);
    expect(scroll).not.toHaveBeenCalled();
    expect(open).not.toHaveBeenCalled();
  });

  it("does nothing new in a document that is not synced", () => {
    const doc = mountFrame(ANCHORED);
    const scroll = scrolling(doc);
    attachOutboundLinks(doc, vi.fn());
    attachOutboundLinks(doc, vi.fn(), undefined, { githubAnchors: false });
    expect(click(doc, "#toc").defaultPrevented).toBe(false);
    expect(click(doc, "#uc").defaultPrevented).toBe(false);
    expect(scroll).not.toHaveBeenCalled();
  });

  describe("where no click arrives", () => {
    function deafFrame(body: string): Document {
      const doc = mountFrame(body);
      const never = () => {};
      Object.defineProperty(doc, "addEventListener", { configurable: true, value: never });
      Object.defineProperty(doc.defaultView!, "addEventListener", { configurable: true, value: never });
      return doc;
    }
    const tags = (html: string) => html.match(/<a\b[^>]*>/g) ?? [];

    it("points the link at the id its heading is reached by, saved under this page's mark, and puts the author's href back", () => {
      const doc = deafFrame(ANCHORED);
      const authored = tags(doc.body.innerHTML);
      const detach = attachOutboundLinks(doc, vi.fn(), undefined, { githubAnchors: true });
      const href = (id: string) => doc.getElementById(id)!.getAttribute("href");
      // The heading's section, which holds no id of its own; the heading's own id where it has one; encoded.
      expect([href("toc"), href("uc"), href("mine"), href("half"), href("inst")]).toEqual(["#travel-costs", "#travel-costs", "#spend-heading", "#50%25-off", "#install"]);
      // A fragment link stays in the document: no new tab, and the author's target and rel as they were.
      const uc = doc.getElementById("uc")!;
      expect([uc.getAttribute("rel"), uc.hasAttribute("target"), doc.getElementById("half")!.getAttribute("target")]).toEqual(["author", false, "_self"]);
      const saved = JSON.parse(uc.getAttribute(LINK_ATTR)!) as Record<string, unknown>;
      expect(saved).toMatchObject({ href: "#user-content-costs", target: null, rel: "author" });
      expect(saved.by).toMatch(/^[0-9a-f]{32}$/);
      expect(authorHref(uc)).toBe("#user-content-costs");
      // Whatever the browser can follow itself is left exactly as it is.
      for (const id of ["own", "named", "none"]) expect(doc.getElementById(id)!.hasAttribute(LINK_ATTR), id).toBe(false);
      expect([href("own"), href("named"), href("none")]).toEqual(["#notes", "#old", "#nowhere"]);

      expect(tags(serializeCleanHtml(doc))).toEqual(authored);
      restoreLinks(doc);
      expect(tags(doc.body.innerHTML)).toEqual(authored);
      expect(hasRetargetedLinks(doc)).toBe(false);
      detach();
      expect(tags(doc.body.innerHTML)).toEqual(authored);
    });

    /** A long contents list: five headings, a link to each by GitHub's slug, one to nowhere and one to an id the page has. */
    const LONG = `${[0, 1, 2, 3, 4].map((i) => `<a href="#part-${i}">${i}</a>`).join("")}<a href="#nowhere">x</a><a href="#s0">own</a>
      ${[0, 1, 2, 3, 4].map((i) => `<section id="s${i}"><h2>Part ${i}</h2></section>`).join("")}`;

    it("reads each heading's text once per pass, however many links it points", () => {
      const doc = deafFrame(LONG);
      // One walk of a heading's text is one slug of it.
      const walks = vi.spyOn(doc, "createTreeWalker");
      const detach = attachOutboundLinks(doc, vi.fn(), undefined, { githubAnchors: true });
      expect(Array.from(doc.querySelectorAll("a")).map((a) => a.getAttribute("href"))).toEqual(["#s0", "#s1", "#s2", "#s3", "#s4", "#nowhere", "#s0"]);
      expect(walks).toHaveBeenCalledTimes(5);
      detach();
    });

    it("reads no heading in a pass whose fragments the browser can follow itself", () => {
      const doc = deafFrame(`<a href="#s0">own</a><a href="#s1">own</a><section id="s0"><h2>A</h2></section><section id="s1"><h2>B</h2></section>`);
      const walks = vi.spyOn(doc, "createTreeWalker");
      attachOutboundLinks(doc, vi.fn(), undefined, { githubAnchors: true })();
      expect(walks).not.toHaveBeenCalled();
    });

    it("rewrites nothing in a document that is not synced", () => {
      const doc = deafFrame(ANCHORED);
      const authored = doc.body.innerHTML;
      const detach = attachOutboundLinks(doc, vi.fn());
      expect(doc.body.innerHTML).toBe(authored);
      detach();
      retargetOutboundLinks(doc, undefined, { githubAnchors: false })();
      expect(doc.body.innerHTML).toBe(authored);
    });
  });
});
