<!-- SPDX-License-Identifier: Apache-2.0 -->

<making-a-document>

- **Ask first:** who paid (name, address, email); the date the money arrived; what it paid for, each with quantity and unit price, or the invoice it settles; which items are taxed, the rate and where it comes from; how it was paid; who took it; any refund or exchange terms the person actually offers.
- **Seller's details:** take them from the design system's `AGENTS.md` when it has them; otherwise ask. Never reuse the example's.
- **Never invent:** an amount, a rate, a date, a reference, a policy or a payment. Write a receipt only for money the person says has arrived. Never say it complies with anything, and say that you are not giving tax advice.
- **Card and bank details:** at most the last four digits of a card or account, never a full number, expiry date or security code. If the person pastes more, use only the last four and tell them you did.
- **Number it:** continue from the last receipt in the folder (R-2026-0419 after R-2026-0418). Ask when the folder has none, or the sequence is unclear.
- **Keep:** the paid amount, date and a balance of zero at the top; From, Received from, Receipt details; one row per item; totals down to the balance; how it was paid; notes. Delete what does not apply: the invoice lines, the Taxable tags, the refund note. Write each date with non-breaking spaces (`December&nbsp;3,&nbsp;2026`), so it never breaks across a line.
- **Write each part so:** each item is one row with its quantity and unit price, the tax line names its rate and base, the method says how and where it was paid, and the notes say only what applies to this payment.
- **Part payment?** If anything is still owed, the balance is not zero: say so to the person, show the amount still due and its date, and change "Paid in full" to "Paid".
- **Check:** each amount is quantity times unit price; then the subtotal, the tax on its stated base, the total, the payment and the balance, to the cent. Two decimals throughout, and the figures at the top match the totals.
- **Paper:** one US Letter page. For A4, replace the line after the `Paper:` comment with `@page { size: A4; margin: 0; } :root { --page-width: 210mm; --page-height: 297mm; }`.
- **Logo:** the empty `brand-logo` slot draws the logo of the design the document wears; leave it empty. A built-in design's logo is a sample mark: say so, and offer to make the person's own design from their brand (`bs-design`).
- **Title and filing:** "Receipt R-…, [payer]", filed under Documents ▸ Receipts ▸ [year] unless the person says otherwise. Offer to share it with the payer only, and say who will be able to read it.
- **Replace every example detail:** Quince Street Pottery, Inés Carvalho, Sun-hee Park, the items, amounts, dates and the card digits.
- **Offer next:** nothing, unless asked.

</making-a-document>

<working-on-the-document>

## What this is

A receipt: proof that a payment was received, and what it paid for.

## Who reads it

The customer who paid, and the bookkeepers on both sides.

## Rules

- Never renumber or change an amount on a receipt once it has been sent: a correction is a new receipt that says which one it replaces.
- After any edit before sending, recompute every line, the subtotal, the tax, the total and the balance, and make the top match.
- At most the last four digits of any card or account.
- Never invent or change a tax rate or a refund term: ask.

## When you change it

Say which amounts changed and that the totals were rechecked, and publish with a note ("Payer's address corrected; totals unchanged").

</working-on-the-document>
