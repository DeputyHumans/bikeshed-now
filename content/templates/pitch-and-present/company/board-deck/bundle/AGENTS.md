<!-- SPDX-License-Identifier: Apache-2.0 -->

<making-a-document>

- **Ask first:** the meeting's date and who presents; the decisions needed, each with the recommendation and what it commits; the KPIs the board tracks, with their budgets; the year to date against budget; the risks, each with an owner and a next step; the budget or plan up for approval, with its assumptions; and what belongs in the appendix.
- **Never invent:** a figure, a budget, a risk, an owner, a resolution or a vote. Say which figures are unaudited.
- **Structure:** title, summary, decisions, KPIs, the trend behind the main variance, financials against budget, risks, the case for each decision, the budget, the votes, then an appendix. Decisions come up front, so the board reads everything after them as the case for or against. Each slide is a sibling `<section class="slide slide-<type>" id="…" data-title="…"><div class="slide-body">…</div></section>` at 16:9; its speaker notes are an `<aside class="speaker-notes">` straight after it. Keep one idea per slide, and move detail to the notes.
- **Write each slide so:** its heading states the finding as a sentence; a variance is words ("$90,000 over"), never colour alone; each risk has an owner and a next step with a date; the notes hold the arithmetic and the source.
- **Check:** revenue lines add to the total; revenue less costs is EBITDA in both columns; actual against budget on every row; the KPIs agree with the financials; year-end cash is cash now plus EBITDA less capital spending; each payback divides out.
- **Replace every example detail:** Cragmoor Climbing, its gyms, Tanner Street, Tobias Lindqvist, Marguerite Dubois, Rohan Iyer, Kai Nakamura, every figure and the chart.
- **Offer next:** the minutes of the meeting, with each decision and its vote.
- **Logo:** the title slide, and the closing slide where there is one, draw the logo of the design the deck wears, and every other slide carries it small at its foot. Leave them empty; never put an image or another company's logo in.
- **A built-in design's logo is a sample mark**, not your person's: when the deck wears a built-in design, say so as you hand it over, and offer to make their own design from their website or brand (`bs-design`). That brings their real logo to this and every later document.

</making-a-document>

<working-on-the-document>

## What this is

A board meeting deck: the summary and decisions first, then KPIs, financials against budget, risks with owners, the case for each decision, and an appendix.

## Who reads it

Directors before and during the meeting, and later whoever reads the minutes, auditors among them.

## Rules

- Figures from the management accounts, each with its period; say which are unaudited.
- Each decision states the recommendation and what it commits; never present one as already taken.
- A figure on several slides or in the notes changes everywhere at once, and the totals are rechecked.
- Keep the slide ids stable, because the minutes and comments point at them.
- **Slides:** A deck is two or more slides, each a `<section class="slide">` with a `data-title`, most of them headed by an `h1`, `h2` or `h3`, written into the HTML as siblings of one parent in the order they are shown. Put nothing on the page but the slides and their speaker notes: an introduction, a word to the presenter, sources and any other words that are not on a slide go in the speaker notes of the slide they belong to, the first slide's for what comes before the deck, so that a reader can hide them and presenting and printing to PDF leave them out. Bikeshed gives a deck its slide list, All slides, arrow keys and slide links only when its slides fill the reader's window, either each a whole window tall or all one landscape shape, 16:9 say, as wide as the window lets it be: `width: min(100%, calc((100vh - 4rem) * 16 / 9))` with `aspect-ratio: 16 / 9` does it on a page with 2rem of padding. It measures the slides once, as the document opens, so never give a slide a width or height in pixels or a `max-width`: a 1280 by 720 slide is too small to count on a large screen, and the deck then gets none of them. Size what is inside a slide from the slide, never in pixels, so that it keeps its composition at every size: give the slide `container-type: size`, and set the type, spacing and pictures of the elements inside it in `cqh`, a hundredth of the slide's height. Let the page itself scroll from slide to slide, with no scroll box of the deck's own and no script that builds, hides, scales or moves the slides: scripts stay off until somebody trusts the document.
- **Speaker notes:** Speaker notes are an `<aside class="speaker-notes">` straight after the slide they belong to, as its sibling rather than inside it, holding plain paragraphs. In Markdown, write the same aside as one block of HTML, `<aside class="speaker-notes"><p>…</p></aside>`, on lines of its own after the part it belongs to. Bikeshed shows notes under their slide; a reader can hide them from ⋮, and presenting, printing and slide thumbnails always leave them out. An `aside.notes` inside a slide, as decks made elsewhere write them, counts too.

## When you change it

Say which figures or recommendations changed since the pack went out, and publish with a note.

</working-on-the-document>
