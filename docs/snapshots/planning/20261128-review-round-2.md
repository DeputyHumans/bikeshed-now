# Templates and designs, round 2 — review fixes

The first round's approved design is kept in the worktree as `docs/snapshots/planning/20261124-templates-and-designs.md`. This plan changes it where the two disagree. The worktree, branch and shipping mode stay the same (a dedicated worktree on `templates-designs`).

## Context

Pavel reviewed the branch on 2026-11-28 and asked for seven changes:

1. Templates and design systems need thumbnails.
2. The explorer sidebar needs Templates and Design systems roots.
3. The built-in templates print badly. He named "no margin" and "layout not optimized for printed pages when saving as pdf".
4. The built-in designs other than Bikeshed are "extremely basic". Add vibrant, modern designs with rich elements, logos, graphics, effects and animation.
5. Remove the Files section from design systems.
6. Built-in categories become real folders. Superadmins maintain them, access is managed like any other folder, and every signed-in user sees them by default.
7. The Design dialog's UX is poor; make it "exceptionally straightforward".

**What was seen and measured** (review stack `2611281840-dck0`, plus three read-only code sweeps):

- **Thumbnails.** Covers are captured only in an editor's browser.
  - The 32 built-ins have a placeholder owner and no editor, so nobody captures them.
  - Gallery cards never reach the cover backfill.
  - The design pickers, the Use panel and explorer rows never draw covers.
  - Placeholders use the document icon whatever the item is.
- **Explorer.** `ExplorerPanel.tsx:204` builds one tree from every folder of every kind. On the stack, "Team templates" and the "Fernhill" design sit beside Invoices.
  - A design system's breadcrumb reads "Documents / Editorial".
- **Print.**
  - Templates set `@page` margins but no page model.
  - Fixed print sizes override the design's type: Accessible's invoice prints at 8.5pt.
  - Decks keep `aspect-ratio: 16/9` in print, so each slide prints as a strip with blank space below it.
  - The app's print stamp can overprint the last line of a page.
  - Pavel's own CVs and cover letters on bikeshed.now print well, and he wants them used as the model. Each page is a fixed Letter sheet: `@page { size: letter; margin: 0 }`, the sheet's padding is the margin, a "1 / 2" footer, type in points, and keep-together rules on headings, roles and rows.
- **Designs.** The compiler can express only colours (as hex), type, corners, spacing and two durations.
  - Upstream DESIGN.md has no tokens for shadows, gradients or images, and a `shadows:` key draws a warning.
  - The sanitiser refuses every `url()`.
  - A document's `_design/` holds only `design.css` and fonts; logos never reach a document.
  - Every design's prose rules out decoration.
- **Catalogue.**
  - A category is a manifest field (`builtin`, `category`). The app draws "Built in" as a gallery view.
  - `BIKESHED_SUPERADMINS` (env only, never committed) has a single power today: trusting a page's scripts for everyone.
  - Nothing in the code lists a folder to someone who is not a member of it.
- **Design dialog** (screenshot taken on the stack):
  - The current design is not marked.
  - The choices are plain names with no colour or type.
  - The preview is a 280px window cropped from the top of the page.
  - The choices sit below the fold, under the preview.
  - Before the person does anything, Apply is greyed out next to "It already wears this design".
  - The note field is always shown.

**Found along the way: three bugs on this branch, fixed first.**

1. **A template's unpublished copy can be read through a public folder.** Nothing excludes unpublished copies from `listReach`, reach in `readAccess`, or the public mirror. To be proven with a failing test before the fix.
2. **The catalogue leaks the owner's email.** The signed-out catalogue answer carries `owner`, and it is cached publicly. On production that would publish a superadmin's address.
3. **The operator publish deletes a document's public mirror** when the document is public only through its folder (`scripts/lib/operator-writes.mjs:120-128`). Platform folders depend on that mirror.

## Decided by Pavel (2026-11-28, round 2)

| Question | Decision |
|---|---|
| New designs vs the five calm ones | **Add new ones and enrich all five**, keeping what each is for. Accessible keeps AAA contrast and no motion |
| Directions for the new designs | **All four:** Gradient tech, Bold editorial, Warm organic, Luxe minimal |
| Logos | **Built-in designs carry sample logos.** A document shows its design's logo in letterheads, covers and slide footers; a person's own design brings their real logo |
| Print | **Rebuild the CV and Cover letter from Pavel's samples**, with every personal detail replaced by a made-up person. **Their page model becomes the print standard** for every page-like built-in and every deck |
| Built-in categories | **Real folders, maintained by superadmins, access managed like any other folder, shown to every signed-in user.** **Remove the first implementation (the `builtin`/`category` fields and the gallery view) entirely** |
| A superadmin's agent in built-in folders | **The same powers as anywhere else.** No browser-only restriction |

## 1. Built-in folders (platform folders) — replaces `builtin` and `category`

**Model**
- A **platform root** is a folder at the root of the Templates or Design systems space, marked `platform: true` by the server.
- Everything beneath it carries a derived `platformRoot: <rootId>`, written by the same cascade as membership and reach. Moving an item in or out of the tree gains or loses the field.
- Nothing infers "platform" from visibility. A public folder can never push itself into everyone's explorer.
- **Layout (my call; Pavel didn't pick an option):**
  - Templates ▸ **Built in** ▸ Sell and bill · Raise and report · Plan and decide · Run the team · Share and present · Career.
  - Design systems ▸ **Built in** ▸ Calm · Vibrant.
  - Categories are ordinary subfolders, so superadmins add, rename or remove them like any folder.

**Who maintains it**
- The superadmins in `BIKESHED_SUPERADMINS`.
- Membership of anything in a platform tree unions every superadmin in as an approver. So rules, the viewer, the editor, covers and the Share dialog all work without new client privileges.
- Managing a platform folder (sharing, visibility, expiry, rename, move, Trash) accepts any superadmin, not only the folder's owner.
- Agents have the same powers as the superadmin's browser (Pavel's decision). Every write keeps its channel stamp, as everywhere.
- The ESM membership twin learns the superadmin union under `parity.test.js`. When the list changes, the operator reconciles with `--superadmins`, passed on the command line and never committed, the way `reconcile-trust` works.

**Access** is managed like any folder.
- A **public** platform folder is listed to every signed-in user and to signed-out visitors on `/templates` and `/designs`.
- One shared with a person or team is listed to its members.
- An **unlisted** one is listed to no one but its members.
- Each built-in item stays individually public, so comments stay open, as decided in round 1.

**Listing**
- `GET /template` returns a projected platform tree filtered per caller with `readAccess`:
  - folders: id, name, parent, kind, design;
  - items: id, title, description, kind, format, cover, swatch, updated, folder.
- Raw folder records never leave the server: they hold members, grants and link keys.
- Cache headers:
  - signed in: `private, no-store`;
  - signed out: `public, max-age=300`, and only items public by their own visibility under public folders.
- No item carries `owner` to anyone but its owner (fixes bug 2).
- One endpoint feeds the rail, the workspace roots and folder pages, the explorer, the design pickers, the landing quick start, `list_templates`, `/templates.md` and `bikeshed templates`.

**App**
- Platform folders and items are merged into the folder and item sets of the rail, `DocList` and the explorer, marked "Built in".
- `/folder/<id>` of a platform folder opens the normal workspace view, not the read-only `SharedFolder` page: covers, "Use this template", "Send to your agent".
- Non-maintainers see no Upload, Folder, Share, Move or Trash there.
- Used before stays a view.
- A superadmin's Shared with me leaves out platform items, so the approver union doesn't flood it.

**Scripts**
- `publish-catalogue.mjs` finds or creates the two roots and their category folders, marks the roots, files each item by `folderId`, and makes roots and items public.
- Category names come from a `content/templates/<slug>/folder.json` (`{"name": "Sell and bill"}`), and the same for the design categories.
- Running it again changes nothing: folders are found by name and parent, and identical bytes mint no version.
- `operator-writes` keeps the public mirror of a document that is public through its folder (fixes bug 3).

**Cleanup (Pavel)**: delete every trace of the first model:
- the `builtin` and `category` fields in manifests, `publish.mjs` `extra`, `check-content.mjs`, `catalogue.ts`, the app types, `byCategory`, `TemplateGallery`'s Built in section and `pages/Templates.tsx`'s gallery;
- the "Built in" group in `DesignChoices`, and `landingPicks` by title (it becomes a slug list);
- the tests pinning these, e2e A32.2's Admin seeding, and the SPEC §26, ADR 0045 and CHANGELOG wording.

**Docs**: ADR 0046, "Built-ins live in platform folders that superadmins keep", with its reversal condition. SPEC §26 is rewritten for platform folders, and §5 gets the listing.

## 2. Explorer: three space roots

- **`ExplorerPanel` layout**:
  - Recent and Shared with me;
  - then **Documents, Templates, Design systems**, each with its folder tree (built-in folders under the last two) and its loose items;
  - Trash stays in the rail.
- Rows use the kind's icon.
- On each opening, the root holding the current item opens along with its folder path (SPEC §13's rule, per space). The other roots show closed.
- The words change from "your documents" to "everything".
- **Breadcrumbs follow the item's space**: "Design systems / Built in / Calm / Editorial", not "Documents / Editorial".

## 3. Thumbnails

- **Built-in covers use the existing capture pipeline.**
  - Superadmins are approvers of platform items (§1), so their workspace backfill captures covers.
  - The backfill is now handed what the Templates and Design systems roots and folders draw.
  - After a deploy, a superadmin opening both Built in folders once or twice fills all 36 (`MAX_PER_VISIT` 24). This becomes an ops step.
- **The design page opens on a specimen** (§4), so its first screen, and therefore its cover, shows the logo, the effects, the type and the colour.
- **Placeholders** use the kind's icon.
- **Covers drawn in pickers.** The Design…, Folder design… and Use pickers draw each design's cover. Without one, they draw a **swatch**: four colours and "Aa" in the heading font. The swatch is stored server-side on the design record at publish, so drawing it loads nothing.
- **Hover cards** in the explorer show covers for every kind.

## 4. Design systems: an effect layer, graphics, four new designs, five enriched

**Effect layer (my call).** Upstream DESIGN.md can't express these values, and an unknown key warns. So a design may ship an optional `effects.css` beside DESIGN.md, read only by Bikeshed's compiler.

- **Allowed:**
  - one light `:root` block, and one dark block under `prefers-color-scheme`;
  - `@keyframes` named `bs-…`, animating only opacity, transform, filter and background-position.
- **Every declaration must be a vocabulary effect property**, with its value checked against that property's grammar:
  - gradients whose stops are colours or `var(--color-*)`;
  - shadow lists;
  - `blur()` and `saturate()`;
  - lengths and times;
  - `url()` only to the design's own image files.
- Anything else is an error finding, which blocks applying the design, as `bikeshed/external-url` does today.
- It is a small hand-written parser: no new dependency, with injection tests.

**Vocabulary additions** (append-only, SPEC §25):
- `--shadow-1..3`;
- `--gradient-brand`, `--gradient-surface`, `--gradient-accent`;
- `--surface-raised` and `--backdrop` (glass);
- `--glow`;
- `--rule-weight`, `--rule-style` and `--display-case`;
- `--logo`, `--logo-on-primary` and `--logo-dark`;
- `--pattern` and `--ornament`;
- `--motion-enter` and `--motion-ambient`.

Every default reproduces today's flat look, so a design without `effects.css` compiles to the same visual result as now.

**Graphics**
- The logo, patterns and ornaments (`logo*`, `graphics/*`; SVG, PNG or WebP) are copied into `_design/graphics/`. The compiler alone writes the `url()`s that point to them.
- **Rules for an SVG:**
  - no script, no `foreignObject`, no `on*` attributes, no external `href`;
  - at most 200 KB.
  - Breaking one is an error finding.

**Motion**
- On screen only: none in print, and none under reduced motion.
- `--motion-enter` applies to sections and slides as they come into view, and only through CSS (no scripts).
- **Fix the motion-name bug:** upstream's recommended names (`state-change`, `surface-enter`) invert fast and normal today.

**Print type**
- The compiler emits a print scale in points, derived from each design's own sizes.
- Templates never set a fixed print size, so Accessible stays large on paper.

**Four new designs**, each with:
- a full DESIGN.md in upstream section order, plus VOICE.md, AGENTS.md, `effects.css`, a sample logo (an abstract symbol with no name, so it never contradicts the business name in a document), a pattern and an ornament;
- OFL fonts subset with `tools/build-font.py`, recorded in NOTICE and `EXPECTED_BINARIES`;
- light and dark schemes, AA on every vocabulary pair in both, zero warnings.

The four directions:
- **Gradient tech** — aurora gradients, frosted-glass panels, glow, dark first.
- **Bold editorial** — oversized display type, saturated colour blocks, a hard grid, marquee section openers.
- **Warm organic** — an earthy palette, soft shapes, hand-drawn-style ornaments and blob graphics.
- **Luxe minimal** — near-monochrome, fine rules, a high-contrast serif, generous space, a subtle shimmer.

Names are made up and checked against nothing real.

**The five enriched**, keeping their purpose; each gains an `effects.css`, graphics and a sample logo, and its prose is rewritten to describe them:
- **Classic** is retuned to Pavel's sample look: a Charter-like OFL serif for headings, a geometric OFL sans for text, a navy accent, fine rules.
- **Editorial** gets ornaments and openers.
- **Technical** gets a blueprint pattern and mono labels.
- **Plain** gets soft depth and stays on system fonts.
- **Accessible** gets clearer shapes and markers, and still no motion.

**Bikeshed** gains only its logo variable.

**Templates use the layer.** The 9 HTML templates gain:
- a logo slot (invoice, quote, case study, one-pager, the three decks);
- hero bands, raised cards, ornament dividers and slide backgrounds.

The design-aware Markdown theme uses it for the title block, blockquotes, tables, code and section entrance.

**Design page**
- It opens on a **specimen hero**: logo, name, gradient and pattern, a type sample, colour chips and a sample card, all in motion.
- The token sheet follows it.
- **The Files section is removed** (`preview.ts:277-278`, its CSS and print rules, and two tests).
- The DTCG and Tailwind exports stay in each version. They download in the .zip and agents read them with `get_document path`. Nothing on the page links them.

## 5. Print standard (from Pavel's samples)

**Page model for every page-like built-in.** This covers the CV, cover letter, invoice, quote, one-pager and case study, and Markdown in a design.

- **On screen**: Letter sheets on a neutral backdrop, with depth from `--shadow-2`.
- **Below the sheet's width**: plain full-width cards.
- **In print**:
  - `@page { size: letter; margin: 0 }`, with the sheet's padding as the margin;
  - multi-sheet documents break between sheets, and each sheet has its own "Name · title · n / N" footer;
  - colours print exactly, and links print plain;
  - headings stay with what follows, and rows, roles, cards and totals stay whole.
- **A sheet that overflows** keeps its margins on the continuation page (`box-decoration-break: clone`). **A spike settles this first**: it measures Chromium. If Chromium doesn't support it, the fallback is `@page` margins plus an inner sheet without padding in print, and the plan's checks still apply.
- **Letter is the default** (US audience); `AGENTS.md` names the one line that switches to A4.

**Decks**: `@page { size: 13.333in 7.5in; margin: 0 }`, so each slide is exactly one 16:9 page, with no strip, no split and no motion.

**CV and Cover letter** are rebuilt from the samples' structure.
- **CV**: a header (name, headline, contact), then summary, experience (roles, sub-groups, earlier roles in one line each), independent practice, projects, skills and education, across two sheets.
- **Cover letter**: a header matching the CV, then To / Re / Date, greeting, body, an optional requirements map ("Your posting" against "My record"), sign-off and an optional P.S., on one sheet.
- **Both are styled through the vocabulary** and default to the retuned Classic.
- **Privacy:**
  - a fully made-up person, with fictional companies and `example.com` addresses;
  - nothing copied from the samples except structure and CSS technique;
  - before committing, a scratchpad grep runs against the samples' distinctive strings. It is never committed, because a denylist in the tree would publish the very words it guards.

**The app's Print path** prints the same, and the stamp sits inside the bottom margin.

## 6. The Design dialog, rebuilt around one picker

**One `DesignPicker`** replaces `DesignChoices` in Design…, Folder design… and the Use panel.

**Layout**
- **Desktop (≥ 900px):**
  - On the left, the document's live preview, scaled so the **whole page width** shows (a full first page or slide, never a cropped strip).
  - On the right, design cards (cover or swatch, name, one-line description, badges: **Current**, **This folder's**, **Update available**, **Built in**), grouped under This folder's · Yours · Shared with you · Built in ▸ <folder>.
  - A filter box appears when there are more than 8.
- **Phones**: the preview on top (at most 40vh), the cards below, a sticky footer.

**Choosing and applying**
- The current design is selected and marked when the dialog opens.
- Clicking a card previews it. The primary button says what it will do:
  - **"Use Editorial"**;
  - **"Update to Acme v4"** when the design has a newer version;
  - **"Current design"**, disabled, only when nothing would change.
- **One line under the button gives the consequence:**
  - "Publishes v5; its readers see the new look", or "Changes the draft" for an unpublished copy;
  - "Its scripts stop until someone trusts it again" when it has scripts;
  - "After the review: 3 open threads", with a link to the threads, when a review holds it.
- **The note** is behind "Add a note".
- **No design** is a card (Markdown only), previewed in the default theme.
- **Keyboard**: a listbox with a roving tabindex. Arrows move and preview; Ctrl or ⌘ + Enter applies.
- **A page that sets its own styles** gets one clear panel and the "Have your agent make it design-aware" action.

**Measured**
- Switching design takes **2 interactions** (card, then Use).
- The current design and the primary action are visible without scrolling at 1280×800 and 390×844.
- No horizontal crop in the preview.
- Every option shows colour and type.
- Focus is visible and roles are correct (jsdom plus a Chromium check).

## Stages (one branch, nothing merged, pushed or released)

Each stage is test-first, ends with `npm run verify` green, and is committed with explicit paths.

0. **Bugs 1–3**, each with a failing test and a negative control.
1. **Platform folders and the cleanup** (§1), ADR 0046, SPEC §5 and §26, `list_templates` and the CLI headings.
2. **Explorer roots and breadcrumbs** (§2).
3. **Compiler**: the effect layer, graphics, the print scale, the motion-name fix, the Files removal and the specimen (§4). Golden fixtures are regenerated.
4. **Print spike, then the page model** across templates; the CV and Cover letter from the samples; Classic retuned (§5).
5. **The four new designs, the five enriched**, and the templates wired to the effect layer (§4).
6. **`DesignPicker`** and the three dialogs (§6); swatches on design records.
7. **Thumbnails** (§3).
8. **Docs and e2e:**
   - Docs: SPEC §2, §5, §13, §20, §25, §26; ADR 0046 and the README index; CLAUDE.md ("forty-six"); the agent guide; the `bs-design` and `bs-folder` skills (`effects.css`, graphics, the page model, Built in rules); the `content/docs` chapter; the ops guide (the catalogue now makes folders; post-deploy cover capture); NOTICE; `EXPECTED_BINARIES`; the CHANGELOG Unreleased section.
   - e2e: A31/A32 updated, with new checks and re-planted control patches.

## Critical files

- **Server:**
  - `functions/src/lib/{catalogue,folders,acl,reach,publicdoc,management,thumbs}.ts`;
  - `functions/src/lib/design/{compile,vocabulary,preview,previews,fonts,fetches,rules,apply,bundle}.ts`, plus new `effects.ts` and `graphics.ts`;
  - `functions/src/lib/markdown/theme.ts`;
  - `functions/src/endpoints/{template,content,sharing,workspace}.ts`;
  - `functions/src/mcp/tools/{documents,folders}.ts`;
  - `functions/src/config.ts` (`superadmins()`).
- **Scripts:** `scripts/{publish,publish-catalogue,check-content}.mjs`, `scripts/lib/{operator-writes,membership}.mjs`.
- **App:**
  - `app/src/components/{ExplorerPanel,FolderTree,DesignDialog,FolderDesignDialog,UsePanel,DesignChoices→DesignPicker,TemplateGallery}.tsx`;
  - `app/src/pages/{DocList,Templates,Landing,SharedFolder}.tsx`;
  - `app/src/viewer/explorer.tsx`, `app/src/templates.ts`, `app/src/thumbs.ts`, `app/src/hooks/useCoverBackfill.ts`, `app/src/export/pdf.ts`, `app/src/styles/dialogs.css`.
- **Content:** `content/designs/*` (10), `content/templates/*/*` (26, plus `folder.json` per category), `tools/build-font.py`.
- **CLI:** `cli/src/index.mjs` (`templates`).

## Verification

**Every stage:** `npm run verify` and `npm run test:rules:emulated`, output shown, with a negative control for every new assertion.

**Platform folders**
- A non-superadmin can't mark, share or move a platform folder; a superadmin can, by browser and by token.
- A public non-platform folder is never listed to non-members.
- Signed out, only items public on their own are listed, under `public, max-age=300`. Signed in, `private, no-store`.
- No `owner` appears in a non-owner's answer.
- An unpublished copy can't be reached through any folder.
- Running `publish-catalogue` twice changes nothing.
- The rules suite proves a non-member still can't read a platform folder's record.

**Explorer**
- Three roots with only their own kinds in each.
- The current item's root and path open.
- Built in appears for a new account with no grants.

**Thumbnails**
- After a superadmin's two visits, all 36 built-ins show covers to a fresh account, in the explorer hover card, the workspace, the pickers and the landing.
- Placeholders show the kind's icon.

**Compiler**
- Injection cases are refused: rule breaks, `@import`, an external `url()`, scripts in SVG, an unknown property, keyframes on layout properties.
- A design without `effects.css` gives the same rendered pixels as before. That is a screenshot diff of the 26 templates in Plain, before and after; byte equality is not the test, because the vocabulary grows.
- Golden `design.css` files for one new and one enriched design.

**Designs**
- Zero warnings, AA in both schemes, light and dark.
- A screenshot sheet of the 26 templates in all 10 designs, reviewed by eye.
- Reduced motion and print show no animation, checked through computed styles.

**Print**, through headless Chromium `page.pdf` with `preferCSSPageSize`, at both margin 0 and 0.4in, and through the app's Print snapshot with marking on. Read with `pdftotext -bbox`:
1. Every page has at least 0.5in of text-free margin on every side.
2. Page counts: CV 2, cover letter 1, invoice 1, quote 1, one-pager 1; each deck slide is one 16:9 page.
3. No row, role, card or total is split across a page, and no blank page.
4. Results are identical at both dialog margins.
5. The same holds in all 10 designs, with body text at least 9pt (Accessible at least 12pt).
6. The stamp's box never overlaps text.

Safari print is owed to Pavel's eye; WebKit can't produce a PDF headlessly.

**Design dialog**
- Component tests for each rule above.
- e2e: switch design in 2 interactions; see the reason when a review holds it; Folder design… and Use share the picker.
- Screenshots at 1280×800 and 390×844.

**e2e on a kept stack:** a31, a32, a13, a14, a25, a05, a20-mcp, a20-cli and smoke, plus the self-test, because the harness patches move. Controls are re-planted and each is proven red then green.

**Real-agent trials**
- An agent makes an invoice from the Built in folder in Gradient tech, in one call.
- A superadmin's agent files a new template into Built in ▸ Career.
- An agent edits an `effects.css` with an injected `url(https://…)` and gets the finding.

**Review:**
- The stack is re-seeded (video story included) for Pavel.
- The plan's checks are presented with their output.
- Nothing merges without his yes.

## My calls (check these)

1. **Built in placement:** one "Built in" folder per space, with the categories inside it. You didn't choose this one; say if you want the categories at the root instead.
2. **Design categories:** "Calm" (Bikeshed, Plain, Classic, Technical, Editorial, Accessible) and "Vibrant" (the four new ones). They are folders, so they can be renamed.
3. **Effects come from an optional `effects.css`** checked property by property, not from new DESIGN.md keys. Upstream has none, and an unknown key would warn.
4. **Sample logos are abstract symbols** with no name, so a built-in design never contradicts the business name on a page.
5. **Superadmins maintain built-ins as approvers** through membership, plus a management override on platform folders. The list comes from `BIKESHED_SUPERADMINS`; a change is reconciled with `--superadmins`, never committed.
6. **Built-in items stay public on their own**, so comments stay open. A folder's visibility decides who sees it listed.
7. **Letter is the default page**; switching to A4 is one line.
8. **The exports stay in each design version** (in the zip, and for agents) with no link on the page.
9. **No new dependency**: the `effects.css` parser is hand-written for its small grammar.
10. **The default Markdown theme is unchanged**: its blank-first-page bug stays for its own release, because changing it alters every undesigned Markdown document's next render.
11. **Four new designs**, one per direction: quality over count.
