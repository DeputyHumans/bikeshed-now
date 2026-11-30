// SPDX-License-Identifier: Apache-2.0
// Two conventions every agent-facing text states word for word: a page's files beside it, and speaker notes (SPEC §6, §26).

/**
 * How a page carries its pictures, stylesheets, scripts and fonts. Each one
 * in a file of its own is stored once, cached by the reader's browser, sent
 * again only when it changes, and never read by an agent that reads the page;
 * inlined, it is all four the other way round.
 *
 * Stated in full by the agent guide (and so /llms.txt), the bs-publish skill
 * and the developer guide; in short by the MCP tools that publish and the
 * CLI's help. functions/test/conventions.test.js finds it in each.
 */
export const FILES_CONVENTION =
  "Publish a page with its pictures, stylesheets, scripts and fonts as separate files beside it, each referenced by a relative path such as img/chart.png: " +
  "over MCP in files, from a shell as a folder or a .zip. " +
  "Never embed them in the page as data: URIs or base64 unless your person asks for one self-contained file.";

/** The same in one sentence, where room is short: the publishing tools' descriptions and the CLI's help. */
export const FILES_CONVENTION_SHORT =
  "Put a page's pictures, stylesheets, scripts and fonts in files beside it, referenced by relative paths, never embedded as data: URIs or base64 unless your person asks for one self-contained file.";

/**
 * What counts as a speaker note: the deck kit's aside after each slide, and
 * the aside.notes other deck tools put inside one. The viewer hides these
 * when a reader asks and while presenting, and leaves them out of every
 * slide image; app/src/viewer/notes.ts carries the same list, held equal by
 * the test.
 */
export const SPEAKER_NOTES_SELECTOR = ".speaker-notes, aside.notes";

/**
 * How an agent writes speaker notes. Stated in full by the agent guide (and so
 * /llms.txt), the bs-publish and bs-design skills, the design rules, every
 * deck template's AGENTS.md, and the two authoring guides.
 */
export const NOTES_CONVENTION =
  'Speaker notes are an <aside class="speaker-notes"> straight after the slide they belong to, as its sibling rather than inside it, holding plain paragraphs. ' +
  'In Markdown, write the same aside as one block of HTML, <aside class="speaker-notes"><p>…</p></aside>, on lines of its own after the part it belongs to. ' +
  "Bikeshed shows notes under their slide; a reader can hide them from ⋮, and presenting, printing and slide thumbnails always leave them out. " +
  "An aside.notes inside a slide, as decks made elsewhere write them, counts too.";
