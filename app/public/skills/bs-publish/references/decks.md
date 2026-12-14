# Slide decks, posts and screens

Read this before you write or convert a slide deck, its speaker notes, or a social post, an ad or a screen made to an exact size.

## Slide decks

A deck is two or more slides, each a `<section class="slide">` with a `data-title`, most of them headed by an `h1`, `h2` or `h3`, written into the HTML as siblings of one parent in the order they are shown. Put nothing on the page but the slides and their speaker notes: an introduction, a word to the presenter, sources and any other words that are not on a slide go in the speaker notes of the slide they belong to, the first slide's for what comes before the deck, so that a reader can hide them and presenting and printing to PDF leave them out. Bikeshed gives a deck its slide list, All slides, arrow keys and slide links only when its slides fill the reader's window, either each a whole window tall or all one landscape shape, 16:9 say, as wide as the window lets it be: `width: min(100%, calc((100vh - 4rem) * 16 / 9))` with `aspect-ratio: 16 / 9` does it on a page with 2rem of padding. It measures the slides once, as the document opens, so never give a slide a width or height in pixels or a `max-width`: a 1280 by 720 slide is too small to count on a large screen, and the deck then gets none of them. Size what is inside a slide from the slide, never in pixels, so that it keeps its composition at every size: give the slide `container-type: size`, and set the type, spacing and pictures of the elements inside it in `cqh`, a hundredth of the slide's height. Let the page itself scroll from slide to slide, with no scroll box of the deck's own and no script that builds, hides, scales or moves the slides: scripts stay off until somebody trusts the document.

A deck that passes gets a slide list beside it, **All slides** (or `o`), the arrow keys, Page Up and Page Down, Home and End, links to a slide (`#slide=5`, or `#` and its `id`), comments that open on their slide, and readers who can follow each other from slide to slide. **Present** fills the screen with the deck and leaves the notes out.

Where the words that are not on a slide go:

- The title page is the first slide.
- What the audience should know before the talk, and how to present it: the first slide's notes.
- A figure's source and date: the notes of the slide that shows it.
- An appendix: slides of its own at the end, or the last slide's notes.

A deck that fills the window, sizes its type from the slide and prints one 16:9 page to a slide:

```html
<style>
  body { margin: 0; }
  .deck { padding: 2rem; }
  .slide, .speaker-notes { width: min(100%, calc((100vh - 4rem) * 16 / 9)); margin: 0 auto 1rem; }
  .slide { container-type: size; aspect-ratio: 16 / 9; overflow: hidden; }
  .slide-body { height: 100%; padding: 7cqh 10cqh; font-size: 4.6cqh; }
  .slide h1 { font-size: 11cqh; } .slide h2 { font-size: 7.6cqh; }
  @page { size: 13.333in 7.5in; margin: 0; }
  @media print { .deck { padding: 0; } .slide { width: 13.333in; height: 7.5in; aspect-ratio: auto; margin: 0; } .slide ~ .slide { break-before: page; } }
</style>
<main class="deck">
  <section class="slide" id="cover" data-title="Q3 review"><div class="slide-body"><h1>…</h1></div></section>
  <aside class="speaker-notes"><p>Before the talk: …</p></aside>
  <section class="slide" id="numbers" data-title="The numbers"><div class="slide-body"><h2>…</h2></div></section>
</main>
```

- Keep the slides siblings: one wrapper around each, `<div><section class="slide">…</section></div>`, makes every slide a deck of one.
- Set a slide's own padding and type on a body inside it, as above: `cqh` on the slide itself measures the box around the slide.
- Never mark anything inside a slide `data-artboard`. Artboards are read before any other rule, so two of them would make the mock-ups the deck.
- On a phone a deck may reflow rather than shrink, as the built-in decks do below 640 px wide.

## Speaker notes

Speaker notes are an `<aside class="speaker-notes">` straight after the slide they belong to, as its sibling rather than inside it, holding plain paragraphs. In Markdown, write the same aside as one block of HTML, `<aside class="speaker-notes"><p>…</p></aside>`, on lines of its own after the part it belongs to. Bikeshed shows notes under their slide; a reader can hide them from ⋮, and presenting, printing and slide thumbnails always leave them out. An `aside.notes` inside a slide, as decks made elsewhere write them, counts too.

A deck made from a template arrives with notes after each slide. Keep them, and put the source of every figure there.

## Decks made elsewhere

Bikeshed also reads decks made elsewhere: elements with the class `slide`, at least half of them with a heading; `<section>`s carrying `data-title`; three or more sibling `<section>`s that share a class or all carry an `id`; and Marp's output. Slides are read in document order and named by their `data-title`, else their first `h1`–`h3`. Converting one, keep its markup and bring its sizes and its loose words in line with the first paragraph of this file.

## Posts, ads and screens: artboards

An element marked `data-artboard="<width>x<height>"`, in CSS pixels (an `x` or a `×`, each side 16 to 4096), is an artboard: a social post, an ad or a screen made to that exact size. Name it with `data-title`, else its first heading names it:

```html
<div data-artboard="1080x1350" data-title="Spring opening, portrait post">…</div>
<div data-artboard="1080x1920" data-title="Spring opening, story">…</div>
```

- Two or more are read as the document's slides, in document order, before any other slide rule, and page in the viewer like slides only when each fits the reader's window as a slide must, which at their exact size they seldom do and need not: they are made to be downloaded. One inside another is the outer one's content.
- ⋮ → **Download → Images…** lists them with their sizes and gives each as a PNG of exactly that size, or twice it, several as one zip, whatever size the reader's window shows it at. You cannot download them for your person: tell them where it is.
- Never change the size of an artboard a template gave you. Give each its declared width and height in CSS, and size its type in pixels relative to it, never to the window.
- Keep inside each platform's safe zone: text at least 32 px for every 1080 px of width, nothing that matters in the outer 5 per cent, and a tall story's top 14 per cent and bottom 20 per cent clear. On a phone screen, body text is 16 px and labels at least 12. Design rule D-62, in https://<deployment>/skills/bs-design/references/design-rules.md, has the numbers for phone and web app screens.
- Around the artboards, a short heading and notes for the person, what each is for and where it goes, styled like any page.
