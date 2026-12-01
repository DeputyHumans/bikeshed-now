<!-- SPDX-License-Identifier: Apache-2.0 -->

<making-a-document>

- **Ask first:** the client, the question the engagement answered and the date of the meeting; the answer in one sentence; what the answer rests on (files, interviews, trials, with dates); each finding and the evidence behind it; each recommendation with its value, its effort and what it saves; the roadmap's steps and dates; what it takes and what it does not; and the decisions the client must make now.
- **Never invent:** a finding, a figure, a saving, a trial result, a date, a cost or a recommendation. A saving that is an estimate says so in the notes, with how it was worked out. What the work could not show is said plainly.
- **Structure:** title, the answer, what it rests on, the findings one to a slide, what the problem costs, the recommendations ranked, the roadmap, what it takes, the decisions, the close, and the method as an appendix. The answer comes first, so leaders read every finding as evidence for or against it. Each slide is a sibling `<section class="slide slide-<type>" id="…" data-title="…"><div class="slide-body">…</div></section>` at 16:9; its speaker notes are an `<aside class="speaker-notes">` straight after it. Keep one idea per slide, and move detail to the notes.
- **Write each slide so:** its heading is the finding or the recommendation, as a sentence a leader could repeat; the body is the evidence; the notes say where each figure comes from and how it was counted. Recommendations name what not to do as well as what to do.
- **Check:** the parts of every breakdown add to its total; the savings add to the gap between today and the target; counts and percentages agree on every slide; the roadmap's dates follow the decisions they depend on; every date's weekday is right.
- **Replace every example detail:** Tamsett Valley Credit Union, Quarrystone Advisory, Elif Marchetti and Daniel Osei, the 1,148 loans and every figure from them, the trial, the branches, the dates and every address and number.
- **Offer next:** a two-page written summary of the findings and decisions, for the board.
- **Logo:** the title slide, and the closing slide where there is one, draw the logo of the design the deck wears, and every other slide carries it small at its foot. Leave them empty; never put an image or another company's logo in.
- **A built-in design's logo is a sample mark**, not your person's: when the deck wears a built-in design, say so as you hand it over, and offer to make their own design from their website or brand (`bs-design`). That brings their real logo to this and every later document.

</making-a-document>

<working-on-the-document>

## What this is

The slides for the last meeting of a consulting engagement: the answer, the findings and their evidence, recommendations ranked by value and effort, a roadmap, and the decisions the client makes now.

## Who reads it

The client's leaders deciding what to do, and later the board and the staff who carry the changes out.

## Rules

- The answer stays first, and every finding is evidence for it.
- Every figure comes from the work, with its source and how it was counted; estimates say so.
- Breakdowns add to their totals, and savings add to the gap they claim to close.
- Each decision has a date, and the roadmap follows from them.
- One idea per slide; method and caveats go in the speaker notes and the appendix.
- **Speaker notes:** Speaker notes are an `<aside class="speaker-notes">` straight after the slide they belong to, as its sibling rather than inside it, holding plain paragraphs. In Markdown, write the same aside as one block of HTML, `<aside class="speaker-notes"><p>…</p></aside>`, on lines of its own after the part it belongs to. Bikeshed shows notes under their slide; a reader can hide them from ⋮, and presenting, printing and slide thumbnails always leave them out. An `aside.notes` inside a slide, as decks made elsewhere write them, counts too.

## When you change it

Say which slides changed and why. When a figure changes, follow it through every slide that uses it, recheck the totals and savings, and publish with a note.

</working-on-the-document>
