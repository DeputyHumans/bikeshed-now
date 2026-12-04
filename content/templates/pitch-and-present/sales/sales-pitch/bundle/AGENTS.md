<!-- SPDX-License-Identifier: Apache-2.0 -->

<making-a-document>

- **Ask first:** the buyer's company, who will be in the room and what each of them cares about; what the buyer told you about their situation, in their numbers, and when; what the product does and what it costs, from the current price list; any customer who has agreed to be quoted; and the next step you want, with dates.
- **Never invent:** the buyer's numbers, a cost you have not worked from their figures, a saving, a result, a customer, a quote, a logo or a price. Proof the person cannot supply stays a bracketed placeholder, or its slide goes. A screenshot stays a bracketed placeholder until the person gives you the picture.
- **Structure:** title; what we heard, then what it costs them, in the buyer's own words and numbers, so the meeting starts with them; the idea in one sentence; how it works, first step to last; what changes and what stays; proof; pricing; what it would cost them and what a trial would measure; the next step with dates; the close. Each slide is a sibling `<section class="slide slide-<type>" id="…" data-title="…"><div class="slide-body">…</div></section>` at 16:9; its speaker notes are an `<aside class="speaker-notes">` straight after it. Keep one idea per slide, and move detail to the notes.
- **Write each slide so:** its heading is its point, as a sentence; the buyer's situation is said the way they said it; every figure has its source and date in the notes; the price slide holds two plans, or four, with none raised above the rest.
- **Check:** the cost is worked from the buyer's figures, with the working in the notes; their price is the plan's price times their shops, seats or sites; the same figure is the same on every slide; the next step's dates fall in order.
- **Replace every example detail:** Claspwork, Ashdown & Mori Jewellers, Ines Carvalho, Priya Raman, the Fairfax Street shop, the 140 repairs, 55 calls, $26 an hour, $11,400, both plans and their prices, and every date.
- **Offer next:** a one-page follow-up for the buyer that repeats their numbers, the price and the next step with its dates.
- **Logo:** the title slide, and the closing slide where there is one, draw the logo of the design the deck wears, and every other slide carries it small at its foot. Leave them empty; never put an image or another company's logo in.
- **A built-in design's logo is a sample mark**, not your person's: when the deck wears a built-in design, say so as you hand it over, and offer to make their own design from their website or brand (`bs-design`). That brings their real logo to this and every later document.

</making-a-document>

<working-on-the-document>

## What this is

A deck for a first meeting with a buyer: their situation and its cost, how the product answers it, the price, and one dated next step.

## Who reads it

The buyer and the colleagues they forward it to, often people who were not in the meeting and read the slides and notes with nobody presenting.

## Rules

- The buyer's numbers are theirs: change one only when they correct it, and say in the notes where the correction came from.
- Never claim a saving or a result. What the product saves is measured in the trial, by the buyer.
- Proof is a real customer's own words, with permission, or a bracketed placeholder.
- Prices come from the current price list; a figure built from a price is reworked when the price changes.
- Keep slide ids stable, because comments and links point at them.
- **Slides:** A deck is two or more slides, each a `<section class="slide">` with a `data-title`, most of them headed by an `h1`, `h2` or `h3`, written into the HTML as siblings of one parent in the order they are shown. Put nothing on the page but the slides and their speaker notes: an introduction, a word to the presenter, sources and any other words that are not on a slide go in the speaker notes of the slide they belong to, the first slide's for what comes before the deck, so that a reader can hide them and presenting and printing to PDF leave them out. Bikeshed gives a deck its slide list, All slides, arrow keys and slide links only when its slides fill the reader's window, either each a whole window tall or all one landscape shape, 16:9 say, as wide as the window lets it be: `width: min(100%, calc((100vh - 4rem) * 16 / 9))` with `aspect-ratio: 16 / 9` does it on a page with 2rem of padding. It measures the slides once, as the document opens, so never give a slide a width or height in pixels or a `max-width`: a 1280 by 720 slide is too small to count on a large screen, and the deck then gets none of them. Size what is inside a slide from the slide, never in pixels, so that it keeps its composition at every size: give the slide `container-type: size`, and set the type, spacing and pictures of the elements inside it in `cqh`, a hundredth of the slide's height. Let the page itself scroll from slide to slide, with no scroll box of the deck's own and no script that builds, hides, scales or moves the slides: scripts stay off until somebody trusts the document.
- **Speaker notes:** Speaker notes are an `<aside class="speaker-notes">` straight after the slide they belong to, as its sibling rather than inside it, holding plain paragraphs. In Markdown, write the same aside as one block of HTML, `<aside class="speaker-notes"><p>…</p></aside>`, on lines of its own after the part it belongs to. Bikeshed shows notes under their slide; a reader can hide them from ⋮, and presenting, printing and slide thumbnails always leave them out. An `aside.notes` inside a slide, as decks made elsewhere write them, counts too.

## When you change it

Say which figures or dates changed and why, and publish with a note.

</working-on-the-document>
