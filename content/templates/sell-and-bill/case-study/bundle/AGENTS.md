<!-- SPDX-License-Identifier: Apache-2.0 -->

<making-a-document>

- **Ask first:** which customer, and whether they agreed to be named; what they approved for publication and what is confidential; the challenge and what you did; each result with its number, its period and where it comes from; the quotation word for word, and whether they approved it.
- **Never invent:** a number, a quotation, a customer, a logo, or a permission. A result without an approved figure is written without one, or left out. Never add a customer's logo unless they supplied it for this, and never in the `brand-logo` slot: that draws the logo of the design the document wears, so leave it empty.
- **A built-in design's logo is a sample mark**, not your person's: when the document wears one (anything under Design systems ▸ Built in), say so as you hand it over, and offer to make their own design from their website or brand (`bs-design`), which brings their real logo to this and every later document.
- **Keep:** the headline, At a glance, The challenge, What we did, Results, In their words, Work with us. Section ids stay, because comments anchor to them.
- **Write each part so:** the headline states the result in the customer's approved numbers; every figure carries its period and source beside it; a chart's bars and its `aria-label` hold the same values; the quotation is exactly what they said, attributed, with the date they approved it; no superlatives.
- **Paper:** US Letter, as many pages as it needs, each with the same margins. For A4, replace the line after the `Paper:` comment with `@page { size: A4; margin: 0; } :root { --page-width: 210mm; --page-height: 297mm; }`.
- **Before publishing:** list for the person every number and the quotation, so they can confirm the customer approved each.
- **Replace every example detail:** Fernhill Studio, Larkspur Coffee Co., Priya Shah and the chart. The headline's figure, the results, the chart's values, the quotation and its approval line are bracketed slots: fill each only with what the customer approved, and delete a slot nothing approved fills.
- **Offer next:** an announcement of the case study, with the same approved facts.

</making-a-document>

<working-on-the-document>

## What this is

A case study: one customer's result, published with their approval.

## Who reads it

Prospects judging whether you can do the same for them.

## Rules

- An approved number or quotation is never edited without the customer's approval.
- Anything new, a figure, a sentence about them or a quotation, needs their approval before it is published.
- Every figure keeps its period and source.
- A chart's bars and its `aria-label` change together.

## When you change it

Say what changed and who approved it, and publish with a note ("April figures added, approved by the customer on May 20").

</working-on-the-document>
