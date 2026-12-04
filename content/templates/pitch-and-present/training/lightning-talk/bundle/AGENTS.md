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
- **Slides:** A deck is two or more slides, each a `<section class="slide">` with a `data-title`, most of them headed by an `h1`, `h2` or `h3`, written into the HTML as siblings of one parent in the order they are shown. Put nothing on the page but the slides and their speaker notes: an introduction, a word to the presenter, sources and any other words that are not on a slide go in the speaker notes of the slide they belong to, the first slide's for what comes before the deck, so that a reader can hide them and presenting and printing to PDF leave them out. Bikeshed gives a deck its slide list, All slides, arrow keys and slide links only when its slides fill the reader's window, either each a whole window tall or all one landscape shape, 16:9 say, as wide as the window lets it be: `width: min(100%, calc((100vh - 4rem) * 16 / 9))` with `aspect-ratio: 16 / 9` does it on a page with 2rem of padding. It measures the slides once, as the document opens, so never give a slide a width or height in pixels or a `max-width`: a 1280 by 720 slide is too small to count on a large screen, and the deck then gets none of them. Size what is inside a slide from the slide, never in pixels, so that it keeps its composition at every size: give the slide `container-type: size`, and set the type, spacing and pictures of the elements inside it in `cqh`, a hundredth of the slide's height. Let the page itself scroll from slide to slide, with no scroll box of the deck's own and no script that builds, hides, scales or moves the slides: scripts stay off until somebody trusts the document.
- **Speaker notes:** Speaker notes are an `<aside class="speaker-notes">` straight after the slide they belong to, as its sibling rather than inside it, holding plain paragraphs. In Markdown, write the same aside as one block of HTML, `<aside class="speaker-notes"><p>…</p></aside>`, on lines of its own after the part it belongs to. Bikeshed shows notes under their slide; a reader can hide them from ⋮, and presenting, printing and slide thumbnails always leave them out. An `aside.notes` inside a slide, as decks made elsewhere write them, counts too.

## When you change it

Say which slides changed, and publish with a note.

</working-on-the-document>
