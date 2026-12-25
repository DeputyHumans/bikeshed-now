# Make a page design-aware

A design system dresses a page through CSS custom properties. A design-aware page links the design's stylesheet and takes every colour, face, size, corner, space and effect from it, so any design can dress it, light and dark, on screen and on paper. Making a page design-aware changes how it is styled and nothing else, for a person's document and a template alike. A Markdown page already is: there is nothing to do.

## Before you change anything

- Read its AGENTS.md, which `get_document` returns first, and follow it.
- Read the page's HTML with `get_document` and `as: "source"` (`bikeshed get <id> --source`), never the Markdown reading, and note its version.
- Ask your person which design it should wear, unless they named one. If that design has a `poster.html`, read it, and the files it uses, to see how its author uses the design: `get_document` with the design's id and a `path`, or `bikeshed get <design> --all --out <folder>` for all of it.
- If threads are open on it, say so: your update leaves them on the version it replaces, and the restyle waits until every thread is resolved and every suggestion decided.

## Change the page

1. **Link the stylesheet** in the `<head>`, before the page's own styles: `<link rel="stylesheet" href="_design/design.css">`, or `../_design/design.css` from a page in a subfolder. It defines the design's custom properties and styles no element, so the page's own rules still do all the styling.
2. **Take every value from the design's vocabulary**, which every design defines in full:
   - Colours, `var(--color-…)`: `--color-primary`, `--color-on-primary`, `--color-secondary`, `--color-on-secondary`, `--color-tertiary`, `--color-neutral`, `--color-surface`, `--color-on-surface`, `--color-surface-variant`, `--color-on-surface-variant`, `--color-outline`, `--color-error`, `--color-band`, `--color-on-band`. Words take the `on-` colour of their ground: `--color-on-surface` on `--color-surface`, `--color-on-band` on `--color-band`.
   - Type: `font: var(--type-<role>)`, where the role is `display`, `headline`, `title`, `body` or `label`, each `-lg`, `-md` or `-sm`: `--type-body-md` for running text, `--type-headline-lg` for a page's title, `--type-label-sm` for a caption. The families alone are `--font-body`, `--font-headline` and `--font-mono`.
   - Corners `--radius-sm`, `--radius-md`, `--radius-lg`, `--radius-full`; space `--spacing-xs`, `--spacing-sm`, `--spacing-md`, `--spacing-lg`, `--spacing-xl`; motion `--duration-fast`, `--duration-normal`, `--ease-standard`.
   - Effects: a band (a cover, a hero, a title slide) is `background: var(--gradient-brand)` with its words in `var(--color-on-band)`; a card is `background: var(--surface-raised); box-shadow: var(--shadow-2)`; a logo slot is `background: var(--logo) left center / contain no-repeat`. The rest are `--shadow-1`, `--shadow-3`, `--gradient-surface`, `--gradient-accent`, `--rule-weight`, `--rule-style`, `--display-case`, `--logo-on-primary`, `--logo-dark`, `--pattern`, `--ornament`, `--glow`, `--backdrop`, `--initial-letter`, `--motion-enter` and `--motion-ambient`.

   Give each `var()` the page's old value as its fallback, `color: var(--color-on-surface, #1a1a1a)`, so the page keeps its look until a design dresses it.
3. **Remove what would win over the design**: every fixed colour, font family, size, weight, corner and shadow, in `<style>` and in `style` attributes; stylesheets and web fonts from another site, `@import`, and the page's own `@font-face`, because the design brings its fonts; and the page's own dark scheme (`prefers-color-scheme`, `color-scheme`), because the design has one. A value left fixed beats every design.
4. **Keep everything else**: every word, heading, section and `id`, which comments are anchored to; every link, image and table; the layout (grids, widths, breakpoints); the `<title>` and description; a deck's slides, their titles and speaker notes; artboards at their sizes; a template's `[placeholders]`; and every other file, its AGENTS.md included.
5. **Paper**: keep the page's `@page` rule and its sheets, and drop any font size it fixes for print: a design sets its type in points for print.
6. **Scripts**: in a document, keep a script your person relies on, which runs only once somebody trusts the document, and restyle what it styled with the rules above. A template keeps only a script file of its design's component, and only if it is whole without it. To bring in a component of the design's, follow https://bikeshed.now/skills/bs-design/references/components.md.
7. **Never write `_design/`.** Bikeshed lays the design's stylesheet, fonts and graphics there when it dresses the page; every update keeps them; change them only with a restyle.

## Publish and check

1. Publish the page: `update_document` with it as `content` and the `baseVersion` you read (`bikeshed update <id> index.html --base <version>`). Its other files stay as they are.
2. Restyle it: `update_document` with `design` alone and the version you just published as `baseVersion` (`bikeshed restyle <id> <design> --base <version>`). "This page sets its own styles" means the `<link>` is missing or misspelt. "Restyling waits for the review" means threads are open or suggestions undecided: tell your person, and never resolve a thread to get past it.
3. Look at it, because the server checks only the link: light and dark, the print preview, and a second design, without making a version for it. Your person can preview one in the browser's Design…; on your own, open the page from its files with a stand-in `_design/design.css` that gives every property in step 2 a loud value. Never restyle it again only to look: each restyle is a version its readers get. Whatever kept its colour, face or size when the design changed still has a fixed value: go back to step 3 of Change the page. If you cannot render a page, read its styles again for anything fixed, and say you did not look.
4. Tell your person its link, the design it wears, what you removed, and anything that did not take the design. From now on its design can be changed but not taken off.
