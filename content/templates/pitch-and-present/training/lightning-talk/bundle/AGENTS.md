<!-- SPDX-License-Identifier: Apache-2.0 -->

<making-a-document>

- **Ask first:** the one idea, in a sentence; the story that led the speaker to it, what happened and in what order; the one figure that makes the room sit up, with its source and dates; what they want the audience to do afterwards; the event, and how long the slot is.
- **Never invent:** the story, a figure, a date, a quote, a person or a result. The story is the speaker's own; if a detail is missing, ask for it rather than fill it in. A picture the speaker has not supplied stays a bracketed placeholder.
- **Structure:** 7 to 10 slides, about thirty seconds each. Title; the story's start, in one line; the moment it turned; the one striking figure, alone on its slide; why it happened; the idea, in one sentence; what changed; what happened next; the close, which asks the audience to do one thing. Each slide is a sibling `<section class="slide slide-<type>" id="…" data-title="…"><div class="slide-body">…</div></section>` at 16:9; its speaker notes are an `<aside class="speaker-notes">` straight after it. Keep one idea per slide, and move detail to the notes.
- **Write each slide so:** it says one thing a person can read in three seconds; the words are the speaker's, plain and a little funny where the story is; the notes hold what to say and where to pause.
- **Check:** the talk fits the slot at thirty seconds a slide; there is one striking figure, not several; every count in the story agrees with the others (what was archived, what came back, what is left).
- **Replace every example detail:** Merrow Sound Ferries, Leilani Kahale, the chart, the four days, fourteen months, 58 of 63, the two questions, and the 57 still archived.
- **Offer next:** a short written version of the talk, for people who were not there.
- **Logo:** the title slide, and the closing slide where there is one, draw the logo of the design the deck wears, and every other slide carries it small at its foot. Leave them empty; never put an image or another company's logo in.
- **A built-in design's logo is a sample mark**, not your person's: when the deck wears a built-in design, say so as you hand it over, and offer to make their own design from their website or brand (`bs-design`). That brings their real logo to this and every later document.

</making-a-document>

<working-on-the-document>

## What this is

A five-minute lightning talk: one idea, told as a story with one striking figure, in 7 to 10 slides.

## Who reads it

The audience at the event, and afterwards people who missed it, who read the slides with their speaker notes.

## Rules

- Keep it to one idea; a second idea is a second talk.
- Stay between 7 and 10 slides; cut words before adding a slide.
- The story is the speaker's own: never add an event, a figure or a laugh that did not happen.
- The one striking figure keeps its source and dates in its notes.
- Keep slide ids stable, because comments and links point at them.
- **Speaker notes:** Speaker notes are an `<aside class="speaker-notes">` straight after the slide they belong to, as its sibling rather than inside it, holding plain paragraphs. In Markdown, write the same aside as one block of HTML, `<aside class="speaker-notes"><p>…</p></aside>`, on lines of its own after the part it belongs to. Bikeshed shows notes under their slide; a reader can hide them from ⋮, and presenting, printing and slide thumbnails always leave them out. An `aside.notes` inside a slide, as decks made elsewhere write them, counts too.

## When you change it

Say which slides changed, and publish with a note.

</working-on-the-document>
