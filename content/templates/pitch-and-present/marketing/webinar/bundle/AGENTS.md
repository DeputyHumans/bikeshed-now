<!-- SPDX-License-Identifier: Apache-2.0 -->

<making-a-document>

- **Ask first:** what the session teaches, in one sentence, and who it is for; the date, time, time zone and length; each speaker's name, role and part; the method's steps in the order people do them; a worked example the team has really done, with its own numbers; the honest cases where the method is the wrong choice; and where the recording and resources will be.
- **Never invent:** a measurement, a step, an example's figures, a speaker, a question from the audience or a result. An example the team has not run stays out; a figure with no source stays off.
- **Structure:** title, agenda with minutes, speakers, why it matters, the method on one slide, the steps two at a time, the worked example as its setup, its run and what it showed, when not to use it, questions, the close. Teaching first, example second, so people see the method work after they have learnt it. Each slide is a sibling `<section class="slide slide-<type>" id="…" data-title="…"><div class="slide-body">…</div></section>` at 16:9; its speaker notes are an `<aside class="speaker-notes">` straight after it. Keep one idea per slide, and move detail to the notes.
- **Write each slide so:** its heading is what the viewer should remember, as a sentence; each step says what to do and how to undo it; the example uses the same words for the steps as the teaching did. The notes carry the commands, thresholds and caveats a viewer would ask about. Promotion stays under a tenth of the slides, here one sentence on the close, and never interrupts the teaching.
- **Check:** the agenda's minutes add to the session's length; the example's figures agree between slides (rows, batches, days, durations); each step's number and name match everywhere; every measurement says where and when it was taken.
- **Replace every example detail:** Tidegate, Ifeoma Brandt, Rahul Lindqvist and Mei Takahashi, the date and time, the six steps if the method differs, the customers table and its 41.6 million rows, the sixteen-day run, the chart values and every address.
- **Offer next:** a one-page checklist of the steps, to send with the recording.
- **Logo:** the title slide, and the closing slide where there is one, draw the logo of the design the deck wears, and every other slide carries it small at its foot. Leave them empty; never put an image or another company's logo in.
- **A built-in design's logo is a sample mark**, not your person's: when the deck wears a built-in design, say so as you hand it over, and offer to make their own design from their website or brand (`bs-design`). That brings their real logo to this and every later document.

</making-a-document>

<working-on-the-document>

## What this is

The slides for an hour-long teaching webinar: the method in steps, one worked example with real figures, when not to use it, and questions.

## Who reads it

Practitioners watching live or from the recording, who will try the method on their own work; and later anyone sent the slides with the recording.

## Rules

- Teaching first. Promotion stays under a tenth of the slides, and never interrupts the method.
- Every measurement and every example figure comes from the person, with where and when it was taken.
- The steps keep the same numbers and names on every slide and in the notes.
- Keep the slide on when not to use it, and keep it honest.
- One idea per slide; commands, thresholds and caveats go in the speaker notes.
- **Speaker notes:** Speaker notes are an `<aside class="speaker-notes">` straight after the slide they belong to, as its sibling rather than inside it, holding plain paragraphs. In Markdown, write the same aside as one block of HTML, `<aside class="speaker-notes"><p>…</p></aside>`, on lines of its own after the part it belongs to. Bikeshed shows notes under their slide; a reader can hide them from ⋮, and presenting, printing and slide thumbnails always leave them out. An `aside.notes` inside a slide, as decks made elsewhere write them, counts too.

## When you change it

Say which slides changed and why. If a step changes, change the overview, its own slide and the example's table together, recheck the agenda's minutes, and publish with a note.

</working-on-the-document>
