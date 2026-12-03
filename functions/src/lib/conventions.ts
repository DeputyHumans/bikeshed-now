// SPDX-License-Identifier: Apache-2.0
// The conventions every agent-facing text states word for word: a page's files beside it, speaker notes, a portable design system or template, a template's placeholders, what an update keeps and watching for comments (SPEC §6, §19, §24, §25, §26).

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

/**
 * A design system or a template is applied elsewhere: on another deployment,
 * by another agent, from a terminal, a chat or a script, with tools and access
 * nobody can know when it is made. So it carries no dependence on where it was
 * made. Stated in full by the agent guide (and so /llms.txt), the bs-design
 * skill, the design rules and the template authoring guide; in short by the MCP
 * tools that publish and a design's brief.
 */
export const PORTABLE_CONVENTION =
  "A design system or template is applied on other hosts, by other agents, with tools you will never see, so it must work anywhere with nothing but its own files. " +
  "Never make it depend on, or tell an agent to use, a particular tool, command, script, file path, plugin, connector, model or account, of the machine you make it on or of any other, " +
  "and never assume whoever applies or uses it has the tools or access you had. " +
  "Say what to do and what to check, not which tool does it, and ship everything it needs, its fonts, graphics and stylesheets included, as its own files.";

/** The same in one sentence: the publishing tools' descriptions and a design's brief. */
export const PORTABLE_CONVENTION_SHORT =
  "A design system or template must work on any host with nothing but its own files: never make it depend on, or tell an agent to use, a particular tool, command, path or account, and never assume whoever uses it has the tools or access you had.";

/**
 * How a template marks what its user fills in. Angle brackets are a tag to
 * Markdown and HTML: <client> hides its word, and the browser's editor closes
 * the tag on the next save. Stated in full where PORTABLE_CONVENTION is; in
 * short by publish_document's kind.
 */
export const PLACEHOLDER_CONVENTION =
  "Write a template's placeholders in square brackets, such as [client], [date] or [Your logo], in its page and in its AGENTS.md alike, and never in angle brackets: " +
  "Markdown and HTML read <client> as a tag, so the word does not show, and an edit in the browser adds a closing tag after it.";

/** The same in one sentence: publish_document's kind. */
export const PLACEHOLDER_CONVENTION_SHORT =
  "Write placeholders in square brackets, such as [client] or [date], never in angle brackets, which Markdown and HTML read as tags.";

/**
 * What an update keeps (SPEC §24, §25, §26). An agent that cannot tell sends
 * _design/ back with every folder, which pins whatever copy it holds over a
 * later restyle. Stated in full by the agent guide (and so /llms.txt), the
 * bs-publish skill and the developer guide; in short by update_document and a
 * design's brief.
 */
export const UPDATE_CONVENTION =
  "Every update keeps what you do not send, so send only what changed: a page replaces the page, and files replace or add the files at their paths. " +
  "A folder or a .zip replaces every other file, but keeps the document's AGENTS.md and its design when it holds none of them. " +
  "The design is the _design/ folder Bikeshed lays into a document it dresses, its stylesheet, fonts and graphics: never write, edit or send it, because only a restyle changes it. " +
  "No update removes an AGENTS.md; send a new one to change it.";

/** The same in one sentence: update_document and a design's brief. */
export const UPDATE_CONVENTION_SHORT =
  "Every update keeps the files you do not send, the document's AGENTS.md and its _design/ files included; never send _design/, which only a restyle changes.";

/**
 * Watching what you published or updated, and answering at once (SPEC §19).
 * Not the CLI's --watch, which republishes a file on every save. Stated
 * in full by the agent guide (and so /llms.txt), the bs-publish and bs-comment
 * skills and the developer guide; in short by the MCP instructions and the
 * tools that publish and update.
 */
export const WATCH_CONVENTION =
  "After you publish or update a document, watch it for comments without asking, until your person tells you to stop, your session ends, or the document can no longer be read. " +
  "Answer every comment a person leaves as soon as it arrives: reply in its thread, revise the passage it is about or say why you will not, resolve what you dealt with, then publish once. " +
  "Watching is get_changes from the cursor you hold, or bikeshed changes with --since and --wait from a shell, run again with the cursor it prints whenever it times out; it is not --watch, which republishes a file on every save. " +
  'Where nothing can wake you, as in a chat app, say "When you\'ve commented, tell me to check", and never say you are watching when you are not.';

/** The same in one sentence: the MCP instructions, publish_document and update_document. */
export const WATCH_CONVENTION_SHORT =
  "After you publish or update a document, watch it with get_changes until your person says stop, and answer each comment a person leaves as it arrives.";
