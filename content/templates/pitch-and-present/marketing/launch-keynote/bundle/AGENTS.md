<!-- SPDX-License-Identifier: Apache-2.0 -->

<making-a-document>

- **Ask first:** the product and the one sentence that names it; the event, its city and date, and who presents; the story of the problem as it happened, and whether everyone in it agrees to its telling; the three moments the product is for, with a screenshot of each; the price, who can have it and from when; and what the room should do next, with the address it goes to.
- **Never invent:** a story, a survey or pilot figure, a price, a date, a customer's words or a screenshot. A figure with no source stays off; words without permission and a screenshot not yet supplied stay as bracketed placeholders.
- **Structure:** title, the story, what it lacked, how often it happens, the reveal, the three moments, the pilot, a customer's words, the price, who can have it when, what to do next, the close. The product's name first appears on the reveal, so the room hears the problem before the answer. Each slide is a sibling `<section class="slide slide-<type>" id="…" data-title="…"><div class="slide-body">…</div></section>` at 16:9; its speaker notes are an `<aside class="speaker-notes">` straight after it. Keep one idea per slide, and move detail to the notes.
- **Write each slide so:** its heading says what happens, in words a customer would use, and the screen shows only what the presenter is talking about. Each moment is one screenshot and one caption. The price is said once, plainly. The notes say what to do on stage as well as what to say.
- **Check:** every figure's source and date are in its note or the speaker notes; the pilot's counts and dates agree wherever they appear; a yearly price is the monthly price times the months it claims; every date on the availability slide is one the team has agreed.
- **Replace every example detail:** Larchmere and Larchmere Intake, Noor Haddad, the ring and its story, the survey of 312 shops, the pilot of 38 shops and 4,120 repairs, the $49 and $490 prices, the dates, stand 1140 and every address.
- **Offer next:** a one-page launch note with the same facts, for the press table and the website.
- **Logo:** the title slide, and the closing slide where there is one, draw the logo of the design the deck wears, and every other slide carries it small at its foot. Leave them empty; never put an image or another company's logo in.
- **A built-in design's logo is a sample mark**, not your person's: when the deck wears a built-in design, say so as you hand it over, and offer to make their own design from their website or brand (`bs-design`). That brings their real logo to this and every later document.

</making-a-document>

<working-on-the-document>

## What this is

The slides for a product launch given on stage: the problem in one story, the reveal, three moments on screen, the price and when it ships, and what the audience does next.

## Who reads it

The audience in the room, and afterwards the people who watch the recording or are sent the slides: customers, the press and the company's own staff.

## Rules

- Facts only from the person: every figure with its source and date, every date one the team has agreed.
- A customer's words only with their permission, exactly as given; otherwise the slide stays a placeholder or goes.
- Screenshots are the person's own, of the product as it ships, never a mock-up passed off as one.
- The product's name stays off the slides until the reveal.
- One idea per slide; the detail and the stage directions go in the speaker notes.
- **Slides:** A deck is two or more slides, each a `<section class="slide">` with a `data-title`, most of them headed by an `h1`, `h2` or `h3`, written into the HTML as siblings of one parent in the order they are shown. Put nothing on the page but the slides and their speaker notes: an introduction, a word to the presenter, sources and any other words that are not on a slide go in the speaker notes of the slide they belong to, the first slide's for what comes before the deck, so that a reader can hide them and presenting and printing to PDF leave them out. Bikeshed gives a deck its slide list, All slides, arrow keys and slide links only when its slides fill the reader's window, either each a whole window tall or all one landscape shape, 16:9 say, as wide as the window lets it be: `width: min(100%, calc((100vh - 4rem) * 16 / 9))` with `aspect-ratio: 16 / 9` does it on a page with 2rem of padding. It measures the slides once, as the document opens, so never give a slide a width or height in pixels or a `max-width`: a 1280 by 720 slide is too small to count on a large screen, and the deck then gets none of them. Size what is inside a slide from the slide, never in pixels, so that it keeps its composition at every size: give the slide `container-type: size`, and set the type, spacing and pictures of the elements inside it in `cqh`, a hundredth of the slide's height. Let the page itself scroll from slide to slide, with no scroll box of the deck's own and no script that builds, hides, scales or moves the slides: scripts stay off until somebody trusts the document.
- **Speaker notes:** Speaker notes are an `<aside class="speaker-notes">` straight after the slide they belong to, as its sibling rather than inside it, holding plain paragraphs. In Markdown, write the same aside as one block of HTML, `<aside class="speaker-notes"><p>…</p></aside>`, on lines of its own after the part it belongs to. Bikeshed shows notes under their slide; a reader can hide them from ⋮, and presenting, printing and slide thumbnails always leave them out. An `aside.notes` inside a slide, as decks made elsewhere write them, counts too.

## When you change it

Say which slides changed and why. When a price or a date changes, change it everywhere it appears, and publish with a note.

</working-on-the-document>
