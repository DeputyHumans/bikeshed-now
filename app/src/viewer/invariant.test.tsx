// SPDX-License-Identifier: Apache-2.0
// Decoration must never reach the bytes that get published (SPEC §6a).

import { useRef, useState } from "react";
import { act, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useAnnotationLayer } from "./useAnnotationLayer";
import { asksSyncedLinks, carriesMarker, followsGitHubAnchors, forgetSyncedLinks, useSyncedLinks } from "./useSyncedLinks";
import { serializeCleanHtml } from "../annotation/highlighter";
import { useInlineEditor } from "./useInlineEditor";
import { useSharedDocument } from "./useSharedDocument";
import { usePeerPresence } from "./usePeerPresence";
import { useSpeakerNotes } from "./useSpeakerNotes";
import { useSuggestionReview } from "./useSuggestionReview";
import { useReadingSession } from "./useReadingSession";
import { ANN_ATTR, HL_CLASS, HL_SELECTOR, HL_STYLE_ID, LINK_ATTR, OWN_ATTR, SUG_ATTR, SUG_LAYER_ID } from "../brand/dom";
import { hasPaint } from "../annotation/paint";
import type { Annotation } from "../types";
import type { FrameMode } from "./frameMode";

/**
 * Vitest loads `app/.env.local`, so a deployment's Realtime Database config
 * leaks in and `useSharedDocument` opens a real socket from a unit test. Stub
 * the transport rather than assert against whatever env happens to exist: what
 * is under test is the BINDING's effect on the document, which needs no peers.
 */
vi.mock("../crdt/rtdb", () => ({
  rtdbLog: () => null,
  clearLog: async () => {},
}));

/**
 * THE test this whole decomposition exists to make possible.
 *
 * The iframe does NOT always remount when edit mode starts: for a document that
 * was already sandboxed, the `src` and the sandbox attribute are both
 * unchanged, so React reuses the element and the editor attaches to the EXACT
 * Document the annotation layer just decorated. Every defence against that is a
 * comment except this one.
 *
 * So the harness below deliberately keeps ONE Document object across the mode
 * change — the hard path — and asserts that what would be published carries
 * nothing this app injected.
 */

/**
 * Typed with the real signature, so the assertion on the posted HTML is a
 * checked one rather than a cast.
 *
 * Defined through `vi.hoisted` because `vi.mock`'s factory is hoisted above
 * every other statement in the file — a plain `const` above it is still in the
 * temporal dead zone when the factory runs.
 */
const { saveDraft } = vi.hoisted(() => ({
  saveDraft: vi.fn(async (_docId: string, _baseVersion: string, _html: string) => ({
    baseVersion: "v1",
    entry: "index.html",
    bytes: 0,
    updatedByEmail: "ana@example.com",
  })),
}));

vi.mock("../edit", async () => {
  const actual = await vi.importActual<typeof import("../edit")>("../edit");
  return { ...actual, saveDraft };
});

/**
 * Where a synced page's links go, as the server would answer for a reader who
 * can open the travel policy (functions/src/lib/github/links.ts). What the
 * answer does to the document is the annotation layer's, and is under test.
 */
const { syncedLinks } = vi.hoisted(() => ({
  syncedLinks: vi.fn(async (_docId: string, _entry: string, _hrefs: string[]) => ({
    "../policies/travel.md#costs": "/d/travel-policy#costs",
    "../elsewhere/x.md": "https://github.com/acme/handbook/blob/main/docs/elsewhere/x.md",
  })),
}));

vi.mock("../github", async (importOriginal) => ({ ...(await importOriginal<typeof import("../github")>()), syncedLinks }));

/**
 * Presence talks to the Realtime Database, which is not the subject here. The
 * OVERLAY is: it is the third class of thing this app puts inside somebody
 * else's document, after highlights and placeholder marks, and the only one
 * that was never in this harness. It is mocked down to a peer who is selecting
 * text, which is all it takes to make the overlay render.
 */
const PEER = {
  uid: "u2",
  email: "bo@example.com",
  name: "Bo",
  color: "#00769b",
  mode: "view" as const,
  focus: { elementId: "s2", exact: "second passage", prefix: "", suffix: "", start: 0, end: 14 },
  viewport: 0,
  composing: null,
  lastChanged: 0,
};

vi.mock("../presence", async () => {
  const actual = await vi.importActual<typeof import("../presence")>("../presence");
  return {
    ...actual,
    joinPresence: () => ({
      setMode: () => {},
      setFocus: () => {},
      setView: () => {},
      setSlide: () => {},
      setFollowing: () => {},
      setComposing: () => {},
      leave: () => {},
    }),
    watchPeers: (_docId: string, _uid: string, cb: (peers: unknown[]) => void) => {
      cb([PEER]);
      return () => {};
    },
    // A count, in the toolbar: nothing of it reaches the document (ADR 0061).
    watchReaders: (_docId: string, cb: (count: number) => void) => {
      cb(2);
      return () => {};
    },
  };
});

function makeDoc(): Document {
  return new DOMParser().parseFromString(
    `<!DOCTYPE html><html><head><style>body{margin:0}</style></head>
     <body><section id="s1"><p>The first passage of the document.</p></section>
     <section id="s2"><p>A second passage, further down.</p></section></body></html>`,
    "text/html",
  );
}

function annotation(annId: string, elementId: string, exact: string): Annotation {
  return {
    annId,
    anchor: { elementId, exact, prefix: "", suffix: "", start: 0, end: exact.length },
    authorUid: "u1",
    authorEmail: "ana@example.com",
    actor: { uid: "u1", email: "ana@example.com", channel: "web" },
    color: "#b5257b",
    resolved: false,
    createdAt: null as never,
  };
}

/**
 * A pending suggestion, whose replacement is shown in the document as
 * generated content. Its text is unmistakable on purpose: if it is ever found
 * in the bytes, it got there as a real node, which is the way a suggestion
 * would publish itself without anybody accepting it (SPEC §22).
 */
const REPLACEMENT = "UNACCEPTED-REPLACEMENT-TEXT";
const SUGGESTION: Annotation = {
  ...annotation("s1x", "s1", "of the document"),
  anchor: { elementId: "s1", exact: "of the document", prefix: "The first passage ", suffix: ".", start: 18, end: 33 },
  suggestion: { replacement: REPLACEMENT, state: "pending" },
};

const ANNOTATIONS = [
  annotation("a1", "s1", "first passage"),
  annotation("a2", "s2", "second passage"),
  SUGGESTION,
];

/**
 * A minimal stand-in for the viewer.
 *
 * The hook DECLARATION ORDER here mirrors DocViewer exactly, and that is the
 * point: effect cleanups run in declaration order before any setup, so every
 * strip has already happened by the time the editor attaches. Reordering these
 * lines is what the test would catch.
 *
 * EVERY hook that puts something in the document has to be here. Presence was
 * not, and that is precisely how the peer overlay reached edit mode in a real
 * browser: the harness mirrored an order it did not contain.
 */
function Harness({
  doc,
  mode,
  reviewing = SUGGESTION.annId,
  sourceLabel,
  saveTo,
}: {
  doc: Document;
  mode: FrameMode;
  reviewing?: string | null;
  /** The source-file editor's label on a settings block, which is the editor's own decoration. */
  sourceLabel?: string;
  saveTo?: (html: string) => Promise<void>;
}) {
  const [selected] = useState<string | null>(null);
  const authoredAssets = useRef<Map<string, number> | null>(null);

  // Reads the page's links and asks where they go; what it answers reaches
  // the document only through the annotation layer below, as in DocViewer.
  const sync = { root: "r1", conn: "c1" };
  const syncedLinkTo = useSyncedLinks({
    enabled: asksSyncedLinks({ signedIn: true, sync, mode }),
    account: "u1",
    docId: "d1",
    version: mode.kind === "reading" && !mode.draft ? mode.versionId : null,
    doc,
    epoch: 1,
  });

  useAnnotationLayer({
    mode,
    doc,
    epoch: 1,
    annotations: ANNOTATIONS,
    selectedId: selected,
    onSelect: () => {},
    // A rendered Markdown page, as the documents here stand for.
    links: carriesMarker(sync) ? { resolve: syncedLinkTo, go: () => {}, githubAnchors: followsGitHubAnchors({ sync, format: "markdown" }) } : undefined,
  });

  usePeerPresence({
    docId: "d1",
    uid: "u1",
    emailLower: "ana@example.com",
    displayName: "Ana",
    doc,
    epoch: 1,
    mode: mode.kind === "editing" ? "edit" : "view",
    enabled: true,
    member: true,
  });

  // Hidden, so it puts its stylesheet in while reading; nothing while editing.
  useSpeakerNotes({ doc, epoch: 1, hidden: true, editing: mode.kind === "editing" });

  // Between the annotation layer and the editor, mirroring DocViewer. This one
  // matters more than the others: it does not merely put something in the
  // document, it COPIES the document to every peer. Decoration that reaches it
  // is not a contaminated save, it is a contaminated document in somebody
  // else's browser.
  useSharedDocument({
    mode,
    doc,
    epoch: 1,
    docId: "d1",
    enabled: true,
  });

  const editor = useInlineEditor({
    mode,
    doc,
    epoch: 1,
    docId: "d1",
    authoredAssets,
    onStale: () => {},
    sourceLabel,
    saveTo,
  });

  // AFTER the editor, mirroring DocViewer: it edits rather than decorates, and
  // marks its target with nothing in the document. Here so that is checked.
  useSuggestionReview({
    mode,
    doc,
    epoch: 1,
    active: reviewing !== null,
    pending: [SUGGESTION],
    currentId: reviewing,
    ready: true,
  });

  // How each part is read (ADR 0062). It listens and measures and puts nothing
  // in the document, so it may come after the editor, as in DocViewer; it is
  // here so that is checked, not assumed.
  useReadingSession({
    docId: "d1",
    versionId: mode.kind === "reading" ? mode.versionId : null,
    doc,
    epoch: 1,
    enabled: mode.kind === "reading" && !mode.draft,
    deck: { paged: false, locate: () => -1 },
  });

  return (
    <button type="button" onClick={() => void editor.flushNow()}>
      flush
    </button>
  );
}

function decorationIn(doc: Document): string[] {
  const found: string[] = [];
  if (doc.querySelector(HL_SELECTOR)) found.push("highlight mark");
  if (doc.querySelector(`[${SUG_ATTR}]`)) found.push("suggestion mark");
  if (hasPaint(doc)) found.push("painted highlight");
  if (doc.body.textContent?.includes(REPLACEMENT)) found.push("suggested text in the document");
  if (doc.getElementById(HL_STYLE_ID)) found.push("highlight stylesheet");
  if (doc.querySelector(`[${LINK_ATTR}]`)) found.push("retargeted link");
  for (const el of Array.from(doc.querySelectorAll(`[${OWN_ATTR}]`))) {
    found.push(`injected ${el.getAttribute(OWN_ATTR)}`);
  }
  return found;
}

describe("the decoration invariant", () => {
  beforeEach(() => {
    saveDraft.mockClear();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("draws highlights while reading", () => {
    const doc = makeDoc();
    render(
      <Harness
        doc={doc}
        mode={{ kind: "reading", versionId: "v1", draft: false, sandboxed: true }}
      />,
    );
    // Painted, so no wrapper is in the text at all (ADR 0043).
    expect(hasPaint(doc)).toBe(true);
    expect(doc.querySelector(HL_SELECTOR)).toBeNull();
    expect(doc.getElementById(HL_STYLE_ID)).not.toBeNull();
    // The suggestion is drawn too, its replacement in a label layer of ours, never as text.
    expect(doc.getElementById(SUG_LAYER_ID)?.getAttribute(OWN_ATTR)).toBe("sug-labels");
    expect(doc.body.textContent).not.toContain(REPLACEMENT);
  });

  it("leaves NOTHING behind when edit mode starts on the SAME document", () => {
    const doc = makeDoc();
    const { rerender } = render(
      <Harness
        doc={doc}
        mode={{ kind: "reading", versionId: "v1", draft: false, sandboxed: true }}
      />,
    );
    expect(decorationIn(doc).length).toBeGreaterThan(0);

    // The hard path: the same Document object, no remount, no reload.
    act(() => {
      rerender(<Harness doc={doc} mode={{ kind: "editing", baseVersion: "v1" }} />);
    });

    expect(decorationIn(doc)).toEqual([]);
    expect(doc.body.getAttribute("contenteditable")).toBe("true");
  });

  it("leaves nothing behind either where the document delivers no events: no retargeted link, no focusable highlight", () => {
    // WebKit delivers the viewer no events from a sandboxed frame, so there
    // the annotation layer also points a leaving link at a new tab
    // (viewer/frameWatch.ts), which is decoration. Painted highlights make
    // nothing focusable: there is no element to focus (ADR 0043).
    const doc = makeDoc();
    doc.body.insertAdjacentHTML("beforeend", `<p><a id="out" href="https://example.com/x" rel="author">out</a></p>`);
    Object.defineProperty(doc, "addEventListener", { configurable: true, value: () => {} });
    const { rerender } = render(
      <Harness
        doc={doc}
        mode={{ kind: "reading", versionId: "v1", draft: false, sandboxed: true }}
      />,
    );
    const out = doc.getElementById("out")!;
    expect(out.getAttribute("target")).toBe("_blank");
    expect(hasPaint(doc)).toBe(true);
    expect(doc.querySelector("[tabindex]")).toBeNull();

    act(() => {
      rerender(<Harness doc={doc} mode={{ kind: "editing", baseVersion: "v1" }} />);
    });

    expect(decorationIn(doc)).toEqual([]);
    expect([out.getAttribute("rel"), out.hasAttribute("target")]).toEqual(["author", false]);
  });

  it("keeps every author href, target and rel byte for byte once a synced page's links were resolved, in edit mode and in what it saves", async () => {
    // Both ways the reading frame follows a link: a click it hears, and,
    // where the engine delivers none, the link's own href, target and rel.
    for (const deaf of [false, true]) {
      forgetSyncedLinks();
      syncedLinks.mockClear();
      saveDraft.mockClear();
      vi.useFakeTimers();
      const doc = makeDoc();
      doc.body.insertAdjacentHTML(
        "beforeend",
        `<p><a id="app" href="../policies/travel.md#costs" target="_self" rel="author">travel</a>
         <a id="gh" href="../elsewhere/x.md">elsewhere</a>
         <a id="out" href="https://example.com/x" rel="external">out</a>
         <a id="frag" href="#s2">down</a></p>`,
      );
      Object.defineProperty(doc, "URL", { configurable: true, value: "https://bikeshed.example/content/d1/v1/index.html" });
      if (deaf) Object.defineProperty(doc, "addEventListener", { configurable: true, value: () => {} });
      const tags = (html: string) => html.match(/<a\b[^>]*>/g) ?? [];
      const authored = tags(doc.body.innerHTML);
      expect(authored).toHaveLength(4);

      const { rerender, getByText, unmount } = render(
        <Harness doc={doc} mode={{ kind: "reading", versionId: "v1", draft: false, sandboxed: true }} />,
      );
      await act(async () => {
        await Promise.resolve();
        await Promise.resolve();
      });
      expect(syncedLinks).toHaveBeenCalledTimes(1);
      if (deaf) {
        // Resolved into the link itself: the case the strip must undo.
        expect(doc.getElementById("app")!.getAttribute("href")).toBe(`${window.location.origin}/d/travel-policy#costs`);
        expect(doc.getElementById("gh")!.getAttribute("href")).toBe("https://github.com/acme/handbook/blob/main/docs/elsewhere/x.md");
      }

      act(() => {
        rerender(<Harness doc={doc} mode={{ kind: "editing", baseVersion: "v1" }} />);
      });
      expect(decorationIn(doc)).toEqual([]);
      expect(tags(serializeCleanHtml(doc)), deaf ? "where no click arrives" : "where clicks arrive").toEqual(authored);

      // Where the frame delivers no events the editor samples it on a timer
      // of its own, which never runs out, so time is moved on, not drained.
      await act(async () => {
        getByText("flush").click();
        await vi.advanceTimersByTimeAsync(5000);
      });
      expect(saveDraft).toHaveBeenCalled();
      expect(tags(saveDraft.mock.calls[0][2])).toEqual(authored);
      unmount();
      vi.useRealTimers();
    }
  });

  it("keeps an author's own data-bshd-link, and the link that carries it, byte for byte through resolving and editing", async () => {
    // Somebody's document may hold an attribute of that name, in the very shape the viewer saves a link in. It is theirs.
    for (const deaf of [false, true]) {
      forgetSyncedLinks();
      saveDraft.mockClear();
      vi.useFakeTimers();
      const doc = makeDoc();
      doc.body.insertAdjacentHTML(
        "beforeend",
        `<p><a id="theirs" href="../policies/travel.md#costs" ${LINK_ATTR}='{"href":"elsewhere.md","target":"_self","rel":null}'>theirs</a>
         <a id="shaped" href="https://example.com/x" target="_blank" rel="noopener noreferrer" ${LINK_ATTR}='{"target":null,"rel":"author"}'>shaped</a>
         <a id="app" href="../policies/travel.md#costs">ours to resolve</a></p>`,
      );
      Object.defineProperty(doc, "URL", { configurable: true, value: "https://bikeshed.example/content/d1/v1/index.html" });
      if (deaf) Object.defineProperty(doc, "addEventListener", { configurable: true, value: () => {} });
      const tags = (html: string) => html.match(/<a\b[^>]*>/g) ?? [];
      const authored = tags(doc.body.innerHTML);

      const { rerender, getByText, unmount } = render(
        <Harness doc={doc} mode={{ kind: "reading", versionId: "v1", draft: false, sandboxed: true }} />,
      );
      await act(async () => {
        await Promise.resolve();
        await Promise.resolve();
      });
      if (deaf) expect(doc.getElementById("app")!.getAttribute("href")).toBe(`${window.location.origin}/d/travel-policy#costs`);

      act(() => {
        rerender(<Harness doc={doc} mode={{ kind: "editing", baseVersion: "v1" }} />);
      });
      expect(tags(doc.body.innerHTML), deaf ? "where no click arrives" : "where clicks arrive").toEqual(authored);
      expect(tags(serializeCleanHtml(doc))).toEqual(authored);
      await act(async () => {
        getByText("flush").click();
        await vi.advanceTimersByTimeAsync(5000);
      });
      expect(saveDraft).toHaveBeenCalled();
      expect(tags(saveDraft.mock.calls[0][2])).toEqual(authored);
      unmount();
      vi.useRealTimers();
    }
  });

  it("keeps a GitHub-style anchor's href byte for byte once it was pointed at its heading, in edit mode and in what it saves", async () => {
    // A synced page's table of contents links its headings by GitHub's slug,
    // which no element here has as its id. Where clicks arrive the click is
    // taken; where none does, the href itself is pointed at the heading's
    // section, which is the case the strip must undo.
    for (const deaf of [false, true]) {
      forgetSyncedLinks();
      saveDraft.mockClear();
      vi.useFakeTimers();
      const doc = makeDoc();
      doc.body.insertAdjacentHTML(
        "beforeend",
        `<section id="travel-costs"><h2>Costs</h2><p>Spend wisely.</p></section>
         <p><a id="toc" href="#costs" rel="author">costs</a>
         <a id="uc" href="#user-content-costs" target="_self">costs</a>
         <a id="own" href="#s2">down</a>
         <a id="prefixed" href="#user-content-s1" rel="bookmark">up</a></p>`,
      );
      Object.defineProperty(doc, "URL", { configurable: true, value: "https://bikeshed.example/content/d1/v1/index.html" });
      if (deaf) Object.defineProperty(doc, "addEventListener", { configurable: true, value: () => {} });
      const tags = (html: string) => html.match(/<a\b[^>]*>/g) ?? [];
      const authored = tags(doc.body.innerHTML);
      expect(authored).toHaveLength(4);

      const { rerender, getByText, unmount } = render(
        <Harness doc={doc} mode={{ kind: "reading", versionId: "v1", draft: false, sandboxed: true }} />,
      );
      await act(async () => {
        await Promise.resolve();
      });
      if (deaf) {
        expect(doc.getElementById("toc")!.getAttribute("href")).toBe("#travel-costs");
        expect(doc.getElementById("uc")!.getAttribute("href")).toBe("#travel-costs");
        // An author's own id under GitHub's prefix.
        expect(doc.getElementById("prefixed")!.getAttribute("href")).toBe("#s1");
      }

      act(() => {
        rerender(<Harness doc={doc} mode={{ kind: "editing", baseVersion: "v1" }} />);
      });
      expect(decorationIn(doc)).toEqual([]);
      expect(tags(doc.body.innerHTML), deaf ? "where no click arrives" : "where clicks arrive").toEqual(authored);
      expect(tags(serializeCleanHtml(doc))).toEqual(authored);

      await act(async () => {
        getByText("flush").click();
        await vi.advanceTimersByTimeAsync(5000);
      });
      expect(saveDraft).toHaveBeenCalled();
      expect(tags(saveDraft.mock.calls[0][2])).toEqual(authored);
      unmount();
      vi.useRealTimers();
    }
  });

  it("does not tear down the editing host when the parent re-renders", async () => {
    /**
     * The bug this pins reached production: typing in edit mode did nothing.
     *
     * DocViewer passes `onStale` as an inline arrow, so it has a new identity
     * every render. It was a dependency of `flush`, which was a dependency of
     * the editor's setup effect — whose CLEANUP removes `contenteditable`. In
     * edit mode the component re-renders constantly (presence, the edit lock,
     * save state), so the editing host was destroyed and rebuilt faster than
     * anyone could type. `keydown` fired; the browser never completed the
     * insertion, so `beforeinput` never fired at all.
     *
     * The assertion is deliberately about the ATTRIBUTE's continuity rather
     * than about render counts: what broke typing was `contenteditable` going
     * away, so that is what is watched.
     */
    const doc = makeDoc();
    const { rerender } = render(
      <Harness doc={doc} mode={{ kind: "reading", versionId: "v1", draft: false, sandboxed: true }} />,
    );
    act(() => {
      rerender(<Harness doc={doc} mode={{ kind: "editing", baseVersion: "v1" }} />);
    });
    expect(doc.body.getAttribute("contenteditable")).toBe("true");

    let touches = 0;
    /**
     * Count the MUTATION RECORDS, not the attribute's state when the callback
     * runs. Observer callbacks are delivered on a microtask, so a remove
     * immediately followed by a re-add looks like "still there" by then — which
     * is exactly how the first version of this test passed with the bug put
     * back. A settled editor touches this attribute zero times.
     *
     * The harness document comes from DOMParser and has no defaultView; jsdom's
     * global observer works across documents.
     */
    const observer = new MutationObserver((records) => {
      for (const r of records) {
        if (r.attributeName === "contenteditable") touches += 1;
      }
    });
    observer.observe(doc.body, { attributes: true, attributeFilter: ["contenteditable"] });

    // Three re-renders in the SAME mode, exactly as a presence heartbeat or a
    // save-state change produces.
    for (let i = 0; i < 3; i += 1) {
      act(() => {
        rerender(<Harness doc={doc} mode={{ kind: "editing", baseVersion: "v1" }} />);
      });
    }
    await act(async () => {
      await Promise.resolve();
    });
    observer.disconnect();

    expect(
      touches,
      "contenteditable was torn down and rebuilt while still editing — a callback prop is a dependency somewhere it must not be",
    ).toBe(0);
    expect(doc.body.getAttribute("contenteditable")).toBe("true");
  });

  it("publishes bytes that carry no trace of this app", async () => {
    vi.useFakeTimers();
    const doc = makeDoc();
    const { rerender, getByText } = render(
      <Harness
        doc={doc}
        mode={{ kind: "reading", versionId: "v1", draft: false, sandboxed: true }}
      />,
    );
    act(() => {
      rerender(<Harness doc={doc} mode={{ kind: "editing", baseVersion: "v1" }} />);
    });

    await act(async () => {
      getByText("flush").click();
      await vi.runAllTimersAsync();
    });

    expect(saveDraft).toHaveBeenCalled();
    const html = saveDraft.mock.calls[0][2];
    for (const artifact of [HL_CLASS, HL_STYLE_ID, ANN_ATTR, OWN_ATTR, SUG_ATTR, SUG_LAYER_ID, "data-bshd-ins", REPLACEMENT, "contenteditable", "spellcheck"]) {
      expect(html, `the draft payload contains ${artifact}`).not.toContain(artifact);
    }
    // The text the suggestion would replace is the author's, and stays.
    expect(html).toContain("of the document");
    // And the author's own content is all still there.
    expect(html).toContain("The first passage of the document.");
    expect(html).toContain('<section id="s2">');
    expect(html).toContain("body{margin:0}");
  });

  it("labels a source file's settings block while it is edited, and saves bytes without the label", async () => {
    // The page the server renders a DESIGN.md as: its front matter a YAML block, first.
    const doc = new DOMParser().parseFromString(
      `<!DOCTYPE html><html><head><style>body{margin:0}</style></head><body><main>
       <section id="preamble"><pre><code class="language-yaml">name: Acme
</code></pre></section>
       <section id="overview"><h2>Overview</h2><p>Plain and warm.</p></section></main></body></html>`,
      "text/html",
    );
    const saved: string[] = [];
    const saveTo = async (html: string) => {
      saved.push(html);
    };
    const { rerender, getByText } = render(
      <Harness doc={doc} mode={{ kind: "editing", baseVersion: "v1" }} reviewing={null} sourceLabel="Tokens" saveTo={saveTo} />,
    );
    const label = doc.querySelector(`style[${OWN_ATTR}="source-label-style"]`);
    expect(label?.textContent).toContain('main > section:first-child > pre:first-child::before');
    expect(label?.textContent).toContain('content: "Tokens"');
    // Generated content, so not in the text the server's serializer reads.
    expect(doc.body.textContent).not.toContain("Tokens");

    await act(async () => {
      getByText("flush").click();
      await Promise.resolve();
    });
    expect(saved).toHaveLength(1);
    expect(saveDraft).not.toHaveBeenCalled();
    for (const artifact of ["Tokens", "source-label", OWN_ATTR, "contenteditable", "spellcheck"]) {
      expect(saved[0], `the saved file contains ${artifact}`).not.toContain(artifact);
    }
    expect(saved[0]).toContain("name: Acme");

    act(() => {
      rerender(<Harness doc={doc} mode={{ kind: "reading", versionId: "v1", draft: false, sandboxed: true }} reviewing={null} sourceLabel="Tokens" saveTo={saveTo} />);
    });
    expect(doc.querySelector(`style[${OWN_ATTR}="source-label-style"]`)).toBeNull();
  });

  it("the review pass marks its target without writing to the document", async () => {
    const doc = makeDoc();
    const { rerender } = render(<Harness doc={doc} mode={{ kind: "editing", baseVersion: "v1" }} reviewing={null} />);
    await act(async () => {
      await Promise.resolve();
    });
    // Every mutation from here on would be the review pass's, and it must make
    // none: what the CRDT observer sees, every peer gets.
    let mutations = 0;
    const observer = new MutationObserver((records) => (mutations += records.length));
    observer.observe(doc.documentElement, { subtree: true, childList: true, attributes: true, characterData: true });
    act(() => {
      rerender(<Harness doc={doc} mode={{ kind: "editing", baseVersion: "v1" }} reviewing={SUGGESTION.annId} />);
    });
    act(() => {
      rerender(<Harness doc={doc} mode={{ kind: "editing", baseVersion: "v1" }} reviewing={null} />);
    });
    await act(async () => {
      await Promise.resolve();
    });
    observer.disconnect();
    expect(mutations).toBe(0);
    expect(decorationIn(doc)).toEqual([]);
  });

  it("measures how a document is read without writing to it, through reading, clicks, selections and editing (ADR 0062)", async () => {
    vi.useFakeTimers();
    // A frame's document, with a window of its own, as the collector attaches
    // only to one: the parsed documents above have none, and it would measure nothing.
    const frame = document.createElement("iframe");
    document.body.appendChild(frame);
    const doc = frame.contentDocument!;
    doc.open();
    doc.write(`<!DOCTYPE html><html><head><style>body{margin:0}</style></head><body>
      <h2 id="a">First part</h2><p>The first passage of the document.</p><details><summary>More</summary><p>Folded.</p></details>
      <h2 id="b">Second part</h2><p>A second passage, further down.</p><a href="#a">Back up</a></body></html>`);
    doc.close();
    const reading = { kind: "reading", versionId: "v1", draft: false, sandboxed: false } as const;
    const { rerender } = render(<Harness doc={doc} mode={reading} reviewing={null} />);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5_000);
    });
    const before = doc.documentElement.outerHTML;
    let mutations = 0;
    const observer = new MutationObserver((records) => (mutations += records.length));
    observer.observe(doc.documentElement, { subtree: true, childList: true, attributes: true, characterData: true });

    await act(async () => {
      const p = doc.querySelector("p")!;
      for (let i = 0; i < 4; i++) p.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, detail: 1, clientX: 10, clientY: 10 }));
      const range = doc.createRange();
      range.selectNodeContents(p);
      doc.getSelection()?.addRange(range);
      doc.dispatchEvent(new Event("selectionchange"));
      doc.dispatchEvent(new MouseEvent("mousemove", { bubbles: true, clientX: 20, clientY: 20 }));
      await vi.advanceTimersByTimeAsync(5_000);
    });
    observer.disconnect();
    expect(mutations, "the collector wrote to the document while measuring it").toBe(0);
    doc.getSelection()?.removeAllRanges();

    // Into editing and back: the collector lets go and comes back with nothing left behind.
    act(() => {
      rerender(<Harness doc={doc} mode={{ kind: "editing", baseVersion: "v1" }} reviewing={null} />);
    });
    act(() => {
      rerender(<Harness doc={doc} mode={reading} reviewing={null} />);
    });
    // Reading draws its own decoration both times; what differs would be the collector's.
    expect(doc.documentElement.outerHTML.replace(/ contenteditable="[^"]*"| spellcheck="[^"]*"/g, "")).toBe(before);
    frame.remove();
  });

  it("restores highlights when editing stops", () => {
    const doc = makeDoc();
    const { rerender } = render(
      <Harness
        doc={doc}
        mode={{ kind: "reading", versionId: "v1", draft: false, sandboxed: true }}
      />,
    );
    act(() => {
      rerender(<Harness doc={doc} mode={{ kind: "editing", baseVersion: "v1" }} />);
    });
    act(() => {
      rerender(
        <Harness
          doc={doc}
          mode={{ kind: "reading", versionId: "v1", draft: true, sandboxed: true }}
        />,
      );
    });
    expect(hasPaint(doc)).toBe(true);
    expect(doc.body.getAttribute("contenteditable")).toBeNull();
  });

  it("never has both layers active at once", () => {
    /**
     * Leg 1 of the four defences: both hooks derive `enabled` from the SAME
     * tagged union, so they cannot both be on. That is strictly stronger than
     * three independent `if (editing) return` guards, which drift apart one
     * commit at a time.
     */
    const doc = makeDoc();
    const { rerender } = render(
      <Harness doc={doc} mode={{ kind: "editing", baseVersion: "v1" }} />,
    );
    expect(doc.querySelector(HL_SELECTOR)).toBeNull();
    act(() => {
      rerender(
        <Harness
          doc={doc}
          mode={{ kind: "reading", versionId: "v1", draft: false, sandboxed: true }}
        />,
      );
    });
    expect(doc.body.getAttribute("contenteditable")).toBeNull();
  });
});
