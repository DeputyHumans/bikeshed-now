// SPDX-License-Identifier: Apache-2.0
// The conventions every agent-facing text states word for word: a page's files beside it, speaker notes, how a deck is marked up and sized, a portable design system or template and what its own files are for, a template's placeholders, what an update keeps and watching for comments (SPEC §6, §19, §24, §25, §26).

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
  "over MCP in files, with any picture, video or audio you have on disk sent through open_uploads, from a shell as a folder or a .zip. " +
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
 * How an agent marks up and sizes a deck so the viewer finds its slides and
 * turns on its controls. The viewer measures the slides once per load and
 * pages only slides about a window tall, or of one landscape shape spanning
 * the window's width (app/src/viewer/deck.ts, isPaged and isLetterboxed): a
 * slide of fixed size fails both on a screen larger than it, and the deck
 * gets no rail, overview, keys or slide links. Every word that is not on a
 * slide goes in speaker notes, because notes are what a reader can hide and
 * what presenting and print leave out (app/src/viewer/useSpeakerNotes.ts).
 *
 * Stated in full by the agent guide (and so /llms.txt), the bs-publish and
 * bs-design skills, the design rules, every deck template's AGENTS.md, the two
 * authoring guides and the developer guide; in short by the MCP tools that
 * publish. app/src/viewer/deck.test.ts holds the measurement to what it says.
 */
export const SLIDES_CONVENTION =
  'A deck is two or more slides, each a <section class="slide"> with a data-title, most of them headed by an h1, h2 or h3, written into the HTML as siblings of one parent in the order they are shown. ' +
  "Put nothing on the page but the slides and their speaker notes: an introduction, a word to the presenter, sources and any other words that are not on a slide go in the speaker notes of the slide they belong to, the first slide's for what comes before the deck, so that a reader can hide them and presenting and printing to PDF leave them out. " +
  "Bikeshed gives a deck its slide list, All slides, arrow keys and slide links only when its slides fill the reader's window, either each a whole window tall or all one landscape shape, 16:9 say, as wide as the window lets it be: width: min(100%, calc((100vh - 4rem) * 16 / 9)) with aspect-ratio: 16 / 9 does it on a page with 2rem of padding. " +
  "It measures the slides once, as the document opens, so never give a slide a width or height in pixels or a max-width: a 1280 by 720 slide is too small to count on a large screen, and the deck then gets none of them. " +
  "Size what is inside a slide from the slide, never in pixels, so that it keeps its composition at every size: give the slide container-type: size, and set the type, spacing and pictures of the elements inside it in cqh, a hundredth of the slide's height. " +
  "Let the page itself scroll from slide to slide, with no scroll box of the deck's own and no script that builds, hides, scales or moves the slides: scripts stay off until somebody trusts the document.";

/** The same in one sentence: the publishing tools' descriptions. */
export const SLIDES_CONVENTION_SHORT =
  'A deck holds nothing but sibling <section class="slide"> elements, each with a data-title and most with a heading, and their speaker notes, which take every word that is not on a slide, and its slides get Bikeshed\'s slide list and paging only when each fills the window, a whole window tall or 16:9 as wide as the window lets it be, never a fixed size in pixels.';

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
 * What a design system or template may hold beside the files Bikeshed reads,
 * and how an agent that applies it learns what each is for (SPEC §25, §26,
 * ADR 0058). Bikeshed names no folder for references or samples: the item's
 * own AGENTS.md says. A design's poster.html is the one of them it does name,
 * because it is the author's own implementation, which an agent working in the
 * design copies from rather than guesses at (ADR 0060). Stated in full by the bs-design skill, its design-system
 * and template references, the files reference of bs-publish and the developer
 * guide; in short by publish_document, the MCP instructions, a design's brief
 * and the CLI's help.
 */
export const ASSETS_CONVENTION =
  "A design system or template may hold any files, in any folders, beside those Bikeshed reads: reference pictures, sample photographs, icons, data. " +
  "Say in its AGENTS.md, a template's in its making part, what each of them is for and how an agent uses it, one line for a file or a folder of like files, " +
  "because whoever applies it sees only its files and what its AGENTS.md says about them. " +
  "A design system's poster.html is its author's own page made in it: before you make anything in that design, read it and the files it uses, and build with its components, scripts and pictures instead of inventing your own. " +
  "Copy the ones you use beside your page, in a folder named for the design, because a document that wears a design gets only its look. " +
  "In a design you make, keep what its poster uses as files in folders named for what they are, and describe each in its AGENTS.md.";

/** The same in one sentence: publish_document, the MCP instructions, a design's brief and the CLI's help. */
export const ASSETS_CONVENTION_SHORT =
  "A design system or template may hold any files in any folders; its AGENTS.md says what each one Bikeshed does not read itself is for, and a design's poster.html, if it has one, is its author's own page made in it, to read first.";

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
  "The design is the _design/ folder Bikeshed lays into a document it dresses, its stylesheet, fonts and graphics: never write, edit or send it, and change the design only with a restyle. " +
  "No update removes an AGENTS.md; send a new one to change it.";

/** The same in one sentence: update_document and a design's brief. */
export const UPDATE_CONVENTION_SHORT =
  "Every update keeps the files you do not send, the document's AGENTS.md and its _design/ files included; never send _design/, and change a design only with a restyle.";

/**
 * Watching what you published or updated, and answering at once (SPEC §19).
 * Not the CLI's --watch, which republishes a file on every save. Stated
 * in full by the agent guide (and so /llms.txt), the bs-publish and bs-comment
 * skills and the developer guide; in short by the MCP instructions and the
 * tools that publish and update.
 */
export const WATCH_CONVENTION =
  "After you publish or update a document, watch it for comments without asking, until your person tells you to stop, your session ends, or the document can no longer be read. " +
  "Answer every comment a person leaves as soon as it arrives: reply in its thread; if it asks for a change, or the document doesn't answer it clearly, revise the passage it is about too, or say why you will not; resolve what you dealt with, then publish once. " +
  "Watching is get_changes from the cursor you hold, or bikeshed changes with --since and --wait from a shell, run again with the cursor it prints whenever it times out; it is not --watch, which republishes a file on every save. " +
  'Where nothing can wake you, as in a chat app, say "When you\'ve commented, tell me to check", and never say you are watching when you are not.';

/**
 * The same in one sentence: the MCP instructions, publish_document and
 * update_document. It keeps the chat app's way out, because an agent nothing
 * can wake that is told only to watch says it is watching.
 */
export const WATCH_CONVENTION_SHORT =
  'After you publish or update a document, watch it with get_changes until your person says stop, and answer each comment a person leaves as it arrives; where nothing can wake you to check, say "When you\'ve commented, tell me to check" instead of saying you are watching.';
