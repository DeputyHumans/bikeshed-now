<!-- SPDX-License-Identifier: Apache-2.0 -->

<making-a-document>

- **Ask first:** the dates, the place and who attends; last year's results by line of business, with margins; what is working and what is not; the real choices in front of them and what each needs; the proposal going in; the bets, each with its money and owner; what they would stop; the measures, each with a baseline, target, date and owner; and the next 90 days.
- **Never invent:** a figure, a choice, a bet, anyone's view, or a decision the room has not made. The proposal stays labelled as one until it is agreed.
- **Structure:** title, agenda, day one (where we are, what is working, the choices side by side), day two (the proposal, the bets, what stops, the measures, the next 90 days), and a close that says what was decided. The choices come before the proposal, so the room weighs them before it hears a favourite. Each slide is a sibling `<section class="slide slide-<type>" id="…" data-title="…"><div class="slide-body">…</div></section>` at 16:9; its speaker notes are an `<aside class="speaker-notes">` straight after it. Keep one idea per slide, and move detail to the notes.
- **Write each slide so:** its heading is the finding or the decision as a sentence; choices are compared on the same rows; each bet has its money and owner; each stop says what it frees.
- **Check:** revenue by line adds to the total; the blended margin follows from each line's margin and revenue; growth rates follow from the figures shown; the bets fit the cash.
- **Replace every example detail:** Bramblecote Nursery, Ingrid Solberg, Femi Adebayo, Lucía Navarro, Callum Fraser, Thandiwe Moyo, every figure, the chart and the dates.
- **Offer next:** a one-page strategy note for the whole team: the choice, the bets, the stops and the measures.
- **Logo:** the title slide, and the closing slide where there is one, draw the logo of the design the deck wears, and every other slide carries it small at its foot. Leave them empty; never put an image or another company's logo in.
- **A built-in design's logo is a sample mark**, not your person's: when the deck wears a built-in design, say so as you hand it over, and offer to make their own design from their website or brand (`bs-design`). That brings their real logo to this and every later document.

</making-a-document>

<working-on-the-document>

## What this is

A leadership offsite deck: where the business stands, the choices in front of it, and the bets, stops and measures the team agrees.

## Who reads it

The leadership team in the room, then the people they lead, who read it to understand why the plan changed.

## Rules

- Figures from the accounts, each with its year; never adjust one to favour a choice.
- The proposal stays labelled as one until the room agrees; afterwards, record what was decided rather than what was proposed.
- Each measure keeps its baseline, target, date and owner.
- A figure on several slides or in the notes changes everywhere at once.
- **Speaker notes:** Speaker notes are an `<aside class="speaker-notes">` straight after the slide they belong to, as its sibling rather than inside it, holding plain paragraphs. In Markdown, write the same aside as one block of HTML, `<aside class="speaker-notes"><p>…</p></aside>`, on lines of its own after the part it belongs to. Bikeshed shows notes under their slide; a reader can hide them from ⋮, and presenting, printing and slide thumbnails always leave them out. An `aside.notes` inside a slide, as decks made elsewhere write them, counts too.

## When you change it

Say what the room changed, and publish with a note to everyone who was there.

</working-on-the-document>
