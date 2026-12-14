<!-- SPDX-License-Identifier: Apache-2.0 -->

<making-a-document>

- **Ask first:** what the product is and who uses it; the screens they want drawn (these five are a start); for each, what the user came to do there; the real navigation, field names, stages and states; who reviews the screens, and by when.
- **Redraw it for their product:** the screens show Brightrow, a made-up job tracker. Rebuild each from what the person describes, in this markup and the design's vocabulary: their navigation, their tables, their forms. Never keep a Brightrow feature they did not name.
- **Never invent:** a feature, a setting, a price, a plan limit, an integration or a claim about what the product does. Ask, or leave the part out and say so. Sample records are made up and plainly so: invented names from many cultures, `example.com` addresses, 555-01xx phones, and a line in the notes saying the data is made up. Never put a real customer's or employee's details in a screen.
- **Keep:** a heading and a short note on what the screens are and whose review they are for; What each screen is for, one line per screen; the screens as sibling `data-artboard="1440x900"` elements in `.boards`, each with a `data-title`.
- **Never change an artboard's size:** 1440 × 900 is a desktop screen. Add a screen by copying one whole `section.board` and changing what is inside it.
- **Write each screen so:** one job per screen, its most important thing first; type in pixels of the screen, body 14 px and nothing under 12 px; real-looking states (selected, focused, an error that says how to fix it, a disabled button, an empty list that offers the first step); every button names its action ("Log a claim", never "Submit"); every state has a word or a shape as well as a colour.
- **Figures in the data agree** across screens: a count on the dashboard matches the list's tabs and total, dates fall on the weekday shown, and sizes multiply out (18 × 400 W = 7.2 kW).
- **Pictures** are framed placeholders saying what goes there, `[Photo: the south roof face, from the survey]`. No raster images, no screenshots of real products, no device frames.
- **Check:** each screen renders at exactly its size with nothing cut off at the bottom; dark mode reads; no word or logo of a real product appears.
- **Replace every example detail:** Brightrow, Halden Solar Co-op, the people, jobs, addresses and dates.
- **Hand over:** the person downloads every screen as a PNG from ⋮ → Download → Images (one image, or all in a zip). Say the logo is the design's sample mark unless their own design is applied.
- **Offer next:** a feature brief for what the screens are for, or the Mobile app screens template for the phone version.

</making-a-document>

<working-on-the-document>

## What this is

Screens of a web app drawn for review, each an artboard of 1440 × 900 that downloads as an image. A picture of the product, not the product: nothing in it works.

## Who reads it

The product team, designers and engineers reviewing the screens, and whoever builds them.

## Rules

- Never change an artboard's size or take it out of `.boards`; every screen stays a sibling there with its `data-title`.
- Type stays in pixels of the screen: body 14 px, nothing under 12 px.
- Sample data stays made up and labelled as made up; never a real person's details.
- Never add a feature, price or claim the person has not confirmed.
- Keep counts, dates and totals consistent across every screen.
- Keep What each screen is for in step with the screens.

## When you change it

Say which screens changed and why, and publish with a note ("Jobs: added a crew filter; dashboard counts rechecked").

</working-on-the-document>
