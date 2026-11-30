// SPDX-License-Identifier: Apache-2.0
// A design's own page: documents worn in it first, in plain words, its tokens and checks folded away below, script-free (SPEC §25).

import { typeKind } from "./facets";
import { escapeAttr, escapeText } from "../html";
import { renderMarkdownFragment } from "../markdown/render";
import { COLOR_ROLES, type ColorRole, EFFECT_DEFAULTS, EFFECT_PROPERTIES, resolved, SPACES, RADII, TYPE_ROLES, wcagContrast, type Contrast } from "./vocabulary";
import { GRAPHICS_DIR, logoFiles } from "./graphics";
import { splitFrontMatter } from "./voice";
import type { CompiledDesign } from "./compile";
import type { Specimen } from "./specimen";
import type { ResolvedValue } from "./types";

/**
 * Everyone who opens a design sees this page, never the raw DESIGN.md. Most
 * of them want to know what a document looks like in it, not what its
 * tokens are called, so the page opens on the design itself and on seven
 * documents worn in it (a landing hero, a page, a slide, an invoice, a social
 * post, a phone screen, a newsletter), then its colours, type and voice in
 * plain words. Everything a designer or developer inspects (checks, every
 * token and its value, contrast, the scales, effects, components, the
 * guidelines and the full voice) is folded into one closed section below.
 *
 * It is written by Bikeshed from the compiled design, styled only through
 * the vocabulary so it renders in the design it describes, and it runs
 * nothing: a Light and Dark switch is two radio buttons and CSS, and the
 * author's prose is rendered with raw HTML shown as text. Its sections carry
 * ids, so a comment anchors to the part it is about.
 */

export const PREVIEW_STYLE_ID = "bshd-design-preview";
export const SCHEME_STYLE_ID = "bshd-design-schemes";

const PREVIEW_CSS = `
* { box-sizing: border-box; }
html { -webkit-text-size-adjust: 100%; }
body { margin: 0; background: var(--color-surface); color: var(--color-on-surface); font: var(--type-body-md); }
main { display: block; max-width: 72rem; margin: 0 auto; padding: 32px 24px 96px; background: var(--color-surface); color: var(--color-on-surface); }
h1 { font: var(--type-display-sm); letter-spacing: var(--tracking-display-sm); margin: 0 0 8px; }
h2 { font: var(--type-headline-md); letter-spacing: var(--tracking-headline-md); margin: 56px 0 8px; }
h3 { font: var(--type-title-lg); margin: 32px 0 12px; }
p, ul, ol, table { margin: 0 0 1em; }
a { color: var(--color-primary); text-underline-offset: 2px; }
code { font-family: var(--font-mono); font-size: 0.9em; }
.lead { font: var(--type-body-lg); color: var(--color-on-surface-variant); max-width: 44rem; }
.intro { color: var(--color-on-surface-variant); max-width: 44rem; margin: 0 0 24px; }
.meta { font: var(--type-label-md); color: var(--color-on-surface-variant); }
.scheme-input { position: absolute; opacity: 0; width: 1px; height: 1px; pointer-events: none; }
.schemes { display: flex; gap: 4px; justify-content: flex-end; margin: 0 0 12px; font: var(--type-label-md); }
.schemes label { padding: 6px 12px; border: 1px solid var(--color-outline); border-radius: var(--radius-full); cursor: pointer; color: var(--color-on-surface-variant); }
#scheme-auto:checked ~ main .schemes label[for="scheme-auto"],
#scheme-light:checked ~ main .schemes label[for="scheme-light"],
#scheme-dark:checked ~ main .schemes label[for="scheme-dark"] { background: var(--color-on-surface); color: var(--color-surface); border-color: var(--color-on-surface); }
#scheme-auto:focus-visible ~ main .schemes label[for="scheme-auto"],
#scheme-light:focus-visible ~ main .schemes label[for="scheme-light"],
#scheme-dark:focus-visible ~ main .schemes label[for="scheme-dark"] { outline: 2px solid var(--color-primary); outline-offset: 2px; }
.specimen { margin: 0 0 8px; }
.hero { position: relative; isolation: isolate; overflow: hidden; display: grid; grid-template-columns: minmax(0, 3fr) minmax(0, 2fr); gap: 32px; align-items: center; padding: 48px 40px; border-radius: var(--radius-lg); color: var(--color-on-band); background-color: var(--color-band); background-image: var(--gradient-brand); background-size: cover; animation: var(--motion-enter); }
.hero::before { content: ""; position: absolute; inset: 0; z-index: -1; background-image: var(--pattern); background-position: right top; animation: var(--motion-ambient); pointer-events: none; -webkit-mask-image: linear-gradient(100deg, transparent 0 38%, black 72%); mask-image: linear-gradient(100deg, transparent 0 38%, black 72%); }
/* A quiet design opens on its paper, with its rule and ornament, not on a slab of colour. */
.hero.paper { color: var(--color-on-surface); background: var(--color-surface); background-image: none; border: var(--rule-weight) var(--rule-style) var(--color-outline); }
.hero.paper .lead { color: var(--color-on-surface-variant); }
#scheme-dark:checked ~ main .hero:not(.paper) { box-shadow: inset 0 0 0 1px color-mix(in oklab, var(--color-on-band) 18%, transparent); }
@media (prefers-color-scheme: dark) { #scheme-auto:checked ~ main .hero:not(.paper) { box-shadow: inset 0 0 0 1px color-mix(in oklab, var(--color-on-band) 18%, transparent); } }
.hero h1::after { content: ""; display: block; width: min(320px, 70%); height: 22px; margin-top: 14px; background: var(--ornament) left center / contain no-repeat; }
@container style(--ornament: none) { .hero h1::after { display: none; } }
@container style(--ornament: none) { .hero.paper h1::after { display: block; height: 0; border-bottom: var(--rule-weight) var(--rule-style) var(--color-primary); } }
.hero h1 { font: var(--type-display-lg); letter-spacing: var(--tracking-display-lg); text-transform: var(--display-case); margin: 0 0 12px; overflow-wrap: anywhere; }
.hero .lead { color: inherit; margin: 0; }
.mark { width: 72px; height: 72px; margin: 0 0 24px; border-radius: var(--radius-md); background: var(--logo) center / 64% no-repeat var(--color-surface); box-shadow: var(--shadow-1); }
.mark.on-primary { width: 168px; border-radius: 0; background: var(--logo-on-primary) left center / contain no-repeat; box-shadow: none; }
.mark.on-paper { width: 168px; border-radius: 0; background: var(--logo) left center / contain no-repeat; box-shadow: none; }
#scheme-dark:checked ~ main .mark.on-paper { background-image: var(--logo-dark, var(--logo)); }
@media (prefers-color-scheme: dark) { #scheme-auto:checked ~ main .mark.on-paper { background-image: var(--logo-dark, var(--logo)); } }
.card { padding: 24px; border-radius: var(--radius-lg); color: var(--color-on-surface); background: var(--surface-raised); background-clip: padding-box; border: var(--rule-weight) var(--rule-style) var(--color-outline); box-shadow: var(--shadow-2); -webkit-backdrop-filter: var(--backdrop); backdrop-filter: var(--backdrop); animation: var(--motion-enter); }
.card .label { font: var(--type-label-md); letter-spacing: var(--tracking-label-md); color: var(--color-on-surface-variant); margin: 0 0 8px; }
.card .figure { display: inline-block; margin: 0 0 12px; font: var(--type-display-sm); color: var(--color-primary); text-shadow: var(--glow); font-variant-numeric: lining-nums proportional-nums; }
/* A glow lights the figure's own letters, as a template's does, never a pill round it; and one edge to a card, never a border and a ring. */
@container not style(--shadow-2: none) { .card { border-color: transparent; } }
.card p { margin: 0; }
.problems { margin: 16px 0 0; padding: 12px 16px; border-left: 3px solid var(--color-error); background: var(--color-surface-variant); }
.uses { display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 24px 20px; align-items: start; }
.use { margin: 0; display: flex; flex-direction: column; gap: 8px; min-width: 0; }
.use figcaption { font: var(--type-label-md); color: var(--color-on-surface-variant); }
.use-landing { grid-column: span 4; } .use-social { grid-column: span 2; }
.use-slide { grid-column: span 4; } .use-phone { grid-column: span 2; }
.use-page { grid-column: span 2; } .use-invoice { grid-column: span 2; } .use-newsletter { grid-column: span 2; }
.frame { position: relative; overflow: hidden; container-type: inline-size; border: 1px solid var(--color-outline); border-radius: var(--radius-md); background: var(--color-surface); color: var(--color-on-surface); }
.landing { position: relative; isolation: isolate; aspect-ratio: 16 / 9; display: flex; flex-direction: column; justify-content: center; align-items: flex-start; padding: 6% 7%; color: var(--color-on-band); background-color: var(--color-band); background-image: var(--gradient-brand); }
.landing::before { content: ""; position: absolute; inset: 0; z-index: -1; background-image: var(--pattern); background-position: right top; opacity: 0.6; -webkit-mask-image: linear-gradient(100deg, transparent 0 55%, black 85%); mask-image: linear-gradient(100deg, transparent 0 55%, black 85%); }
.landing .brand { position: absolute; top: 7%; left: 7%; display: flex; align-items: center; gap: 10px; font: var(--type-label-lg); margin: 0; }
.logo-chip { width: 28px; height: 28px; flex: none; background: var(--logo-on-primary) center / contain no-repeat; }
.landing .big { font: var(--type-headline-lg); font-size: 5.4cqw; line-height: 1.08; letter-spacing: var(--tracking-headline-lg); text-transform: var(--display-case); margin: 0 0 12px; max-width: 18ch; }
.landing p { margin: 0 0 20px; max-width: 40ch; }
.button { display: inline-block; padding: 10px 18px; border-radius: var(--radius-md); font: var(--type-label-lg); background: var(--color-on-band); color: var(--color-band); }
.button.solid { background: var(--color-primary); color: var(--color-on-primary); }
.sheet { aspect-ratio: 8.5 / 11; padding: 9% 10%; font-size: 9px; line-height: 1.5; display: flex; flex-direction: column; gap: 6px; }
.sheet .letterhead { display: flex; justify-content: space-between; align-items: center; font: var(--type-label-sm); color: var(--color-on-surface-variant); border-bottom: var(--rule-weight) var(--rule-style) var(--color-outline); padding-bottom: 6px; }
.sheet .logo-small { width: 18px; height: 18px; background: var(--logo) center / contain no-repeat; }
.sheet .h { font: var(--type-title-lg); font-size: 15px; line-height: 1.2; margin: 6px 0 0; }
.sheet p { margin: 0; }
.sheet .h + p::first-letter, .hero .lead::first-letter { -webkit-initial-letter: var(--initial-letter); initial-letter: var(--initial-letter); }
@container not style(--initial-letter: normal) { .sheet .h + p::first-letter, .hero .lead::first-letter { margin-inline-end: 0.08em; font-family: var(--font-display-lg); } .sheet .h + p::first-letter, .hero.paper .lead::first-letter { color: var(--color-primary); } }
.sheet blockquote { margin: 4px 0; padding: 0 0 0 8px; border-left: 2px solid var(--color-primary); font-style: italic; }
.sheet table { width: 100%; border-collapse: collapse; font-size: 8px; font-variant-numeric: lining-nums tabular-nums; }
.sheet td { padding: 2px 0; border-bottom: 1px solid var(--color-outline); }
.sheet td:last-child, .invoice .amount { text-align: right; }
.sheet .foot { margin-top: auto; font-size: 7px; color: var(--color-on-surface-variant); display: flex; justify-content: space-between; }
.slide { aspect-ratio: 16 / 9; display: grid; grid-template-columns: 3fr 2fr; align-items: center; gap: 6%; padding: 6% 7%; background: var(--color-surface); }
.slide .num { font: var(--type-label-lg); font-size: 1.7cqw; color: var(--color-primary); margin: 0 0 8px; }
.slide .big { font: var(--type-headline-lg); font-size: 5cqw; line-height: 1.08; letter-spacing: var(--tracking-headline-lg); text-transform: var(--display-case); margin: 0; }
.slide .stat { border-left: var(--rule-weight) var(--rule-style) var(--color-primary); padding-left: 16px; }
.slide .stat .figure { font: var(--type-display-sm); font-size: 5.6cqw; line-height: 1.05; color: var(--color-primary); font-variant-numeric: lining-nums proportional-nums; margin: 0; }
.slide .stat p { font-size: 1.8cqw; }
.slide .stat p { margin: 0; color: var(--color-on-surface-variant); }
.invoice { padding: 20px; }
.invoice .row { display: flex; justify-content: space-between; gap: 12px; padding: 6px 0; border-bottom: 1px solid var(--color-outline); font: var(--type-body-sm); font-variant-numeric: lining-nums tabular-nums; }
.invoice .row.total { border-bottom: 0; border-top: var(--rule-weight) var(--rule-style) var(--color-on-surface); font-weight: 700; }
.social { aspect-ratio: 4 / 5; position: relative; isolation: isolate; display: flex; flex-direction: column; justify-content: space-between; padding: 10%; color: var(--color-on-band); background-color: var(--color-band); background-image: var(--gradient-accent); }
.social::before { content: ""; position: absolute; inset: 0; z-index: -1; background-image: var(--pattern); background-position: right top; -webkit-mask-image: linear-gradient(90deg, transparent 0 25%, black 55%), linear-gradient(180deg, black 0 16%, transparent 34%); mask-image: linear-gradient(90deg, transparent 0 25%, black 55%), linear-gradient(180deg, black 0 16%, transparent 34%); -webkit-mask-composite: source-in; mask-composite: intersect; }
.social .big { font: var(--type-headline-md); font-size: 9.5cqw; line-height: 1.05; letter-spacing: var(--tracking-headline-md); text-transform: var(--display-case); margin: 0; }
.social .small { font: var(--type-label-md); margin: 0; }
.phone { aspect-ratio: 9 / 19.5; max-width: 240px; width: 100%; margin: 0 auto; border-radius: 28px; padding: 18px 12px; display: flex; flex-direction: column; gap: 10px; }
.phone .bar { display: flex; align-items: center; gap: 8px; font: var(--type-title-md); }
.phone .bar .logo-small { width: 22px; height: 22px; background: var(--logo) center / contain no-repeat; }
.phone .item { padding: 10px; border-radius: var(--radius-md); background: var(--color-surface-variant); font: var(--type-body-sm); display: flex; justify-content: space-between; gap: 8px; font-variant-numeric: lining-nums tabular-nums; }
.phone .item span:last-child { flex: none; }
.phone .button { margin-top: auto; text-align: center; }
.phone .due { padding: 14px; border-radius: var(--radius-lg); background: var(--color-band); background-image: var(--gradient-brand); color: var(--color-on-band); display: flex; flex-direction: column; gap: 2px; }
.phone .due span { font: var(--type-label-md); }
.phone .due strong { font: var(--type-headline-sm); font-variant-numeric: lining-nums proportional-nums; }
.newsletter { padding: 20px; }
.newsletter .masthead { display: flex; justify-content: space-between; align-items: baseline; border-bottom: var(--rule-weight) var(--rule-style) var(--color-on-surface); padding-bottom: 8px; margin: 0 0 12px; }
.newsletter .title { font: var(--type-title-lg); margin: 0; }
.newsletter .issue { font: var(--type-label-md); color: var(--color-on-surface-variant); }
.newsletter .big { font: var(--type-headline-sm); margin: 0 0 8px; }
.newsletter p { margin: 0; font: var(--type-body-sm); color: var(--color-on-surface-variant); }
.chips { display: grid; grid-template-columns: repeat(auto-fill, minmax(112px, 1fr)); gap: 16px; padding: 0; margin: 0 0 8px; list-style: none; }
.chips li { display: flex; flex-direction: column; gap: 8px; font: var(--type-label-lg); }
.chips .dot { height: 72px; border-radius: var(--radius-md); border: 1px solid var(--color-outline); }
.chips .what { font: var(--type-label-md); color: var(--color-on-surface-variant); }
.typeset { display: grid; grid-template-columns: minmax(0, 1fr); gap: 4px; padding: 16px 0 0; }
.typeset .display { font: var(--type-display-md); letter-spacing: var(--tracking-display-md); text-transform: var(--display-case); margin: 0 0 8px; }
.typeset .headline { font: var(--type-headline-md); letter-spacing: var(--tracking-headline-md); margin: 0 0 8px; }
.typeset .body { font: var(--type-body-lg); max-width: 40rem; margin: 0 0 8px; }
.typeset .small { font: var(--type-label-md); letter-spacing: var(--tracking-label-md); color: var(--color-on-surface-variant); margin: 0; }
.faces { display: flex; flex-wrap: wrap; gap: 24px; padding: 0; margin: 0 0 8px; list-style: none; }
.faces li { min-width: 12rem; }
.faces .face { font: var(--type-headline-sm); margin: 4px 0 0; }
.traits { display: flex; flex-wrap: wrap; gap: 8px; padding: 0; list-style: none; }
.traits li { padding: 6px 12px; border-radius: var(--radius-full); background: var(--color-surface-variant); font: var(--type-label-lg); }
details.technical { margin: 64px 0 0; border-top: 1px solid var(--color-outline); }
details.technical > summary { cursor: pointer; padding: 20px 0; font: var(--type-title-lg); list-style-position: inside; }
details.technical > summary .meta { display: block; margin-top: 4px; }
details.technical h2 { margin-top: 40px; padding-top: 16px; border-top: 1px solid var(--color-outline); }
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
.findings { list-style: none; padding: 0; }
.findings li { padding: 10px 12px; border-left: 3px solid var(--color-outline); margin: 0 0 8px; background: var(--color-surface-variant); }
.findings li.error { border-left-color: var(--color-error); }
.findings li strong { font: var(--type-label-lg); margin-right: 8px; }
.prose section { margin: 0 0 1.5em; }
.prose h2 { border-top: 0; padding-top: 0; margin-top: 40px; }
/* A headline evens its lines without adding one, so none ends on a word alone, whatever the face. */
.hero h1, .landing .big, .social .big, .typeset .display, .typeset .headline, .prose h2 { text-wrap: balance; }
.prose table th { background: var(--color-surface-variant); }
.prose pre { padding: 12px 14px; border-radius: var(--radius-md); background: var(--color-surface-variant); overflow-x: auto; }
@media (max-width: 900px) {
  .uses { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .use-landing, .use-slide { grid-column: 1 / -1; }
  .use-social, .use-page, .use-invoice, .use-phone, .use-newsletter { grid-column: span 1; }
  .landing .big { font: var(--type-headline-sm); }
}
@media (max-width: 640px) {
  main { padding: 20px 16px 64px; }
  .uses { grid-template-columns: minmax(0, 1fr); }
  .use-social, .use-page, .use-invoice, .use-phone, .use-newsletter { grid-column: 1 / -1; }
  .type-row { grid-template-columns: 1fr; gap: 4px; }
  .axis { grid-template-columns: 1fr 1fr; }
  .axis .track { grid-column: 1 / -1; grid-row: 2; }
  .hero { grid-template-columns: 1fr; padding: 32px 20px; }
  .hero::before { -webkit-mask-image: linear-gradient(90deg, transparent 0 45%, black 80%), linear-gradient(180deg, black 0 72px, transparent 120px); mask-image: linear-gradient(90deg, transparent 0 45%, black 80%), linear-gradient(180deg, black 0 72px, transparent 120px); -webkit-mask-composite: source-in; mask-composite: intersect; }
  .hero:not(:has(.mark))::before { display: none; }
  .slide { grid-template-columns: 1fr; }
}
@media print {
  main { padding: 0; }
  .schemes, .scheme-input { display: none; }
  h2 { break-after: avoid; }
  .hero, .card, .use, .swatch, .type-row, .component { break-inside: avoid; }
}
`.trim();

const PAIRS: Array<[ColorRole, ColorRole, string]> = [
  ["on-surface", "surface", "Text"],
  ["on-surface-variant", "surface", "Secondary text"],
  ["primary", "surface", "Links"],
  ["on-primary", "primary", "Text on primary"],
  ["on-band", "band", "Text on the brand band"],
  ["on-secondary", "secondary", "Text on secondary"],
  ["error", "surface", "Error text"],
];

const SEVERITY_WORD = { error: "Must fix", warning: "Worth fixing", info: "Note" } as const;
const SAMPLE = "Sphinx of black quartz, judge my vow. 0123456789";

/** The colours a reader names, in the order they meet them, with what each is for. */
const PLAIN_COLOURS: ReadonlyArray<[ColorRole, string, string]> = [
  ["surface", "Paper", "what every page is printed on"],
  ["on-surface", "Ink", "the words"],
  ["primary", "Accent", "links, the brand and one highlight"],
  ["band", "Band", "covers, title slides and mastheads"],
  ["secondary", "Second colour", "a quieter companion"],
  ["tertiary", "Third colour", "for the odd highlight or chart"],
  ["surface-variant", "Raised paper", "cards and tables"],
  ["outline", "Lines", "rules and borders"],
  ["error", "Warnings", "what needs attention"],
];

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

/** A `**Label.** text` paragraph of the DESIGN.md's body, as plain text, or null. */
function labelled(source: string, label: string): string | null {
  const m = new RegExp(`^\\*\\*${label}\\.\\*\\*\\s*(.+)$`, "mi").exec(splitFrontMatter(source).body);
  return m ? m[1].replace(/[*_`]/g, "").trim() : null;
}

export interface PreviewInput {
  compiled: CompiledDesign;
  source: string;
  /** Every file of the design, for its logos and component sheets. */
  files: readonly string[];
  contrast?: Contrast;
}

/**
 * The Light and Dark switch: each scheme's colours and effects as custom
 * properties on `main` when its radio button is checked, so the page shows
 * either whatever the reader's system prefers. Kept in a style of its own:
 * the page's stylesheet names no colour, and this one names only the
 * design's.
 *
 * The style sits in the page, so an image in it is addressed from the page:
 * `_design/graphics/…`, where the stylesheet's own `graphics/…` means the
 * same file. Copied as the stylesheet writes it, every logo, pattern and
 * ornament answered 404 once a reader chose Light or Dark.
 */
function schemeStyle(c: CompiledDesign): string {
  const v = c.vocabulary;
  if (!v) return "";
  const fromPage = (val: string) => val.replace(/url\("graphics\//g, `url("${GRAPHICS_DIR}/`);
  const block = (colors: Record<ColorRole, string>, effects: Record<string, string>, scheme: "light" | "dark") =>
    [`color-scheme: ${scheme}`, ...COLOR_ROLES.map((r) => `--color-${r}: ${color(colors[r])}`), ...Object.entries(effects).map(([k, val]) => `${k}: ${fromPage(val)}`)].join("; ");
  const fx = v.effects;
  const light = block(v.colors.light, fx?.light ?? {}, "light");
  const dark = v.colors.dark ? block(v.colors.dark, { ...(fx?.light ?? {}), ...(fx?.dark ?? {}) }, "dark") : light;
  return `#scheme-light:checked ~ main { ${light}; }\n#scheme-dark:checked ~ main { ${dark}; }`;
}

/** The page's first screen, and so its cover: the design itself, in its own words. */
function hero(c: CompiledDesign, name: string, purpose: string | null, problems: number): string {
  const fx = c.vocabulary?.effects.light;
  const set = (p: "--logo" | "--logo-on-primary" | "--ornament") => !!fx && fx[p] !== "none";
  const mark = set("--logo-on-primary")
    ? `<div class="mark on-primary" role="img" aria-label="${escapeAttr(`${name} sample logo`)}"></div>`
    : set("--logo")
      ? `<div class="mark" role="img" aria-label="${escapeAttr(`${name} sample logo`)}"></div>`
      : "";
  const s = c.specimen;
  const lead = purpose ?? c.description;
  // A calm design is met on its paper, its own logo there; a livelier one on its band.
  const paper = c.facets?.energy === "calm";
  const opening = paper
    ? set("--logo")
      ? `<div class="mark on-paper" role="img" aria-label="${escapeAttr(`${name} sample logo`)}"></div>`
      : ""
    : mark;
  return [
    `<section id="design-specimen" class="specimen">`,
    `<div class="hero${paper ? " paper" : ""}"><div>${opening}<h1>${escapeText(name)}</h1>${lead ? `<p class="lead">${escapeText(lead)}</p>` : ""}</div>`,
    `<div class="card"><p class="label">${escapeText(s.figureLabel)}</p><p class="figure">${escapeText(s.figure)}</p><p>${escapeText(s.tagline)}</p></div></div>`,
    problems ? `<p class="problems" role="note"><a href="#checks">This design has ${problems} ${problems === 1 ? "problem" : "problems"} to fix before it can be applied.</a> The details are below.</p>` : "",
    `</section>`,
  ].join("");
}

/** Seven documents worn in the design, each saying the design's own words. */
function inUse(s: Specimen, name: string): string {
  const items = s.items.map((i) => `<tr><td>${escapeText(i.label)}</td><td>${escapeText(i.amount)}</td></tr>`).join("");
  const rows = s.items.map((i) => `<div class="row"><span>${escapeText(i.label)}</span><span class="amount">${escapeText(i.amount)}</span></div>`).join("");
  const logo = `<span class="logo-chip" role="img" aria-label="${escapeAttr(`${s.business} sample logo`)}"></span>`;
  const use = (id: string, caption: string, body: string) => `<figure id="in-use-${id}" class="use use-${id}"><div class="frame">${body}</div><figcaption>${escapeText(caption)}</figcaption></figure>`;
  return [
    `<section id="in-use"><h2>See it in use</h2><p class="intro">Documents worn in ${escapeText(name)}, as your readers will see them. Every one takes its colours, type and depth from the design, so a document made in it looks like these.</p><div class="uses">`,
    use("landing", "A landing page", `<div class="landing"><p class="brand">${logo}${escapeText(s.business)}</p><p class="big">${escapeText(s.headline)}</p><p>${escapeText(s.tagline)}</p><span class="button">${escapeText(s.cta)}</span></div>`),
    use("social", "A social post, 4:5", `<div class="social"><span class="logo-chip" role="img" aria-label="${escapeAttr(`${s.business} sample logo`)}"></span><p class="big">${escapeText(s.headline)}</p><p class="small">${escapeText(s.business)}</p></div>`),
    use("slide", "A slide, 16:9", `<div class="slide"><div><p class="num">02</p><p class="big">${escapeText(s.headline)}</p></div><div class="stat"><p class="figure">${escapeText(s.figure)}</p><p>${escapeText(s.figureLabel)}</p></div></div>`),
    use("phone", "A phone screen", `<div class="phone"><div class="bar"><span class="logo-small" role="img" aria-label="${escapeAttr(`${s.business} sample logo`)}"></span>${escapeText(s.business)}</div><div class="due"><span>${escapeText(s.figureLabel)}</span><strong>${escapeText(s.total)}</strong></div>${s.items.map((i) => `<div class="item"><span>${escapeText(i.label)}</span><span>${escapeText(i.amount)}</span></div>`).join("")}<span class="button solid">${escapeText(s.cta)}</span></div>`),
    use("page", "A printed page", `<div class="sheet"><div class="letterhead"><span class="logo-small" role="img" aria-label="${escapeAttr(`${s.business} sample logo`)}"></span><span>${escapeText(s.business)}</span></div><p class="h">${escapeText(s.headline)}</p><p>${escapeText(s.paragraph)}</p><blockquote>${escapeText(s.quote)}</blockquote><table>${items}<tr><td><strong>Total</strong></td><td><strong>${escapeText(s.total)}</strong></td></tr></table><div class="foot"><span>${escapeText(s.business)}</span><span>1 / 1</span></div></div>`),
    use("invoice", "An invoice", `<div class="invoice"><p class="meta">Invoice · ${escapeText(s.figureLabel)}</p>${rows}<div class="row total"><span>Total</span><span class="amount">${escapeText(s.total)}</span></div></div>`),
    use("newsletter", "A newsletter", `<div class="newsletter"><div class="masthead"><p class="title">${escapeText(s.business)}</p><span class="issue">Issue 12</span></div><p class="big">${escapeText(s.headline)}</p><p>${escapeText(s.paragraph)}</p></div>`),
    `</div></section>`,
  ].join("");
}

/** The colours, type and voice in plain words: no codes, no values. */
/** A system stack's first family, as a person would call it, and the stack it is drawn in. */
const SYSTEM_SANS = { name: "Your device's own sans-serif", css: "ui-sans-serif, system-ui, sans-serif" };
const SYSTEM_SERIF = { name: "Your device's own serif", css: "ui-serif, Georgia, serif" };
const SYSTEM_MONO = { name: "Your device's own monospace", css: "ui-monospace, monospace" };
const SYSTEM_FACES: Record<string, { name: string; css: string }> = {
  "ui-sans-serif": SYSTEM_SANS, "system-ui": SYSTEM_SANS, "-apple-system": SYSTEM_SANS, "sans-serif": SYSTEM_SANS,
  "ui-serif": SYSTEM_SERIF, serif: SYSTEM_SERIF,
  "ui-monospace": SYSTEM_MONO, monospace: SYSTEM_MONO,
};
const GENERIC_CSS = { serif: "serif", sans: "sans-serif", mono: "monospace", display: "sans-serif" } as const;

function plainWords(c: CompiledDesign): string {
  const v = c.vocabulary;
  const s = c.specimen;
  const out: string[] = [];
  if (v) {
    out.push(`<section id="colours-plain"><h2>Colours</h2><ul class="chips">${PLAIN_COLOURS.map(([role, label, what]) => `<li><span class="dot" style="background:var(--color-${role})"></span>${escapeText(label)}<span class="what">${escapeText(what)}</span></li>`).join("")}</ul></section>`);
    // The face as the DESIGN.md names it, not the custom property the vocabulary routes it through;
    // a system stack by what a person would call it, drawn in that stack, and a named face with its kind as the fallback.
    const fam = (...roles: string[]): { name: string; css: string } | null => {
      for (const role of roles) {
        const stack = c.system?.typography.get(role)?.fontFamily ?? "";
        const first = stack.split(",")[0]?.replace(/["']/g, "").trim();
        if (!first) continue;
        const system = SYSTEM_FACES[first.toLowerCase()];
        if (system) return system;
        return { name: first.replace(/^Bikeshed\s+/, ""), css: `'${first}', ${GENERIC_CSS[typeKind(stack)]}` };
      }
      return null;
    };
    const faces = [fam("display-lg", "headline-lg", "display-md"), fam("body-md", "body-lg")].filter((f): f is { name: string; css: string } => !!f);
    const unique = faces.filter((f, i) => faces.findIndex((g) => g.name === f.name) === i);
    out.push(`<section id="type-plain"><h2>Type</h2>${unique.length ? `<ul class="faces">${unique.map((f, i) => `<li><span class="meta">${i === 0 ? "Headings" : "Text"}</span><p class="face" style="font-family:${escapeAttr(f.css)}">${escapeText(f.name)}</p></li>`).join("")}</ul>` : ""}<div class="typeset"><p class="display">${escapeText(s.headline)}</p><p class="headline">${escapeText(s.tagline)}</p><p class="body">${escapeText(s.paragraph)}</p><p class="small">${escapeText(`${s.figureLabel} · ${s.total}`)}</p></div></section>`);
  }
  const voice = c.voice?.settings;
  if (voice && (voice.reference || voice.traits.length)) {
    out.push(`<section id="voice-plain"><h2>How it sounds</h2>${voice.reference ? `<p class="lead">${escapeText(voice.reference)}</p>` : ""}${voice.traits.length ? `<ul class="traits">${voice.traits.map((t) => `<li>${escapeText(t.trait)}${t.butNot ? `, but not ${escapeText(t.butNot)}` : ""}</li>`).join("")}</ul>` : ""}</section>`);
  }
  return out.join("");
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

/** Everything a designer or developer inspects, folded away: checks, tokens, scales, effects, components, guidelines, the full voice. */
function technical(c: CompiledDesign, input: PreviewInput, contrast: Contrast): string {
  const v = c.vocabulary;
  const derived = new Set(v?.derived ?? []);
  const fileSet = new Set(input.files);
  const out: string[] = [];
  const logos = logoFiles(input.files).slice(0, 6);
  const counts = c.system
    ? [`${c.system.colors.size} colours`, `${c.system.typography.size} type styles`, `${c.system.components.size} components`].join(" · ")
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
    out.push(`<section id="colours"><h2>Colour tokens</h2><h3>Light</h3>${swatches(v.colors.light, derived, "light")}`);
    if (v.colors.dark) out.push(`<h3>Dark</h3>${swatches(v.colors.dark, derived, "dark")}`);
    out.push(`<h3>Contrast</h3>${contrastTable(c, contrast)}`);
    const own = [...(c.system?.colors ?? new Map()).entries()];
    if (own.length) {
      out.push(`<h3>Every colour token</h3><table><tr><th>Token</th><th>Value</th></tr>${own
        .map(([k, col]) => `<tr><td><code>colors.${escapeText(k)}</code></td><td><span class="pair" style="background:${color(col.hex.slice(0, 7))}">&#8195;</span> ${escapeText(col.hex)}</td></tr>`)
        .join("")}</table>`);
    }
    out.push(`</section>`);

    out.push(`<section id="typography"><h2>Type roles</h2>`);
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

  return `<details id="details" class="technical"><summary>For designers and developers<span class="meta">Checks, every token and its value, contrast, the scales, effects, components, guidelines and the full voice</span></summary>${out.join("\n")}</details>`;
}

export function renderDesignPreview(input: PreviewInput): string {
  const { compiled: c } = input;
  const contrast = input.contrast ?? wcagContrast;
  const name = c.name || "Untitled design";
  const purpose = labelled(input.source, "Purpose");
  const problems = c.findings.filter((f) => f.severity === "error").length;
  const body = [
    `<div class="schemes" role="radiogroup" aria-label="Show the design in"><label for="scheme-auto">As your system</label><label for="scheme-light">Light</label><label for="scheme-dark">Dark</label></div>`,
    hero(c, name, purpose, problems),
    inUse(c.specimen, name),
    plainWords(c),
    technical(c, input, contrast),
  ];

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
<style id="${SCHEME_STYLE_ID}">
${schemeStyle(c)}
</style>
</head>
<body>
<input class="scheme-input" type="radio" name="bshd-scheme" id="scheme-auto" checked aria-label="Show the design as your system shows it">
<input class="scheme-input" type="radio" name="bshd-scheme" id="scheme-light" aria-label="Show the design in light">
<input class="scheme-input" type="radio" name="bshd-scheme" id="scheme-dark" aria-label="Show the design in dark">
<main>
${body.join("\n")}
</main>
</body>
</html>
`;
}
