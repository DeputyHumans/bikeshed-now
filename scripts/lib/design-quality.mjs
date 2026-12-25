// SPDX-License-Identifier: Apache-2.0
// The design rules a built-in design or template can be checked against mechanically (SPEC §25, §26).

/*
 * The rules are claude-plugin/skills/bs-design/references/design-rules.md;
 * every finding here cites one by its id, and tools/design-quality.test.mjs
 * holds that each cited id exists there. Only the built-ins are held to
 * these: a person's own design is never blocked on taste. A design waives an
 * Avoid or a Do it breaks on purpose with a line in its Decisions section,
 * `Waives D-21: <reason>`; a Never cannot be waived, and a waiver that names
 * no rule is itself a finding.
 *
 * What only a render decides (an accent's share of the screen, the scored
 * review) is judged from the design's page, not here.
 */

import { posix } from "node:path";

/** Every rule id this file can report, for the test that holds them to the reference. */
export const RULES_CITED = Object.freeze(["D-01", "D-02", "D-03", "D-04", "D-05", "D-08", "D-13", "D-15", "D-16", "D-17", "D-20", "D-21", "D-22", "D-23", "D-24", "D-25", "D-30", "D-38", "D-42", "D-43", "D-44", "D-45", "D-53", "D-54", "D-55", "D-56", "D-67", "D-72", "D-78", "D-83", "D-84", "D-85", "D-86", "D-87", "D-90", "D-91", "D-94", "D-97"]);

/** Rules that are Never: a waiver does not silence them. */
export const NEVER = Object.freeze(new Set(["D-43", "D-44", "D-56", "D-67", "D-72", "D-94"]));

/** Words that choose nothing on their own (D-02). */
export const EMPTY_DIRECTION_WORDS = Object.freeze(["clean", "modern", "professional", "sleek", "minimal", "elegant"]);

/** Faces every interface already uses, as a design's text face (D-21). */
export const OVERUSED_TEXT_FACES = Object.freeze(["Inter", "Geist", "Roboto", "Open Sans", "Lato", "Montserrat", "Poppins", "Nunito", "Nunito Sans", "Raleway", "Source Sans 3", "Source Sans Pro", "Noto Sans", "Arial", "Helvetica"]);

/** Display faces every launch page wore in the same season (D-22). */
export const SEASONAL_DISPLAY_FACES = Object.freeze(["Playfair Display", "Bebas Neue", "Space Grotesk", "Fraunces", "Syne", "Clash Display", "Unbounded"]);

/** Empty words in sample copy (D-53). */
export const EMPTY_WORDS = Object.freeze(["seamless", "seamlessly", "robust", "cutting-edge", "next-generation", "world-class", "best-in-class", "revolutionary", "game-changing", "empower", "empowers", "unlock", "unlocks", "supercharge", "elevate", "elevates", "synergy", "synergies", "enterprise-grade"]);

/** Buttons and links that do not say what happens (D-54). */
export const VAGUE_ACTIONS = Object.freeze(["learn more", "get started", "click here", "submit", "discover"]);

/** Placeholder people and companies that announce themselves (D-56). */
const ANNOUNCED_PLACEHOLDERS = /\b(john doe|jane doe|acme|lorem ipsum)\b/i;

/** The four Stance values a design declares (D-04); the last is exempt from D-13 and D-14. */
export const STANCES = Object.freeze(["quiet", "marked", "bold", "immersed"]);

/** Most fonts one design may ship, in bytes (D-30). */
export const FONT_BUDGET_BYTES = 160 * 1024;

/** The largest corner radius short of a pill, in px (D-38). */
export const MAX_RADIUS_PX = 32;

/** How far apart two designs' primary and ground must be, summed, in OKLab, by day and by night (D-08). */
export const MIN_DESIGN_DISTANCE = 0.08;

/** How far apart two designs' bands must be in OKLab (D-08): a cover is mostly its band, whatever its accent. */
export const MIN_COVER_DISTANCE = 0.05;

/** Ink and ground roles read against each other (D-67). */
const CONTRAST_PAIRS = Object.freeze([
  ["on-surface", "surface"],
  ["on-surface-variant", "surface"],
  ["primary", "surface"],
  ["error", "surface"],
  ["on-surface", "surface-variant"],
  ["on-surface-variant", "surface-variant"],
  ["primary", "surface-variant"],
  ["on-primary", "primary"],
  ["on-band", "band"],
  ["on-secondary", "secondary"],
]);

// --- Colour ---------------------------------------------------------------

/** "#rrggbb" or "#rgb" (alpha ignored) to linear sRGB, or null. */
function linear(hex) {
  const m = /^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.exec(String(hex ?? "").trim());
  if (!m) return null;
  let h = m[1];
  if (h.length === 3) h = h.split("").map((c) => c + c).join("");
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
}

/** "#rrggbb" or "#rgb" to OKLab {L, a, b} and OKLCH {C, h}, or null. */
export function oklch(hex) {
  const rgb = linear(hex);
  if (!rgb) return null;
  const [r, g, b] = rgb;
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const mm = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const L = 0.2104542553 * l + 0.793617785 * mm - 0.0040720468 * s;
  const A = 1.9779984951 * l - 2.428592205 * mm + 0.4505937099 * s;
  const B = 0.0259040371 * l + 0.7827717662 * mm - 0.808675766 * s;
  let hue = (Math.atan2(B, A) * 180) / Math.PI;
  if (hue < 0) hue += 360;
  return { L, a: A, b: B, C: Math.hypot(A, B), h: hue };
}

/** WCAG 2 contrast ratio of two hex colours, or null when either is unreadable. */
export function contrastRatio(x, y) {
  const lum = (hex) => {
    const c = linear(hex);
    return c ? 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2] : null;
  };
  const p = lum(x);
  const q = lum(y);
  if (p === null || q === null) return null;
  return (Math.max(p, q) + 0.05) / (Math.min(p, q) + 0.05);
}

/** Euclidean distance in OKLab between two hex colours, or Infinity when either is unreadable. */
export function deltaOk(x, y) {
  const p = oklch(x);
  const q = oklch(y);
  if (!p || !q) return Infinity;
  return Math.hypot(p.L - q.L, p.a - q.a, p.b - q.b);
}

function hueGap(a, b) {
  const d = Math.abs(a - b) % 360;
  return d > 180 ? 360 - d : d;
}

// --- Reading a design --------------------------------------------------------

/**
 * The front matter's colours (light, and `dark`) and typography roles, read
 * from the small YAML subset a DESIGN.md front matter uses: nested maps of
 * scalars, two-space indents. Anything else is ignored, not guessed at.
 */
export function readFrontMatter(text) {
  const m = /^---\r?\n([\s\S]*?)\r?\n---/.exec(String(text));
  const out = { colors: {}, dark: {}, typography: {}, rounded: {} };
  if (!m) return out;
  const path = [];
  for (const raw of m[1].split(/\r?\n/)) {
    if (!raw.trim() || raw.trim().startsWith("#")) continue;
    const indent = raw.length - raw.trimStart().length;
    const kv = /^([A-Za-z0-9_-]+):\s*(.*)$/.exec(raw.trim());
    if (!kv) continue;
    const depth = indent / 2;
    path.length = depth;
    const [, key, value] = kv;
    if (value === "") {
      path[depth] = key;
      continue;
    }
    const v = value.replace(/^["']|["']$/g, "");
    if (path[0] === "colors" && depth === 1) out.colors[key] = v;
    else if (path[0] === "colors" && path[1] === "dark" && depth === 2) out.dark[key] = v;
    else if (path[0] === "typography" && depth === 2) (out.typography[path[1]] ??= {})[key] = v;
    else if (path[0] === "rounded" && depth === 1) out.rounded[key] = v;
  }
  return out;
}

/** The text of a `## Heading` section of a Markdown body, up to the next `## `, or "". */
function section(text, heading) {
  const re = new RegExp(`^##\\s+${heading}\\s*$([\\s\\S]*?)(?=^##\\s|(?![\\s\\S]))`, "m");
  return re.exec(String(text))?.[1] ?? "";
}

/** A `**Label.** text` paragraph's text, from anywhere in the body, or null. */
function labelled(text, label) {
  const re = new RegExp(`^\\*\\*${label}\\.\\*\\*\\s*(.+)$`, "mi");
  return re.exec(String(text))?.[1]?.trim() ?? null;
}

/**
 * The blocks of a built-in DESIGN.md: Purpose, Temperament, Stance, Calling
 * card and Contrast as labelled paragraphs of its Overview, the scale ratio
 * its Typography states, and a Decisions section of list items. Waivers are
 * the Decisions items that start `Waives D-NN:`.
 */
export function readBlocks(text) {
  const temperament = labelled(text, "Temperament");
  const scale = (name) => {
    const m = new RegExp(`${name}\\s+(\\d)`, "i").exec(temperament ?? "");
    return m ? Number(m[1]) : null;
  };
  const decisions = section(text, "Decisions").split(/\r?\n/).map((l) => /^\s*[-*]\s+(.+)$/.exec(l)?.[1]).filter(Boolean);
  const waivers = new Map();
  for (const d of decisions) {
    const w = /^Waives\s+([^:]+):\s*(.+)$/i.exec(d);
    if (!w) continue;
    for (const id of w[1].match(/D-\d{2}/gi) ?? []) waivers.set(id.toUpperCase(), w[2]);
  }
  const ratio = /scale ratio\D{0,12}(\d+(?:\.\d+)?)/i.exec(section(text, "Typography"));
  return {
    purpose: labelled(text, "Purpose"),
    temperament: temperament ? { density: scale("density"), tempo: scale("tempo"), motion: scale("motion") } : null,
    stance: labelled(text, "Stance"),
    callingCard: labelled(text, "Calling card"),
    aaa: /^AAA\b/i.test(labelled(text, "Contrast") ?? ""),
    ratio: ratio ? Number(ratio[1]) : null,
    decisions,
    waivers,
  };
}

/** `Bikeshed X` → its upstream family, from the `Upstream :` lines of a design's fonts/OFL.txt. */
export function upstreamFaces(oflText) {
  const map = new Map();
  let current = null;
  for (const line of String(oflText ?? "").split(/\r?\n/)) {
    const head = /^(Bikeshed [^\s].*?)\s*$/.exec(line);
    if (head && !line.startsWith(" ")) current = head[1];
    const up = /^\s+Upstream\s*:\s*(.+?)\s+v?\d/.exec(line);
    if (up && current) map.set(current, up[1].trim());
  }
  return map;
}

/** The styles a fonts.css declares per family: {family: [{weight, style}]}. */
export function fontFaces(css) {
  const out = {};
  for (const m of String(css ?? "").matchAll(/@font-face\s*\{([^}]*)\}/g)) {
    const body = m[1];
    const family = /font-family:\s*["']?([^"';]+)["']?/.exec(body)?.[1]?.trim();
    if (!family) continue;
    const weight = /font-weight:\s*([^;]+)/.exec(body)?.[1]?.trim() ?? "400";
    const style = /font-style:\s*([^;]+)/.exec(body)?.[1]?.trim() ?? "normal";
    (out[family] ??= []).push({ weight, style });
  }
  return out;
}

/** The first family of a CSS font-family list, unquoted. */
function firstFamily(list) {
  return String(list ?? "").split(",")[0].trim().replace(/^["']|["']$/g, "");
}

/** A CSS length in px: px as given, rem and em at 16, a bare number as px. Null otherwise. */
function px(v) {
  const m = /^(-?\d*\.?\d+)(px|rem|em)?$/.exec(String(v ?? "").trim());
  if (!m) return null;
  return Number(m[1]) * (m[2] === "rem" || m[2] === "em" ? 16 : 1);
}

/** Letter spacing in em: em as given, px divided by the size. Null when absent. */
function trackingEm(v, size) {
  const m = /^(-?\d*\.?\d+)(em|px)?$/.exec(String(v ?? "").trim());
  if (!m) return null;
  return m[2] === "px" ? Number(m[1]) / size : Number(m[1]);
}

/** Line height as a ratio: unitless as given, a length divided by the size. */
function leading(v, size) {
  const m = /^(\d*\.?\d+)(px|rem|em)?$/.exec(String(v ?? "").trim());
  if (!m) return null;
  return m[2] ? px(v) / size : Number(m[1]);
}

/** Declarations of the first `:root { … }` block of an effects.css, as {name: value}. */
export function rootDeclarations(css) {
  const m = /:root\s*\{([^}]*)\}/.exec(String(css ?? ""));
  const out = {};
  if (!m) return out;
  for (const d of m[1].split(";")) {
    const kv = /^\s*(--[a-z0-9-]+)\s*:\s*([\s\S]+?)\s*$/i.exec(d);
    if (kv) out[kv[1]] = kv[2];
  }
  return out;
}

/** Hex colours in a CSS value: hex as written, `rgb()` converted, `var(--color-x)` resolved through the design's light colours. */
function coloursIn(value, colors) {
  const out = [];
  const hex2 = (v) => Math.max(0, Math.min(255, Math.round(Number(v)))).toString(16).padStart(2, "0");
  for (const m of String(value).matchAll(/#[0-9a-f]{3,8}\b|var\(\s*--color-([a-z0-9-]+)\s*\)|rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/gi)) {
    if (m[0].startsWith("#")) out.push(m[0]);
    else if (m[1]) out.push(colors[m[1]] ?? null);
    else out.push(`#${hex2(m[2])}${hex2(m[3])}${hex2(m[4])}`);
  }
  return out.filter(Boolean);
}

/** A CSS value split on top-level commas, with every parenthesised argument emptied. */
function topLevel(value) {
  const parts = [""];
  let depth = 0;
  for (const ch of String(value)) {
    if (ch === "(") depth += 1;
    if (ch === ")") depth -= 1;
    if (ch === "," && depth === 0) parts.push("");
    else if (depth === 0 || (depth === 1 && ch === "(")) parts[parts.length - 1] += ch;
  }
  return parts;
}

/** Blur radii, in px, of each shadow in a shadow list: the third length of each, a bare 0 counted. */
function blurs(value) {
  return topLevel(value).map((s) => {
    const lengths = [...s.matchAll(/(?:^|\s)(-?\d*\.?\d+)(px|rem|em)?(?=\s|$)/g)].map((m) => Number(m[1]) * (m[2] === "rem" || m[2] === "em" ? 16 : 1));
    return lengths.length >= 3 ? lengths[2] : 0;
  });
}

/** The offset, in px, of each shadow in a shadow list that has no blur and is not inset (a hard copy of the box), or none. */
function hardOffsets(value) {
  return topLevel(value)
    .filter((s) => !/\binset\b/i.test(s))
    .map((s) => [...s.matchAll(/(?:^|\s)(-?\d*\.?\d+)(px|rem|em)?(?=\s|$)/g)].map((m) => Number(m[1]) * (m[2] === "rem" || m[2] === "em" ? 16 : 1)))
    .filter((l) => l.length >= 2 && (l[2] ?? 0) === 0)
    .map((l) => Math.max(Math.abs(l[0]), Math.abs(l[1])));
}

/** Each `cubic-bezier()` in a text whose curve passes its end and comes back: a second or fourth value outside 0 to 1. */
export function overshoots(text) {
  return [...String(text ?? "").matchAll(/cubic-bezier\(\s*([-\d.]+)\s*,\s*([-\d.]+)\s*,\s*([-\d.]+)\s*,\s*([-\d.]+)\s*\)/gi)]
    .filter((m) => [Number(m[2]), Number(m[4])].some((y) => y < 0 || y > 1))
    .map((m) => m[0]);
}

/** An animation shorthand's first duration in ms and its iteration count (Infinity for `infinite`). */
export function animationRun(value) {
  const v = String(value);
  const time = /(\d*\.?\d+)(ms|s)\b/.exec(v);
  const ms = time ? Number(time[1]) * (time[2] === "s" ? 1000 : 1) : 0;
  if (/\binfinite\b/.test(v)) return { ms, iterations: Infinity };
  // A bare number left once the times and the cubic-bezier arguments are gone is the iteration count.
  const rest = v.replace(/[a-z-]+\([^)]*\)/gi, " ").replace(/(\d*\.?\d+)(ms|s)\b/g, " ");
  const count = /(?:^|\s)(\d+(?:\.\d+)?)(?=\s|$)/.exec(rest);
  return { ms, iterations: count ? Number(count[1]) : 1 };
}

/** Each `@keyframes` block's end frame (`to` or `100%`) declarations, by name, or null when it has none. */
export function keyframeEnds(css) {
  const out = {};
  const text = String(css ?? "");
  for (const m of text.matchAll(/@keyframes\s+([\w-]+)\s*\{/g)) {
    let depth = 1;
    let i = m.index + m[0].length;
    const start = i;
    while (i < text.length && depth > 0) {
      if (text[i] === "{") depth += 1;
      if (text[i] === "}") depth -= 1;
      i += 1;
    }
    const body = text.slice(start, i - 1);
    const end = /(?:^|[\s}])(?:to|100%)\s*\{([^}]*)\}/.exec(body);
    out[m[1]] = end ? end[1] : null;
  }
  return out;
}

// --- Checking one design --------------------------------------------------------

/**
 * Findings for one built-in design, each {rule, message}. `files` holds what
 * the bundle has: `design` (DESIGN.md text), `effects` (effects.css text or
 * null), `ofl` (fonts/OFL.txt or null), `fontsCss` (fonts/fonts.css or null),
 * `fontBytes` (the total of fonts/*.woff2), `specimen` (specimen.json parsed,
 * or null) and `knownRules` (the reference's ids).
 */
export function checkDesign(files) {
  const findings = [];
  const text = files.design ?? "";
  const fm = readFrontMatter(text);
  const b = readBlocks(text);
  const find = (rule, message) => {
    if (NEVER.has(rule) || !b.waivers.has(rule)) findings.push({ rule, message });
  };

  // The brief (D-01 to D-05) and Decisions (D-78).
  if (!b.purpose) find("D-01", "no **Purpose.** paragraph: who reads it, two kinds of document, the feeling at first sight");
  else {
    const loose = EMPTY_DIRECTION_WORDS.filter((w) => new RegExp(`\\b${w}\\b`, "i").test(b.purpose));
    if (loose.length && !/\b(the way|like|as in)\b/i.test(b.purpose)) find("D-02", `the Purpose leans on ${loose.join(", ")} without a reference that narrows it`);
  }
  const t = b.temperament;
  if (!t || !(t.density >= 1 && t.density <= 3) || !(t.tempo >= 1 && t.tempo <= 3) || !(t.motion >= 0 && t.motion <= 3)) find("D-03", "no **Temperament.** paragraph giving density 1–3, tempo 1–3 and motion 0–3");
  const stance = b.stance?.toLowerCase().split(/[\s.:,]/)[0] ?? null;
  if (!stance || !STANCES.includes(stance)) find("D-04", `no **Stance.** paragraph opening with one of ${STANCES.join(", ")}`);
  if (!b.callingCard) find("D-05", "no **Calling card.** paragraph naming the one thing a reader remembers, and the token that carries it");
  if (b.decisions.length === 0) find("D-78", "no ## Decisions section with a reason for each major choice");
  const immersed = stance === "immersed";

  // Colour (D-13, D-15, D-16, D-17, D-67).
  const tinted = (c) => c.C >= 0.004 && c.C <= 0.02;
  const ground = oklch(fm.colors.surface);
  const ink = oklch(fm.colors["on-surface"]);
  if (ground && ink && !(tinted(ink) && ink.L >= 0.15 && ink.L <= 0.28 && (immersed || (tinted(ground) && ground.L >= 0.94 && ground.L <= 0.99)))) {
    find("D-13", `ground ${fm.colors.surface} (L ${ground.L.toFixed(3)}, C ${ground.C.toFixed(3)}) and ink ${fm.colors["on-surface"]} (L ${ink.L.toFixed(3)}, C ${ink.C.toFixed(3)}): want a tinted ground at L 0.94–0.99 and ink at L 0.15–0.28, chroma 0.004–0.02`);
  }
  // A warm cream ground under a palette of other hues is the paper nobody chose (D-83); a tint toward the primary, or toward a band of real colour, is the palette's own.
  const primary = oklch(fm.colors.primary);
  const band = fm.colors.band ? oklch(fm.colors.band) : null;
  const near = (c) => c && c.C >= 0.04 && hueGap(ground.h, c.h) <= 60;
  if (!immersed && ground && primary && ground.C >= 0.01 && ground.h >= 50 && ground.h <= 110 && !near(primary) && !near(band)) {
    find("D-83", `ground ${fm.colors.surface} is a warm cream (hue ${Math.round(ground.h)}°, C ${ground.C.toFixed(3)}) under a primary ${Math.round(hueGap(ground.h, primary.h))}° of hue away${band ? ` and a band ${Math.round(hueGap(ground.h, band.h))}° away` : ""}`);
  }
  const darkGround = oklch(fm.dark.surface);
  const darkInk = oklch(fm.dark["on-surface"]);
  if (darkGround && darkInk && !(darkGround.L >= 0.14 && darkGround.L <= 0.24 && darkInk.L >= 0.9 && darkInk.L <= 0.96)) {
    find("D-17", `dark ground ${fm.dark.surface} (L ${darkGround.L.toFixed(3)}) and ink ${fm.dark["on-surface"]} (L ${darkInk.L.toFixed(3)}): want ground at L 0.14–0.24 and ink at 0.90–0.96`);
  }
  const schemes = [["light", fm.colors], ...(Object.keys(fm.dark).length ? [["dark", { ...fm.colors, ...fm.dark }]] : [])];
  for (const [scheme, colors] of schemes) {
    for (const [fg, bg] of CONTRAST_PAIRS) {
      const r = contrastRatio(colors[fg], colors[bg]);
      const need = b.aaa ? 7 : 4.5;
      if (r !== null && r < need) find("D-67", `${scheme}: ${fg} on ${bg} is ${r.toFixed(2)}:1, under ${need}:1`);
    }
  }

  const fx = rootDeclarations(files.effects);
  for (const [name, value] of Object.entries(fx)) {
    if (!/gradient\(/i.test(value)) continue;
    const stops = coloursIn(value, fm.colors).map(oklch).filter((c) => c && c.C > 0.08);
    let widest = 0;
    for (const p of stops) for (const q of stops) widest = Math.max(widest, hueGap(p.h, q.h));
    // Violet into blue is the gradient generators reach for first, and only about 30° apart in OKLCH.
    const violet = stops.some((c) => c.h >= 275 && c.h <= 320);
    if (widest > 60 || (violet && widest >= 25)) find("D-15", `${name} runs between saturated hues ${Math.round(widest)}° apart${violet ? ", one of them violet" : ""}`);
  }
  for (const [name, value] of Object.entries(fx)) {
    if (!/^--(glow|shadow)/.test(name) || /^\s*none\s*$/i.test(value)) continue;
    const saturated = coloursIn(value, fm.colors).some((c) => (oklch(c)?.C ?? 0) > 0.08);
    if (saturated && blurs(value).some((n) => n > 12)) find("D-16", `${name} is a wide shadow in a saturated colour: glow`);
  }
  // A hard offset is the calling card's or nobody's (D-90): the card names its kind of property when it carries one.
  for (const [name, value] of Object.entries(fx)) {
    if (!/^--(shadow-\d+|glow)$/.test(name)) continue;
    if ((b.callingCard ?? "").includes(name.startsWith("--glow") ? "--glow" : "--shadow-")) continue;
    const far = Math.max(0, ...hardOffsets(value));
    if (far >= 4) find("D-90", `${name} is a hard offset shadow, unblurred and ${far}px out`);
  }

  // Type (D-20 to D-25, D-30).
  const roles = Object.entries(fm.typography);
  const families = [...new Set(roles.map(([, r]) => firstFamily(r.fontFamily)).filter(Boolean))];
  if (families.length > 3) find("D-20", `${families.length} type families: ${families.join(", ")}`);
  for (const fam of families) {
    const weights = [...new Set(roles.filter(([, r]) => firstFamily(r.fontFamily) === fam).map(([, r]) => r.fontWeight).filter(Boolean))];
    if (weights.length > 3) find("D-20", `${fam} in ${weights.length} weights: ${weights.join(", ")}`);
  }
  const upstream = upstreamFaces(files.ofl);
  const familyOf = (role) => firstFamily(fm.typography[role]?.fontFamily);
  const faceOf = (role) => upstream.get(familyOf(role)) ?? familyOf(role);
  const textFamily = familyOf("body-md") || familyOf("body-lg");
  const textFace = faceOf("body-md") || faceOf("body-lg");
  const display = faceOf("display-lg") || faceOf("headline-lg");
  const sys = /^(ui-sans-serif|ui-serif|system-ui|-apple-system|sans-serif|serif)$/i.test(textFace ?? "");
  if (textFace && (OVERUSED_TEXT_FACES.some((f) => f.toLowerCase() === textFace.toLowerCase()) || sys)) find("D-21", `the text face is ${textFace}, a face every interface already uses`);
  if (display && SEASONAL_DISPLAY_FACES.some((f) => f.toLowerCase() === display.toLowerCase())) find("D-22", `the display face is ${display}, worn by every launch page in the same season`);
  const faces = fontFaces(files.fontsCss);
  if (faces[textFamily]) {
    const italic = faces[textFamily].some((f) => /italic/i.test(f.style));
    const bold = faces[textFamily].some((f) => f.weight.split(/\s+/).some((w) => Number(w) >= 600));
    if (!italic || !bold) find("D-20", `the text face ${textFamily} ships no ${[italic ? null : "italic", bold ? null : "bold"].filter(Boolean).join(" or ")}, so emphasis would be faked`);
  }
  const body = fm.typography["body-md"];
  const bodyPx = px(body?.fontSize);
  if (bodyPx !== null) {
    const [lo, hi] = b.aaa ? [19, Infinity] : [16, 19];
    if (bodyPx < lo || bodyPx > hi) find("D-23", `body text at ${bodyPx}px, outside ${lo}–${hi === Infinity ? "" : hi}px`);
    const lead = leading(body.lineHeight, bodyPx);
    const [llo, lhi] = b.aaa ? [1.5, Infinity] : [1.45, 1.65];
    if (lead !== null && (lead < llo || lead > lhi)) find("D-23", `body leading ${lead.toFixed(2)}, outside ${llo}–${lhi === Infinity ? "" : lhi}`);
    const sizes = roles.map(([, r]) => px(r.fontSize)).filter((n) => n !== null);
    const smallest = Math.min(...sizes);
    if (smallest < (b.aaa ? 14 : 12)) find("D-23", `small text at ${smallest}px, under ${b.aaa ? 14 : 12}px`);
    if (!(b.ratio >= 1.125 && b.ratio <= 1.5)) find("D-24", "the Typography section states no Scale ratio from 1.125 to 1.5");
    else {
      for (const [role, r] of roles) {
        if (!/^(display|headline|title)-/.test(role)) continue;
        const size = px(r.fontSize);
        if (size === null) continue;
        const n = Math.round(Math.log(size / bodyPx) / Math.log(b.ratio));
        const want = bodyPx * b.ratio ** n;
        if (Math.abs(size - want) > Math.max(1, want * 0.03)) find("D-24", `${role} at ${size}px is off the ${b.ratio} scale (nearest ${want.toFixed(1)}px)`);
      }
    }
    const top = px(fm.typography["display-lg"]?.fontSize);
    if (top !== null && top > 64) find("D-24", `display-lg at ${top}px, over 64px`);
    for (const [role, r] of roles) {
      const size = px(r.fontSize);
      if (size === null) continue;
      const track = trackingEm(r.letterSpacing, size);
      if (/^display-/.test(role)) {
        if (track !== null && (track > -0.01 || track < -0.04)) find("D-25", `${role} tracked ${track.toFixed(3)}em, outside −0.01 to −0.04em`);
        const lh = leading(r.lineHeight, size);
        if (lh !== null && (lh < 1.05 || lh > 1.2)) find("D-25", `${role} leading ${lh.toFixed(2)}, outside 1.05–1.2`);
      }
      if (/^body-/.test(role) && track !== null && (track < 0 || track > 0.02)) find("D-25", `${role} tracked ${track.toFixed(3)}em, outside 0 to +0.02em`);
    }
  }
  if ((files.fontBytes ?? 0) > FONT_BUDGET_BYTES) find("D-30", `${Math.round(files.fontBytes / 1024)} KB of fonts, over ${FONT_BUDGET_BYTES / 1024} KB`);

  // The order of type (D-85): a heading differs from body text in two of size, weight and family.
  const head = fm.typography["headline-md"];
  if (head && body) {
    const weight = (w) => ({ normal: 400, bold: 700 })[String(w ?? "400").trim()] ?? Number(w);
    const [hs, bs] = [px(head.fontSize), px(body.fontSize)];
    const cues = { size: hs !== null && bs !== null && hs >= bs * 1.2 - Math.max(1, bs * 1.2 * 0.03), weight: Math.abs(weight(head.fontWeight) - weight(body.fontWeight)) >= 200, family: faceOf("headline-md") !== faceOf("body-md") };
    if (Object.values(cues).filter(Boolean).length < 2) find("D-85", `headline-md differs from body-md only in ${Object.keys(cues).filter((k) => cues[k]).join(" and ") || "nothing"}`);
  }

  // Corners (D-38): nothing short of a pill rounder than MAX_RADIUS_PX.
  for (const [key, value] of Object.entries(fm.rounded)) {
    const r = px(value);
    if (key !== "full" && r !== null && r < 999 && r > MAX_RADIUS_PX) find("D-38", `rounded.${key} is ${r}px, over ${MAX_RADIUS_PX}px`);
  }

  // Motion (D-42 to D-44, D-91).
  const frontMatter = /^---\r?\n([\s\S]*?)\r?\n---/.exec(text)?.[1] ?? "";
  const motionText = [frontMatter.replace(/^(?!\s*timingFunction:).*$/gm, ""), ...Object.entries(fx).filter(([n]) => n.startsWith("--motion")).map(([, v]) => v)].join("\n");
  const bouncy = [...new Set(overshoots(motionText))];
  if (bouncy.length) find("D-91", `easing that overshoots: ${bouncy.join(", ")}`);
  const enter = fx["--motion-enter"];
  if (enter && !/^\s*none\s*$/i.test(enter) && animationRun(enter).ms > 700) find("D-42", `--motion-enter runs ${animationRun(enter).ms}ms, over the 700ms a page or slide may take`);
  for (const name of ["--motion-ambient", "--motion-enter"]) {
    const v = fx[name];
    if (!v || /^\s*none\s*$/i.test(v)) continue;
    const run = animationRun(v);
    if (run.iterations * run.ms > 5000) find("D-43", `${name} keeps moving for ${run.iterations === Infinity ? "ever" : `${(run.iterations * run.ms) / 1000}s`}`);
  }
  for (const [name, end] of Object.entries(keyframeEnds(files.effects))) {
    if (end === null) continue;
    const opacity = /opacity\s*:\s*([\d.]+)/.exec(end)?.[1];
    const transform = /transform\s*:\s*([^;]+)/.exec(end)?.[1]?.trim();
    const filter = /(?:^|[\s;])filter\s*:\s*([^;]+)/.exec(end)?.[1]?.trim();
    if ((opacity !== undefined && Number(opacity) < 1) || (transform && transform !== "none") || (filter && filter !== "none")) find("D-44", `@keyframes ${name} ends away from its element's own style`);
  }

  // Logos (D-45), through the effects layer.
  if (files.effects !== null && files.effects !== undefined) {
    const missing = ["--logo", "--logo-on-primary", "--logo-dark"].filter((v) => !fx[v] || /^\s*none\s*$/i.test(fx[v]));
    if (missing.length) find("D-45", `no ${missing.join(", ")}: a logo on the ground, on the primary colour and on the dark ground`);
  }

  for (const f of checkCopy(specimenText(files.specimen))) find(f.rule, `specimen.json: ${f.message}`);

  for (const id of b.waivers.keys()) {
    if (!files.knownRules?.has(id)) findings.push({ rule: "D-78", message: `Decisions waives ${id}, which is no rule` });
    else if (NEVER.has(id)) findings.push({ rule: "D-78", message: `Decisions waives ${id}, a Never, which no reason can waive` });
  }
  return findings;
}

/** Every string of a parsed specimen.json, joined, or "". */
function specimenText(specimen) {
  if (!specimen || typeof specimen !== "object") return "";
  const out = [];
  const walk = (v) => {
    if (typeof v === "string") out.push(v);
    else if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === "object") Object.values(v).forEach(walk);
  };
  walk(specimen);
  return out.join("\n");
}

/**
 * Findings in sample copy, the words a reader sees (D-53 to D-56): empty
 * words, actions that do not say what happens, em dashes, and placeholder
 * people who announce themselves.
 */
export function checkCopy(text) {
  const s = String(text ?? "");
  const findings = [];
  const empty = EMPTY_WORDS.filter((w) => new RegExp(`(^|[^a-z-])${w}([^a-z-]|$)`, "i").test(s));
  if (empty.length) findings.push({ rule: "D-53", message: `empty words: ${empty.join(", ")}` });
  const vague = VAGUE_ACTIONS.filter((a) => new RegExp(`(^|[>\\n])\\s*${a}\\s*($|[<\\n])`, "i").test(s));
  if (vague.length) findings.push({ rule: "D-54", message: `actions that do not say what happens: ${vague.join(", ")}` });
  const dashes = (s.match(/—/g) ?? []).length;
  if (dashes) findings.push({ rule: "D-55", message: `${dashes} em dash${dashes === 1 ? "" : "es"}` });
  const placeholder = ANNOUNCED_PLACEHOLDERS.exec(s);
  if (placeholder) findings.push({ rule: "D-56", message: `"${placeholder[0]}" announces itself as a placeholder` });
  return findings;
}

/** Each style rule of a stylesheet: {selector, body, within}, `within` the at-rule preludes around it. */
export function cssRules(css) {
  const text = String(css ?? "").replace(/\/\*[\s\S]*?\*\//g, "");
  const out = [];
  const stack = [];
  let buf = "";
  for (const ch of text) {
    if (ch === "{") {
      stack.push(buf.trim());
      buf = "";
    } else if (ch === "}") {
      const prelude = stack.pop();
      if (prelude !== undefined && !prelude.startsWith("@")) out.push({ selector: prelude, body: buf, within: [...stack] });
      buf = "";
    } else buf += ch;
  }
  return out;
}

/** Elements that hold running text, whose capitals D-86 refuses. */
const RUNNING_TEXT = /(^|[\s>+~])(p|li|blockquote|td|dd)(?=$|[.#:[\s])/i;

/**
 * Findings in a template's page that its markup and styles decide: words
 * filled with a gradient (D-84), running text in capitals (D-86), justified
 * text outside print (D-87), heading levels that skip (D-94), and an HTML page
 * whose headings do not balance or whose paragraphs may end on one word (D-23). A template
 * has no Decisions, so each is fixed, never waived.
 */
export function checkTemplate(source, format) {
  const s = String(source ?? "");
  const findings = [];
  const html = format === "markdown" ? s.replace(/```[\s\S]*?```/g, "") : s;
  const css = [...html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi)].map((m) => m[1]).join("\n");
  const inline = [...html.matchAll(/\sstyle\s*=\s*"([^"]*)"/gi)].map((m) => m[1]);
  const rules = cssRules(css);
  const decls = [...rules.map((r) => r.body), ...inline];
  if (decls.some((d) => /(^|[;\s])(-webkit-)?background-clip\s*:\s*text\b/i.test(d))) findings.push({ rule: "D-84", message: "words filled through background-clip: text" });
  const caps = rules.filter((r) => /text-transform\s*:\s*uppercase/i.test(r.body) && r.selector.split(",").some((sel) => RUNNING_TEXT.test(sel.trim().split(/\s*[>+~]\s*|\s+/).pop() ?? "")));
  if (caps.length) findings.push({ rule: "D-86", message: `running text in capitals: ${caps.map((r) => r.selector.replace(/\s+/g, " ")).join("; ")}` });
  const justified = [...rules.filter((r) => /text-align\s*:\s*justify/i.test(r.body) && !(r.within.some((w) => /^@media\b[^]*\bprint\b/i.test(w)) && /hyphens\s*:\s*auto/i.test(r.body))).map((r) => r.selector), ...inline.filter((d) => /text-align\s*:\s*justify/i.test(d)).map(() => "an inline style")];
  if (justified.length) findings.push({ rule: "D-87", message: `justified text outside print, or without hyphens: ${justified.join("; ")}` });
  const body = format === "markdown" ? html.replace(/<!--[\s\S]*?-->/g, "") : html.replace(/<head[\s\S]*?<\/head>/i, "").replace(/<(style|script|svg)[\s\S]*?<\/\1>/gi, " ").replace(/<!--[\s\S]*?-->/g, "");
  const levels = format === "markdown" ? [...body.matchAll(/^(#{1,6})\s|<h([1-6])\b/gim)].map((m) => (m[1] ? m[1].length : Number(m[2]))) : [...body.matchAll(/<h([1-6])\b/gi)].map((m) => Number(m[1]));
  const skips = [];
  for (let i = 1; i < levels.length; i++) if (levels[i] > levels[i - 1] + 1) skips.push(`h${levels[i - 1]} to h${levels[i]}`);
  if (skips.length) findings.push({ rule: "D-94", message: `heading levels skip: ${[...new Set(skips)].join(", ")}` });
  if (format !== "markdown") {
    // The Markdown theme wraps for reading itself; an HTML page says so in its own styles (D-23).
    const wraps = (value, element) => rules.some((r) => new RegExp(`text-wrap\\s*:\\s*${value}\\b`, "i").test(r.body) && r.selector.split(",").some((sel) => element.test(sel.trim().split(/\s*[>+~]\s*|\s+/).pop() ?? "")));
    const missing = [!wraps("balance", /^h[1-6]\b/i) && "headings set to text-wrap: balance", !wraps("pretty", /^p\b/i) && "paragraphs set to text-wrap: pretty"].filter(Boolean);
    if (missing.length) findings.push({ rule: "D-23", message: `no ${missing.join(" and no ")}` });
  }
  return findings;
}

/** The colours every compiled design defines, so a component may use one with no fallback: `COLOR_ROLES`, functions/src/lib/design/vocabulary.ts. */
export const SHARED_COLOURS = [
  "primary", "on-primary", "secondary", "on-secondary", "tertiary", "neutral", "surface", "on-surface",
  "surface-variant", "on-surface-variant", "outline", "error", "band", "on-band",
];

/**
 * The design's own colours a component's file uses with no fallback, each
 * once. A page keeps the components it copied when it changes design, and the
 * next design does not define them, so the ground or the words go.
 */
export function ownColoursBare(text) {
  const css = String(text ?? "").replace(/\/\*[\s\S]*?\*\/|<!--[\s\S]*?-->/g, "");
  const set = new Set([...css.matchAll(/(--color-[a-z0-9-]+)\s*:/g)].map((m) => m[1]));
  const bare = [...css.matchAll(/var\(\s*(--color-[a-z0-9-]+)\s*\)/g)].map((m) => m[1]);
  return [...new Set(bare)].filter((n) => !set.has(n) && !SHARED_COLOURS.includes(n.slice("--color-".length))).sort();
}

/** Each address a page or a stylesheet loads as it opens, as written: its scripts, stylesheets, pictures and frames, every url(), and a file named in a data- attribute for a script to load. */
function loads(text, kind) {
  const css = [...text.matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)|@import\s+["']([^"']+)["']/gi)].map((m) => m[1] ?? m[2]);
  if (kind === "css") return css;
  const attributes = [...text.matchAll(/<(?:script|img|source|iframe|video|audio|track|embed)\b[^>]*?\s(?:src|poster)\s*=\s*["']([^"']+)["']/gi), ...text.matchAll(/<link\b[^>]*?\shref\s*=\s*["']([^"']+)["']/gi)].map((m) => m[1]);
  const data = [...text.matchAll(/\sdata-[a-z0-9-]+\s*=\s*["']([\w./-]+\.(?:avif|css|gif|jpe?g|js|json|mp[34]|png|svg|webm|webp))["']/gi)].map((m) => m[1]);
  return [...attributes, ...css, ...data];
}

/** `address` from a file at `from`, as a path in the bundle; null for a part of the page, data: and the like, and what the compiler writes. */
function bundlePath(address, from) {
  if (/^(?:#|[a-z][a-z0-9+.-]*:|\/\/)/i.test(address)) return null;
  const path = posix.normalize(posix.join(posix.dirname(from), decodeURI(address.split(/[?#]/, 1)[0])));
  return path.startsWith("_design/") ? null : path;
}

/**
 * Findings in a built-in design's own poster, {design, agents, files}, `files`
 * every file of its bundle by path, as text or null for one that is not text.
 * It is held to what a template's page is, its stylesheets read with it, and
 * to what makes it worth copying from (D-97): its scripts are files, every
 * file it loads is there, every component and picture it has is described in
 * AGENTS.md, and a component's colours of its own have a fallback. Its motion answers a reader who asked for less (D-72). The
 * design's own Decisions waive what they may, as they do for its tokens.
 */
export function checkPoster({ design, agents, files }) {
  const poster = files["poster.html"];
  if (typeof poster !== "string") return [];
  const { waivers } = readBlocks(design);
  const findings = [];
  const find = (rule, message) => {
    if (NEVER.has(rule) || !waivers.has(rule)) findings.push({ rule, message: `poster.html: ${message}` });
  };
  const markup = poster.replace(/<!--[\s\S]*?-->/g, "");
  if ([...markup.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)].some((m) => m[2].trim() && !/type\s*=\s*["']application\/(?:ld\+)?json/i.test(m[1])) || /<[^>]+\son[a-z]+\s*=/i.test(markup)) {
    find("D-97", "a script is written into the page; give it a file of its own");
  }
  const seen = new Set();
  const missing = [];
  const sheets = [];
  const follow = (path, from) => {
    if (path === null || seen.has(path)) return;
    seen.add(path);
    if (!(path in files)) missing.push(`${path} (from ${from})`);
    else if (path.endsWith(".css")) {
      sheets.push(files[path]);
      for (const a of loads(files[path], "css")) follow(bundlePath(a, path), path);
    }
  };
  for (const a of loads(markup, "html")) follow(bundlePath(a, "poster.html"), "poster.html");
  if (missing.length) find("D-97", `loads what the design does not have: ${missing.join(", ")}`);
  // A folder's line covers what is in it, and a file's line only itself.
  const named = (path) => {
    const says = String(agents ?? "");
    const parts = path.split("/");
    return says.includes(path) || parts.slice(0, -1).some((_, i) => new RegExp(`(^|[^\\w/.-])${parts.slice(0, i + 1).join("/").replace(/[.+]/g, "\\$&")}/(?![\\w.-])`, "m").test(says));
  };
  const own = new Set(["poster.html", ...[...seen].filter((p) => p in files), ...Object.keys(files).filter((p) => /^(?:components|assets)\//.test(p))]);
  const silent = [...own].filter((p) => !named(p)).sort();
  if (silent.length) find("D-97", `AGENTS.md says nothing about ${silent.join(", ")}`);

  for (const [path, text] of Object.entries(files)) {
    if (!/^components\/.+\.(?:css|html)$/.test(path)) continue;
    const bare = ownColoursBare(text);
    if (bare.length) find("D-97", `${path} uses ${bare.join(", ")} with no fallback, so a page that copied it loses that colour in another design; write var(${bare[0]}, var(--color-band)), or a fixed colour for ink on a picture`);
  }

  const css = [...sheets, ...[...markup.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi)].map((m) => m[1])].join("\n");
  const bouncy = [...new Set(overshoots(css))];
  if (bouncy.length) find("D-91", `motion that overshoots: ${bouncy.join(", ")}`);
  if (/(^|[;{\s])(?:transition|animation)(?:-[a-z]+)?\s*:(?!\s*none)/i.test(css) && !/prefers-reduced-motion/i.test(css)) find("D-72", "moves, and nothing answers prefers-reduced-motion");
  const whole = markup.replace(/<link\b[^>]*>/gi, "").replace(/<\/head>/i, () => `<style>${sheets.join("\n")}</style></head>`);
  for (const f of [...checkCopy(readerText(poster, "html")), ...checkTemplate(whole, "html")]) find(f.rule, f.message);
  return findings;
}

/**
 * The words a reader of a template sees: an HTML page's text without its
 * head, styles, scripts, comments and tags, with each element's text on its
 * own line; a Markdown page without code blocks, front matter or comments.
 */
export function readerText(source, format) {
  let s = String(source ?? "");
  if (format === "markdown") {
    return s.replace(/^---[\s\S]*?\n---\n/, "").replace(/```[\s\S]*?```/g, "").replace(/<!--[\s\S]*?-->/g, "");
  }
  s = s.replace(/<head[\s\S]*?<\/head>/i, "").replace(/<(style|script|svg)[\s\S]*?<\/\1>/gi, " ").replace(/<!--[\s\S]*?-->/g, "");
  return s.replace(/<[^>]+>/g, "\n").replace(/&nbsp;/g, " ").replace(/&mdash;/g, "—").replace(/&amp;/g, "&").replace(/\n\s*\n+/g, "\n");
}

// --- Across the catalogue ----------------------------------------------------------

/**
 * Findings across every built-in design (D-08): no two share a display and
 * text pair, no two are closer than MIN_DESIGN_DISTANCE on primary plus
 * ground by day or by night, no two bands are closer than MIN_COVER_DISTANCE,
 * and no two have the same calling card. Each design is {name, design, ofl}.
 */
export function checkDistinct(designs) {
  const findings = [];
  const read = designs.map((d) => {
    const fm = readFrontMatter(d.design);
    const up = upstreamFaces(d.ofl);
    const face = (role) => {
      const fam = firstFamily(fm.typography[role]?.fontFamily);
      return up.get(fam) ?? fam;
    };
    // By night the compiler keeps a scheme's missing colours from the day, and a missing ground is its own default.
    const night = { primary: fm.dark.primary ?? fm.colors.primary, surface: fm.dark.surface ?? "#121218" };
    return { name: d.name, pair: `${face("display-lg")} + ${face("body-md")}`, primary: fm.colors.primary, surface: fm.colors.surface, night, band: fm.colors.band ?? fm.colors.primary, card: (readBlocks(d.design).callingCard ?? "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim() };
  });
  for (let i = 0; i < read.length; i++) {
    for (let j = i + 1; j < read.length; j++) {
      const a = read[i];
      const c = read[j];
      if (a.pair === c.pair) findings.push({ rule: "D-08", message: `${a.name} and ${c.name} share their type pair, ${a.pair}` });
      const d = deltaOk(a.primary, c.primary) + deltaOk(a.surface, c.surface);
      if (d < MIN_DESIGN_DISTANCE) findings.push({ rule: "D-08", message: `${a.name} and ${c.name} are ${d.toFixed(3)} apart on primary and ground, under ${MIN_DESIGN_DISTANCE}` });
      const n = deltaOk(a.night.primary, c.night.primary) + deltaOk(a.night.surface, c.night.surface);
      if (n < MIN_DESIGN_DISTANCE) findings.push({ rule: "D-08", message: `${a.name} and ${c.name} are ${n.toFixed(3)} apart on primary and ground by night, under ${MIN_DESIGN_DISTANCE}` });
      const b = deltaOk(a.band, c.band);
      if (b < MIN_COVER_DISTANCE) findings.push({ rule: "D-08", message: `${a.name} and ${c.name} have bands ${b.toFixed(3)} apart, under ${MIN_COVER_DISTANCE}: their covers read as one` });
      if (a.card && a.card === c.card) findings.push({ rule: "D-08", message: `${a.name} and ${c.name} have the same calling card` });
    }
  }
  return findings;
}
