# Templates and designs: implementation tasks

Plan, 2026-11-28. Implements `20261124-templates-and-designs.md` (the design) on the `templates-designs` branch, task by task, each test-first and committed green. Cites code at `ee22f3c2`.

## Global constraints

- Node 24; functions are CommonJS TypeScript; the app is React + Vite; the CLI is ESM.
- `@google/design.md` is `file:vendor/design-md` (upstream `db977b3c`), loaded only by `import()` through one loader, never on another function's cold start.
- Every new file: two-line SPDX header. Prose unwrapped. Conventional commits, explicit paths, no trailers.
- Generated rules: edit `config/templates/`, then `npm run build:policy`.
- Decoration never reaches bytes; `[data-bshd]` stripped by value; only tokens that exist.
- Each task: a failing test first, then a negative control (reintroduce the bug, see it fail, restore).
- `npm run verify` green at every commit; `npm run test:rules:emulated` when rules change.
- Nothing pushed, merged or published. Version numbers stay 0.43.0 until the release after the merge.

## Decisions the design left to the builder

| Question | Decision |
|---|---|
| Where a kind is stored | `docs/{id}.kind?: "template" \| "design"` and `folders/{id}.kind?` likewise; absent means document. Set at creation, never changed. A subfolder takes its parent's kind |
| How a design is marked in a version | `format` stays `"html"` (its page is the rendered preview); the version carries `design: { source: "DESIGN.md", lib, compiler }` and the document `kind: "design"`. Agents say `format: "design"` |
| Whether a document wears a design | Its version's file list holds `_design/design.css`. The Markdown renderer takes `{ designed }` from that, so no render path needs a lookup |
| Where bindings live | Server-only `bindings/{docId}`: `{ template?: { id, version, title }, design?: { id, version, title, reason } }`. Readers never see it |
| The unpublished copy | A document with `unpublished: { at, template }`, owner-alone membership, and a hidden `v0` holding the copy. Its first publish mints `v1` (from the draft, or from `v0`'s files when nothing changed), clears the flag, recomputes membership, and deletes the `v0` record. No feedback writes, sharing, visibility, fork or copy while unpublished |
| Built-ins | `builtin: true` on the document, written only by `scripts/publish.mjs`, public. Their category is their folder |
| The vocabulary | Colours `primary on-primary secondary on-secondary tertiary neutral surface on-surface surface-variant on-surface-variant outline error`; type roles `display headline title body label` at `lg md sm` (e.g. `--text-body-md`, `--leading-body-md`, `--tracking-body-md`, `--font-weight-body-md`, `--font-body-md`); families `--font-body --font-headline --font-mono`; `--radius-sm/md/lg/full`; `--spacing-xs/sm/md/lg/xl`; `--duration-fast/normal`, `--ease-standard`. Recorded in SPEC §25 |
| Credential shapes refused in AGENTS.md | `bshd_` tokens, `-----BEGIN … PRIVATE KEY-----`, `AKIA[0-9A-Z]{16}`, `AIza[0-9A-Za-z_-]{35}`, `sk-[A-Za-z0-9]{20,}`/`sk-ant-`, `ghp_`/`github_pat_`, `xox[abpr]-`, `sk_live_`/`rk_live_` |
| The canonical rule's home | `functions/src/lib/agentsRule.ts` exports `AGENTS_RULE` (plain text) and `AGENTS_RULE_SHORT`; `functions/test/agents-rule.test.js` finds it in every surface, ignoring `**` and backticks |
| MCP instructions | Rewritten to fit 2,048 bytes with the short rule in the first 512 characters and the full rule after; tool descriptions carry the full rule |

## Stage 1: designs, spaces, instructions

1. **Vendored library.** `functions/vendor/design-md/`, the dependency, `lib/design/load.ts` (`loadDesignLib()` via a real dynamic import), the wiring test (no cold start but the design paths loads it), `functions/test/design-library.test.js` pinning the features Bikeshed uses (grouped tokens, interleaved blocks, motion, `@` refs, no filesystem read without a base directory). `NOTICE`, `check:headers` exclusion, `THIRD_PARTY_LICENSES.md`, the overview's dependency table.
2. **Design module** `functions/src/lib/design/`: `lintDesign(source, files)`, Bikeshed's three rules, `@`-references checked against the bundle, `compileDesign()` to `_design/design.css` plus fonts, vocabulary derivation, value sanitising, golden fixtures, injection tests. `yaml` for VOICE.md front matter.
3. **Preview** `lib/design/preview.ts`: `renderDesignPreview()` to a script-free page in the design itself (brand, voice, findings).
4. **Entry rule and design publish.** Root `DESIGN.md` with tokens is the page; `AGENTS.md` and `VOICE.md` never are; in all three resolvers and `bundle-rules.json`. Publishing a design compiles it and makes `index.html` the preview; `kind: "design"`.
5. **Version notes.** `note` (≤ 200 chars) on `POST /publish`, `POST /commit`, `publish_document`, `update_document`, `commit_draft`; stored on the version; shown by `list_versions`, `get_changes`, the versions menu, Details; the commit control and the new-version dialog take one.
6. **AGENTS.md on any document.** The credential guard on every write path; `get_document` returns it first (with author and version) and takes `path`; the Instructions for agents panel in the viewer; Edit through the source-file editor (task 9).
7. **Spaces.** `kind` on documents and folders; server refusal across spaces; the rail (Recent · Shared with me · Documents · Templates · Design systems · Trash); mixed Recent and Shared with chips; folder tools take and report the space.
8. **The rule everywhere.** `AGENTS_RULE`, the instructions rewrite, tool descriptions, the agent guide, skills, briefs, landing, CLI help; the pinning test.
9. **Source-file editor.** Edit DESIGN.md, VOICE.md and AGENTS.md in the existing inline editor over a rendered file (front matter as a "Tokens"/"Voice settings" YAML block), saved as one file of a new version against `baseVersion`, through the gates, with a note; the edit is kept on refusal.
10. **Send to your agent.** `app/src/agent/handoff.ts`, role-aware, one test per role; toolbar, card menus, landing.
11. **Bikeshed and Classic designs**, SPEC §25, ADR 0044.

## Stage 2: applying

12. **Design-aware Markdown** (`MARKDOWN_DESIGN_THEME_CSS`, `renderMarkdown(…, { designed })`) through every render path.
13. **Bindings and precedence**: `bindings/{docId}`, `resolveDesign(chosen, folder, template)` returning `{ id, version, reason }`; folder design (`set_folder_design`, `POST /folder-design`).
14. **Restyle**: `restyleDocument()` writes only `_design/*` as a new version through the gates; `update_document design`; the chip; folder restyle loop; Design… dialog; editor controls off; downloads inline `_design/`.

## Stage 3: templates

15. **Template kind**, external-URL refusal, `list_templates` and `GET /templates` (Yours, Shared, Used before, Built in; `q`), `/templates.md`.
16. **Using a template**: `useTemplate()` for content (agents) and the unpublished copy (browser, agents); `AGENTS.md` "Working on a document" part copied; title, description and `og:*` rewritten; lineage and uses.
17. **Gallery and Use panel**, template page actions, Copy it as a template, briefs on the `.md` address, landing quick start, first-run Recent; the first four built-ins; SPEC §26, ADR 0045.

## Stage 4: catalogue and bs-design

18. Catalogue spec document; exemplars; the other 22 templates and 4 designs; fonts; `check-content` bar; `bs-design` skill; real-agent trials.

## Stage 5: video and finish

19. Storyboard, recording on the worktree's stack, cut (unpublished). README screenshots where screens changed.
20. In-depth testing (verify, rules, e2e self-test, smoke, area specs, new specs, WebKit, 320 px), the review package.
