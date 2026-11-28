// SPDX-License-Identifier: Apache-2.0
// What the viewer knows about templates beside the record: a built-in's kind, and what a document wears and was made from (SPEC §25, §26).

import { useEffect, useState } from "react";
import { catalogueItems, designBinding, fetchBuiltIn, fetchCatalogue, type Binding } from "../templates";
import { kindOf, type Kind } from "../workspace/spaces";
import type { DocMeta } from "../types";

/**
 * A member reads `kind` on the record. A reader who is not one reads the
 * public mirror, which does not carry it, so a built-in template read that way
 * is found in the built-in catalogue: the answer every visitor gets, which a
 * cache keeps. Asked only for such a reader.
 */
export function useItemKind(docId: string, meta: DocMeta | null, publicReader: boolean): Kind {
  const [builtIn, setBuiltIn] = useState<Kind | null>(null);
  useEffect(() => {
    setBuiltIn(null);
    if (!publicReader) return;
    let live = true;
    Promise.all([fetchBuiltIn("templates"), fetchBuiltIn("designs")]).then(
      ([templates, designs]) => {
        if (!live) return;
        setBuiltIn(templates.some((i) => i.id === docId) ? "template" : designs.some((i) => i.id === docId) ? "design" : null);
      },
      () => {},
    );
    return () => {
      live = false;
    };
  }, [docId, publicReader]);
  return meta ? kindOf(meta) : builtIn ?? "document";
}

export interface DocumentFacts {
  design: Binding["design"] | null;
  madeFrom: { id: string; title: string; readable: boolean } | null;
}

/**
 * For Details: the design a document wears, for its owner and editors, and the
 * template it was made from, for its owner alone (`POST /design` `op:
 * "binding"`). The template is linked while its owner can still read it,
 * which is when the catalogue still lists it: one they made something from
 * is under Used before for as long as they can (SPEC §26).
 */
export function useDocumentFacts(docId: string, enabled: boolean): DocumentFacts | null {
  const [facts, setFacts] = useState<DocumentFacts | null>(null);
  useEffect(() => {
    setFacts(null);
    if (!enabled) return;
    let live = true;
    void (async () => {
      const binding = await designBinding(docId);
      let madeFrom: DocumentFacts["madeFrom"] = null;
      if (binding.template) {
        const listed = await fetchCatalogue("templates").then(catalogueItems, () => []);
        madeFrom = { ...binding.template, readable: listed.some((i) => i.id === binding.template!.id) };
      }
      if (live) setFacts({ design: binding.design ?? null, madeFrom });
    })().catch(() => {});
    return () => {
      live = false;
    };
  }, [docId, enabled]);
  return facts;
}
