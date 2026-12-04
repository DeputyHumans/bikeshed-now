<!-- SPDX-License-Identifier: Apache-2.0 -->

<making-a-document>

- **Ask first:** the new starter's role, team and start date; who presents; the first day's timetable; what the organisation does, in a sentence, with two or three figures and their source; how work flows through the team; the tools they will use; who they should ask about what; the plan for the first two weeks; what good looks like and by when; the rules that are never bent; and a floor plan, if there is one.
- **Never invent:** a person, a name, a role, a figure, a tool, a rule, a date or an expectation. A target someone has not set stays out; a picture the person has not supplied stays a bracketed placeholder.
- **Structure:** title; today's timetable, so the first hour is calm; who we are, in figures; the one idea the organisation runs on; how work flows; where things are; the tools; who to ask; the first two weeks; what good looks like, early and later; the few things never done; the close, which says what happens next. Each slide is a sibling `<section class="slide slide-<type>" id="…" data-title="…"><div class="slide-body">…</div></section>` at 16:9; its speaker notes are an `<aside class="speaker-notes">` straight after it. Keep one idea per slide, and move detail to the notes.
- **Write each slide so:** a new starter can act on it without asking; names are names, not job titles alone; every date and time is exact; expectations say what good looks like, not how fast to go.
- **Check:** the first day's times run in order; the two weeks' dates fall on working days and match the start date; each person on the "who to ask" slide is named the same wherever they appear; a figure for what good looks like has its source.
- **Replace every example detail:** Corriebeck Seeds, Grace Mwangi, Dev Kapoor, Marisol Ortega, Henrik Olsen, the timetable, the 1,400 varieties, 61,000 customers and 68%, the tools and the channel name, the dates, the targets and the $40 refund limit.
- **Offer next:** a one-page first-week checklist for the new starter, with each item's owner.
- **Logo:** the title slide, and the closing slide where there is one, draw the logo of the design the deck wears, and every other slide carries it small at its foot. Leave them empty; never put an image or another company's logo in.
- **A built-in design's logo is a sample mark**, not your person's: when the deck wears a built-in design, say so as you hand it over, and offer to make their own design from their website or brand (`bs-design`). That brings their real logo to this and every later document.

</making-a-document>

<working-on-the-document>

## What this is

A first-day deck for a new starter: what the organisation does, how work flows, the tools, who to ask, the first two weeks and what good looks like.

## Who reads it

The new starter, on their first day and again in their first weeks, and the colleagues who welcome them; it is often read alone, without anyone presenting.

## Rules

- Write for someone who knows nothing yet: no team jargon or abbreviation left unexplained.
- Expectations are the ones the manager set, with their source; never raise a target in the deck.
- Names, roles and channels change with the team; check them before every new starter.
- A floor plan or photograph is the person's own, or a bracketed placeholder.
- Keep slide ids stable, because comments and links point at them.
- **Slides:** A deck is two or more slides, each a `<section class="slide">` with a `data-title`, most of them headed by an `h1`, `h2` or `h3`, written into the HTML as siblings of one parent in the order they are shown. Put nothing on the page but the slides and their speaker notes: an introduction, a word to the presenter, sources and any other words that are not on a slide go in the speaker notes of the slide they belong to, the first slide's for what comes before the deck, so that a reader can hide them and presenting and printing to PDF leave them out. Bikeshed gives a deck its slide list, All slides, arrow keys and slide links only when its slides fill the reader's window, either each a whole window tall or all one landscape shape, 16:9 say, as wide as the window lets it be: `width: min(100%, calc((100vh - 4rem) * 16 / 9))` with `aspect-ratio: 16 / 9` does it on a page with 2rem of padding. It measures the slides once, as the document opens, so never give a slide a width or height in pixels or a `max-width`: a 1280 by 720 slide is too small to count on a large screen, and the deck then gets none of them. Size what is inside a slide from the slide, never in pixels, so that it keeps its composition at every size: give the slide `container-type: size`, and set the type, spacing and pictures of the elements inside it in `cqh`, a hundredth of the slide's height. Let the page itself scroll from slide to slide, with no scroll box of the deck's own and no script that builds, hides, scales or moves the slides: scripts stay off until somebody trusts the document.
- **Speaker notes:** Speaker notes are an `<aside class="speaker-notes">` straight after the slide they belong to, as its sibling rather than inside it, holding plain paragraphs. In Markdown, write the same aside as one block of HTML, `<aside class="speaker-notes"><p>…</p></aside>`, on lines of its own after the part it belongs to. Bikeshed shows notes under their slide; a reader can hide them from ⋮, and presenting, printing and slide thumbnails always leave them out. An `aside.notes` inside a slide, as decks made elsewhere write them, counts too.

## When you change it

Say which people, dates or expectations changed, and publish with a note.

</working-on-the-document>
