# 0044 — A document's design is content

**Status** Accepted · **Spec** §11, §25

## Context

People and their agents wanted documents that look deliberate and the same whoever made them: a company's invoices in its own colours and type, a team's design docs in its house style. Markdown had one built-in theme, and HTML had whatever CSS an agent improvised that day. DESIGN.md, Google's format for a design system (tokens in YAML front matter, the reasons in prose), gives that look a portable, agent-readable source, and an official library, `@google/design.md`, reads, lints and exports it.

Three things constrained how a design could reach a document. The viewer never restyles content (ADR 0001): a document has to render the same downloaded, printed or opened by someone who has never seen Bikeshed. A version's bytes are hashed (SPEC §9.1), so anything a render depends on has to be in them. And the overview says "no theming engine", which is a statement about the app's own chrome.

The library's npm release, 0.4.0, predates five changes to the format on its `main` branch: interleaved YAML blocks, grouped tokens, `@`-references, Motion and Voice & Content Strategy.

## Decision

1. **A design is compiled into the document.** The server compiles a DESIGN.md's tokens into `_design/design.css`, with the fonts it ships under `_design/fonts/`, and writes them into each document it makes or restyles, as files of the version. A Markdown document's theme is restated against the design's custom properties. The document then needs nothing outside itself to render, and the viewer still restyles nothing.
2. **A design changes nothing already made.** A later version of a design is offered as a restyle, a new version of the document, never applied in place. A document's look is what its own version says.
3. **DESIGN.md is read by `@google/design.md`, wherever it reaches.** Parsing, linting, contrast and the CSS-variable, DTCG and Tailwind exports are the library's. Bikeshed's three rules (`bikeshed/external-url`, `bikeshed/font-not-shipped`, `bikeshed/vocabulary-contrast`) run in the library's own runner beside its defaults. Bikeshed writes only the fixed vocabulary every compiled design defines, the `@font-face`, dark, print and reduced-motion wrapping, the sanitising of every emitted value, and the preview.
4. **The library is built from upstream `main` at `db977b3c`** and kept in `functions/vendor/design-md/` as a local package, depended on under its real name. It is imported only on the paths that handle designs, through one loader, and `wiring.test.js` holds every cold start to that.
5. **It never reads the server's disk.** The library resolves `@`-references against the filesystem when given a file path or a base directory. Bikeshed gives it neither, and checks references against the design's own files instead.

## Consequences

- A document with a design is a self-contained bundle, like any other, and downloads, prints and forks with its look.
- Each document holds its own copy of the compiled design (ADR 0036), so nobody can probe for another document's bytes. Within a document a file is stored once, so a restyle writes one new `design.css` and every later version reuses it.
- The app still has no theming engine. A document's design is its content, chosen by its author.
- A library update can change a design's compiled bytes. Its version is recorded with each design version, as `RENDERER_VERSION` is, so a bump changes a design on its next save and leaves every document's bytes alone.
- Until npm catches up, a library update means rebuilding the vendored copy by the steps in its README.

## What would change this

- An npm release of `@google/design.md` that covers `db977b3c`. Then `functions/package.json` names that version and the vendored folder is deleted; nothing else changes.
- The library moving away from the published format, or a change to it that Bikeshed cannot follow. Then Bikeshed pins the last version it can follow and says so here.
- People wanting a document to follow its design live, as a theme rather than a copy. That would make the viewer restyle content, which is ADR 0001's question, not this one's.
