<!-- SPDX-License-Identifier: Apache-2.0 -->
<!-- How the user guides under content/docs* are written, and which one owns which fact (SPEC §2) -->

# Writing the user guides

The guides people read at `/docs` and `/d/docs-…` live in `content/docs*/bundle/index.html`. Read this before you add a sentence to one. They grew to 26 minutes of reading once, because each release added a sentence and nothing ever took one out.

## One home per fact

Put a fact in the guide that owns it. Anywhere else, link to that section.

| Guide | Owns | Words at most |
|---|---|---|
| `docs` | the first document, the words people meet, the way to every other guide | 1,000 |
| `docs-publish` | uploading and its limits, Markdown, editing and drafts, new and older versions, names and addresses, forks, scripts that wait | 1,000 |
| `docs-review` | comments, suggestions, deciding them, reading together, how it was read, comment emails | 900 |
| `docs-sharing` | who can see it, roles, people, teams, folders, filing, the date, finding things, the Trash | 1,100 |
| `docs-agents` | connecting, the one table of install steps, Send to your agent, instructions for agents, what agents can do | 1,000 |
| `docs-present` | decks, presenting, speaker notes, printing, images, marking, downloads | 900 |
| `docs-meetings` | notes from a transcript | 600 |
| `docs-templates` | templates | 900 |
| `docs-design-systems` | design systems | 1,100 |
| `docs-embed` | a document on another site | 700 |
| `docs-developers` | connecting by hand, the command line, the review loop | 1,500 |
| `docs-github` | connecting a folder, starting from GitHub, what travels, who reads it there, chips, both sides, pauses, stopping | 1,100 |
| `docs-github-developers` | the clone's layout, what arrives as what, names, `.bikeshedignore`, Markdown, GitHub's side, what Bikeshed won't take | 1,300 |
| `docs-reference` | every tool and command, versions and write guards | no limit |

`docs-github` and `docs-github-developers` describe what only a deployment with GitHub sync open to everyone offers, so a deployment publishes them when it opens it (`docs/operations/overview.md`, step 4). `docs` and `docs-developers` link to them, and the app links to `docs-github` only where sync is on.

## The shape of a guide

- **The title is the job.** One sentence under it says what the reader will be able to do, then a row of links to the sections.
- **A section is a task.** At most five numbered steps, then at most three things worth knowing. If a section needs more, it is two tasks.
- **Use the app's own words.** Name a button exactly as the screen does, in bold. Follow every step yourself on a running app before you publish the guide.
- **Tables for comparisons, a drawing only where it is quicker than words.** No screenshots: nobody retakes them.
- **The last section ends with 2 or 3 related guides.**

## The words

The voice is Bikeshed's own, in the design's `VOICE.md`. Read it before you write. What a guide gets wrong most often:

- Plain words, short sentences, one idea in each. No bullet over 45 words.
- Digits for every number ("5 minutes", "2 versions"), curly quotes, no comma before the "and" that ends a list, no exclamation marks.
- "Choose" a control, never "click" or "tap" it. "Sign in", never "log in". An agent is an agent, never an assistant or a bot.
- Say who can read something in the levels' own names: Private, Anyone with the link, Public.
- "Colour" and "organise" in prose, dollars in figures.
- No version numbers, libraries, commits or links into the source. An outside link goes to the vendor's own page for its users.
- Leave out what the screen already says when the reader gets there.

## The page

- No script and no inline handler. A guide is published through the command line, so a script would greet every reader with a trust prompt.
- Each section is a `div class="chapter"` with an `id`, never a `section` or an `article`: a run of those is how the viewer recognises slides.
- **A guide wears the Bikeshed design system and adds nothing to it.** Its page links `_design/design.css`, then `guide.css`, and has no `<style>` and no `style=`. The design brings the colours, the type, the dark scheme and the logo when the guide is published.
- **`guide.css` is the design's**, in `content/designs/quiet-and-classic/bikeshed/bundle/components/guide/`, and each guide holds a copy. `guide.html` beside it shows every piece and the markup to use. If a guide needs something new, add it there, then copy the file beside every guide.
- **One full-width column.** Words, tables and figures share the same 60rem and the same two edges. Nothing inside it has a width of its own.
- An `id` that has been live is a link somebody has sent. Keep it, or move it to the entry in `docs` that points at the new place.

`npm run check:content` holds the word limits, the 45-word bullet, the design and its stylesheet, the full-width column, what it can of the voice, and every link from one guide to another, down to the section.

## Publishing

`docs/operations/overview.md`, "The guides at /docs". Read a guide's open comments first: they stay with the version they were written about.

The app links to some sections from the window they explain. `app/src/guides.ts` lists them, and its test fails when one of those sections is renamed or removed, so change both together.
