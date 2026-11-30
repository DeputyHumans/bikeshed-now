---
# SPDX-License-Identifier: Apache-2.0
version: alpha
name: Accessible
description: Large, highly legible type on a soft cream page, AAA contrast, heavy rules, underlined links and nothing that moves. For public services, education and readers with low vision or dyslexia.
colors:
  primary: "#133796"
  on-primary: "#ffffff"
  secondary: "#7a4210"
  on-secondary: "#ffffff"
  tertiary: "#033e22"
  neutral: "#4f4d47"
  surface: "#faf7ee"
  on-surface: "#161a1f"
  surface-variant: "#eee9de"
  on-surface-variant: "#3d4149"
  outline: "#74716b"
  error: "#8d1b17"
  band: "#f0e4bf"
  on-band: "#161a1f"
  dark:
    primary: "#b4c5ff"
    on-primary: "#171613"
    secondary: "#dba475"
    on-secondary: "#171613"
    tertiary: "#b9f0d1"
    neutral: "#a7a49e"
    surface: "#1e1b12"
    on-surface: "#f1eee6"
    surface-variant: "#2a261b"
    on-surface-variant: "#d0cec7"
    outline: "#8e8c85"
    error: "#f9aea7"
    band: "#2c2820"
    on-band: "#f1eee6"
typography:
  display-lg:
    fontFamily: Bikeshed Accessible Sans, sans-serif
    fontSize: 47px
    fontWeight: 700
    lineHeight: 1.15
    letterSpacing: -0.01em
  display-md:
    fontFamily: Bikeshed Accessible Sans, sans-serif
    fontSize: 39.5px
    fontWeight: 700
    lineHeight: 1.15
    letterSpacing: -0.01em
  display-sm:
    fontFamily: Bikeshed Accessible Sans, sans-serif
    fontSize: 33px
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: -0.01em
  headline-lg:
    fontFamily: Bikeshed Accessible Sans, sans-serif
    fontSize: 33px
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: -0.01em
  headline-md:
    fontFamily: Bikeshed Accessible Sans, sans-serif
    fontSize: 27.5px
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: 0em
  headline-sm:
    fontFamily: Bikeshed Accessible Sans, sans-serif
    fontSize: 23px
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: 0em
  title-lg:
    fontFamily: Bikeshed Accessible Sans, sans-serif
    fontSize: 23px
    fontWeight: 700
    lineHeight: 1.35
    letterSpacing: 0em
  title-md:
    fontFamily: Bikeshed Accessible Sans, sans-serif
    fontSize: 19px
    fontWeight: 700
    lineHeight: 1.45
    letterSpacing: 0em
  title-sm:
    fontFamily: Bikeshed Accessible Sans, sans-serif
    fontSize: 16px
    fontWeight: 700
    lineHeight: 1.45
    letterSpacing: 0.01em
  body-lg:
    fontFamily: Bikeshed Accessible Sans, sans-serif
    fontSize: 23px
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: 0.01em
  body-md:
    fontFamily: Bikeshed Accessible Sans, sans-serif
    fontSize: 19px
    fontWeight: 400
    lineHeight: 1.6
    letterSpacing: 0.01em
  body-sm:
    fontFamily: Bikeshed Accessible Sans, sans-serif
    fontSize: 17px
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: 0.01em
  label-lg:
    fontFamily: Bikeshed Accessible Sans, sans-serif
    fontSize: 19px
    fontWeight: 700
    lineHeight: 1.4
    letterSpacing: 0.04em
  label-md:
    fontFamily: Bikeshed Accessible Sans, sans-serif
    fontSize: 15px
    fontWeight: 700
    lineHeight: 1.4
    letterSpacing: 0.04em
  label-sm:
    fontFamily: Bikeshed Accessible Sans, sans-serif
    fontSize: 14px
    fontWeight: 700
    lineHeight: 1.4
    letterSpacing: 0.04em
  code-md:
    fontFamily: Bikeshed Accessible Mono, monospace
    fontSize: 17px
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: 0em
rounded:
  sm: 4px
  md: 6px
  lg: 10px
  full: 999px
spacing:
  xs: 6px
  sm: 12px
  md: 20px
  lg: 32px
  xl: 48px
motion:
  fast:
    duration: 0ms
    timingFunction: linear
  normal:
    duration: 0ms
    timingFunction: linear
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.label-lg}"
    rounded: "{rounded.md}"
    padding: 16px
    height: 48px
  button-secondary:
    backgroundColor: "{colors.secondary}"
    textColor: "{colors.on-secondary}"
    typography: "{typography.label-lg}"
    rounded: "{rounded.md}"
    padding: 16px
    height: 48px
  link:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.primary}"
    typography: "{typography.body-md}"
  card:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.lg}"
    padding: 32px
  callout:
    backgroundColor: "{colors.surface-variant}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.md}"
    padding: 20px
  table-header:
    backgroundColor: "{colors.surface-variant}"
    textColor: "{colors.on-surface}"
    typography: "{typography.label-md}"
    padding: 12px
  divider:
    backgroundColor: "{colors.outline}"
    textColor: "{colors.surface}"
    typography: "{typography.label-sm}"
  caption:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface-variant}"
    typography: "{typography.body-sm}"
  badge:
    backgroundColor: "{colors.surface-variant}"
    textColor: "{colors.on-surface-variant}"
    typography: "{typography.label-sm}"
    rounded: "{rounded.full}"
    padding: 6px
  status-done:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.tertiary}"
    typography: "{typography.label-md}"
  icon:
    textColor: "{colors.neutral}"
---

## Overview

**Purpose.** For the reader who has the hardest time with a page: low vision, dyslexia, a second language, an old phone in bright sun. They read public notices, course material and letters about their own care. In the first second the page should feel easy: big, clear words that hold still.

**Contrast.** AAA

**Temperament.** Density 1, tempo 1, motion 0. A page that holds little and leaves room around it, sizes that step evenly, and nothing at all that moves.

**Stance.** Quiet: one deep blue for links, the main action, the heavy rule under a title and the pin that holds a notice up, and everything else ink on cream, with structure drawn in heavy rules rather than colour. A cover is a public notice: a cream sheet in an ink frame, pinned at its top-right corner.

**Calling card.** Heavy rules: every divider, table rule and the rule under a title drawn at 2 px, twice that under a table's head or above a total, thick enough to see with low vision, on a dim screen and on a grey printout, carried by `--rule-weight`. A cover carries the same weight as a 4 px ink frame round a cream notice, pinned up at its corner (`--gradient-brand`, `--pattern`).

Accessible is built for the reader everything else forgets, and everyone else benefits. It takes its look from a good public notice and a large-print book: type set big and distinct, a soft cream page that does not glare, links always underlined, and lines heavy enough to find with a magnifier. Every text pair reaches WCAG AAA (7:1), in both schemes.

The faces are Bikeshed Accessible Sans and Bikeshed Accessible Mono, renamed subsets of Atkinson Hyperlegible Next and Atkinson Hyperlegible Mono, drawn with a charity for blind and low-vision people so that easily confused letters and figures (I, l and 1; O and 0; b and d) stay distinct. Some rarer Latin Extended-A letters are not in the upstream faces and fall back to the reader's system font.

Use it for public information, education and anything a wide public must be able to read: a notice to residents, a clinic's letter, course material, a benefits explainer, an accessibility statement. It is also a good choice whenever a document's readers are unknown.

What is real and what is a stand-in: the faces are real and kept; the sample logo, a ramp and its handrail with no letters, and Riverside Community Clinic's words and figures are placeholders.

## Colors

Every text colour reaches at least 7:1 against every ground it sits on, in both schemes. No colour carries meaning on its own: a status always has a word, a link always has an underline, an error always has a heading.

- **Primary, deep blue `#133796`:** links and the one action a page asks for, always underlined.
- **On-primary, white:** text on primary.
- **Secondary, bronze `#7a4210`:** a secondary action, and the warm series in a chart.
- **Tertiary, deep green `#033e22`:** done, approved, eligible, with the word.
- **Neutral `#4f4d47`:** list markers and icons, at 7.9:1 itself.
- **Surface, cream `#faf7ee`, and on-surface `#161a1f`:** a soft cream page, as dyslexia style guides advise, so a bright screen does not glare, and a near-black ink.
- **Surface-variant `#eee9de` and on-surface-variant `#3d4149`:** panels, table headers and code on the first; secondary text in the second, still at 8.5:1 on the panel.
- **Outline `#74716b`:** the edge of an input, a card or a table, at 4.5:1 on the page, well past the 3:1 a boundary needs.
- **Error `#8d1b17`:** errors, with a heading and an explanation.
- **Band, notice cream `#f0e4bf`, and on-band, the ink:** a cover, a title slide or a masthead is a public notice, a cream sheet inside a 4 px frame of the ink, with ink type at 13.8:1 and the deep blue mark.

In the dark scheme the page is a warm near-black `#1e1b12`, the words a cream `#f1eee6` and links a light blue `#b4c5ff`. The notice turns dark with the page: a deep warm sheet `#2c2820`, a step above the page, framed and lettered in cream at 12.6:1, so a cover is never the brightest thing on a dim screen. Print uses the light scheme.

| Pair | Light | Dark |
|---|---|---|
| on-surface on surface | 16.3:1 | 14.8:1 |
| on-surface-variant on surface | 9.6:1 | 10.9:1 |
| primary on surface (links) | 9.7:1 | 10.1:1 |
| on-primary on primary | 10.4:1 | 10.7:1 |
| error on surface | 8.5:1 | 9.5:1 |
| on-surface on surface-variant | 14.4:1 | 13.0:1 |
| primary on surface-variant | 8.6:1 | 8.9:1 |
| on-band on band | 13.8:1 | 12.6:1 |
| on-secondary on secondary | 8.0:1 | 8.3:1 |

**Charts** take, in order: deep blue `#133796`, bronze `#7a4210`, deep green `#033e22`, then the grey `#3d4149` and the ink. Every one is a text colour as well, so every one passes 7:1 on the page, which keeps them all dark; they are told apart by hue (blue and bronze sit opposite each other, the green between them) and by chroma and lightness (the green darkest, the bronze lightest). Every series is labelled in words on the chart itself, never in a legend alone, and every chart has its numbers in a table or a sentence. By night: light blue `#b4c5ff`, a light bronze `#dba475` and a pale green `#b9f0d1`.

## Typography

Bikeshed Accessible Sans, weights 400 and 700 with a true italic, sets everything; Bikeshed Accessible Mono sets code. The smallest size in the design is 14 px, for the shortest labels only, and the reading size is 19 px.

Scale ratio 1.2, from 19 px body text: 16, 19, 23, 27.5, 33, 39.5 and 47 px. In print, 19 px body is 12.5 pt and nothing prints below 10.5 pt.

- **Display, 47, 39.5 and 33 px at 700:** a cover or a single key fact. Tracked in only by −0.01 em, the least the scale allows, because wide letters are easier to tell apart; set at 1.15 to 1.2.
- **Headline, 33, 27.5 and 23 px at 700:** the title and section headings, in a strict order with no level skipped.
- **Title, 23, 19 and 16 px at 700:** a step, a question in a list of questions, a card's heading.
- **Body, 23, 19 and 17 px at 400:** 19 px at 1.6 is the reading size, tracked open by 0.01 em because a little more space between letters helps readers with dyslexia; 17 px for notes; 23 px for an opening summary.
- **Label, 19, 15 and 14 px at 700, tracked 0.04 em, the least short labels take:** buttons at 19 px; table headers, field names and dates at 15 and 14 px, in sentence case, small enough that "Invoice number" or "Amount due (USD)" stays on one line beside its value, and bold so it still reads at AAA.

Line height is at least 1.5 for body text and paragraphs are separated by more than one line, so text stays readable when a reader overrides spacing. Use italic sparingly, for titles of works; never set a whole paragraph in it. Bold marks the one phrase that matters. The sans has proportional figures by default and tabular figures on request: every table and total uses `font-variant-numeric: tabular-nums`.

## Layout

Spacing is generous: xs 6 px, sm 12 px, md 20 px, lg 32 px, xl 48 px. Paragraphs are separated by md; a section heading has lg above it; distinct parts of a page are separated by xl and a heavy rule.

The grid is one column of about 60 characters (roughly 640 px at 19 px), because long lines are hard to track; nothing sits beside the text. Interactive targets are at least 48 px high. Content reflows to 320 px without horizontal scrolling, except a data table, which scrolls inside its own labelled box. The order in the source is the reading order.

## Elevation & Depth

Flat. Boundaries are drawn with a visible line, never implied by a soft shadow, because a shadow is invisible to many low-vision readers and in high-contrast modes. A card's edge is its 2 px rule and nothing else, so `--shadow-1` and `--shadow-2` are none: a ring on top of the rule would make a 5 px grey frame, a box inside a box. A sheet lies on its slightly darker desk without a frame. `--shadow-3` is a 3 px ring of the ink for the one thing that must stand out. There is no glow, no glass and no gradient behind text, and the pattern is the pin in a corner, nothing more.

## Shapes

Modest corners that keep shapes recognisable: sm 4 px for code and badges, md 6 px for buttons and callouts, lg 10 px for cards, full for pills. Every shape that can be clicked has a visible border or fill, not only a hover state.

Rules are 2 px (`--rule-weight`), solid, in the outline colour. A template that doubles the rule for a table's head or an invoice's total draws 4 px in the ink, and the rule under a title is the same 2 px in the deep blue. There is no **ornament**: a break between major parts is the heavy rule with space above and below it, seen rather than inferred from a blank line. The one drawn shape is the **pin** (`--pattern`): a drawing pin leaning into the top-right corner of a cover and of the page's first screen, deep blue in an ink outline by day, light blue in a cream outline by night, never under a word.

## Motion & Micro-interaction

None. Both durations are 0 ms, and `effects.css` sets both `--motion-enter` and `--motion-ambient` to `none`, so nothing fades, slides or animates, whatever the reader's settings and whatever a template asks for. State changes show by a change of colour and text together, at once. Focus is a 3 px ring in the ink with a 2 px offset, on every element that can take focus.

## Voice & Content Strategy

Accessible writes in plain language for a reader who may be tired, stressed or reading in a second language. `VOICE.md` has the detail:

- **Plain language:** short sentences, common words, one idea per sentence; a necessary term is explained the first time it appears.
- **Structure:** the most important thing first; headings that say what the section answers; numbered steps for a process.
- **Links:** link text says where it goes ("Read the eligibility rules").
- **Numbers and dates:** digits; dates written out in full, with the day of the week where it helps: Tuesday, November 24, 2026.
- **Alternatives:** every image has alt text; every chart has its numbers in a table or a sentence.

## Components

- **Buttons:** deep blue `button-primary` and bronze `button-secondary`, at least 48 px high, label-lg in bold, md corners, and a label that says what happens.
- **Link:** deep blue, body size, always underlined, with a visible focus ring.
- **Card:** the page colour inside its 2 px outline and nothing else, with lg corners.
- **Callout:** surface-variant with md corners and a heading inside it, such as "Important" or "Deadline", so its role does not depend on colour.
- **Table:** `table-header` in label-md on surface-variant, heavy `divider` rules, a caption above, header cells marked as such.
- **Divider:** the outline at 2 px.
- **Caption:** body-sm in on-surface-variant, still at 9.6:1.
- **Badge:** label-sm on surface-variant with full corners and a visible word.
- **Status done:** label-md in deep green, beside the word.
- **Icon:** neutral, at least 20 px, always beside a text label.
- **Error text:** error colour under a heading that says what went wrong and how to fix it.
- **Code:** Bikeshed Accessible Mono on surface-variant, sm corners.

## Do's and Don'ts

- Do underline every link, in body text and everywhere else.
- Do keep body text at 19 px or larger and never set any text below 14 px; keep 14 and 15 px for bold labels.
- Do keep every text pair at 7:1 or more in both schemes.
- Do give every image alt text and every chart its numbers in words or a table.
- Do keep headings in order, with no level skipped.
- Do show focus with a visible ring on everything that can take it.
- Don't use colour alone to show a status, an error or a link.
- Don't animate anything, including a smooth scroll.
- Don't set text in capitals for more than a word or two, or in italic for more than a title.
- Don't put text over an image or a pattern.
- Don't use "click here", "read more" or "learn more" as link text.

## Decisions

- The design declares AAA, and every vocabulary pair passes 7:1 in both schemes, because the Purpose is the reader with the hardest time with a page.
- The page is a soft cream (`#faf7ee`) rather than a cool white, because glare is the first thing that tires a reader with dyslexia or low vision; it leans away from the blue on purpose, and the ink and the blue still pass AAA on it.
- The faces stay Atkinson Hyperlegible Next and Mono, renamed, because their letters were drawn to be told apart by readers with low vision, which is the Purpose itself.
- The scale ratio is 1.2 from a 19 px body, because density 1 and tempo 1 want large type in calm, even steps; display sizes take the mildest negative tracking the rules allow, −0.01 em, because wider letters are easier to tell apart.
- The accent is a deep blue (`#133796`), because a link must stand apart from the ink by hue as well as by its underline; by night it is a light blue `#b4c5ff` on a warm near-black `#1e1b12`, which keeps 10:1 and keeps Accessible's night page apart from the cooler night pages of its neighbours.
- The calling card is the heavy rule, carried by `--rule-weight` at 2 px, because a 1 px line disappears for many low-vision readers, on a dim screen and in a grey printout, and a heavy one organises the page without needing colour; 3 px was tried and made a forty-row invoice read as a grid of bars.
- `band` is notice cream `#f0e4bf`, and `--gradient-brand` and `--gradient-accent` draw it inside a 4 px frame of the band's own ink, because the readers this design serves meet their most important pages as public notices: a cream sheet, framed, lettered in black, pinned where everyone can read it. The frame is drawn in `on-band`, so it is ink by day and cream by night, and it never needs the blue, which stays with links, the rule under a title and the pin.
- By night the notice is a deep warm sheet `#2c2820` framed and lettered in cream, because a cream cover at night would be the brightest thing on a dim screen (D-17).
- The cover's mark is the deep blue ramp on the cream notice and the light blue one on the night sheet, so the one colour a cover carries is the mark.
- `--shadow-1` and `--shadow-2` are none, so a card's 2 px rule is its only edge (D-35); `--shadow-3` stays a 3 px ring of the ink, never a soft shadow, because a soft shadow is invisible to many readers this design is for.
- `--ornament` is `none`, so under a title the page draws the design's own 2 px rule in the deep blue: the heavy rule is the calling card, and a bar over it would only be a second underline.
- `--pattern` is a drawing pin leaning into the top-right corner of a 1600 by 1000 tile (`graphics/pin.svg`, and a light blue twin by night), at x ≥ 1500 and y ≤ 110, because a public notice is pinned where everyone can read it: on a cover it holds the cream sheet up in its ink frame, and on the page's first screen it holds the page. It is drawn side-on and leaning, with a heavy outline, so it reads as a pin at a thumbnail's size and at the half strength a deck gives a pattern, and it keeps above the first screen's figure card and clear of every word.
- The sample logo is a ramp rising to a landing under its handrail, because a ramp is the way into a building that everyone can take, which is the Purpose itself (D-45).
- The secondary is a bronze `#7a4210` and the tertiary a deep green `#033e22`, so the first three chart colours differ in hue, chroma and lightness while each still passes 7:1 as text (D-19).
- Label-md is 15 px and label-sm 14 px, bold, the AAA floor for small text, because a field name such as "Invoice number" or "Amount due (USD)" has to stay on one line beside its value in a three-column invoice; at 14 to 15 px in bold it does, and still passes 7:1.
- The slashed zero stays in every role, display included, because the face has no other zero and a zero that cannot be read as an O is what the face was drawn for; a section number "01" reads as a zero and a one to the readers this design serves.
- `--motion-enter` and `--motion-ambient` are both `none` and both durations 0 ms, with no keyframes at all, because the Temperament's motion is 0 and motion makes reading hard for some of this design's readers.
- The three logo properties name a deep blue mark for the cream page and the cream notice, and a light blue one for the dark page and the night sheet, so the mark is seen on every ground.
- Rejected: a reading-tool look, yellow type in a heavy slab face on a black ground, because it suits a few readers and tires many, and a black ground prints badly.
- Rejected: an editorial page in a large serif across two columns, because two columns break the reading order for a screen reader and a magnifier, and a serif's fine strokes thin out at low vision.
