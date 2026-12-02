# 0052 — A save changes only what was edited

**Status** Accepted · **Spec** §11

## Context

The editor works on the rendered page, so a Markdown document's save arrives as HTML and was turned back into Markdown whole. That conversion normalised everything: `*` bullets became `-`, setext headings ATX, a wrapped paragraph one line, a reference link an inline one, and a file's front matter was lost, because it had been rendered as a rule and a paragraph. A one-word edit to a file kept in a repository therefore rewrote most of its lines. That was acceptable while a document lived only here. It is not once the same file is also read, diffed and merged elsewhere, where a change should be the change somebody made.

The same shape showed in smaller ways. A hard break came back as two trailing spaces or was joined, a table's column alignment was dropped, a footnote label was escaped into a link, a GitHub alert was an ordinary quote, a `#` inside a code fence could name the document, and an HTML page lost the spelling of its doctype, the comments before `<html>` and its final newline.

Two things ruled out the obvious fix. The editor edits the authored markup, not a model with source positions (ADR 0007), so there is no map from an edited node back to a source line. And the whole-file conversion is idempotent and has been the contract (SPEC §11): any new path has to be provably no worse.

## Decision

A browser save of a Markdown document **splices**. The base version's text is split into blocks with their source lines, and the edit is converted to Markdown block by block. The two are aligned, and a block the editor did not change keeps its exact source lines; only the differing blocks are written as the whole-file conversion would write them, and definitions stay at the foot. An untouched page saves the base byte for byte.

The splice is trusted only after a check. Its result is read back and accepted only if it means exactly what today's whole-file save means: a block's lines can mean something else in a new neighbourhood, such as an indented block after a list item, or a reference whose definition left with a deleted block. Otherwise the save is the whole-file save. It is also the whole-file save when the base or the edit is over 1,000,000 characters, when the differing middle is over 25,000,000 pairs of blocks, when the base cannot be read, or when the splice throws. The whole-file save always keeps the base's front matter and writes the base's own line ending. A splice may keep fewer of the author's bytes than it could, but never means anything different.

Front matter is YAML between `---` lines or TOML between `+++` lines, at byte 0 after an optional byte order mark, with a first line that is not blank and every line shaped like front matter (`key: value`, `key = value`, an indented continuation, `- item`, a `#` comment, a `[table]` header), so a document that opens with a rule keeps what follows it. It is never rendered; its `title:` names a new document; the title is never taken from a `#` inside a code fence; the page description skips it. GitHub alerts (`NOTE`, `TIP`, `IMPORTANT`, `WARNING`, `CAUTION`, in any case, alone on the first line of a blockquote) render as `blockquote.markdown-alert` with a title paragraph and are written back as `> [!TYPE]`. A hard break between content is written as a trailing backslash, and one with nothing after it in its block as nothing, so an empty line left by Enter never prints a backslash; one in a heading is a space and one in a table cell stays `<br>`. Table alignment survives, and `[^label]` references and definitions are written unescaped, a `[^…]: …` line never being a link reference definition.

An HTML save keeps the base's prolog, the doctype's spelling and any comments before `<html>`, and its tail after `</html>` when that tail is only whitespace and complete comments, else its trailing whitespace.

The base's text is read through a small cache in each function instance, keyed by document, version and file, and a failed read falls back to the whole-file save. `RENDERER_VERSION` becomes `markdown-it@14.3.3+bikeshed-2`, because alerts and front matter change rendered bytes; versions already stored are not re-rendered, as for every renderer change.

## Consequences

- An edit to a document that lives in a repository produces a diff of what the person changed, and front matter survives, which is the precondition for syncing such a document at all.
- A list is one block, so editing one item rewrites that list. A raw HTML block such as `<details>` that holds Markdown is split into blocks differently by the source and by the edit, so it is rewritten on its first save, and kept after that.
- The check costs a second read of the result. A one-word edit takes about 150 ms at 200 KB and about 1.3 s near a million characters; above that the save is the whole-file one, and cheap.
- Every Markdown document's next save mints a new version because the renderer version changed, as any renderer bump does (`docs/operations/overview.md` says how to plan one).
- A fallback is silent to the person saving. They get today's behaviour, with front matter and line endings kept, and nothing says the splice declined.
- A second Markdown path exists. The whole-file conversion has to stay correct and idempotent forever, because the splice's acceptance test is defined against it.

## What would change this

If the check declines a meaningful share of real saves, so that people in practice still see their files rewritten, the splice is not earning its cost. Measure the share of saves that fall back, outside the size limits; if more than about one in five do, revisit, in favour of an editor that keeps source maps from the authored text to the DOM (reopening ADR 0007) rather than recovering them by alignment afterwards.
