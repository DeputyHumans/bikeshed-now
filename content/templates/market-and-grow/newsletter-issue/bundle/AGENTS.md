<!-- SPDX-License-Identifier: Apache-2.0 -->

<making-a-document>

- **Ask first:** the newsletter's name, who sends it and the issue's number and date; the lead story, from the person's notes, a draft or a conversation; two shorter items; one number worth knowing, with what it counts, over what period and where it comes from; the sign-off and whose names go under it; why subscribers receive it, the stop link and the postal address the person's mailing service needs. When an earlier issue is in the folder, continue its numbering and keep its voice.
- **Never invent:** a story, an event, a customer, a quote, a price, a date or a figure. The number worth knowing comes from the person with its source and period; without one, ask, or leave the slot out.
- **Keep:** the masthead (logo, name, who it is from, issue line, contents); the lead story with its picture; two shorter items; one number worth knowing; the sign-off; the colophon saying why the reader has it and how to stop.
- **Write each part so:** the lead tells one thing that happened and what the reader can do with it; each shorter item is a few sentences with its dates and prices; every date carries its weekday where a reader acts on it; the number is set large once, with what it measures and its source under it; the voice is the sender's, warm and plain, with no hype.
- **Pictures:** each is a bracketed placeholder until the person gives a photograph they own; never a stock photograph.
- **Email copy, on request:** add `email.html` to the same document. One 600 px column of nested `<table role="presentation">`s; every style inline, using the light scheme's values read from `_design/design.css` (`--color-*` hex values, `--text-*` sizes); fonts as web-safe stacks close to the design's (a serif as Georgia, "Times New Roman", serif; a sans as Arial, Helvetica, sans-serif); no script, no web fonts, no `var()` or custom properties; every image with `alt`, a width and an absolute address on the person's own site, never ours or a placeholder service; every link absolute; the stop link as their mailing service's unsubscribe tag. Bikeshed does not send it: say so, and that they should send themselves a test first.
- **Check:** the issue number follows the last; every date's weekday is right; prices and dates read the same in the story and its facts; the contents links reach their items.
- **Logo:** the empty `brand-logo` slot in the masthead draws the logo of the design the document wears. Leave it empty; never put an image in it.
- **A built-in design's logo is a sample mark**, not your person's: when the document wears one (anything under Design systems ▸ Built in), say so as you hand it over, and offer to make their own design from their website or brand (`bs-design`), which brings their real logo to this and every later document.
- **Replace every example detail:** The Loupe, Ishikawa Reyes, Emi and Daniel, the ring, the hours, the prices, the 18 days and its log, the address, phone number and links.
- **Offer next:** the email-safe copy, if they have not asked for it; next time, the next issue from this one.

</making-a-document>

<working-on-the-document>

## What this is

One issue of a newsletter, read on the web and, as `email.html` when there is one, sent by the person's own mailing service.

## Who reads it

Subscribers who asked for it, mostly on a phone, often weeks later from an archive link.

## Rules

- Once an issue is sent, correct only errors, and say so at the top ("Corrected December 4: the workshop reopens January 4").
- Keep `email.html` in step with `index.html`: change one, change both, and keep it inline, table-built and free of scripts, web fonts and custom properties.
- Every figure keeps its source and period.

## When you change it

Say what changed in both copies, and publish with a note ("Engraving price corrected to $45 in both copies").

</working-on-the-document>
