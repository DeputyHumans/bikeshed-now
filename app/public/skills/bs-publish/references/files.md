# What an item holds, and how its files travel

Read this before you publish a page with files beside it, a template or a design system, or put assets in one. A document, a template and a design system are each a folder of files: a page or a `DESIGN.md`, and whatever it uses, in any folders you choose.

## Each kind

| | Must have | Bikeshed reads | Bikeshed writes | Reaches other documents |
|---|---|---|---|---|
| Document | One page: `index.html` or `index.md` at the root, or the only page there is | The page and its `AGENTS.md` | A Markdown page's HTML, and `_design/` when it wears a design | Nothing |
| Template | A page, as a document | The page, and its `AGENTS.md` in two parts | As a document does | Every file but its page, `AGENTS.md`, `METHOD.md` and `_design/`, copied into each document made from it. Its `AGENTS.md`'s working part becomes theirs |
| Design system | `DESIGN.md` at the root, with tokens in its front matter | `DESIGN.md` and the component sheets it names with `@`, `VOICE.md`, `AGENTS.md`, `effects.css`, `specimen.json`, `poster.html`, `fonts.css` or `fonts/fonts.css` and the fonts it names, a logo (`logo*` at the root, or in `logo/` or `logos/`), and the graphics `effects.css` names | Its page, `index.html`, plus `_design/` and `exports/` | Its stylesheet, fonts, logo and named graphics, laid into `_design/` of each document that wears it. A graphic or a logo is an SVG, PNG or WebP of at most 200 KB |

Beside those, any kind may hold any other file: pictures, video, audio, captions, PDFs, data, more pages, reference pictures, sample photographs. A page links what it uses by relative path. Anything else is kept with the version, in its download, and readable by path (below). To use a design's component in a document or template, copy its files in, script and pictures included: https://<deployment>/skills/bs-design/references/components.md. Never send what Bikeshed writes: a design system drops any `index.html`, `_design/` or `exports/` you send and writes its own, and a `_design/` sent with a document replaces the design it wears until the next restyle.

A design system or template may hold any files, in any folders, beside those Bikeshed reads: reference pictures, sample photographs, icons, data. Say in its AGENTS.md, a template's in its making part, what each of them is for and how an agent uses it, one line for a file or a folder of like files, because whoever applies it sees only its files and what its AGENTS.md says about them. A design system's `poster.html` is its author's own page made in it: before you make anything in that design, read it and the files it uses, and build with its components, scripts and pictures instead of inventing your own. Copy the ones you use beside your page, in a folder named for the design, because a document that wears a design gets only its look. In a design you make, keep what its poster uses as files in folders named for what they are, and describe each in its AGENTS.md.

```markdown
- references/: photographs of the light and framing this design wants; match them, never put them in a document.
- samples/cover.jpg: the cover picture the template shows; replace it with your person's own, or with [Cover photo].
```

## Sending files

Publish a page with its pictures, stylesheets, scripts and fonts as separate files beside it, each referenced by a relative path such as img/chart.png: over MCP in files, with any picture, video or audio you have on disk sent through open_uploads, from a shell as a folder or a .zip. Never embed them in the page as data: URIs or base64 unless your person asks for one self-contained file.

| Way | Takes |
|---|---|
| `files` on `publish_document` and `update_document` | Text as text: css, js, mjs, json, svg, vtt, txt, csv, md, markdown, html, htm, xml. Binary as base64 without a `data:` prefix: png, jpg, jpeg, gif, webp, avif, ico, woff, woff2, ttf, otf, pdf, audio and video. 10 MB in all, and only for what is small, because you write every character of it |
| `open_uploads`, then `uploads` on either tool | Pictures, video and audio you have on disk, as they are: png, jpg, jpeg, gif, webp, avif, mp4, m4v, webm, mov, ogv, mp3, m4a, aac, wav, ogg, oga, opus, flac. 200 MB each, 20 opened a call, any number named in one publish |
| A folder or a `.zip`, through `bikeshed publish` and `bikeshed update` or the browser | Any type. It leaves out every name starting with a dot (`.env`, `.git/`), `node_modules`, `__MACOSX/` and `Thumbs.db`, and says so |

A version may be 500 MB and 2,000 files, each path at most 256 bytes. A picture, a film or a recording may be 200 MB, and everything else comes to 25 MB in all. One you have on disk goes through `open_uploads`, or in a folder through the CLI: both send it straight to storage, as it is. Through MCP, write a text file in `files` exactly as you would have inlined it: it costs the same.

**Sending pictures and media over MCP.** Never shrink a person's photograph to fit a tool call. From a shell that has the file:

1. Read each file's exact size in bytes, and call `open_uploads` with `files: [{ "path": "img/team.jpg", "size": 4182331 }]`, plus the document's `id` when it already exists. An upload opened for a new document cannot be used on an existing one, or the other way round.
2. Send each file to its `uploadUrl`: `curl --fail -T team.jpg "<uploadUrl>"`. The address is a secret that takes that one file once, so never show or publish it.
3. Name every `upload` in `uploads` on one `publish_document` or `update_document`, with the page if it changed too. However many there are, that is one version.
4. Compare the result's `uploaded`, each file's size and `sha256`, with your own. Nothing needs reading back.

An upload not named within a day is deleted. A document made from a template takes no uploads in the same call: make it, then open them with its id and update it. A design system's logo, fonts and the graphics its `effects.css` names go in `files`, because Bikeshed reads them as it makes the design.

**When the upload address is out of reach.** Some hosts, chat apps above all, let your shell reach only a few addresses, and some give you no shell. Do not fall back to small pictures in base64. Either:

- tell your person which address is blocked, which `open_uploads` names in `ifBlocked`, and that whoever manages your network access may be able to allow it; or
- publish the page with each picture referenced by its file's own name and no folder, `team.jpg` rather than `img/team.jpg`, because a file the document does not have yet lands at its top. Tell them which files are missing, and ask them to drop those files on the open document.

**Why beside, not inline.** Each file is stored once, a reader's browser keeps it, a revision sends only what changed, and an agent that reads the page does not read it. Inline only a few lines, an icon you style with CSS say. Use no external addresses: a file from another site tells it who reads the page, breaks when it moves and is missing from a download. A template that loads anything from another site is refused, and a design system that does cannot dress any document until it is fixed.

**Updating.** Every update keeps what you do not send: send only the files that changed. The rest, and what a folder or a `.zip` replaces, is in https://<deployment>/skills/bs-publish/SKILL.md.

## Reading files back

| You want | Over MCP | From a shell |
|---|---|---|
| A text file | `get_document` with `path`: its text under `file`, in pages | `bikeshed get <id> --file <path>` |
| A picture | `get_document` with `path`: a PNG, JPEG, GIF or WebP of at most 3.75 MB comes back as an image you can look at | `bikeshed get <id> --file <path> --out <file\|dir>` saves it |
| Any other file | `get_document` with `path`: its size and hash | `bikeshed get <id> --file <path> --out <file\|dir>` saves it as stored |
| Every file, such as a whole design system | `get_document` on a design system or template lists its `files`, each path and size; read each by `path` | `bikeshed get <id> --all --out <dir>` (0.35.0 or later) saves each at its own path. Never send a saved `_design/` back |

`--out` names a file, or a folder, where the file keeps its own name. It never replaces a file without `--force`, and `--out -` writes the bytes to stdout. It needs bikeshed-now 0.30.0 or later.
