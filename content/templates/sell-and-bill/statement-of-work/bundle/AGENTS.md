<!-- SPDX-License-Identifier: Apache-2.0 -->

<making-a-document>

- **Ask first:** the agreement it is made under (its date, and its sections on payment, acceptance and changes), or that there is none; both parties' legal names and addresses; the work in the person's words; each deliverable, what "done" means for it and its date; the fee and how it is split; who leads on each side; who signs.
- **Never invent:** a deliverable, an acceptance criterion, a date, a fee, a rate, a payment term, a clause or a legal term. The example's acceptance, change and payment terms are not defaults: ask for the person's own. Never call the document binding, enforceable or compliant; say you are not giving legal advice, and suggest a lawyer reads it before anyone signs.
- **No agreement?** Ask whether to replace the line that names one with the person's own terms of business, and tell them a statement of work alone leaves out liability, confidentiality and who owns the work.
- **Keep:** the title block, the key terms, and the ten numbered sections: Purpose, Scope, Deliverables and how each is accepted, Out of scope, Timeline and milestones, Fee and payment schedule, Assumptions, Change requests, Contacts, Signatures. Ids stay, because comments anchor to them; numbers stay, because the sections cite each other.
- **Write each part so:** each deliverable has a ref, a due date and a criterion a third person could check with a yes or no ("matches the accounting system to the cent", never "to the client's satisfaction"); out of scope names what a client might reasonably assume is included; each milestone names the deliverable it accepts; each assumption is something the client does, by a date.
- **Signatures:** every signature, name, title and date stays a bracketed placeholder. Signing happens outside the page, on paper or in the person's e-signature tool; never add a sign button or type a signature.
- **Check:** the fee by deliverable and the payment schedule each add up to the fixed fee to the cent; the shares add up to 100% and each payment is its share; every date agrees across the key terms, deliverables and timeline, and each weekday is right for its date.
- **Paper:** US Letter, each page numbered in its footer. For A4, replace the line after the `Paper:` comment with `@page { size: A4; margin: 0.55in 0 0.7in; } :root { --page-width: 210mm; --page-height: 297mm; }`.
- **Logo:** the empty `brand-logo` slot draws the logo of the design the document wears; leave it empty. A built-in design's logo is a sample mark: say so as you hand it over, and offer to make their own design from their brand (`bs-design`).
- **Title and number:** "Statement of work SOW-…: [the work], [client]". Continue from the last statement under the same agreement; ask when unsure.
- **Replace every example detail:** Kestrel Row Consulting, Alder & Vine Wholesale, Marisol Quintero, Folasade Adebayo, their addresses, deliverables, dates and amounts.
- **Offer next:** the invoice for the first payment, once both parties have signed.

</making-a-document>

<working-on-the-document>

## What this is

A statement of work: the scope, deliverables, acceptance, dates and fee for one piece of work under an agreement, for both parties to sign.

## Who reads it

The client's lead and whoever signs for them, the supplier's lead, and later anyone checking whether a deliverable was accepted or a change agreed.

## Rules

- Once either party has signed, never edit it: a change is a change order, a separate document that names this one.
- Before signing, after any edit, recheck that both money tables add up to the fixed fee to the cent, and that every date agrees across the sections.
- Never invent or change a deliverable, criterion, date, amount or clause: ask. Never give legal advice or call it binding.
- Keep the section numbers; the sections cite each other.
- Signatures stay placeholders; signing happens outside the page.

## When you change it

Say what changed and that the sums and dates were rechecked, raise the draft number in Status, and publish with a note ("Draft 3: D4 moved to December 11 at the client's request; dates rechecked").

</working-on-the-document>
