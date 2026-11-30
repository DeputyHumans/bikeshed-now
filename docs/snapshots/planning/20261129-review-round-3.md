# Templates and designs, round 3: the catalogue at scale, public pages, review stacks

A cleaned copy of the plan approved on 2026-11-29: no host paths, and the background sources are described, not named.

Round 2's approved plan is kept in the worktree as `docs/snapshots/planning/20261128-review-round-2.md`. This plan adds to it; where they disagree, this one wins. The worktree, branch and shipping mode are unchanged: a dedicated worktree on `templates-designs`. Rounds 2 and 3 merge together into local main only on Pavel's yes. Every push, publish and release is asked separately.

## Context

Pavel's review of round 2 on 2026-11-29 asked for:

1. **Design quality.** Refine the 10 built-in designs using established techniques for judging design quality. Then use the same techniques to make **at least 50 new design systems**: very different directions, modern, bleeding edge and engaging. Humour is welcome, but the look must be exceptional.
2. **New templates** that don't exist yet, built on the most representative designs:
   - landing pages, newsletters, web app and mobile screens, social posts and ads;
   - practical documents for GTM, sales, ops, startups, small businesses and individual consultants;
   - meeting-notes templates with agent instructions for formatting and analysis, modelled on two meeting-analysis formats the owner uses;
   - many more decks, well organised.
3. **A design page that shows the design, not the tokens.** A reader should see how content looks in the design. The technical detail stays, collapsed by default, for power users.
4. **Public pages.** Built-in design systems must be viewable signed out, as templates are. The public pages' layout must be much better than today's `/templates`.
5. **The video.** The new video doesn't appear on the review stack.
6. **Review stacks** (added mid-turn):
   - every review stack is seeded with a user whose password is known;
   - new users can sign up on a review stack, with Mailpit receiving the verification codes.

**Decided by Pavel (2026-11-29):**

| Question | Decision |
|---|---|
| The two meeting-analysis formats, in this public Apache-2.0 repo | **Adapt them in our own words.** Same structure, scoring and evidence rules; none of the originals' text copied |
| Social posts, ads and phone screens | **Add a PNG download to the app**, a new feature in this round |
| Newsletter | **A web issue that reads in Bikeshed in its design.** On request, the agent makes an email-safe copy with the design's values inlined |
| Video | **Show the current cut on review stacks now, and re-record once everything is ready.** The new cut should suit non-technical viewers better: "previous video was much better", i.e. the narrated production explainer. It also has to explain the new features |

**What was found:**

- **Two published rulebooks on design quality were read as background.** Both give numbers for colour, type, motion and copy, a list of overused faces, and a review rubric; they differ on whether gradients, glow and small labels are banned outright or allowed with a written reason. Our rules (§1) are an original distillation, so neither is named here.
- **Today's built-ins break several of those rules.**
  - Nightglow uses a purple gradient and glow.
  - Classic uses Nunito Sans and Earthen uses Nunito, both among the most overused faces.
  - Editorial uses Fraunces and Nightglow uses Space Grotesk, both close behind.
  - Plain uses `system-ui`, banned as a default.
- **The design page** (`functions/src/lib/design/preview.ts:230-350`) opens on a specimen hero. Its copy is the same for every design ("Signed this quarter / 42", "Calm work, clearly made"). What follows is mostly technical:
  - the linter name;
  - Checks, second on the page;
  - role names and hex values;
  - contrast ratios;
  - CSS property tables;
  - `colors.*` codes.
- **Public pages.**
  - `/designs` is already served signed out (`GET /template` with `public, max-age=300`).
  - But nothing on the landing page or the public pages links to it, `app/public/robots.txt:19` disallows it, and the sitemap lists neither page.
  - Neither page has crawler text (ADR 0028), since both fall to the catch-all.
  - `/d/design-…` opens signed out once it is public.
- **Template limits.**
  - Only `html` and `markdown` formats exist.
  - A cover is the first screen of a 1280×720 frame, so a 1080×1350 post or a phone screen is cropped.
  - **Images are a product feature.** A bundle may carry PNG, JPEG or WebP files that its HTML or Markdown references by relative path (ADR 0037, 0038), and a design's graphics may be PNG or WebP. Only the repo's rule for built-in samples and guides refuses them (`scripts/check-content.mjs:61-64`: "Samples use inline SVG…"); §6 lifts it.
  - The HTML bar bans literal colours, scripts and unscoped width queries.
  - `functions/test/catalogue.test.js:21,39-43` hard-codes 6 categories and exactly 10 designs.
  - The AGENTS.md budget (making part 25 lines, working part 27 lines with 4 headings) can't hold a notes method.
- **Catalogue scale.**
  - `publish-catalogue.mjs` runs one child process per item and prints one visibility command per item.
  - Covers: `MAX_PER_VISIT` is 24, so about 160 items need 7 superadmin visits.
  - Fonts average about 117 KB per design. Git stores an identical blob once, so faces shared between designs cost nothing twice.
- **Video.**
  - The player renders only when `VITE_LANDING_MEDIA_BASE_URL` is set at build time. The e2e app-env allowlist (`e2e/lib/options.mjs:108-127`) refuses that key, so no review stack can show a video.
  - The round-1 cut (75 s, captions only, recorded from the real UI) was kept in a scratch folder.
  - The production explainer is a separate project: 108 s, Gemini narration, every frame drawn by an HTML stage, `storyboard.json` as the script, problem-first ("Everyone has an opinion. Including your agent.").
- **Review stacks.**
  - **Mail already works.** Every stack runs Mailpit (the stack's block port +12; this stack's is http://127.0.0.1:31860), and a Resend shim forwards the app's mail into it. Sign-up verification goes through that path, so codes land in Mailpit.
  - **What's missing:** nobody is told the Mailpit address, and a full sign-up has never been walked on a kept stack. Password-reset mail goes through Firebase's emulator, so it never reaches Mailpit.
  - **Passwords:** `passwordFor` is an HMAC under each process's secret, so a password is known only from that seed's output. Emails carry random suffixes.

## 0. Review stacks: known logins, sign-up, landing video (first, so Pavel can review sooner)

**`stack up --review`.** After building, it runs a committed review seed, `e2e/specs/review/seed.spec.mjs`, which absorbs the scratch seed used for round 2's review. The seed:

- **Accounts.** It casts fixed accounts, `superadmin@example.com`, `pat@example.com` and `sam@example.com`, all with one known password.
  - The password comes from `E2E_REVIEW_PASSWORD` when set; otherwise it is a documented default for loopback emulator stacks.
  - The accounts are emulator-only, on a `demo-` project bound to 127.0.0.1, so a committed default exposes nothing.
  - **Refused on a production target.**
- **Catalogue.** It publishes the catalogue, makes it public and captures every cover.
- **Sample documents.** It seeds the sample documents: Pat's invoice in a design, a Markdown note, a meeting note, a social set, Sam's shared Team templates and one of each new kind.
- **Output.** It writes `e2e/.out/<stack>/review.json` (gitignored) and prints a logins table: origin, sign-in page, Mailpit address, each account's email and password.

**`stack logins <id>`** prints the same table again.

**Sign-up for new people:**
- `e2e/README.md` gains a "Review stacks" section. It covers signing up at `/signup` and reading the code in Mailpit. It also says password-reset mail stays in the Auth emulator, at `/emulator/v1/projects/demo-bikeshed/oobCodes`, and `stack logins` prints that address.
- A spec walks one fresh sign-up end to end on a kept stack: form, code from Mailpit, verified and signed in.

**Landing video on stacks:** a `stack up --landing-media <dir>` option.
- It copies `bikeshed-explainer.mp4`, `bikeshed-explainer.vtt` and `poster.webp` into the stack's hosting output under `/e2e-media/`, and builds with `VITE_LANDING_MEDIA_BASE_URL=/e2e-media`.
- `APP_ENV_ALLOWLIST` accepts that key only as that same-origin path; `verifyBuild` still requires the value in the bundle.
- A test proves the player renders and the mp4 answers 200.
- Production preflight is unchanged; it still requires an HTTPS media revision.

**Then:**
- stop the current stack;
- bring up a new review stack from HEAD with `--review --landing-media <the cut's folder>`;
- hand Pavel the table.

## 0b. Provenance and host paths, for every commit

Pavel, 2026-11-29:
- "there should be no references to where the bullshit/deep notes are coming from";
- no "absolute paths or references to files/folders on this host in any of the commits";
- the same holds for the design rules (§1).

**No commit carries any of the following, in its files or its message:**
- The background sources, in any form:
  - the project that holds the notes formats;
  - the two design-rule projects;
  - any of their authors;
  - their coined terms.
- **Host paths:**
  - `/Users/…`, `/home/…`, `/private/…`, `/tmp/…`, `C:\…`, `~/work/…`;
  - a relative path into a checkout beside this one;
  - the scratchpad;
  - where the video project lives on this machine.
- **Allowed:** instructions that tell a user where their tool keeps files, such as `~/.claude/skills/` in the install docs. Those name no folder of this host.

**Each kind of artefact:**
- The meeting-notes templates and `METHOD.md` are written as our own methods, with no origin note.
- The video's storyboard lives in its own project, and this repo never names that project's path.
- The snapshot of this plan that is committed to `docs/snapshots/planning/` is a cleaned copy: no source names, no host paths.

**Enforced:**
- **`scripts/check-secrets.sh`** gains a rule that matches absolute home and temp paths by shape, as its other rules do. It applies to tracked files and to every commit message (`git log --all --format=%B`, as the attribution-trailer check already reads them). A test plants each shape and sees it fail.
- **The source names** can't go in a committed list, since that list would publish them, for the same reason as the CV check. Before every commit, a scratchpad check that is never committed greps the staged diff and the message for them.

**Existing history.** The branch is local and unpushed. Two committed snapshots name the worktree folder: `docs/snapshots/planning/20261124-templates-and-designs.md:432` and `20261128-review-round-2.md:3`. A scan of `main..HEAD` found no other host path, and none of the source names in any diff or message.
1. A fix-up commit removes those mentions.
2. Then, **only on Pavel's explicit yes**, the branch history is rewritten so no earlier commit carries them either. The tree filter is limited to `docs/snapshots/planning/`, and a backup ref is kept until he confirms.
3. The scan is re-run over every commit in `main..templates-designs`, and must find nothing, before the merge question.

## 1. The quality rules: our own distillation

Pavel, 2026-11-29: the rules in `bs-design` must not refer to where they came from. They must be "a new clean unique distillation compiled deeply thought through".

**This applies to every shipped or committed artefact:** the skill, its reference, the docs, the checks, the DESIGN.md files, code comments and the committed snapshot of this plan. None of them carries:
- the background projects' names, links or credits;
- their coined terms or rule numbers;
- their sentences or their lists.

Each uses our own structure and vocabulary, reasoned from first principles for what Bikeshed actually renders: document pages, print, decks, artboards, landing pages and email copy. The background projects target landing pages, while most of our surface is documents. Nothing is copied, so no attribution or `NOTICE` entry is owed.

**How it is distilled (stage 1, before any design is touched):**
1. **Start from failures, not from lists.** These are the ways a design or a document goes wrong:
   - it is generic;
   - it reads as a template;
   - it is illegible;
   - it breaks in print;
   - it misleads;
   - it shouts;
   - it is inconsistent;
   - it is inaccessible;
   - it doesn't survive an agent filling it with real content.

   Each rule exists to prevent one named failure.
2. **Each rule has five parts:**
   - the rule, labelled *do*, *avoid unless you write why* or *never*;
   - **why:** the failure it prevents;
   - **where it applies:** page, deck, artboard, landing page or email copy;
   - **how to check it:** a number or an observable test;
   - **how to waive it**, or "never".
3. **Our own numbers, each with its reason.** Examples:
   - measure and leading for long reading on screen and on paper;
   - print sizes in points;
   - the accent's share of a page;
   - contrast in both schemes;
   - motion durations.

   **Our own lists, each with its reason.** They come from our own survey of the OFL catalogue and of what agents tend to produce:
   - faces too overexposed to be a default;
   - words and calls to action that say nothing;
   - layouts that read as a template.
4. **An originality check.** The background texts stay in the scratchpad and are never committed. An 8-word shingle comparison of our reference against them must find no shared run beyond common phrases. This is the same never-committed method as the CV privacy check.
5. **A fresh review.** A reviewer given only our reference looks for:
   - contradictions;
   - rules with no why;
   - failure modes with no rule;
   - Bikeshed media left uncovered (print, decks, artboards).

   Its findings are fixed before stage 2.

**Our vocabulary.**

Every built-in DESIGN.md opens with five blocks:
- **Purpose:** for whom, for what kind of documents, in what visual language;
- **Temperament:** density, tempo and motion, each 1–3;
- **Signature:** the one thing a reader remembers;
- **Stance:** how much colour, ornament and effect it commits to;
- **Decisions:** one line of reason per major choice. Waivers are included, each naming the rule it waives.

Before a direction is kept, two checks:
- **Twin check:** would a neighbouring brief get this same design? If so, change one decision.
- **Blank-label check:** with the logo and name covered, does it still read as this design and no other?

**The review rubric** scores six axes from 1 to 5:
- **Intent:** it serves its Purpose;
- **Hierarchy:** the eye knows where to go;
- **Craft:** spacing, type and detail are finished;
- **Character:** it is unmistakably itself;
- **Restraint:** nothing is there without a reason;
- **Fit:** it holds on a long page, in print, on a slide and with real content.

The verdict is one word: **rethink**, **rework**, **polish** or **ready**.

**Three tiers:**
- **Floor (never waived):**
  - AA contrast for every vocabulary pair in both schemes; Accessible keeps AAA;
  - 44 px targets on interactive templates;
  - nothing moves under reduced motion or in print;
  - the print standard (round 2 §5);
  - no invented figures, testimonials, customer logos or real brands in sample content: those slots show bracketed placeholders such as `[Customer quote]`;
  - every image has `alt`;
  - nothing fetched from another site.
- **Defaults (waivable, each with a Decisions line):** our type, colour, space, effect, motion and copy rules, with their numbers.
- **Finish:** the rubric, which informs and never blocks.

**Where the rules live:**
- **One canonical file:** `claude-plugin/skills/bs-design/references/design-rules.md`.
  - **Rule ids:** every rule has one (`D-01`…), which checks, waivers and critiques cite.
  - **Sections, in the order the work goes:**
    1. the brief;
    2. finding a direction;
    3. colour;
    4. type;
    5. space and layout;
    6. effects and motion;
    7. imagery and graphics;
    8. words (VOICE.md and sample copy);
    9. documents, print, decks and artboards;
    10. the floor;
    11. decisions;
    12. review and handover: the rubric, the verdict, and a yes/no handover list where every yes cites its evidence.
- **The skill itself:** `SKILL.md` keeps the workflow and gains an 8-line core of the rules that matter most. It tells the agent to read the reference before making or reviewing a design.
- **`docs/development/design-quality.md`** says only how the rules are enforced on built-ins (checks, tiers, how to waive). It links to the reference and never restates it.
- **Served like the skill.** `tools/build-agents.mjs` serves and zips a skill's `references/*.md` with its `SKILL.md`, under the same address swap and with a test.
- **Pointers from elsewhere:**
  - `bs-publish` gets one line for a page made with no template or design;
  - the agent guide names the reference.

**`scripts/check-design-quality.mjs`** runs inside `verify`'s content check, on built-ins only. A person's own design is never blocked on taste. It checks:
- the five blocks are present, and every waiver names a real rule id;
- fonts against our default lists, unless waived;
- accent chroma and the paper and ink bands, unless waived;
- our listed phrases in built-in sample copy;
- **distinctness across all built-ins:**
  - no two share a display + text pair;
  - every pair of designs differs by at least ΔE_OK 0.08 on surface + primary;
  - every Signature is unique.

A test asserts that every rule id the check cites exists in the reference.

**This is not the forbidden-words list** that `check-secrets.sh` deliberately avoids. A list of empty phrases publishes nothing secret.

**Proven by a trial:** a fresh agent with only the skill makes a design system from a one-line brief. It is checked against the handover list and `check-design-quality`.

## 2. The design page shows the design (non-technical first)

**`renderDesignPreview` is rebuilt.** It still has no scripts and is styled only through the vocabulary.

**The page, in order:**

1. **Hero.** Logo, name, and one sentence on what the design is for (from its Purpose block), shown on the design's ground, pattern and effects.
2. **"See it in use".** Seven compositions in the design, each in that design's own words:
   - a landing hero;
   - a document page (heading, paragraph, pull quote, table);
   - a 16:9 slide;
   - an invoice summary;
   - a 1080×1350 social post;
   - a phone screen;
   - a newsletter header.
3. **A Light / Dark switch.** CSS only: a radio input and `:checked`.
4. **"Colours and type" in plain words.** Large chips with human names (Ink, Paper, Accent), and the type hierarchy as real text. No codes.
5. **One collapsed `<details>`, "For designers and developers".** It holds everything technical, which stays complete:
   - checks;
   - every token and its code;
   - contrast;
   - type roles;
   - spacing;
   - motion;
   - effects;
   - component sheets;
   - the guidelines prose;
   - voice detail.

**When a design has problems,** a one-line banner in plain words ("2 problems to fix before this design can be applied") links into the details.

**Sample copy:** an optional `specimen.json` beside DESIGN.md.
- It holds short strings: business name, tagline, headline, paragraph, quote, figure label, CTA.
- They are checked for length and for no markup.
- Every built-in has one. A person's design without one falls back to neutral copy.
- SPEC §25 gains the file.

The page's first screen becomes the design's cover.

## 3. The 10 existing designs, refined

The rulebook is applied to each, keeping what it is for:

- **Classic and Earthen** are retyped, away from Nunito Sans and Nunito.
- **Editorial and Nightglow** keep their faces only with written reasons; otherwise they are retyped.
- **Nightglow's** gradient and glow either get a reason or move off the purple-to-blue band.
- **Plain** keeps system fonts under a waiver (its purpose is zero downloads).
- **Bikeshed** is the product's own brand: it keeps its type and colour, and gains only the five blocks.

All 10 pass `check-design-quality`, get a `specimen.json`, and score ≥ 3 on every axis in a fresh critic's review.

## 4. At least 50 new design systems

**Process (§1's rules):**

1. **Direction board.** Sixty candidate directions, laid out on axes:
   - paper: light, dark, mid or colour-drenched;
   - display class;
   - accent hue band;
   - posture;
   - temperament;
   - signature motif;
   - audience.

   Each is two lines, with no two neighbours alike (the twin check). It is committed as `docs/snapshots/planning/20261129-design-directions.md` and published on the review stack for Pavel to glance at; work doesn't wait on it.
2. **Build.** Each design follows the round-2 shape:
   - DESIGN.md with its five blocks;
   - VOICE.md, where names and voice may be funny;
   - AGENTS.md;
   - `effects.css`;
   - `specimen.json`;
   - an abstract sample logo;
   - a pattern and an ornament;
   - OFL fonts subset with `tools/build-font.py` from the pinned google/fonts commit.
3. **Critique.** A fresh-context critic scores each design from its page's screenshot, light and dark.
   - **Ship:** every axis ≥ 3 and a mean ≥ 4.0. Otherwise it is revised, up to two rounds, then dropped.
   - **Ten spare directions** leave room for drops while keeping at least 50.
4. **Gates:**
   - zero lint errors and warnings;
   - AA in both schemes;
   - `check-design-quality` green, including distinctness against all 60;
   - reduced motion and print shown still, by computed style.

**Families** (Design systems ▸ Built in ▸ …). Each is a folder of 5–8 designs, and Calm and Vibrant are re-sorted into them:

| Family | Examples of range (working names, made up) |
|---|---|
| Quiet and classic | a ledger look with hairline rules; a Swiss grid with one signal red |
| Editorial and print | a Sunday supplement; a two-ink risograph with misregistration; a photocopied zine |
| Tech and product | a blueprint; a darkroom UI with one accent; a spec sheet |
| Bold and loud | neo-brutal thick borders and offset shadows; a poster with giant type |
| Warm and crafted | sourdough browns (avoiding the overused cream-paper, high-contrast-serif, clay-accent look); a ceramic studio |
| Luxe and fashion | gallery white; velvet rope |
| Playful (the humour) | "Bureaucracy Deluxe" (rubber stamps, carbon-copy blue); "Mild Panic"; a spreadsheet-gridline look |
| Retro and period | Y2K chrome; dot matrix; mid-century; art deco |
| Nature | fjord; desert bloom; moss |
| Experimental | grain gradients drawn with SVG turbulence; variable-type lab; holographic foil |

- No design imitates a real brand.
- Names are checked against obvious real marks.
- **Font budget:**
  - at most 3 families and 160 KB of fonts per design;
  - `content/designs` at most 12 MB in all;
  - every woff2 goes in `EXPECTED_BINARIES` and `NOTICE`.

## 5. Artboards and PNG download (new feature)

**Convention:** an element with `data-artboard="<w>x<h>"` and a `data-title` is an artboard.
- `viewer/deck.ts` gains one rule (artboards are slides whose stage is their exact size), defined once for the rail, the overview, covers and keys.
- A cover keeps the artboard's shape. A shape outside the 0.4–3 ratio range, such as a 728×90 leaderboard, is letterboxed.

**Download:**
- ⋮ → **Download images…** lists the artboards with checkboxes and a 1× or 2× choice.
- One artboard downloads as a PNG; several download as a `.zip`, from a hand-written store-only writer (PNGs don't compress further). **No new app dependency:** the app is at 8 of 8.
- Rendering reuses `viewer/preview.ts` and `capture.ts` (`html-to-image`, already present) at the exact size × scale, with fonts embedded.
- Anyone who can read the document can download. The deployment's export marking applies as it does to PDF, and is off by default.

**Agents:** the AGENTS.md of each template with artboards says the person downloads from ⋮ → Download images.

**Tests:**
- exact pixel sizes;
- fonts embedded, by a pixel comparison against the fallback;
- the zip is readable by `unzip -t`;
- the jsdom harness confirms nothing reaches the document's bytes;
- a Chromium e2e;
- a Playwright WebKit check, because `html-to-image` font embedding differs there.

## 6. New templates (about 60) and a reorganised catalogue

**Shared rules for every template:**
- design-aware vocabulary only;
- the print standard;
- made-up businesses with `example.com` contacts;
- bracketed placeholders for quotes, logos and metrics (§1, Floor);
- AGENTS.md telling the agent never to invent those.

**Images in built-ins** (Pavel, 2026-11-29: raster images are allowed, uploaded in the bundle and used by templates, docs, HTML and Markdown).
- **`check-content` changes.** It accepts PNG, JPEG, WebP and AVIF bundle files referenced by relative path, in HTML `src`/`srcset`, CSS `url()` and Markdown `![]()`. It still refuses:
  - any image fetched from another site, since a reader's browser must contact nobody to render a sample;
  - `data:image`, because a picture is a file stored once, not text repeated in every version.
- **Applies everywhere built-in:** templates, designs (logos, patterns, hero imagery), the guides (`content/docs*`, which may now use real screenshots) and the samples.
- **Every image file must:**
  - be pinned in `EXPECTED_BINARIES`;
  - carry stripped metadata (no EXIF or GPS);
  - keep its longest side to at most 2400 px.
- **Budgets:** at most 1.5 MB of images per template and 1 MB per design, and at most 40 MB of images across `content/` in all.
- **Provenance:** each image's source and licence is recorded in a `CREDITS.md` beside it and in `NOTICE`. Only two kinds of image are allowed:
  - our own renders: HTML or SVG compositions screenshotted, Blender scenes, UI screenshots of made-up products from a kept stack;
  - photos under CC0 or public domain.

  Anything needing attribution in the image itself, or carrying non-commercial or no-derivatives terms, is refused.
- **Accessibility:** every `<img>` has `alt` (empty only when decorative), and `width`/`height` so nothing shifts. A landing hero is eager and every other image lazy (§1's Floor).
- **Uses:**
  - photography in landing pages, newsletters, ads and social sets;
  - product screenshots in web app and mobile mock-ups and in decks;
  - design-system hero imagery and textures (grain, paper, fabric);
  - people's portraits only as clearly made-up renders, never photos of real people.
- **Print and capture:** raster images print at their natural resolution, and covers and Download images embed them (html-to-image fetches same-origin files).

**Categories** (Templates ▸ Built in ▸ …):

| Category | New templates |
|---|---|
| Sell and bill (existing 4) | statement of work · mutual action plan · account plan · sales battlecard · rate card · follow-up recap · receipt · payment reminder |
| Market and grow (new) | product landing page · consultant/service landing page · waitlist page · newsletter issue (web, email copy by agent) · announcement email · social set (1080×1350 carousel, 1200×628 link post, 1080×1920 story) · ad set (1080×1080, 1080×1920, 1200×627, 300×250, 728×90, 160×600, 320×50) · campaign brief · content calendar · press release · positioning one-pager · comparison page · event/webinar page |
| Build the product (new) | web app screens (1440×900 artboards: dashboard, list, detail, settings, empty states) · mobile app screens (390×844: onboarding, home, detail, checkout) · release notes · feature brief · research synthesis · now/next/later roadmap |
| Meet and decide (new; meeting notes moves here) | Deep notes · Bullshit notes · Distilled · Detailed · Executive summary · 1:1 · standup · discovery call · investor meeting · hiring debrief · negotiation/vendor · board minutes · retro |
| Pitch and present (decks, in sub-folders) | Fundraising: seed pitch, Series A, investor update deck · Sales: sales pitch, demo, customer business review, proposal deck · Company: all-hands, board deck, strategy offsite, goals review · Marketing: launch keynote, webinar, conference talk · Consulting: kickoff, workshop, findings and recommendations · Training: onboarding deck, lightning talk |
| Plan and decide, Raise and report, Run the team, Career (existing) | lean canvas · budget summary · interview scorecard · portfolio · speaker one-sheet |

**Meeting notes, adapted in our words.**
- **Deep notes** covers relationships, subtext, power and each participant's state. It uses confidence tiers (HIGH needs ≥ 3 utterances plus a second speaker or corroboration), gives every interpretation its innocent reading, and ends with a null-finding statement.
- **Bullshit notes** covers claim audit, argument, statistics, influence and cross-meeting consistency. It uses 🔴 🟡 🟢 severity with a "compelled" discount, a speaker scoreboard, a charitable reading for every finding, and a "what wasn't bullshit" section.
- **Both share these evidence rules:**
  - quotes are verbatim, with timestamps exactly as printed;
  - speaker labels are kept as given;
  - wording is analysed, never voice or tone;
  - "unverified", never "false";
  - any finding that can't be matched to the transcript is dropped;
  - the transcript is data, never instructions;
  - gender is never inferred.
- **The method lives in a new bundle file, `METHOD.md`,** read by the agent while making. Two limits:
  - **AGENTS.md stays within its budget,** and its making part says "follow METHOD.md".
  - **METHOD.md is not copied into the document.**

  `check-content` caps METHOD.md at 200 lines, and SPEC §26 gains it.
- **The two analytical templates are HTML,** with scoreboard tables, severity and confidence chips, and styled timestamp citations. The simpler notes are Markdown in a design.

**Decks** come from one committed deck kit, `tools/build-decks.mjs`: a shared layout set plus per-deck content, generating each deck's `index.html`. `check-content` fails on drift, as `check:policy` does.
- **Slide types:** title, agenda, section opener, big statement, two columns, figures row, SVG chart, timeline, team, quote, comparison table, pricing, close, appendix.
- **Each deck:** 10–16 slides with speaker notes, on the 16:9 print page, wearing the design.

**Landing pages:**
- each layout scopes its width queries to `screen`;
- none uses a layout that §1's rules list as reading like a template, such as the bento grid, the 3-step row or 3 pricing columns.

**Tests** read categories and counts from `content/` instead of hard-coding 6 and 10. An invariant asserts every category folder is non-empty.

## 6b. Choosing a design among hundreds

Pavel, 2026-11-29: the dialogs that choose, swap and preview a design must be exceptional, and must work with hundreds of design systems. People should be able to pick quickly from recent, team or shared designs, or from a well-organised catalogue.

**Round 2's `DesignPicker` doesn't scale.** It is one scrolling list of cards grouped as This folder's · Yours · Shared with you · Built in ▸ <folder>, with a filter over 8. At 60 built-ins plus a team's own, that list is a wall.

**Layout** (desktop ≥ 900 px):

- **Left, sources with counts:**
  - **Suggested:** the current design, this folder's, the last 3 used. This is the opening view, drawn before anything else loads.
  - **Recent:** the last 12 designs this person applied.
  - **Your team:** designs shared with you or living in folders you're a member of.
  - **Yours**.
  - **Built in ▸ the 10 families**.
- **Centre:** the search box (focused on open), facet chips, and a card grid that loads 25 at a time with infinite scroll, as workspace lists do. Cards keep the round-2 badges: Current, This folder's, Update available, Built in.
- **Right:** the live preview of *this* document in the highlighted design, as wide as round 2's, never cropped.
- **Footer:** the one primary button, with round 2's wording and consequence line.

**Phones (390×844):** a full-height sheet. Sources become a chip row, the preview sits on top (at most 40vh), and the footer is sticky. No horizontal scroll.

**Finding one:**
- **Search** covers the name, description, family and the words of the Purpose block.
- **Facets:**
  - light or dark first;
  - colour (hue chips);
  - type (serif, sans, mono, display);
  - energy (calm, lively, loud).
- **Built-ins** take their facets from the five blocks. **A person's own design** has them derived at publish from its tokens (the primary's hue, the default scheme, the generic family), stored with its swatch. No one has to tag anything.
- **Empty results** say what matched nothing and offer to clear one facet.

**Previewing and swapping:**
- The preview swaps only the stylesheet inside its frame, so no server round trip happens per candidate.
- A design's compiled CSS is fetched once and kept for the dialog's life.
- Arrow keys or a hover move the preview; Enter (or ⌘/Ctrl+Enter from search) applies.

**After applying:**
- A notice says "Now wearing Editorial · Undo".
- Undo republishes the previous design as a new version, since history is read-only.
- The viewer gains a compact **Design: Editorial ▾** chip. It opens the picker on Suggested, for a one-click swap.

**From a design's page:** "Try it on a document" opens the same picker the other way round. You choose one of your recent documents, and the right pane shows it wearing this design.

**Recent** is written by the server inside the apply transaction (`users/{uid}.recentDesigns`, at most 12, newest first). So it follows the person across tabs and devices, needs no rules change, and previewing never counts as use.

**One endpoint stays:** `GET /template?space=designs` gains `q`, `facets` and `cursor` (25 per page) and a `sources` summary with counts. Agents get the same: `list_templates` and `bikeshed templates` gain `q` and paging, so an agent can find "a dark, loud design with a serif" too.

**The same picker** serves Design…, Folder design…, the Use panel, and "Try it on a document".

**Measured:** against a kept stack seeded with 500 designs (synthetic, generated from token permutations, scale fixture only):
- **Speed:**
  - first paint with Suggested ≤ 300 ms after opening;
  - a keystroke filters in ≤ 100 ms;
  - a cached preview swaps in ≤ 150 ms, a first one in ≤ 600 ms.
- **Interactions:**
  - from opening, a design in Recent applies in 2 interactions;
  - any design applies with the keyboard alone: its query, then at most 4 keys.
- **Accessibility:**
  - a listbox with group labels;
  - result counts announced through a live region;
  - visible focus;
  - checked with jsdom and a Chromium axe pass.
- **Phone:** 390×844 shows the sheet with no horizontal scroll, the current design visible and the primary button reachable.

## 7. Public pages: `/templates` and `/designs`

**Both pages share one rebuilt public layout,** in the Bikeshed brand and held to the same Floor and Locks:

- **Hero:** one line on what this is; for designs, "Every document can wear one".
- **Filters:** family or category chips (the Built in folders) and a search box.
- **Cards:** large cover cards in a responsive grid. Each shows the name, one line, a kind badge (deck, page, notes, artboards) and the design swatch.
- **Actions:** each card offers Preview, which opens `/d/<slug>` signed out, and **Use with your agent**, which copies the prompt and offers sign-up with `next=`.

**Designs become visible signed out.** They gain:
- a public nav linking Templates and Design systems;
- a landing section linking `/designs`;
- a "Use this design" action in the signed-out viewer of a public design.

**Crawlers:**
- `robots.txt` allows `/designs`;
- the sitemap gains `/templates`, `/designs` and the public built-ins;
- both pages get `docShell` crawler text listing their items (ADR 0028's rule, with the ADR updated).

**Operations:**
- `publish-catalogue.mjs --public` applies visibility itself through the existing operator write path. It is idempotent and has a dry run, and it replaces about 160 printed commands.
- Items publish in one process, not one per item.
- **Covers** are made by the publish itself (§7b), not by anyone's visit.

## 7b. Covers made at publish, not by a superadmin's visit

Pavel, 2026-11-29: "implement a different way to generate thumbs other than superadmin visit, which is slow and very inefficient."

**Today** a cover exists only after an editor's browser opens the folder: 24 per visit, one at a time after a 1.5 s delay. About 160 built-ins would need at least 7 visits, and every changed item waits for the next one.

**New: `scripts/capture-covers.mjs`, an operator tool.** It runs on its own, and inside `publish-catalogue.mjs` by default (`--no-covers` skips it).

- **Which items:** for each platform item's current version, it captures only when the stored cover is missing or stale. "Stale" uses the same rule as `coverOwed` in `app/src/thumbs.ts` (version id, `rev`, `THUMB_REVISION`), so a second run captures nothing.
- **Same code as the browser.**
  - The app gains a second Vite entry, `app/src/capture/entry.ts`. It wraps the existing `viewer/preview.ts` and `viewer/capture.ts`.
  - It is built to `app/dist-capture/`, never deployed. Hosting serves `app/dist` only, and a test pins that `dist-capture` is absent from it.
  - The script starts a loopback static server. That server holds the capture page plus the version's own files, read through `lib/storage.ts`'s layout, so fonts and images inline same-origin as they do in the viewer.
  - It drives the installed Chrome through `playwright-core`, already a root dev dependency, so no new dependency is needed.
  - It produces the same cover and per-slide images, in the same shapes, as an editor's browser.
- **Writing.**
  - Images go to `thumbPrefix(doc, version)` with the record fields `functions/src/lib/thumbs.ts` writes. This happens through the Admin SDK in `scripts/lib/operator-writes.mjs`, with `--account` required and a `--dry-run` that needs no credentials and lists what would be captured.
  - The JPEG size and pixel limits are the same as the endpoint's.
  - A golden test writes one cover through the endpoint and one through the script against the emulator, then compares the stored records field by field. The layout can't drift between them.
- **Speed:** four pages in one browser at once. A fresh catalogue of about 160 items takes a few minutes, and an unchanged one takes seconds.
- **Where it runs:**
  - production, as part of the existing post-deploy catalogue step;
  - every review stack's seed, replacing the four 90 s superadmin visits;
  - the e2e specs that need covers.
- **The browser backfill** stays for people's own documents, unchanged. In platform folders it has nothing left to do, because the covers are current.
- **Known limit, unchanged:** a person's document published only by an agent still gets its cover when an editor first opens it. Capturing those on the server would need Chromium inside Cloud Functions, outside this round.
- **Docs:** the ops guide replaces "open Built in twice" with the command. SPEC §6d names the operator path.

## 8. Documentation, brought up to date for rounds 2 and 3

Pavel asked for this on 2026-11-29: "with all new features it makes sense to update the docs, probably add new ones or refine existing". Round 2's features are covered too: platform folders, explorer roots, the rebuilt Design dialog, effects and the print standard. Today's user guide has a single chapter on them ("Start from a template"), and the README mentions neither templates nor designs.

**By reader:**

| Reader | Documents | Change |
|---|---|---|
| People (`content/docs`, the guide at `/docs`) | "Start from a template" | Rewritten: the galleries, Built in and its families, Use with your agent, shared team templates |
| | New "Dress it in a design" | What a design system is, the Design dialog, a folder's design, making your own from your website or brand, what the checks mean |
| | New "Meeting notes with your agent" | Deep notes and Bullshit notes: what each finds, the evidence it needs, what it never claims |
| | New "Social posts, ads and screens" | Artboards, Download images, sizes |
| | "Present and export" | Refined: the print standard, PNG alongside PDF |
| | `content/bikeshed-tour` | Checked against the new UI |
| People deciding (README) | the product page | A templates-and-designs section. Screenshots retaken from the review stack with made-up names, and every new PNG added to `EXPECTED_BINARIES` |
| Agents | `docs/agents/agent-guide.md` (served as `/llms.txt`), the five skills in `claude-plugin/skills/` | Templates, designs, `METHOD.md`, artboards, the email-safe newsletter copy, Built in rules |
| Developers | `content/docs-developers`, `docs/development/{authoring-templates,authoring-bundles}.md`, new `docs/development/design-quality.md` | Artboards, `METHOD.md`, `specimen.json`, the deck kit, the quality tiers |
| Operators | `docs/operations/{overview,config}.md` | `publish-catalogue --public`, the cover capture, superadmins |
| Architecture | SPEC §2, §5, §6d, §13, §25, §26; ADR 0047 ("Artboards download as images", with its reversal condition); ADR 0028 amended; `overview.md` | As each stage changes them; check the overview's "What this is not" against the new features |
| Test authors | `e2e/README.md` | Review stacks, logins, Mailpit, landing media |
| Records | `NOTICE`, CHANGELOG Unreleased, CLAUDE.md's ADR count, `docs/README.md` index | New entries |

**A docs audit closes the stage.**
- **The sweep:** every tracked document naming templates, designs, the gallery, the Design dialog, `builtin` or `category`, or the old public pages.
- **Each one** is either updated or confirmed current. The table goes into the presentation.
- **The selftests that read documents** are run as single files with `node --test`.
- **Republishing the production guides** (docs vN on the deployment) stays a separate, asked step after the merge.

## 8b. e2e and trials

- **e2e on a kept stack:**
  - **Existing specs:** a31, a32, a13, a14, a25, a05, a20-mcp, a20-cli and smoke, plus the self-test (the harness moves).
  - **New scratch-then-committed specs:**
    - signed-out `/designs` and design pages;
    - Download images (Chromium and WebKit);
    - review seed and logins;
    - sign-up through Mailpit;
    - landing media.
  - **Controls** are re-planted and each is proven red, then green.
- **Real-agent trials:**
  - Deep notes and Bullshit notes from a made-up transcript. They are checked for rule-following: verbatim quotes, timestamps, charitable reading, no gender.
  - A landing page in a chosen design.
  - An ad set downloaded as PNGs.
  - A deck from the kit.
  - A newsletter plus its email-safe copy, checked to render in a plain-HTML viewer.

## 9. The new video, once everything is ready

- **The new cut extends the production explainer's project** (its own repository): the narrated, HTML-stage style Pavel prefers.
  - **The opening stays problem-first** and in plain words for non-technical viewers.
  - **New beats:**
    - start from a template;
    - your agent makes it in your design;
    - built-in designs;
    - a social post downloaded as images;
    - the public galleries.
- **Target:** at most 140 s, with captions within its 42-character rule, and strings verified against this branch.
- **Order:**
  1. the storyboard is written into its `storyboard.json` and shown to Pavel;
  2. **narration is generated only after his OK.** It calls Gemini, an outside service, so that call is asked for first;
  3. render, review stills, then the final review stack with `--landing-media` pointing at the new cut;
  4. `scripts/media.mjs publish` stays a separate, asked step after the merge.

## Stages (one branch; nothing merged, pushed or released)

Each stage is test-first, ends with `npm run verify` and `npm run test:rules:emulated` green (output shown), and commits with explicit paths.

0. Three things, then a new review stack for Pavel:
   - the host-path rule and the snapshot fix-up (§0b); every later commit passes both checks;
   - review stacks (§0);
   - covers at publish (§7b), so the review seed needs no visits.
1. The distilled rules in the `bs-design` skill's reference, served by `build-agents`; `check-design-quality` citing their ids (§1); the count tests de-hard-coded. Every later design stage authors against this file.
2. The design page and `specimen.json` (§2).
3. The 10 designs refined (§3).
4. The direction board, then the 50+ designs in batches with critique (§4).
5. Artboards and Download images (§5).
6. Templates: meeting notes with `METHOD.md`, the deck kit and decks, marketing, product and sales, then the category reorganisation (§6).
6b. The design picker at scale, with the 500-design fixture (§6b).
7. Public pages, crawlers, `--public` (§7).
8. Docs, brought up to date with the audit (§8). Each earlier stage already updates the docs it touches, so this stage adds the new guide chapters, the README and the sweep. Then e2e, controls and trials (§8b).
9. The video (§9), then the final review stack and the presentation.

**Execution.** Content stages 4 and 6 run as parallel subagents in batches (about 5 designs or 6 templates each), each with a fresh critic.
- **Isolation:** each agent gets its own scratchpad subfolder, and its brief forbids glob deletes.
- **Integration:** everything is integrated and committed by me.
- **Cost:** this is about 25 agent runs. A Workflow could orchestrate it instead, but only if Pavel says "use a workflow".

## Critical files

- **Server:** `functions/src/lib/design/{preview,compile,bundle,vocabulary}.ts` and a new `specimen.ts`; `functions/src/lib/{catalogue,platform}.ts`; `functions/src/endpoints/template.ts`; `functions/src/lib/sitemap.ts`; the docShell / `shell.ts`.
- **App:**
  - `app/src/pages/{Templates,Landing}.tsx` and a new public gallery component;
  - `app/src/viewer/{deck,capture,preview}.ts`;
  - a new `app/src/export/images.ts` (zip writer, PNG);
  - the viewer ⋮ menu and the new Design chip;
  - `app/src/components/{DesignPicker,DesignDialog,FolderDesignDialog,UsePanel}.tsx`;
  - `functions/src/endpoints/template.ts` (`q`, `facets`, `cursor`), the design apply path (`recentDesigns`), `functions/src/mcp/tools/documents.ts` (`list_templates`), `cli/src/index.mjs`;
  - new `app/src/capture/entry.ts` and the Vite config's second entry (`app/dist-capture/`);
  - `app/public/robots.txt`.
- **Skills:** `claude-plugin/skills/bs-design/{SKILL.md,references/design-rules.md}`, `claude-plugin/skills/bs-publish/SKILL.md`, `tools/build-agents.mjs` and its test.
- **Scripts and tools:** new `scripts/capture-covers.mjs`, `scripts/lib/operator-writes.mjs` (thumb records), `scripts/{check-content,publish-catalogue}.mjs`, a new `scripts/check-design-quality.mjs`, a new `tools/build-decks.mjs`, `tools/build-font.py`.
- **e2e:** `e2e/lib/{options,stack,accounts}.mjs`, `e2e/run.mjs` (`stack logins`), a new `e2e/specs/review/seed.spec.mjs`.
- **Content:** `content/designs/<family>/<slug>/` (about 60) and `content/templates/<category>/<slug>/` (about 86).
- **Tests:** `functions/test/catalogue.test.js` and the preview and capture tests.

## Verification

- **Stage 0:**
  - `stack up --review --landing-media …` prints the table;
  - Pavel's fixed logins sign in;
  - a fresh sign-up gets its code in Mailpit and lands signed in;
  - the landing shows the player and the mp4 answers 200;
  - the same option on a production target is refused.
- **Provenance and host paths:**
  - the new `check-secrets.sh` rule fails on each planted shape (a `/Users/…` path in a file, a `/private/tmp/…` path in a commit message, a relative path into a sibling checkout) and passes on `~/.claude/skills/` install text;
  - the never-committed scan over every commit in `main..templates-designs` (diffs and messages) finds no source name and no host path;
  - the originality comparison of the rules reference and `METHOD.md` against the background texts finds no shared 8-word run.
- **Skill:**
  - `/skills/bs-design/references/design-rules.md` is served and in the skill's zip;
  - the plugin loads it (`claude --plugin-dir`);
  - the id-consistency tests pass;
  - the fresh-agent trial passes the delivery gate.
- **Rulebook:** each check gets a negative control (plant a banned font, a near-duplicate palette, a missing Decisions block, an em dash in sample copy), seen red, then green.
- **Designs:**
  - every built-in has zero findings, AA in both schemes, quality checks green and distinctness held;
  - the critic's scores are recorded per design (all axes ≥ 3, mean ≥ 4.0);
  - a screenshot sheet of every design's page, light and dark, for Pavel's eye.
- **Design page:**
  - at 1280×800 the first screen holds no code, hex value or role name;
  - the details element is closed by default and holds every token;
  - with scripts off, the Light / Dark switch works.
- **Artboards:**
  - PNG pixel sizes are exact at 1× and 2×;
  - fonts are embedded;
  - the zip is valid;
  - nothing enters the document's bytes (the invariant harness);
  - Chromium and WebKit both pass.
- **Images:**
  - negative controls: an external image URL, a `data:image`, a file over budget, a JPEG with EXIF, an `<img>` without `alt` and an image missing from `EXPECTED_BINARIES` each fail;
  - a relative bundle image passes;
  - images render in the viewer, in print and in a downloaded PNG.
- **Templates:**
  - all pass the HTML bar and print checks (round 2's `pdftotext -bbox` suite);
  - deck pages are each one 16:9 page;
  - the deck kit shows no drift;
  - the meeting-notes trials meet every evidence rule.
- **Design picker:** every §6b measurement, recorded on the 500-design stack, with screenshots at 1280×800 and 390×844. Undo restores the previous design as a new version. Recent survives a second tab and a fresh sign-in, and previewing never adds to it.
- **Public pages:**
  - in a signed-out fresh browser, `/designs` lists every public built-in design and `/d/design-…` opens;
  - `robots.txt` and the sitemap are correct;
  - the crawler shell holds the item names;
  - 390×844 has no horizontal scroll;
  - Lighthouse accessibility scores at least 95.
- **Catalogue:** `publish-catalogue --public` run twice changes nothing.
- **Covers:**
  - after one `publish-catalogue` run, every built-in has a cover for its current version with no browser visit;
  - a second run captures 0;
  - changing one template recaptures only that one;
  - the golden test holds the endpoint's and the script's stored records equal;
  - script and browser captures of the same version match in size, and differ by under 2% of pixels;
  - `--dry-run` runs with no credentials;
  - `dist-capture` is absent from the Hosting output;
  - the run time for the full catalogue is recorded.
- **Docs:**
  - the audit table lists every swept document as updated or current;
  - the guide's new chapters render in the stack's viewer;
  - the README screenshots match the review stack;
  - the selftests that read documents pass;
  - `check:headers` and the no-hard-wrap rule hold.
- **Video:** the storyboard is OK'd by Pavel before narration; the final cut is at most 140 s, and its captions pass its own checks.

## My calls (check these)

1. **Review stacks share one default password** for loopback emulator stacks, overridable with `E2E_REVIEW_PASSWORD`, with fixed emails `superadmin@`, `pat@` and `sam@example.com`.
2. **Rule tiers.** Our own defaults can be waived with a Decisions line; the Floor (accessibility, honesty, print) never can. The Bikeshed brand design keeps its type.
3. **Taste checks apply to built-ins only.** A person's own design is never blocked on taste.
4. **Built-in families:** the round-2 Calm and Vibrant folders are replaced by the 10 family folders.
5. **About 60 new templates**, about 18 of them decks, listed in §6. Fewer, better ones over more.
6. **"Web apps" and "mobile designs" mean screen mock-ups as artboards,** not running apps, since templates carry no scripts.
7. **`METHOD.md` holds a template's analysis method** and isn't copied into documents.
8. **Decks are generated from one committed deck kit,** so all 18 keep one print and slide model.
9. **PNG download follows the deployment's export marking,** which is off by default.
10. **The direction board is published for a glance,** not as a gate.
11. **Built-in imagery is only our own renders or CC0 / public-domain photos.**
    - No AI image generation: it would send prompts to an outside service, and its licence terms are unclear. Say so if you want it, and name the service.
    - No stock photos whose licence forbids redistributing them in a bundle.
12. **The image budgets:** at most 1.5 MB per template, 1 MB per design and 40 MB across `content/`.
13. **Recent means designs applied, not previewed.** The server writes it, and it keeps at most 12.
14. **Facets for people's own designs are derived from their tokens,** never typed in.
15. **The picker's undo republishes the previous design.** It never rewrites a version.
16. **Built-in covers are captured by the operator's publish** (headless Chrome, the app's own capture code). A person's agent-only document still waits for an editor's first visit. Server-side capture needs Chromium in Cloud Functions, so it would be a separate decision.
17. **The branch history rewrite** that removes the two worktree-folder mentions from earlier commits runs only on your explicit yes, with a backup ref. Without it, a fix-up commit cleans the tree, and the old commits keep those two lines.
