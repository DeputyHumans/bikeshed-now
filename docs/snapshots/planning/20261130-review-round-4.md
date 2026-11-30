# Templates and designs, round 4: the review's six fixes, the history rewrite, the video commit

A cleaned copy of the plan approved on 2026-11-30, with no host paths. Round 3's plan is `20261129-review-round-3.md` beside it.

Round 3 (`20261129-review-round-3.md`) is done: HEAD e37aa71d, all green. This round runs on the same branch, worktree and shipping mode.

## Context

Pavel reviewed round 3 on its review stack on 2026-11-30.

**Six improvements he asked for:**
1. **Design thumbnails are boring and hard to tell apart.** The landing's "Dress it in a design" row (`app/src/pages/Landing.tsx:97-122`) always draws the swatch. Its "Aa" falls back to Bikeshed's own font, because the app never loads a design's face, so only the colours differ. Everywhere else the cover is the design page's first screen. At 640×360 every design has the same layout, with a small name and unreadable text.
2. **Images vanish in forced Light or Dark on a design page.**
   - *Reproduced on the review stack:* every pattern, mark and logo URL answers 404 in forced modes.
   - *Cause:* `schemeStyle` (`functions/src/lib/design/preview.ts:330-339`) copies `url("graphics/…")` into the page's inline `<style id="bshd-design-schemes">`. There it resolves against `/content/<id>/<v>/`, not `_design/`.
   - *Scope:* all 59 built-ins with images.
   - *Pinned by a test:* `functions/test/design-preview.test.js:235` asserts the broken prefix.
3. **The design page should render more:** forms, tables, dashboards, social media and so on. Today it has seven compositions, in `inUse()` at `preview.ts:369-385`.
4. **Speaker notes should toggle on and off.**
   - In deck-kit documents they are an `aside.speaker-notes` after each slide (`tools/build-decks.mjs:237`), shown by the deck's own CSS and hidden only in print.
   - The viewer has no notion of them. While presenting, the top of each slide's notes shows below the slide.
5. **"Hide comments and others' activity" wraps onto two lines in ⋮.** It is the menu's longest label (`app/src/viewer/othersShown.ts:39-45`), and `.menu-item` has no `nowrap` (`app/src/styles/dialogs.css:71-84`).
6. **The eye beside the people chips sits oddly.** Two causes:
   - When nobody is folded, an idle "+N" keeps an invisible 44 px slot between the chips and the eye.
   - Folded chips are moved after the eye (`order: 1`), and the bar grows (`flex: 1 3 auto`), leaving blank space (`viewer.css:230-332`, `PresenceBar.tsx:114-171`).

**His decisions:**
1. Commit the video cut without pushing: **yes.**
2. Rewrite the branch history: **yes, now**, since nothing is pushed.
3. Merge: **not yet.**
4. Releases (0.44.0, plus bikeshed-now 0.25.0): **not yet**, but that is the plan.
5. Push and publish: **not yet.**
6. Fix the e2e breakages that were already on main: **here, right away.**

**His choices (2026-11-30):**
- Thumbnails: **a poster as the first screen.**
- Menu label: **"Hide comments and cursors"** and **"Show comments and cursors"**; the eye says the same.
- Notes: **shown by default.** A ⋮ toggle is remembered per tab, like the comments toggle. Present always hides notes, and editing always shows them.
- Video: **redraw beats 14, 15 and 17 with the real new covers.**

## Order of work

| Step | Who | What |
|---|---|---|
| 0 | me | History rewrite, so every later SHA is stable |
| 1 | me | Commit the video cut (its pin pointed at the rewritten commit) |
| 2 | me | Item 2 (forced-scheme images), small and in `preview.ts`, committed before step 3 starts |
| 3a | agent D | Items 1 and 3: the poster first screen, the new compositions, covers on the landing |
| 3b | me | Items 4, 5 and 6: the notes toggle, the menu label, the eye |
| 3c | agent E, phase 1 | Pre-existing e2e breakages that don't touch the viewer |
| 4 | agent E, phase 2 | The viewer-related e2e breakages, after 3b is committed |
| 5 | me | Verification, a fresh review stack, the video redraw and its second commit, the snapshot, the presentation |

**Rules for agents D and E:**
- They commit nothing; I integrate.
- They never edit CHANGELOG or SPEC; they return text for me to place.
- Each gets its own scratchpad subfolder.
- No glob deletes.
- No host paths or names of source projects.
- Stay off ports 318xx.

## 0. History rewrite

- **Backup first:** a branch `backup/templates-designs-pre-rewrite` at the current tip, kept until Pavel confirms.
- **The rewrite:** an index-filter script kept outside the repository over `main..templates-designs`. Where `docs/snapshots/planning/20261124-templates-and-designs.md` or `20261128-review-round-2.md` exists in a commit and names the worktree folder, it applies exactly the replacement the earlier fix-up commit made (read from that commit's diff), using `git cat-file`, `hash-object -w` and `update-index --cacheinfo`. Only those two exact paths, no checkout, messages untouched.
- **Proof that it worked:**
  - same commit count;
  - `git diff backup/templates-designs-pre-rewrite templates-designs` is empty, so the final tree is unchanged;
  - the never-committed provenance scan over `main..templates-designs` is clean;
  - a grep of both files in every rewritten commit finds no folder name.
- **Afterwards:** record the old-to-new SHA map (the video pin 9edd86a8, and the memory note).

## 1. Video commit (the explainer's own repository, branch `dh/templates-designs-cut`)

1. Delete the beat-13 takes that `audio/timing.json` no longer names, each by exact file name.
2. Point `config.json`'s `pin` at the rewritten equivalent of 9edd86a8.
3. Run `BIKESHED_SRC=… npm run check`; all 7 must pass.
4. Stage the renames, the modified files, `stage/scenes/05-make.js` and the WAVs `timing.json` names, by explicit path.
5. Commit in that repository's style (for example `feat: the templates and designs cut`), with a body and no trailers.
6. **Do not push.** Never read `.env`. `dist/` keeps the old approved cut until step 5's final render.

## 2. Images in forced Light or Dark (item 2)

- **Fix:** `schemeStyle` writes image properties as `url("_design/graphics/…")`, the same rewrite `previews.ts:137-139` already applies to `design.css`. The source-editor preview then resolves the same way.
- **Tests:**
  - `design-preview.test.js:235` requires `_design/graphics/`.
  - A new test checks that every URL in the scheme style names a file the compiled bundle writes.
  - Negative control: put the old prefix back and watch it fail.
- **In a browser:** a scratch spec on a stack forces Light, then Dark, on three designs (Bingo, Sourdough, Classic). Every `background-image` URL, `::before` and `::after` included, must answer 200.
- **Known limit:** a person's own design keeps the broken page until its next publish. Built-ins are republished with the catalogue.

## 3a. Poster first screen, new compositions, covers on the landing (items 1 and 3), agent D

**The poster** (`hero()` in `preview.ts:341-366`, plus `PREVIEW_CSS`). The first 1280×720 is complete on its own:
- a full-bleed band (`--gradient-brand` with `--pattern`), or paper for calm designs;
- the logo;
- **the name in the display role, large enough to stay legible at a 280 px card**, about a sixth of the frame's height, with `--display-case`;
- the ornament;
- the Purpose sentence, larger, at most two lines;
- primary and secondary buttons and a chip, from the specimen's `cta`;
- a palette strip of five vocabulary colours;
- on the right, a 4:5 social post overlapping a 16:9 slide, both real markup in the design.

The Light/Dark switch moves below the first screen, just above "See it in use". Styling stays vocabulary only: no hex, `rgb()` or `url()` in the page CSS, no scripts, contrast floor held.

**New compositions in `inUse()`, grouped under "See it in use":**

| Group | Compositions |
|---|---|
| Marketing | landing, 4:5 post, **9:16 story**, **1.91:1 link post**, newsletter |
| Product | **app screen** (nav, tabs, cards, a toast, badges), **dashboard** (3 KPI tiles with deltas, an inline SVG bar and line chart coloured through vocabulary classes, an activity list), **form** (labels, inputs, select, checkbox, radio, help, one error, focused field, buttons), **table** (header with `scope`, status chips, right-aligned figures, a totals row), phone |
| Documents | printed page, slide, invoice |

**Rules for the compositions:**
- Specimen words go where they fit (`business`, `cta`, `items`, `figure`, `figureLabel`, `total`). Otherwise use neutral words. `specimen.json` doesn't change, so there's no content churn.
- No `<form>` element (Enter would submit). Controls are grouped with `role="group"`, and nothing runs or links.
- Each chart has `role="img"` and an `aria-label`.
- At 390 px everything stacks, with no horizontal scroll.
- Page weight is measured before and after; at most 40 KB more.

**Covers everywhere:**
- The landing's "Dress it in a design" uses the cover when there is one, and the swatch only as a fallback, as `PublicGallery.tsx:83-85` does.
- No `THUMB_REVISION` bump: a design's stored page changes only when it is published, so built-ins get new covers through the catalogue's publish.

**Tests:**
- `design-preview.test.js:185` lists the 13 ids.
- New assertions: the poster's parts, the switch after the first screen, labelled controls, `th scope`, charts with text alternatives, nothing focusable submitting.
- `Landing.test.tsx`: a cover is preferred.
- `check-design-quality` still passes on all 62.
- Contrast is sampled pixel by pixel under every text line of the poster and the new compositions, on Bingo, Sourdough, Classic, Nightglow and one dark design, in both schemes.

**Docs D returns as text:**
- SPEC `spec.md:2103` (the cover is the poster), 2160-2162 (the landing uses covers), the compositions;
- the guide's "Dress it in a design" chapter;
- a CHANGELOG line.

## 3b. Items 4, 5 and 6 (me)

**Speaker notes (item 4):**
- **What counts as notes**: `.speaker-notes, aside.notes`, from `viewer/notes.ts` (below), with a count per document in `viewer/deck.ts`.
- **`viewer/notesShown.ts`:** a per-tab switch, a copy of the `othersShown.ts` pattern. On by default, kept across documents in the tab, forgotten on reload.
- **`useSpeakerNotes`:**
  - It hides notes with an adopted stylesheet in the frame: `display: none !important`.
  - Fallback: a `markOwn` `<style>` with a new `OWN_MARKERS` entry, the pattern from `annotation/paint.ts:101-135`.
  - It is active when the switch is off or the reader is presenting, and never in edit mode (the `usePeerPresence.ts:106` guard).
  - It keeps the current slide in view after heights change, through the same path `useDeck` uses on resize.
  - It is declared before `useInlineEditor` and added to the `viewer/invariant.test.tsx` harness (CLAUDE.md rule 3).
- **⋮ entry:** "Hide speaker notes" or "Show speaker notes", only when the document has notes (`DocViewer.tsx` menu entries near :1266, the phone menu at `ViewerToolbar.tsx:379`).
- **Markdown theme** (`functions/src/lib/markdown/theme.ts`): style `.speaker-notes` like the kit does and hide it in print, so Markdown documents can carry notes and the toggle covers them.
- **One convention for agents, stated identically everywhere.** Pavel, 2026-11-30: the instructions on how to mark up, use and tag speaker notes must be current, so agents know exactly what the convention is.
  - **The convention**, one canonical paragraph:
    > Speaker notes for a slide are an `<aside class="speaker-notes">` placed straight after that slide's element, as its sibling, not inside it, with plain paragraphs in it. In Markdown, write the same `<aside class="speaker-notes">` on its own lines after the slide's section. Bikeshed shows them under the slide. A reader can hide them from ⋮; presenting, printing and slide thumbnails always leave them out. `aside.notes` inside a slide is also recognised, for decks made elsewhere.
  - **Where it lives:** the server's copy is `functions/src/lib/conventions.ts` (this paragraph, the pictures paragraph of 3d, and the selector list); the app's copy is `app/src/viewer/notes.ts`, which `deck.ts` uses. They are held equal by a parity test, the pattern `app/src/agent/rule.ts` and `functions/test/agents-rule.test.js` already use, because the app cannot import from `functions/`. A test holds that paragraph word for word in every agent-facing text:
    - `docs/agents/agent-guide.md`, and so `/llms.txt`;
    - `claude-plugin/skills/bs-publish/SKILL.md`, `bs-design/SKILL.md` and `bs-design/references/design-rules.md` (D-61);
    - every deck template's `AGENTS.md` (the 20 kit decks, generated by `tools/build-decks.mjs`);
    - `docs/development/authoring-templates.md`;
    - the developer guide in `content/docs-developers`.
  - **What an agent reads back:** the Markdown reading of an HTML document (`functions/src/lib/markdown/reading.ts`, served by `get_document`, `bikeshed get` and `/d/<id>.md`) marks each note as a quoted paragraph starting **Speaker notes:**. Today notes arrive as unlabelled paragraphs, indistinguishable from the slide's text. Tested on a kit deck and on an `aside.notes` deck.
  - **Thumbnails:** the preview document (`app/src/viewer/preview.ts`) hides the same selectors. Notes placed inside a slide (`aside.notes`) then never reach a rail image, the overview or a cover. Tested.
- **Docs:**
  - the guide, `content/docs/bundle/index.html:1242-1243`, in plain words: how to hide them, and that presenting and print leave them out;
  - SPEC §6, with the convention and the viewer's handling;
  - CHANGELOG.
- **Tests, each with a negative control:**
  - the switch;
  - the hook: sheet added and removed, nothing in `serializeCleanHtml`, edit mode shows the notes;
  - the menu entry appears only with notes, and its label flips;
  - the invariant harness.
- **e2e case**, on a kit deck:
  - the toggle hides the notes (computed `display: none`);
  - Present hides them;
  - Edit shows them;
  - DECOR, BODYATTR and REHASH hold, and print is unchanged.

**Menu label (item 5):**
- `othersMenuEntry` becomes "Hide comments and cursors" or "Show comments and cursors". The eye's `aria-label` and tooltip (`PresenceBar.tsx:160-171`) use the same words.
- `.menu-item` gets `white-space: nowrap`, with `normal` restored at ≤600 px (an existing tier).
- **Update:**
  - `othersShown.test.ts:33-43` and `PresenceBar.test.tsx:70-96`;
  - a29 at :299, :343 and :347;
  - a28 at :228 and :710, which also get `exact: true`;
  - SPEC lines 470 and 1085;
  - the guide;
  - the video's `strings.json`, if it quotes the label.

**The eye (item 6):**
- **Order:** the visible chips, then "+N" only when someone is folded (when idle it is `display: none`, not a hidden slot), then the eye. 4 px gaps, the same height as a chip, centred.
- **Fit stays stable:** `chipsThatFit` reserves "+N" as a constant 44 px (its CSS `min-width`) instead of measuring a hidden slot, so the bar still cannot flip between answers. Update `presenceFit` tests.
- **The bar keeps `flex-grow`**, because it measures the room it is given. Its blank is then only the space between the left group and the actions.
- **Proof:** screenshots and measurements at 1280 and 1440 px with 1, 2 and 5 people, on a deck and on a page, with the explorer open and closed. This reuses round 3's scratch measurement spec.

## 3d. Pictures are files in the bundle (Pavel, mid-round, 2026-11-30)

Pavel: "make sure the agent instructions are clear to not by default embed images/etc. in the html files when publishing and instead publish bundle with html and all used images/etc. as separate files inside the bundle".

**Today it is advice, not a default.** The agent guide (`docs/agents/agent-guide.md:479-481`) and `bs-publish` ("A page and its files") argue for files on cost grounds. Both still say "A `data:` URI still works". The `files` description in `publish_document` says nothing against inlining.

**The convention, one canonical paragraph:**
> Publish a page with its pictures, stylesheets, scripts and fonts as separate files beside it, each referenced by a relative path such as `img/chart.png`: over MCP in `files`, from a shell as a folder or a `.zip`. Never embed them in the page as `data:` URIs or base64 unless your person asks for one self-contained file.

**Where it lives:** next to the notes paragraph, in `functions/src/lib/conventions.ts`, which also takes the notes paragraph (the server's copy of both). One test holds the paragraph word for word in:
- `docs/agents/agent-guide.md` ("A page and its files"), and so `/llms.txt`;
- `claude-plugin/skills/bs-publish/SKILL.md` ("A page and its files"), whose last bullet loses "A `data:` URI still works";
- the developer guide's publishing section.

**Shortened where space is tight:**
- the MCP `publish_document` and `update_document` descriptions, and the `files` parameter's description, say it in one sentence. The connect instructions are at 2,028 of 2,048 bytes, so they stay as they are.
- the CLI's `bikeshed publish` help gets one line: publish the folder.

**Tests:**
- the paragraph test, with a negative control;
- `functions/test/mcp.test.js` holds the tool descriptions' sentence;
- the instructions' byte budget is unchanged.

## 3c and 4. Pre-existing e2e breakages (decision 6), agent E

Each re-planted control is shown red with its patch and green without it, and the self-test must pass. A product bug, if one turns up, is reported to me before anyone fixes it.

**Phase 1**, pinned to the commit from step 2:
- **A19.2:** scan every emitted JS chunk for the measurement id, not only `index-*.js`.
- **C17a:** read a version's files through the blobs layout (`docs/<id>/blobs/<sha>`, ADR 0036).
- **`a14-sort-last-read`:** the `control.json` label becomes "Last read by anyone".
- **Blind controls:**
  - `a01-rename`: the `verifyToken` email recheck now refuses as well, so plant both or name a new bug.
  - `a16-motion-completion`.
  - `a23-html-link`: links carry `#comment=` since 158922a8.
- **`a11-unlisted-live` and `a12-withdraw-projection`:** find why each fails before its check on main.
- **Flaky:** A14.1 ("the sort survives a reload") and A12.6 (racing); fix the spec's wait or race at its root.

**Phase 2**, pinned to the step 3b commit:
- A28.0 and A28.19;
- `a17-png-decoration` and `a17-png-live-source`: re-plant on what can still reach a PNG since ADR 0043, an SVG `<tspan>` highlight or a suggestion label;
- `a24-presence-names`: a name longer than the cap;
- `a11-presence-arm`;
- A29.8, which is flaky.

## 5. Verification, video, snapshot, presentation

**Checks:**
- `npm run verify` and `npm run test:rules:emulated`, with output shown. Check the emulator ports first.
- The e2e self-test, with `E2E_FIREBASE_BIN` set to the pinned CLI.
- On a kept stack: a28, a29, a32, the design-page and gallery specs (a33–a38 as they apply), the new notes case, the forced-scheme scratch spec and the toolbar measurement.
- **The memory gate:** bypass it only if it refuses, using the same env-gated `stackNeed` edit as round 3. It is never committed and is reverted at the end. Approving this plan approves that.

**Review stack:** a fresh one, with `--review --landing-media`. The seed republishes the catalogue and captures the new covers. Then:
- a contact sheet of all 62 covers;
- screenshots of the forced-scheme images, the new compositions, the notes toggle, the menu and the eye.

**Video:**
- **Redraw:** beats 14 (picker cards), 15 (the 62-design wall) and 17 (gallery cards) draw the real covers. These are taken from the stack and scaled down (about 1 MB in all). They go into the video's asset list with sha256 and a note that they are our own renders.
- **Check:** update the check needles if the drawing changes. Point the pin at the final HEAD, render, and all 7 checks must pass.
- **Commit:** a second commit on `dh/templates-designs-cut`, not pushed. Copy the new cut into the review stack.

**Snapshot:** commit cleaned copies of the round 3 and round 4 plans to `docs/snapshots/planning/`. Cleaned means:
- no host paths;
- no names of the design-rule sources, the notes formats' source project, or the video project's location;
- checked with the scan before committing.

**Commits:**
- After each: the scan, `check-secrets` and `check:headers`.
- CHANGELOG `## Unreleased` entries are added.
- **No release**, per decision 4.

**Present:**
- what changed;
- the screenshots;
- the still-open asks: merge, then 0.44.0 and bikeshed-now 0.25.0, then pushing, `npm publish`, media publish and republishing the guides, each asked separately.

## Critical files

- **Server:**
  - `functions/src/lib/design/preview.ts` (`schemeStyle`, `hero`, `inUse`, `PREVIEW_CSS`);
  - `functions/src/lib/design/previews.ts`;
  - `functions/src/lib/markdown/theme.ts`;
  - `functions/test/design-preview.test.js`.
- **App:**
  - `app/src/pages/Landing.tsx`;
  - `app/src/viewer/{deck.ts, othersShown.ts, notesShown.ts (new), useSpeakerNotes.ts (new), invariant.test.tsx}`;
  - `app/src/annotation/paint.ts` (pattern);
  - `app/src/brand/dom.ts` (`OWN_MARKERS`);
  - `app/src/pages/DocViewer.tsx`;
  - `app/src/components/{PresenceBar.tsx, presenceFit.ts, ViewerToolbar.tsx}`;
  - `app/src/styles/{viewer.css, dialogs.css}`.
- **e2e:**
  - `e2e/specs/functional/{a28,a29,a19,c17,a14,a12,a11}*.mjs`;
  - `e2e/patches/controls-*` for the sets named above.
- **Docs:**
  - `docs/architecture/spec.md`;
  - `content/docs/bundle/index.html`;
  - `docs/agents/agent-guide.md`;
  - the skills;
  - `CHANGELOG.md`.
- **Video:** `stage/scenes/{05-make.js, 07-use.js}`, `strings.json`, `config.json`, `assets/`.
