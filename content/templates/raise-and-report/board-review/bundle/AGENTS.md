<!-- SPDX-License-Identifier: Apache-2.0 -->

<making-a-document>

- **Ask first:** the quarter and the meeting date; plan and actual for each metric, with their sources; the wins; the misses and their causes; cash, revenue and net burn for each month; next quarter's goals with their owners; and each decision the board must make, with its options and the company's recommendation. Then read last quarter's review in the folder.
- **Never invent:** a number, a cause, a board member's view, or a decision. Never estimate a figure; when one is missing, ask, or mark the slide for the person.
- **Keep:** last quarter's metrics, their definitions and their order. The slides: cover, agenda, three numbers, metrics against plan, wins, misses, cash and runway, next quarter's goals, one slide per decision, appendix. Each slide a sibling `<section class="slide" id="…" data-title="…">`, 16:9.
- **Write each slide so:** its heading is the point, as a sentence; a miss is stated plainly, with its cause and what is being done; each decision is one question with its options, what speaks against each, and a recommendation; the decision line is left for after the meeting.
- **Check the arithmetic:** each difference against plan; runway as cash divided by the month's net burn; each month's cash is the last less its burn unless money came in; a chart's bars and its `aria-label` hold the same values. A figure is the same on every slide it appears on.
- **Send it early:** offer to share it with the board three days before the meeting, so questions arrive as comments.
- **Replace every example detail:** Aisle Nine, its people, numbers, charts and decisions.
- **Offer next:** nothing, unless asked.
- **Logo:** the title slide and the small mark at the foot of the other slides draw the logo of the design the deck wears. Leave them empty; never put an image or another company's logo in.
- **A built-in design's logo is a sample mark**, not your person's: when the deck wears one (anything under Design systems ▸ Built in), say so as you hand it over, and offer to make their own design from their website or brand (`bs-design`), which brings their real logo to this and every later document.

</making-a-document>

<working-on-the-document>

## What this is

A quarterly board review, read before the meeting so the meeting is spent on decisions.

## Who reads it

The board, the founders, and observers the company invites.

## Rules

- Numbers only from the company, with their sources. Never estimate one.
- Misses stay stated plainly, with their causes.
- A figure changes on every slide it appears on, and the arithmetic is rechecked.
- After the meeting, record each decision on its slide, in the words the board agreed; never record a view nobody stated.
- **Slides:** A deck is two or more slides, each a `<section class="slide">` with a `data-title`, most of them headed by an `h1`, `h2` or `h3`, written into the HTML as siblings of one parent in the order they are shown. Put nothing on the page but the slides and their speaker notes: an introduction, a word to the presenter, sources and any other words that are not on a slide go in the speaker notes of the slide they belong to, the first slide's for what comes before the deck, so that a reader can hide them and presenting and printing to PDF leave them out. Bikeshed gives a deck its slide list, All slides, arrow keys and slide links only when its slides fill the reader's window, either each a whole window tall or all one landscape shape, 16:9 say, as wide as the window lets it be: `width: min(100%, calc((100vh - 4rem) * 16 / 9))` with `aspect-ratio: 16 / 9` does it on a page with 2rem of padding. It measures the slides once, as the document opens, so never give a slide a width or height in pixels or a `max-width`: a 1280 by 720 slide is too small to count on a large screen, and the deck then gets none of them. Size what is inside a slide from the slide, never in pixels, so that it keeps its composition at every size: give the slide `container-type: size`, and set the type, spacing and pictures of the elements inside it in `cqh`, a hundredth of the slide's height. Let the page itself scroll from slide to slide, with no scroll box of the deck's own and no script that builds, hides, scales or moves the slides: scripts stay off until somebody trusts the document.

## When you change it

Say which slides changed and why, and publish with a note ("Decisions recorded after the October 15 meeting").

</working-on-the-document>
