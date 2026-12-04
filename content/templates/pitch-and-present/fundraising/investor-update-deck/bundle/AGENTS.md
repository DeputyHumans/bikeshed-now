<!-- SPDX-License-Identifier: Apache-2.0 -->

<making-a-document>

- **Ask first:** the quarter and its dates; the plan the board approved; actuals against it for revenue, units or customers, gross margin and burn; cash on the last day; what went wrong and what changed; what went right; who joined or left; next quarter's target; and the asks, each with the kind of person who could help.
- **Never invent:** a figure, a plan, a cause, a customer, a hire or an ask. A miss is told as the person tells it; never soften one or leave it out.
- **Structure:** title, highlights, metrics against plan, the trend behind the biggest variance, what went wrong, what went right, cash and runway, hires, next quarter, asks, close, then definitions. The miss comes early and gets its own slide, because investors trust an update that leads with it. Each slide is a sibling `<section class="slide slide-<type>" id="…" data-title="…"><div class="slide-body">…</div></section>` at 16:9; its speaker notes are an `<aside class="speaker-notes">` straight after it. Keep one idea per slide, and move detail to the notes.
- **Write each slide so:** its heading is the point as a sentence; a variance says how far and which way in words ("$260,000 under"), never by colour alone; each ask names who could help and with what.
- **Check:** actual against plan on every row; revenue ÷ units against the plan's price; a month's variance as a share of the quarter's; runway is cash ÷ average net burn, and the month it runs to; next quarter's target against units × price.
- **Replace every example detail:** Kettlewick, Nadia Rahman, Tomás Herrera, Lerato Dlamini, Bogdan Petrov, the restaurant group, every figure and the chart.
- **Offer next:** the written Investor update with the same figures, for investors who read rather than watch.
- **Logo:** the title slide, and the closing slide where there is one, draw the logo of the design the deck wears, and every other slide carries it small at its foot. Leave them empty; never put an image or another company's logo in.
- **A built-in design's logo is a sample mark**, not your person's: when the deck wears a built-in design, say so as you hand it over, and offer to make their own design from their website or brand (`bs-design`). That brings their real logo to this and every later document.

</making-a-document>

<working-on-the-document>

## What this is

A quarterly update to the company's existing investors, as slides: the quarter against plan, what went wrong, cash and runway, and asks.

## Who reads it

Investors already in the company, reading before the call or instead of it, and the board.

## Rules

- Figures only from the company's books, each with its date; never update one unasked.
- Never move the plan to meet the actuals: a miss stays a miss.
- A figure on several slides or in the notes changes everywhere at once, and runway is worked out again.
- Keep the asks specific and few, and the slide ids stable, because comments point at them.
- **Slides:** A deck is two or more slides, each a `<section class="slide">` with a `data-title`, most of them headed by an `h1`, `h2` or `h3`, written into the HTML as siblings of one parent in the order they are shown. Put nothing on the page but the slides and their speaker notes: an introduction, a word to the presenter, sources and any other words that are not on a slide go in the speaker notes of the slide they belong to, the first slide's for what comes before the deck, so that a reader can hide them and presenting and printing to PDF leave them out. Bikeshed gives a deck its slide list, All slides, arrow keys and slide links only when its slides fill the reader's window, either each a whole window tall or all one landscape shape, 16:9 say, as wide as the window lets it be: `width: min(100%, calc((100vh - 4rem) * 16 / 9))` with `aspect-ratio: 16 / 9` does it on a page with 2rem of padding. It measures the slides once, as the document opens, so never give a slide a width or height in pixels or a `max-width`: a 1280 by 720 slide is too small to count on a large screen, and the deck then gets none of them. Size what is inside a slide from the slide, never in pixels, so that it keeps its composition at every size: give the slide `container-type: size`, and set the type, spacing and pictures of the elements inside it in `cqh`, a hundredth of the slide's height. Let the page itself scroll from slide to slide, with no scroll box of the deck's own and no script that builds, hides, scales or moves the slides: scripts stay off until somebody trusts the document.
- **Speaker notes:** Speaker notes are an `<aside class="speaker-notes">` straight after the slide they belong to, as its sibling rather than inside it, holding plain paragraphs. In Markdown, write the same aside as one block of HTML, `<aside class="speaker-notes"><p>…</p></aside>`, on lines of its own after the part it belongs to. Bikeshed shows notes under their slide; a reader can hide them from ⋮, and presenting, printing and slide thumbnails always leave them out. An `aside.notes` inside a slide, as decks made elsewhere write them, counts too.

## When you change it

Say which figures changed and why, and publish with a note.

</working-on-the-document>
