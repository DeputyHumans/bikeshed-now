<!-- SPDX-License-Identifier: Apache-2.0 -->

<making-a-document>

- **Ask first:** the buyer's company, who will be in the room and what each of them cares about; what the buyer told you about their situation, in their numbers, and when; what the product does and what it costs, from the current price list; any customer who has agreed to be quoted; and the next step you want, with dates.
- **Never invent:** the buyer's numbers, a cost you have not worked from their figures, a saving, a result, a customer, a quote, a logo or a price. Proof the person cannot supply stays a bracketed placeholder, or its slide goes. A screenshot stays a bracketed placeholder until the person gives you the picture.
- **Structure:** title; what we heard, then what it costs them, in the buyer's own words and numbers, so the meeting starts with them; the idea in one sentence; how it works, first step to last; what changes and what stays; proof; pricing; what it would cost them and what a trial would measure; the next step with dates; the close. Each slide is a sibling `<section class="slide slide-<type>" id="…" data-title="…"><div class="slide-body">…</div></section>` at 16:9; its speaker notes are an `<aside class="speaker-notes">` straight after it. Keep one idea per slide, and move detail to the notes.
- **Write each slide so:** its heading is its point, as a sentence; the buyer's situation is said the way they said it; every figure has its source and date in the notes; the price slide holds two plans, or four, with none raised above the rest.
- **Check:** the cost is worked from the buyer's figures, with the working in the notes; their price is the plan's price times their shops, seats or sites; the same figure is the same on every slide; the next step's dates fall in order.
- **Replace every example detail:** Claspwork, Ashdown & Mori Jewellers, Ines Carvalho, Priya Raman, the Fairfax Street shop, the 140 repairs, 55 calls, $26 an hour, $11,400, both plans and their prices, and every date.
- **Offer next:** a one-page follow-up for the buyer that repeats their numbers, the price and the next step with its dates.
- **Logo:** the title slide, and the closing slide where there is one, draw the logo of the design the deck wears, and every other slide carries it small at its foot. Leave them empty; never put an image or another company's logo in.
- **A built-in design's logo is a sample mark**, not your person's: when the deck wears a built-in design, say so as you hand it over, and offer to make their own design from their website or brand (`bs-design`). That brings their real logo to this and every later document.

</making-a-document>

<working-on-the-document>

## What this is

A deck for a first meeting with a buyer: their situation and its cost, how the product answers it, the price, and one dated next step.

## Who reads it

The buyer and the colleagues they forward it to, often people who were not in the meeting and read the slides and notes with nobody presenting.

## Rules

- The buyer's numbers are theirs: change one only when they correct it, and say in the notes where the correction came from.
- Never claim a saving or a result. What the product saves is measured in the trial, by the buyer.
- Proof is a real customer's own words, with permission, or a bracketed placeholder.
- Prices come from the current price list; a figure built from a price is reworked when the price changes.
- Keep slide ids stable, because comments and links point at them.
- **Speaker notes:** Speaker notes are an `<aside class="speaker-notes">` straight after the slide they belong to, as its sibling rather than inside it, holding plain paragraphs. In Markdown, write the same aside as one block of HTML, `<aside class="speaker-notes"><p>…</p></aside>`, on lines of its own after the part it belongs to. Bikeshed shows notes under their slide; a reader can hide them from ⋮, and presenting, printing and slide thumbnails always leave them out. An `aside.notes` inside a slide, as decks made elsewhere write them, counts too.

## When you change it

Say which figures or dates changed and why, and publish with a note.

</working-on-the-document>
