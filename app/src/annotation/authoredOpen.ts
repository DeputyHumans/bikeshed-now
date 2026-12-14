// SPDX-License-Identifier: Apache-2.0
// Whether each <details> in a document was written open: opening one to read or edit what is inside is not an edit of it (SPEC §6a).

/**
 * A browser keeps a section's state in its `open` attribute, the one an
 * author writes to have it start open. So a section opened to edit a line in
 * it, or by the viewer to show a highlight, was saved as `<details open>`,
 * and GitHub got a change nobody made. What the author wrote is noted when
 * the document loads, and for a section that arrives later, from the shared
 * document, when it is built; a save and the shared document use that.
 *
 * Where among its attributes `open` stood is kept too, since one taken off
 * and put back goes last, and that is a change as well.
 *
 * By element, outside the DOM, so it adds nothing to the document. One
 * pasted in is noted as it arrives; one never noted keeps the state it has.
 */
const authored = new WeakMap<Element, { value: string; at: number } | null>();

const isDetails = (el: Element): boolean => el.localName === "details";

/** Is this the state a reader changes by opening a section, and not the author's words. */
export const isSectionState = (el: Element, name: string): boolean => name === "open" && isDetails(el);

/** Note one section as written: as it loaded, as the shared document built it, or as that changed it. */
export function noteSection(el: Element): void {
  if (!isDetails(el)) return;
  const at = Array.from(el.attributes).findIndex((a) => a.name === "open");
  authored.set(el, at < 0 ? null : { value: el.attributes[at].value, at });
}

/** Note every section beneath `root`, as a document that has just loaded has them. */
export function noteSections(root: ParentNode): void {
  root.querySelectorAll("details").forEach(noteSection);
}

/** Note the sections in something just put in the document, itself one or not; one already noted, moved say, stays as it was written. */
export function noteNewSections(node: Node): void {
  if (node.nodeType !== 1) return;
  for (const el of [node as Element, ...Array.from((node as Element).querySelectorAll("details"))]) if (!authored.has(el)) noteSection(el);
}

/** An element's attributes as its author wrote them, a section's own state and not the reader's. */
export function authoredAttributes(el: Element): { name: string; value: string }[] {
  const all = Array.from(el.attributes, ({ name, value }) => ({ name, value }));
  const open = authored.get(el);
  if (open === undefined) return all;
  const rest = all.filter((a) => a.name !== "open");
  if (open) rest.splice(open.at, 0, { name: "open", value: open.value });
  return rest;
}

/** Give the sections of `copy`, an untouched clone of `live`, the state each was written with. */
export function restoreSections(live: ParentNode, copy: ParentNode): void {
  const copies = copy.querySelectorAll("details");
  live.querySelectorAll("details").forEach((el, i) => {
    const open = authored.get(el);
    if (open === undefined) return;
    copies[i].removeAttribute("open");
    if (!open) return;
    // Put back where it stood: what follows it is taken off and set again after it.
    const after = Array.from(copies[i].attributes).slice(open.at);
    for (const a of after) copies[i].removeAttributeNode(a);
    copies[i].setAttribute("open", open.value);
    for (const a of after) copies[i].setAttributeNode(a);
  });
}
