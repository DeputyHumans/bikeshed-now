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
| `fonts/fonts.css` | `@font-face` rules naming the font files beside it, and nothing else. Only `font-family`, `src: url("<file>.woff2")`, `font-weight`, `font-style`, `unicode-range` and `size-adjust` (a percentage from 50% to 200%, for a face wider than its neighbours) are read |
| `fonts/*.woff2`, `fonts/OFL.txt` | The fonts, subset, with their licence. Only faces whose licence allows it, from the official source. Never a site's own font files |
| `logo/*.svg` | Optional. The design's logo: shown on its page and, as `--logo`, in every document that wears it (letterheads, covers, slide footers). SVG, PNG or WebP, at most 200 KB, no script or outside reference. A built-in's is a letterless sample mark |
| `effects.css` | Optional. What the format has no words for: one `:root` block of the effect properties (`--shadow-1`…`3`, `--gradient-brand`, `--gradient-surface`, `--gradient-accent`, `--surface-raised`, `--backdrop`, `--glow`, `--rule-weight`, `--rule-style`, `--display-case`, `--logo`, `--logo-on-primary`, `--logo-dark`, `--pattern`, `--ornament`, `--motion-enter`, `--motion-ambient`, `--initial-letter`), one dark block under `@media (prefers-color-scheme: dark)`, and `@keyframes bs-…` moving only opacity, transform, filter or background-position. Every value is checked against its property's grammar (SPEC §25); anything else is an error that blocks the design |
| `specimen.json` | Optional. The words the design's page shows its poster and its work saying (a landing page, a dashboard, three phone screens, posts and ads, a newsletter, a letter, an invoice and three slides): `business`, `tagline`, `headline`, `paragraph`, `quote` (a line from the document, never attributed to a person), `figure`, `figureLabel`, `cta`, up to four `items` of `{label, amount}` and `total`, each plain text with a length cap (SPEC §25). A field that fails is a warning, and neutral words stand in for it. A key starting with `$` is not a field, so a built-in carries its licence line as `"$comment"`. Every built-in has one, its figures adding up and its words passing the copy rules |
| `graphics/*.svg` | Optional. Patterns, ornaments and logo variants an `effects.css` names with `url("graphics/….svg")`, under the same rules as the logo |
| `poster.html` | Optional. Your own page showing how to use the design, first on its page and its cover (below) |
| Anything else | Optional, in any folder: a poster's components and pictures, reference pictures, sample photographs, data. Kept with the design, shown on its page only where its poster uses it, and reaching no document; an agent reads it by its path, a picture as an image. Its `AGENTS.md` says what each is for (below) |

Name the type roles the vocabulary reads: `display-lg … label-sm` (Material's fifteen: `display`, `headline`, `title`, `body`, `label`, each `lg`, `md`, `sm`), or at least `headline-lg`, `body-md` and `label-md`; the rest are derived. Name colours by role: `primary`, `on-primary`, `secondary`, `on-secondary`, `tertiary`, `neutral`, `surface`, `on-surface`, `surface-variant`, `on-surface-variant`, `outline`, `error`, and the same under `dark.`. Reference colours from components, or the library reports them orphaned; colours the vocabulary reads are exempt.

**The band.** `band` and `on-band` are the colour pair covers, title slides, mastheads and the design page's first screen are drawn on, apart from the primary. Leave them out and the band is the primary by day and, by night, the day's deep band with light words: a dark scheme's primary has to be light to read as a link, so a cover drawn on it would turn pale. Set them, under `colors` and `colors.dark`, when the design's cover should differ. `on-band` on `band` is held to 4.5:1 in both schemes, and `--gradient-brand` falls back to the band.

**Its own poster.** With a `poster.html` at its root, a design's page opens on that page, under a Poster tab, and its first screen is the design's cover (SPEC §25 "Its poster", [ADR 0060](../architecture/adr/0060-a-design-may-bring-its-own-poster.md)). Link `_design/design.css` and take every value from it. Keep each component's markup, styles and script in files of their own, `components/<name>/…`, and pictures in `assets/`, each with its line in `AGENTS.md`, because agents copy from them, and a page keeps its copy when it changes design: give every colour of the design's own a fallback from the vocabulary. Make it whole with no script: its scripts run only where the design is trusted, and a cover never runs them. The design rules hold its first screen (D-96) and its files (D-97). A built-in's is checked as a template's page is, its stylesheets read with it.

**A built-in says what it is for.** Its Overview opens with labelled paragraphs, `**Purpose.**`, `**Temperament.**`, `**Stance.**` and `**Calling card.**`, and its `## Decisions` come last, every waived rule and both rejected directions named. Pickers match a search against the Purpose and read the Stance as the design's energy, beside facets derived from its tokens (SPEC §25 "Choosing one among hundreds"). [`design-quality.md`](design-quality.md) has the blocks and the check that holds them.

Check it as the server will, and look at its page:

```bash
npm --prefix functions run build
node tools/design-preview.mjs content/designs/quiet-and-classic/classic/bundle --out /tmp/classic   # then open /tmp/classic/index.html
node scripts/check-design-quality.mjs --only designs/quiet-and-classic/classic
```

A built-in design has no errors and no warnings, passes AA on every vocabulary pair in both schemes, ships every font it names, and keeps every design rule or waives it with a reason. Its page opens on its own poster, or on the one Bikeshed draws, and that is also its cover, with a tab each for a landing page, a dashboard, a mobile app, social posts, an email and documents made in it, so look at every tab light and dark, at a desktop's width and a phone's, before anyone else does.

## A template

A document filed in the Templates space, Markdown or HTML, with realistic made-up content and an `AGENTS.md` in two parts.

**Style only through the vocabulary** (SPEC §25 "The vocabulary"): `var(--color-primary)`, `font: var(--type-body-md)`, `var(--radius-md)`, `var(--spacing-lg)`. Never a literal colour, family or size: on paper the design sets its own type in points. Then the template renders in every design, light and dark, and a folder's design makes it the company's own.

- **Markdown**: write `index.md`. The renderer restates its theme through the vocabulary when a design is applied. Use headings for every part, tables for anything with columns.
- **HTML**: write `index.html` that links `_design/design.css` in its `<head>` and keeps its own rules in one `<style>`, built only from the vocabulary. Give every section an `id`. Use `font-variant-numeric: tabular-nums` where numbers line up. A built-in deck is written by the deck kit, below, and every deck keeps the rule agents are given (`SLIDES_CONVENTION`, `functions/src/lib/conventions.ts`): A deck is two or more slides, each a `<section class="slide">` with a `data-title`, most of them headed by an `h1`, `h2` or `h3`, written into the HTML as siblings of one parent in the order they are shown. Put nothing on the page but the slides and their speaker notes: an introduction, a word to the presenter, sources and any other words that are not on a slide go in the speaker notes of the slide they belong to, the first slide's for what comes before the deck, so that a reader can hide them and presenting and printing to PDF leave them out. Bikeshed gives a deck its slide list, All slides, arrow keys and slide links only when its slides fill the reader's window, either each a whole window tall or all one landscape shape, 16:9 say, as wide as the window lets it be: `width: min(100%, calc((100vh - 4rem) * 16 / 9))` with `aspect-ratio: 16 / 9` does it on a page with 2rem of padding. It measures the slides once, as the document opens, so never give a slide a width or height in pixels or a `max-width`: a 1280 by 720 slide is too small to count on a large screen, and the deck then gets none of them. Size what is inside a slide from the slide, never in pixels, so that it keeps its composition at every size: give the slide `container-type: size`, and set the type, spacing and pictures of the elements inside it in `cqh`, a hundredth of the slide's height. Let the page itself scroll from slide to slide, with no scroll box of the deck's own and no script that builds, hides, scales or moves the slides: scripts stay off until somebody trusts the document.
- **No external URLs, and no script but a component's.** A template spreads into other people's documents; anything it loads from another site is refused at publish. It may link a script file of its design's component, copied into a folder named for the design, if it is whole without it ([ADR 0064](../architecture/adr/0064-a-page-carries-its-own-copy-of-a-designs-components.md)); never a script written into the page or an `on…=` attribute. No built-in carries one yet: every document made from it would ask its readers for trust.
- **Made-up content**: realistic, complete, more entries than most people need, so editing means deleting. People and companies are invented; addresses are `example.com`; numbers add up.
- **Print**: a page made for paper is a Letter sheet whose padding is its margin, as the CV and the invoice are. `@page { size: letter; margin: 0 }`; on screen the sheet is 8.5in wide on `var(--gradient-surface)` with `var(--shadow-2)`, and a plain card below `@media screen and (max-width: 8.9in)`; in print the sheet keeps its padding on every page it runs onto with `box-decoration-break: clone` (and `-webkit-`), headings `break-after: avoid`, rows, roles, cards and totals `break-inside: avoid`, and colours `print-color-adjust: exact`. A multi-sheet page gives each sheet a footer of name, title and n / N. A deck prints each slide as one page: `@page { size: 13.333in 7.5in; margin: 0 }`. Every width rule says `screen`: Chrome lays a printed Letter page out about 740 px wide. Its `AGENTS.md` names the one line that switches it to A4. Measure it in every design: one page where it promises one, at least 0.5in of white on every side. **Phones**: readable at 320 px.
- **Effects**: bands in `var(--gradient-brand, var(--color-band))` with their words in `var(--color-on-band)`, never `on-primary`, which by night is dark ink; cards on `var(--surface-raised)` with `var(--shadow-1)` as their one edge (no border, tint or stripe as well, D-35), the logo in a slot drawn with `var(--logo)` that is empty when the design has none, motion only inside `@media screen and (prefers-reduced-motion: no-preference)`. Their defaults are the flat look, so a design without an `effects.css` still dresses it. Never put `var(--pattern)` under a figure or a paragraph a reader came for, and set a lone display figure `lining-nums proportional-nums` and a table's figures `lining-nums tabular-nums`. A feature's opening paragraph may wear the design's drop cap with `initial-letter: var(--initial-letter)`.
- **Reading**: an HTML page balances its headings (`text-wrap: balance`) and wraps its paragraphs pretty (`text-wrap: pretty`), which `check-design-quality` asks for; a tag or a button stands at least twice as tall as its words (D-89); a heading has twice the room above it that it has below (D-88); a table or chart wider than a phone scrolls inside its own box, never the page. Read the page against the list of tells (D-95) before it ships.
- **Description**: an HTML template's `<meta name="description">`, a Markdown template's first paragraph: one line saying whose review it is for.
- **Nothing invented that should be the person's.** No testimonials, reviews, customer names or logos, awards, press or user counts. A quote, a logo strip, a screenshot or a photo is a bracketed placeholder drawn as a framed space, a dashed edge with no fill, that says what goes there: `[A customer's words, with their permission]`.
- **Words**: no em dashes, none of the empty words or vague calls to action in the design rules (D-53 to D-56), US-style dates and money, prose in British spelling. `check-design-quality` reads each template's page for them.

### A deck: the deck kit

Every built-in deck is written by `tools/build-decks.mjs` from a `deck.json` beside its `manifest.json`, outside the bundle, so the source never reaches a document. Never edit a deck's `index.html` by hand: `check:content` fails when the page differs from what its `deck.json` makes, as `check:policy` does for the rules.

```bash
node tools/build-decks.mjs           # write every deck's page
node tools/build-decks.mjs --check   # exit 1 on drift
```

A `deck.json` holds the deck's `title`, `description` and `slides`, each with a `type`, an `id` and its `notes`. Seventeen types share one stylesheet styled only through the vocabulary: title, agenda, section, figure, statement, points, columns, figures, chart, timeline, team, quote, comparison, pricing, close, appendix and image. Every size on a slide is a multiple of `--u`, a hundredth of the slide's height, so body text is at least a twenty-second of the slide on any screen and on paper; on a phone the unit is fixed and slides reflow into one column. Paper is one slide to a 13.333 × 7.5 in page. A chart is drawn from its data, scaled to the next round step, with every value in its label. Each slide's `notes` follow it as an aside: put the source of every figure there. Speaker notes are an `<aside class="speaker-notes">` straight after the slide they belong to, as its sibling rather than inside it, holding plain paragraphs. In Markdown, write the same aside as one block of HTML, `<aside class="speaker-notes"><p>…</p></aside>`, on lines of its own after the part it belongs to. Bikeshed shows notes under their slide; a reader can hide them from ⋮, and presenting, printing and slide thumbnails always leave them out. An `aside.notes` inside a slide, as decks made elsewhere write them, counts too. An image slide without a file carries a bracketed placeholder, `[Screenshot: the inbox after the first import]`, drawn as a framed space; one with neither a file and its `alt` nor a placeholder is refused.

### Artboards: posts, ads and screens

A social post, an ad or an app screen is an artboard: an element with `data-artboard="<width>x<height>"` in CSS pixels and a `data-title`, drawn at exactly that size (SPEC §6d, ADR 0047). Two or more are read as slides, and page like them only when each fits the reader's window, which at their exact size they seldom do; ⋮ → Download → Images gives each as a PNG of its size either way.

- Keep a set's artboards siblings in one parent, and size their type in pixels relative to the artboard, never to the window.
- Follow D-62: text at least 32 px for every 1080 px of width, nothing that matters in the outer 5 per cent, a story's top 14 per cent and bottom 20 per cent clear. On a phone screen, body text is 16 px and labels at least 12 px; in a web app, body at least 14 px.
- Around the artboards, a short heading and notes for the person: what each is for and where it goes, styled like any page.
- On paper, each artboard on a page of its own, whole, scaled to fit if it must be.
- Its making part tells the agent never to change an artboard's size, because each size is a platform's, and tells the person the images come from ⋮ → Download → Images.

### A method: `METHOD.md`

When making a document from the template takes more than a making part can hold (how to read a meeting's transcript, what counts as evidence, how findings are rated), write it in a `METHOD.md` at the bundle's root, and make the making part send the agent there: `get_document` with `path: "METHOD.md"`. It stays the template's: a document made from it gets no copy (SPEC §26). `check:content` holds a built-in's to 200 lines and refuses one its making part never names. Deep notes and Bullshit notes, in Meet and decide, are the worked examples.

### Pictures in a built-in

A built-in may carry PNG, JPEG or WebP files in its bundle, referenced by a relative path, never fetched from another site and never inlined as `data:` (`scripts/lib/images.mjs`, run by `check:content`):

- at most 2400 pixels on the longest side, with no camera metadata;
- credited by file name in the bundle's `CREDITS.md`, with its source and licence, your own renders included;
- within the item's share: 1.5 MB of images for a template, 1 MB for a design, 40 MB across all the content;
- every `<img>` with `alt`, empty for decoration;
- its bytes added to `EXPECTED_BINARIES` in `scripts/check-secrets.sh`, where somebody has looked at them. That check reads tracked files only, so it passes `verify` until the commit and then fails CI.

Most built-ins need none: a picture still to be supplied is a bracketed placeholder, and a simple illustration is inline SVG drawn through the vocabulary.

### Portable, always

A design system or template is applied on other hosts, by other agents, with tools you will never see, so it must work anywhere with nothing but its own files. Never make it depend on, or tell an agent to use, a particular tool, command, script, file path, plugin, connector, model or account, of the machine you make it on or of any other, and never assume whoever applies or uses it has the tools or access you had. Say what to do and what to check, not which tool does it, and ship everything it needs, its fonts, graphics and stylesheets included, as its own files.

### Files of its own

A design system or template may hold any files, in any folders, beside those Bikeshed reads: reference pictures, sample photographs, icons, data. Say in its AGENTS.md, a template's in its making part, what each of them is for and how an agent uses it, one line for a file or a folder of like files, because whoever applies it sees only its files and what its AGENTS.md says about them. A design system's `poster.html` is its author's own page made in it: before you make anything in that design, read it and the files it uses, and build with its components, scripts and pictures instead of inventing your own. Copy the ones you use beside your page, in a folder named for the design, because a document that wears a design gets only its look. In a design you make, keep what its poster uses as files in folders named for what they are, and describe each in its AGENTS.md. A template's are copied into every document made from it, all but its page, `AGENTS.md`, `METHOD.md` and `_design/`; a design's stay with it (SPEC §25, §26, ADR 0058).

### Placeholders in square brackets

Write a template's placeholders in square brackets, such as [client], [date] or [Your logo], in its page and in its AGENTS.md alike, and never in angle brackets: Markdown and HTML read `<client>` as a tag, so the word does not show, and an edit in the browser adds a closing tag after it. `functions/test/conventions.test.js` holds every built-in's Markdown to it.

### Its AGENTS.md

Extremely lean: at most 25 lines in the making part, and 27 in the working part with at most four headings. No real person, client, number or secret. Each part sits between its tags, each tag on a line of its own with a blank line inside it. `functions/test/catalogue.test.js` holds every built-in to the limits, and `scripts/check-content.mjs` to the tags.

```markdown
<making-a-document>

- **Ask first:** …
- **Never invent:** …
- **Keep:** …
- **Write each part so:** …
- **Check:** …
- **Replace every example detail:** …
- **Offer next:** …

</making-a-document>

<working-on-the-document>

## What this is
## Who reads it
## Rules
## When you change it

</working-on-the-document>
```

The making part stays with the template, and its brief says it to an agent before the template's text. The working part, copied as written, becomes the `AGENTS.md` of every document made from it, and the agent adds what is particular to that document. Nothing outside the two tags is copied anywhere. A template written before the tags named its parts by the headings "## Making a document from this template" and "## Working on a document made from it"; those are still read where a tag is missing, but a template made now that lacks a tag is told so in its publish's `warnings` ([ADR 0049](../architecture/adr/0049-a-templates-two-parts-are-tagged.md)).

## The built-in catalogue

```
content/designs/<family>/folder.json
content/designs/<family>/<slug>/manifest.json
content/designs/<family>/<slug>/bundle/DESIGN.md, VOICE.md, AGENTS.md, effects.css, specimen.json, fonts/, logo/, graphics/
content/templates/<category>/folder.json
content/templates/<category>/<category>/folder.json                     a category inside a category
content/templates/<category>/…/<slug>/manifest.json
content/templates/<category>/…/<slug>/deck.json                         a deck's source, outside its bundle
content/templates/<category>/…/<slug>/bundle/index.md | index.html, AGENTS.md, METHOD.md, CREDITS.md, pictures
```

Each category is a folder of the platform tree, Templates ▸ Built in ▸ Sell and bill, named by its `folder.json` (`{"name": "Sell and bill"}`). Designs are filed by family (Quiet and classic, Editorial and print, and so on), templates by job. **Categories nest** (`scripts/lib/catalogue-tree.mjs`): under a space, a directory with a `folder.json` is a category and one with a `manifest.json` is an item filed in it, at any depth, so Pitch and present holds Fundraising, Sales and the rest. `publish-catalogue`, `check:content` and `check-design-quality` all walk it the same way, and the platform tree makes each folder under its parent and finds it again by its path.

Where an item is filed is what makes it built in (SPEC §26 "Built in", ADR 0046), so a manifest never says so: it is a sample's manifest (`title`, `slug`, `entry`, `owner`, `label`) plus `kind` (`"design"` or `"template"`) and, for a template, `design` (the slug of its default design) and `description` (whose review it serves). `check:content` refuses a directory that is neither a category nor an item, and a manifest that still carries `builtin` or `category`. Add its slug to `catalogue` in `functions/src/reserved-addresses.json`, in order, so no document can take the address; `functions/test/address-change.test.js` fails until it is there.

**The bar.** Three checks hold every built-in, all in `verify`:

- `functions/test/catalogue.test.js`, "every built-in template meets the bar": the manifest, a page that links its design, has no script but a file of its own, no literal colour and no unscoped width rule, links styled through the vocabulary, and the two-part `AGENTS.md`;
- `scripts/check-content.mjs`: nothing fetched from another site, pictures, methods and decks;
- `scripts/check-design-quality.mjs`: the design rules ([`design-quality.md`](design-quality.md)).

After a change, an operator publishes it with `publish-catalogue.mjs --public` and captures its covers with `capture-covers.mjs` ([`../operations/overview.md`](../operations/overview.md)).
