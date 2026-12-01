<!-- SPDX-License-Identifier: Apache-2.0 -->

<making-a-document>

- **Ask first:** who the audience is and what they should know or decide by the end; how long the talk is; who presents, and the date; the material to draw from, with the source and date of every number in it; and whether anyone has agreed to be quoted.
- **Never invent:** a number, a chart's data, a date, a quote, a person's words or a person. A quote needs the person's own words and their permission; until then its slide keeps its bracketed placeholder or goes. A picture the person has not supplied stays a bracketed placeholder saying what goes there.
- **Structure:** title, agenda, then the talk in parts, each opened by a section slide: where things stand, the evidence, the lesson, what happens next, and the decision or action you ask for, with the close repeating it. Each slide is a sibling `<section class="slide slide-<type>" id="…" data-title="…"><div class="slide-body">…</div></section>` at 16:9; its speaker notes are an `<aside class="speaker-notes">` straight after it. Keep one idea per slide, and move detail to the notes. The sample shows each main kind of slide (bullets, two columns, chart, comparison, figures, quote, statement, timeline, picture); keep the kinds the talk needs and delete the rest.
- **Write each slide so:** its heading is its point, as a sentence; the body is the evidence, at most five bullets each under a line; a chart's bars, its `aria-label` and the sentence under it say the same numbers; every figure's source and date are in the notes. About one slide a minute.
- **Check:** a number that appears on two slides is the same on both; parts add up to their total (the chart's months to the year's 58 incidents); a before and an after measure the same thing over the same length of time; a percentage is worked from the counts beside it.
- **Replace every example detail:** Halcyra, Morgan Ellis, Adaeze Okafor, the clinics, the incident and ticket counts, the chart's twelve months, the release dates and the Friday freeze.
- **Offer next:** a one-page written summary of the talk, with the decision and its date, for the people who missed it.
- **Logo:** the title slide, and the closing slide where there is one, draw the logo of the design the deck wears, and every other slide carries it small at its foot. Leave them empty; never put an image or another company's logo in.
- **A built-in design's logo is a sample mark**, not your person's: when the deck wears a built-in design, say so as you hand it over, and offer to make their own design from their website or brand (`bs-design`). That brings their real logo to this and every later document.

</making-a-document>

<working-on-the-document>

## What this is

A slide deck for a talk or a meeting: one point per slide, the detail in each slide's speaker notes.

## Who reads it

The audience in the room, and afterwards the people who missed it, who read the slides and the notes together and comment on the slide their question is about.

## Rules

- One point per slide, stated in its heading as a sentence.
- Never invent a number, a quote or a person; a placeholder in brackets stays until the person supplies the real thing.
- A chart's bars, its `aria-label` and its takeaway change together; a figure changed on one slide is changed on every slide and in every note that repeats it.
- Keep slide ids stable, because comments and links point at them.
- Body text stays at the size the deck sets; cut words or split the slide instead of shrinking it.
- **Speaker notes:** Speaker notes are an `<aside class="speaker-notes">` straight after the slide they belong to, as its sibling rather than inside it, holding plain paragraphs. In Markdown, write the same aside as one block of HTML, `<aside class="speaker-notes"><p>…</p></aside>`, on lines of its own after the part it belongs to. Bikeshed shows notes under their slide; a reader can hide them from ⋮, and presenting, printing and slide thumbnails always leave them out. An `aside.notes` inside a slide, as decks made elsewhere write them, counts too.

## When you change it

Say which slides changed and which numbers moved, and publish with a note.

</working-on-the-document>
