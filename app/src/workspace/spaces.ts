// SPDX-License-Identifier: Apache-2.0
// The three spaces an item lives in: documents, templates and design systems (SPEC §26 "Three spaces").

import type { IconName } from "../components/Icon";

/**
 * What an item is, and so which space it is in. `kind` on a document's or a
 * folder's record is "template" or "design", and absent for a document, so
 * nothing made before spaces moves. Set once, never changed; a folder's is
 * set at its space's root and inherited inside it.
 */
export type Kind = "document" | "template" | "design";

/** The workspace page that is a space's root. Documents keeps the address Everything had. */
export type SpaceView = "everything" | "templates" | "designs";

export function kindOf(item: { kind?: unknown } | null | undefined): Kind {
  const kind = item?.kind;
  return kind === "template" || kind === "design" ? kind : "document";
}

/**
 * What the item open in the viewer is: a member reads `kind` on the record,
 * and a reader who is not one on the projection they read (`public/{docId}`,
 * `POST /unlock`), which carries it too. Nothing else is asked.
 */
export function itemKind(record: { kind?: unknown } | null, projection: { kind?: unknown } | null): Kind {
  return kindOf(record ?? projection);
}

export interface Space {
  /** The space as a person sees it named: the rail, the breadcrumb, "where it is". */
  name: string;
  /** Its root's address. */
  root: string;
  view: SpaceView;
  /** What `POST /folder` calls it, for a folder made at its root. */
  param: "documents" | "templates" | "designs";
  icon: IconName;
  /** The chip that tells one of its items apart in a list that mixes kinds; none for a document. */
  chip: string | null;
  /** One item of the kind, named in words: where every kind is said, as in the Trash's rows (SPEC §4). */
  noun: string;
}

export const SPACE: Record<Kind, Space> = {
  document: { name: "Documents", root: "/everything", view: "everything", param: "documents", icon: "doc", chip: null, noun: "Document" },
  template: { name: "Templates", root: "/templates", view: "templates", param: "templates", icon: "template", chip: "Template", noun: "Template" },
  design: { name: "Design systems", root: "/designs", view: "designs", param: "designs", icon: "design", chip: "Design system", noun: "Design system" },
};

/** In the order the rail lists them. */
export const KINDS: readonly Kind[] = ["document", "template", "design"];

/** The kind whose root a page is, or null for a page that is no space's (Recent, Shared with me, a folder). */
export function kindOfView(view: string): Kind | null {
  return KINDS.find((kind) => SPACE[kind].view === view) ?? null;
}
