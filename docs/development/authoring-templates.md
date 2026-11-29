# Authoring templates and design systems

How to make a design system or a template that works in Bikeshed, and how the built-in catalogue under `content/designs/` and `content/templates/` is laid out. SPEC §25 and §26 are normative; this is the working guide.

---

## A design system

A folder whose root holds a `DESIGN.md` in the [DESIGN.md format](https://github.com/google-labs-code/design.md) with tokens in its front matter. Published, it becomes a design system: Bikeshed compiles it and writes its page.

| File | What it is |
|---|---|
| `DESIGN.md` | Required. Front matter with `version: alpha`, `name`, `description` and tokens (`colors`, `typography`, `rounded`, `spacing`, `motion`, `components`); a `colors.dark` group for the dark scheme. Then the prose sections in the format's order: Overview, Colors, Typography, Layout, Elevation & Depth, Shapes, Motion & Micro-interaction, Voice & Content Strategy, Components, Do's and Don'ts |
| `VOICE.md` | Optional. Front matter with `reference`, `axes` (each `left-right: 1..5`), `traits` (`name: { butNot }`), `glossary` (`term: { use, avoid }`), `mechanics`, `naming` (`pattern`, `examples`), `negatives` (`name: { text }`); then Markdown, before/after tables welcome |
| `AGENTS.md` | Optional, recommended. How agents use the design (below) |
| `fonts/fonts.css` | `@font-face` rules naming the font files beside it, and nothing else. Only `font-family`, `src: url("<file>.woff2")`, `font-weight`, `font-style` and `unicode-range` are read |
| `fonts/*.woff2`, `fonts/OFL.txt` | The fonts, subset, with their licence. Only faces whose licence allows it, from the official source. Never a site's own font files |
| `logo/*.svg` | Optional. The design's logo: shown on its page and, as `--logo`, in every document that wears it (letterheads, covers, slide footers). SVG, PNG or WebP, at most 200 KB, no script or outside reference. A built-in's is a letterless sample mark |
| `effects.css` | Optional. What the format has no words for: one `:root` block of the effect properties (`--shadow-1`…`3`, `--gradient-brand`, `--gradient-surface`, `--gradient-accent`, `--surface-raised`, `--backdrop`, `--glow`, `--rule-weight`, `--rule-style`, `--display-case`, `--logo`, `--logo-on-primary`, `--logo-dark`, `--pattern`, `--ornament`, `--motion-enter`, `--motion-ambient`), one dark block under `@media (prefers-color-scheme: dark)`, and `@keyframes bs-…` moving only opacity, transform, filter or background-position. Every value is checked against its property's grammar (SPEC §25); anything else is an error that blocks the design |
| `specimen.json` | Optional. The words the design's page shows its seven sample documents saying: `business`, `tagline`, `headline`, `paragraph`, `quote` (a line from the document, never attributed to a person), `figure`, `figureLabel`, `cta`, up to four `items` of `{label, amount}` and `total`, each plain text with a length cap (SPEC §25). A field that fails is a warning, and neutral words stand in for it. Every built-in has one |
| `graphics/*.svg` | Optional. Patterns, ornaments and logo variants an `effects.css` names with `url("graphics/….svg")`, under the same rules as the logo |

Name the type roles the vocabulary reads: `display-lg … label-sm` (Material's fifteen: `display`, `headline`, `title`, `body`, `label`, each `lg`, `md`, `sm`), or at least `headline-lg`, `body-md` and `label-md`; the rest are derived. Name colours by role: `primary`, `on-primary`, `secondary`, `on-secondary`, `tertiary`, `neutral`, `surface`, `on-surface`, `surface-variant`, `on-surface-variant`, `outline`, `error`, and the same under `dark.`. Reference colours from components, or the library reports them orphaned; colours the vocabulary reads are exempt.

Check it as the server will, and look at its page:

```bash
npm --prefix functions run build
node tools/design-preview.mjs content/designs/quiet-and-classic/classic/bundle --out /tmp/classic   # then open /tmp/classic/index.html
```

A built-in design has no errors and no warnings, passes AA on every vocabulary pair in both schemes, and ships every font it names.

## A template

A document filed in the Templates space, Markdown or HTML, with realistic made-up content and an `AGENTS.md` in two parts.

**Style only through the vocabulary** (SPEC §25 "The vocabulary"): `var(--color-primary)`, `font: var(--type-body-md)`, `var(--radius-md)`, `var(--spacing-lg)`. Never a literal colour, family or size: on paper the design sets its own type in points. Then the template renders in every design, light and dark, and a folder's design makes it the company's own.

- **Markdown**: write `index.md`. The renderer restates its theme through the vocabulary when a design is applied. Use headings for every part, tables for anything with columns.
- **HTML**: write `index.html` that links `_design/design.css` in its `<head>` and keeps its own rules in one `<style>`, built only from the vocabulary. Give every section an `id`. Use `font-variant-numeric: tabular-nums` where numbers line up. A deck is a run of sibling `<section id>`s, 16:9, as `app/src/viewer/deck.ts` reads them.
- **No scripts, no external URLs.** A template spreads into other people's documents; anything it loads from another site is refused at publish.
- **Made-up content**: realistic, complete, more entries than most people need, so editing means deleting. People and companies are invented; addresses are `example.com`; numbers add up.
- **Print**: a page made for paper is a Letter sheet whose padding is its margin, as the CV and the invoice are. `@page { size: letter; margin: 0 }`; on screen the sheet is 8.5in wide on `var(--gradient-surface)` with `var(--shadow-2)`, and a plain card below `@media screen and (max-width: 8.9in)`; in print the sheet keeps its padding on every page it runs onto with `box-decoration-break: clone` (and `-webkit-`), headings `break-after: avoid`, rows, roles, cards and totals `break-inside: avoid`, and colours `print-color-adjust: exact`. A multi-sheet page gives each sheet a footer of name, title and n / N. A deck prints each slide as one page: `@page { size: 13.333in 7.5in; margin: 0 }`. Every width rule says `screen`: Chrome lays a printed Letter page out about 740 px wide. Its `AGENTS.md` names the one line that switches it to A4. Measure it in every design: one page where it promises one, at least 0.5in of white on every side. **Phones**: readable at 320 px.
- **Effects**: bands in `var(--gradient-brand, var(--color-band))` with their words in `var(--color-on-band)`, never `on-primary`, which by night is dark ink; cards on `var(--surface-raised)` with `var(--shadow-1)`, the logo in a slot drawn with `var(--logo)` that is empty when the design has none, motion only inside `@media screen and (prefers-reduced-motion: no-preference)`. Their defaults are the flat look, so a design without an `effects.css` still dresses it. Never put `var(--pattern)` under a figure or a paragraph a reader came for, and set a lone display figure `lining-nums proportional-nums`.
- **Description**: an HTML template's `<meta name="description">`, a Markdown template's first paragraph: one line saying whose review it is for.

### Its AGENTS.md

Extremely lean: under 25 lines in each part, at most four headings in each. No real person, client, number or secret.

```markdown
## Making a document from this template

- **Ask first:** …
- **Never invent:** …
- **Keep:** …
- **Write each part so:** …
- **Offer next:** …

## Working on a document made from it

### What this is
### Who reads it
### Rules
### When you change it
```

The first part stays with the template. The second becomes the `AGENTS.md` of every document made from it, and the agent adds what is particular to that document.

## The built-in catalogue

```
content/designs/<category>/folder.json
content/designs/<category>/<slug>/manifest.json
content/designs/<category>/<slug>/bundle/DESIGN.md, VOICE.md, AGENTS.md, fonts/, logo/
content/templates/<category>/folder.json
content/templates/<category>/<slug>/manifest.json
content/templates/<category>/<slug>/bundle/index.md | index.html, AGENTS.md
```

Each category is a folder of the platform tree, Templates ▸ Built in ▸ Sell and bill, named by its `folder.json` (`{"name": "Sell and bill"}`). Where an item is filed is what makes it built in (SPEC §26 "Built in", ADR 0046), so a manifest never says so: it is a sample's manifest (`title`, `slug`, `entry`, `owner`, `label`) plus `kind` (`"design"` or `"template"`) and, for a template, `design` (the slug of its default design). `check:content` refuses a category without a `folder.json`, and a manifest that still carries `builtin` or `category`. The bar every built-in meets is in `docs/snapshots/planning/20261124-templates-and-designs.md`, "The catalogue".
