<!-- SPDX-License-Identifier: Apache-2.0 -->

<making-a-document>

- **Ask first:** what the app does and for whom; the screens they want (these four are a start); what the user came to do on each; the real tabs, fields, prices and states; who reviews the screens, and by when.
- **Redraw it for their app:** the screens show Duskwalk, a made-up booking app. Rebuild each from what the person describes, in this markup and the design's vocabulary. Never keep a Duskwalk feature they did not name.
- **Never invent:** a feature, a price, a fee, a policy (refunds, cancellation), a claim about the product, or a forecast presented as real. Ask, or leave it out and say so. Sample records are made up and plainly so: invented names from many cultures, `example.com` addresses, and a line in the notes saying so. Never a real customer's details or a real card number.
- **Keep:** a heading and a short note on what the screens are and whose review they are for; What each screen is for, one line per screen; the screens as sibling `data-artboard="390x844"` elements in `.boards`, each with a `data-title`.
- **Never change an artboard's size:** 390 × 844 is a phone screen. Add a screen by copying one whole `section.board` and changing what is inside it.
- **Write each screen so:** one job per screen; type in pixels of the screen, body 16 px and nothing under 12 px; every target (button, tab, stepper, back) at least 44 px; the top 47 px and the bottom 34 px left to the phone; buttons name their action ("Pay $84.00", "Choose tickets"); a state has a word or a shape as well as a colour.
- **Money adds up:** each line is quantity times price, the total is their sum, and the pay button shows the same total. Places left, dates and weekdays agree across screens.
- **Pictures** are framed placeholders saying what goes there, `[Photo: the lake shore at dusk]`. No raster images, no device frames, no real platform's marks or payment brands.
- **Check:** each screen renders at exactly its size with nothing hidden under the tab bar or the pay bar; dark mode reads; the onboarding words sit on the band in its own ink.
- **Replace every example detail:** Duskwalk, Fenn Valley, the walks, guides, prices and dates.
- **Hand over:** the person downloads every screen as a PNG from ⋮ → Download → Images (one image, or all in a zip). Say the logo is the design's sample mark unless their own design is applied.
- **Offer next:** the Web app screens template for the desktop version, or a feature brief for what the screens are for.

</making-a-document>

<working-on-the-document>

## What this is

Screens of a phone app drawn for review, each an artboard of 390 × 844 that downloads as an image. A picture of the app, not the app: nothing in it works.

## Who reads it

The product team, designers and engineers reviewing the screens, and whoever builds them.

## Rules

- Never change an artboard's size or take it out of `.boards`; every screen stays a sibling there with its `data-title`.
- Body stays 16 px, nothing under 12 px, every target at least 44 px, the top 47 px and bottom 34 px clear.
- Sample data stays made up and labelled as made up; never a real person's details or card number.
- Never add a feature, price, fee or policy the person has not confirmed.
- Recompute every line and the total after any change, and match the pay button to it.
- Keep What each screen is for in step with the screens.

## When you change it

Say which screens changed and why, and publish with a note ("Checkout: torch hire removed; total now $80.00").

</working-on-the-document>
