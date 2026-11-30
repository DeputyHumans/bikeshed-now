---
# SPDX-License-Identifier: Apache-2.0
version: alpha
name: Ledgerline
description: A bookkeeper's ledger. Grey-green paper ruled in faint green, with the red double rule of a money column, figures standing in straight columns, a book serif for titles over a plain sans for the rows, and covers in ledger green. For statements, invoices, payroll summaries and year-end packs.
colors:
  primary: "#9b1838"
  on-primary: "#ffffff"
  secondary: "#1a4232"
  on-secondary: "#ffffff"
  tertiary: "#5d7fa6"
  neutral: "#7c8b80"
  surface: "#e9f0e6"
  on-surface: "#1d2721"
  surface-variant: "#e1e8de"
  on-surface-variant: "#4b5a51"
  outline: "#b0cbb2"
  error: "#8a3d0c"
  band: "#003c17"
  on-band: "#f3eedd"
  dark:
    primary: "#e98aa3"
    on-primary: "#0d1a13"
    secondary: "#5b9479"
    on-secondary: "#0d1a13"
    tertiary: "#b5cbe6"
    neutral: "#7f8f84"
    surface: "#0d1a13"
    on-surface: "#e2e8df"
    surface-variant: "#16231b"
    on-surface-variant: "#a9b8ad"
    outline: "#3d5c48"
    error: "#f0a27c"
    band: "#00341a"
    on-band: "#efe9d6"
typography:
  display-lg:
    fontFamily: Bikeshed Ledgerline Display, Georgia, serif
    fontSize: 48px
    fontWeight: 400
    lineHeight: 1.1
    letterSpacing: -0.02em
    fontFeature: '"lnum", "pnum"'
  display-md:
    fontFamily: Bikeshed Ledgerline Display, Georgia, serif
    fontSize: 40px
    fontWeight: 600
    lineHeight: 1.12
    letterSpacing: -0.018em
    fontFeature: '"lnum", "pnum"'
  display-sm:
    fontFamily: Bikeshed Ledgerline Display, Georgia, serif
    fontSize: 33px
    fontWeight: 600
    lineHeight: 1.15
    letterSpacing: -0.012em
    fontFeature: '"lnum", "pnum"'
  headline-lg:
    fontFamily: Bikeshed Ledgerline Display, Georgia, serif
    fontSize: 27.5px
    fontWeight: 600
    lineHeight: 1.2
    letterSpacing: -0.01em
  headline-md:
    fontFamily: Bikeshed Ledgerline Display, Georgia, serif
    fontSize: 23px
    fontWeight: 600
    lineHeight: 1.25
    letterSpacing: -0.005em
  headline-sm:
    fontFamily: Bikeshed Ledgerline Display, Georgia, serif
    fontSize: 19px
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: 0em
  title-lg:
    fontFamily: Bikeshed Ledgerline Text, Arial, sans-serif
    fontSize: 19px
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: 0em
  title-md:
    fontFamily: Bikeshed Ledgerline Text, Arial, sans-serif
    fontSize: 16px
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: 0em
  title-sm:
    fontFamily: Bikeshed Ledgerline Text, Arial, sans-serif
    fontSize: 13.5px
    fontWeight: 700
    lineHeight: 1.4
    letterSpacing: 0.01em
  body-lg:
    fontFamily: Bikeshed Ledgerline Text, Arial, sans-serif
    fontSize: 19px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0em
  body-md:
    fontFamily: Bikeshed Ledgerline Text, Arial, sans-serif
    fontSize: 16px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0em
  body-sm:
    fontFamily: Bikeshed Ledgerline Text, Arial, sans-serif
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.45
    letterSpacing: 0.005em
  label-lg:
    fontFamily: Bikeshed Ledgerline Text, Arial, sans-serif
    fontSize: 14px
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: 0.02em
  label-md:
    fontFamily: Bikeshed Ledgerline Text, Arial, sans-serif
    fontSize: 13px
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: 0.04em
  label-sm:
    fontFamily: Bikeshed Ledgerline Text, Arial, sans-serif
    fontSize: 12px
    fontWeight: 600
    lineHeight: 1.3
    letterSpacing: 0.06em
  code-md:
    fontFamily: ui-monospace, monospace
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: 0em
rounded:
  sm: 1px
  md: 2px
  lg: 3px
  full: 999px
spacing:
  xs: 4px
  sm: 8px
  md: 12px
  lg: 24px
  xl: 36px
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
    padding: 12px
    height: 40px
  button-secondary:
    backgroundColor: "{colors.secondary}"
    textColor: "{colors.on-secondary}"
    typography: "{typography.label-lg}"
    rounded: "{rounded.md}"
    padding: 12px
    height: 40px
  link:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.primary}"
    typography: "{typography.body-md}"
  card:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.lg}"
    padding: 24px
  callout:
    backgroundColor: "{colors.surface-variant}"
    textColor: "{colors.on-surface}"
    rounded: "{rounded.md}"
    padding: 12px
  table-header:
    backgroundColor: "{colors.surface-variant}"
    textColor: "{colors.on-surface-variant}"
    typography: "{typography.label-md}"
    padding: 8px
  total-row:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface}"
    typography: "{typography.title-md}"
  divider:
    backgroundColor: "{colors.outline}"
    textColor: "{colors.on-surface}"
    typography: "{typography.label-sm}"
  ruled-off:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.primary}"
    typography: "{typography.title-md}"
  caption:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.on-surface-variant}"
    typography: "{typography.body-sm}"
  badge:
    backgroundColor: "{colors.surface-variant}"
    textColor: "{colors.secondary}"
    typography: "{typography.label-sm}"
    rounded: "{rounded.sm}"
    padding: 4px
  status-done:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.secondary}"
    typography: "{typography.label-md}"
  icon:
    textColor: "{colors.neutral}"
  error-text:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.error}"
    typography: "{typography.body-md}"
  cover:
    backgroundColor: "{colors.band}"
    textColor: "{colors.on-band}"
    typography: "{typography.display-lg}"
  code:
    backgroundColor: "{colors.surface-variant}"
    textColor: "{colors.on-surface}"
    typography: "{typography.code-md}"
    rounded: "{rounded.sm}"
    padding: 4px
---

## Overview

**Purpose.** For the clients of a small bookkeeping practice and the partners who run it, reading a monthly statement, an invoice, a payroll summary or a year-end pack, on paper or as a PDF at the end of the month. In the first second they should feel the books are kept: grey-green paper ruled in faint green, figures standing in straight columns, and a red rule where the money column starts.

**Temperament.** Density 3, tempo 1, motion 0. A page that holds forty rows of figures without crowding, a slow and even rhythm with one modest title, and nothing that moves.

**Stance.** Quiet: green only in the ruling, the paper and the covers' cloth; ledger red only in the money column, the auditor's tick and the links; everything else is ink on grey-green paper.

**Calling card.** The ruled ledger leaf: a grey-green leaf ruled in green, carried by `--surface-raised` (every sheet and card is that leaf), the outline colour (the green ruling between every row it holds) and `--pattern` (the ruling itself, with the red double rule of a money column, beside a cover's words).

Ledgerline is the page of a bound account book. The paper is a grey-green with the cast of an old ledger leaf, ruled in a faint green; the figures stand in tabular columns; the titles are set in a calm book serif; and the red ink is kept for the double rule down the money column, the tick set against a figure that agrees, and the links. It is drawn for paper first and for screens that show the same sheets.

Two faces share the work. Bikeshed Ledgerline Display, a renamed subset of Spectral, sets titles and headings: a narrow, sharp book serif at 400 for a title and 600 for a heading or a figure on a slide, with lining figures that stand level with the capitals. Bikeshed Ledgerline Text, a renamed subset of Public Sans, sets every row, total, note and label: a plain, sturdy sans with a true italic and tabular figures that line up to the cent.

Use it for a monthly statement, an invoice, a payroll summary, a year-end pack, a budget, a fee schedule or a letter that goes out with any of them. For a CV or a letter on its own, Classic suits better; for a launch deck, Nightglow.

What is real and what is a stand-in: nothing here is a person's own material. The sample logo, a tally gate of five strokes, is a placeholder for a practice's own mark; Fenwick & Daughters and every figure in the samples are made up.

## Colors

Colour is used as a bookkeeper uses inks: black for the entries, red for the money column and the tick, and the green of the ruled paper underneath.

- **Primary, ledger red `#9b1838`:** links, one main action, the auditor's tick and a figure set apart. The money column's double rule in the pattern is a lighter shade of it, `#e46a83`, so it reads on the green cloth as well as the paper. By night `#e98aa3`, a lighter, rosier red that keeps 7.3:1 on the night page.
- **On-primary, white:** text on a red button. By night the dark ink `#0d1a13`.
- **Secondary, ledger green `#1a4232`:** a second action, a reconciled or paid status, the first series of a chart that is not about money owed. By night `#5b9479`.
- **Tertiary, blue pencil `#5d7fa6`:** the auditor's query in a margin and the third series of a chart; never body text, since it keeps 3.6:1 and is meant for marks. By night `#b5cbe6`.
- **Neutral `#7c8b80`:** list markers, chart axes and icons.
- **Surface `#e9f0e6` and on-surface `#1d2721`:** grey-green ledger paper and a green-black ink. By night a green-black page `#0d1a13` and a pale grey-green `#e2e8df`, kept short of white.
- **Surface-variant `#e1e8de` and on-surface-variant `#4b5a51`:** a table's head, the amount-due box and quiet panels; dates, references and captions. By night `#16231b` and `#a9b8ad`.
- **Outline `#b0cbb2`:** the green of the ruling, the line between every row, drawn to show on the leaf as a ledger's ruling does. By night `#3d5c48`, the same ruling lit a little against the night leaf.
- **Error `#8a3d0c`:** a rust, kept apart from the ledger red so a warning never reads as a figure set apart; always with the word. By night `#f0a27c`.
- **Band `#003c17` and on-band `#f3eedd`:** ledger green, the cloth of a bound account book, with a cream ink, for a cover, a title slide or a masthead. By night the cloth stays deep, `#00341a`, with `#efe9d6` on it.

| Pair | Light | Dark |
|---|---|---|
| on-surface on surface | 13.2:1 | 14.3:1 |
| on-surface-variant on surface | 6.3:1 | 8.6:1 |
| primary on surface (links) | 7.0:1 | 7.3:1 |
| primary on surface-variant | 6.5:1 | 6.7:1 |
| on-primary on primary | 8.1:1 | 7.3:1 |
| on-secondary on secondary | 11.2:1 | 5.1:1 |
| on-band on band | 10.9:1 | 11.5:1 |
| error on surface | 6.6:1 | 8.7:1 |
| on-surface on the raised leaf | 13.6:1 | 12.7:1 |
| on-surface-variant on the raised leaf | 6.5:1 | 7.6:1 |
| primary on the raised leaf | 7.2:1 | 6.5:1 |

**Charts** take four inks that a black-and-white printer still keeps apart, from dark to light: the ink `#1d2721`, ledger green `#1a4232`, ledger red `#9b1838` and blue pencil `#5d7fa6`, each at 3.6:1 or more on the paper; a fifth series is the ink again, dashed. Label each series directly. A quantity is a ramp of the green from the outline `#c3d3c3` to `#1a4232`. By night the same four, lifted: `#e2e8df`, `#5b9479`, `#e98aa3` and `#b5cbe6`. A deck draws its first series in the primary, so a chart of money owed reads in red, as a ledger would write it.

## Typography

Scale ratio 1.2, from a 16 px body: 13.5, 16, 19, 23, 27.5, 33, 40 and 48 px. A minor third keeps the steps small, as tempo 1 asks: a title is larger than a heading and a heading larger than a row, and nothing more.

- **Display, 48, 40 and 33 px:** a statement's or a pack's title (48 px at 400), a statement slide or a row of figures on a slide (40 px at 600, so a figure is the plain focal point), and the one figure a reader came for, such as the amount due (33 px at 600). Tracked in by 0.012 to 0.02 em and set at 1.1 to 1.15. Display figures are lining and proportional (`"lnum", "pnum"`), so a 1 sits close to its neighbours and a 0 stays a figure.
- **Headline, 27.5, 23 and 19 px at 600:** a document's sections: Summary, Bank accounts, Payroll.
- **Title, 19 px, 16 px and 13.5 px in the text face at 700, 600 and 700:** a total such as Amount due, a client's or an account's name, a sub-heading inside a table. The largest title is in the text face, not the serif, so a total sets in the same tabular figures as the column above it and its cents stand under theirs.
- **Body, 19, 16 and 14 px at 400:** 16 px at 1.5 is the reading size, untracked, kept under 72 characters a line; 14 px for the rows of a dense table and for notes; 19 px for the opening line of a letter.
- **Label, 14, 13 and 12 px at 600, tracked 0.02 to 0.06 em:** buttons, column heads such as Debit, Credit and Balance, and references.

Every column of figures uses tabular figures (`font-variant-numeric: tabular-nums`), so cents line up under cents; Public Sans draws them on request. Running text keeps its proportional figures. In print the body is 10.5 pt, a dense table 9.25 pt and the smallest label 8 pt. Use the text face's true italic for a note on a row ("estimated", "awaiting receipt"), never a slanted roman.

## Layout

Each page is a fixed US Letter sheet whose padding is its margin, 0.65 in or more on every side; the sheet's size lives in one pair of properties beside its `@page` rule, so A4 is one line. The grid is twelve columns with 12 px gutters inside the margin: a description takes the first six or seven, and each money column takes two, right-aligned, so Debit, Credit and Balance stand in the same place on every page. Prose keeps to about 68 characters a line (eight columns).

Spacing is close, as density 3 asks: xs 4 px between a figure and its note, sm 8 px of padding in a table cell, md 12 px between paragraphs and entries, lg 24 px before a section heading, xl 36 px between a letterhead and the body. A row is 24 px high at the reading size, the same pitch as the ruling. A statement that runs past one sheet carries its balance forward at the foot ("Carried forward") and back at the head of the next, and numbers each sheet "2 / 3". On a phone at 320 px, money columns fold under their description and keep their right alignment.

## Elevation & Depth

On paper, none: a sheet is a sheet. On screen, a sheet sits on the paler backdrop with a short paper shadow from one light above, in the ink's own green-black (`--shadow-2`), and the raised surface is the ledger leaf itself (`--surface-raised`, `#edf3e9`), a shade lighter than the page and as green. `--shadow-1` is the faintest contact shade, and `--shadow-3` lifts the one thing that floats. By night there is no fall at all: a raised sheet is a lighter green-black, `#17261d`, with a hairline at its edge, and that hairline is its only edge. Print drops every shadow.

## Shapes

Corners are square, as a ledger's are: sm 1 px, md 2 px, lg 3 px, and full only for a status dot. Rules are 1 px and solid (`--rule-weight`, `--rule-style`), in the ruling green between rows and sections, and twice that in ink under a table's head and above a total, where a bookkeeper's pen bears down. The weight and style are the plain ones; what makes them a ledger's is their green on the green leaf.

The **pattern** is the ledger leaf's ruling: a faint green line every 24 px, and the red double rule where a money column starts, on a tile 1200 px square whose drawing lies wholly in its outer quarter and fades in from the left, so that anchored to a cover's top right it sits beside the words and never under them. The **ornament** is the auditor's tick, a single pen stroke in ledger red, under a title on the design's page and under a section's heading on a slide; once a page at most.

## Motion & Micro-interaction

None. Both durations are 0 ms, and `--motion-enter` and `--motion-ambient` are `none`: a statement is there when the page opens, as a ledger is when it is opened. Print is still, and so is every screen.

## Voice & Content Strategy

Ledgerline writes as a good bookkeeper writes to a client: plain, exact and calm, with every figure checkable. `VOICE.md` holds the detail:

- **Tone:** steady and specific. Reassurance comes from the figures agreeing, not from adjectives.
- **Figures:** always with their date and their account: "$4,212.06 in the operating account at March 31".
- **Requests:** what is missing, why it matters and the date it is needed by.
- **Dates and money:** March 31, 2027; $1,465.00, with cents on every amount in a table.
- **Headings:** sentence case, the name of the account or the period: "Payroll, March".

## Components

- **Buttons:** red `button-primary` and green `button-secondary`, label-lg, md corners, on screen only. One primary action a page, such as "Pay the March invoice".
- **Link:** ledger red in the body size, underlined. In print, the address is written out.
- **Card:** a paler leaf with lg corners and the paper shadow on screen; on paper, a fine rule round it.
- **Callout:** surface-variant with md corners, for a note such as "Two receipts still to come".
- **Table:** `table-header` in label-md on surface-variant, every row ruled in the ledger's green, figures right-aligned in tabular figures, header rows repeated on every printed page.
- **Total row:** title-md in the text face, with the ink rule above it at twice the weight; the line a reader looks for first.
- **Ruled-off:** a closing balance in title-md in ledger red, with the auditor's tick beside it once it agrees with the bank.
- **Divider:** the faint green rule between sections.
- **Caption:** body-sm in on-surface-variant, for a source, a reference or "Figures in US dollars".
- **Badge:** label-sm in ledger green on surface-variant, sm corners, for Reconciled or Paid.
- **Status done:** label-md in ledger green, always with the word.
- **Query:** a blue-pencil tick in the margin beside a figure that is waiting on the client, with the word Query in on-surface-variant; the pencil marks, the word explains.
- **Icon:** neutral, line-drawn, at text size.
- **Error text:** the rust, with what failed and what to do.
- **Cover:** ledger green with cream type and the ruling at its edge, for a year-end pack's front or a deck's title slide.
- **Code:** monospace on surface-variant, sm corners, for an account code or a reference.

## Do's and Don'ts

- Do set every column of figures in tabular figures, right-aligned, with cents on every amount.
- Do rule every row in the faint green, and rule a table's head and its total in ink at twice the weight.
- Do carry a balance forward at the foot of a sheet and back at the head of the next.
- Do check a statement on US Letter and A4, and in black and white.
- Do put the date and the account beside every balance.
- Don't put the ruling pattern behind a table or a paragraph a reader came for.
- Don't use red for a negative figure on its own; write it in brackets, (1,240.00), as well.
- Don't set body text below 14 px (9.25 pt), even in a dense table.
- Don't add a second accent, a tinted row on every other line, or a shadow in print.
- Don't use the blue pencil for anything but a query or a chart series.

## Decisions

- The ground is a grey-green ledger paper (`#e9f0e6`) with a green-black ink (`#1d2721`), because the Purpose is a statement that reads as a page of a kept account book, and the green cast is what tells a ledger leaf from plain white paper at a glance (D-10, D-13).
- The calling card is the ruled ledger leaf, because the ruling is what every page of an account book shares and what a client recognises before reading a figure. It is carried by what every document reads: `--surface-raised`, so every sheet and card is the grey-green leaf; the outline colour, so a statement's or an invoice's rows are ruled in green on that leaf; and `--pattern`, so a cover carries the ruling and the money column at its edge (D-05).
- The red double rule of a money column lives only in the pattern, as a detail of the ruled leaf: a ledger rules its money columns off in red, and keeping the double there leaves every table's own rules single and fine, as forty rows need (D-37).
- Rows are separated by rules as well as space, against the usual order (D-37), because a reader follows a row of figures across six columns, and a ruled line is what a ledger has always given the eye for that; the ruling stays in the faintest green so it carries the eye without adding noise.
- Spectral for titles and headings over Public Sans for the rows: Spectral is a narrow book serif with sharp, quiet details that gives a title the weight of a bound book without shouting (tempo 1), and Public Sans is a plain, sturdy sans with tabular figures and a true italic, so forty rows of figures line up to the cent and a note on a row is never a faked italic (D-20, D-28, D-29).
- The largest title, which sets a total such as Amount due, is in the text face at 700, so the total uses the same tabular figures as the column above it and its cents stand under theirs (D-28).
- A row of figures on a slide and a statement slide are set at 40 px in Spectral's 600, so a figure is the plain focal point of its slide and not a light serif beside a bolder heading (D-32).
- Ledger red (`#9b1838`) is the one accent, kept to links, one action, the tick, a figure set apart and the money column, because red ink is the bookkeeper's mark (D-14). By night it becomes a lighter, rosier `#e98aa3` on a slightly greener `#0d1a13`, which keeps 7.3:1 and sets the night page apart from the other red-on-dark designs (D-08, D-17).
- The band is ledger green (`#003c17`) with cream type, the cloth of a bound account book, deep enough to stay deep by night (`#00341a`); `--gradient-brand` runs it from `#00461c` into `#00331a`, one hue's own range, darkening toward the foot like cloth (D-15, D-17).
- `--gradient-accent` is the same green a shade apart, so a social post keeps cream type on a deep ground in both schemes rather than falling back to the secondary, which is a light green by night (D-17).
- The tertiary is a blue pencil (`#5d7fa6`) for an auditor's query and the third chart series, and the error is a rust (`#8a3d0c`), not a second red, so a warning is never mistaken for a figure set apart; the chart inks step from dark to light so a black-and-white print keeps them apart (D-19, D-71).
- `--pattern` draws only in its tile's outer quarter and fades in from the left, so anchored to a cover's top right it sits beside a title and never under it; a 1200 px tile shows no repeat, and it has its own file by night because an image cannot read the scheme's colours (D-51).
- `--ornament` is the auditor's tick, because a tick against a figure that agrees is the other mark a bookkeeper makes in red, and it is a mark rather than another line under a title; it has a night file in the lighter red.
- `--shadow-1` to `--shadow-3` are paper shadows from one light above in the ink's own green-black, on screen only; by night they are hairline rings with no fall, so a sheet is lifted by lightness alone and its ring is its one edge (D-17, D-41).
- `--surface-raised` is the ledger leaf, `#edf3e9` (chroma 0.015), and not a near-white, because an invoice's sheet is the page a client reads, and on a white sheet the green ruling would not show; it stays a shade lighter than the page it lies on, so a card or a sheet is separated by tone before any line (D-35). By night the leaf is `#17261d`, lifted by lightness, with the ruling `#3d5c48` at about 2:1 on it.
- `--rule-weight` is 1 px and `--rule-style` solid, the plain rules a table of forty rows needs (D-37); they are not the card, their green on the leaf is.
- The three logo properties give the tally gate in ink and red on the paper, in light ink by night, and in cream on the green band, because a five-bar gate is how a bookkeeper counts in a margin, and no other built-in uses strokes struck through (D-45).
- No motion at all, both durations 0 ms and `--motion-enter: none`, because the Temperament's motion is 0 and a ledger does not arrive.
- The scale ratio is 1.2 from a 16 px body, with spacing on a 4 px base and a 12 px step between entries, because density 3 wants a page that holds many rows and tempo 1 wants small, even steps.
- Rejected: a bound-ledger cover look, an immersed deep green ground with gilt rules and a high-contrast serif throughout, because it would print as slabs of toner and the Purpose is the monthly statement inside the book, not its cover.
- Rejected: an adding-machine tape, a narrow single column of monospaced figures in violet ink on off-white, because monospace for a bookkeeper's letters and notes says "software" (D-27) and a tape cannot hold a statement's columns side by side.
