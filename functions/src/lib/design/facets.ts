// SPDX-License-Identifier: Apache-2.0
// What a picker filters a design by, derived from its own tokens at publish so nobody tags anything (SPEC §25).

import type { Vocabulary } from "./vocabulary";

/** The ground a design is drawn on, as its light scheme lays it. */
export type Ground = "light" | "dark";
/** The band its primary colour sits in; neutral when it has hardly any colour. */
export const HUES = ["red", "orange", "yellow", "green", "teal", "blue", "violet", "pink", "neutral"] as const;
export type Hue = (typeof HUES)[number];
/** Its headings' kind of face. */
export const TYPES = ["serif", "sans", "mono", "display"] as const;
export type TypeKind = (typeof TYPES)[number];
/** How much it commits to colour and effect. */
export const ENERGIES = ["calm", "lively", "loud"] as const;
export type Energy = (typeof ENERGIES)[number];

export interface DesignFacets {
  ground: Ground;
  hue: Hue;
  type: TypeKind;
  energy: Energy;
}

/** sRGB hex to OKLab's lightness, chroma and hue (degrees), as CSS Color 4 defines OKLCH. */
export function oklchOf(hex: string): { l: number; c: number; h: number } | null {
  const m = /^#([0-9a-f]{6})/i.exec(hex.trim());
  if (!m) return null;
  const n = parseInt(m[1], 16);
  const lin = (v: number) => {
    const s = v / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  const [r, g, b] = [lin((n >> 16) & 255), lin((n >> 8) & 255), lin(n & 255)];
  const l_ = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m_ = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s_ = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const L = 0.2104542553 * l_ + 0.793617785 * m_ - 0.0040720468 * s_;
  const A = 1.9779984951 * l_ - 2.428592205 * m_ + 0.4505937099 * s_;
  const B = 0.0259040371 * l_ + 0.7827717662 * m_ - 0.808675766 * s_;
  const h = (Math.atan2(B, A) * 180) / Math.PI;
  return { l: L, c: Math.hypot(A, B), h: h < 0 ? h + 360 : h };
}

/** The hue band of a colour, by OKLCH hue; under 0.04 of chroma it is neutral. */
export function hueBand(hex: string): Hue {
  const o = oklchOf(hex);
  if (!o || o.c < 0.04) return "neutral";
  // Measured, not guessed: reds sit at 26 to 30 degrees, raspberries and pinks from 350 round to 12.
  const h = o.h;
  if (h >= 15 && h < 45) return "red";
  if (h >= 45 && h < 80) return "orange";
  if (h >= 80 && h < 120) return "yellow";
  if (h >= 120 && h < 170) return "green";
  if (h >= 170 && h < 225) return "teal";
  if (h >= 225 && h < 280) return "blue";
  if (h >= 280 && h < 320) return "violet";
  return "pink";
}

/** A font stack's kind, by the generic family it falls back to. */
export function typeKind(stack: string): TypeKind {
  const generics = stack.toLowerCase().split(",").map((s) => s.trim().replace(/^["']|["']$/g, ""));
  if (generics.includes("monospace") || generics.includes("ui-monospace")) return "mono";
  if (generics.includes("cursive") || generics.includes("fantasy")) return "display";
  if (generics.includes("serif") || generics.includes("ui-serif")) return "serif";
  return "sans";
}

/** A labelled paragraph of a DESIGN.md's body ("**Stance.** bold …"), its text with the label and Markdown taken out. */
export function block(source: string, label: string): string | null {
  const body = source.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, "");
  const m = new RegExp(`^\\*\\*${label}\\.\\*\\*[ \\t]*(.+(?:\\r?\\n(?!\\s*\\r?\\n|\\*\\*[A-Z][a-z]+\\.\\*\\*|#).+)*)`, "m").exec(body);
  if (!m) return null;
  const text = m[1].replace(/\s+/g, " ").replace(/\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/[*_`]/g, "").trim();
  return text || null;
}

const STANCE_ENERGY: Record<string, Energy> = { quiet: "calm", marked: "lively", bold: "loud", immersed: "loud" };

/** The four facets of a compiled design, from its light scheme, its headline stack and its Stance, when it states one. */
export function facetsOf(v: Vocabulary, source: string): DesignFacets {
  const surface = oklchOf(v.colors.light.surface);
  const primary = oklchOf(v.colors.light.primary);
  const stance = (block(source, "Stance") ?? "").toLowerCase().match(/^(quiet|marked|bold|immersed)\b/)?.[1];
  const chroma = primary?.c ?? 0;
  return {
    ground: surface && surface.l < 0.5 ? "dark" : "light",
    hue: hueBand(v.colors.light.primary),
    type: typeKind(v.fonts.headline),
    energy: stance ? STANCE_ENERGY[stance] : chroma < 0.09 ? "calm" : chroma < 0.17 ? "lively" : "loud",
  };
}

/** What the design is for, as its Purpose block says, for a search to match: plain text, at most 300 characters. */
export function purposeOf(source: string): string | null {
  const text = block(source, "Purpose");
  return text ? text.slice(0, 300) : null;
}

/** Facets as stored, checked again on the way out. */
export function readFacets(raw: unknown): DesignFacets | null {
  if (!raw || typeof raw !== "object") return null;
  const f = raw as Record<string, unknown>;
  const one = <T extends string>(v: unknown, of: readonly T[]) => (typeof v === "string" && (of as readonly string[]).includes(v) ? (v as T) : null);
  const ground = one(f.ground, ["light", "dark"] as const);
  const hue = one(f.hue, HUES);
  const type = one(f.type, TYPES);
  const energy = one(f.energy, ENERGIES);
  return ground && hue && type && energy ? { ground, hue, type, energy } : null;
}

/** A facet filter from a request: `ground:dark,hue:blue`. Unknown keys and values are dropped. */
export function parseFacetFilter(raw: string | undefined | null): Partial<DesignFacets> {
  const out: Partial<DesignFacets> = {};
  for (const part of String(raw ?? "").split(",")) {
    const [k, v] = part.split(":").map((s) => s.trim().toLowerCase());
    if (k === "ground" && (v === "light" || v === "dark")) out.ground = v;
    else if (k === "hue" && (HUES as readonly string[]).includes(v)) out.hue = v as Hue;
    else if (k === "type" && (TYPES as readonly string[]).includes(v)) out.type = v as TypeKind;
    else if (k === "energy" && (ENERGIES as readonly string[]).includes(v)) out.energy = v as Energy;
  }
  return out;
}

/** Whether a design's facets meet a filter; a design with none meets only an empty one. */
export function meetsFacets(facets: DesignFacets | null | undefined, filter: Partial<DesignFacets>): boolean {
  const keys = Object.keys(filter) as Array<keyof DesignFacets>;
  if (!keys.length) return true;
  return !!facets && keys.every((k) => facets[k] === filter[k]);
}
