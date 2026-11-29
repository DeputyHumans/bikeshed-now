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
| `logo/*.svg` | Optional. Shown at the top of the design's page |

Name the type roles the vocabulary reads: `display-lg … label-sm` (Material's fifteen: `display`, `headline`, `title`, `body`, `label`, each `lg`, `md`, `sm`), or at least `headline-lg`, `body-md` and `label-md`; the rest are derived. Name colours by role: `primary`, `on-primary`, `secondary`, `on-secondary`, `tertiary`, `neutral`, `surface`, `on-surface`, `surface-variant`, `on-surface-variant`, `outline`, `error`, and the same under `dark.`. Reference colours from components, or the library reports them orphaned; colours the vocabulary reads are exempt.

Check it as the server will, and look at its page:

```bash
npm --prefix functions run build
node tools/design-preview.mjs content/designs/calm/classic/bundle --out /tmp/classic   # then open /tmp/classic/index.html
```

A built-in design has no errors and no warnings, passes AA on every vocabulary pair in both schemes, and ships every font it names.

## A template

A document filed in the Templates space, Markdown or HTML, with realistic made-up content and an `AGENTS.md` in two parts.

**Style only through the vocabulary** (SPEC §25 "The vocabulary"): `var(--color-primary)`, `font: var(--type-body-md)`, `var(--radius-md)`, `var(--spacing-lg)`. Never a literal colour, family or size, except a print-only `pt` size. Then the template renders in every design, light and dark, and a folder's design makes it the company's own.

- **Markdown**: write `index.md`. The renderer restates its theme through the vocabulary when a design is applied. Use headings for every part, tables for anything with columns.
- **HTML**: write `index.html` that links `_design/design.css` in its `<head>` and keeps its own rules in one `<style>`, built only from the vocabulary. Give every section an `id`. Use `font-variant-numeric: tabular-nums` where numbers line up. A deck is a run of sibling `<section id>`s, 16:9, as `app/src/viewer/deck.ts` reads them.
- **No scripts, no external URLs.** A template spreads into other people's documents; anything it loads from another site is refused at publish.
- **Made-up content**: realistic, complete, more entries than most people need, so editing means deleting. People and companies are invented; addresses are `example.com`; numbers add up.
- **Print**: clean on A4 and US Letter (`@page { margin: 16mm }`, `break-inside: avoid` on blocks). **Phones**: readable at 320 px.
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
