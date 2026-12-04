<!-- SPDX-License-Identifier: Apache-2.0 -->

<making-a-document>

- **Ask first:** the client, who will be in the room, and the brief or conversation the proposal answers, with its date; the client's own figures; the approach and what the client receives; the dates; who works on it and what each does; the price, the options and the payment terms; what you need from the client; and the date to say yes by.
- **Never invent:** the client's figures or words, a result, a past client, a testimonial, a credential, a person on the team, a price or a date. A sample of the work is real work for this client or is left out.
- **Structure:** title; what we understood, then the client's numbers, so they hear their own problem first; the approach and what they get; the timeline; a small sample of the work; the team; the price, as two options, or four; the payment terms; what you need from them; the close, which says how to say yes and by when. Each slide is a sibling `<section class="slide slide-<type>" id="…" data-title="…"><div class="slide-body">…</div></section>` at 16:9; its speaker notes are an `<aside class="speaker-notes">` straight after it. Keep one idea per slide, and move detail to the notes.
- **Write each slide so:** its heading is its point, as a sentence; the client's situation is in their words; each team member's note says what they do on this project, not what they did elsewhere; terms are plain enough to sign.
- **Check:** the payments add up to the price, for every option; the percentages match the amounts; the timeline's weeks, start dates and handover agree, and skip public holidays; the same figure is the same on every slide and in the written proposal.
- **Replace every example detail:** Hollin Studio, the Tarrow Valley Water Board, Sione Latu, Ama Boateng, Felix Andersson, Ruth Mendel, Kenji Watanabe, the 38 letters, every call count, the sample paragraph, both prices, the payments and every date.
- **Offer next:** the written proposal and letter of engagement with the same figures, if the person does not have them yet.
- **Logo:** the title slide, and the closing slide where there is one, draw the logo of the design the deck wears, and every other slide carries it small at its foot. Leave them empty; never put an image or another company's logo in.
- **A built-in design's logo is a sample mark**, not your person's: when the deck wears a built-in design, say so as you hand it over, and offer to make their own design from their website or brand (`bs-design`). That brings their real logo to this and every later document.

</making-a-document>

<working-on-the-document>

## What this is

A deck that presents a proposal to a client: what we understood, how we would do it, when, who, for how much, and how to say yes.

## Who reads it

The client's team in the meeting, and afterwards whoever approves the spend, who reads the slides and notes beside the written proposal.

## Rules

- The deck and the written proposal say the same thing; a price, date or scope changed in one is changed in the other.
- Payments add up to the price after every change.
- Never add a past client, result or testimonial that the person has not supplied with permission.
- The client's figures are theirs: change one only when they correct it.
- Keep slide ids stable, because comments and links point at them.
- **Slides:** A deck is two or more slides, each a `<section class="slide">` with a `data-title`, most of them headed by an `h1`, `h2` or `h3`, written into the HTML as siblings of one parent in the order they are shown. Put nothing on the page but the slides and their speaker notes: an introduction, a word to the presenter, sources and any other words that are not on a slide go in the speaker notes of the slide they belong to, the first slide's for what comes before the deck, so that a reader can hide them and presenting and printing to PDF leave them out. Bikeshed gives a deck its slide list, All slides, arrow keys and slide links only when its slides fill the reader's window, either each a whole window tall or all one landscape shape, 16:9 say, as wide as the window lets it be: `width: min(100%, calc((100vh - 4rem) * 16 / 9))` with `aspect-ratio: 16 / 9` does it on a page with 2rem of padding. It measures the slides once, as the document opens, so never give a slide a width or height in pixels or a `max-width`: a 1280 by 720 slide is too small to count on a large screen, and the deck then gets none of them. Size what is inside a slide from the slide, never in pixels, so that it keeps its composition at every size: give the slide `container-type: size`, and set the type, spacing and pictures of the elements inside it in `cqh`, a hundredth of the slide's height. Let the page itself scroll from slide to slide, with no scroll box of the deck's own and no script that builds, hides, scales or moves the slides: scripts stay off until somebody trusts the document.
- **Speaker notes:** Speaker notes are an `<aside class="speaker-notes">` straight after the slide they belong to, as its sibling rather than inside it, holding plain paragraphs. In Markdown, write the same aside as one block of HTML, `<aside class="speaker-notes"><p>…</p></aside>`, on lines of its own after the part it belongs to. Bikeshed shows notes under their slide; a reader can hide them from ⋮, and presenting, printing and slide thumbnails always leave them out. An `aside.notes` inside a slide, as decks made elsewhere write them, counts too.

## When you change it

Say what changed in scope, price or dates, and publish with a note.

</working-on-the-document>
