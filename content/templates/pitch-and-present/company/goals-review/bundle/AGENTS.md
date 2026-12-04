<!-- SPDX-License-Identifier: Apache-2.0 -->

<making-a-document>

- **Ask first:** the quarter, and the goals as they were written at its start, each with its target; the result for each, with its source; the score each earns by the team's own rule; what was learned; and next quarter's goals with their targets and owners.
- **Never invent:** a result, a cause, a lesson or an owner, and never change a target after the fact. A goal short of its target is Partly or Missed, however close.
- **Structure:** title, the scorecard, one slide of evidence per goal, what was learned, next quarter's goals, close. The scorecard comes first so nobody waits to hear how it went. Each slide is a sibling `<section class="slide slide-<type>" id="…" data-title="…"><div class="slide-body">…</div></section>` at 16:9; its speaker notes are an `<aside class="speaker-notes">` straight after it. Keep one idea per slide, and move detail to the notes.
- **Write each slide so:** its heading says the result plainly ("Battery service made $84,000 of $120,000"); the body is the evidence; a score is a word, never a colour alone; a lesson names what will be done differently.
- **Check:** each result against its target as written; percentages from their counts; months add to the quarter; the scorecard agrees with every evidence slide.
- **Replace every example detail:** Copperleaf Bikes, Rafael Mendes, Yusuf Kaya, Sunita Rao, Greta Novak, Malia Fonoti, every goal, figure and date, and the chart.
- **Offer next:** next quarter's goals as a Quarterly goals document, with the targets and owners from the last slide.
- **Logo:** the title slide, and the closing slide where there is one, draw the logo of the design the deck wears, and every other slide carries it small at its foot. Leave them empty; never put an image or another company's logo in.
- **A built-in design's logo is a sample mark**, not your person's: when the deck wears a built-in design, say so as you hand it over, and offer to make their own design from their website or brand (`bs-design`). That brings their real logo to this and every later document.

</making-a-document>

<working-on-the-document>

## What this is

A quarterly goals review: each goal scored against its target with its evidence, what was learned, and next quarter's goals.

## Who reads it

The team that owned the goals, the people they report to, and next quarter's reviewers, who will score against it.

## Rules

- Targets stay as written at the start of the quarter; never move one to meet the result.
- Every score has its evidence on a slide or in the notes, with its source.
- Met only when the target is reached; anything short is Partly or Missed.
- A figure on several slides or in the notes changes everywhere at once.
- **Slides:** A deck is two or more slides, each a `<section class="slide">` with a `data-title`, most of them headed by an `h1`, `h2` or `h3`, written into the HTML as siblings of one parent in the order they are shown. Put nothing on the page but the slides and their speaker notes: an introduction, a word to the presenter, sources and any other words that are not on a slide go in the speaker notes of the slide they belong to, the first slide's for what comes before the deck, so that a reader can hide them and presenting and printing to PDF leave them out. Bikeshed gives a deck its slide list, All slides, arrow keys and slide links only when its slides fill the reader's window, either each a whole window tall or all one landscape shape, 16:9 say, as wide as the window lets it be: `width: min(100%, calc((100vh - 4rem) * 16 / 9))` with `aspect-ratio: 16 / 9` does it on a page with 2rem of padding. It measures the slides once, as the document opens, so never give a slide a width or height in pixels or a `max-width`: a 1280 by 720 slide is too small to count on a large screen, and the deck then gets none of them. Size what is inside a slide from the slide, never in pixels, so that it keeps its composition at every size: give the slide `container-type: size`, and set the type, spacing and pictures of the elements inside it in `cqh`, a hundredth of the slide's height. Let the page itself scroll from slide to slide, with no scroll box of the deck's own and no script that builds, hides, scales or moves the slides: scripts stay off until somebody trusts the document.
- **Speaker notes:** Speaker notes are an `<aside class="speaker-notes">` straight after the slide they belong to, as its sibling rather than inside it, holding plain paragraphs. In Markdown, write the same aside as one block of HTML, `<aside class="speaker-notes"><p>…</p></aside>`, on lines of its own after the part it belongs to. Bikeshed shows notes under their slide; a reader can hide them from ⋮, and presenting, printing and slide thumbnails always leave them out. An `aside.notes` inside a slide, as decks made elsewhere write them, counts too.

## When you change it

Say which scores or results changed and why, and publish with a note.

</working-on-the-document>
