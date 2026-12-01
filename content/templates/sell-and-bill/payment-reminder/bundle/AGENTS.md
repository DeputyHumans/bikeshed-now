<!-- SPDX-License-Identifier: Apache-2.0 -->

<making-a-document>

- **Ask first:** the invoice (number, issue date, amount, due date), or read it from the folder; who it went to and who to address; whether any of it has been paid; whether a reminder has already gone out, and when; the payment terms in the person's agreement or invoice, and what, if anything, the agreement says happens when payment is late; how the client can pay; who answers questions, and when.
- **Never invent:** an amount, a date, a term, a clause, a fee, interest, a reply the client sent, or a payment. Count the days overdue from the due date to the day the reminder is sent, and say on which day.
- **Never threatening:** no collections agency, court, lawyer, credit report, suspension of work or public naming, and no deadline the agreement does not set. A late fee, interest or a pause in work is mentioned only when the person confirms their agreement provides it and asks for it, quoted with its clause, in the second reminder only. Say you are not giving legal advice.
- **One reminder at a time:** for a first reminder, keep only the first sheet. When a second is due, add the second sheet after it, and keep the first as the record of what was sent. Delete "Copied to", and the mention of Ruth in the letter, unless the person names someone to copy.
- **Keep:** each sheet's letterhead and its label (First reminder, Second reminder); the date sent; who it is to; the heading with the invoice and days overdue; the letter; the facts list (invoice, amount due, due date, days overdue, and on the second a date to pay or reply by); How to pay; Questions; the sign-off. Ids stay, because comments anchor to them. Write each date with non-breaking spaces (`December&nbsp;3,&nbsp;2026`), so it never breaks across a line.
- **Write each part so:** the first assumes an oversight and offers to fix any mistake; the second is firmer by being specific, never by being harsh: it names the first reminder's date, asks for payment or a reply by a date, and offers a way through (a question answered, a split payment) only if the person agrees to it.
- **Card and bank details:** take them from the invoice or the person; never a full card number.
- **Check:** the amount matches the invoice to the cent; each days-overdue figure is right for its date; each weekday is right; every term quoted matches the agreement.
- **Paper:** US Letter, each reminder on its own page. For A4, replace the line after the `Paper:` comment with `@page { size: A4; margin: 0; } :root { --page-width: 210mm; --page-height: 297mm; }`.
- **Logo:** the empty `brand-logo` slot draws the logo of the design the document wears; leave it empty. A built-in design's logo is a sample mark: say so, and offer to make the person's own design (`bs-design`).
- **Sharing:** publishing emails nobody. Offer to share it with the client's contact only, and say who will be able to read it.
- **Replace every example detail:** Sable Point Cleaning, Tamarack Arts Center, Gideon Marsh, Ruth Abernathy, Nkechi Eze, the invoice, amounts, dates and payment details.
- **Offer next:** a receipt, once the money arrives.

</making-a-document>

<working-on-the-document>

## What this is

Reminders that an invoice is overdue: a polite first one and, if needed, a firmer second one.

## Who reads it

The client's contact and, if copied, whoever signed the agreement for them.

## Rules

- Never threaten, and never mention anything the agreement does not provide; a late fee or pause is quoted with its clause, and only when the person asks for it.
- A sent reminder is never edited; a new one is a new sheet with its own date and days overdue.
- When the client pays, stop: write "Paid on [date], thank you" at the top of the latest sheet.
- When the client explains a delay or disputes the invoice, answer in their thread first and send no further reminder until the person decides.

## When you change it

Say what changed, and publish with a note ("Second reminder added, December 1").

</working-on-the-document>
