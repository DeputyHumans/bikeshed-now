# Design quality: how the built-ins are held to the design rules

The design rules are `claude-plugin/skills/bs-design/references/design-rules.md`, served with the `bs-design` skill at `/skills/bs-design/references/design-rules.md`. They are written for an agent making a design system for a person, and Bikeshed's own built-in designs and templates are held to every one of them. This page says how that holding works. It does not restate the rules: read them there.

## The labels

Each rule is `D-NN`, labelled **Do**, **Avoid** or **Never**. A built-in may break a Do or an Avoid on purpose, and says so in its DESIGN.md's Decisions section with an item `Waives D-NN: <the reason>`, the reason pointing at the design's Purpose or Temperament. A Never cannot be waived, and a waiver that names no rule, or names a Never, is itself a finding.

## What a built-in DESIGN.md carries

- **The Overview opens with labelled paragraphs**, each on its own line:
  - `**Purpose.**` names the reader, two kinds of document and the feeling at first sight, in a sentence of its own that shares no frame with another built-in's Purpose.
  - `**Temperament.**` gives density 1–3, tempo 1–3 and motion 0–3.
  - `**Stance.**` is one of quiet, marked, bold or immersed.
  - `**Calling card.**` names the token or effect property that carries it.
  - `**Contrast.** AAA` appears only for a design held to the higher contrast.
- **The Typography section** states `Scale ratio` and its number.
- **`## Decisions` comes last**, one list item per major choice, including:
  - the waivers;
  - the two directions not taken, as `Rejected:` items.

## What the check holds

`node scripts/check-design-quality.mjs` reads every design under `content/designs/` and every template under `content/templates/`, at any depth of category, and prints each rule an item breaks without a waiver (`--json` for a list; `--only <path>` for one item). It runs in `npm run check:content`, so `verify` and CI fail on a built-in that breaks a rule unwaived. A person's own design is never checked for taste. `scripts/lib/design-quality.mjs` holds the checks:

| Rules | What is read |
|---|---|
| D-01 to D-05, D-78 | the blocks above, and the Decisions section |
| D-13, D-17, D-83 | the light and dark ground and ink, in OKLCH, and a warm cream ground's hue against the primary's |
| D-67 | every ink on every ground it sits on, light and dark, `on-band` on `band` and `on-primary` on `primary` among them, against 4.5:1, or 7:1 for a design that declares AAA |
| D-15, D-16, D-90 | each gradient's saturated stops, each wide shadow in a saturated colour, and each unblurred offset of 4 px or more that the Calling card does not claim, in `effects.css` |
| D-20 to D-25 | families and weights, the text face's italic and bold in `fonts/fonts.css`, the upstream face from `fonts/OFL.txt`, body size and leading, small text, the stated scale ratio, display size, tracking and leading |
| D-85 | `headline-md` against `body-md`: two of size, weight and upstream face apart |
| D-38 | every `rounded` token short of a pill, against 32 px |
| D-30 | the bytes of `fonts/*.woff2` |
| D-42 to D-44, D-91 | `--motion-enter` and `--motion-ambient`, the end frame of every `@keyframes`, and every `cubic-bezier()` in a motion property or a front-matter `timingFunction` that overshoots |
| D-45 | the three logo properties |
| D-53 to D-56 | the words a reader sees: `specimen.json`, and each template's page without its head, styles, scripts and code |
| D-23, D-84, D-86, D-87, D-94 | each template's styles and markup: an HTML page that does not balance its headings or wrap its paragraphs pretty (the Markdown theme does both for a Markdown page), words filled through `background-clip: text`, capitals on paragraphs, list items, quotes and cells, justified text outside print, and heading levels that skip. A template has no Decisions, so these are fixed, never waived |
| D-23, D-53 to D-56, D-72, D-84, D-86, D-87, D-91, D-94, D-97 | a design's own `poster.html`, with the stylesheets it loads: what a template's page is held to, motion that answers reduced motion and does not overshoot, no script written into the page, every file it loads there, one named in a `data-` attribute too, and every file of its `components/` and `assets/` described in `AGENTS.md`, by its own line or its folder's, and in `components/` no colour of the design's own without a fallback. Its design's Decisions waive what they may |
| D-08 | across all designs: no shared display and text pair, no two closer than 0.08 in OKLab on primary plus ground by day or by night, no two bands closer than 0.05, no repeated calling card |

`tools/design-quality.test.mjs` breaks each rule once against a fixture that keeps them all, and holds that every id the check cites is defined in the rules, with each Never labelled as one.

## What a render decides

Some rules cannot be checked from files: an accent's share of the screen (D-14), the focal point (D-32), the blank-label check (D-09), a poster's first screen (D-96), the scored review (D-80), and most of the list of tells (D-95), such as a stripe down one side of a card, a heading nearer the block above, words against an edge or a picture under a wash. A built-in is reviewed by someone who did not make it. The reviewer works from renders of:
- the design's page at 1440 × 900 and 390 × 844, light and dark;
- its own poster, where it has one, at 1280 × 720 and 390 × 844, light and dark, with scripts off and then on;
- an invoice, a CV, a deck, an artboard and the Markdown reference worn in the design, on screen and in print.

The verdict is recorded with the design's review.

## When it runs

Run it after changing anything under `content/designs/` or `content/templates/`. It is part of `npm run check:content`, so `verify` and CI run it on every change.
