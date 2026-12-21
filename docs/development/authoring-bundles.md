# Authoring a document

What makes an HTML or Markdown document work well here — and the two properties that silently degrade if you skip them.

The shipped samples are the worked examples: `content/bikeshed-tour/` (scripted HTML), `content/design-review-shortener/` (script-free HTML) and `content/markdown-reference/` (Markdown). Copy one and edit it. Making a template or a design system, or a built-in one? [`authoring-templates.md`](authoring-templates.md) adds what those need.

---

## The two rules that actually matter

### 1. Put an `id` on every section

Comment anchors scope to the **nearest `id`-bearing ancestor** of the selected text. That scope is what makes a highlight survive an edit: a quote anchored inside `<section id="risks">` is re-found by searching that section, so adding three paragraphs to a different section cannot move it.

Without ids, every anchor in the document scopes to `<body>`. The quote is then searched across the whole document, and the position fallback is an offset into the whole document — so an edit anywhere can shift or mis-resolve a highlight somewhere else entirely.

```html
<section id="risks">
  <h2>Risks</h2>
  <p>…</p>
</section>
```

This is the single highest-value thing you can do to a document, and it costs one attribute per section. Markdown gets it for free: the renderer wraps each heading and its content in `<section id="<slug>">` using GitHub-style slugs.

### 2. A page and its files

**No external URLs.** No CDN fonts, no hosted stylesheets, no remote images, no analytics snippet. Three reasons, in order of how much they will cost you:

- **Privacy.** People mark these documents confidential. Every external request tells a third party the reader's IP, user agent and referring URL.
- **It has to render offline** — in an air-gapped deployment, and inside the print iframe used for PDF export.
- **An untrusted document renders with scripts disabled**, so anything that depends on fetching at runtime will simply not be there.

**Put what the page uses beside it,** and reference each file by relative path: `style.css`, `app.js`, `fonts/inter.woff2`, `img/chart.png`, `clip.mp4`. A path starting with `/` resolves against the deployment, not your document. Publish the folder, or a zip of it, which may hold a file of any type; an agent's `files` takes only the types it lists (SPEC §24). Each file is stored once, so a revision that changes one picture sends and stores that picture alone, and a member's browser keeps pictures, stylesheets and fonts between visits. Video and audio play from a link that answers the ranges a player asks for, so `<video controls src="clip.mp4">` seeks, in Safari too. A film can be 200 MB and a version 500 MB: the browser and the CLI send anything large straight to Storage, and a version over 25 MB downloads by a link to a zip built once (ADR 0038).

Inline only what is a few lines long, an icon you style with CSS say. Never inline a picture as a base64 `data:` URI unless somebody asks for one self-contained file: it makes the page larger, every revision resends it, and an agent reading the page reads it too.

---

## HTML

### Structure

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>What this document is</title>
  <style>/* everything, inline */</style>
</head>
<body>
  <section id="summary">…</section>
  <section id="detail">…</section>
</body>
</html>
```

`<title>` becomes the fallback document title when a manifest does not give one. It is also the title a shared link unfurls with, and beside it a `<meta name="description">` and a `<meta property="og:image">` — an absolute URL, or a path to a raster image bundled with the document — shape the link preview when the link is shared. Declare a description: the fallback is an excerpt of the first words after the `<h1>`, and it reads only the first 256 KiB of the file, so a bundle that inlines large assets above its text has no fallback at all.

### Scripts

Scripts are allowed and work — after somebody vouches for the document.

An uploaded or forked document renders with `sandbox="allow-same-origin"` and no `allow-scripts`, so its JavaScript does not run. A **trust prompt appears only if the document actually contains a `<script>`**, which is why `design-review-shortener` never prompts and `bikeshed-tour` does. A document published through the operator CLI is trusted on arrival.

Two consequences for authoring:

- **Write markup that degrades.** `design-review-shortener` navigates with a static `<nav>` of `<a href="#s-3">` links, which need no JavaScript at all. A scripted dot-nav that generates its own buttons is inert until trusted.
- **Generated DOM is marked, not serialized.** If your script fills `<nav id="dot-nav"></nav>`, leave it empty in the markup. The editor marks such containers by attribute so their generated children are stripped on save — otherwise every edit would bake one more copy of the generated content into the file while the generator stayed in place.

### Details, print and export

- **`<details>` works, including nested.** Rehydration opens every collapsed ancestor of a highlight, not just the nearest, so a comment on text inside a folded section still scrolls to it.
- **Add `@media print`.** PDF export renders the document in a print iframe. A document with no print styles exports as a screen layout on paper.
- **Inline `<svg>` exports individually.** Each diagram can be saved as SVG, and each section as PNG. A raster image can do neither.

### Decks and artboards

A deck is two or more slides, each a `<section class="slide">` with a `data-title`, most of them headed by an `h1`, `h2` or `h3`, written into the HTML as siblings of one parent in the order they are shown. Put nothing on the page but the slides and their speaker notes: an introduction, a word to the presenter, sources and any other words that are not on a slide go in the speaker notes of the slide they belong to, the first slide's for what comes before the deck, so that a reader can hide them and presenting and printing to PDF leave them out. Bikeshed gives a deck its slide list, All slides, arrow keys and slide links only when its slides fill the reader's window, either each a whole window tall or all one landscape shape, 16:9 say, as wide as the window lets it be: `width: min(100%, calc((100vh - 4rem) * 16 / 9))` with `aspect-ratio: 16 / 9` does it on a page with 2rem of padding. It measures the slides once, as the document opens, so never give a slide a width or height in pixels or a `max-width`: a 1280 by 720 slide is too small to count on a large screen, and the deck then gets none of them. Size what is inside a slide from the slide, never in pixels, so that it keeps its composition at every size: give the slide `container-type: size`, and set the type, spacing and pictures of the elements inside it in `cqh`, a hundredth of the slide's height. Let the page itself scroll from slide to slide, with no scroll box of the deck's own and no script that builds, hides, scales or moves the slides: scripts stay off until somebody trusts the document. Bikeshed also reads decks made elsewhere: elements with the class `slide`, at least half of them with a heading, `<section>`s carrying `data-title`, three or more sibling `<section>`s that share a class or all carry an `id`, or Marp's output, in document order; the measurement is `isPaged` or `isLetterboxed` in `app/src/viewer/deck.ts`, taken once per load.

Speaker notes are an `<aside class="speaker-notes">` straight after the slide they belong to, as its sibling rather than inside it, holding plain paragraphs. In Markdown, write the same aside as one block of HTML, `<aside class="speaker-notes"><p>…</p></aside>`, on lines of its own after the part it belongs to. Bikeshed shows notes under their slide; a reader can hide them from ⋮, and presenting, printing and slide thumbnails always leave them out. An `aside.notes` inside a slide, as decks made elsewhere write them, counts too.

**Artboards come first.** An element marked `data-artboard="1080x1350"` (width × height in CSS pixels, an `x` or a `×`, each side 16 to 4096) is a social post, an ad or a screen made to that exact size, named by its `data-title`, else its first heading (SPEC §6d). Two or more are the slides before any other rule is tried, and page like them when they measure as slides, which at their exact size they seldom do; the image export becomes **Images…**, under Download in ⋮, which renders each at exactly its declared size, or twice it, one as a PNG and several as one zip (ADR 0047). Give each its width and height in CSS and size its type in pixels relative to it, never to the window. One inside another is the outer one's content. A size outside the range, or a malformed one, is ignored rather than refused.

---

## Markdown

Upload `.md` or `.markdown`, or a zip whose entry is `index.md`. It is compiled to an HTML bundle **on the server, once per version**, and both files are stored ([ADR 0003](../architecture/adr/0003-server-side-markdown.md)):

```
index.md      your source, canonical, downloadable
index.html    the compiled entry, what the viewer loads
```

CommonMark plus GFM: tables, task lists, strikethrough, fenced code with a language, autolinks. Headings become `<section id="<slug>">` with deduped GitHub-style slugs, so anchoring works without you doing anything.

**Editing is WYSIWYG with a restricted palette.** Controls Markdown cannot express — font family, font size, text colour, highlight colour, alignment — are **disabled with a tooltip explaining why**, not hidden. A control that appears to work and then loses your formatting is worse than one that is visibly unavailable.

**Three things to expect.** A save changes only what you edited ([ADR 0052](../architecture/adr/0052-a-save-changes-only-what-was-edited.md)): the blocks you did not touch keep their exact lines, front matter included, and an untouched page saves byte for byte. A block you did edit is written in the normal form: `*` bullets become `-`, a setext heading becomes ATX, and hard-wrapped prose is joined into one line per paragraph. The whole file is written that way only when a splice would read differently, or the file is over 1,000,000 characters, and from then on it is idempotent, which is a tested contract, not a hope.

`~~strikethrough~~` is written back with two tildes, as markdown-it needs; turndown's own single tilde was the one lossy normalization, and it is fixed rather than recorded.

**HTML comments are preserved**, including the SPDX header the samples open with. They were not always: turndown never visits comment nodes, so an early version deleted every comment on the first save. Lossy *and* idempotent is the worst shape a normalization can have — it destroys something once and then looks stable forever — so this one is tested in six shapes, including an empty comment and one that lives beside an authored `<div>`.

Raw HTML in Markdown passes straight through and obeys the same trust model as any other document. A `<script>` in your Markdown makes it a scripted document.

---

## Publishing from the repository

Put the bundle in `content/<docId>/bundle/` with a manifest beside it:

```json
{
  "title": "A tour of Bikeshed",
  "slug": "bikeshed-tour",
  "entry": "index.html",
  "owner": "owner@example.com",
  "viewers": ["reviewer@example.com", "team:design"],
  "label": "v1"
}
```

```bash
node scripts/publish.mjs --doc bikeshed-tour --account you@example.com --dry-run
node scripts/publish.mjs --doc bikeshed-tour --account you@example.com
```

**Republishing identical bytes is a no-op.** The bundle is hashed — files sorted by path, each framed with its length — and an identical hash prints `already published as vN` and writes nothing. Safe in a loop, in CI, and in front of an agent that cannot remember what it already did.

Flags override the manifest, so one bundle can be published under several titles or grants without editing the file.

---

## Limits and rejections

| | |
|---|---|
| Maximum version | 500 MB uncompressed, 2,000 files |
| Maximum file | 200 MB for a picture, a film or a recording; 25 MB for anything else |
| Sent in one request | 25 MB; the browser and the CLI send the largest pictures, films and recordings straight to Storage first, and an MCP agent sends any it has on disk that way (SPEC §24) |
| Longest path | 256 bytes of UTF-8 |
| Accepted | `.html`, `.htm`, `.md`, `.markdown`, `.zip`, or a folder: the browser and the CLI send one as a zip |
| Entry resolution | root `index.html`, then root `index.md`, then a lone `.html`, then a nested `index.html`, then a lone `.md`, then a nested `index.md` |
| Rejected | absolute paths, `..`, backslashes, NUL in any archive path |
| Rejected | an archive entry declaring 0 bytes while carrying more than 64 compressed |
| Left out | any file or folder whose name starts with a dot (`.env`, `.git/`, `.DS_Store`), `__MACOSX/`, `node_modules/`, `Thumbs.db`, in a zip and a folder alike; the browser and the CLI say what they left out, and the CLI never follows a symbolic link |
| Stripped | a single shared top-level directory, so `deck/index.html` works |

A zip is sniffed by magic bytes rather than trusted by extension, and the size cap is applied to the **declared** uncompressed size from the central directory before anything is decompressed.

HTML wins over Markdown when a bundle ships both at the root. A bundle with an `index.html` beside an `index.md` has already been compiled, so re-rendering the Markdown would silently discard whatever the author did to the HTML.

---

## A checklist before you publish

- [ ] Every section has an `id`
- [ ] No `http://` or `https://` in any `src` or `href` to an asset
- [ ] Pictures, stylesheets and fonts are files of the bundle, by relative path, or a few lines inline
- [ ] There is an `@media print` block
- [ ] Script-generated containers are empty in the markup
- [ ] `--dry-run` printed the file count, byte count and hash you expected
