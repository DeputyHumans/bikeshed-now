// SPDX-License-Identifier: Apache-2.0
// The standalone stylesheet embedded in every compiled Markdown document (SPEC §11).

/**
 * This sheet is DELIBERATELY independent of the app's design tokens, and must
 * stay that way.
 *
 * The invariant is that chrome never restyles document content: a document is an
 * artifact that must render identically when downloaded, printed, or opened by
 * someone who has never seen this product. Importing a token here would couple
 * the appearance of every published document to a future palette change, and
 * would make an exported file depend on a stylesheet it does not carry.
 *
 * So: literal values, no custom properties from outside, no external URLs, and a
 * font stack that resolves on any machine. The `id` is what the Markdown
 * serializer removes before converting back, so this never round-trips into the
 * author's source.
 */

export const MARKDOWN_THEME_ID = "bshd-md-theme";

/** The folder a document that wears a design keeps it in, and its stylesheet, from its root (§25). */
export const DESIGN_DIR = "_design";
export const DESIGN_STYLESHEET = `${DESIGN_DIR}/design.css`;

/** The design's stylesheet as the page at `entry` links it: relative, so a download keeps it. */
export function designHref(entry: string): string {
  const depth = entry.split("/").length - 1;
  return `${"../".repeat(depth)}${DESIGN_STYLESHEET}`;
}

/** True when an HTML page links the design stylesheet, so a design can be applied to it. */
export function linksDesign(html: string): boolean {
  return /<link\b[^>]*\bhref\s*=\s*["']?(?:\.\/|(?:\.\.\/)+)?_design\/design\.css["'\s>]/i.test(html);
}

/**
 * The same theme, for a document that wears a design (§25): every rule
 * restated through the vocabulary `_design/design.css` defines, each falling
 * back to the value above, so a document whose design file were missing would
 * still look as it does without one. The colour scheme is the design's.
 */
export const MARKDOWN_DESIGN_THEME_CSS = `
* { box-sizing: border-box; }
html { -webkit-text-size-adjust: 100%; }
body {
  margin: 0;
  padding: 48px 24px 96px;
  font: var(--type-body-md, 400 17px/1.65 ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif);
  letter-spacing: var(--tracking-body-md, normal);
  color: var(--color-on-surface, #1a1a26);
  background: var(--color-surface, #ffffff);
}
/* A reading measure in the design's own face: 46rem is about 75 characters of an average face, and a narrow one would run far past that. */
main { max-width: min(46rem, 68ch); margin: 0 auto; }
section { margin: 0 0 2rem; }
section:last-child { margin-bottom: 0; }
h1, h2, h3, h4, h5, h6 {
  margin: 2.2em 0 0.6em;
  font-family: var(--font-headline, inherit);
  line-height: 1.25;
  font-weight: var(--font-weight-headline-md, 650);
  letter-spacing: -0.011em;
  text-wrap: balance;
}
section > :first-child { margin-top: 0; }
/* A heading that opens a section after words or after another section keeps at least twice the room above it that it has below, at any size a design gives it (D-88). One straight after its parent's heading stays close to it. */
section > :not(section, h1, h2, h3, h4, h5, h6) + section > :first-child:not(h1), section + section > :first-child:not(h1) { margin-top: max(2rem, 1.2em); }
h1 { font: var(--type-headline-lg, 650 2.1rem/1.25 ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif); letter-spacing: var(--tracking-headline-lg, -0.021em); text-transform: var(--display-case, none); }
main > section:first-child > h1:first-child::after {
  content: "";
  display: block;
  width: 3.5rem;
  height: max(3px, var(--rule-weight, 1px));
  margin-top: 0.4em;
  border-radius: var(--radius-full, 9999px);
  background: var(--gradient-brand, var(--color-primary, #3c30b0));
}
/* A design's drop cap, when it sets one: the first letter of the paragraph under the title, in the first section or after a preamble. */
main > section:first-child > h1:first-child + p::first-letter, main > section#preamble:first-child + section > h1:first-child + p::first-letter { -webkit-initial-letter: var(--initial-letter, normal); initial-letter: var(--initial-letter, normal); }
@container not style(--initial-letter: normal) {
  main > section:first-child > h1:first-child + p::first-letter, main > section#preamble:first-child + section > h1:first-child + p::first-letter { margin-inline-end: 0.08em; color: var(--color-primary, #3c30b0); font-family: var(--font-display-lg, inherit); }
}
h2 { font-size: var(--text-headline-md, 1.55rem); line-height: var(--leading-headline-md, 1.25); }
h3 { font-size: var(--text-title-lg, 1.25rem); line-height: var(--leading-title-lg, 1.3); }
h4, h5, h6 { font-size: var(--text-title-md, 1.05rem); }
p, ul, ol, blockquote, pre, table, hr { margin: 0 0 1.15em; }
/* No paragraph ends on a lone short word (D-23). */
p, li, dd, blockquote { text-wrap: pretty; }
a { color: var(--color-primary, #3c30b0); text-underline-offset: 2px; }
a:hover { text-decoration-thickness: 2px; }
strong { font-weight: 650; }
ul, ol { padding-left: 1.4em; }
li { margin: 0.3em 0; }
li > ul, li > ol { margin: 0.3em 0; }
li.task-list-item { list-style: none; margin-left: -1.4em; }
li.task-list-item input { margin-right: 0.5em; accent-color: var(--color-primary, auto); }
blockquote {
  padding: 0.7em 1.1em;
  border-left: 3px solid var(--color-primary, #3c30b0);
  border-radius: var(--radius-sm, 4px);
  color: var(--color-on-surface-variant, #55526b);
  background: var(--surface-raised, var(--color-surface, #ffffff));
  box-shadow: var(--shadow-1, none);
  -webkit-backdrop-filter: var(--backdrop, none);
  backdrop-filter: var(--backdrop, none);
}
blockquote > :last-child { margin-bottom: 0; }
/* GitHub alerts: a blockquote the author marked with an alert type. Document styles, not app tokens. Each label takes two fifths of the ink it stands beside, so it reads on any design's paper, by day and by night. */
.markdown-alert-title { margin: 0 0 0.4em; font-weight: 650; }
.markdown-alert-note { border-left-color: #0969da; }
.markdown-alert-note > .markdown-alert-title { color: color-mix(in oklab, #0969da 60%, var(--color-on-surface, #0969da)); }
.markdown-alert-tip { border-left-color: #1a7f37; }
.markdown-alert-tip > .markdown-alert-title { color: color-mix(in oklab, #1a7f37 60%, var(--color-on-surface, #1a7f37)); }
.markdown-alert-important { border-left-color: #8250df; }
.markdown-alert-important > .markdown-alert-title { color: color-mix(in oklab, #8250df 60%, var(--color-on-surface, #8250df)); }
.markdown-alert-warning { border-left-color: #9a6700; }
.markdown-alert-warning > .markdown-alert-title { color: color-mix(in oklab, #9a6700 60%, var(--color-on-surface, #9a6700)); }
.markdown-alert-caution { border-left-color: #cf222e; }
.markdown-alert-caution > .markdown-alert-title { color: color-mix(in oklab, #cf222e 60%, var(--color-on-surface, #cf222e)); }
/* Speaker notes (SPEC §6): the presenter's words, set apart and labelled, and never on paper. */
.speaker-notes { margin: 0 0 1.15em; padding: 0.6em 1em; border-left: 3px solid var(--color-outline, #c9c6d8); background: var(--color-surface-variant, #f4f3f8); color: var(--color-on-surface-variant, #55526b); font-size: 0.92em; }
.speaker-notes::before { content: "Speaker notes"; display: block; margin-bottom: 0.3em; font-size: 0.78em; font-weight: 650; letter-spacing: 0.06em; text-transform: uppercase; }
.speaker-notes > :last-child { margin-bottom: 0; }
code, kbd, samp, pre {
  font-family: var(--font-mono, ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas, "Liberation Mono", monospace);
  font-size: 0.88em;
}
:not(pre) > code {
  padding: 0.15em 0.38em;
  border-radius: var(--radius-sm, 4px);
  background: var(--color-surface-variant, #f4f3f8);
  border: 1px solid var(--color-outline, rgba(26, 26, 38, 0.1));
}
pre {
  padding: 14px 16px;
  overflow-x: auto;
  border-radius: var(--radius-md, 8px);
  background: var(--color-surface-variant, #f4f3f8);
  border: 1px solid var(--color-outline, rgba(26, 26, 38, 0.1));
  line-height: 1.5;
  box-shadow: var(--shadow-1, none);
}
pre code { background: none; border: 0; padding: 0; }
/* A rule is the design's ornament, when it has one, over a line of the design's weight and style. */
hr {
  height: 1.4em;
  border: 0;
  margin: 1.8em 0;
  background: var(--ornament, none) center / auto 100% no-repeat, linear-gradient(var(--color-outline, rgba(26, 26, 38, 0.14)), var(--color-outline, rgba(26, 26, 38, 0.14))) center / 100% var(--rule-weight, 1px) no-repeat;
}
table { border-collapse: collapse; width: 100%; font-size: 0.95em; font-variant-numeric: lining-nums; }
/* A column the author right-aligned is a column of figures: they line up digit under digit. Elsewhere tabular figures spread words such as dates. */
:is(td, th)[style*="text-align:right"] { font-variant-numeric: lining-nums tabular-nums; }
th, td {
  padding: 0.5em 0.7em;
  border: 1px solid var(--color-outline, rgba(26, 26, 38, 0.14));
  text-align: left;
  vertical-align: top;
}
/* A table head is a plain raised tint. The desk (--gradient-surface) is drawn behind sheets and slides, and a design may draw on it: cropped into each head it would be a stray fragment over words. */
th { background: var(--color-surface-variant, #f4f3f8); font-weight: 650; }
img { max-width: 100%; height: auto; }
del { color: var(--color-on-surface-variant, #55526b); }

/* A page carries its own margin, so the dialog's margin setting does not
   matter, and the browser's own URL and date lines have no room (SPEC §25). */
@page { size: letter; margin: 0; }
@media print {
  /* Paper is the page: a design's surface colour would print edge to edge wherever background graphics are on. */
  html, body { background: none; }
  body {
    padding: 0.75in 0.8in;
    -webkit-box-decoration-break: clone;
    box-decoration-break: clone;
  }
  main { max-width: none; }
  main > section { animation: none; }
  a { color: inherit; }
  blockquote, tr { break-inside: avoid; }
  .speaker-notes, aside.notes { display: none; }
  /* A long table or code block breaks where the page does, a table between its rows with its header on each page, rather than jumping whole to the next page and leaving this one half empty. */
  thead { display: table-header-group; }
  /* A code block scrolls on screen; on paper whatever overflows is cut off, so it wraps, and keeps four lines together at either end of a break. */
  pre { white-space: pre-wrap; overflow-wrap: anywhere; orphans: 4; widows: 4; }
  h1, h2, h3, h4, h5, h6 { break-after: avoid; }
}

/* Sections come in with the design's motion, on screen, for those who have not asked for less. */
@media screen and (prefers-reduced-motion: no-preference) {
  main > section { animation: var(--motion-enter, none); }
}

/* Screen only: Chrome lays a printed Letter page out at about 740px wide. */
@media screen and (max-width: 600px) {
  body { padding: 28px 18px 64px; font-size: 16px; }
  h1 { font-size: calc(var(--text-headline-lg, 2.1rem) * 0.82); }
  h2 { font-size: calc(var(--text-headline-md, 1.55rem) * 0.87); }
  /* A table wider than a phone scrolls inside its own box, so the page itself never moves sideways (D-64). */
  table { display: block; max-width: 100%; overflow-x: auto; }
}
`.trim();

export const MARKDOWN_THEME_CSS = `
:root { color-scheme: light; }
* { box-sizing: border-box; }
html { -webkit-text-size-adjust: 100%; }
body {
  margin: 0;
  padding: 48px 24px 96px;
  font: 400 17px/1.65 ui-sans-serif, system-ui, -apple-system, "Segoe UI",
        Roboto, "Helvetica Neue", Arial, sans-serif;
  color: #1a1a26;
  background: #ffffff;
}
main { max-width: 46rem; margin: 0 auto; }
section { margin: 0 0 2rem; }
section:last-child { margin-bottom: 0; }
h1, h2, h3, h4, h5, h6 {
  margin: 2.2em 0 0.6em;
  line-height: 1.25;
  font-weight: 650;
  letter-spacing: -0.011em;
  text-wrap: balance;
}
section > :first-child { margin-top: 0; }
/* A heading that opens a section after words or after another section keeps at least twice the room above it that it has below, at any size a design gives it (D-88). One straight after its parent's heading stays close to it. */
section > :not(section, h1, h2, h3, h4, h5, h6) + section > :first-child:not(h1), section + section > :first-child:not(h1) { margin-top: max(2rem, 1.2em); }
h1 { font-size: 2.1rem; letter-spacing: -0.021em; }
h2 { font-size: 1.55rem; }
h3 { font-size: 1.25rem; }
h4, h5, h6 { font-size: 1.05rem; }
p, ul, ol, blockquote, pre, table, hr { margin: 0 0 1.15em; }
/* No paragraph ends on a lone short word (D-23). */
p, li, dd, blockquote { text-wrap: pretty; }
a { color: #3c30b0; text-underline-offset: 2px; }
a:hover { text-decoration-thickness: 2px; }
strong { font-weight: 650; }
ul, ol { padding-left: 1.4em; }
li { margin: 0.3em 0; }
li > ul, li > ol { margin: 0.3em 0; }
li.task-list-item { list-style: none; margin-left: -1.4em; }
li.task-list-item input { margin-right: 0.5em; }
blockquote {
  padding: 0.1em 0 0.1em 1.1em;
  border-left: 3px solid rgba(26, 26, 38, 0.18);
  color: #55526b;
}
blockquote > :last-child { margin-bottom: 0; }
/* GitHub alerts: a blockquote the author marked with an alert type. Document styles, not app tokens. */
.markdown-alert-title { margin: 0 0 0.4em; font-weight: 650; }
.markdown-alert-note { border-left-color: #0969da; }
.markdown-alert-note > .markdown-alert-title { color: #0969da; }
.markdown-alert-tip { border-left-color: #1a7f37; }
.markdown-alert-tip > .markdown-alert-title { color: #1a7f37; }
.markdown-alert-important { border-left-color: #8250df; }
.markdown-alert-important > .markdown-alert-title { color: #8250df; }
.markdown-alert-warning { border-left-color: #9a6700; }
.markdown-alert-warning > .markdown-alert-title { color: #9a6700; }
.markdown-alert-caution { border-left-color: #cf222e; }
.markdown-alert-caution > .markdown-alert-title { color: #cf222e; }
/* Speaker notes (SPEC §6): the presenter's words, set apart and labelled, and never on paper. */
.speaker-notes { margin: 0 0 1.15em; padding: 0.6em 1em; border-left: 3px solid rgba(26, 26, 38, 0.18); background: #f4f3f8; color: #55526b; font-size: 0.92em; }
.speaker-notes::before { content: "Speaker notes"; display: block; margin-bottom: 0.3em; font-size: 0.78em; font-weight: 650; letter-spacing: 0.06em; text-transform: uppercase; }
.speaker-notes > :last-child { margin-bottom: 0; }
code, kbd, samp, pre {
  font-family: ui-monospace, SFMono-Regular, "SF Mono", Menlo, Consolas,
               "Liberation Mono", monospace;
  font-size: 0.88em;
}
:not(pre) > code {
  padding: 0.15em 0.38em;
  border-radius: 4px;
  background: #f4f3f8;
  border: 1px solid rgba(26, 26, 38, 0.1);
}
pre {
  padding: 14px 16px;
  overflow-x: auto;
  border-radius: 8px;
  background: #f4f3f8;
  border: 1px solid rgba(26, 26, 38, 0.1);
  line-height: 1.5;
}
pre code { background: none; border: 0; padding: 0; }
hr { border: 0; border-top: 1px solid rgba(26, 26, 38, 0.14); margin: 2.2em 0; }
table { border-collapse: collapse; width: 100%; font-size: 0.95em; }
th, td {
  padding: 0.5em 0.7em;
  border: 1px solid rgba(26, 26, 38, 0.14);
  text-align: left;
  vertical-align: top;
}
th { background: #f4f3f8; font-weight: 650; }
img { max-width: 100%; height: auto; }
del { color: #55526b; }

/* Print: the document is an artifact, so it has to survive Ctrl-P. */
@media print {
  body { padding: 0; font-size: 11pt; }
  a { color: inherit; }
  pre, blockquote, table, section { break-inside: avoid; }
  .speaker-notes, aside.notes { display: none; }
  h1, h2, h3, h4, h5, h6 { break-after: avoid; }
}

@media (max-width: 600px) {
  body { padding: 28px 18px 64px; font-size: 16px; }
  h1 { font-size: 1.7rem; }
  h2 { font-size: 1.35rem; }
}

/* A table wider than a phone scrolls inside its own box, so the page itself never moves sideways. */
@media screen and (max-width: 600px) {
  table { display: block; max-width: 100%; overflow-x: auto; }
}
`.trim();
