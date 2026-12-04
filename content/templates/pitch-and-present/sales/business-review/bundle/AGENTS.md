<!-- SPDX-License-Identifier: Apache-2.0 -->

<making-a-document>

- **Ask first:** the customer, the quarter, and who will be in the room; the goals agreed at the last review, word for word; this quarter's figures and last quarter's, from the system of record, with how each is counted; what went wrong and what was changed after it; what is planned next quarter; the decisions you need and when; and the contract's end date and renewal terms.
- **Never invent:** a figure, a goal, a reason for a miss, a fix that was not made, a date, a price or a customer's words. A goal missed is shown as missed; a figure you do not have is asked for, not estimated.
- **Structure:** title; agenda; the goals agreed last time; the scorecard against them, so the customer sees the result before the detail; usage; the measure that moved most, as a chart; one finding worth deciding on; what went wrong and what changed; next quarter; the decisions with their dates; the renewal terms; the close; how each figure is counted, as an appendix. Each slide is a sibling `<section class="slide slide-<type>" id="…" data-title="…"><div class="slide-body">…</div></section>` at 16:9; its speaker notes are an `<aside class="speaker-notes">` straight after it. Keep one idea per slide, and move detail to the notes.
- **Write each slide so:** its heading is the result, as a sentence, good or bad; a miss is called a miss; each issue says what happened and what changed after it; every figure's counts are in the notes, so a percentage can be checked.
- **Check:** each percentage from its counts; months add up to the quarter; the scorecard, the chart and the figures agree; a price change is worked from today's price; the timeline's dates follow from the decision dates.
- **Replace every example detail:** Pellwood Linen, Alder Quay Hotels and its four hotels, Rafael Sousa, Wanjiru Kamau, Lena Fischer, Ayesha Siddiqui, every count and percentage, the incidents, the prices and every date.
- **Offer next:** a written summary of the review for the customer, with the decisions, their owners and their dates, to send the same day.
- **Logo:** the title slide, and the closing slide where there is one, draw the logo of the design the deck wears, and every other slide carries it small at its foot. Leave them empty; never put an image or another company's logo in.
- **A built-in design's logo is a sample mark**, not your person's: when the deck wears a built-in design, say so as you hand it over, and offer to make their own design from their website or brand (`bs-design`). That brings their real logo to this and every later document.

</making-a-document>

<working-on-the-document>

## What this is

A quarterly business review with one customer: the goals agreed last time, the results against them, what went wrong, what comes next and what needs deciding.

## Who reads it

The customer's team in the review, and afterwards their managers and procurement, who read it without anyone presenting and judge the supplier by it.

## Rules

- Goals stay word for word as agreed; a goal is changed only at a review, and the change is recorded.
- Every figure has its counts and source in the notes, and is counted the way the appendix says, the same as last quarter.
- A miss stays on the scorecard as a miss; never soften it by changing the measure.
- A figure changed on one slide is changed on every slide and note that repeats it.
- Keep slide ids stable, because comments and links point at them.
- **Slides:** A deck is two or more slides, each a `<section class="slide">` with a `data-title`, most of them headed by an `h1`, `h2` or `h3`, written into the HTML as siblings of one parent in the order they are shown. Put nothing on the page but the slides and their speaker notes: an introduction, a word to the presenter, sources and any other words that are not on a slide go in the speaker notes of the slide they belong to, the first slide's for what comes before the deck, so that a reader can hide them and presenting and printing to PDF leave them out. Bikeshed gives a deck its slide list, All slides, arrow keys and slide links only when its slides fill the reader's window, either each a whole window tall or all one landscape shape, 16:9 say, as wide as the window lets it be: `width: min(100%, calc((100vh - 4rem) * 16 / 9))` with `aspect-ratio: 16 / 9` does it on a page with 2rem of padding. It measures the slides once, as the document opens, so never give a slide a width or height in pixels or a `max-width`: a 1280 by 720 slide is too small to count on a large screen, and the deck then gets none of them. Size what is inside a slide from the slide, never in pixels, so that it keeps its composition at every size: give the slide `container-type: size`, and set the type, spacing and pictures of the elements inside it in `cqh`, a hundredth of the slide's height. Let the page itself scroll from slide to slide, with no scroll box of the deck's own and no script that builds, hides, scales or moves the slides: scripts stay off until somebody trusts the document.
- **Speaker notes:** Speaker notes are an `<aside class="speaker-notes">` straight after the slide they belong to, as its sibling rather than inside it, holding plain paragraphs. In Markdown, write the same aside as one block of HTML, `<aside class="speaker-notes"><p>…</p></aside>`, on lines of its own after the part it belongs to. Bikeshed shows notes under their slide; a reader can hide them from ⋮, and presenting, printing and slide thumbnails always leave them out. An `aside.notes` inside a slide, as decks made elsewhere write them, counts too.

## When you change it

Say which figures, goals or dates changed and why, and publish with a note.

</working-on-the-document>
