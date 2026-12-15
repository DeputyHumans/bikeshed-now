// SPDX-License-Identifier: Apache-2.0
// A design's own page: the author's poster where there is one, its poster and plain words, the design worn in six kinds of work, and its tokens and checks, each behind a tab, script-free (SPEC §25).

import { typeKind } from "./facets";
import { escapeAttr, escapeText } from "../html";
import { renderMarkdownFragment } from "../markdown/render";
import { COLOR_ROLES, type ColorRole, EFFECT_DEFAULTS, EFFECT_PROPERTIES, mix, resolved, SPACES, RADII, SWATCH_ROLES, TYPE_ROLES, wcagContrast, type Contrast } from "./vocabulary";
import { GRAPHICS_DIR, logoFiles } from "./graphics";
import { POSTER_SOURCE } from "./poster";
import { splitFrontMatter } from "./voice";
import { dashboardScene, documentsScene, emailScene, landingScene, mobileScene, SCENES_CSS, SCENES_NARROW_CSS, type SceneContext, socialPost, socialScene, tip } from "./preview-scenes";
import type { CompiledDesign } from "./compile";
import type { ResolvedValue } from "./types";

/**
 * Everyone who opens a design sees this page, never the raw DESIGN.md. Most
 * of them want to know what their work would look like in it, not what its
 * tokens are called, so the page is a slim header (the logo, the name, and a
 * Light and Dark switch), a row of tabs, and one panel per tab: an overview,
 * which opens on a poster of the design (its cover) and then its colours,
 * type and voice in plain words; a landing page, a dashboard, a phone app,
 * posts and ads, an email and printed documents, each made in the design
 * (preview-scenes.ts); and, last, everything a designer or developer
 * inspects: checks, every token and its value, contrast, the scales, effects,
 * components, the guidelines and the full voice. Only that last tab names a
 * code or a value.
 *
 * It is written by Bikeshed from the compiled design, styled only through the
 * vocabulary so it renders in the design it describes, and it runs nothing:
 * the tabs, like the Light and Dark switch, are radio buttons and CSS, and the
 * author's prose is rendered with raw HTML shown as text. Everything a reader
 * can press answers a pointer and the keyboard (hover, press, focus), cards
 * lift, rows mark the one pointed at, and tooltips name what an icon, a bar or
 * a colour is. Its panels and sections carry ids, so a comment anchors to the
 * part it is about.
 *
 * A design that brings a poster of its own (poster.ts) opens on it instead:
 * one more tab, first and chosen, holding the author's page in a frame, which
 * is then the cover. The frame carries no `sandbox` of its own on purpose, so
 * its scripts are governed as this page's would be: it inherits the reading
 * frame's sandbox, its response is locked like any other, and a relative
 * address inherits the `!run` variant a trusted reader is given (SPEC §6c).
 * This page still runs nothing, and without a poster it is the same bytes.
 */

export const PREVIEW_STYLE_ID = "bshd-design-preview";
export const SCHEME_STYLE_ID = "bshd-design-schemes";
export const STATE_STYLE_ID = "bshd-design-states";

/** The page's tabs, in order: each a radio button `show-<id>` and a panel `<id>`. */
export const TABS = [
  ["overview", "Overview"],
  ["landing", "Landing page"],
  ["dashboard", "Dashboard"],
  ["mobile", "Mobile app"],
  ["social", "Social"],
  ["email", "Email"],
  ["documents", "Documents"],
  ["specs", "Tokens & specs"],
] as const;

/** The tab a design's own poster adds before the others. */
export const POSTER_TAB = ["poster", "Poster"] as const;
type Tab = (typeof TABS)[number] | typeof POSTER_TAB;
const tabsOf = (own: boolean): readonly Tab[] => (own ? [POSTER_TAB, ...TABS] : TABS);

/** The first screen is the cover, 1280 by 720: the header and the tabs over the whole poster. */
const HEADER_PX = 60;
const TABS_PX = 48;
const POSTER_PX = 720 - HEADER_PX - TABS_PX;

/**
 * Every kind of thing a reader can press, by the ink it is written in and the
 * ground it sits on, which is what its state layer is checked against. Each
 * selector picks out one kind only, so a correction for one kind never
 * reaches another (stateStyle). `others` are inks that also sit on the
 * ground a layer changes: a row's muted words, its links and its errors.
 * `strong` is the ink a quiet control may take when pointed at, where no
 * layer under its own would leave it AA.
 */
export const KINDS: Record<string, { ink: ColorRole; ground: ColorRole; others?: ColorRole[]; strong?: ColorRole; sel: string }> = {
  solid: { ink: "on-primary", ground: "primary", sel: ".btn.solid:not(.on-band *)" },
  bandSolid: { ink: "band", ground: "on-band", sel: ".on-band .btn.solid, .pill" },
  band: { ink: "on-band", ground: "band", sel: ".on-band :is(.btn.ghost, .lnk)" },
  link: { ink: "primary", ground: "surface", sel: ":is(.btn.ghost, .lnk:not(.quiet)):not(.on-band *, .toast *), .tab:has(:checked), .nav-item[aria-current], .ptab[aria-current]" },
  muted: {
    ink: "on-surface-variant",
    ground: "surface",
    strong: "on-surface",
    sel: '.tab:not(:has(:checked)), .lnk.quiet, .nav-item:not([aria-current]), .ptab:not([aria-current]), .icon-btn, .help-mark, th:not([aria-sort]) .sort, .fchip[aria-pressed="false"], .seg[aria-pressed="false"], #scheme-auto:not(:checked) ~ main [for="scheme-auto"], #scheme-light:not(:checked) ~ main [for="scheme-light"], #scheme-dark:not(:checked) ~ main [for="scheme-dark"]',
  },
  inverse: { ink: "surface", ground: "on-surface", sel: '.toast .lnk, .seg[aria-pressed="true"], #scheme-auto:checked ~ main [for="scheme-auto"], #scheme-light:checked ~ main [for="scheme-light"], #scheme-dark:checked ~ main [for="scheme-dark"]' },
  second: { ink: "on-secondary", ground: "secondary", sel: '.hero .chip, .fchip[aria-pressed="true"]' },
  plain: { ink: "on-surface", ground: "surface", others: ["on-surface-variant", "primary", "error"], sel: ".kpi, .p-row, .data tbody tr, th[aria-sort] .sort" },
  error: { ink: "error", ground: "surface", sel: ".problems" },
};

/** Everything with a state layer, a press and a ring. */
const PRESSABLE = Object.values(KINDS).map((k) => k.sel).join(", ");
/** Cards, which lift on the design's shadow scale when pointed at. */
const CARDS = ".kpi, .p-row";
/** What else takes keyboard focus: a chart's bars, the poster's colours, and the settings' fields. */
const FOCUSABLE = `${PRESSABLE}, .plot .bar, .palette .sw, .field input, .field select, .check input, [role="switch"]`;

/** How much of a layer a pointed-at control wears, and a pressed one. */
export const HOVER = 0.08;
export const PRESS = 0.12;
/** How far over AA a layer must leave every word: rendered, a layer is rounded to whole levels, and 4.50 on paper came out 4.49. */
const AA_MARGIN = 0.1;
const layer = (of: string, t: number) => `linear-gradient(color-mix(in oklab, ${of} ${Math.round(t * 100)}%, transparent) 0 0)`;

/** The name's sizes on the poster, largest first: about a sixth of its height at most. Each is `.hero.fit-N h1`, and at most a sixth of the words' column. */
export const NAME_SIZES = [104, 94, 84, 74, 66, 58, 52];
const nameSize = (px: number) => `min(${px}px, ${Math.round((px / 6) * 100) / 100}cqi)`;
const fitCss = NAME_SIZES.slice(1).map((px, i) => `.hero.fit-${i + 2} h1 { font-size: ${nameSize(px)}; }`).join("\n");

const panelsCss = (tabs: readonly Tab[]) => [
  `.panel { display: none; }`,
  `${tabs.map(([id]) => `main:has(#show-${id}:checked) #${id}`).join(", ")} { display: block; }`,
  `@supports not selector(:has(*)) { #${tabs[0][0]} { display: block; } }`,
].join("\n");

/** The author's poster fills the screen under the tabs, 612 of the cover's 720 pixels, and scrolls inside itself. */
const POSTER_FRAME_CSS = `#poster iframe { display: block; width: 100%; height: calc(100vh - ${HEADER_PX + TABS_PX}px); min-height: 420px; border: 0; }
@media print { #poster { break-before: auto !important; } #overview { break-before: page !important; } #poster iframe { height: ${POSTER_PX}px; } }`;

/** The HTML sheets a DESIGN.md names with an `@`-reference, of those the design has. */
const sheetsOf = (c: CompiledDesign, files: readonly string[]): string[] =>
  [...new Set((c.system?.externalReferences ?? []).map((r) => r.path).filter((p) => /\.html?$/i.test(p) && files.includes(p)))];

/** A component's own sheet, under the path to take it from: tall enough for a menu to open in it. */
const SHEET_CSS = `.component.component-sheet { display: block; margin: 24px 0 0; }
.component-sheet figcaption { margin: 0 0 8px; }
.component.component-sheet iframe { display: block; height: 520px; }`;

/** The page's stylesheet. Its comments are for whoever changes it here, so the page is served without them. */
const previewCss = (own: boolean, sheets: boolean) => `
* { box-sizing: border-box; }
html { -webkit-text-size-adjust: 100%; }
body { margin: 0; background: var(--color-surface); color: var(--color-on-surface); font: var(--type-body-md); }
main { display: block; background: var(--color-surface); color: var(--color-on-surface); }
h1 { font: var(--type-display-sm); letter-spacing: var(--tracking-display-sm); margin: 0 0 8px; }
h2 { font: var(--type-headline-md); letter-spacing: var(--tracking-headline-md); margin: 56px 0 8px; }
h3 { font: var(--type-title-lg); margin: 32px 0 12px; }
h4 { font: var(--type-title-md); margin: 0; }
p, ul, ol { margin: 0 0 1em; }
code { font-family: var(--font-mono); font-size: 0.9em; }
button { margin: 0; padding: 0; border: 0; background-color: transparent; color: inherit; font: inherit; text-align: inherit; cursor: pointer; -webkit-tap-highlight-color: transparent; }
.lead { font: var(--type-body-lg); color: var(--color-on-surface-variant); max-width: 44rem; }
.intro { color: var(--color-on-surface-variant); max-width: 44rem; margin: 0; }
.meta { font: var(--type-label-md); color: var(--color-on-surface-variant); }
.sr { position: absolute; width: 1px; height: 1px; margin: -1px; padding: 0; border: 0; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
/* The switch's and the tabs' radio buttons are clipped, never transparent: a cover's capture shows whatever is merely transparent. */
.scheme-input, .tab-input { position: absolute; top: 0; left: 0; width: 1px; height: 1px; margin: 0; padding: 0; border: 0; overflow: hidden; clip-path: inset(50%); white-space: nowrap; -webkit-appearance: none; appearance: none; pointer-events: none; }
.top { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 20px; min-height: ${HEADER_PX}px; padding: 8px max(24px, calc(50% - 600px)); }
.brand { display: flex; align-items: center; gap: 10px; min-width: 0; margin: 0 auto 0 0; font: var(--type-title-md); }
.brand span { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.brand .logo-small { width: 28px; height: 28px; }
#scheme-dark:checked ~ main .brand .logo-small { background-image: var(--logo-dark); }
@media (prefers-color-scheme: dark) { #scheme-auto:checked ~ main .brand .logo-small { background-image: var(--logo-dark); } }
.problems { display: flex; align-items: center; min-height: 44px; padding: 4px 12px; max-width: 100%; border-radius: var(--radius-sm); box-shadow: inset 3px 0 0 var(--color-error); color: var(--color-error); font: var(--type-label-lg); cursor: pointer; }
.schemes { display: flex; gap: 4px; margin: 0; font: var(--type-label-md); }
.schemes label { display: inline-flex; align-items: center; min-height: 44px; padding: 0 14px; border-radius: var(--radius-full); box-shadow: inset 0 0 0 1px var(--color-outline); cursor: pointer; color: var(--color-on-surface-variant); white-space: nowrap; }
#scheme-auto:checked ~ main .schemes label[for="scheme-auto"],
#scheme-light:checked ~ main .schemes label[for="scheme-light"],
#scheme-dark:checked ~ main .schemes label[for="scheme-dark"] { background-color: var(--color-on-surface); color: var(--color-surface); box-shadow: none; }
#scheme-auto:focus-visible ~ main .schemes label[for="scheme-auto"],
#scheme-light:focus-visible ~ main .schemes label[for="scheme-light"],
#scheme-dark:focus-visible ~ main .schemes label[for="scheme-dark"] { outline: 2px solid var(--color-primary); outline-offset: 2px; }
/* The tabs are radio buttons, one group, so the arrow keys move along them; on a narrow screen the row scrolls inside itself. */
.tabs { display: flex; gap: 2px; min-height: ${TABS_PX}px; padding: 0 max(24px, calc(50% - 600px)); overflow-x: auto; overscroll-behavior-x: contain; scrollbar-width: thin; box-shadow: inset 0 -1px 0 var(--color-outline); }
.tab { position: relative; display: inline-flex; align-items: center; flex: none; min-height: ${TABS_PX}px; padding: 0 14px; border-radius: var(--radius-sm) var(--radius-sm) 0 0; font: var(--type-label-lg); color: var(--color-on-surface-variant); white-space: nowrap; cursor: pointer; }
.tab:has(:checked) { color: var(--color-primary); box-shadow: inset 0 -3px 0 currentColor; }
.tab:has(:focus-visible) { outline: 2px solid var(--color-primary); outline-offset: -4px; }
${panelsCss(tabsOf(own))}${own ? `\n${POSTER_FRAME_CSS}` : ""}${sheets ? `\n${SHEET_CSS}` : ""}
.panel-head { max-width: 75rem; margin: 0 auto; padding: 36px 24px 28px; }
.panel-head h2 { margin: 0 0 6px; }
.contents { margin: 12px 0 0; font: var(--type-label-md); color: var(--color-on-surface-variant); }
.specimen { margin: 0; }
/* The poster: the rest of the first screen, edge to edge, so 1280 by 720 holds the header, the tabs and all of it. */
.hero { position: relative; isolation: isolate; overflow: hidden; min-height: ${POSTER_PX}px; display: grid; grid-template-columns: minmax(0, 23fr) minmax(0, 20fr); gap: 24px 48px; align-items: center; padding: 32px max(56px, calc(50% - 584px)); color: var(--color-on-band); background-color: var(--color-band); background-image: var(--gradient-brand); background-size: cover; animation: var(--motion-enter); }
.hero::before { content: ""; position: absolute; inset: 0; z-index: -1; background-image: var(--pattern); background-position: right top; animation: var(--motion-ambient); pointer-events: none; -webkit-mask-image: linear-gradient(100deg, transparent 0 38%, black 72%); mask-image: linear-gradient(100deg, transparent 0 38%, black 72%); }
/* A quiet design opens on its paper, with its rule and ornament, not on a slab of colour. */
.hero.paper { color: var(--color-on-surface); background: var(--color-surface); background-image: none; border-bottom: var(--rule-weight) var(--rule-style) var(--color-outline); }
.hero.paper h1 { color: var(--color-primary); }
#scheme-dark:checked ~ main .hero:not(.paper) { box-shadow: inset 0 0 0 1px color-mix(in oklab, var(--color-on-band) 18%, transparent); }
@media (prefers-color-scheme: dark) { #scheme-auto:checked ~ main .hero:not(.paper) { box-shadow: inset 0 0 0 1px color-mix(in oklab, var(--color-on-band) 18%, transparent); } }
.hero .words { container-type: inline-size; display: flex; flex-direction: column; align-items: flex-start; min-width: 0; }
.hero h1::after { content: ""; display: block; width: min(300px, 70%); height: 20px; margin-top: 14px; background: var(--ornament) left center / contain no-repeat; }
@container style(--ornament: none) { .hero h1::after { display: none; } }
@container style(--ornament: none) { .hero.paper h1::after { display: block; height: 0; border-bottom: var(--rule-weight) var(--rule-style) var(--color-primary); } }
.hero h1 { font: var(--type-display-lg); font-size: ${nameSize(NAME_SIZES[0])}; line-height: 1; letter-spacing: var(--tracking-display-lg); text-transform: var(--display-case); margin: 0; overflow-wrap: anywhere; }
/* A name is set as large as its longest word lets it, so a short one is a sixth of the poster and a long one still fits its column. */
${fitCss}
.hero .lead { font: var(--type-body-lg); font-size: clamp(17px, 3.6cqi, 22px); line-height: 1.35; max-width: 32em; margin: 18px 0 0; color: inherit; display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 2; line-clamp: 2; overflow: hidden; }
/* A longer opening steps down a size, so two lines hold it in a wide face as well as a narrow one. */
.hero .lead.long { font-size: clamp(16px, 2.9cqi, 18px); }
.hero .actions { margin: 24px 0 0; }
.hero .chip { display: inline-flex; align-items: center; min-height: 32px; padding: 4px 14px; border-radius: var(--radius-full); font: var(--type-label-md); background-color: var(--color-secondary); color: var(--color-on-secondary); }
/* Five of its colours, each naming itself in a tooltip under the strip, where the poster has nothing. */
.palette { display: flex; width: min(100%, 380px); height: 26px; margin: 26px 0 0; border-radius: var(--radius-sm); box-shadow: 0 0 0 1px color-mix(in oklab, currentColor 30%, transparent); }
.palette .sw { position: relative; flex: 1; cursor: default; }
.palette .sw:first-child { border-radius: var(--radius-sm) 0 0 var(--radius-sm); }
.palette .sw:last-child { border-radius: 0 var(--radius-sm) var(--radius-sm) 0; }
.palette .sw:is(:hover, :focus-visible) { z-index: 2; }
.showcase { position: relative; aspect-ratio: 26 / 27; min-width: 0; max-height: ${POSTER_PX - 64}px; }
.showcase .frame { position: absolute; overflow: hidden; box-shadow: var(--shadow-3); }
.showcase .shot-slide { left: 0; bottom: 2%; width: 86%; }
.showcase .shot-post { right: 0; top: 2%; width: 50%; outline: 6px solid var(--color-surface); }
/* The poster's post has no byline, so its headline keeps the middle a full-size post gives it, clear of the art a design keeps for a post's foot. */
.showcase .social .big { margin: auto 0; }
.showcase .slide { display: grid; grid-template-columns: 3fr 2fr; align-items: stretch; gap: 6%; padding: 6% 7%; }
.showcase .slide > div:first-child { align-self: start; }
.showcase .slide .num { font-size: 1.7cqw; margin: 0 0 8px; }
.showcase .slide .big { font-size: 5cqw; }
.showcase .slide .card { align-self: end; padding: 3.4cqw; border-radius: var(--radius-md); }
.showcase .slide .card .label { font-size: 2cqw; margin: 0 0 1cqw; }
.showcase .slide .card .figure { font-size: 5.4cqw; margin: 0; }
.mark { width: 64px; height: 64px; margin: 0 0 20px; border-radius: var(--radius-md); background: var(--logo) center / 64% no-repeat var(--color-surface); box-shadow: var(--shadow-1); }
.mark.on-primary { width: 150px; border-radius: 0; background: var(--logo-on-primary) left center / contain no-repeat; box-shadow: none; }
.mark.on-paper { width: 150px; border-radius: 0; background: var(--logo) left center / contain no-repeat; box-shadow: none; }
#scheme-dark:checked ~ main .mark.on-paper { background-image: var(--logo-dark, var(--logo)); }
@media (prefers-color-scheme: dark) { #scheme-auto:checked ~ main .mark.on-paper { background-image: var(--logo-dark, var(--logo)); } }
.card { padding: 24px; border-radius: var(--radius-lg); color: var(--color-on-surface); background: var(--surface-raised); background-clip: padding-box; border: var(--rule-weight) var(--rule-style) var(--color-outline); box-shadow: var(--shadow-2); -webkit-backdrop-filter: var(--backdrop); backdrop-filter: var(--backdrop); animation: var(--motion-enter); }
.card .label { font: var(--type-label-md); letter-spacing: var(--tracking-label-md); color: var(--color-on-surface-variant); margin: 0 0 8px; }
.card .figure { display: inline-block; margin: 0 0 12px; font: var(--type-display-sm); color: var(--color-primary); text-shadow: var(--glow); font-variant-numeric: lining-nums proportional-nums; }
/* A glow lights the figure's own letters, as a template's does, never a pill round it; and one edge to a card, never a border and a ring. */
@container not style(--shadow-2: none) { .card { border-color: transparent; } }
.card p { margin: 0; }
.hero .lead::first-letter { -webkit-initial-letter: var(--initial-letter); initial-letter: var(--initial-letter); }
/* A drop cap spans two lines, so the clamped lede keeps two lines' room and never cuts the capital off (D-64). */
@container not style(--initial-letter: normal) { .hero .lead { min-height: 2.7em; } .hero .lead::first-letter { margin-inline-end: 0.08em; font-family: var(--font-display-lg); } .hero.paper .lead::first-letter { color: var(--color-primary); } }
.btn { display: inline-flex; align-items: center; justify-content: center; gap: 8px; min-height: 44px; padding: 10px 20px; border-radius: var(--radius-md); font: var(--type-label-lg); text-align: center; }
.btn.solid { background-color: var(--color-primary); color: var(--color-on-primary); }
.btn.ghost { color: var(--color-primary); box-shadow: inset 0 0 0 2px currentColor; }
.on-band .btn.solid { background-color: var(--color-on-band); color: var(--color-band); }
.on-band .btn.ghost { color: var(--color-on-band); }
.lnk { display: inline-flex; align-items: center; min-height: 32px; padding: 4px 6px; border-radius: var(--radius-sm); color: var(--color-primary); text-decoration: underline; text-underline-offset: 3px; }
.lnk.quiet { color: var(--color-on-surface-variant); text-decoration: none; }
.on-band .lnk { color: var(--color-on-band); }
.overview-words { max-width: 75rem; margin: 0 auto; padding: 8px 24px 96px; }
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
.specs { max-width: 75rem; margin: 0 auto; padding: 0 24px 96px; }
.specs > section > h2 { margin-top: 48px; padding-top: 20px; border-top: 1px solid var(--color-outline); }
.specs > section:first-of-type > h2 { margin-top: 8px; }
.logos { display: flex; flex-wrap: wrap; gap: 16px; align-items: center; }
.logos img { max-height: 48px; max-width: 160px; }
.grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(168px, 1fr)); gap: 12px; }
.swatch { border: 1px solid var(--color-outline); border-radius: var(--radius-md); overflow: hidden; font: var(--type-label-md); }
/* "Aa" is set large: a role with no ink of its own takes the page's ink or paper, and on a middle tone neither reaches 4.5:1, but both reach 3:1. */
.swatch .chip { height: 64px; display: flex; align-items: flex-end; padding: 6px 10px; font: var(--type-headline-sm); font-size: 24px; line-height: 1; }
.swatch .name { padding: 8px 10px 0; }
.swatch .value { padding: 0 10px 10px; color: var(--color-on-surface-variant); font-family: var(--font-mono); }
.derived { font: var(--type-label-sm); color: var(--color-on-surface-variant); }
.specs table { border-collapse: collapse; width: 100%; margin: 0 0 1em; font: var(--type-body-sm); }
.specs th, .specs td { text-align: left; padding: 8px 10px; border-bottom: 1px solid var(--color-outline); vertical-align: top; }
.specs th { font: var(--type-label-md); color: var(--color-on-surface-variant); }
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
.component .sample { display: inline-flex; align-items: center; justify-content: center; gap: 8px; min-height: 40px; min-width: 6rem; padding: 8px 16px; border: 1px dashed var(--color-outline); overflow-wrap: anywhere; }
.component .ink { width: 14px; height: 14px; flex: none; border-radius: var(--radius-full); box-shadow: 0 0 0 1px var(--color-outline); }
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
.prose table th { background: var(--color-surface-variant); }
.prose pre { padding: 12px 14px; border-radius: var(--radius-md); background: var(--color-surface-variant); overflow-x: auto; }
${SCENES_CSS}
/* Running words never end on one short word alone (D-23); a headline's own rule below balances it instead. */
p, li, dd, blockquote, figcaption { text-wrap: pretty; }
/* A headline evens its lines without adding one, so none ends on a word alone, whatever the face. */
.hero h1, .site-hero .big, .site-quote p, .social .big, .story .big, .link-art .big, .ad-square .big, .mail-band .big, .slide .big, .typeset .display, .typeset .headline, .prose h2 { text-wrap: balance; }
/* States. A layer of the control's own ink lies over its ground, a little when pointed at and more when pressed, which also presses it in by a pixel; a design whose ink would read under AA through it has the layer turned the other way, in its states' style. */
:where(${PRESSABLE}):hover { background-image: ${layer("currentColor", HOVER)}; }
:where(${PRESSABLE}):active { background-image: ${layer("currentColor", PRESS)}; transform: translateY(1px); }
:where(${PRESSABLE}, .palette .sw, .field input, .field select, [role="switch"]) { transition: transform var(--duration-fast) var(--ease-standard), box-shadow var(--duration-fast) var(--ease-standard), border-color var(--duration-fast) var(--ease-standard), outline-offset var(--duration-fast) var(--ease-standard); }
/* A card lifts on the design's shadow scale; a row is marked at its start. */
:where(${CARDS}):hover { transform: translateY(-2px); box-shadow: var(--shadow-2); border-color: var(--color-on-surface-variant); }
:where(${CARDS}):active { transform: translateY(1px); box-shadow: var(--shadow-1); }
.data tbody tr:is(:hover, :focus-visible) > th { box-shadow: inset 3px 0 0 var(--color-primary); }
.palette .sw:hover { transform: translateY(-2px); }
.field :is(input, select):hover { border-color: var(--color-on-surface); }
.field [aria-invalid="true"]:hover { border-color: var(--color-error); }
.check:hover input, .switch-row:hover [role="switch"] { box-shadow: 0 0 0 8px color-mix(in oklab, var(--color-on-surface) ${Math.round(HOVER * 100)}%, transparent); }
.check:active input, .switch-row:active [role="switch"] { box-shadow: 0 0 0 8px color-mix(in oklab, var(--color-on-surface) ${Math.round(PRESS * 100)}%, transparent); transform: translateY(1px); }
/* A keyboard's focus is a ring, in the ink of the ground around the control: the accent on paper, the band's ink on the band, the paper on the page's ink. */
:where(${FOCUSABLE}):focus-visible { outline: 2px solid var(--color-primary); outline-offset: 2px; }
.data tbody tr:focus-visible { outline-offset: -2px; }
/* The help mark's target is wider than its circle, so its ring is drawn round the circle, clear of the label beside it. */
.help-mark:focus-visible { outline: none; }
.help-mark:focus-visible::after { outline: 2px solid var(--color-primary); outline-offset: 2px; }
.on-band :focus-visible, .story :focus-visible { outline-color: var(--color-on-band); }
.toast :focus-visible { outline-color: var(--color-surface); }
.search:has(input:focus-visible) { outline: 2px solid var(--color-primary); outline-offset: 2px; }
.palette .sw:focus-visible { outline-color: currentColor; box-shadow: 0 0 0 2px var(--color-band); }
.hero.paper .palette .sw:focus-visible { box-shadow: 0 0 0 2px var(--color-surface); }
/* A tooltip is the page's ink as its ground and its paper as its words, on the design's radius and shadow, in its small label type, with an arrow. It shows on hover and on keyboard focus, each where it covers nothing, and the pointer can move onto it. */
.tip { display: none; position: absolute; z-index: 3; width: max-content; max-width: 18rem; padding: 6px 10px; border-radius: var(--radius-sm); background-color: var(--color-on-surface); color: var(--color-surface); box-shadow: var(--shadow-2); font: var(--type-label-sm); letter-spacing: var(--tracking-label-sm); font-weight: normal; text-transform: none; text-align: left; white-space: normal; cursor: default; }
.tip::before { content: ""; position: absolute; inset: -10px; }
.tip::after { content: ""; position: absolute; z-index: -1; width: 10px; height: 10px; background-color: inherit; transform: rotate(45deg); }
:is(.icon-btn, .help-mark, .palette .sw, .plot .bar):focus-visible > .tip, :is(.icon-btn, .help-mark, .palette .sw):hover > .tip, .plot .col:hover .tip { display: block; }
.icon-btn .tip, .palette .tip { top: calc(100% + 10px); }
.icon-btn .tip { right: 0; }
.icon-btn .tip::after, .palette .tip::after { top: -4px; }
.icon-btn .tip::after { right: 17px; }
.palette .tip { left: 50%; transform: translateX(-50%); }
.palette .tip::after { left: calc(50% - 5px); }
.palette .sw:nth-child(-n + 2) .tip { left: 0; transform: none; }
.palette .sw:nth-child(-n + 2) .tip::after { left: 8%; }
.palette .sw:nth-child(n + 4) .tip { left: auto; right: 0; transform: none; }
.palette .sw:nth-child(n + 4) .tip::after { left: auto; right: 8%; }
.help-mark .tip { left: calc(100% - 4px); top: 50%; transform: translateY(-50%); }
.help-mark .tip::after { left: -4px; top: calc(50% - 5px); }
/* A bar's value shows in the lane kept clear above the tallest bar. */
.plot .tip { top: 0; left: 50%; transform: translateX(-50%); }
.plot .tip::after { bottom: -4px; left: calc(50% - 5px); }
.plot .col:first-child .tip { left: 0; transform: none; }
.plot .col:first-child .tip::after { left: 12px; }
.plot .col:last-child .tip { left: auto; right: 0; transform: none; }
.plot .col:last-child .tip::after { left: auto; right: 12px; }
.plot .col:is(:hover, :has(:focus-visible)) .bar { box-shadow: inset 0 0 0 100vmax color-mix(in oklab, currentColor ${Math.round(HOVER * 100)}%, transparent); }
@media (prefers-reduced-motion: reduce) {
  :where(${PRESSABLE}, .palette .sw, .field input, .field select, .check input, [role="switch"]) { transition: none; }
  :where(${PRESSABLE}, .palette .sw, .check input, [role="switch"]):is(:hover, :active) { transform: none; }
  .check:active input, .switch-row:active [role="switch"] { transform: none; }
}
${SCENES_NARROW_CSS}
@media (max-width: 900px) {
  .hero { grid-template-columns: minmax(0, 1fr); min-height: 0; padding: 40px 40px 48px; }
  .showcase { width: min(100%, 520px); max-height: none; }
  .palette { margin-bottom: 44px; }
}
@media (max-width: 640px) {
  .top, .tabs { padding-left: 16px; padding-right: 16px; }
  .top { padding-top: 8px; padding-bottom: 8px; }
  .problems { order: 3; width: 100%; }
  .panel-head { padding: 28px 16px 20px; }
  .overview-words, .specs { padding-left: 16px; padding-right: 16px; }
  .type-row { grid-template-columns: 1fr; gap: 4px; }
  .axis { grid-template-columns: 1fr 1fr; }
  .axis .track { grid-column: 1 / -1; grid-row: 2; }
  .hero { padding: 32px 20px 40px; }
  .hero::before { -webkit-mask-image: linear-gradient(90deg, transparent 0 45%, black 80%), linear-gradient(180deg, black 0 72px, transparent 120px); mask-image: linear-gradient(90deg, transparent 0 45%, black 80%), linear-gradient(180deg, black 0 72px, transparent 120px); -webkit-mask-composite: source-in; mask-composite: intersect; }
  .hero:not(:has(.mark))::before { display: none; }
}
/* On paper there are no tabs: every panel prints, in order, each from a new page, with its title, and nothing moves or waits for a pointer. */
@media print {
  .schemes, .scheme-input, .tabs, .tip { display: none !important; }
  .panel { display: block !important; break-before: page; }
  #overview { break-before: auto; }
  .hero { min-height: 0; }
  .stage { padding-bottom: 24px; }
  h2, h3, h4 { break-after: avoid; }
  .hero, .card, .swatch, .type-row, .component, .phone-fig, .art-fig, .sheet-fig, .slide-fig, .kpi, .chart, .data tr { break-inside: avoid; }
  :where(${FOCUSABLE}) { transition: none !important; transform: none !important; }
}
`.replace(/\/\*[\s\S]*?\*\/\n?/g, "").trim();

const PAIRS: Array<[ColorRole, ColorRole, string]> = [
  ["on-surface", "surface", "Text"],
  ["on-surface-variant", "surface", "Secondary text"],
  ["primary", "surface", "Links"],
  ["on-primary", "primary", "Text on primary"],
  ["on-band", "band", "Text on the brand band"],
  ["on-secondary", "secondary", "Text on secondary"],
  ["error", "surface", "Error text"],
  ["on-surface", "surface-variant", "Text on the raised surface"],
  ["on-surface-variant", "surface-variant", "Secondary text on the raised surface"],
  ["primary", "surface-variant", "Links on the raised surface"],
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

/** Each role drawn with "Aa" in the ink it pairs with, or, for a role with none, the page's ink or paper, whichever reads on it. */
function swatches(colors: Record<ColorRole, string>, derived: Set<string>, scheme: string, contrast: Contrast): string {
  const reads = (ground: string) => (contrast(resolved(colors["on-surface"]), resolved(ground)) >= contrast(resolved(colors.surface), resolved(ground)) ? colors["on-surface"] : colors.surface);
  return `<div class="grid">${COLOR_ROLES.map((role) => {
    const value = colors[role];
    const ink = role.startsWith("on-") ? colors[role.slice(3) as ColorRole] ?? reads(value) : colors[`on-${role}` as ColorRole] ?? reads(value);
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
  // Each scheme carries every effect, motion too, so a reader who asked for none is spared it again after, and a
  // chosen scheme is for the screen: on paper the design's own print rules, light and flat, are what prints.
  return `@media screen {\n#scheme-light:checked ~ main { ${light}; }\n#scheme-dark:checked ~ main { ${dark}; }\n}\n@media (prefers-reduced-motion: reduce) { #scheme-light:checked ~ main, #scheme-dark:checked ~ main { --motion-enter: none; --motion-ambient: none; } }`;
}

/** What a kind's layer is in one scheme: of its own ink (null) or of a role laid the other way, and how much of it; and the ink it takes, when not its own. */
export interface Layer {
  of: ColorRole | null;
  hover: number;
  press: number;
  ink?: ColorRole;
}

/**
 * A kind's state layer in one scheme. Its own ink over its ground is what a
 * reader expects, but it takes the ground toward the words, and on a pair
 * near AA that takes them under it. So where every ink on the ground still
 * reads pressed, the ink is the layer (null: the page's stylesheet already
 * says so). Where not, the layer is the page's paper or its ink, whichever
 * lies beyond the ground from the words, so it parts them further; where
 * neither shows (a white page has nothing lighter) a quiet control takes the
 * page's full ink when pointed at, under a layer of that; and otherwise the
 * ink as far as the words allow, or nothing, the other cues (a lift, a mark
 * at a row's start, a ring) still saying which it is.
 */
export function stateLayer(colors: Record<ColorRole, string>, kind: keyof typeof KINDS | string, contrast: Contrast = wcagContrast): Layer | null {
  const k = KINDS[kind];
  const ground = colors[k.ground];
  const inks = [k.ink, ...(k.others ?? [])].map((r) => colors[r]);
  const ratio = (a: string, b: string) => contrast(resolved(a), resolved(b));
  const holds = (over: string, t: number, those = inks) => {
    const g = mix(over, ground, t);
    return those.every((ink) => ratio(ink, g) >= Math.min(4.5 + AA_MARGIN, ratio(ink, ground)) - 1e-9);
  };
  const shows = (over: string) => ratio(mix(over, ground, HOVER), ground) >= 1.05;
  if (holds(colors[k.ink], PRESS)) return null;
  const away = (["on-surface", "surface"] as const).filter((r) => holds(colors[r], PRESS) && shows(colors[r]));
  if (away.length) {
    const best = away.sort((a, b) => ratio(mix(colors[b], ground, HOVER), ground) - ratio(mix(colors[a], ground, HOVER), ground))[0];
    return { of: best, hover: HOVER, press: PRESS };
  }
  if (k.strong && holds(colors[k.strong], PRESS, [colors[k.strong]])) return { of: null, hover: HOVER, press: PRESS, ink: k.strong };
  for (let t = PRESS - 0.01; t >= 0.03 - 1e-9; t -= 0.01) if (holds(colors[k.ink], t)) return { of: null, hover: Math.round(((t * 2) / 3) * 100) / 100, press: Math.round(t * 100) / 100 };
  return { of: null, hover: 0, press: 0 };
}

/** The page's controls a design's own component variants restyle, by the component's name. */
const VARIANT_TARGETS: Record<string, keyof typeof KINDS> = {
  "button-primary": "solid",
  "button-secondary": "link",
  link: "link",
  card: "plain",
  chip: "second",
  tab: "muted",
  "nav-item": "muted",
};
const VARIANT_SELECTORS: Record<string, string> = {
  "button-primary": ".btn.solid:not(.on-band *)",
  "button-secondary": ".btn.ghost:not(.on-band *)",
  link: ".lnk:not(.quiet, .on-band *, .toast *)",
  card: ".kpi, .p-row",
  chip: '.hero .chip, .fchip[aria-pressed="true"]',
  tab: ".tab",
  "nav-item": ".nav-item, .ptab",
};
const VARIANT_STATES: Record<string, string> = { hover: ":hover", pressed: ":active", active: ":active", focus: ":focus-visible", focused: ":focus-visible" };

const hexOf = (v: ResolvedValue | undefined): string | null =>
  typeof v === "object" && v !== null && v.type === "color" && (v.a === undefined || v.a >= 1) && HEX.test(v.hex.slice(0, 7)) ? v.hex.slice(0, 7).toLowerCase() : null;

/**
 * A design's own state variants, `button-primary-hover` and the like, as
 * rules for the controls they name: their colours, and no layer. A variant
 * is written in the light scheme's colours, so a design with a dark scheme
 * wears it in light alone. One whose words would read under AA is not used,
 * because the floor holds in every state.
 */
export function variantRules(c: CompiledDesign, contrast: Contrast = wcagContrast): Array<{ sel: string; state: string; bg: string | null; ink: string | null }> {
  const light = c.vocabulary?.colors.light;
  if (!light) return [];
  const out: Array<{ sel: string; state: string; bg: string | null; ink: string | null }> = [];
  for (const [name, def] of c.system?.components ?? new Map()) {
    const m = /^(.+)-(hover|pressed|active|focus|focused)$/.exec(name);
    if (!m || !VARIANT_TARGETS[m[1]]) continue;
    const kind = KINDS[VARIANT_TARGETS[m[1]]];
    const bg = hexOf(def.properties.get("backgroundColor"));
    const ink = hexOf(def.properties.get("textColor"));
    if (!bg && !ink) continue;
    const rest = contrast(resolved(light[kind.ink]), resolved(light[kind.ground]));
    if (contrast(resolved(ink ?? light[kind.ink]), resolved(bg ?? light[kind.ground])) < Math.min(4.5, rest) - 1e-9) continue;
    out.push({ sel: VARIANT_SELECTORS[m[1]], state: VARIANT_STATES[m[2]], bg, ink });
  }
  return out;
}

/**
 * The states' style: where a kind's layer of its own ink would take its
 * words under AA in a scheme, the layer that keeps them; and a design's own
 * variants. Like the switch's, it is a style of its own, and for the screen
 * only, since paper is never pointed at.
 */
function stateStyle(c: CompiledDesign, contrast: Contrast): string {
  const v = c.vocabulary;
  if (!v) return "";
  const rule = (scope: string, sel: string, l: Layer | null) => {
    const of = l?.of ? `var(--color-${l.of})` : "currentColor";
    const [h, p] = l ? [l.hover, l.press] : [HOVER, PRESS];
    const ink = l?.ink ? `color: var(--color-${l.ink}); ` : "";
    return `${scope}main :is(${sel}):hover { ${ink}background-image: ${h ? layer(of, h) : "none"}; }\n${scope}main :is(${sel}):active { ${ink}background-image: ${p ? layer(of, p) : "none"}; }`;
  };
  const light: string[] = [];
  const dark: string[] = [];
  for (const [name, k] of Object.entries(KINDS)) {
    const l = stateLayer(v.colors.light, name, contrast);
    const d = v.colors.dark ? stateLayer(v.colors.dark, name, contrast) : l;
    if (!l && !d) continue;
    if (l) light.push(rule("", k.sel, l));
    if (v.colors.dark) dark.push(rule("§", k.sel, d));
  }
  const out: string[] = [];
  if (light.length || dark.length) {
    out.push(`@media screen {\n${light.join("\n")}${light.length && dark.length ? "\n" : ""}${dark.map((r) => r.replace(/§/g, "#scheme-dark:checked ~ ")).join("\n")}\n}`);
    if (dark.length) out.push(`@media screen and (prefers-color-scheme: dark) {\n${dark.map((r) => r.replace(/§/g, "#scheme-auto:checked ~ ")).join("\n")}\n}`);
  }
  const variants = variantRules(c, contrast).map(({ sel, state, bg, ink }) => {
    const body = [bg ? `background-color: ${bg}` : null, ink ? `color: ${ink}` : null, "background-image: none"].filter(Boolean).join("; ");
    return v.colors.dark ? `#scheme-light:checked ~ main :is(${sel})${state} { ${body}; }` : `main :is(${sel})${state} { ${body}; }`;
  });
  if (variants.length) {
    out.push(`@media screen {\n${variants.join("\n")}\n}`);
    if (v.colors.dark) out.push(`@media screen and (not (prefers-color-scheme: dark)) {\n${variants.map((r) => r.replace(/^#scheme-light:checked/, "#scheme-auto:checked")).join("\n")}\n}`);
  }
  return out.join("\n");
}

/** The first sentence of a paragraph. */
function firstSentence(text: string): string {
  const t = text.trim();
  return (/^.+?[.!?](?=\s+[A-Z0-9“"‘'(]|$)/.exec(t)?.[0] ?? t).trim();
}

/** What the poster's two lines of lead hold, at its largest size in the widest face. */
export const LEAD_ROOM = 100;
/** The shortest opening worth setting alone, so a cut never leaves "For the cooks." */
const LEAD_LEAST = 30;

/** Past this many characters a lead is set a size smaller (`.lead.long`). */
export const LEAD_LONG = 72;
const leadLine = (text: string) => `<p class="lead${text.length > LEAD_LONG ? " long" : ""}">${escapeText(text)}</p>`;

/**
 * The opening of a design's purpose that fits the poster's two lines: its
 * first sentence when that is short enough; otherwise that sentence up to its
 * last clause break (a colon, a semicolon, a comma or a dash) that fits,
 * closed with a full stop. A purpose is a "For whom: for what" sentence that
 * runs to three hundred characters, and clamped to two lines it stopped
 * mid-phrase: the page draws an ellipsis, but a captured cover does not, so
 * every card read "…a valuation for the". A sentence with no break that fits
 * is kept whole, and the clamp is the fallback. The whole purpose is still
 * on the page, with the rest of the DESIGN.md's prose in Tokens & specs.
 */
export function posterLead(text: string): string {
  const s = firstSentence(text);
  if (s.length <= LEAD_ROOM) return s;
  let cut = -1;
  for (const m of s.matchAll(/(?::|;|,| —| –)\s/g)) {
    if (m.index >= LEAD_LEAST && m.index <= LEAD_ROOM - 1) cut = m.index;
  }
  return cut < 0 ? s : `${s.slice(0, cut).trimEnd()}.`;
}

/**
 * How large the poster sets the name: the largest size at which its longest
 * word fits the 600px column on one line, so no word is broken. A face's width
 * is not known here (a revision carries its fonts unread), so every letter is
 * taken as wide as the widest built-in display face's, 0.84em, and 0.9em in
 * capitals: a narrow face is set smaller than it could be, never broken.
 */
function nameFit(name: string, upper: boolean): number {
  const longest = Math.max(1, ...name.split(/[\s\-‐–—/]+/).map((w) => [...w].length));
  const px = 600 / (longest * (upper ? 0.9 : 0.84));
  const i = NAME_SIZES.findIndex((size) => size <= px);
  return (i < 0 ? NAME_SIZES.length - 1 : i) + 1;
}

const plainAccentOf = (c: CompiledDesign) => (c.vocabulary?.effects.light["--gradient-accent"] ?? EFFECT_DEFAULTS["--gradient-accent"]) === EFFECT_DEFAULTS["--gradient-accent"];

/**
 * The overview's poster, and so the page's cover with the header and the tabs
 * over it: it tells the design from every other at the size of a card. Its
 * ground (the band, or the paper for a calm design), its logo, its name in its
 * display face as large as the name allows, its ornament, the first sentence
 * of its Purpose, its buttons and a chip, a strip of five of its colours that
 * name themselves, and a post over a slide, each in its own words.
 */
function poster(c: CompiledDesign, name: string, purpose: string | null): string {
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
  const fit = nameFit(name, fx?.["--display-case"] === "uppercase");
  const palette = `<div class="palette" role="group" aria-label="Five of its colours">${SWATCH_ROLES.map((r, i) => {
    const plain = PLAIN_COLOURS.find(([role]) => role === r)?.[1] ?? r;
    const id = `poster-colour-${i + 1}`;
    return `<span class="sw" tabindex="0" role="img" aria-label="${escapeAttr(`Colour ${i + 1} of ${SWATCH_ROLES.length}`)}" aria-describedby="${id}" style="background-color:var(--color-${r})">${tip(id, plain)}</span>`;
  }).join("")}</div>`;
  const words = `<div class="words">${opening}<h1>${escapeText(name)}</h1>${lead ? leadLine(posterLead(lead)) : ""}<div class="actions"><button type="button" class="btn solid">${escapeText(s.cta)}</button><button type="button" class="btn ghost">See the prices</button><button type="button" class="chip">New</button></div>${palette}</div>`;
  const showcase = [
    `<div class="showcase" role="img" aria-label="${escapeAttr(`A slide and a social post in ${name}`)}">`,
    `<div class="frame shot-slide"><div class="slide"><div><p class="num">01</p><p class="big">${escapeText(s.business)}</p></div><div class="card"><p class="label">${escapeText(s.figureLabel)}</p><p class="figure">${escapeText(s.figure)}</p></div></div></div>`,
    `<div class="frame shot-post">${socialPost(s, plainAccentOf(c), false)}</div>`,
    `</div>`,
  ].join("");
  return `<section id="design-specimen" class="specimen"><div class="hero fit-${fit}${paper ? " paper" : " on-band"}">${words}${showcase}</div></section>`;
}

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

/** The colours, type and voice in plain words: no codes, no values. */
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

/** Everything a designer or developer inspects, on its own tab: checks, tokens, scales, effects, components, guidelines, the full voice. */
function specs(c: CompiledDesign, input: PreviewInput, contrast: Contrast): string {
  const v = c.vocabulary;
  const derived = new Set(v?.derived ?? []);
  const out: string[] = [];
  const contents: string[] = ["Checks"];
  const logos = logoFiles(input.files).slice(0, 6);
  const counts = c.system
    ? [`${c.system.colors.size} colours`, `${c.system.typography.size} type styles`, `${c.system.components.size} components`].join(" · ")
    : "";
  out.push(`<header id="design">`);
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
    contents.push("Colour tokens", "Type roles", "Layout, shapes and motion");
    out.push(`<section id="colours"><h2>Colour tokens</h2><h3>Light</h3>${swatches(v.colors.light, derived, "light", contrast)}`);
    if (v.colors.dark) out.push(`<h3>Dark</h3>${swatches(v.colors.dark, derived, "dark", contrast)}`);
    out.push(`<h3>Contrast</h3>${contrastTable(c, contrast)}`);
    const own = [...(c.system?.colors ?? new Map()).entries()];
    if (own.length) {
      out.push(`<h3>Every colour token</h3><div class="wide"><table><tr><th>Token</th><th>Value</th></tr>${own
        .map(([k, col]) => `<tr><td><code>colors.${escapeText(k)}</code></td><td><span class="pair" style="background:${color(col.hex.slice(0, 7))}">&#8195;</span> ${escapeText(col.hex)}</td></tr>`)
        .join("")}</table></div>`);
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
  const sheets = sheetsOf(c, input.files);
  if (components.length || sheets.length) {
    contents.push("Components");
    out.push(`<section id="components"><h2>Components</h2><div class="components">`);
    for (const [cname, def] of components) {
      const decls = [...def.properties].map(([p, val]) => declaration(p, val)).filter((d): d is string => !!d);
      let mark = "";
      const light = v?.colors.light;
      const ink = hexOf(def.properties.get("textColor"));
      const bg = hexOf(def.properties.get("backgroundColor"));
      if (light && (ink || bg)) {
        // A sample is drawn on its own ground, the design's paper where it names none, so it reads the same in either scheme.
        const ground = bg ?? light.surface;
        if (!bg) decls.push(`background:${ground}`);
        if (!ink || contrast(resolved(ink), resolved(ground)) < 4.5) {
          // A colour meant for an icon or a rule, not for words: shown as a mark, the name in whichever of the page's ink or paper reads on it.
          const words = contrast(resolved(light["on-surface"]), resolved(ground)) >= contrast(resolved(light.surface), resolved(ground)) ? light["on-surface"] : light.surface;
          const at = decls.findIndex((d) => d.startsWith("color:"));
          if (at >= 0) decls.splice(at, 1);
          decls.push(`color:${words}`);
          if (ink) mark = `<span class="ink" style="background:${ink}"></span>`;
        }
      }
      out.push(`<div class="component"><span class="sample" style="${escapeAttr(decls.join(";"))}">${mark}${escapeText(cname)}</span><code>${escapeText(cname)}</code></div>`);
    }
    for (const sheet of sheets) {
      out.push(`<figure class="component component-sheet"><figcaption><code>${escapeText(sheet)}</code></figcaption><iframe sandbox="allow-same-origin" loading="lazy" src="${escapeAttr(encodeURI(sheet))}" title="${escapeAttr(sheet)}"></iframe></figure>`);
    }
    out.push(`</div></section>`);
  }

  const guidelines = prose(input.source);
  if (guidelines) {
    contents.push("Guidelines");
    out.push(`<section id="guidelines" class="prose"><h2>Guidelines</h2>${renderMarkdownFragment(guidelines, { idPrefix: "design-" })}</section>`);
  }

  const voice = c.voice;
  if (voice) {
    contents.push("Voice");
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
      out.push(`<h3>Words</h3><div class="wide"><table><tr><th>Term</th><th>Use</th><th>Avoid</th></tr>${s.glossary
        .map((g) => `<tr><td>${escapeText(g.term)}</td><td>${escapeText(g.use ?? "")}</td><td>${escapeText(g.avoid ?? "")}</td></tr>`)
        .join("")}</table></div>`);
    }
    if (s.mechanics.length) out.push(`<h3>Mechanics</h3><table>${s.mechanics.map((m) => `<tr><td>${escapeText(m.name)}</td><td>${escapeText(m.value)}</td></tr>`).join("")}</table>`);
    if (s.naming) out.push(`<h3>Naming</h3>${s.naming.pattern ? `<p>${escapeText(s.naming.pattern)}</p>` : ""}${s.naming.examples.length ? `<p class="meta">${s.naming.examples.map(escapeText).join(" · ")}</p>` : ""}`);
    if (s.negatives.length) out.push(`<h3>Never</h3><ul>${s.negatives.map((n) => `<li>${escapeText(n.text)}</li>`).join("")}</ul>`);
    if (voice.body.trim()) out.push(`<div class="prose">${renderMarkdownFragment(voice.body, { idPrefix: "voice-" })}</div>`);
    out.push(`</section>`);
  }

  const intro = `Design system${counts ? ` · ${counts}` : ""} · read by ${c.lib}`;
  return `<div class="panel-head"><h2 id="specs-title">Tokens &amp; specs</h2><p class="intro">${escapeText(intro)}</p><p class="contents">On this tab: ${contents.join(" · ")}</p></div><div class="specs">${out.join("\n")}</div>`;
}

export function renderDesignPreview(input: PreviewInput): string {
  const { compiled: c } = input;
  const contrast = input.contrast ?? wcagContrast;
  const name = c.name || "Untitled design";
  const purpose = labelled(input.source, "Purpose");
  const problems = c.findings.filter((f) => f.severity === "error").length;
  const fx = c.vocabulary?.effects.light;
  const ctx: SceneContext = { s: c.specimen, name, plainAccent: plainAccentOf(c), bandLogo: !!fx && fx["--logo-on-primary"] !== "none" };
  const hasLogo = !!fx && fx["--logo"] !== "none";
  // The banner is a label for the last tab, so choosing it opens the checks; the tab keeps its own name.
  const banner = problems
    ? `<label class="problems" for="show-specs">This design has ${problems} ${problems === 1 ? "problem" : "problems"} to fix before it can be applied. See them under Tokens &amp; specs.</label>`
    : "";
  const tabs = `<div class="tabs" role="radiogroup" aria-label="Show">${tabsOf(c.poster).map(([id, label], i) => `<label class="tab"><input class="tab-input" type="radio" name="bshd-show" id="show-${id}"${i === 0 ? " checked" : ""}${id === "specs" ? ` aria-label="${escapeAttr(label)}"` : ""}>${escapeText(label)}</label>`).join("")}</div>`;
  const panel = (id: string, body: string, label?: string) => `<div class="panel" id="${id}" role="region" ${label ? `aria-label="${escapeAttr(label)}"` : `aria-labelledby="${id}-title"`}>${body}</div>`;
  const body = [
    `<header class="top"><p class="brand">${hasLogo ? `<span class="logo-small" role="img" aria-label="${escapeAttr(`${name} sample logo`)}"></span>` : ""}<span>${escapeText(name)}</span></p>${banner}<div class="schemes" role="radiogroup" aria-label="Show the design in"><label for="scheme-auto">As your system</label><label for="scheme-light">Light</label><label for="scheme-dark">Dark</label></div></header>`,
    tabs,
    ...(c.poster ? [panel("poster", `<iframe src="${POSTER_SOURCE}" title="${escapeAttr(`${name}, shown by its author`)}"></iframe>`, "Poster")] : []),
    panel("overview", `${poster(c, name, purpose)}<div class="overview-words">${plainWords(c)}</div>`, "Overview"),
    panel("landing", landingScene(ctx)),
    panel("dashboard", dashboardScene(ctx)),
    panel("mobile", mobileScene(ctx)),
    panel("social", socialScene(ctx)),
    panel("email", emailScene(ctx)),
    panel("documents", documentsScene(ctx)),
    panel("specs", specs(c, input, contrast)),
  ];

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeText(name)}</title>
${c.description ? `<meta name="description" content="${escapeAttr(c.description)}">\n` : ""}<link rel="stylesheet" href="_design/design.css">
<style id="${PREVIEW_STYLE_ID}">
${previewCss(c.poster, sheetsOf(c, input.files).length > 0)}
</style>
<style id="${SCHEME_STYLE_ID}">
${schemeStyle(c)}
</style>
<style id="${STATE_STYLE_ID}">
${stateStyle(c, contrast)}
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
