# What Markdown renders, and what it does not

Read this before you publish Markdown: what Bikeshed renders, what it reads but never shows, what readers see exactly as you typed it, and what to write instead.

The renderer is markdown-it 14.3.3 (CommonMark) with tables, strikethrough, task lists and GitHub alerts. Nothing else is added. It runs on the server and makes one self-contained HTML page with sections, a print stylesheet and no external requests. Markdown is read as UTF-8.

**Renders:** headings (each one opens a `<section>` with an id, which is what comments anchor to), tables, `~~strikethrough~~`, `- [x]` task lists as disabled checkboxes, fenced code as plain monospace with no syntax colouring, links, `<https://…>` autolinks, images, a blockquote that opens with `[!NOTE]`, `[!TIP]`, `[!IMPORTANT]`, `[!WARNING]` or `[!CAUTION]` on a line of its own as a callout, and raw HTML, including `<svg>`, `<details>`, `<video>` and `<script>`. A script runs only once somebody trusts the document, as in HTML.

**Read, never shown:** YAML front matter between `---` lines, or TOML between `+++` lines, at the very top of the file. Its `title:` names a new document, and an edit in the app keeps it as written. Only a block of `key: value` lines counts, so a file that opens with a horizontal rule shows that rule.

**Shows as typed, unrendered:**

| You write | Readers see | Instead |
|---|---|---|
| A `mermaid`, PlantUML or other diagram fence | The diagram's source in a code block | Render it to SVG and paste the `<svg>` in |
| `$…$` or `$$…$$` math | The dollar signs and the TeX | An SVG or image of the formula, or plain text |
| Footnotes `[^1]` | `[^1]`, and the note as a paragraph | A numbered list under a "Notes" heading |
| `==highlight==`, `H~2~O`, `x^2^`, `:emoji:` | The characters as typed | `<mark>`, `<sub>`, `<sup>`, the emoji itself |
| A definition list | One paragraph | A table, or bold terms |
| A bare URL | Unlinked text | `<https://…>` or `[text](url)` |
| A single newline | One continuous line | Two trailing spaces, or `\` |
| `![](data:image/svg+xml,…)` | The Markdown as typed: of `data:` pictures, only PNG, JPEG, GIF and WebP render | The SVG as a file beside the page, `![](img/diagram.svg)`, or the `<svg>` pasted in |

## Raw HTML

A block of raw HTML ends at the first blank line, and what follows is read as Markdown again; only `<script>`, `<style>` and `<pre>` run to their closing tag. So put a pasted `<svg>` inside a `<div>`, with no blank line anywhere in it, or it breaks into paragraphs.

Speaker notes and video go in the same way, each on lines of its own: `<aside class="speaker-notes"><p>…</p></aside>` after the part it belongs to, and `<video controls src="clip.mp4"></video>` with the film as a file beside the page.

## How it looks

The page has a light theme and a print stylesheet. It has no dark mode and no generated table of contents, unless it wears a design system: then it takes the design's look, its dark scheme included, and prints in the design's type.
