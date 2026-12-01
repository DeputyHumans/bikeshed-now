<!-- SPDX-License-Identifier: Apache-2.0 -->

<making-a-document>

- **Ask first:** the one change (a new product, a price, opening hours); exactly what it is before and after, and from which date; who it affects and who it does not; whether the reader has to do anything, and by when; why it is changing, with the figures behind it if the person will share them; any choice the reader has; who signs it and how to reach them; why the reader is on the list, and the sender's postal address. When an announcement or price list is in the folder, take the facts from it and ask only for what is missing.
- **Never invent:** a price, a date, a reason, a cost the business faces, a figure, a product detail or a customer's words. Say whether a price includes tax only if the person tells you.
- **Keep:** the sent line (from, date); the band with the sender and a headline that states the change and its date; the greeting; the change in one paragraph, then old and new side by side; Who it affects; What you need to do (or "Nothing"); Why it is changing; Questions; the signature; the small print (why they get it, a preferences or stop link, the address). For new opening hours, the table is the days with old and new hours; for a new product, what it is, its price and when it can be had.
- **Write each part so:** the headline says what changes and from when; the reader's own change comes before the reasons; it speaks to the reader as "you", from a named person; every figure in Why it is changing is one the business can stand behind; any choice is stated with its deadline; the button says what happens ("Pay for the season at $62 a visit"); no hype and no exclamation marks.
- **Email copy, on request:** add `email.html` to the same document. One 600 px column of nested `<table role="presentation">`s; every style inline, using the light scheme's values read from `_design/design.css` (`--color-*` hex values, `--text-*` sizes); fonts as web-safe stacks close to the design's (a serif as Georgia, "Times New Roman", serif; a sans as Arial, Helvetica, sans-serif); no script, no web fonts, no `var()` or custom properties; every image with `alt`, a width and an absolute address on the person's own site, never ours or a placeholder service; every link absolute; the stop link as their mailing service's unsubscribe tag, and the greeting as its first-name tag only if they ask. Bikeshed does not send it: say so, and that they should send themselves a test first.
- **Links:** every button and link goes to an address the person gives you. Ask; never guess one.
- **Check:** each total is its count times its price; every date's weekday is right; the price and date read the same in the headline, the opening paragraph, the table and the choice; any deadline comes before the change.
- **Logo:** the empty `brand-logo` slot in the band draws the logo of the design the document wears. Leave it empty; never put an image in it.
- **A built-in design's logo is a sample mark**, not your person's: when the document wears one (anything under Design systems ▸ Built in), say so as you hand it over, and offer to make their own design from their website or brand (`bs-design`), which brings their real logo to this and every later document.
- **Replace every example detail:** Fennel & Fig, Lucía Ferreira, the visit prices and season, the dates, the reasons and their figures, the address, phone number and links.
- **Offer next:** the email-safe copy, if they have not asked for it.

</making-a-document>

<working-on-the-document>

## What this is

One announcement of one change, written as the email that tells customers, and kept as a page they can be sent to.

## Who reads it

Customers, in their inbox or from a link, usually on a phone.

## Rules

- Before it is sent, edit freely. Once sent, mark any correction at the top, with its date ("Corrected February 2: the deadline is February 26").
- Keep `email.html` in step with `index.html`: change one, change both, and keep it inline, table-built and free of scripts, web fonts and custom properties.
- Never change a price or date without saying so in that correction line.

## When you change it

Say what changed in both copies, and publish with a note ("Deadline corrected to February 26 in both copies").

</working-on-the-document>
