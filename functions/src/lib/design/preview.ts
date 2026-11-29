// SPDX-License-Identifier: Apache-2.0
// A design's own page: its brand and voice laid out in the design itself, script-free (SPEC §25).

import { escapeAttr, escapeText } from "../html";
import { renderMarkdownFragment } from "../markdown/render";
import { COLOR_ROLES, type ColorRole, EFFECT_DEFAULTS, EFFECT_PROPERTIES, resolved, SPACES, RADII, TYPE_ROLES, wcagContrast, type Contrast } from "./vocabulary";
import { logoFiles } from "./graphics";
import { splitFrontMatter } from "./voice";
import type { CompiledDesign } from "./compile";
import type { ResolvedValue } from "./types";

/**
 * Everyone who opens a design sees this page, never the raw DESIGN.md: what
 * the design looks like, how it sounds, and what its checks found. It is
 * written by Bikeshed from the compiled design, styled only through the
 * vocabulary so it renders in the design it describes, light and dark, and it
 * runs nothing: the author's prose is rendered with raw HTML shown as text.
 * Its sections carry ids, so a comment anchors to the part it is about.
 */

export const PREVIEW_STYLE_ID = "bshd-design-preview";

const PREVIEW_CSS = `
* { box-sizing: border-box; }
html { -webkit-text-size-adjust: 100%; }
body { margin: 0; background: var(--color-surface); color: var(--color-on-surface); font: var(--type-body-md); }
main { max-width: 62rem; margin: 0 auto; padding: 48px 24px 96px; }
h1 { font: var(--type-display-sm); letter-spacing: var(--tracking-display-sm); margin: 0 0 8px; }
h2 { font: var(--type-headline-md); letter-spacing: var(--tracking-headline-md); margin: 56px 0 16px; padding-top: 16px; border-top: 1px solid var(--color-outline); }
h3 { font: var(--type-title-lg); margin: 32px 0 12px; }
p, ul, ol, table { margin: 0 0 1em; }
a { color: var(--color-primary); text-underline-offset: 2px; }
code { font-family: var(--font-mono); font-size: 0.9em; }
.lead { font: var(--type-body-lg); color: var(--color-on-surface-variant); max-width: 44rem; }
.meta { font: var(--type-label-md); color: var(--color-on-surface-variant); }
.logos { display: flex; gap: 24px; align-items: center; flex-wrap: wrap; margin: 0 0 24px; }
.logos img { max-height: 64px; max-width: 220px; }
.grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(168px, 1fr)); gap: 12px; }
.swatch { border: 1px solid var(--color-outline); border-radius: var(--radius-md); overflow: hidden; font: var(--type-label-md); }
.swatch .chip { height: 64px; display: flex; align-items: flex-end; padding: 8px 10px; font: var(--type-label-lg); }
.swatch .name { padding: 8px 10px 0; }
.swatch .value { padding: 0 10px 10px; color: var(--color-on-surface-variant); font-family: var(--font-mono); }
.derived { font: var(--type-label-sm); color: var(--color-on-surface-variant); }
table { border-collapse: collapse; width: 100%; font: var(--type-body-sm); }
th, td { text-align: left; padding: 8px 10px; border-bottom: 1px solid var(--color-outline); vertical-align: top; }
th { font: var(--type-label-md); color: var(--color-on-surface-variant); }
.pair { display: inline-block; padding: 2px 8px; border-radius: var(--radius-sm); border: 1px solid var(--color-outline); }
.verdict-fail { color: var(--color-error); font-weight: 600; }
.type-row { display: grid; grid-template-columns: 11rem 1fr; gap: 16px; padding: 14px 0; border-bottom: 1px solid var(--color-outline); align-items: baseline; }
.type-row .sample { overflow-wrap: anywhere; }
.scale { display: flex; flex-direction: column; gap: 8px; }
.scale .bar { background: var(--color-primary); height: 12px; border-radius: var(--radius-sm); }
.corners { display: flex; gap: 16px; flex-wrap: wrap; }
.corner { width: 96px; height: 64px; border: 2px solid var(--color-primary); display: flex; align-items: center; justify-content: center; font: var(--type-label-md); }
.components { display: flex; flex-direction: column; gap: 16px; }
.component { display: flex; gap: 16px; align-items: center; flex-wrap: wrap; }
.component .sample { display: inline-flex; align-items: center; justify-content: center; min-height: 40px; min-width: 6rem; padding: 8px 16px; border: 1px dashed var(--color-outline); overflow-wrap: anywhere; }
.wide { overflow-x: auto; max-width: 100%; }
.component iframe { width: 100%; height: 160px; border: 1px solid var(--color-outline); border-radius: var(--radius-md); background: var(--color-surface); }
.axis { display: grid; grid-template-columns: 9rem 1fr 9rem; gap: 12px; align-items: center; margin: 0 0 10px; font: var(--type-label-lg); }
.axis .track { display: grid; grid-template-columns: repeat(5, 1fr); gap: 4px; }
.axis .track span { height: 10px; border-radius: var(--radius-full); background: var(--color-surface-variant); border: 1px solid var(--color-outline); }
.axis .track span.on { background: var(--color-primary); border-color: var(--color-primary); }
.axis .right { text-align: right; }
.traits { display: flex; flex-wrap: wrap; gap: 8px; padding: 0; list-style: none; }
.traits li { padding: 6px 12px; border-radius: var(--radius-full); background: var(--color-surface-variant); font: var(--type-label-lg); }
.findings { list-style: none; padding: 0; }
.findings li { padding: 10px 12px; border-left: 3px solid var(--color-outline); margin: 0 0 8px; background: var(--color-surface-variant); }
.findings li.error { border-left-color: var(--color-error); }
.findings li strong { font: var(--type-label-lg); margin-right: 8px; }
.prose section { margin: 0 0 1.5em; }
.prose h2 { border-top: 0; padding-top: 0; margin-top: 40px; }
.prose table th { background: var(--color-surface-variant); }
.prose pre { padding: 12px 14px; border-radius: var(--radius-md); background: var(--color-surface-variant); overflow-x: auto; }
.specimen { margin: 0 0 40px; }
.hero { position: relative; isolation: isolate; overflow: hidden; display: grid; grid-template-columns: minmax(0, 3fr) minmax(0, 2fr); gap: 32px; align-items: center; padding: 48px 40px; border-radius: var(--radius-lg); color: var(--color-on-primary); background-color: var(--color-primary); background-image: var(--gradient-brand); background-size: cover; animation: var(--motion-enter); }
.hero::before { content: ""; position: absolute; inset: 0; z-index: -1; background-image: var(--pattern); animation: var(--motion-ambient); pointer-events: none; }
.hero h1 { font: var(--type-display-lg); letter-spacing: var(--tracking-display-lg); text-transform: var(--display-case); margin: 0 0 12px; overflow-wrap: anywhere; }
.hero .lead { color: inherit; margin: 0; }
.mark { width: 72px; height: 72px; margin: 0 0 24px; border-radius: var(--radius-md); background: var(--logo) center / 64% no-repeat var(--color-surface); box-shadow: var(--shadow-1); }
.mark.on-primary { width: 168px; border-radius: 0; background: var(--logo-on-primary) left center / contain no-repeat; box-shadow: none; }
.card { padding: 24px; border-radius: var(--radius-lg); color: var(--color-on-surface); background: var(--surface-raised); border: var(--rule-weight) var(--rule-style) var(--color-outline); box-shadow: var(--shadow-2); -webkit-backdrop-filter: var(--backdrop); backdrop-filter: var(--backdrop); animation: var(--motion-enter); }
.card .label { font: var(--type-label-md); letter-spacing: var(--tracking-label-md); color: var(--color-on-surface-variant); margin: 0 0 8px; }
.card .figure { display: inline-block; margin: 0 0 12px; padding: 2px 14px; border-radius: var(--radius-full); font: var(--type-display-sm); color: var(--color-primary); box-shadow: var(--glow); }
.card p { margin: 0; }
.ornament { height: 24px; margin: 16px 0 0; background: var(--ornament) center / contain no-repeat; }
.chips { display: flex; flex-wrap: wrap; gap: 20px; padding: 0; margin: 28px 0; list-style: none; font: var(--type-label-md); color: var(--color-on-surface-variant); }
.chips li { display: flex; flex-direction: column; align-items: center; gap: 6px; }
.chips .dot { width: 48px; height: 48px; border-radius: var(--radius-full); border: var(--rule-weight) var(--rule-style) var(--color-outline); }
.sample-type { padding: 24px 0 0; border-top: var(--rule-weight) var(--rule-style) var(--color-outline); }
.sample-type .display { font: var(--type-headline-lg); letter-spacing: var(--tracking-headline-lg); text-transform: var(--display-case); margin: 0 0 12px; }
.sample-type .body { font: var(--type-body-lg); max-width: 40rem; margin: 0 0 12px; }
.sample-type .small { font: var(--type-label-md); letter-spacing: var(--tracking-label-md); color: var(--color-on-surface-variant); margin: 0; }
@media (max-width: 640px) {
  main { padding: 28px 16px 64px; }
  .type-row { grid-template-columns: 1fr; gap: 4px; }
  .axis { grid-template-columns: 1fr 1fr; }
  .axis .track { grid-column: 1 / -1; grid-row: 2; }
  .hero { grid-template-columns: 1fr; padding: 32px 20px; }
}
@media print {
  main { padding: 0; }
  h2 { break-after: avoid; }
  .hero, .card, .swatch, .type-row, .component { break-inside: avoid; }
}
`.trim();

const PAIRS: Array<[ColorRole, ColorRole, string]> = [
  ["on-surface", "surface", "Text"],
  ["on-surface-variant", "surface", "Secondary text"],
  ["primary", "surface", "Links"],
  ["on-primary", "primary", "Text on primary"],
  ["on-secondary", "secondary", "Text on secondary"],
  ["error", "surface", "Error text"],
];

const SEVERITY_WORD = { error: "Must fix", warning: "Worth fixing", info: "Note" } as const;
const SAMPLE = "Sphinx of black quartz, judge my vow. 0123456789";

function verdict(ratio: number): string {
  const r = `${ratio.toFixed(2)}:1`;
  if (ratio >= 7) return `${r}, passes AAA`;
  if (ratio >= 4.5) return `${r}, passes AA`;
  if (ratio >= 3) return `<span class="verdict-fail">${r}, large text only</span>`;
  return `<span class="verdict-fail">${r}, fails</span>`;
}

const HEX = /^#[0-9a-f]{6}(?:[0-9a-f]{2})?$/i;
const color = (v: string) => (HEX.test(v) ? v : "transparent");

/** A component property as an inline declaration, from a resolved value only. */
function declaration(prop: string, value: ResolvedValue): string | null {
  if (typeof value !== "object" || value === null) return null;
  if (value.type === "color") {
    const hex = value.a !== undefined && value.a < 1
      ? `rgba(${Math.round(value.r)},${Math.round(value.g)},${Math.round(value.b)},${Math.round(value.a * 1000) / 1000})`
      : color(value.hex.slice(0, 7));
    if (prop === "backgroundColor") return `background:${hex}`;
    if (prop === "textColor") return `color:${hex}`;
    return null;
  }
  if (value.type === "dimension" && Number.isFinite(value.value) && ["px", "rem", "em", ""].includes(value.unit)) {
    const d = `${value.value}${value.unit || "px"}`;
    const css: Record<string, string> = { rounded: "border-radius", padding: "padding", size: "width", width: "width", height: "height" };
    return css[prop] ? `${css[prop]}:${d}` : null;
  }
  if (value.type === "typography" && prop === "typography") {
    const size = value.fontSize && Number.isFinite(value.fontSize.value) ? `${value.fontSize.value}${value.fontSize.unit}` : null;
    const weight = Number.isInteger(value.fontWeight) ? value.fontWeight : null;
    return [size ? `font-size:${size}` : null, weight ? `font-weight:${weight}` : null].filter(Boolean).join(";") || null;
  }
  return null;
}

function swatches(colors: Record<ColorRole, string>, derived: Set<string>, scheme: string): string {
  return `<div class="grid">${COLOR_ROLES.map((role) => {
    const value = colors[role];
    const ink = role.startsWith("on-") ? colors[role.slice(3) as ColorRole] ?? colors.surface : colors[`on-${role}` as ColorRole] ?? colors["on-surface"];
    const mark = derived.has(`color.${scheme}.${role}`) ? ` <span class="derived">derived</span>` : "";
    return `<div class="swatch"><div class="chip" style="background:${color(value)};color:${color(ink)}">Aa</div><div class="name">${escapeText(role)}${mark}</div><div class="value">${escapeText(value)}</div></div>`;
  }).join("")}</div>`;
}

function contrastTable(c: CompiledDesign, contrast: Contrast): string {
  const v = c.vocabulary!;
  const schemes: Array<[string, Record<ColorRole, string>]> = [["Light", v.colors.light], ...(v.colors.dark ? ([["Dark", v.colors.dark]] as Array<[string, Record<ColorRole, string>]>) : [])];
  const head = `<tr><th>Pair</th>${schemes.map(([n]) => `<th>${n}</th>`).join("")}</tr>`;
  const rows = PAIRS.map(([ink, ground, use]) => {
    const cells = schemes.map(([, colors]) => {
      const ratio = contrast(resolved(colors[ink]), resolved(colors[ground]));
      return `<td><span class="pair" style="background:${color(colors[ground])};color:${color(colors[ink])}">${escapeText(use)}</span> ${verdict(ratio)}</td>`;
    });
    return `<tr><td>${escapeText(ink)} on ${escapeText(ground)}</td>${cells.join("")}</tr>`;
  });
  return `<div class="wide"><table>${head}${rows.join("")}</table></div>`;
}

/** The DESIGN.md's prose, without the YAML blocks the token tables already show. */
function prose(source: string): string {
  const { body } = splitFrontMatter(source);
  return body.replace(/^```ya?ml[^\n]*\n[\s\S]*?^```[ \t]*$/gm, "").trim();
}

export interface PreviewInput {
  compiled: CompiledDesign;
  source: string;
  /** Every file of the design, for its logos and component sheets. */
  files: readonly string[];
  contrast?: Contrast;
}

const SPECIMEN_CHIPS: readonly ColorRole[] = ["primary", "secondary", "tertiary", "surface", "on-surface"];

/**
 * The page's first screen, and so its cover: the design at a glance, drawn
 * only through the vocabulary, so it is the effects layer's showcase and
 * looks finished without one. The brand ground with its pattern, the logo,
 * the name in the display style, the colours, the type, and a card with the
 * design's surface, depth, glass and glow, coming in with its motion.
 */
function specimen(c: CompiledDesign, name: string): string {
  const fx = c.vocabulary?.effects.light;
  const set = (p: "--logo" | "--logo-on-primary" | "--ornament") => !!fx && fx[p] !== "none";
  const mark = set("--logo-on-primary")
    ? `<div class="mark on-primary" role="img" aria-label="${escapeAttr(`${name} logo`)}"></div>`
    : set("--logo")
      ? `<div class="mark" role="img" aria-label="${escapeAttr(`${name} logo`)}"></div>`
      : "";
  return [
    `<section id="design-specimen" class="specimen">`,
    `<div class="hero"><div>${mark}<h1>${escapeText(name)}</h1>${c.description ? `<p class="lead">${escapeText(c.description)}</p>` : ""}</div>`,
    `<div class="card"><p class="label">Signed this quarter</p><p class="figure">42</p><p>A card in this design: its raised surface, its depth and its glass, with the figure that matters in its glow.</p>${set("--ornament") ? `<div class="ornament" role="presentation"></div>` : ""}</div></div>`,
    `<ul class="chips">${SPECIMEN_CHIPS.map((r) => `<li><span class="dot" style="background:var(--color-${r})"></span>${escapeText(r)}</li>`).join("")}</ul>`,
    `<div class="sample-type"><p class="display">Calm work, clearly made</p><p class="body">${escapeText(SAMPLE)} Body text is set for reading at length, and every heading above it comes from the same design.</p><p class="small">Label · 12 March · 1,280.00</p></div>`,
    `</section>`,
  ].join("");
}

/** The effects a design set, beside the flat defaults it leaves: listed, so an author sees what took. */
function effectsTable(c: CompiledDesign): string {
  const fx = c.vocabulary?.effects;
  if (!fx) return "";
  const own = EFFECT_PROPERTIES.filter((p) => fx.light[p] !== EFFECT_DEFAULTS[p] || fx.dark[p] !== undefined);
  if (!own.length) return `<h3>Effects</h3><p class="meta">No effects layer: flat surfaces, no shadows, no images and no motion. A design adds them in an effects.css.</p>`;
  return `<h3>Effects</h3><div class="wide"><table><tr><th>Property</th><th>Value</th>${c.vocabulary?.colors.dark ? "<th>Dark</th>" : ""}</tr>${own
    .map((p) => `<tr><td><code>${escapeText(p)}</code></td><td><code>${escapeText(fx.light[p])}</code></td>${c.vocabulary?.colors.dark ? `<td>${fx.dark[p] ? `<code>${escapeText(fx.dark[p] as string)}</code>` : ""}</td>` : ""}</tr>`)
    .join("")}</table></div>`;
}

export function renderDesignPreview(input: PreviewInput): string {
  const { compiled: c, files } = input;
  const contrast = input.contrast ?? wcagContrast;
  const v = c.vocabulary;
  const name = c.name || "Untitled design";
  const derived = new Set(v?.derived ?? []);
  const fileSet = new Set(files);
  const out: string[] = [];

  out.push(specimen(c, name));
  const logos = logoFiles(files).slice(0, 6);
  const counts = c.system
    ? [
        `${c.system.colors.size} colours`,
        `${c.system.typography.size} type styles`,
        `${c.system.components.size} components`,
      ].join(" · ")
    : "";
  out.push(`<header id="design">`);
  out.push(`<p class="meta">Design system${counts ? ` · ${escapeText(counts)}` : ""} · read by ${escapeText(c.lib)}</p>`);
  if (logos.length) out.push(`<div class="logos">${logos.map((l) => `<img src="${escapeAttr(encodeURI(l))}" alt="">`).join("")}</div>`);
  out.push(`</header>`);

  const notable = c.findings.filter((f) => f.severity !== "info");
  out.push(`<section id="checks"><h2>Checks</h2>`);
  if (notable.length) {
    out.push(`<ul class="findings">${notable
      .map((f) => `<li class="${f.severity}"><strong>${SEVERITY_WORD[f.severity]}</strong>${escapeText(f.message)}${f.path ? ` <code>${escapeText(f.path)}</code>` : ""}</li>`)
      .join("")}</ul>`);
  } else {
    out.push(`<p>Every check passes: the library's rules and Bikeshed's.</p>`);
  }
  out.push(`</section>`);

  if (v) {
    out.push(`<section id="colours"><h2>Colours</h2><h3>Light</h3>${swatches(v.colors.light, derived, "light")}`);
    if (v.colors.dark) out.push(`<h3>Dark</h3>${swatches(v.colors.dark, derived, "dark")}`);
    out.push(`<h3>Contrast</h3>${contrastTable(c, contrast)}`);
    const own = [...(c.system?.colors ?? new Map()).entries()];
    if (own.length) {
      out.push(`<h3>Every colour token</h3><table><tr><th>Token</th><th>Value</th></tr>${own
        .map(([k, col]) => `<tr><td><code>colors.${escapeText(k)}</code></td><td><span class="pair" style="background:${color(col.hex.slice(0, 7))}">&#8195;</span> ${escapeText(col.hex)}</td></tr>`)
        .join("")}</table>`);
    }
    out.push(`</section>`);

    out.push(`<section id="typography"><h2>Typography</h2>`);
    for (const role of TYPE_ROLES) {
      const t = v.type[role];
      const mark = derived.has(`type.${role}`) ? ` <span class="derived">derived</span>` : "";
      out.push(
        `<div class="type-row"><div><div>${escapeText(role)}${mark}</div><div class="meta">${escapeText(`${t.size} / ${t.leading} · ${t.weight}`)}</div></div><div class="sample" style="font:var(--type-${role});letter-spacing:var(--tracking-${role})">${escapeText(SAMPLE)}</div></div>`,
      );
    }
    out.push(`</section>`);

    out.push(`<section id="layout"><h2>Layout, shapes and motion</h2><h3>Spacing</h3><div class="scale">${SPACES.map(
      (s) => `<div class="type-row"><div>${s} · ${escapeText(v.spacing[s])}</div><div class="bar" style="width:var(--spacing-${s})"></div></div>`,
    ).join("")}</div><h3>Corners</h3><div class="corners">${RADII.map((r) => `<div class="corner" style="border-radius:var(--radius-${r})">${r}</div>`).join("")}</div><h3>Motion</h3><table><tr><th>Name</th><th>Value</th></tr><tr><td>Fast</td><td>${escapeText(v.motion.fast)}</td></tr><tr><td>Normal</td><td>${escapeText(v.motion.normal)}</td></tr><tr><td>Easing</td><td><code>${escapeText(v.motion.ease)}</code></td></tr></table><p class="meta">A reader who asks for reduced motion gets none, and nothing moves on paper.</p>${effectsTable(c)}</section>`);
  }

  const components = [...(c.system?.components ?? new Map()).entries()];
  const sheets = (c.system?.externalReferences ?? []).map((r) => r.path).filter((p) => /\.html?$/i.test(p) && fileSet.has(p));
  if (components.length || sheets.length) {
    out.push(`<section id="components"><h2>Components</h2><div class="components">`);
    for (const [cname, def] of components) {
      const style = [...def.properties].map(([p, val]) => declaration(p, val)).filter(Boolean).join(";");
      out.push(`<div class="component"><span class="sample" style="${escapeAttr(style)}">${escapeText(cname)}</span><code>${escapeText(cname)}</code></div>`);
    }
    for (const sheet of [...new Set(sheets)]) {
      out.push(`<div class="component"><iframe sandbox="allow-same-origin" loading="lazy" src="${escapeAttr(encodeURI(sheet))}" title="${escapeAttr(sheet)}"></iframe></div>`);
    }
    out.push(`</div></section>`);
  }

  const guidelines = prose(input.source);
  if (guidelines) out.push(`<section id="guidelines" class="prose"><h2>Guidelines</h2>${renderMarkdownFragment(guidelines, { idPrefix: "design-" })}</section>`);

  const voice = c.voice;
  if (voice) {
    const s = voice.settings;
    out.push(`<section id="voice"><h2>Voice</h2>`);
    if (s.reference) out.push(`<p class="lead">${escapeText(s.reference)}</p>`);
    if (s.axes.length) {
      out.push(`<h3>Tone</h3>`);
      for (const a of s.axes) {
        out.push(`<div class="axis"><span>${escapeText(a.left)}</span><span class="track">${[1, 2, 3, 4, 5].map((i) => `<span${i === a.value ? ' class="on"' : ""}></span>`).join("")}</span><span class="right">${escapeText(a.right)}</span></div>`);
      }
    }
    if (s.traits.length) out.push(`<h3>Traits</h3><ul class="traits">${s.traits.map((t) => `<li>${escapeText(t.trait)}${t.butNot ? `, but not ${escapeText(t.butNot)}` : ""}</li>`).join("")}</ul>`);
    if (s.glossary.length) {
      out.push(`<h3>Words</h3><table><tr><th>Term</th><th>Use</th><th>Avoid</th></tr>${s.glossary
        .map((g) => `<tr><td>${escapeText(g.term)}</td><td>${escapeText(g.use ?? "")}</td><td>${escapeText(g.avoid ?? "")}</td></tr>`)
        .join("")}</table>`);
    }
    if (s.mechanics.length) out.push(`<h3>Mechanics</h3><table>${s.mechanics.map((m) => `<tr><td>${escapeText(m.name)}</td><td>${escapeText(m.value)}</td></tr>`).join("")}</table>`);
    if (s.naming) out.push(`<h3>Naming</h3>${s.naming.pattern ? `<p>${escapeText(s.naming.pattern)}</p>` : ""}${s.naming.examples.length ? `<p class="meta">${s.naming.examples.map(escapeText).join(" · ")}</p>` : ""}`);
    if (s.negatives.length) out.push(`<h3>Never</h3><ul>${s.negatives.map((n) => `<li>${escapeText(n.text)}</li>`).join("")}</ul>`);
    if (voice.body.trim()) out.push(`<div class="prose">${renderMarkdownFragment(voice.body, { idPrefix: "voice-" })}</div>`);
    out.push(`</section>`);
  }

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeText(name)}</title>
${c.description ? `<meta name="description" content="${escapeAttr(c.description)}">\n` : ""}<link rel="stylesheet" href="_design/design.css">
<style id="${PREVIEW_STYLE_ID}">
${PREVIEW_CSS}
</style>
</head>
<body>
<main>
${out.join("\n")}
</main>
</body>
</html>
`;
}
