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
