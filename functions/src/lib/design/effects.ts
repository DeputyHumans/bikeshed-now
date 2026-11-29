// SPDX-License-Identifier: Apache-2.0
// A design's effects.css: depth, gradients, glass, rules, images and motion, read by a small grammar and written again (SPEC §25).

import { posix } from "node:path";
import { EFFECT_KINDS, type EffectKind, type EffectProperty, type Keyframes } from "./vocabulary";
import type { Finding } from "./types";

/**
 * DESIGN.md has no words for a shadow, a gradient or an image, and a key it
 * does not know is a warning, so a design says them in an optional
 * `effects.css` at its root, read by Bikeshed's compiler and nobody else.
 *
 * It is CSS in shape and almost nothing in substance. Allowed, and nothing
 * else: comments; one `:root { … }`; one `@media (prefers-color-scheme: dark)
 * { :root { … } }`; and `@keyframes bs-<name>` whose frames animate only
 * opacity, transform, filter and background-position. A `:root` block sets
 * only the vocabulary's effect properties, each value checked against its
 * kind's grammar below. A `url()` names an SVG, PNG or WebP of the design's
 * own, one to a property, and only where the property is an image.
 *
 * The text is cut into tokens and read by recursive descent. Nothing the
 * author typed reaches a stylesheet as typed: every declaration is written
 * again from the tokens it was checked as, and a `url()` is written by the
 * compiler, to where it copies the file. Anything outside the grammar is an
 * error finding, `bikeshed/effects`, and an error stands between a design and
 * every document, as `bikeshed/external-url` does.
 */

export const EFFECTS_SOURCE = "effects.css";
export const EFFECTS_RULE = "bikeshed/effects";
/** Larger than any design needs, and a bound on what is read. */
export const EFFECTS_MAX_BYTES = 64 * 1024;
/** Where a design's graphics are, from `_design/design.css`: the compiler copies each there. */
export const GRAPHICS_HREF = "graphics/";

export interface DeclaredEffect {
  value: string;
  /** The design's files its value names, by their paths in the design. */
  images: string[];
}

export interface ParsedEffects {
  light: Map<EffectProperty, DeclaredEffect>;
  dark: Map<EffectProperty, DeclaredEffect>;
  /** Every effect property the light block names, whether or not its value passed. */
  namedLight: Set<string>;
  keyframes: Keyframes[];
  /** Every file a checked declaration names. */
  images: Set<string>;
  findings: Finding[];
}

export interface EffectsContext {
  /** Every file of the design, by its path from the root. */
  files: ReadonlySet<string>;
  /** Every colour property a design.css defines, e.g. `--color-primary`: the only ones a value may name. */
  colors: ReadonlySet<string>;
}

// ── Tokens ─────────────────────────────────────────────────────────────────

type Tok =
  | { t: "ident"; v: string; line: number }
  | { t: "at"; v: string; line: number }
  | { t: "hash"; v: string; line: number }
  | { t: "num"; v: string; unit: string; line: number }
  | { t: "str"; v: string; line: number }
  | { t: "fn"; v: string; line: number }
  | { t: "punct"; v: "{" | "}" | "(" | ")" | ":" | ";" | "," | "/"; line: number }
  | { t: "eof"; line: number };

class EffectsError extends Error {
  constructor(
    message: string,
    readonly line: number,
  ) {
    super(message);
  }
}

const IDENT_START = /[A-Za-z_]/;
const IDENT_CHAR = /[A-Za-z0-9_-]/;
const DIGIT = /[0-9]/;

function tokenize(text: string): Tok[] {
  const out: Tok[] = [];
  let i = 0;
  let line = 1;
  const at = (k: number) => text.charAt(k);
  while (i < text.length) {
    const c = at(i);
    if (c === "\n") {
      line++;
      i++;
      continue;
    }
    if (c === " " || c === "\t" || c === "\r" || c === "\f") {
      i++;
      continue;
    }
    if (c === "/" && at(i + 1) === "*") {
      const end = text.indexOf("*/", i + 2);
      if (end < 0) throw new EffectsError("a comment is never closed", line);
      for (let k = i; k < end; k++) if (text.charAt(k) === "\n") line++;
      i = end + 2;
      continue;
    }
    if (c === "\\") throw new EffectsError("an escape (\\) is not allowed", line);
    if (c === "<") throw new EffectsError("'<' is not allowed", line);
    if (c === '"' || c === "'") {
      let j = i + 1;
      while (j < text.length && at(j) !== c) {
        if (at(j) === "\\") throw new EffectsError("an escape (\\) is not allowed", line);
        if (at(j) === "\n" || at(j) === "\r") throw new EffectsError("a string runs past the end of its line", line);
        j++;
      }
      if (j >= text.length) throw new EffectsError("a string is never closed", line);
      out.push({ t: "str", v: text.slice(i + 1, j), line });
      i = j + 1;
      continue;
    }
    if (c === "#") {
      let j = i + 1;
      while (j < text.length && /[0-9A-Fa-f]/.test(at(j))) j++;
      if (j === i + 1 || IDENT_CHAR.test(at(j))) throw new EffectsError("'#' begins only a hex colour", line);
      out.push({ t: "hash", v: text.slice(i, j).toLowerCase(), line });
      i = j;
      continue;
    }
    const sign = c === "+" || c === "-" ? 1 : 0;
    if (DIGIT.test(at(i + sign)) || (at(i + sign) === "." && DIGIT.test(at(i + sign + 1)))) {
      const m = /^[+-]?(?:\d+(?:\.\d+)?|\.\d+)/.exec(text.slice(i, i + 64));
      if (!m) throw new EffectsError("a number cannot be read", line);
      let j = i + m[0].length;
      let unit = "";
      if (at(j) === "%") {
        unit = "%";
        j++;
      } else {
        const u = /^[A-Za-z]+/.exec(text.slice(j, j + 16));
        if (u) {
          unit = u[0].toLowerCase();
          j += u[0].length;
        }
      }
      if (IDENT_CHAR.test(at(j)) || at(j) === ".") throw new EffectsError(`'${text.slice(i, j + 1)}' is not a number`, line);
      out.push({ t: "num", v: m[0].replace(/^\+/, ""), unit, line });
      i = j;
      continue;
    }
    if (IDENT_START.test(c) || (c === "-" && (IDENT_START.test(at(i + 1)) || at(i + 1) === "-"))) {
      let j = i + 1;
      while (j < text.length && IDENT_CHAR.test(at(j))) j++;
      const word = text.slice(i, j);
      if (at(j) === "(") {
        out.push({ t: "fn", v: word.toLowerCase(), line });
        i = j + 1;
        if (word.toLowerCase() === "url" && !/^[ \t]*["']/.test(text.slice(i, i + 64))) throw new EffectsError('url() takes a quoted path, url("logo.svg")', line);
      } else {
        out.push({ t: "ident", v: word.startsWith("--") ? word : word.toLowerCase(), line });
        i = j;
      }
      continue;
    }
    if (c === "@") {
      const m = /^@([A-Za-z-]+)/.exec(text.slice(i, i + 64));
      if (!m) throw new EffectsError("'@' begins only @media or @keyframes", line);
      out.push({ t: "at", v: m[1].toLowerCase(), line });
      i += m[0].length;
      continue;
    }
    if ("{}():;,/".includes(c)) {
      out.push({ t: "punct", v: c as "{", line });
      i++;
      continue;
    }
    const shown = c.charCodeAt(0) < 0x20 || c.charCodeAt(0) > 0x7e ? `U+${c.charCodeAt(0).toString(16).toUpperCase().padStart(4, "0")}` : `'${c}'`;
    throw new EffectsError(`${shown} is not allowed`, line);
  }
  out.push({ t: "eof", line });
  return out;
}

// ── Values ─────────────────────────────────────────────────────────────────

type Term =
  | { k: "num"; v: string; unit: string }
  | { k: "hash"; v: string }
  | { k: "ident"; v: string }
  | { k: "str"; v: string }
  | { k: "fn"; name: string; args: Term[] }
  | { k: "comma" }
  | { k: "slash" };

/** A value is wrong in itself: its declaration is dropped and said, and reading goes on. */
class ValueError extends Error {}

const fail = (message: string): never => {
  throw new ValueError(message);
};

const LENGTH = ["px", "rem", "em", "pt"];
const LENGTH_PCT = [...LENGTH, "%"];
const ANGLE = ["deg", "turn"];
const TIME = ["ms", "s"];
const ALLOWED_UNITS = new Set(["", "px", "rem", "em", "%", "pt", "deg", "turn", "ms", "s"]);

function commas(terms: readonly Term[]): Term[][] {
  const groups: Term[][] = [[]];
  for (const t of terms) {
    if (t.k === "comma") groups.push([]);
    else groups[groups.length - 1].push(t);
  }
  return groups;
}

function emit(t: Term): string {
  switch (t.k) {
    case "num":
      return `${t.v}${t.unit}`;
    case "hash":
    case "ident":
      return t.v;
    case "str":
      return `"${t.v}"`;
    case "comma":
      return ",";
    case "slash":
      return "/";
    case "fn":
      return `${t.name}(${emitList(t.args)})`;
  }
}

function emitList(terms: readonly Term[]): string {
  return commas(terms)
    .map((g) => g.map(emit).join(" "))
    .join(", ");
}

const isZero = (t: Term) => t.k === "num" && Number(t.v) === 0;

function num(t: Term | undefined, units: readonly string[], what: string, opts: { min?: number; max?: number; zero?: boolean } = {}): string {
  if (!t || t.k !== "num") return fail(`${what} must be a number${units.filter(Boolean).length ? ` in ${units.filter(Boolean).join(", ")}` : ""}`);
  const ok = units.includes(t.unit) || (opts.zero !== false && t.unit === "" && isZero(t));
  if (!ok) return fail(`${emit(t)} is not ${what}${units.filter(Boolean).length ? ` (${units.filter(Boolean).join(", ")})` : ""}`);
  const n = Number(t.v);
  if (opts.min !== undefined && n < opts.min) return fail(`${emit(t)} is below ${opts.min}`);
  if (opts.max !== undefined && n > opts.max) return fail(`${emit(t)} is above ${opts.max}`);
  return emit(t);
}

const ident = (t: Term | undefined, words: readonly string[]): string | null => (t?.k === "ident" && words.includes(t.v) ? t.v : null);

interface ValueContext extends EffectsContext {
  /** The files this value names, gathered as it is read. */
  images: string[];
}

// Colours

function color(t: Term | undefined, ctx: ValueContext): string {
  if (!t) return fail("a colour is missing");
  if (t.k === "hash") {
    if (![4, 5, 7, 9].includes(t.v.length)) return fail(`${t.v} is not a hex colour`);
    return t.v;
  }
  if (t.k === "ident") {
    if (t.v === "transparent" || t.v === "currentcolor") return t.v;
    return fail(`${t.v} is not a colour here: use a hex colour or var(--color-…)`);
  }
  if (t.k !== "fn") return fail(`${emit(t)} is not a colour`);
  if (t.name === "url") return fail("url() is allowed only in an image property: --logo, --logo-on-primary, --logo-dark, --pattern or --ornament");
  if (t.name === "var") {
    const [name, ...rest] = t.args;
    if (rest.length || name?.k !== "ident" || !name.v.startsWith("--color-")) return fail("var() here names one colour of the design, var(--color-…), with no fallback");
    if (!ctx.colors.has(name.v)) return fail(`${name.v} is not a colour this design defines`);
    return `var(${name.v})`;
  }
  if (t.name === "rgb" || t.name === "rgba" || t.name === "hsl" || t.name === "hsla") return colorFunction(t);
  if (t.name === "color-mix") {
    const [space, a, b, ...more] = commas(t.args);
    if (more.length || !a || !b) return fail("color-mix() takes a colour space and two colours");
    if (space.length !== 2 || ident(space[0], ["in"]) === null || ident(space[1], ["srgb", "oklab", "oklch"]) === null) {
      return fail("color-mix() mixes in srgb, oklab or oklch");
    }
    const part = (g: Term[]) => {
      if (g.length === 1) return color(g[0], ctx);
      if (g.length !== 2) return fail("each colour in color-mix() is a colour and at most one percentage");
      const [x, y] = g;
      return x.k === "num" ? `${color(y, ctx)} ${num(x, ["%"], "a percentage", { min: 0, max: 100, zero: false })}` : `${color(x, ctx)} ${num(y, ["%"], "a percentage", { min: 0, max: 100, zero: false })}`;
    };
    return `color-mix(in ${(space[1] as { v: string }).v}, ${part(a)}, ${part(b)})`;
  }
  return fail(`${t.name}() is not a colour this grammar knows`);
}

function colorFunction(t: Extract<Term, { k: "fn" }>): string {
  const hsl = t.name.startsWith("hsl");
  const groups = commas(t.args);
  let channels: Term[];
  let alpha: Term | undefined;
  if (groups.length > 1) {
    if (groups.some((g) => g.length !== 1) || (groups.length !== 3 && groups.length !== 4)) return fail(`${t.name}() takes three channels and an alpha`);
    channels = groups.slice(0, 3).map((g) => g[0]);
    alpha = groups[3]?.[0];
  } else {
    const slash = t.args.findIndex((a) => a.k === "slash");
    channels = slash < 0 ? t.args : t.args.slice(0, slash);
    if (slash >= 0) {
      if (t.args.length !== slash + 2) return fail(`${t.name}() takes one alpha after its /`);
      alpha = t.args[slash + 1];
    }
    if (channels.length !== 3) return fail(`${t.name}() takes three channels`);
  }
  const out = channels.map((c, i) =>
    hsl && i === 0 ? num(c, ["", ...ANGLE], "a hue") : hsl ? num(c, ["%", ""], "a percentage", { min: 0, max: 100 }) : num(c, ["", "%"], "a channel", { min: 0, max: c.k === "num" && c.unit === "%" ? 100 : 255 }),
  );
  const a = alpha ? num(alpha, ["", "%"], "an alpha", { min: 0, max: alpha.k === "num" && alpha.unit === "%" ? 100 : 1 }) : null;
  return groups.length > 1 ? `${t.name}(${[...out, ...(a ? [a] : [])].join(", ")})` : `${t.name}(${out.join(" ")}${a ? ` / ${a}` : ""})`;
}

// Shadows

function shadow(terms: readonly Term[], ctx: ValueContext, text = false): string {
  if (terms.length === 1 && ident(terms[0], ["none"])) return "none";
  const layers = commas(terms);
  if (layers.length > 4) return fail("at most four shadows in a list");
  return layers
    .map((layer) => {
      let inset = false;
      let col: string | null = null;
      const lengths: string[] = [];
      let lengthsDone = false;
      for (const t of layer) {
        if (ident(t, ["inset"])) {
          if (text) return fail("a glow is a text shadow round the letters, so it is never inset");
          if (inset) return fail("inset is said once");
          inset = true;
          lengthsDone = lengths.length > 0;
        } else if (t.k === "num") {
          if (lengthsDone) return fail("a shadow's lengths come together");
          // The third length is the blur, which cannot be negative.
          lengths.push(num(t, LENGTH, "a length", lengths.length === 2 ? { min: 0 } : {}));
        } else {
          if (col !== null) return fail("a shadow has one colour");
          col = color(t, ctx);
          lengthsDone = lengths.length > 0;
        }
      }
      if (text && lengths.length > 3) return fail("a glow is two or three lengths and a colour: a text shadow has no spread");
      if (lengths.length < 2 || lengths.length > 4) return fail("a shadow is two to four lengths, a colour and perhaps inset");
      return [inset ? "inset" : null, ...lengths, col].filter(Boolean).join(" ");
    })
    .join(", ");
}

// Images

const GRADIENTS = new Set(["linear-gradient", "radial-gradient", "conic-gradient", "repeating-linear-gradient", "repeating-radial-gradient", "repeating-conic-gradient"]);
const GRADIENT_WORDS = new Set([
  "to", "top", "right", "bottom", "left", "center", "at", "circle", "ellipse",
  "closest-side", "closest-corner", "farthest-side", "farthest-corner", "from", "in", "srgb", "oklab", "oklch",
]);
const IMAGE_FILE = /\.(svg|png|webp)$/i;
const SAFE_PATH = /^[A-Za-z0-9_][A-Za-z0-9._-]*(?:\/[A-Za-z0-9_][A-Za-z0-9._-]*)*$/;

/** A path in a url(): a file of this design's own, written again as where the compiler copies it. */
function imageUrl(t: Extract<Term, { k: "fn" }>, ctx: ValueContext): string {
  const [arg, ...rest] = t.args;
  if (rest.length || arg?.k !== "str") return fail('url() takes one quoted path, url("logo.svg")');
  const raw = arg.v.trim();
  if (/^[a-z][a-z0-9+.-]*:/i.test(raw) || raw.startsWith("//")) return fail(`url("${raw}") loads from another site. A design carries everything it shows`);
  if (raw.startsWith("/")) return fail(`url("${raw}") is an absolute path; name a file of this design from its root`);
  if (/[?#]/.test(raw)) return fail(`url("${raw}") has a query or a fragment`);
  const rel = raw.replace(/^\.\//, "");
  if (rel.split("/").includes("..") || posix.normalize(rel) !== rel || !SAFE_PATH.test(rel)) return fail(`url("${raw}") is not a plain path inside the design`);
  if (!IMAGE_FILE.test(rel)) return fail(`url("${raw}") is not an SVG, PNG or WebP`);
  if (!ctx.files.has(rel)) return fail(`url("${raw}") is not a file of this design`);
  ctx.images.push(rel);
  return `url("${GRAPHICS_HREF}${rel}")`;
}

function gradient(t: Extract<Term, { k: "fn" }>, ctx: ValueContext): string {
  const groups = commas(t.args);
  let colours = 0;
  const parts = groups.map((g) => {
    if (!g.length) return fail(`${t.name}() has an empty part`);
    return g
      .map((x) => {
        if (x.k === "num") return num(x, [...LENGTH_PCT, ...ANGLE], "a length, percentage or angle");
        if (x.k === "ident" && GRADIENT_WORDS.has(x.v)) return x.v;
        colours++;
        return color(x, ctx);
      })
      .join(" ");
  });
  if (colours < 2) return fail(`${t.name}() needs at least two colours`);
  return `${t.name}(${parts.join(", ")})`;
}

/** `none`, or one to four gradient layers. */
function gradients(terms: readonly Term[], ctx: ValueContext): string {
  if (terms.length === 1 && ident(terms[0], ["none"])) return "none";
  const layers = commas(terms);
  if (layers.length > 4) return fail("at most four gradients in a list");
  return layers
    .map((layer) => {
      const [t, ...more] = layer;
      if (more.length || t?.k !== "fn") return fail("a gradient property is gradients, one to a layer");
      if (t.name === "url") return fail("url() is allowed only in an image property: --logo, --logo-on-primary, --logo-dark, --pattern or --ornament");
      if (GRADIENTS.has(t.name)) return gradient(t, ctx);
      return fail(`${t.name}() is not a gradient this grammar knows`);
    })
    .join(", ");
}

/**
 * `none`, or one url() of the design's own. One, because a design.css
 * registers these as a URL (vocabulary.ts URL_EFFECTS), which is what makes
 * a browser resolve the address beside the stylesheet rather than the page.
 */
function image(terms: readonly Term[], ctx: ValueContext): string {
  if (terms.length === 1 && ident(terms[0], ["none"])) return "none";
  const [t, ...more] = terms;
  if (more.length || t?.k !== "fn" || t.name !== "url") return fail('an image property is none or one url("…") of this design; layer it with a gradient where it is used');
  return imageUrl(t, ctx);
}

// Filters, transforms, time

const FILTERS = new Set(["blur", "saturate", "brightness", "contrast", "hue-rotate"]);

function filter(terms: readonly Term[]): string {
  if (terms.length === 1 && ident(terms[0], ["none"])) return "none";
  if (!terms.length || terms.length > 6) return fail("a filter is one to six of blur(), saturate(), brightness(), contrast() and hue-rotate()");
  return terms
    .map((t) => {
      if (t.k !== "fn" || !FILTERS.has(t.name)) return fail(`${emit(t)} is not a filter here: blur(), saturate(), brightness(), contrast() or hue-rotate()`);
      if (t.args.length !== 1) return fail(`${t.name}() takes one value`);
      const [a] = t.args;
      if (t.name === "blur") return `blur(${num(a, ["px", "rem", "em"], "a length", { min: 0, max: 200 })})`;
      if (t.name === "hue-rotate") return `hue-rotate(${num(a, ANGLE, "an angle")})`;
      return `${t.name}(${num(a, ["", "%"], "an amount", { min: 0, max: a.k === "num" && a.unit === "%" ? 1000 : 10 })})`;
    })
    .join(" ");
}

function time(t: Term | undefined, what: string): string {
  return num(t, TIME, what, { min: 0, max: 600000, zero: false });
}

const EASE_WORDS = ["linear", "ease", "ease-in", "ease-out", "ease-in-out", "step-start", "step-end"];

function easing(t: Term | undefined): string | null {
  if (!t) return null;
  if (t.k === "ident") return EASE_WORDS.includes(t.v) ? t.v : null;
  if (t.k !== "fn") return null;
  if (t.name === "cubic-bezier") {
    const g = commas(t.args);
    if (g.length !== 4 || g.some((x) => x.length !== 1)) return fail("cubic-bezier() takes four numbers");
    return `cubic-bezier(${g.map((x, i) => num(x[0], [""], "a number", i % 2 === 0 ? { min: 0, max: 1 } : { min: -10, max: 10 })).join(", ")})`;
  }
  if (t.name === "steps") {
    const [n, pos, ...more] = commas(t.args);
    if (more.length || n?.length !== 1 || (pos && pos.length !== 1)) return fail("steps() takes a count and perhaps a position");
    if (n[0].k !== "num" || n[0].unit !== "" || !/^\d+$/.test(n[0].v) || Number(n[0].v) < 1 || Number(n[0].v) > 1000) return fail("steps() takes a whole count of 1 to 1000");
    const where = pos ? ident(pos[0], ["start", "end", "jump-start", "jump-end", "jump-none", "jump-both"]) : null;
    if (pos && !where) return fail("steps() ends with start, end or a jump-");
    return `steps(${n[0].v}${where ? `, ${where}` : ""})`;
  }
  return null;
}

/** `none`, or `bs-<name> <time> [easing] [delay] [count] [direction] [fill]`, naming keyframes of this file. */
function animation(terms: readonly Term[], keyframes: ReadonlySet<string>): string {
  if (terms.length === 1 && ident(terms[0], ["none"])) return "none";
  if (terms.some((t) => t.k === "comma")) return fail("an effect names one animation");
  const [name, duration, ...rest] = terms;
  if (name?.k !== "ident" || !KEYFRAMES_NAME.test(name.v)) return fail("an animation begins with the name of a @keyframes bs-… of this file");
  if (!keyframes.has(name.v)) return fail(`${name.v} is not a @keyframes of this file`);
  const out = [name.v, time(duration, "a duration")];
  let i = 0;
  const ease = easing(rest[i]);
  if (ease) (out.push(ease), i++);
  if (rest[i]?.k === "num" && TIME.includes((rest[i] as { unit: string }).unit)) out.push(time(rest[i++], "a delay"));
  const count = rest[i];
  if (ident(count, ["infinite"])) (out.push("infinite"), i++);
  else if (count?.k === "num" && count.unit === "") {
    if (!/^\d+$/.test(count.v) || Number(count.v) > 1000) return fail("an animation repeats a whole number of times, at most 1000, or infinite");
    out.push(count.v);
    i++;
  }
  const direction = ident(rest[i], ["normal", "alternate"]);
  if (direction) (out.push(direction), i++);
  const fill = ident(rest[i], ["both", "forwards", "backwards", "none"]);
  if (fill) (out.push(fill), i++);
  if (i < rest.length) return fail(`${emit(rest[i])} is not part of an animation here: a duration, an easing, a delay, a count, normal or alternate, and a fill`);
  return out.join(" ");
}

function single(terms: readonly Term[], what: string): Term {
  if (terms.length !== 1) return fail(`${what} is one value`);
  return terms[0];
}

function effectValue(kind: Exclude<EffectKind, "animation">, terms: readonly Term[], ctx: ValueContext): string {
  switch (kind) {
    case "shadow":
      return shadow(terms, ctx);
    case "text-shadow":
      return shadow(terms, ctx, true);
    case "gradient":
      return gradients(terms, ctx);
    case "image":
      return image(terms, ctx);
    case "color":
      return color(single(terms, "a colour"), ctx);
    case "filter":
      return filter(terms);
    case "length":
      return num(single(terms, "a length"), LENGTH, "a length", { min: 0, max: 64 });
    case "rule-style":
      return ident(single(terms, "a rule's style"), ["solid", "double", "dotted", "dashed"]) ?? fail("a rule is solid, double, dotted or dashed");
    case "case":
      return ident(single(terms, "a case"), ["none", "uppercase"]) ?? fail("display case is none or uppercase");
    case "initial": {
      const t = single(terms, "a drop cap");
      if (ident(t, ["normal", "none"])) return "normal";
      if (t.k !== "num" || t.unit !== "" || !Number.isInteger(Number(t.v)) || Number(t.v) < 2 || Number(t.v) > 4) return fail("a drop cap is normal, or 2, 3 or 4 lines deep");
      return emit(t);
    }
  }
}

// Keyframes

export const KEYFRAMES_NAME = /^bs-[a-z0-9]+(?:-[a-z0-9]+)*$/;
const ANIMATED = new Set(["opacity", "transform", "filter", "background-position"]);
const TRANSFORMS = new Set(["translate", "translatex", "translatey", "scale", "rotate"]);
const TRANSFORM_NAME: Record<string, string> = { translate: "translate", translatex: "translateX", translatey: "translateY", scale: "scale", rotate: "rotate" };

function transform(terms: readonly Term[]): string {
  if (terms.length === 1 && ident(terms[0], ["none"])) return "none";
  if (!terms.length || terms.length > 6) return fail("a transform is one to six of translate(), translateX(), translateY(), scale() and rotate()");
  return terms
    .map((t) => {
      if (t.k !== "fn" || !TRANSFORMS.has(t.name)) return fail(`${emit(t)} is not a transform here: translate(), translateX(), translateY(), scale() or rotate()`);
      const g = commas(t.args);
      if (g.some((x) => x.length !== 1)) return fail(`${t.name}() takes values separated by commas`);
      const args = g.map((x) => x[0]);
      const name = TRANSFORM_NAME[t.name];
      if (t.name === "rotate") {
        if (args.length !== 1) return fail("rotate() takes one angle");
        return `rotate(${num(args[0], ANGLE, "an angle")})`;
      }
      if (t.name === "scale") {
        if (args.length < 1 || args.length > 2) return fail("scale() takes one or two numbers");
        return `scale(${args.map((a) => num(a, ["", "%"], "a scale", { min: 0, max: a.k === "num" && a.unit === "%" ? 1000 : 10 })).join(", ")})`;
      }
      const max = t.name === "translate" ? 2 : 1;
      if (args.length < 1 || args.length > max) return fail(`${name}() takes ${max === 2 ? "one or two lengths" : "one length"}`);
      return `${name}(${args.map((a) => num(a, ["px", "rem", "em", "%"], "a length")).join(", ")})`;
    })
    .join(" ");
}

function backgroundPosition(terms: readonly Term[]): string {
  const layers = commas(terms);
  if (layers.length > 4) return fail("at most four positions");
  return layers
    .map((layer) => {
      if (!layer.length || layer.length > 4) return fail("a position is one to four lengths or keywords");
      return layer.map((t) => ident(t, ["left", "right", "top", "bottom", "center"]) ?? num(t, ["px", "rem", "em", "%"], "a length")).join(" ");
    })
    .join(", ");
}

function keyframeValue(prop: string, terms: readonly Term[]): string {
  switch (prop) {
    case "opacity": {
      const t = single(terms, "an opacity");
      return num(t, ["", "%"], "an opacity", { min: 0, max: t.k === "num" && t.unit === "%" ? 100 : 1 });
    }
    case "transform":
      return transform(terms);
    case "filter":
      return filter(terms);
    default:
      return backgroundPosition(terms);
  }
}

// ── The sheet ──────────────────────────────────────────────────────────────

/** Reads an effects.css. Every finding is an error but the one about a dark block a light design will not use. */
export function parseEffects(text: string, context: EffectsContext): ParsedEffects {
  const out: ParsedEffects = { light: new Map(), dark: new Map(), namedLight: new Set(), keyframes: [], images: new Set(), findings: [] };
  const finding = (line: number | null, message: string) =>
    out.findings.push({ severity: "error", rule: EFFECTS_RULE, path: EFFECTS_SOURCE, message: `${EFFECTS_SOURCE}${line ? ` line ${line}` : ""}: ${message}` });
  if (Buffer.byteLength(text, "utf8") > EFFECTS_MAX_BYTES) {
    finding(null, `is over ${EFFECTS_MAX_BYTES / 1024} KB; an effects layer is a few dozen declarations`);
    return out;
  }

  let toks: Tok[];
  try {
    toks = tokenize(text);
  } catch (e) {
    if (!(e instanceof EffectsError)) throw e;
    finding(e.line, `${e.message}. Nothing in this file was used.`);
    return out;
  }

  // Animations name keyframes that may come later in the file: they are checked once it is read.
  const pending: Array<{ scheme: "light" | "dark"; prop: EffectProperty; terms: Term[]; line: number }> = [];
  const light = new Map<EffectProperty, DeclaredEffect>();
  const dark = new Map<EffectProperty, DeclaredEffect>();
  const keyframes: Keyframes[] = [];
  let pos = 0;
  const peek = () => toks[pos];
  const next = () => toks[pos++];
  const isPunct = (t: Tok, v: string) => t.t === "punct" && t.v === v;
  const expect = (v: string, what: string) => {
    const t = next();
    if (!isPunct(t, v)) throw new EffectsError(`expected ${what}`, t.line);
  };
  const expectIdent = (v: string, what: string) => {
    const t = next();
    if (t.t !== "ident" || t.v !== v) throw new EffectsError(`expected ${what}`, t.line);
  };

  /** The tokens of one value, up to its `;` or the block's `}`, as terms. */
  const readValue = (): Term[] => {
    const stack: Term[][] = [[]];
    const fns: Array<Extract<Term, { k: "fn" }>> = [];
    for (;;) {
      const t = peek();
      if (t.t === "eof") throw new EffectsError("the file ends inside a declaration", t.line);
      if (t.t === "punct" && (t.v === ";" || t.v === "}") && fns.length === 0) break;
      if (t.t === "punct" && (t.v === "{" || t.v === ";" || t.v === "}")) throw new EffectsError(`'${t.v}' cannot be inside a value`, t.line);
      next();
      const top = stack[stack.length - 1];
      if (t.t === "fn") {
        const f: Extract<Term, { k: "fn" }> = { k: "fn", name: t.v, args: [] };
        top.push(f);
        fns.push(f);
        stack.push(f.args);
      } else if (t.t === "punct" && t.v === ")") {
        if (!fns.length) throw new EffectsError("')' closes nothing", t.line);
        fns.pop();
        stack.pop();
      } else if (t.t === "punct" && t.v === "(") throw new EffectsError("'(' belongs to a function, as in rgb(…)", t.line);
      else if (t.t === "punct" && t.v === ",") top.push({ k: "comma" });
      else if (t.t === "punct" && t.v === "/") top.push({ k: "slash" });
      else if (t.t === "punct" && t.v === ":") throw new EffectsError("':' cannot be inside a value", t.line);
      else if (t.t === "at") throw new EffectsError(`@${t.v} cannot be inside a value`, t.line);
      else if (t.t === "num") {
        if (!ALLOWED_UNITS.has(t.unit)) throw new EffectsError(`'${t.v}${t.unit}' uses a unit this grammar does not allow (px, rem, em, %, pt, deg, turn, ms, s)`, t.line);
        top.push({ k: "num", v: t.v, unit: t.unit });
      } else if (t.t === "hash") top.push({ k: "hash", v: t.v });
      else if (t.t === "str") top.push({ k: "str", v: t.v });
      else if (t.t === "ident") top.push({ k: "ident", v: t.v });
    }
    return stack[0];
  };

  /** `name: value;` pairs to the block's `}`, each handed to `take` with its line. */
  const readDeclarations = (take: (name: string, terms: Term[], line: number) => void) => {
    for (;;) {
      const t = peek();
      if (isPunct(t, "}")) return;
      if (isPunct(t, ";")) {
        next();
        continue;
      }
      if (t.t !== "ident") throw new EffectsError("expected a property name", t.line);
      next();
      expect(":", `':' after ${t.v}`);
      const value = readValue();
      if (!value.length) throw new EffectsError(`${t.v} has no value`, t.line);
      take(t.v, value, t.line);
      if (isPunct(peek(), ";")) next();
    }
  };

  const rootBlock = (scheme: "light" | "dark") => {
    expect(":", "':root'");
    expectIdent("root", "':root'");
    expect("{", "'{' after :root");
    const into = scheme === "light" ? light : dark;
    readDeclarations((name, terms, line) => {
      if (!(name in EFFECT_KINDS)) {
        const why = name.startsWith("--color-") || name.startsWith("--font-") || name.startsWith("--text-") || name.startsWith("--radius-") || name.startsWith("--spacing-") ? `; ${name} comes from the DESIGN.md` : "";
        finding(line, `${name} is not an effect property${why}. An effects.css sets only ${Object.keys(EFFECT_KINDS).join(", ")}.`);
        return;
      }
      const prop = name as EffectProperty;
      if (scheme === "light") out.namedLight.add(prop);
      if (into.has(prop) || pending.some((p) => p.scheme === scheme && p.prop === prop)) {
        finding(line, `${prop} is set twice in the ${scheme} block`);
        return;
      }
      const kind = EFFECT_KINDS[prop];
      if (kind === "animation") {
        pending.push({ scheme, prop, terms, line });
        return;
      }
      const ctx: ValueContext = { ...context, images: [] };
      try {
        into.set(prop, { value: effectValue(kind, terms, ctx), images: ctx.images });
      } catch (e) {
        if (!(e instanceof ValueError)) throw e;
        finding(line, `${prop}: ${e.message}.`);
      }
    });
    expect("}", "'}' to close :root");
  };

  const keyframesBlock = (line: number) => {
    const name = next();
    if (name.t !== "ident" || !KEYFRAMES_NAME.test(name.v)) throw new EffectsError("a @keyframes here is named bs-<name>, in lower case", line);
    if (keyframes.some((k) => k.name === name.v)) throw new EffectsError(`@keyframes ${name.v} is declared twice`, name.line);
    expect("{", `'{' after @keyframes ${name.v}`);
    const frames: Keyframes["frames"] = [];
    while (!isPunct(peek(), "}")) {
      const selectors: string[] = [];
      for (;;) {
        const s = next();
        if (s.t === "ident" && (s.v === "from" || s.v === "to")) selectors.push(s.v);
        else if (s.t === "num" && s.unit === "%" && Number(s.v) >= 0 && Number(s.v) <= 100) selectors.push(`${s.v}%`);
        else throw new EffectsError(`a frame of ${name.v} is from, to or a percentage`, s.line);
        if (isPunct(peek(), ",")) {
          next();
          continue;
        }
        break;
      }
      expect("{", "'{' after a frame's selector");
      const declarations: Array<[string, string]> = [];
      readDeclarations((prop, terms, at) => {
        if (!ANIMATED.has(prop)) {
          finding(at, `${name.v} animates ${prop}. A keyframe may animate only opacity, transform, filter and background-position, which move nothing else on the page.`);
          return;
        }
        try {
          declarations.push([prop, keyframeValue(prop, terms)]);
        } catch (e) {
          if (!(e instanceof ValueError)) throw e;
          finding(at, `${name.v} ${prop}: ${e.message}.`);
        }
      });
      expect("}", "'}' to close a frame");
      frames.push({ selectors, declarations });
    }
    expect("}", `'}' to close @keyframes ${name.v}`);
    keyframes.push({ name: name.v, frames });
  };

  try {
    let sawLight = false;
    let sawDark = false;
    for (;;) {
      const t = peek();
      if (t.t === "eof") break;
      if (isPunct(t, ":")) {
        if (sawLight) throw new EffectsError("there is one :root block", t.line);
        sawLight = true;
        rootBlock("light");
      } else if (t.t === "at" && t.v === "media") {
        next();
        if (sawDark) throw new EffectsError("there is one dark block", t.line);
        sawDark = true;
        expect("(", "(prefers-color-scheme: dark)");
        expectIdent("prefers-color-scheme", "(prefers-color-scheme: dark), the only @media here");
        expect(":", "(prefers-color-scheme: dark)");
        expectIdent("dark", "(prefers-color-scheme: dark)");
        expect(")", "(prefers-color-scheme: dark)");
        expect("{", "'{' after the @media");
        rootBlock("dark");
        expect("}", "'}' to close the @media");
      } else if (t.t === "at" && t.v === "keyframes") {
        next();
        keyframesBlock(t.line);
      } else if (t.t === "at") {
        throw new EffectsError(`@${t.v} is not allowed: only @media (prefers-color-scheme: dark) and @keyframes bs-…`, t.line);
      } else {
        throw new EffectsError("only :root, @media (prefers-color-scheme: dark) and @keyframes bs-… are allowed at the top of the file", t.line);
      }
    }
  } catch (e) {
    if (!(e instanceof EffectsError)) throw e;
    finding(e.line, `${e.message}. Nothing in this file was used.`);
    // Fail closed: a file that is not this grammar is not partly used. What it names still counts as named.
    return { light: new Map(), dark: new Map(), namedLight: out.namedLight, keyframes: [], images: new Set(), findings: out.findings };
  }

  const names = new Set(keyframes.map((k) => k.name));
  for (const p of pending) {
    try {
      (p.scheme === "light" ? light : dark).set(p.prop, { value: animation(p.terms, names), images: [] });
    } catch (e) {
      if (!(e instanceof ValueError)) throw e;
      finding(p.line, `${p.prop}: ${e.message}.`);
    }
  }
  for (const d of [...light.values(), ...dark.values()]) for (const i of d.images) out.images.add(i);
  return { ...out, light, dark, keyframes };
}

/** The keyframes as CSS, from their checked parts. */
export function keyframesCss(keyframes: readonly Keyframes[]): string {
  return keyframes
    .map((k) =>
      [
        `@keyframes ${k.name} {`,
        ...k.frames.flatMap((f) => [`  ${f.selectors.join(", ")} {`, ...f.declarations.map(([p, v]) => `    ${p}: ${v};`), "  }"]),
        "}",
      ].join("\n"),
    )
    .join("\n\n");
}

/** The files an effects.css names, read loosely, so a revision knows which of its carried files to fetch and check. */
export function namedImages(text: string): string[] {
  return [...text.matchAll(/url\(\s*["']([^"'\\)]+)["']\s*\)/gi)].map((m) => m[1].trim().replace(/^\.\//, ""));
}
