# Use a design's own components

A document that wears a design gets its look: the stylesheet, the fonts, the logo and the graphics Bikeshed lays in `_design/`. The design's components, with their markup, styles, scripts and pictures, stay with the design. To use one, copy its files into your document or template. The page then carries its own copy, which keeps working when the design changes, is restyled off the page, or goes away.

## Get the design's files

- **From a shell**, all of them at once: `bikeshed get <design> --all --out <folder>` (0.35.0 or later), into a folder outside your page's. Copy from there. Its `_design/` and `exports/` are what Bikeshed writes: never send them.
- **Over MCP alone**, `get_document` with the design's id lists its `files`, each path and size. Read each text file and SVG with `path`. You can look at a PNG, JPEG, GIF or WebP that way but not copy it: say which pictures are missing, and ask your person to add them to the document. Never draw a lookalike.

## Copy a component

1. **Find it.** Read the design's AGENTS.md, then the component sheets its DESIGN.md names with an `@` before the path, then its `poster.html`, which shows them in use.
2. **Take the whole piece**: its markup, its stylesheet, its script, and every file those load or its line in AGENTS.md says it needs. Look for paths in `src`, `srcset`, `href`, `url()` and `data-` attributes, where a script finds its pictures. Leave out the sheet's own `<head>`, and any stylesheet that only lays out the poster.
3. **Put it in one folder named for the design, and keep its paths inside**: `lido/components/navigation/menu.css`, `lido/assets/water.svg`. The stylesheet's own relative addresses then still work, and nothing meets the page's files or another design's menu. Never put it in `_design/`, which Bikeshed replaces at every restyle.
4. **Link it from the page**, after the design's stylesheet:

   ```html
   <link rel="stylesheet" href="_design/design.css">
   <link rel="stylesheet" href="lido/components/navigation/menu.css">
   <script src="lido/components/navigation/menu.js" defer></script>
   ```

   Then point the addresses in the markup, `data-` attributes included, at the folder: `../../assets/feet.svg` becomes `lido/assets/feet.svg`.
5. **Change the words, not the copies.** Put your own content in the markup and keep its class names, ids that its parts point to, and attributes. Rules of the page's own go in the page's styles, so the copied files can be replaced whole.
6. **Read a script before you copy it.** Once a reader trusts the document, it runs as them. Copy one only from a design your person chose, and never one that loads or sends anything. Tell your person which scripts the page carries, that they stay off until a reader trusts the document, and that every new version turns them off again.
7. **Record it** in the document's AGENTS.md, a template's in both parts: the folder, the design's name and the version you copied, which `get_document` gives as `version` and `bikeshed get` prints as it saves; the files themselves do not say. For example: "`lido/` is copied from the Lido design at v3. Replace its files whole; do not edit them."

In a Markdown page, a component is a block of raw HTML on lines of its own, with its `<link>` and `<script>` in the block.

## Check it

- Every address the page and the copied files name is a file you are sending.
- With scripts off, everything is there, readable, and opens and closes. Then with them on.
- Light, dark, the print preview, and a phone's width, before you publish: open the page from its files with the design's own `_design/` folder beside it, taken from the design's files, and leave that folder out of what you send.
- In another design: open the page with a stand-in `_design/design.css` that gives only the shared vocabulary (https://<deployment>/skills/bs-design/references/design-aware.md), with none of this design's own colours. Every ground and its words must still show and still contrast. Where one does not, the design's file has a colour with no fallback: set that colour's property in the page's own styles from the vocabulary, `:root { --color-water: var(--color-band); --color-on-water: var(--color-on-band); }`, but only once the page leaves the design, because it overrides the design's own. Tell your person, so the design can be fixed.

## When the design changes

- **A restyle to another design** leaves the folder where it is, and its components take the new colours, type and corners. Leave them, look at the page, and offer to rebuild those parts with the new design's own components.
- **A new version of the same design** does not reach the copies. When your person wants it: if threads are open, stop and say so, because the restyle waits for them. Otherwise copy the files again, compare your markup with the new sheet's, publish, then restyle, and record the new version.
