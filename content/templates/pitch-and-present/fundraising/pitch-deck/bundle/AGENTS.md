<!-- SPDX-License-Identifier: Apache-2.0 -->

<making-a-document>

- **Ask first:** the company and what it does in one sentence; the round (stage, amount, timing) and who presents; then each slide's facts and figures, with where each comes from and its date; and a screenshot of the product, if they have one.
- **Never invent:** a number, a customer, a quote, a source, a competitor's price, a team member or an advisor. When the person has no figure for a slide, say so and leave the slide out or marked for them. Never estimate.
- **Structure:** title, problem, how it works, why now, market, product, traction, business model, competition, team, financials, the ask: the order investors expect, each slide answering the question the one before it raises. Each slide is a sibling `<section class="slide slide-<type>" id="…" data-title="…"><div class="slide-body">…</div></section>` at 16:9; its speaker notes are an `<aside class="speaker-notes">` straight after it. Keep one idea per slide, and move detail to the notes.
- **Write each slide so:** its heading is the point, as a sentence; the body is the evidence; each figure's source and date sit beneath it or in the notes. No superlatives ("best", "leading", "only"); describe competitors in words they would accept. The product slide holds a real screenshot or stays a marked placeholder.
- **Check:** market sizes are stores (or customers) × price; recurring revenue is paying customers × price; payback is cost to win ÷ (price × gross margin); use of funds adds up to the round; runway is what is left ÷ the planned burn. The same figure is the same on every slide and in the notes.
- **Replace every example detail:** Aisle Nine, Ana Ruiz, Sam Okafor, Lee Park, the grocers, every number, the chart's bars and the screenshot placeholder.
- **Offer next:** a one-pager with the same facts, for the investors who ask for something to forward.
- **Logo:** the title slide, and the closing slide where there is one, draw the logo of the design the deck wears, and every other slide carries it small at its foot. Leave them empty; never put an image or another company's logo in.
- **A built-in design's logo is a sample mark**, not your person's: when the deck wears a built-in design, say so as you hand it over, and offer to make their own design from their website or brand (`bs-design`). That brings their real logo to this and every later document.

</making-a-document>

<working-on-the-document>

## What this is

A seed pitch deck for one fundraising round: twelve slides in the order investors expect, with the sources and arithmetic in the speaker notes.

## Who reads it

Investors deciding whether to take a meeting or make an offer, often alone and without a founder there to explain; and the founders' advisers.

## Rules

- Numbers only from the founders, each with its source and date. Never estimate, round up or update one unasked.
- A figure that appears on several slides, or in the notes, changes everywhere at once, and its arithmetic is rechecked.
- No superlatives; competitors described fairly.
- Keep the slide order, one point per slide, and the slide ids, because comments point at them.
- **Slides:** A deck is two or more slides, each a `<section class="slide">` with a `data-title`, most of them headed by an `h1`, `h2` or `h3`, written into the HTML as siblings of one parent in the order they are shown. Put nothing on the page but the slides and their speaker notes: an introduction, a word to the presenter, sources and any other words that are not on a slide go in the speaker notes of the slide they belong to, the first slide's for what comes before the deck, so that a reader can hide them and presenting and printing to PDF leave them out. Bikeshed gives a deck its slide list, All slides, arrow keys and slide links only when its slides fill the reader's window, either each a whole window tall or all one landscape shape, 16:9 say, as wide as the window lets it be: `width: min(100%, calc((100vh - 4rem) * 16 / 9))` with `aspect-ratio: 16 / 9` does it on a page with 2rem of padding. It measures the slides once, as the document opens, so never give a slide a width or height in pixels or a `max-width`: a 1280 by 720 slide is too small to count on a large screen, and the deck then gets none of them. Size what is inside a slide from the slide, never in pixels, so that it keeps its composition at every size: give the slide `container-type: size`, and set the type, spacing and pictures of the elements inside it in `cqh`, a hundredth of the slide's height. Let the page itself scroll from slide to slide, with no scroll box of the deck's own and no script that builds, hides, scales or moves the slides: scripts stay off until somebody trusts the document.
- **Speaker notes:** Speaker notes are an `<aside class="speaker-notes">` straight after the slide they belong to, as its sibling rather than inside it, holding plain paragraphs. In Markdown, write the same aside as one block of HTML, `<aside class="speaker-notes"><p>…</p></aside>`, on lines of its own after the part it belongs to. Bikeshed shows notes under their slide; a reader can hide them from ⋮, and presenting, printing and slide thumbnails always leave them out. An `aside.notes` inside a slide, as decks made elsewhere write them, counts too.

## When you change it

Say which figures changed and on which slides, and publish with a note.

</working-on-the-document>
