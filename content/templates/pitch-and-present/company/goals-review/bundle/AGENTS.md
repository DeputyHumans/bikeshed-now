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
- **Speaker notes:** Speaker notes are an `<aside class="speaker-notes">` straight after the slide they belong to, as its sibling rather than inside it, holding plain paragraphs. In Markdown, write the same aside as one block of HTML, `<aside class="speaker-notes"><p>…</p></aside>`, on lines of its own after the part it belongs to. Bikeshed shows notes under their slide; a reader can hide them from ⋮, and presenting, printing and slide thumbnails always leave them out. An `aside.notes` inside a slide, as decks made elsewhere write them, counts too.

## When you change it

Say which scores or results changed and why, and publish with a note.

</working-on-the-document>
