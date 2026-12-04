<!-- SPDX-License-Identifier: Apache-2.0 -->

<making-a-document>

- **Ask first:** the conference, the city, the date and the session's length; the speaker's name and role; the question the talk answers, as the speaker would ask it; the evidence, with where it came from and when; the moment the answer changed, and what changed it; what they did about it and what happened; three things the room should take home; and where people can read more.
- **Never invent:** a figure, a finding, a quotation, a result or a resource. A result too early to call is described as a first reading. Words from a colleague or customer stay a bracketed placeholder until the person has them, with permission.
- **Structure:** a title naming the question, what it costs, the answer everyone assumed, how the speaker looked again, a voice from the evidence, the turn, the evidence for the turn, where it bites, what they changed, what happened, three takeaways, where to read more, the close. The talk is a story with one turn; everything before it sets it up and everything after it pays it off. Each slide is a sibling `<section class="slide slide-<type>" id="…" data-title="…"><div class="slide-body">…</div></section>` at 16:9; its speaker notes are an `<aside class="speaker-notes">` straight after it. Keep one idea per slide, and move detail to the notes.
- **Write each slide so:** its heading is the finding, as a sentence; a chart shows one comparison and says what it means beneath it; the turn has a slide of its own with nothing else on it. It is a talk, not a pitch: the speaker's company appears on the title and the close, and nowhere is it sold.
- **Check:** counts and percentages agree on every slide and in the notes; the parts of each breakdown add to its total; a before and after are measured the same way; every figure says where and when it was measured.
- **Replace every example detail:** Fennimore & Daughters, Aiyana Moreau, the conference, the 2,840 returns and their breakdowns, the $436 cost, the first quarter's figures and every address.
- **Offer next:** a written version of the talk as an article, with the charts and the sources, for the conference's site.
- **Logo:** the title slide, and the closing slide where there is one, draw the logo of the design the deck wears, and every other slide carries it small at its foot. Leave them empty; never put an image or another company's logo in.
- **A built-in design's logo is a sample mark**, not your person's: when the deck wears a built-in design, say so as you hand it over, and offer to make their own design from their website or brand (`bs-design`). That brings their real logo to this and every later document.

</making-a-document>

<working-on-the-document>

## What this is

The slides for a talk at an industry conference: one question, the evidence, the turn that changed the answer, three takeaways and where to read more.

## Who reads it

Practitioners from other companies in the same trade, in the room and later from the conference's site, deciding whether the finding applies to them.

## Rules

- Every figure from the person, with its source and date; a breakdown adds up to its total.
- A result too early to call says so.
- Quotations only with permission, word for word; otherwise a bracketed placeholder.
- It is a talk, not a pitch: no product or sales slide.
- One idea per slide; the method and the caveats go in the speaker notes.
- **Speaker notes:** Speaker notes are an `<aside class="speaker-notes">` straight after the slide they belong to, as its sibling rather than inside it, holding plain paragraphs. In Markdown, write the same aside as one block of HTML, `<aside class="speaker-notes"><p>…</p></aside>`, on lines of its own after the part it belongs to. Bikeshed shows notes under their slide; a reader can hide them from ⋮, and presenting, printing and slide thumbnails always leave them out. An `aside.notes` inside a slide, as decks made elsewhere write them, counts too.

## When you change it

Say which slides changed and why. When a figure changes, change every slide and note that uses it, recheck the totals, and publish with a note.

</working-on-the-document>
