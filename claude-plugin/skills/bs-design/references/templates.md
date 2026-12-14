# Templates: from a document, or from scratch

A template is a document to start from, published into Templates. Everyone who uses it starts from its page and its `AGENTS.md`, so it is held to a higher bar than a document. The design rules it cites by id are in https://bikeshed.now/skills/bs-design/references/design-rules.md.

## The bar every template meets

- **Design-aware**, as https://bikeshed.now/skills/bs-design/references/design-aware.md says, so every design dresses it, light and dark. A Markdown page already is.
- **Sample content that could be real** (D-57): made-up people and `example.com` addresses, operational figures (line items, totals, dates) that add up, and more entries than most people need, so editing means deleting.
- **Nothing invented that should be the person's** (D-73): no testimonials, reviews, results, customer names or logos, awards or user counts. Each is a bracketed place for theirs: `[A customer's words, with their permission]`, `[Screenshot: the inbox after the first import]`.
- **Ids, headers and alt text**: an `id` on every section, headers on every table, alt text on every picture, and readable at 320 px.
- **Paper**: a page meant for paper is a Letter sheet whose padding is its margin, `@page { size: letter; margin: 0 }`, the sheet with `box-decoration-break: clone` so a continuation page keeps its margin, headings `break-after: avoid`, rows and cards `break-inside: avoid`, and no fixed print font size, because the design sets its type in points for print. It prints clean on A4 too. A deck prints one 16:9 page per slide: `@page { size: 13.333in 7.5in; margin: 0 }`.
- **Nothing that runs or calls out**: no scripts, and nothing fetched from another site.
- **Its `AGENTS.md` in its two parts**, and a description: an HTML page's `<meta name="description">`, a Markdown page's first paragraph, saying whose review it serves.

## A template from a document

**As it is**: copy it into Templates (in the browser, ⋮ → Make a template from this → Copy it as a template). Warn your person first: its words, names and numbers go to everyone who uses it.

**Made general**, the better template. It is a new item: the document it comes from does not change.

1. Replace every real person, address and operational figure with made-up ones that add up, and every quote, testimonial, result or claim with a bracketed place for theirs (D-57, D-73). Nothing of the source's people may remain; check before you publish.
2. Make it design-aware, as https://bikeshed.now/skills/bs-design/references/design-aware.md says, and remove every script and anything fetched from another site.
3. Write its `AGENTS.md` in its two parts, and its description.
4. Check it before you publish it, so that no version exists only to be looked at. A Markdown page needs no check: Bikeshed dresses and prints it. An HTML page: read its styles again for any fixed colour, face, size, corner or shadow, and if you can render a page, open it from its files with a stand-in `_design/design.css` that gives every property in the vocabulary (https://bikeshed.now/skills/bs-design/references/design-aware.md) a loud value, light and dark and in the print preview: whatever keeps its own look has a fixed value left. Your person can preview real designs in the browser's Design…, which makes no version. Never restyle a template only to look at it: a restyle is a new version, and the one documents are made from.
5. Publish it as a template, `kind: "template"` (`bikeshed publish page.html --as-template`), in a fitting folder of Templates, and read the result's `warnings`.
6. Ask your person who should be able to use it.

## A new template from scratch

Ask whose review it serves, the decision or moment it is for, its sections, its length, print or screen, page, deck or artboards. Then build it to the bar above.

- **A band** (a cover, a hero, a title slide) is `var(--gradient-brand, var(--color-band))` with its words in `var(--color-on-band)`, never `on-primary`. Never put `var(--pattern)` under words a reader came for.
- **A deck** is 16:9 sibling slides, one idea each, printed one to a 13.333 × 7.5 in page, with speaker notes after each slide. A deck is two or more slides, each a `<section class="slide">` with a `data-title`, most of them headed by an `h1`, `h2` or `h3`, written into the HTML as siblings of one parent in the order they are shown. Put nothing on the page but the slides and their speaker notes: an introduction, a word to the presenter, sources and any other words that are not on a slide go in the speaker notes of the slide they belong to, the first slide's for what comes before the deck, so that a reader can hide them and presenting and printing to PDF leave them out. Bikeshed gives a deck its slide list, All slides, arrow keys and slide links only when its slides fill the reader's window, either each a whole window tall or all one landscape shape, 16:9 say, as wide as the window lets it be: `width: min(100%, calc((100vh - 4rem) * 16 / 9))` with `aspect-ratio: 16 / 9` does it on a page with 2rem of padding. It measures the slides once, as the document opens, so never give a slide a width or height in pixels or a `max-width`: a 1280 by 720 slide is too small to count on a large screen, and the deck then gets none of them. Size what is inside a slide from the slide, never in pixels, so that it keeps its composition at every size: give the slide `container-type: size`, and set the type, spacing and pictures of the elements inside it in `cqh`, a hundredth of the slide's height. Let the page itself scroll from slide to slide, with no scroll box of the deck's own and no script that builds, hides, scales or moves the slides: scripts stay off until somebody trusts the document. Speaker notes are an `<aside class="speaker-notes">` straight after the slide they belong to, as its sibling rather than inside it, holding plain paragraphs. In Markdown, write the same aside as one block of HTML, `<aside class="speaker-notes"><p>…</p></aside>`, on lines of its own after the part it belongs to. Bikeshed shows notes under their slide; a reader can hide them from ⋮, and presenting, printing and slide thumbnails always leave them out. An `aside.notes` inside a slide, as decks made elsewhere write them, counts too.
- **Posts, ads and screens** are artboards, each `data-artboard="WxH"` with a `data-title`, at a platform's size and inside its safe zone (`bs-publish`, "Posts, ads and screens"). Its making part tells the agent never to change a size, and tells the person to download the images from ⋮ → Download → Images.
- **A method.** When making the document takes more than a short making part can hold (how to read a transcript, what counts as evidence, how findings are rated), write it in a `METHOD.md` beside the page and make the making part send the agent there. It stays with the template: a document made from it gets no copy.
- **An email copy.** A newsletter's making part may offer, on request, an email-safe `email.html` beside the page, with the design's values written inline, because an email client reads no linked stylesheet.
