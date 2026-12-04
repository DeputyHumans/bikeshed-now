<!-- SPDX-License-Identifier: Apache-2.0 -->

<making-a-document>

- **Ask first:** the company in one sentence; the round (amount, timing) and who presents; then the metrics, each with its date and source: recurring revenue by quarter, retention by cohort, gross margin, cost to win a customer and payback, headcount by function today and planned, sales capacity, the plan's milestones, cash and burn, and how the round will be spent.
- **Never invent:** a metric, a cohort, a customer, a quote, a market figure, a person or a milestone. When the person has no figure for a slide, say so and leave the slide out or marked for them. Never estimate, smooth or annualise a part month.
- **Structure:** title, the company and the raise in one line, headline metrics, growth, cohorts, unit economics, how accounts grow, sales capacity, team, headcount, milestones, use of funds, the ask, then definitions as an appendix. The numbers come before the story because an investor at this stage tests them first. Each slide is a sibling `<section class="slide slide-<type>" id="…" data-title="…"><div class="slide-body">…</div></section>` at 16:9; its speaker notes are an `<aside class="speaker-notes">` straight after it. Keep one idea per slide, and move detail to the notes.
- **Write each slide so:** its heading is the claim the figures prove, as a sentence; the body holds the figures; the notes hold the arithmetic and the source. A cohort shows "Not yet" where its period has not passed, never a projection. A chart's values, its legend and its notes change together.
- **Check:** recurring revenue is customers × average contract; growth from existing customers is last year's base × (retention − 100%), and new plus existing is the year's growth; payback is cost to win ÷ (first monthly contract × gross margin); headcount by function adds to the total; use of funds adds to the round and its shares to 100%; runway is cash ÷ planned burn.
- **Replace every example detail:** Riserline, Ifeoma Chukwu, Mateus Albuquerque, Hana Kobayashi, Soraya Haddad, the contractors, every figure and both charts.
- **Offer next:** a one-page metrics sheet with every figure's source, for the investors' diligence.
- **Logo:** the title slide, and the closing slide where there is one, draw the logo of the design the deck wears, and every other slide carries it small at its foot. Leave them empty; never put an image or another company's logo in.
- **A built-in design's logo is a sample mark**, not your person's: when the deck wears a built-in design, say so as you hand it over, and offer to make their own design from their website or brand (`bs-design`). That brings their real logo to this and every later document.

</making-a-document>

<working-on-the-document>

## What this is

A Series A deck led by its metrics, with the arithmetic behind each figure in the speaker notes and the definitions in the appendix.

## Who reads it

Partners at the funds the founders are meeting, who check each figure against the data room, and the company's board.

## Rules

- Figures only from the company's own systems, each with its date. Never estimate, round up or refresh one unasked.
- A figure on several slides, in a chart or in the notes changes everywhere at once, and the checks are rerun.
- Retention, payback and the rest keep the appendix's definitions; if one changes, the slide says so.
- Keep the slide ids stable, because comments point at them.
- **Slides:** A deck is two or more slides, each a `<section class="slide">` with a `data-title`, most of them headed by an `h1`, `h2` or `h3`, written into the HTML as siblings of one parent in the order they are shown. Put nothing on the page but the slides and their speaker notes: an introduction, a word to the presenter, sources and any other words that are not on a slide go in the speaker notes of the slide they belong to, the first slide's for what comes before the deck, so that a reader can hide them and presenting and printing to PDF leave them out. Bikeshed gives a deck its slide list, All slides, arrow keys and slide links only when its slides fill the reader's window, either each a whole window tall or all one landscape shape, 16:9 say, as wide as the window lets it be: `width: min(100%, calc((100vh - 4rem) * 16 / 9))` with `aspect-ratio: 16 / 9` does it on a page with 2rem of padding. It measures the slides once, as the document opens, so never give a slide a width or height in pixels or a `max-width`: a 1280 by 720 slide is too small to count on a large screen, and the deck then gets none of them. Size what is inside a slide from the slide, never in pixels, so that it keeps its composition at every size: give the slide `container-type: size`, and set the type, spacing and pictures of the elements inside it in `cqh`, a hundredth of the slide's height. Let the page itself scroll from slide to slide, with no scroll box of the deck's own and no script that builds, hides, scales or moves the slides: scripts stay off until somebody trusts the document.
- **Speaker notes:** Speaker notes are an `<aside class="speaker-notes">` straight after the slide they belong to, as its sibling rather than inside it, holding plain paragraphs. In Markdown, write the same aside as one block of HTML, `<aside class="speaker-notes"><p>…</p></aside>`, on lines of its own after the part it belongs to. Bikeshed shows notes under their slide; a reader can hide them from ⋮, and presenting, printing and slide thumbnails always leave them out. An `aside.notes` inside a slide, as decks made elsewhere write them, counts too.

## When you change it

Say which figures changed, on which slides, and the date they now run to; publish with a note.

</working-on-the-document>
