// SPDX-License-Identifier: Apache-2.0
// Opening a section to read or edit what is in it changes neither the saved page nor the shared one (SPEC §6a, §6b).

import { describe, expect, it } from "vitest";
import * as Y from "yjs";

import { bindSync } from "../crdt/sync";
import { noteNewSections, noteSections } from "./authoredOpen";
import { captureAssetTags, serializeCleanHtml } from "./highlighter";

const PAGE = '<details id="shut"><summary>A</summary><p>one</p></details><details class="x" open="" id="ajar"><summary>B</summary><p>two</p></details>';

function loaded(html = PAGE) {
  const doc = document.implementation.createHTMLDocument("");
  doc.body.innerHTML = html;
  const authoredAssets = captureAssetTags(doc);
  noteSections(doc);
  const section = (id: string) => doc.getElementById(id) as HTMLDetailsElement;
  return { doc, section, saved: () => serializeCleanHtml(doc, { authoredAssets }) };
}
const flush = () => new Promise((r) => setTimeout(r, 0));

describe("a save", () => {
  it("keeps each section as it was written, whichever a reader opened or closed, byte for byte", () => {
    const { section, saved } = loaded();
    const before = saved();
    expect(before).toContain(PAGE);
    section("shut").open = true;
    section("ajar").open = false;
    expect(saved()).toBe(before);
    section("ajar").open = true;
    expect(section("ajar").outerHTML, "the browser puts it last").toContain('id="ajar" open=""');
    expect(saved()).toBe(before);
  });

  it("keeps the edit made in a section opened for it, and leaves the page on screen as it is", () => {
    const { section, saved } = loaded();
    section("shut").open = true;
    section("shut").querySelector("p")!.textContent = "edited";
    expect(saved()).toContain('<details id="shut"><summary>A</summary><p>edited</p></details>');
    expect(section("shut").open).toBe(true);
  });

  it("matches sections past one that was removed, and leaves one nobody noted as it is", () => {
    const { doc, section, saved } = loaded('<details id="a"><p>a</p></details><details id="b"><p>b</p></details>');
    section("a").remove();
    section("b").open = true;
    doc.body.insertAdjacentHTML("afterbegin", '<details id="new" open=""><p>n</p></details>');
    expect(saved()).toContain('<details id="new" open=""><p>n</p></details><details id="b"><p>b</p></details>');
  });

  it("exports what is on screen: without the edit path's inventory nothing is put back", () => {
    const { doc, section } = loaded();
    section("shut").open = true;
    expect(serializeCleanHtml(doc)).toContain('<details id="shut" open="">');
  });
});

describe("a section pasted in", () => {
  it("is saved as it was pasted, opened since or not, and one that was only moved as it was written", () => {
    const { doc, section, saved } = loaded();
    doc.body.insertAdjacentHTML("beforeend", '<div id="in"><details id="p"><p>p</p></details></div>');
    section("shut").open = true;
    doc.getElementById("in")!.append(section("shut"));
    noteNewSections(doc.getElementById("in")!);
    section("p").open = true;
    expect(saved()).toContain('<details id="p"><p>p</p></details><details id="shut"><summary>');
  });

  it("is the same in the shared document and in the save of whoever pasted it", async () => {
    const { doc, section, saved } = loaded();
    const sync = bindSync(new Y.Doc().getXmlFragment("body"), doc.body);
    doc.body.insertAdjacentHTML("beforeend", '<details id="p"><p>p</p></details>');
    await flush();
    section("p").open = true;
    await flush();
    expect(sync.html()).toContain('<details id="p"><p>p</p></details>');
    expect(saved()).toContain('<details id="p"><p>p</p></details>');
  });
});

describe("the shared document", () => {
  const bind = (doc: Document, from?: Y.Doc) => {
    const y = new Y.Doc();
    if (from) Y.applyUpdate(y, Y.encodeStateAsUpdate(from));
    return { y, sync: bindSync(y.getXmlFragment("body"), doc.body) };
  };

  it("starts from what was written and hears nothing of a section opened or closed", async () => {
    const { doc, section } = loaded();
    section("shut").open = true;
    const { sync } = bind(doc);
    expect(sync.html()).toBe(PAGE);
    section("ajar").open = false;
    await flush();
    expect(sync.html()).toBe(PAGE);
  });

  it("is still heard for a section's other attributes, and for a new section as it was made", async () => {
    const { doc, section } = loaded();
    const { sync } = bind(doc);
    section("shut").setAttribute("class", "wide");
    doc.body.insertAdjacentHTML("beforeend", '<details open=""><p>n</p></details>');
    await flush();
    expect(sync.html()).toContain('<details id="shut" class="wide">');
    expect(sync.html()).toContain('<details open=""><p>n</p></details>');
  });

  it("gives whoever joins the sections as written, and their own opening reaches neither the others nor their save", async () => {
    const first = loaded();
    const a = bind(first.doc);
    const second = loaded("");
    const b = bind(second.doc, a.y);
    second.section("shut").open = true;
    await flush();
    expect(b.sync.html()).toBe(PAGE);
    expect(second.saved()).toContain(PAGE);
  });

  it("takes a section's state from a peer who does send one", async () => {
    const first = loaded();
    const a = bind(first.doc);
    const el = a.y.getXmlFragment("body").get(0) as Y.XmlElement;
    const peer = new Y.Doc();
    Y.applyUpdate(peer, Y.encodeStateAsUpdate(a.y));
    (peer.getXmlFragment("body").get(0) as Y.XmlElement).setAttribute("open", "");
    Y.applyUpdate(a.y, Y.encodeStateAsUpdate(peer));
    await flush();
    expect(el.getAttribute("open")).toBe("");
    expect(first.saved()).toContain('<details id="shut" open="">');
  });
});
