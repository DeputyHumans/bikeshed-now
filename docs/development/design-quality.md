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
| D-13, D-17 | the light and dark ground and ink, in OKLCH |
| D-67 | every ink on every ground it sits on, light and dark, `on-band` on `band` and `on-primary` on `primary` among them, against 4.5:1, or 7:1 for a design that declares AAA |
| D-15, D-16 | each gradient's saturated stops, and each wide shadow in a saturated colour, in `effects.css` |
| D-20 to D-25 | families and weights, the text face's italic and bold in `fonts/fonts.css`, the upstream face from `fonts/OFL.txt`, body size and leading, small text, the stated scale ratio, display size, tracking and leading |
| D-30 | the bytes of `fonts/*.woff2` |
| D-42 to D-44 | `--motion-enter` and `--motion-ambient`, and the end frame of every `@keyframes` |
| D-45 | the three logo properties |
| D-53 to D-56 | the words a reader sees: `specimen.json`, and each template's page without its head, styles, scripts and code |
| D-08 | across all designs: no shared display and text pair, no two closer than 0.08 in OKLab on primary plus ground by day or by night, no two bands closer than 0.05, no repeated calling card |

`tools/design-quality.test.mjs` breaks each rule once against a fixture that keeps them all, and holds that every id the check cites is defined in the rules, with each Never labelled as one.

## What a render decides

Some rules cannot be checked from files: an accent's share of the screen (D-14), the focal point (D-32), the blank-label check (D-09) and the scored review (D-80). A built-in is reviewed by someone who did not make it. The reviewer works from renders of:
- the design's page at 1440 × 900 and 390 × 844, light and dark;
- an invoice, a CV, a deck, an artboard and the Markdown reference worn in the design, on screen and in print.

The verdict is recorded with the design's review.

## When it runs

Run it after changing anything under `content/designs/` or `content/templates/`. It is part of `npm run check:content`, so `verify` and CI run it on every change.
