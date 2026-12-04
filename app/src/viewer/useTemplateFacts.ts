// SPDX-License-Identifier: Apache-2.0
// What the viewer knows about templates and designs beside the record: what a document wears, what it was made from, and when its design last changed (SPEC §25, §26).

import { useEffect, useState } from "react";
import { formatDay } from "../expiry";
import { getDoc, getPublicDoc } from "../firestore";
import { catalogueItems, designBinding, fetchCatalogue, type Binding } from "../templates";
import { currentSummary } from "../workspace/tree";

/**
 * What a document wears and, for its owner, the template it was made from
 * (`POST /design` `op: "binding"`), which only its owner and editors are
 * told. Asked once per version, because a restyle is a new version, and kept
 * while the same one is on screen; asked again at a new `revision`, after a
 * restyle that made no version but moved what it wears to a design's latest.
 * Null until it answers, and when it cannot.
 */
export function useBinding(docId: string, enabled: boolean, version: string, revision = 0): Binding | null {
  const key = `${docId}@${version}#${revision}`;
  const [got, setGot] = useState<{ key: string; binding: Binding } | null>(null);
  const have = got?.key === key;
  useEffect(() => {
    if (!enabled || have) return;
    let live = true;
    designBinding(docId).then(
      (binding) => live && setGot({ key, binding }),
      () => {},
    );
    return () => {
      live = false;
    };
  }, [enabled, have, key, docId]);
  return got && got.key === key ? got.binding : null;
}

export interface MadeFrom {
  id: string;
  title: string;
  readable: boolean;
}

/**
 * For Details, the template a document was made from, linked while its owner
 * can still read it, which is when the catalogue still lists it: one they
 * made something from is under Used before for as long as they can (SPEC §26).
 */
export function useMadeFrom(template: Binding["template"] | undefined, enabled: boolean): MadeFrom | null {
  const [listed, setListed] = useState<{ id: string; readable: boolean } | null>(null);
  const id = template?.id ?? null;
  useEffect(() => {
    if (!enabled || !id) return;
    let live = true;
    fetchCatalogue("templates")
      .then(catalogueItems, () => [])
      .then((items) => live && setListed({ id, readable: items.some((i) => i.id === id) }));
    return () => {
      live = false;
    };
  }, [enabled, id]);
  if (!template) return null;
  return { id: template.id, title: template.title, readable: listed?.id === template.id && listed.readable };
}

/**
 * The day a design's current version came out, for the out-of-date chip of a
 * design whose new version carries no note: its record for a member, its
 * projection for anyone else who can read it. Null while unknown.
 */
export function useDesignDay(designId: string | null, enabled: boolean): string | null {
  const [day, setDay] = useState<{ id: string; day: string | null } | null>(null);
  useEffect(() => {
    if (!enabled || !designId) return;
    let live = true;
    void (async () => {
      const meta = await getDoc(designId).catch(() => null);
      const at = meta
        ? (currentSummary(meta).at?.toMillis() ?? null)
        : ((await getPublicDoc(designId).catch(() => null))?.updatedAt ?? null);
      if (live) setDay({ id: designId, day: typeof at === "number" ? formatDay(at) : null });
    })();
    return () => {
      live = false;
    };
  }, [designId, enabled]);
  return day?.id === designId ? day.day : null;
}
