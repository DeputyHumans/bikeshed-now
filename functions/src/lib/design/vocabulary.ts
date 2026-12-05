// SPDX-License-Identifier: Apache-2.0
// The fixed custom properties every compiled design defines, derived from its DESIGN.md (SPEC §25).

import type { DesignSystemState, ResolvedColor, ResolvedDimension, ResolvedMotion, ResolvedTypography } from "./types";

/**
 * Templates are styled through these names and nothing else, so any template
 * renders in any design. The list is append-only: a name a template uses must
 * mean the same thing in every design made later. Names follow the namespaces
 * of the library's Tailwind v4 export (`--color-*`, `--text-*`, `--font-*`,
 * `--radius-*`, `--spacing-*`), and the roles follow Material's, which is what
 * DESIGN.md's own examples use.
 *
 * A design that leaves a role out still defines it: the role is derived from
 * what the design did say, and the derivation is recorded so the preview can
 * show which values are the design's and which are Bikeshed's.
 */

export const COLOR_ROLES = [
  "primary",
  "on-primary",
  "secondary",
  "on-secondary",
  "tertiary",
  "neutral",
  "surface",
  "on-surface",
  "surface-variant",
  "on-surface-variant",
  "outline",
  "error",
  // The brand band a cover, a title slide or a masthead is drawn on, and its ink. Apart from
  // primary on purpose: by night a primary must be light to read as a link, a band need not be.
  "band",
  "on-band",
] as const;
export type ColorRole = (typeof COLOR_ROLES)[number];

export const TYPE_ROLES = [
  "display-lg", "display-md", "display-sm",
  "headline-lg", "headline-md", "headline-sm",
  "title-lg", "title-md", "title-sm",
  "body-lg", "body-md", "body-sm",
  "label-lg", "label-md", "label-sm",
] as const;
export type TypeRole = (typeof TYPE_ROLES)[number];

export const RADII = ["sm", "md", "lg", "full"] as const;
export const SPACES = ["xs", "sm", "md", "lg", "xl"] as const;

/**
 * What a DESIGN.md cannot say: depth, gradients, glass, rules, images and
 * motion. A design sets them in an optional `effects.css` beside its
 * DESIGN.md (lib/design/effects.ts), and each is defined in every design,
 * defaulting to the flat look a design without one has always had. Each has a
 * kind, which is the grammar its value is checked against. Append-only, as the
 * rest of the vocabulary is.
 */
export const EFFECT_KINDS = {
  "--shadow-1": "shadow",
  "--shadow-2": "shadow",
  "--shadow-3": "shadow",
  "--gradient-brand": "gradient",
  "--gradient-surface": "gradient",
  "--gradient-accent": "gradient",
  "--surface-raised": "color",
  "--backdrop": "filter",
  // A glow lights letters, so it is a text shadow: never inset, and no spread.
  "--glow": "text-shadow",
  "--rule-weight": "length",
  "--rule-style": "rule-style",
  "--display-case": "case",
  "--logo": "image",
  "--logo-on-primary": "image",
  "--logo-dark": "image",
  "--pattern": "image",
  "--ornament": "image",
  "--motion-enter": "animation",
  "--motion-ambient": "animation",
  // A drop cap: the opening paragraph's first letter sunk this many lines deep, or normal for none.
  "--initial-letter": "initial",
} as const;
export type EffectProperty = keyof typeof EFFECT_KINDS;
export type EffectKind = (typeof EFFECT_KINDS)[EffectProperty];
export const EFFECT_PROPERTIES = Object.keys(EFFECT_KINDS) as EffectProperty[];

/**
 * The effects that hold an address: `none` or one `url()` of the design's
 * own. Every design.css registers them as `<url> | none`, because an address
 * in an unregistered custom property is resolved against the page that reads
 * it, so `url("graphics/logo.svg")` written beside `_design/design.css` would
 * name `graphics/logo.svg` beside the page. Registered as a URL, it is
 * resolved where it is declared, at any depth, in Chromium, WebKit and
 * Firefox alike; registered as an `<image>`, Chromium still resolves it at the
 * page (measured with each engine, 2026-11-28).
 */
export const URL_EFFECTS = EFFECT_PROPERTIES.filter((p) => EFFECT_KINDS[p] === "image");

/** A solid "gradient" of one colour: a gradient property's default, so a template may layer it as an image. */
const solid = (role: ColorRole) => `linear-gradient(var(--color-${role}), var(--color-${role}))`;

/** Each effect as a design without `effects.css` has it: flat, as before there were effects. */
export const EFFECT_DEFAULTS: Record<EffectProperty, string> = {
  "--shadow-1": "none",
  "--shadow-2": "none",
  "--shadow-3": "none",
  "--gradient-brand": solid("band"),
  "--gradient-surface": solid("surface-variant"),
  "--gradient-accent": solid("secondary"),
  "--surface-raised": "var(--color-surface)",
  "--backdrop": "none",
  "--glow": "none",
  "--rule-weight": "1px",
  "--rule-style": "solid",
  "--display-case": "none",
  "--initial-letter": "normal",
  "--logo": "none",
  "--logo-on-primary": "none",
  "--logo-dark": "none",
  "--pattern": "none",
  "--ornament": "none",
  "--motion-enter": "none",
  "--motion-ambient": "none",
};

/** What paper has no use for: depth and glass, which print as grey smudges, and motion. */
export const NONE_IN_PRINT: readonly EffectProperty[] = ["--shadow-1", "--shadow-2", "--shadow-3", "--backdrop", "--glow", "--motion-enter", "--motion-ambient"];
/** What a reader who asks for reduced motion is spared. */
export const NONE_REDUCED: readonly EffectProperty[] = ["--motion-enter", "--motion-ambient"];

/** One `@keyframes bs-…` of an effects.css, re-written from its checked parts. */
export interface Keyframes {
  name: string;
  frames: Array<{ selectors: string[]; declarations: Array<[string, string]> }>;
}

/** Token names a design may use for a role, most specific first. */
const COLOR_NAMES: Record<ColorRole, readonly string[]> = {
  primary: ["primary", "brand", "accent"],
  "on-primary": ["on-primary"],
  secondary: ["secondary"],
  "on-secondary": ["on-secondary"],
  tertiary: ["tertiary"],
  neutral: ["neutral"],
  surface: ["surface", "background"],
  "on-surface": ["on-surface", "on-background", "text", "foreground"],
  "surface-variant": ["surface-variant", "surface-container", "surface-container-low"],
  "on-surface-variant": ["on-surface-variant", "text-muted"],
  outline: ["outline", "outline-variant", "border"],
  error: ["error", "danger"],
  band: ["band", "brand-band", "hero"],
  "on-band": ["on-band", "on-hero"],
};

const TYPE_NAMES: Partial<Record<TypeRole, readonly string[]>> = {
  "display-lg": ["display-lg", "headline-display", "display"],
  "headline-lg": ["headline-lg", "headline"],
  "title-md": ["title-md", "title"],
  "body-md": ["body-md", "body"],
  "label-md": ["label-md", "label"],
};

export const SANS = 'ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';
export const SERIF = 'ui-serif, Georgia, Cambria, "Times New Roman", Times, serif';
export const MONO = 'ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, "Liberation Mono", monospace';

const GENERIC = new Set([
  "serif", "sans-serif", "monospace", "cursive", "fantasy", "system-ui", "ui-serif", "ui-sans-serif",
  "ui-monospace", "ui-rounded", "math", "emoji", "fangsong", "-apple-system",
]);

/** Faces a reader is all but certain to have, so naming one is not a missing font. */
export const INSTALLED = new Set([
  ...GENERIC,
  "arial", "helvetica", "helvetica neue", "georgia", "times", "times new roman", "cambria", "segoe ui",
  "roboto", "verdana", "tahoma", "trebuchet ms", "courier", "courier new", "menlo", "consolas", "monaco",
  "sf mono", "sfmono-regular", "liberation mono", "blinkmacsystemfont",
]);

/** Bikeshed's default theme, restated per role: what a design that says nothing looks like. */
const TYPE_DEFAULTS: Record<TypeRole, { size: number; leading: number; weight: number; tracking: number }> = {
  "display-lg": { size: 44, leading: 1.15, weight: 650, tracking: -0.022 },
  "display-md": { size: 38, leading: 1.15, weight: 650, tracking: -0.021 },
  "display-sm": { size: 34, leading: 1.2, weight: 650, tracking: -0.02 },
  "headline-lg": { size: 33.6, leading: 1.25, weight: 650, tracking: -0.021 },
  "headline-md": { size: 24.8, leading: 1.25, weight: 650, tracking: -0.011 },
  "headline-sm": { size: 20, leading: 1.25, weight: 650, tracking: -0.011 },
  "title-lg": { size: 20, leading: 1.3, weight: 650, tracking: -0.005 },
  "title-md": { size: 17, leading: 1.35, weight: 650, tracking: 0 },
  "title-sm": { size: 15, leading: 1.35, weight: 650, tracking: 0 },
  "body-lg": { size: 19, leading: 1.6, weight: 400, tracking: 0 },
  "body-md": { size: 17, leading: 1.65, weight: 400, tracking: 0 },
  "body-sm": { size: 15, leading: 1.55, weight: 400, tracking: 0 },
  "label-lg": { size: 15, leading: 1.4, weight: 600, tracking: 0.005 },
  "label-md": { size: 13, leading: 1.4, weight: 600, tracking: 0.01 },
  "label-sm": { size: 12, leading: 1.35, weight: 600, tracking: 0.02 },
};

export interface TypeStyle {
  family: string;
  size: string;
  leading: string;
  tracking: string;
  weight: string;
  feature?: string;
  variation?: string;
}

export interface Vocabulary {
  colors: { light: Record<ColorRole, string>; dark: Record<ColorRole, string> | null };
  fonts: { body: string; headline: string; mono: string };
  type: Record<TypeRole, TypeStyle>;
  radius: Record<(typeof RADII)[number], string>;
  spacing: Record<(typeof SPACES)[number], string>;
  motion: { fast: string; normal: string; ease: string };
  /**
   * The effects, light, and those its dark scheme changes: the defaults until
   * the compiler lays a design's checked `effects.css` over them, with the
   * keyframes its motions name.
   */
  effects: { light: Record<EffectProperty, string>; dark: Partial<Record<EffectProperty, string>>; keyframes: Keyframes[] };
  /** Vocabulary names the design did not set, in the order derived, e.g. `color.light.on-primary`. */
  derived: string[];
  /** Family names the vocabulary uses, without fallbacks, for the font check. */
  families: string[];
  /** Token paths the vocabulary reads, e.g. `colors.dark.surface`: used, though no component names them. */
  used: string[];
}

// ── Colour arithmetic, in sRGB as the library measures contrast ────────────

export interface Rgb {
  r: number;
  g: number;
  b: number;
  a?: number;
}

export function parseHex(hex: string): Rgb | null {
  const m = /^#([0-9a-f]{6})([0-9a-f]{2})?$/i.exec(hex);
  if (!m) return null;
  const n = parseInt(m[1], 16);
  const rgb: Rgb = { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
  if (m[2]) rgb.a = parseInt(m[2], 16) / 255;
  return rgb;
}

const channel = (v: number) => {
  const s = v / 255;
  return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
};

/** A colour as the library's own model holds one, so its contrast function can read it. */
export function resolved(hex: string): ResolvedColor {
  const c = parseHex(hex) ?? { r: 0, g: 0, b: 0 };
  return {
    type: "color",
    hex: toHex(c),
    r: c.r,
    g: c.g,
    b: c.b,
    luminance: 0.2126 * channel(c.r) + 0.7152 * channel(c.g) + 0.0722 * channel(c.b),
  };
}

export function toHex(c: Rgb): string {
  const h = (v: number) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0");
  return `#${h(c.r)}${h(c.g)}${h(c.b)}`;
}

/** `t` of `a` over `1 - t` of `b`. */
export function mix(a: string, b: string, t: number): string {
  const x = parseHex(a) ?? { r: 0, g: 0, b: 0 };
  const y = parseHex(b) ?? { r: 0, g: 0, b: 0 };
  return toHex({ r: x.r * t + y.r * (1 - t), g: x.g * t + y.g * (1 - t), b: x.b * t + y.b * (1 - t) });
}

export type Contrast = (a: ResolvedColor, b: ResolvedColor) => number;

/** The WCAG ratio, for when the library is not at hand (tests, and the derivations' first guess). */
export const wcagContrast: Contrast = (a, b) => {
  const [hi, lo] = a.luminance > b.luminance ? [a.luminance, b.luminance] : [b.luminance, a.luminance];
  return (hi + 0.05) / (lo + 0.05);
};

function colorValue(c: ResolvedColor): string {
  return c.a !== undefined && c.a < 1 ? `${c.hex.slice(0, 7)}${Math.round(c.a * 255).toString(16).padStart(2, "0")}` : c.hex.slice(0, 7);
}

/** The most legible of the candidates on `ground`. */
function bestOn(ground: string, candidates: readonly string[], contrast: Contrast): string {
  let best = candidates[0];
  let ratio = -1;
  for (const c of candidates) {
    const r = contrast(resolved(c), resolved(ground));
    if (r > ratio) [best, ratio] = [c, r];
  }
  return best;
}

/** Whether `ink` reads at `min`:1 on every one of `grounds`. */
const readsOn = (ink: string, grounds: readonly string[], min: number, contrast: Contrast) => grounds.every((g) => contrast(resolved(ink), resolved(g)) >= min);

/** `ink` faded toward `toward` as far as it can go while keeping `min`:1 on every one of `grounds`. */
function fadedOn(ink: string, toward: string, grounds: readonly string[], min: number, contrast: Contrast): string {
  for (let t = 0.62; t <= 1.0001; t += 0.04) {
    const c = mix(ink, toward, Math.min(1, t));
    if (readsOn(c, grounds, min, contrast)) return c;
  }
  return ink;
}

/** `ink` moved toward `toward` until it reads at `min`:1 on every one of `grounds`. */
function legibleOn(ink: string, grounds: readonly string[], toward: string, min: number, contrast: Contrast): string {
  for (let t = 1; t >= -0.0001; t -= 0.05) {
    const c = mix(ink, toward, Math.max(0, t));
    if (readsOn(c, grounds, min, contrast)) return c;
  }
  return toward;
}

function deriveScheme(
  pick: (role: ColorRole) => string | undefined,
  base: { surface: string; ink: string; primary: string; secondary?: string; tertiary?: string; error: string; band?: string; onBand?: string },
  where: string,
  derived: string[],
  contrast: Contrast,
): Record<ColorRole, string> {
  const out = {} as Record<ColorRole, string>;
  const set = (role: ColorRole, value: () => string) => {
    const given = pick(role);
    if (given) out[role] = given;
    else {
      out[role] = value();
      derived.push(`color.${where}.${role}`);
    }
  };
  set("surface", () => base.surface);
  set("on-surface", () => bestOn(out.surface, [base.ink, "#ffffff", "#000000"], contrast));
  // The raised surface, known before any ink is derived: links and secondary text sit on it too, and read at 4.5:1 there (D-67).
  const raised = pick("surface-variant") ?? mix(out["on-surface"], out.surface, 0.045);
  const grounds = [out.surface, raised];
  set("primary", () => legibleOn(base.primary, grounds, out["on-surface"], 4.5, contrast));
  set("on-primary", () => bestOn(out.primary, ["#ffffff", out["on-surface"], out.surface, "#000000"], contrast));
  // A dark scheme that leaves an accent out keeps the light one's hue, made legible on the dark surface.
  set("secondary", () => (base.secondary ? legibleOn(base.secondary, [out.surface], out["on-surface"], 3, contrast) : out.primary));
  set("on-secondary", () => bestOn(out.secondary, ["#ffffff", out["on-surface"], out.surface, "#000000"], contrast));
  set("tertiary", () => (base.tertiary ? legibleOn(base.tertiary, [out.surface], out["on-surface"], 3, contrast) : out.secondary));
  set("neutral", () => mix(out["on-surface"], out.surface, 0.55));
  set("surface-variant", () => raised);
  set("on-surface-variant", () => fadedOn(out["on-surface"], out.surface, grounds, 4.5, contrast));
  set("outline", () => mix(out["on-surface"], out.surface, 0.16));
  set("error", () => legibleOn(base.error, [out.surface], out["on-surface"], 4.5, contrast));
  // The band: the primary by day; by night the day's deep band, so a dark cover stays dark, its ink light.
  set("band", () => base.band ?? out.primary);
  set("on-band", () => bestOn(out.band, [...(base.onBand ? [base.onBand] : []), "#ffffff", out["on-primary"], out["on-surface"], "#000000"], contrast));
  return out;
}

// ── Values, each validated against its type before it can reach CSS ────────

function dimension(d: ResolvedDimension | undefined, units: readonly string[]): string | null {
  if (!d || typeof d.value !== "number" || !Number.isFinite(d.value)) return null;
  const unit = d.unit ?? "";
  if (!units.includes(unit)) return null;
  return `${Math.round(d.value * 10000) / 10000}${unit}`;
}

const FAMILY_NAME = /^[\p{L}\p{N}][\p{L}\p{N} ._-]{0,63}$/u;

/** A font-family list made safe: names quoted, generics bare, anything else dropped. */
export function familyList(raw: string | undefined): string[] {
  if (!raw) return [];
  const names: string[] = [];
  for (const part of raw.split(",")) {
    const name = part.trim().replace(/^(["'])(.*)\1$/, "$2").trim();
    if (!FAMILY_NAME.test(name) && !GENERIC.has(name.toLowerCase())) continue;
    names.push(name);
  }
  return names;
}

export function familyCss(names: readonly string[], fallback: string): string {
  const own = names.filter((n) => !GENERIC.has(n.toLowerCase())).map((n) => `"${n}"`);
  const generic = names.find((n) => GENERIC.has(n.toLowerCase()))?.toLowerCase();
  const stack = generic === "serif" || generic === "ui-serif" ? SERIF : generic === "monospace" || generic === "ui-monospace" ? MONO : fallback;
  return [...own, stack].join(", ");
}

const FEATURE = /^"[a-zA-Z0-9]{4}"(?:\s+(?:on|off|\d{1,3}))?(?:\s*,\s*"[a-zA-Z0-9]{4}"(?:\s+(?:on|off|\d{1,3}))?)*$/;
const VARIATION = /^"[a-zA-Z0-9]{4}"\s+-?\d{1,4}(?:\.\d+)?(?:\s*,\s*"[a-zA-Z0-9]{4}"\s+-?\d{1,4}(?:\.\d+)?)*$/;

export function featureCss(raw: string | undefined): string | undefined {
  const v = raw?.trim().replace(/'/g, '"');
  return v && FEATURE.test(v) ? v : undefined;
}

export function variationCss(raw: string | undefined): string | undefined {
  const v = raw?.trim().replace(/'/g, '"');
  return v && VARIATION.test(v) ? v : undefined;
}

const DURATION = /^\d{1,5}(?:\.\d+)?(?:ms|s)$/;
const EASING = [
  /^(?:linear|ease|ease-in|ease-out|ease-in-out|step-start|step-end)$/,
  /^cubic-bezier\(\s*-?\d*\.?\d+\s*,\s*-?\d*\.?\d+\s*,\s*-?\d*\.?\d+\s*,\s*-?\d*\.?\d+\s*\)$/,
  /^steps\(\s*\d{1,4}\s*(?:,\s*(?:start|end|jump-start|jump-end|jump-none|jump-both)\s*)?\)$/,
];

export function durationCss(raw: string | undefined): string | undefined {
  const v = raw?.trim();
  return v && DURATION.test(v) ? v : undefined;
}

export function easingCss(raw: string | undefined): string | undefined {
  const v = raw?.trim();
  return v && EASING.some((re) => re.test(v)) ? v : undefined;
}

// ── The derivation ─────────────────────────────────────────────────────────

const FAMILY_OF = (role: TypeRole) => role.split("-")[0];

/** A checked duration in milliseconds. */
function millis(d: string): number {
  const n = parseFloat(d);
  return d.endsWith("ms") ? n : n * 1000;
}

const FAST_NAME = /fast|quick|short|micro/i;
const NORMAL_NAME = /normal|standard|medium|default|base/i;

/**
 * Which motion tokens are fast and normal: by name when a name says so, and
 * otherwise by duration, the shortest fast and the next normal. Upstream's own
 * recommended names (`state-change`, `surface-enter`, `surface-exit`) say
 * neither, and read by position they made a fast transition slower than a
 * normal one. A single token that says neither is normal, as it always was.
 */
function pickMotion(tokens: Array<[string, ResolvedMotion]>): { fastToken?: ResolvedMotion; normalToken?: ResolvedMotion } {
  let fastToken = tokens.find(([n]) => FAST_NAME.test(n))?.[1];
  let normalToken = tokens.find(([n, t]) => t !== fastToken && NORMAL_NAME.test(n))?.[1];
  const rest = tokens
    .map(([, t]) => t)
    .filter((t) => t !== fastToken && t !== normalToken && durationCss(t.duration) !== undefined)
    .sort((a, b) => millis(durationCss(a.duration) as string) - millis(durationCss(b.duration) as string));
  const ms = (t: ResolvedMotion) => millis(durationCss(t.duration) ?? "0ms");
  if (!fastToken && !normalToken) {
    if (rest.length >= 2) [fastToken, normalToken] = rest;
    else normalToken = rest[0];
  } else if (!fastToken && normalToken) {
    const n = normalToken;
    fastToken = durationCss(n.duration) ? rest.find((t) => ms(t) <= ms(n)) : undefined;
  } else if (fastToken && !normalToken) {
    const f = fastToken;
    normalToken = rest.find((t) => !durationCss(f.duration) || ms(t) >= ms(f));
  }
  return { fastToken, normalToken };
}

function firstToken<T>(map: Map<string, T> | undefined, names: readonly string[], prefix = ""): T | undefined {
  if (!map) return undefined;
  for (const n of names) {
    const v = map.get(prefix + n);
    if (v !== undefined) return v;
  }
  return undefined;
}

export function deriveVocabulary(ds: DesignSystemState, contrast: Contrast = wcagContrast): Vocabulary {
  const derived: string[] = [];
  const used = new Set<string>();
  const colors = ds.colors ?? new Map<string, ResolvedColor>();
  const pickFrom = (prefix: string) => (role: ColorRole) => {
    for (const n of COLOR_NAMES[role]) {
      const c = colors.get(prefix + n);
      if (c) {
        used.add(`colors.${prefix}${n}`);
        return colorValue(c);
      }
    }
    return undefined;
  };
  const lightScheme = deriveScheme(pickFrom(""), { surface: "#ffffff", ink: "#1a1a26", primary: "#3c30b0", error: "#b3261e" }, "light", derived, contrast);
  const hasDark = [...colors.keys()].some((k) => k.startsWith("dark."));
  const darkScheme = hasDark
    ? deriveScheme(
        pickFrom("dark."),
        { surface: "#121218", ink: "#ececf2", primary: lightScheme.primary, secondary: lightScheme.secondary, tertiary: lightScheme.tertiary, error: "#f2b8b5", band: lightScheme.band, onBand: lightScheme["on-band"] },
        "dark",
        derived,
        contrast,
      )
    : null;

  const typography = ds.typography ?? new Map<string, ResolvedTypography>();
  const token = (role: TypeRole): ResolvedTypography | undefined => firstToken(typography, TYPE_NAMES[role] ?? [role]);
  const familyOfTokens = (prefixes: readonly string[]): string[] => {
    for (const p of prefixes) {
      for (const [name, t] of typography) {
        if (name === p || name.startsWith(`${p}-`)) {
          const list = familyList(t.fontFamily);
          if (list.length) return list;
        }
      }
    }
    return [];
  };
  const bodyNames = familyList(token("body-md")?.fontFamily).length ? familyList(token("body-md")?.fontFamily) : familyOfTokens(["body", "label"]);
  const headNames = familyOfTokens(["headline", "display", "title"]);
  const monoNames = familyOfTokens(["mono", "code"]);
  const anyNames = bodyNames.length ? bodyNames : familyList([...typography.values()][0]?.fontFamily);
  const fonts = {
    body: anyNames.length ? familyCss(anyNames, SANS) : SANS,
    headline: headNames.length ? familyCss(headNames, SANS) : anyNames.length ? familyCss(anyNames, SANS) : SANS,
    mono: monoNames.length ? familyCss(monoNames, MONO) : MONO,
  };
  if (!bodyNames.length) derived.push("font.body");
  if (!headNames.length) derived.push("font.headline");
  if (!monoNames.length) derived.push("font.mono");

  const type = {} as Record<TypeRole, TypeStyle>;
  for (const role of TYPE_ROLES) {
    const t = token(role);
    const d = TYPE_DEFAULTS[role];
    const family = FAMILY_OF(role);
    const stack = family === "body" || family === "label" ? "var(--font-body)" : "var(--font-headline)";
    const own = familyList(t?.fontFamily);
    const style: TypeStyle = {
      family: own.length ? familyCss(own, SANS) : stack,
      size: dimension(t?.fontSize, ["px", "rem", "em"]) ?? `${d.size}px`,
      leading: dimension(t?.lineHeight, ["", "px", "rem", "em"]) ?? String(d.leading),
      tracking: dimension(t?.letterSpacing, ["em", "px", "rem"]) ?? `${d.tracking}em`,
      weight: t?.fontWeight !== undefined && Number.isInteger(Number(t.fontWeight)) && Number(t.fontWeight) >= 1 && Number(t.fontWeight) <= 1000 ? String(Number(t.fontWeight)) : String(d.weight),
    };
    const feature = featureCss(t?.fontFeature);
    const variation = variationCss(t?.fontVariation);
    if (feature) style.feature = feature;
    if (variation) style.variation = variation;
    if (!t) derived.push(`type.${role}`);
    type[role] = style;
  }

  const rounded = ds.rounded ?? new Map<string, ResolvedDimension>();
  const r = (names: readonly string[]) => firstToken(rounded, names);
  const radiusBase = r(["md", "medium", "DEFAULT", "default"]);
  const scaled = (d: ResolvedDimension | undefined, k: number, fallback: string) =>
    d && dimension(d, ["px", "rem", "em"]) ? `${Math.round(d.value * k * 10000) / 10000}${d.unit}` : fallback;
  const radius = {
    sm: dimension(r(["sm", "small", "xs"]), ["px", "rem", "em"]) ?? scaled(radiusBase, 0.5, "4px"),
    md: dimension(radiusBase, ["px", "rem", "em"]) ?? "8px",
    lg: dimension(r(["lg", "large", "xl"]), ["px", "rem", "em"]) ?? scaled(radiusBase, 2, "16px"),
    full: dimension(r(["full", "pill", "round"]), ["px", "rem", "em"]) ?? "9999px",
  };
  for (const k of RADII) if (!r(k === "md" ? ["md", "medium", "DEFAULT", "default"] : k === "sm" ? ["sm", "small", "xs"] : k === "lg" ? ["lg", "large", "xl"] : ["full", "pill", "round"])) derived.push(`radius.${k}`);

  const spacingMap = ds.spacing ?? new Map<string, ResolvedDimension>();
  const s = (names: readonly string[]) => {
    const v = firstToken(spacingMap, names);
    return v && v.unit === "" ? { ...v, unit: "px" } : v;
  };
  const spaceBase = s(["md", "base", "unit"]);
  const spacing = {
    xs: dimension(s(["xs"]), ["px", "rem", "em"]) ?? scaled(spaceBase, 0.25, "4px"),
    sm: dimension(s(["sm"]), ["px", "rem", "em"]) ?? scaled(spaceBase, 0.5, "8px"),
    md: dimension(spaceBase, ["px", "rem", "em"]) ?? "16px",
    lg: dimension(s(["lg"]), ["px", "rem", "em"]) ?? scaled(spaceBase, 1.5, "24px"),
    xl: dimension(s(["xl"]), ["px", "rem", "em"]) ?? scaled(spaceBase, 2.5, "40px"),
  };
  for (const k of SPACES) if (!s(k === "md" ? ["md", "base", "unit"] : [k])) derived.push(`spacing.${k}`);

  const { fastToken, normalToken } = pickMotion([...(ds.motion ?? new Map<string, ResolvedMotion>()).entries()]);
  let fast = durationCss(fastToken?.duration) ?? "120ms";
  let normal = durationCss(normalToken?.duration) ?? "200ms";
  // Fast is never slower than normal: a default gives way to the design's own value, and two of the design's own swap.
  if (millis(fast) > millis(normal)) {
    if (!fastToken) fast = normal;
    else if (!normalToken) normal = fast;
    else [fast, normal] = [normal, fast];
  }
  const motion = {
    fast,
    normal,
    ease: easingCss(normalToken?.timingFunction) ?? easingCss(fastToken?.timingFunction) ?? "cubic-bezier(0.2, 0, 0, 1)",
  };
  if (!fastToken) derived.push("motion.fast");
  if (!normalToken) derived.push("motion.normal");

  const families = [...new Set([...bodyNames, ...headNames, ...monoNames, ...[...typography.values()].flatMap((t) => familyList(t.fontFamily))])].filter(
    (n) => !GENERIC.has(n.toLowerCase()),
  );

  const effects = { light: { ...EFFECT_DEFAULTS }, dark: {}, keyframes: [] };
  return { colors: { light: lightScheme, dark: darkScheme }, fonts, type, radius, spacing, motion, effects, derived, families, used: [...used] };
}

/** The vocabulary as `--name: value` pairs, for one colour scheme. */
export function vocabularyDeclarations(v: Vocabulary, scheme: "light" | "dark" = "light"): Array<[string, string]> {
  const out: Array<[string, string]> = [];
  const colors = scheme === "dark" && v.colors.dark ? v.colors.dark : v.colors.light;
  for (const role of COLOR_ROLES) out.push([`--color-${role}`, colors[role]]);
  if (scheme === "dark") {
    for (const p of EFFECT_PROPERTIES) if (v.effects.dark[p] !== undefined) out.push([p, v.effects.dark[p] as string]);
    return out;
  }
  out.push(["--font-body", v.fonts.body], ["--font-headline", v.fonts.headline], ["--font-mono", v.fonts.mono]);
  for (const role of TYPE_ROLES) {
    const t = v.type[role];
    out.push(
      [`--font-${role}`, t.family],
      [`--text-${role}`, t.size],
      [`--leading-${role}`, t.leading],
      [`--tracking-${role}`, t.tracking],
      [`--font-weight-${role}`, t.weight],
      [`--type-${role}`, `${t.weight} ${t.size}/${t.leading} ${t.family}`],
    );
    if (t.feature) out.push([`--font-feature-${role}`, t.feature]);
    if (t.variation) out.push([`--font-variation-${role}`, t.variation]);
  }
  for (const k of RADII) out.push([`--radius-${k}`, v.radius[k]]);
  for (const k of SPACES) out.push([`--spacing-${k}`, v.spacing[k]]);
  out.push(["--duration-fast", v.motion.fast], ["--duration-normal", v.motion.normal], ["--ease-standard", v.motion.ease]);
  for (const p of EFFECT_PROPERTIES) out.push([p, v.effects.light[p]]);
  return out;
}

// ── Print ──────────────────────────────────────────────────────────────────

/** Points per CSS pixel on paper, and the step a size is rounded to: 16px is 10.5pt. */
const PT_PER_PX = 0.75 * 0.875;
const PT_STEP = 0.25;

/** A checked size in px, rem or em as points on paper, or null for anything else (a leading of 1.5 stays). */
export function printPoints(size: string): string | null {
  const m = /^(\d+(?:\.\d+)?)(px|rem|em)$/.exec(size);
  if (!m) return null;
  const px = Number(m[1]) * (m[2] === "px" ? 1 : 16);
  const pt = Math.round((px * PT_PER_PX) / PT_STEP) * PT_STEP;
  return `${Math.max(PT_STEP, pt)}pt`;
}

/**
 * The type scale on paper: each role's size in points, derived from the
 * design's own, so a design with larger type prints larger, and its `--type-*`
 * shorthand with that size. A leading in px or rem is scaled with it; one
 * relative to the size is kept.
 */
export function printTypeDeclarations(v: Vocabulary): Array<[string, string]> {
  const out: Array<[string, string]> = [];
  for (const role of TYPE_ROLES) {
    const t = v.type[role];
    const size = printPoints(t.size);
    if (!size) continue;
    const leading = /(?:px|rem)$/.test(t.leading) ? printPoints(t.leading) : null;
    out.push([`--text-${role}`, size]);
    if (leading) out.push([`--leading-${role}`, leading]);
    out.push([`--type-${role}`, `${t.weight} ${size}/${leading ?? t.leading} ${t.family}`]);
  }
  return out;
}

// ── Swatch ─────────────────────────────────────────────────────────────────

/** What a picker draws for a design without loading it: five colours, light, and its heading family's name. */
export interface DesignSwatch {
  colors: [string, string, string, string, string];
  font: string | null;
}

export const SWATCH_ROLES: readonly ColorRole[] = ["primary", "secondary", "tertiary", "surface", "on-surface"];

export function swatchOf(v: Vocabulary): DesignSwatch {
  const first = v.fonts.headline.split(",")[0]?.trim() ?? "";
  const quoted = /^"([^"]+)"$/.exec(first);
  const name = quoted ? quoted[1] : first;
  return {
    colors: SWATCH_ROLES.map((r) => v.colors.light[r].slice(0, 7).toLowerCase()) as DesignSwatch["colors"],
    font: name && !GENERIC.has(name.toLowerCase()) && FAMILY_NAME.test(name) ? name : null,
  };
}

/** A swatch as stored, checked again on the way out: five colours as #rrggbb and a family name or null. */
export function readSwatch(raw: unknown): DesignSwatch | null {
  if (!raw || typeof raw !== "object") return null;
  const { colors, font } = raw as { colors?: unknown; font?: unknown };
  if (!Array.isArray(colors) || colors.length !== 5 || !colors.every((c) => typeof c === "string" && /^#[0-9a-f]{6}$/.test(c))) return null;
  if (font !== null && !(typeof font === "string" && FAMILY_NAME.test(font))) return null;
  return { colors: [...colors] as DesignSwatch["colors"], font };
}
