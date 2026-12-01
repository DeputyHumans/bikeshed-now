<!-- SPDX-License-Identifier: Apache-2.0 -->

<making-a-document>

- **Ask first:** who it is for (name, address, contact); the scope in the person's words; each item with its quantity and unit price, and which are optional; how long the quote holds; the payment schedule; where seller and buyer are and which tax rules apply. When a client proposal is in the folder, carry the client's details and prices from it.
- **Seller's details:** take them from the design system's `AGENTS.md` when it has them; otherwise ask. Never reuse the example's.
- **Never invent:** a price, rate, quantity, tax rate, discount, validity date or delivery date. Never say the quote complies with anything, and say that you are not giving tax advice.
- **Number it:** continue from the last quote in the folder (Q-2026-022 after Q-2026-021). Ask when the folder has none, or the sequence is unclear.
- **Keep the shape:** total and valid-until date at the top; From, For, Quote details; the scope in two sentences; one row per item, optional ones marked; totals; payment schedule; Assumptions; Exclusions; How to accept. Delete what does not apply: a tax line, the Taxable tags, the optional row. Write each date with non-breaking spaces (`December&nbsp;3,&nbsp;2026`), so it never breaks across a line.
- **Paper:** one US Letter page. For A4, replace the line after the `Paper:` comment with `@page { size: A4; margin: 0; } :root { --page-width: 210mm; --page-height: 297mm; }`.
- **Logo:** the empty `brand-logo` slot at the top draws the logo of the design the document wears. Leave it empty; never put an image or a client's logo in it.
- **A built-in design's logo is a sample mark**, not your person's: when the document wears one (anything under Design systems ▸ Built in), say so as you hand it over, and offer to make their own design from their website or brand (`bs-design`), which brings their real logo to this and every later document.
- **Compute exactly:** each amount is quantity times unit price; optional items never reach the subtotal; then each tax line on its stated base, and the total. Each scheduled payment is its share of the total, and the payments add up to it to the cent. Two decimals on every amount. Recheck them all before publishing, and make the total at the top match.
- **How to accept:** "Reply to accept, or say so in a comment on this section, by <date>." Never an Accept button, or a link that looks like one.
- **Title and filing:** "Quote Q-…, <client>", filed under Documents ▸ Quotes ▸ <year> unless the person says otherwise.
- **Offer next:** once it is accepted, an invoice from it with the client, items and PO carried across, and a deposit invoice if the schedule asks for one.

</making-a-document>

<working-on-the-document>

## What this is

A quote: a price a client can accept by a date. Its numbers and its date are the point.

## Who reads it

The client deciding whether to go ahead, and whoever approves the spend.

## Rules

- After any edit, recompute every line, the subtotal, each tax line, the total and the payment schedule, and make the total at the top match. Optional items stay out of the total.
- Never invent or change a price, tax rate, discount or date: ask.
- Accepting is a reply or a comment. Never add a button or form.
- Once accepted, write "Accepted on <date> by <name>" at the top and stop changing prices.
- A price changed after the quote was sent is a new version with a note saying what changed.

## When you change it

Say which amounts changed and that the totals were rechecked, and publish with a note ("Gift card page added; totals rechecked").

</working-on-the-document>
