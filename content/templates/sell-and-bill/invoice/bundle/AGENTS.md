<!-- SPDX-License-Identifier: Apache-2.0 -->

<making-a-document>

- **Ask first:** who is billed (name, billing address, contact, PO number); what was delivered, each with quantity and unit price; the issue date and payment terms; the currency; where seller and buyer are, which tax rules apply (sales tax, VAT, GST, reverse charge) and the fields those rules require.
- **Seller's details:** take them from the design system's `AGENTS.md` when it has them; otherwise ask. Never reuse the example's.
- **Never invent:** a tax rate, tax id, bank detail, PO number, price, quantity or date. Include the tax fields the person confirms. Never say the invoice complies with anything, and say that you are not giving tax advice.
- **Number it:** continue from the last invoice in the folder (INV-2026-014 after INV-2026-013). Ask when the folder has none, or the sequence has gaps, duplicates or two formats.
- **Keep the shape:** amount due and due date at the top; From, Bill to, Invoice details; one row per line item; totals; terms; how to pay; notes. Delete what does not apply: the deposit line, a second tax line, the Taxable tags. Write each date with non-breaking spaces (`December&nbsp;3,&nbsp;2026`), so it never breaks across a line.
- **Paper:** one US Letter page. For A4, replace the line after the `Paper:` comment with `@page { size: A4; margin: 0; } :root { --page-width: 210mm; --page-height: 297mm; }`.
- **Logo:** the empty `brand-logo` slot at the top draws the logo of the design the document wears. Leave it empty; never put an image or a client's logo in it.
- **A built-in design's logo is a sample mark**, not your person's: when the document wears one (anything under Design systems ▸ Built in), say so as you hand it over, and offer to make their own design from their website or brand (`bs-design`), which brings their real logo to this and every later document.
- **Compute exactly:** each amount is quantity times unit price; then the subtotal, each tax line on its stated base, the total and the amount due. Two decimals on every amount. Recheck them all before publishing, and make the amount at the top match the totals.
- **Title and filing:** "Invoice INV-2026-014, [client]", filed under Documents ▸ Invoices ▸ [year] unless the person says otherwise.
- **First publish:** offer "Anyone with the link" with "Make private after" 30 days past the due date, because it carries bank details, and say who will be able to read it.
- **Offer next:** nothing, unless asked.

</making-a-document>

<working-on-the-document>

## What this is

An invoice: a request for payment. Its numbers are the point.

## Who reads it

The client who pays, their accounts team, and the seller's bookkeeper.

## Rules

- After any edit, recompute every line, the subtotal, each tax line, the total and the amount due, and make the amount at the top match. Two decimals on every amount.
- Never invent or change a tax rate, tax id, bank detail or PO number: ask.
- Never renumber an invoice once it has been sent, and ask before changing an amount on one.
- Never claim tax compliance or give tax advice.
- Keep it to one printed page where the items fit.

## When you change it

Say which amounts changed and that the totals were rechecked, and publish with a note ("Added PO-4471; totals rechecked").

</working-on-the-document>
