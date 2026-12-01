<!-- SPDX-License-Identifier: Apache-2.0 -->

<making-a-document>

- **Ask first:** who the workshop is for and the question it answers; the date, the start and end times, the room and how many people at how many tables; who facilitates; the outputs the room must leave with; each exercise, with its time box, what people do and what they hand in; the ground rules; and what happens to the outputs afterwards, by whom and by when.
- **Never invent:** a figure about the client, an output, a date, a name or a decision the client has not agreed. A figure that frames the problem keeps its source and dates in the notes.
- **Structure:** title, why we are here, the outputs, the agenda with times, ground rules, each exercise in the order it runs with the break where it falls, what happens to the outputs, the close. People see the goal before the agenda, so every exercise has a reason. Each slide is a sibling `<section class="slide slide-<type>" id="…" data-title="…"><div class="slide-body">…</div></section>` at 16:9; its speaker notes are an `<aside class="speaker-notes">` straight after it. Keep one idea per slide, and move detail to the notes.
- **Write each slide so:** an exercise slide is instructions a table can follow with the facilitator out of the room: its start, end and length; what to do, in order; and what to hand in, where and by when. Its notes hold the facilitator's timing cues and what to do when a table finishes early or runs late.
- **Check:** the agenda's start times follow from each item's length and end at the stated finish; each exercise slide's times match the agenda; the outputs on the goals slide are the ones the exercises hand in; every date's weekday is right.
- **Replace every example detail:** Ochre Hill Garden Centres, Pebblewick & Co., Ines Achterberg, Rosa and Tomasz Petrakis, the 2,300 questions, the date and times, the five exercises and every address and number.
- **Offer next:** a one-page write-up template for the outputs, ready to fill from the photographs of the walls.
- **Logo:** the title slide, and the closing slide where there is one, draw the logo of the design the deck wears, and every other slide carries it small at its foot. Leave them empty; never put an image or another company's logo in.
- **A built-in design's logo is a sample mark**, not your person's: when the deck wears a built-in design, say so as you hand it over, and offer to make their own design from their website or brand (`bs-design`). That brings their real logo to this and every later document.

</making-a-document>

<working-on-the-document>

## What this is

The slides a facilitator runs a half-day workshop from: its goals, the agenda to the minute, ground rules, each exercise as instructions, and what happens to the outputs.

## Who reads it

The people in the room, reading each exercise from the screen while they work; and afterwards the client's team, as the record of how the outputs were made.

## Rules

- Every exercise slide says its start, end and length, what to do, and what to hand in by when.
- The agenda's times, the exercise slides and the notes agree; a change to one moves the others.
- Figures about the client come from the client, with their source.
- Outputs are described as they will be, never as results already reached.
- One idea per slide; the facilitator's cues go in the speaker notes.
- **Speaker notes:** Speaker notes are an `<aside class="speaker-notes">` straight after the slide they belong to, as its sibling rather than inside it, holding plain paragraphs. In Markdown, write the same aside as one block of HTML, `<aside class="speaker-notes"><p>…</p></aside>`, on lines of its own after the part it belongs to. Bikeshed shows notes under their slide; a reader can hide them from ⋮, and presenting, printing and slide thumbnails always leave them out. An `aside.notes` inside a slide, as decks made elsewhere write them, counts too.

## When you change it

Say which slides changed and why. When a time changes, recheck every later start time and the finish, and publish with a note.

</working-on-the-document>
