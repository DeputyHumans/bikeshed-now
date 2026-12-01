<!-- SPDX-License-Identifier: Apache-2.0 -->

<making-a-document>

- **Ask first:** the buyer, who will be in the room and how long you have; the jobs the buyer said matter most, in their words; their numbers, with where and when they gave them; what each moment of the demo shows, and a screenshot of each; what the product does not do yet; the questions you need answered; and the next step you want, with dates.
- **Never invent:** the buyer's numbers or words, a feature, a date for something not yet built, how fast something is, a result or a customer. A screenshot stays a bracketed placeholder until the person gives you the picture; never draw a screen.
- **Structure:** title; agenda with timings; the buyer's numbers, then their jobs, so the demo is about them; one slide per moment of the demo, in the order of the jobs, each a screenshot that is also the fallback if the live demo fails; what it does not do yet, beside what they do meanwhile; questions both ways; the next step with dates; the close. Each slide is a sibling `<section class="slide slide-<type>" id="…" data-title="…"><div class="slide-body">…</div></section>` at 16:9; its speaker notes are an `<aside class="speaker-notes">` straight after it. Keep one idea per slide, and move detail to the notes.
- **Write each slide so:** its heading says what the buyer will see, as a sentence; a demo slide's caption says what to watch for; its notes say exactly what to do live, on which sample record.
- **Check:** the buyer's percentages are worked from their counts and the counts are in the notes; the agenda's timings add up to the meeting; the next step's dates fall in order; nothing on the not-yet slide is contradicted by a demo slide.
- **Replace every example detail:** Gablework, Brackenmoor Housing Co-operative, Bilal Haddad, Rosa Lindqvist, Kwame Asante, 14 Fernside Row, the 2,310 requests and every figure from them, the plumber and the part, and every date.
- **Offer next:** a short written recap for the people in the room: their jobs, what they saw, what it does not do yet, and the dated next step.
- **Logo:** the title slide, and the closing slide where there is one, draw the logo of the design the deck wears, and every other slide carries it small at its foot. Leave them empty; never put an image or another company's logo in.
- **A built-in design's logo is a sample mark**, not your person's: when the deck wears a built-in design, say so as you hand it over, and offer to make their own design from their website or brand (`bs-design`). That brings their real logo to this and every later document.

</making-a-document>

<working-on-the-document>

## What this is

The slides that frame a live product demo: the buyer's jobs, a screenshot for each moment of the demo, the product's limits, and a dated next step.

## Who reads it

The buyer's team in the room, and afterwards the colleagues they send it to, who never saw the demo and rely on the screenshots, captions and notes.

## Rules

- Each demo slide matches what the live demo shows, in the same order; when the demo changes, its slide and notes change with it.
- A screenshot is the person's own, or a bracketed placeholder; never a drawing of a screen.
- Never remove what the product does not do yet to make it look better; move an item off only when it ships.
- The buyer's numbers are theirs: change one only when they correct it.
- Keep slide ids stable, because comments and links point at them.
- **Speaker notes:** Speaker notes are an `<aside class="speaker-notes">` straight after the slide they belong to, as its sibling rather than inside it, holding plain paragraphs. In Markdown, write the same aside as one block of HTML, `<aside class="speaker-notes"><p>…</p></aside>`, on lines of its own after the part it belongs to. Bikeshed shows notes under their slide; a reader can hide them from ⋮, and presenting, printing and slide thumbnails always leave them out. An `aside.notes` inside a slide, as decks made elsewhere write them, counts too.

## When you change it

Say which demo moments, limits or dates changed, and publish with a note.

</working-on-the-document>
