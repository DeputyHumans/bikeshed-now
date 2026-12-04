#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// The deck kit: every built-in deck's page, written from its deck.json by one set of slide layouts (SPEC §26).

/**
 * A built-in deck is content/templates/<category>/…/<slug>/deck.json, beside
 * its manifest and outside its bundle, so the source is never carried into a
 * document made from it. This writes bundle/index.html from it: one layout per
 * slide type, one stylesheet, so every deck shares the same slide model.
 *
 *   - Each slide is a `<section class="slide">` of 16:9 whose every size is a
 *     multiple of --u, a hundredth of the slide's height, so the body is at
 *     least a twenty-second of it on any screen and on paper (design rule
 *     D-61). On a phone the unit is fixed and the slide reflows instead.
 *   - Paper: one slide to a 13.333 × 7.5 in page, margin 0, nothing moving.
 *   - Its speaker notes follow it, an aside readers and reviewers see on
 *     screen and paper leaves out.
 *   - It is styled only through the design vocabulary, so it wears any design.
 *
 *   node tools/build-decks.mjs           write every deck
 *   node tools/build-decks.mjs --check   exit 1 if a page differs from what its deck.json makes
 */

import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const TEMPLATES = join(ROOT, "content", "templates");

const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export const DECK_CSS = `
* { box-sizing: border-box; }
html { -webkit-text-size-adjust: 100%; }
body { margin: 0; background: var(--gradient-surface, var(--color-surface-variant)); color: var(--color-on-surface); font: var(--type-body-lg); letter-spacing: var(--tracking-body-lg); }
h1, h2, h3, p, ul, ol, figure, blockquote, table { margin: 0; }
a { color: var(--color-primary); text-underline-offset: 2px; }
.slide li::marker { color: var(--color-primary); }
.slide .timeline, .slide .people, .slide .legend, .plan ul { max-width: none; }
.deck { display: grid; grid-template-columns: minmax(0, 1fr); gap: var(--spacing-md); padding: var(--spacing-lg); counter-reset: slide; }
.slide { --u: 1cqh; position: relative; container-type: size; width: min(100%, calc((100vh - 2 * var(--spacing-lg)) * 16 / 9)); aspect-ratio: 16 / 9; margin: 0 auto; overflow: hidden; background: var(--surface-raised, var(--color-surface)); color: var(--color-on-surface); border-radius: var(--radius-lg); box-shadow: var(--shadow-1, none); counter-increment: slide; }
/* A container cannot size itself by its own units, so the slide's layout is its body's: every size below is a multiple of --u, a hundredth of the slide's height. */
.slide-body { position: relative; height: 100%; padding: calc(7 * var(--u)) calc(14.2 * var(--u)) calc(10 * var(--u)); display: flex; flex-direction: column; justify-content: safe center; gap: calc(4 * var(--u)); font-size: calc(4.6 * var(--u)); line-height: 1.4; overflow-wrap: break-word; }
.slide::after { content: counter(slide); position: absolute; inset-inline-end: calc(7.1 * var(--u)); bottom: calc(4 * var(--u)); font: var(--type-label-md); letter-spacing: var(--tracking-label-md); font-size: calc(3 * var(--u)); color: var(--color-on-surface-variant); font-variant-numeric: lining-nums tabular-nums; }
.slide h1 { font: var(--type-display-lg); font-size: calc(11 * var(--u)); line-height: 1.08; letter-spacing: var(--tracking-display-lg); text-transform: var(--display-case, none); max-width: 15em; }
.slide h2 { font: var(--type-headline-lg); font-size: calc(7.6 * var(--u)); line-height: 1.12; letter-spacing: var(--tracking-headline-lg); text-transform: none; max-width: 24ch; }
.slide h3 { font: var(--type-title-lg); letter-spacing: var(--tracking-title-lg); font-size: calc(4.8 * var(--u)); line-height: 1.2; }
.kicker { font: var(--type-label-lg); font-size: calc(3.2 * var(--u)); letter-spacing: var(--tracking-label-lg); color: var(--color-primary); }
.muted { color: var(--color-on-surface-variant); }
.slide ul, .slide ol { padding-inline-start: 1.1em; display: grid; gap: calc(1.6 * var(--u)); max-width: 30em; }
/* A timeline or a row of people is not a bulleted list: it starts where its heading does. */
.slide .timeline, .slide .people { padding-inline-start: 0; }
.brand-logo { position: absolute; inset-inline-start: calc(14.2 * var(--u)); bottom: calc(4.5 * var(--u)); width: calc(9 * var(--u)); height: calc(4.5 * var(--u)); background: var(--logo, none) left center / contain no-repeat; }
@media screen and (prefers-color-scheme: dark) { .brand-logo { background-image: var(--logo-dark, var(--logo, none)); } }
@container style(--logo: none) { .brand-logo { display: none; } }
.slide-title .brand-logo, .slide-close .brand-logo { position: static; flex: none; margin-bottom: auto; width: calc(18 * var(--u)); height: calc(9 * var(--u)); }
.slide-title .slide-body, .slide-close .slide-body { justify-content: safe flex-end; }
.slide-title, .slide-close { background: var(--gradient-brand, var(--color-band)); color: var(--color-on-band); }
.slide-title .brand-logo, .slide-close .brand-logo { background-image: var(--logo-on-primary, var(--logo, none)); }
.slide-title .kicker, .slide-title .muted, .slide-close .kicker, .slide-close .muted, .slide-title::after, .slide-close::after { color: inherit; }
.slide-title::before { content: ""; position: absolute; inset: 0; background-image: var(--pattern, none); background-position: right top; opacity: 0.5; pointer-events: none; -webkit-mask-image: linear-gradient(100deg, transparent 0 45%, black 80%), linear-gradient(180deg, black 0 26%, transparent 46%); mask-image: linear-gradient(100deg, transparent 0 45%, black 80%), linear-gradient(180deg, black 0 26%, transparent 46%); -webkit-mask-composite: source-in; mask-composite: intersect; }
.slide-section { background: var(--surface-raised, var(--color-surface)); }
.slide-section::before { content: ""; position: absolute; inset-block: 0; inset-inline-start: 0; width: calc(2.4 * var(--u)); background: var(--gradient-brand, var(--color-band)); }
.slide-section h2::after { content: ""; display: block; width: calc(40 * var(--u)); height: calc(4.4 * var(--u)); margin-top: calc(2.4 * var(--u)); background: var(--ornament, none) left center / contain no-repeat; }
@container style(--ornament: none) { .slide-section h2::after { display: none; } }
/* A slide with no shadow to lift it still has an edge, so it never melts into the page behind it. */
@container style(--shadow-1: none) { .slide { outline: 1px solid var(--color-outline); } }
.slide-figure .big-figure { display: grid; gap: calc(3 * var(--u)); }
.slide-figure .big-figure .value { font: var(--type-display-lg); font-size: calc(26 * var(--u)); line-height: 0.95; letter-spacing: var(--tracking-display-lg); color: var(--color-primary); text-shadow: var(--glow); font-variant-numeric: lining-nums proportional-nums; }
.slide-figure .big-figure .label { font: var(--type-headline-md); letter-spacing: var(--tracking-headline-md); font-size: calc(6.4 * var(--u)); line-height: 1.2; max-width: 26ch; }
.foot-mark { position: absolute; inset-inline-start: calc(14.2 * var(--u)); bottom: calc(4 * var(--u)); width: calc(14 * var(--u)); height: calc(3.6 * var(--u)); background: var(--logo, none) left center / contain no-repeat; }
@media screen and (prefers-color-scheme: dark) { .foot-mark { background-image: var(--logo-dark, var(--logo, none)); } }
@container style(--logo: none) { .foot-mark { display: none; } }
.slide-section .number { font: var(--type-display-lg); letter-spacing: var(--tracking-display-lg); font-size: calc(16 * var(--u)); line-height: 1; color: var(--color-primary); font-variant-numeric: lining-nums proportional-nums; }
.slide-statement p.big { font: var(--type-display-md); letter-spacing: var(--tracking-display-md); font-size: calc(8.6 * var(--u)); line-height: 1.12; text-transform: none; max-width: 22ch; }
/* A section's title is a few words, a display line: it takes the design's case, as the title slide's does. */
.slide-section h2 { text-transform: var(--display-case, none); }
.columns { display: grid; grid-template-columns: 1fr 1fr; gap: calc(10.7 * var(--u)); align-items: start; }
.figures, .timeline, .people, .plans { --count: 3; }
.legend li { --swatch: var(--color-primary); }
.figures { display: grid; grid-template-columns: repeat(var(--count), minmax(0, 1fr)); gap: calc(7.1 * var(--u)); }
.figure .value { display: block; font: var(--type-display-md); letter-spacing: var(--tracking-display-md); font-size: calc(10 * var(--u)); line-height: 1; color: var(--color-primary); text-shadow: var(--glow); font-variant-numeric: lining-nums proportional-nums; }
.figure .label { display: block; margin-top: calc(1.6 * var(--u)); font-size: calc(4.6 * var(--u)); }
.figure .note { display: block; margin-top: var(--u); font-size: calc(3.2 * var(--u)); color: var(--color-on-surface-variant); }
.chart { display: block; width: 100%; height: auto; max-height: calc(50 * var(--u)); }
/* The chart's box only matters on a phone, where it scrolls; on a slide the chart lays out as if it were not there. */
.chart-box { display: contents; }
.chart text { font: var(--type-label-md); letter-spacing: var(--tracking-label-md); font-size: 26px; fill: var(--color-on-surface-variant); }
.chart .axis { stroke: var(--color-outline); stroke-width: 1; }
.chart .s1 { fill: var(--color-primary); } .chart .s2 { fill: var(--color-secondary); } .chart .s3 { fill: var(--color-tertiary); } .chart .s4 { fill: var(--color-on-surface-variant); }
.chart .l1 { stroke: var(--color-primary); } .chart .l2 { stroke: var(--color-secondary); } .chart .l3 { stroke: var(--color-tertiary); } .chart .l4 { stroke: var(--color-on-surface-variant); }
.chart polyline { fill: none; stroke-width: 3; }
.slide .legend { display: flex; gap: calc(5.3 * var(--u)); font-size: calc(3.2 * var(--u)); color: var(--color-on-surface-variant); list-style: none; padding: 0; }
.legend li::before { content: ""; display: inline-block; width: 1.4em; height: 0.5em; margin-right: 0.4em; vertical-align: middle; border-radius: var(--radius-sm); background: var(--swatch); }
.takeaway { font: var(--type-title-lg); letter-spacing: var(--tracking-title-lg); font-size: calc(4.6 * var(--u)); }
.timeline { list-style: none; padding: 0; display: grid; grid-template-columns: repeat(var(--count), minmax(0, 1fr)); gap: calc(5.3 * var(--u)); border-top: var(--rule-weight, 1px) var(--rule-style, solid) var(--color-primary); padding-top: calc(3 * var(--u)); }
.timeline .when { display: block; font: var(--type-label-lg); letter-spacing: var(--tracking-label-lg); font-size: calc(3.2 * var(--u)); color: var(--color-primary); font-variant-numeric: lining-nums tabular-nums; }
.timeline .what { display: block; margin-top: calc(1.2 * var(--u)); font-size: calc(4.6 * var(--u)); font-weight: 600; line-height: 1.2; }
.timeline .detail { display: block; margin-top: var(--u); font-size: calc(3.2 * var(--u)); color: var(--color-on-surface-variant); }
.people { list-style: none; padding: 0; display: grid; grid-template-columns: repeat(var(--count), minmax(0, 1fr)); gap: calc(5.3 * var(--u)); }
.initials { display: grid; place-items: center; width: calc(12 * var(--u)); height: calc(12 * var(--u)); border-radius: var(--radius-full); background: var(--color-primary); color: var(--color-on-primary); font: var(--type-title-lg); letter-spacing: var(--tracking-title-lg); font-size: calc(4.4 * var(--u)); }
.people .name { display: block; margin-top: calc(2 * var(--u)); font-weight: 700; font-size: calc(4.6 * var(--u)); }
.people .role, .people .note { display: block; font-size: calc(3.2 * var(--u)); color: var(--color-on-surface-variant); }
.slide-quote blockquote p { font: var(--type-display-sm); letter-spacing: var(--tracking-display-sm); font-size: calc(6.8 * var(--u)); line-height: 1.2; max-width: 26ch; }
.slide-quote figcaption { margin-top: calc(3 * var(--u)); font-size: calc(3.6 * var(--u)); color: var(--color-on-surface-variant); }
.slide table { width: 100%; border-collapse: collapse; font-size: calc(3.9 * var(--u)); line-height: 1.3; font-variant-numeric: lining-nums tabular-nums; }
.slide th, .slide td { text-align: start; padding: calc(1.1 * var(--u)) calc(2.2 * var(--u)); border-bottom: var(--rule-weight, 1px) var(--rule-style, solid) var(--color-outline); vertical-align: top; }
.slide thead th { border-bottom: calc(var(--rule-weight, 1px) * 2) var(--rule-style, solid) var(--color-on-surface); }
.slide tbody th { font: inherit; font-weight: 600; letter-spacing: normal; color: var(--color-on-surface); }
.slide thead th { font: var(--type-label-lg); letter-spacing: var(--tracking-label-lg); font-size: calc(3.2 * var(--u)); color: var(--color-on-surface-variant); }
.slide td.yes { color: var(--color-primary); font-weight: 700; }
.plans { display: grid; grid-template-columns: repeat(var(--count), minmax(0, 1fr)); gap: calc(5.3 * var(--u)); }
.plan { padding: calc(3 * var(--u)) calc(4.3 * var(--u)); border: var(--rule-weight, 1px) var(--rule-style, solid) var(--color-outline); border-radius: var(--radius-md); }
.plan .price { display: block; margin: calc(1.4 * var(--u)) 0; font: var(--type-display-sm); letter-spacing: var(--tracking-display-sm); font-size: calc(7 * var(--u)); color: var(--color-primary); font-variant-numeric: lining-nums proportional-nums; }
.plan > .muted { display: block; margin-bottom: calc(2 * var(--u)); font-size: calc(4 * var(--u)); }
.plan ul { font-size: calc(4 * var(--u)); gap: var(--u); }
.slide-close .ask { font: var(--type-display-md); letter-spacing: var(--tracking-display-md); font-size: calc(8 * var(--u)); line-height: 1.1; max-width: 20ch; }
.slide-close .contact { font-size: calc(4.6 * var(--u)); }
/* Balancing evens a short block's lines without adding one, so a title or a quote never ends on a word alone, whatever the face. */
.slide h1, .slide h2, .slide-statement p.big, .slide-quote blockquote p, .slide-close .ask, .slide-figure .big-figure .label { text-wrap: balance; }
/* Running words never end on one short word alone (D-23). */
.slide p, .slide li, .speaker-notes p { text-wrap: pretty; }
.slide-image figure { display: grid; grid-template-columns: 3fr 2fr; gap: calc(7.1 * var(--u)); align-items: center; }
.slide-image img, .slide-image .placeholder { width: 100%; height: calc(50 * var(--u)); object-fit: cover; border-radius: var(--radius-md); }
/* A picture the person has still to supply: a framed space that says what goes in it. */
.slide-image .placeholder { display: grid; place-items: center; padding: calc(4 * var(--u)); border: var(--rule-weight, 1px) dashed var(--color-outline); color: var(--color-on-surface-variant); text-align: center; }
.speaker-notes { width: min(100%, calc((100vh - 2 * var(--spacing-lg)) * 16 / 9)); margin: 0 auto var(--spacing-md); padding: var(--spacing-sm) var(--spacing-md); border-inline-start: 3px solid var(--color-outline); background: var(--color-surface); font: var(--type-body-sm); letter-spacing: var(--tracking-body-sm); color: var(--color-on-surface-variant); }
.speaker-notes::before { content: "Speaker notes"; display: block; font: var(--type-label-sm); letter-spacing: var(--tracking-label-sm); text-transform: uppercase; margin-bottom: 4px; }
@media screen and (prefers-reduced-motion: no-preference) { .slide { animation: var(--motion-enter, none); } }
/* On a phone a slide is not shrunk to a picture: it reflows at a fixed unit, one column. */
@media screen and (max-width: 640px) {
  .deck { padding: var(--spacing-sm); gap: var(--spacing-sm); }
  .slide { --u: 0.25rem; container-type: normal; aspect-ratio: auto; min-height: 56vw; }
  .slide-body { height: auto; min-height: 56vw; padding: var(--spacing-lg) var(--spacing-md) calc(10 * var(--u)); }
  .columns, .figures, .timeline, .people, .plans, .slide-image figure { grid-template-columns: minmax(0, 1fr); }
  .brand-logo { inset-inline-start: var(--spacing-md); }
  .chart { height: auto; aspect-ratio: 12 / 5; }
  .slide h1 { font-size: calc(9 * var(--u)); }
  /* A table or a chart wider than a phone scrolls inside its own box, and a chart keeps its labels at 12 px or more (D-64, D-23). */
  .slide table { display: block; max-width: 100%; overflow-x: auto; }
  .slide-body { overflow-wrap: anywhere; }
  .chart-box { display: block; overflow-x: auto; }
  .chart-box .chart { min-width: 35rem; max-height: none; }
}
@page { size: 13.333in 7.5in; margin: 0; }
@media print {
  body { background: none; }
  .deck { display: block; padding: 0; }
  .slide { width: 13.333in; height: 7.5in; aspect-ratio: auto; margin: 0; border-radius: 0; box-shadow: none; break-after: page; break-inside: avoid; }
  .slide:last-of-type { break-after: auto; }
  .slide, .slide * { animation: none; }
  .speaker-notes { display: none; }
  a { color: inherit; text-decoration: none; }
  * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
}
`.trim();

const SERIES = ["s1", "s2", "s3", "s4"];
const SWATCH = ["var(--color-primary)", "var(--color-secondary)", "var(--color-tertiary)", "var(--color-on-surface-variant)"];

/** A bar or line chart as SVG from its data: the scale from the data, the colours from the design. */
export function chartSvg(c) {
  const W = 1200;
  const H = 440;
  const left = 132;
  const bottom = 48;
  const top = 16;
  const right = 16;
  const all = c.series.flatMap((s) => s.values);
  const max = Math.max(...all) || 1;
  const step = Math.pow(10, Math.floor(Math.log10(max)));
  let ceil = Math.ceil(max / step) * step;
  if (all.every(Number.isInteger) && !Number.isInteger(ceil / 2)) ceil += step;
  const y = (v) => top + (H - top - bottom) * (1 - v / ceil);
  const n = c.categories.length;
  const band = (W - left - right) / n;
  const parts = [];
  for (let i = 0; i <= 2; i++) {
    const v = (ceil * i) / 2;
    parts.push(`<line class="axis" x1="${left}" x2="${W - right}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}" opacity="${i === 0 ? 1 : 0.35}"/><text x="${left - 14}" y="${(y(v) + 9).toFixed(1)}" text-anchor="end">${esc(`${c.prefix ?? ""}${v.toLocaleString("en-US")}${c.unit ?? ""}`)}</text>`);
  }
  c.categories.forEach((cat, i) => parts.push(`<text x="${(left + band * i + band / 2).toFixed(1)}" y="${H - 12}" text-anchor="middle">${esc(cat)}</text>`));
  if (c.kind === "line") {
    c.series.forEach((s, k) => {
      const pts = s.values.map((v, i) => `${(left + band * i + band / 2).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
      parts.push(`<polyline class="${`l${k + 1}`}" points="${pts}"/>`);
    });
  } else {
    const gap = band * 0.2;
    const w = (band - gap) / c.series.length;
    c.series.forEach((s, k) =>
      s.values.forEach((v, i) => parts.push(`<rect class="${SERIES[k]}" x="${(left + band * i + gap / 2 + w * k).toFixed(1)}" y="${y(v).toFixed(1)}" width="${(w - 2).toFixed(1)}" height="${(H - bottom - y(v)).toFixed(1)}" rx="2"/>`)),
    );
  }
  const label = c.alt ?? `${c.title}: ${c.series.map((s) => `${s.label} ${s.values.join(", ")}`).join("; ")}`;
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(label)}">${parts.join("")}</svg>`;
}

const initials = (name) => String(name).split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join("");
const list = (items) => `<ul>${items.map((i) => `<li>${esc(i)}</li>`).join("")}</ul>`;
const block = (b) => (b.points ? `${b.heading ? `<h3>${esc(b.heading)}</h3>` : ""}${list(b.points)}` : `${b.heading ? `<h3>${esc(b.heading)}</h3>` : ""}<p>${esc(b.body)}</p>`);

/** Each slide type's markup, from its fields. */
const LAYOUTS = {
  title: (s) => `<span class="brand-logo" role="img" aria-label="[Your logo]"></span>${s.kicker ? `<p class="kicker">${esc(s.kicker)}</p>` : ""}<h1>${esc(s.title)}</h1>${s.subtitle ? `<p class="muted">${esc(s.subtitle)}</p>` : ""}${s.presenter ? `<p>${esc(s.presenter)}</p>` : ""}`,
  agenda: (s) => `<h2>${esc(s.title ?? "Today")}</h2><ol>${s.items.map((i) => `<li>${esc(i)}</li>`).join("")}</ol>`,
  section: (s) => `${s.number ? `<p class="number">${esc(s.number)}</p>` : ""}<h2>${esc(s.title)}</h2>${s.subtitle ? `<p class="muted">${esc(s.subtitle)}</p>` : ""}`,
  figure: (s) => `${s.kicker ? `<p class="kicker">${esc(s.kicker)}</p>` : ""}<p class="big-figure"><span class="value">${esc(s.value)}</span><span class="label">${esc(s.label)}</span></p>${s.note ? `<p class="muted">${esc(s.note)}</p>` : ""}`,
  statement: (s) => `${s.kicker ? `<p class="kicker">${esc(s.kicker)}</p>` : ""}<p class="big">${esc(s.text)}</p>${s.support ? `<p class="muted">${esc(s.support)}</p>` : ""}`,
  points: (s) => `${s.kicker ? `<p class="kicker">${esc(s.kicker)}</p>` : ""}<h2>${esc(s.title)}</h2>${list(s.points)}`,
  columns: (s) => `<h2>${esc(s.title)}</h2><div class="columns"><div>${block(s.left)}</div><div>${block(s.right)}</div></div>`,
  figures: (s) => `<h2>${esc(s.title)}</h2><div class="figures" style="--count:${s.figures.length}">${s.figures.map((f) => `<p class="figure"><span class="value">${esc(f.value)}</span><span class="label">${esc(f.label)}</span>${f.note ? `<span class="note">${esc(f.note)}</span>` : ""}</p>`).join("")}</div>`,
  chart: (s) => `<h2>${esc(s.title)}</h2><div class="chart-box">${chartSvg(s)}</div><ul class="legend">${s.series.map((x, k) => `<li style="--swatch:${SWATCH[k]}">${esc(x.label)}</li>`).join("")}</ul>${s.takeaway ? `<p class="takeaway">${esc(s.takeaway)}</p>` : ""}`,
  timeline: (s) => `<h2>${esc(s.title)}</h2><ol class="timeline" style="--count:${s.steps.length}">${s.steps.map((t) => `<li><span class="when">${esc(t.when)}</span><span class="what">${esc(t.what)}</span>${t.detail ? `<span class="detail">${esc(t.detail)}</span>` : ""}</li>`).join("")}</ol>`,
  team: (s) => `<h2>${esc(s.title)}</h2><ul class="people" style="--count:${s.people.length}">${s.people.map((p) => `<li><span class="initials" aria-hidden="true">${esc(initials(p.name))}</span><span class="name">${esc(p.name)}</span><span class="role">${esc(p.role)}</span>${p.note ? `<span class="note">${esc(p.note)}</span>` : ""}</li>`).join("")}</ul>`,
  quote: (s) => `<figure><blockquote><p>${esc(s.quote)}</p></blockquote><figcaption>${esc(s.source)}</figcaption></figure>`,
  comparison: (s) => `<h2>${esc(s.title)}</h2><table><thead><tr><th scope="col"></th>${s.columns.map((c) => `<th scope="col">${esc(c)}</th>`).join("")}</tr></thead><tbody>${s.rows.map((r) => `<tr><th scope="row">${esc(r.label)}</th>${r.cells.map((c) => `<td${c === "Yes" ? ' class="yes"' : ""}>${esc(c)}</td>`).join("")}</tr>`).join("")}</tbody></table>`,
  pricing: (s) => `<h2>${esc(s.title)}</h2><div class="plans" style="--count:${s.plans.length}">${s.plans.map((p) => `<div class="plan"><h3>${esc(p.name)}</h3><span class="price">${esc(p.price)}</span><span class="muted">${esc(p.period ?? "")}</span>${list(p.points)}</div>`).join("")}</div>`,
  close: (s) => `<span class="brand-logo" role="img" aria-label="[Your logo]"></span><p class="ask">${esc(s.ask)}</p>${s.contact ? `<p class="contact">${esc(s.contact)}</p>` : ""}`,
  appendix: (s) => `<p class="kicker">Appendix</p><h2>${esc(s.title)}</h2>${s.points ? list(s.points) : `<p>${esc(s.body)}</p>`}`,
  image: (s) =>
    `<h2>${esc(s.title)}</h2><figure>${s.src ? `<img src="${esc(s.src)}" alt="${esc(s.alt)}" width="${s.width ?? 1600}" height="${s.height ?? 1000}">` : `<p class="placeholder">${esc(s.placeholder)}</p>`}<figcaption class="muted">${esc(s.caption ?? "")}</figcaption></figure>`,
};

/** What each type requires, checked before anything is written. */
const REQUIRED = {
  title: ["title"], agenda: ["items"], section: ["title"], figure: ["value", "label"], statement: ["text"], points: ["title", "points"],
  columns: ["title", "left", "right"], figures: ["title", "figures"], chart: ["title", "categories", "series"], timeline: ["title", "steps"],
  team: ["title", "people"], quote: ["quote", "source"], comparison: ["title", "columns", "rows"], pricing: ["title", "plans"],
  close: ["ask"], appendix: ["title"], image: ["title"],
};

/** A slide's title for the rail: its own, else its first words. */
function railTitle(s, i) {
  return s.title ?? s.text ?? s.ask ?? s.quote ?? (s.value ? `${s.value} ${s.label ?? ""}`.trim() : `Slide ${i + 1}`);
}

/** The deck's page, from its deck.json. Throws on a slide missing what its type needs. */
export function renderDeck(deck) {
  if (!deck?.title || !Array.isArray(deck.slides) || deck.slides.length < 3) throw new Error("a deck has a title and at least three slides");
  const slides = deck.slides.map((s, i) => {
    const layout = LAYOUTS[s.type];
    if (!layout) throw new Error(`slide ${i + 1}: no slide type "${s.type}" (${Object.keys(LAYOUTS).join(", ")})`);
    for (const f of REQUIRED[s.type]) if (s[f] === undefined) throw new Error(`slide ${i + 1} (${s.type}): needs "${f}"`);
    if (s.type === "chart" && s.series.some((x) => x.values.length !== s.categories.length)) throw new Error(`slide ${i + 1} (chart): every series has a value per category`);
    if (s.type === "image" && !(s.src ? s.alt !== undefined : /^\[[^\]]+\]$/.test(s.placeholder ?? ""))) throw new Error(`slide ${i + 1} (image): needs "src" and "alt", or a bracketed "placeholder" saying what picture goes there`);
    const id = s.id ?? `slide-${i + 1}`;
    const notes = s.notes ? `\n<aside class="speaker-notes" aria-label="Speaker notes for slide ${i + 1}"><p>${esc(s.notes)}</p></aside>` : "";
    return `<section class="slide slide-${s.type}" id="${esc(id)}" data-title="${esc(railTitle(s, i))}"><div class="slide-body">${layout(s)}${s.type === "title" || s.type === "close" ? "" : '<span class="foot-mark" aria-hidden="true"></span>'}</div></section>${notes}`;
  });
  return `<!doctype html>
<!-- SPDX-License-Identifier: Apache-2.0 -->
<!-- Written by tools/build-decks.mjs from deck.json beside this template's manifest; change that, not this. -->
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(deck.title)}</title>
<meta name="description" content="${esc(deck.description ?? "")}">
<link rel="stylesheet" href="_design/design.css">
<style>
${DECK_CSS}
</style>
</head>
<body>
<main class="deck">
${slides.join("\n")}
</main>
</body>
</html>
`;
}

/** Every deck.json under content/templates, at any depth. */
export function deckSources(root = TEMPLATES) {
  const out = [];
  const walk = (dir) => {
    for (const n of readdirSync(dir)) {
      const p = join(dir, n);
      if (statSync(p).isDirectory()) walk(p);
      else if (n === "deck.json" && existsSync(join(dir, "manifest.json"))) out.push(dir);
    }
  };
  if (existsSync(root)) walk(root);
  return out.sort();
}

/**
 * Every deck under root: with write, each page is written from its deck.json;
 * without, nothing is written. Returns the pages that differ (or were missing)
 * from what their deck.json makes, as paths below root's repository.
 */
export function buildDecks(root = TEMPLATES, { write = false } = {}) {
  const drift = [];
  for (const dir of deckSources(root)) {
    const page = renderDeck(JSON.parse(readFileSync(join(dir, "deck.json"), "utf8")));
    const target = join(dir, "bundle", "index.html");
    if (existsSync(target) && readFileSync(target, "utf8") === page) continue;
    drift.push(relative(ROOT, target));
    if (write) writeFileSync(target, page);
  }
  return drift;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const check = process.argv.includes("--check");
  const drift = buildDecks(TEMPLATES, { write: !check });
  for (const path of drift) console[check ? "error" : "log"](check ? `${path} differs from what its deck.json makes: run node tools/build-decks.mjs` : `wrote ${path}`);
  if (check && drift.length) process.exit(1);
  console.log(check ? "decks: every page is what its deck.json makes" : `decks: ${drift.length} written`);
}
