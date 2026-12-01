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
- **Speaker notes:** Speaker notes are an `<aside class="speaker-notes">` straight after the slide they belong to, as its sibling rather than inside it, holding plain paragraphs. In Markdown, write the same aside as one block of HTML, `<aside class="speaker-notes"><p>…</p></aside>`, on lines of its own after the part it belongs to. Bikeshed shows notes under their slide; a reader can hide them from ⋮, and presenting, printing and slide thumbnails always leave them out. An `aside.notes` inside a slide, as decks made elsewhere write them, counts too.

## When you change it

Say which figures or recommendations changed since the pack went out, and publish with a note.

</working-on-the-document>
