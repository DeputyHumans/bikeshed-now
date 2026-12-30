// SPDX-License-Identifier: Apache-2.0
// Every text an agent reads states how a page carries its files, how speaker notes are written, how a deck is marked up and sized, that a design system or template is portable, how a template writes its placeholders, what an update keeps and that an agent watches what it publishes, word for word (SPEC §6, §19, §24, §25, §26).

const test = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync, readdirSync, existsSync, statSync } = require("node:fs");
const { join, relative } = require("node:path");
const { execFileSync } = require("node:child_process");

const { ASSETS_CONVENTION, ASSETS_CONVENTION_SHORT, FILES_CONVENTION, FILES_CONVENTION_SHORT, NOTES_CONVENTION, PLACEHOLDER_CONVENTION, PLACEHOLDER_CONVENTION_SHORT, PORTABLE_CONVENTION, PORTABLE_CONVENTION_SHORT, SLIDES_CONVENTION, SLIDES_CONVENTION_SHORT, SPEAKER_NOTES_SELECTOR, UPDATE_CONVENTION, UPDATE_CONVENTION_SHORT, WATCH_CONVENTION, WATCH_CONVENTION_SHORT } = require("../lib/lib/conventions.js");
const { designBrief } = require("../lib/lib/brief.js");
const { TOOLS } = require("../lib/mcp/tools.js");
const { INSTRUCTIONS } = require("../lib/mcp/server.js");

const ROOT = join(__dirname, "..", "..");
const read = (rel) => readFileSync(join(ROOT, rel), "utf8");
/** Markdown's emphasis and code marks, and line breaks, are not words. */
const plain = (text) => text.replace(/\*\*|`/g, "").replace(/\s+/g, " ");
/** An HTML page's words: its tags dropped and its entities read. */
const words = (html) =>
  plain(
    html
      .replace(/<[^>]+>/g, "")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"')
      .replace(/&#39;|&rsquo;|&#8217;/g, "'")
      .replace(/&hellip;/g, "…")
      .replace(/&amp;/g, "&"),
  );
const says = (text, paragraph) => plain(text).includes(plain(paragraph));

/**
 * The developer guide links the skill that states a convention instead of
 * repeating it to people: the link is there, and what it opens says it.
 */
function linkedFromDevelopers(skill, paragraph) {
  assert.ok(read("content/docs-developers/bundle/index.html").includes(`href="/skills/${skill}"`), `the developer guide does not link /skills/${skill}`);
  assert.ok(says(read(`app/public/skills/${skill}`), paragraph), `/skills/${skill}, which the developer guide links, does not state the convention`);
}

/** Every file under a folder, as paths from the repository's root. */
function walk(rel) {
  const out = [];
  for (const name of readdirSync(join(ROOT, rel))) {
    const path = join(rel, name);
    if (statSync(join(ROOT, path)).isDirectory()) out.push(...walk(path));
    else out.push(path);
  }
  return out;
}

/**
 * Where each convention is stated in full. The agent guide is an index and the
 * publishing skill a short one: each states the deck rule and the portable and
 * placeholder rules in one sentence and gives the address of the full form
 * (ADR 0056), which the tests below hold them to.
 */
const NOTES_IN = [
  "claude-plugin/skills/bs-publish/references/decks.md",
  "app/public/skills/bs-publish/references/decks.md",
  "claude-plugin/skills/bs-design/references/templates.md",
  "app/public/skills/bs-design/references/templates.md",
  "claude-plugin/skills/bs-design/references/design-rules.md",
  "app/public/skills/bs-design/references/design-rules.md",
  "docs/development/authoring-templates.md",
];
const PORTABLE_IN = [
  "claude-plugin/skills/bs-design/SKILL.md",
  "app/public/skills/bs-design/SKILL.md",
  "claude-plugin/skills/bs-design/references/design-rules.md",
  "app/public/skills/bs-design/references/design-rules.md",
  "docs/development/authoring-templates.md",
];
const FILES_IN = [
  "docs/agents/agent-guide.md",
  "app/public/llms.txt",
  "claude-plugin/skills/bs-publish/SKILL.md",
  "app/public/skills/bs-publish/SKILL.md",
  "claude-plugin/skills/bs-publish/references/files.md",
  "app/public/skills/bs-publish/references/files.md",
];
/** Where an agent learns that a design system's or template's own files are its author's, described in its AGENTS.md (ADR 0058). */
const ASSETS_IN = [
  "claude-plugin/skills/bs-publish/references/files.md",
  "app/public/skills/bs-publish/references/files.md",
  "claude-plugin/skills/bs-design/SKILL.md",
  "app/public/skills/bs-design/SKILL.md",
  "claude-plugin/skills/bs-design/references/design-system.md",
  "app/public/skills/bs-design/references/design-system.md",
  "claude-plugin/skills/bs-design/references/templates.md",
  "app/public/skills/bs-design/references/templates.md",
];

test("each convention is one paragraph, and the short form says the files rule in one sentence", () => {
  assert.match(NOTES_CONVENTION, /^Speaker notes are an <aside class="speaker-notes">/);
  assert.match(FILES_CONVENTION, /^Publish a page with its pictures/);
  assert.equal(FILES_CONVENTION_SHORT.split(". ").length, 1, "one sentence");
  for (const p of [NOTES_CONVENTION, FILES_CONVENTION, FILES_CONVENTION_SHORT]) assert.doesNotMatch(p, /`|\*\*/, "plain words, so every surface can carry them");
});

test("every agent-facing text states how speaker notes are written, word for word", () => {
  for (const rel of NOTES_IN) assert.ok(says(read(rel), NOTES_CONVENTION), `${rel} does not state the speaker notes convention`);
  linkedFromDevelopers("bs-publish/references/decks.md", NOTES_CONVENTION);
  // Negative control: a text that never mentions notes is found wanting.
  assert.equal(says(read("claude-plugin/skills/bs-comment/SKILL.md"), NOTES_CONVENTION), false);
});

test("every template whose page carries speaker notes says how they are written in its AGENTS.md", () => {
  const withNotes = walk("content/templates").filter((p) => /\/bundle\/[^/]+\.html$/.test(p) && read(p).includes('class="speaker-notes"'));
  assert.ok(withNotes.length >= 20, `${withNotes.length} templates carry notes`);
  for (const page of withNotes) {
    const agents = join(page, "..", "AGENTS.md");
    assert.ok(existsSync(join(ROOT, agents)), `${relative(ROOT, join(ROOT, agents))} is missing`);
    assert.ok(says(read(agents), NOTES_CONVENTION), `${agents} does not state the speaker notes convention`);
  }
});

const SLIDES_IN = [...NOTES_IN, "docs/development/authoring-bundles.md"];
/** The texts that state a convention in one sentence and send an agent to its full form. */
const INDEX = ["docs/agents/agent-guide.md", "app/public/llms.txt"];
const PUBLISH_SKILL = ["claude-plugin/skills/bs-publish/SKILL.md", "app/public/skills/bs-publish/SKILL.md"];

/** A template's page is a deck when an element in it carries the class token `slide`. */
const isDeckPage = (html) => /\bclass="(?:[^"]*\s)?slide(?:\s[^"]*)?"/.test(html);
const deckPages = () => walk("content/templates").filter((p) => /\/bundle\/[^/]+\.html$/.test(p) && isDeckPage(read(p)));

const VOID = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"]);
/** The elements of a page's body as a tree, enough to say what sits where: a tag walker, not a parser. */
function bodyTree(html) {
  const body = /<body[^>]*>([\s\S]*)<\/body>/i.exec(html)[1].replace(/<!--[\s\S]*?-->/g, "").replace(/<(script|style)[\s\S]*?<\/\1>/gi, "");
  const root = { name: "body", attrs: "", children: [] };
  const stack = [root];
  for (const m of body.matchAll(/<(\/?)([a-zA-Z][\w-]*)([^>]*)>|([^<]+)/g)) {
    const top = stack[stack.length - 1];
    if (m[4] !== undefined) {
      if (m[4].trim()) top.children.push({ text: m[4].trim() });
    } else if (m[1]) {
      const at = stack.map((e) => e.name).lastIndexOf(m[2].toLowerCase());
      if (at > 0) stack.length = at;
    } else {
      const el = { name: m[2].toLowerCase(), attrs: m[3], children: [] };
      top.children.push(el);
      if (!VOID.has(el.name) && !m[3].trim().endsWith("/")) stack.push(el);
    }
  }
  return root;
}
const classes = (el) => (/\bclass="([^"]*)"/.exec(el.attrs ?? "")?.[1] ?? "").split(/\s+/);
const has = (el, pred) => el.children?.some((c) => pred(c) || has(c, pred));

test("the deck rule is one paragraph, and the short form says it in one sentence", () => {
  assert.match(SLIDES_CONVENTION, /^A deck is two or more slides, each a <section class="slide">/);
  assert.equal(SLIDES_CONVENTION_SHORT.split(". ").length, 1, "one sentence");
  for (const p of [SLIDES_CONVENTION, SLIDES_CONVENTION_SHORT]) assert.doesNotMatch(p, /`|\*\*/, "plain words, so every surface can carry them");
});

test("every agent-facing text states how a deck is marked up and sized, word for word", () => {
  for (const rel of SLIDES_IN) assert.ok(says(read(rel), SLIDES_CONVENTION), `${rel} does not state the deck rule`);
  linkedFromDevelopers("bs-publish/references/decks.md", SLIDES_CONVENTION);
  // Negative control: a text about comments never states it.
  assert.equal(says(read("claude-plugin/skills/bs-comment/SKILL.md"), SLIDES_CONVENTION), false);
});

test("every template whose page is a deck states the deck rule in its AGENTS.md", () => {
  const decks = deckPages();
  assert.ok(decks.length >= 21, `${decks.length} deck templates`);
  for (const page of decks) {
    const agents = relative(ROOT, join(ROOT, page, "..", "AGENTS.md"));
    assert.ok(existsSync(join(ROOT, agents)), `${agents} is missing`);
    assert.ok(says(read(agents), SLIDES_CONVENTION), `${agents} does not state the deck rule`);
  }
});

test("every built-in deck keeps the rule it states: nothing but its slides and their speaker notes, each slide titled and most headed", () => {
  for (const page of deckPages()) {
    const body = bodyTree(read(page));
    // Down from the body, one element at a time, to the parent of the slides.
    let parent = body;
    for (;;) {
      assert.deepEqual(parent.children.filter((c) => c.text).map((c) => c.text), [], `${page}: words outside the slides in <${parent.name}>`);
      if (parent.children.some((c) => classes(c).includes("slide"))) break;
      assert.equal(parent.children.length, 1, `${page}: <${parent.name}> holds more than the deck`);
      parent = parent.children[0];
    }
    let slides = 0;
    let headed = 0;
    for (const el of parent.children) {
      const kind = classes(el).includes("slide") ? "slide" : el.name === "aside" && classes(el).includes("speaker-notes") ? "notes" : null;
      assert.ok(kind, `${page}: <${el.name} ${el.attrs.trim()}> sits beside the slides; only slides and their speaker notes may`);
      if (kind !== "slide") continue;
      slides += 1;
      assert.match(el.attrs, /\bdata-title="[^"]+"/, `${page}: a slide without a data-title: <${el.name} ${el.attrs.trim()}>`);
      if (has(el, (c) => /^h[1-3]$/.test(c.name ?? ""))) headed += 1;
    }
    assert.ok(slides >= 2, `${page}: ${slides} slides`);
    // The viewer reads a run of .slide as a deck only when at least half carry a heading (app/src/viewer/deck.ts).
    assert.ok(headed * 2 > slides, `${page}: ${headed} of ${slides} slides have a heading`);
  }
});

test("the tools that publish say the deck rule in one sentence", () => {
  for (const name of ["publish_document", "update_document"]) {
    assert.ok(TOOLS.find((t) => t.name === name).description.includes(SLIDES_CONVENTION_SHORT), `${name}'s description`);
  }
  // Negative control: a tool that publishes nothing does not need it.
  assert.equal(TOOLS.find((t) => t.name === "list_documents").description.includes(SLIDES_CONVENTION_SHORT), false);
});

test("the guide and the publishing skill state the deck rule in one sentence and give the address of the rest", () => {
  for (const rel of [...INDEX, ...PUBLISH_SKILL]) {
    assert.ok(says(read(rel), SLIDES_CONVENTION_SHORT), `${rel} does not state the deck rule in one sentence`);
    assert.match(read(rel), /\/skills\/bs-publish\/references\/decks\.md/, `${rel} does not give the address of the deck rule in full`);
  }
  // Negative control: a skill about comments says neither.
  assert.equal(says(read("claude-plugin/skills/bs-comment/SKILL.md"), SLIDES_CONVENTION_SHORT), false);
});

test("no text promises that artboards always page like slides", () => {
  // At their exact size they seldom fill the window, and the viewer pages only what does.
  const promises = [/Two or more page (?:in the viewer )?(?:like|as) slides/, /pages through two or more as slides/, /two or more pages through them like slides/, /so they page and show in the rail like slides/];
  for (const rel of [...SLIDES_IN, ...INDEX, ...PUBLISH_SKILL, "content/docs-developers/bundle/index.html", "content/docs-present/bundle/index.html", "content/docs/bundle/index.html", "docs/architecture/spec.md"]) {
    const text = rel.endsWith(".html") ? words(read(rel)) : plain(read(rel));
    for (const re of promises) assert.doesNotMatch(text, re, `${rel} still promises artboards page like slides`);
  }
});

test("the agent guide, its served copy and the publishing skill state how a page carries its files, word for word", () => {
  for (const rel of FILES_IN) assert.ok(says(read(rel), FILES_CONVENTION), `${rel} does not state the files convention`);
  linkedFromDevelopers("bs-publish/references/files.md", FILES_CONVENTION);
  // And nothing there still blesses an inlined picture.
  for (const rel of FILES_IN) assert.doesNotMatch(plain(read(rel)), /data: URI still works/, `${rel} still says a data: URI works`);
});

test("the tools that publish, and the command line's help, say it in one sentence", () => {
  for (const name of ["publish_document", "update_document"]) {
    const tool = TOOLS.find((t) => t.name === name);
    assert.ok(tool.description.includes(FILES_CONVENTION_SHORT), `${name}'s description`);
  }
  const help = execFileSync(process.execPath, [join(ROOT, "cli", "src", "index.mjs"), "--help"], { encoding: "utf8" });
  assert.ok(plain(help).includes(plain(FILES_CONVENTION_SHORT)), "bikeshed --help");
  // Negative control: a tool that publishes nothing does not need it.
  assert.equal(TOOLS.find((t) => t.name === "list_documents").description.includes(FILES_CONVENTION_SHORT), false);
});

test("every text an agent makes a design system or template by says its own files are described in its AGENTS.md, word for word, and every other channel says it in one sentence", () => {
  assert.equal(ASSETS_CONVENTION_SHORT.split(". ").length, 1, "one sentence");
  for (const p of [ASSETS_CONVENTION, ASSETS_CONVENTION_SHORT]) assert.doesNotMatch(p, /`|\*\*/, "plain words, so every surface can carry them");
  for (const rel of ASSETS_IN) assert.ok(says(read(rel), ASSETS_CONVENTION), `${rel} does not say what a design system's or template's own files are for`);
  linkedFromDevelopers("bs-design/SKILL.md", ASSETS_CONVENTION);
  const publish = TOOLS.find((t) => t.name === "publish_document");
  assert.ok(publish.description.includes(ASSETS_CONVENTION_SHORT), "publish_document");
  assert.equal(JSON.stringify(publish).split(ASSETS_CONVENTION_SHORT).length - 1, 1, "publish_document says it once");
  assert.ok(INSTRUCTIONS.includes(ASSETS_CONVENTION_SHORT), "the instructions a connection gives");
  assert.ok(designBrief({ origin: "https://example.com", id: "acme", title: "Acme", description: null }).includes(ASSETS_CONVENTION_SHORT), "a design's brief");
  const help = execFileSync(process.execPath, [join(ROOT, "cli", "src", "index.mjs"), "--help"], { encoding: "utf8" });
  assert.ok(plain(help).includes(plain(ASSETS_CONVENTION_SHORT)), "bikeshed --help");
  for (const rel of INDEX) assert.ok(says(read(rel), ASSETS_CONVENTION_SHORT), `${rel} does not say it`);
  // Negative controls: a skill about comments, and a tool that publishes nothing.
  assert.equal(says(read("claude-plugin/skills/bs-comment/SKILL.md"), ASSETS_CONVENTION), false);
  assert.equal(TOOLS.find((t) => t.name === "list_documents").description.includes(ASSETS_CONVENTION_SHORT), false);
});

test("the app hides and leaves out the same speaker notes the convention names", () => {
  const source = read("app/src/viewer/notes.ts");
  const m = /export const SPEAKER_NOTES_SELECTOR = "([^"]+)";/.exec(source);
  assert.ok(m, "app/src/viewer/notes.ts exports SPEAKER_NOTES_SELECTOR as one literal");
  assert.equal(m[1], SPEAKER_NOTES_SELECTOR);
});

test("every text an agent makes a design system or template by says it must be portable, word for word, and the tools say it in one sentence", () => {
  assert.equal(PORTABLE_CONVENTION_SHORT.split(". ").length, 1, "one sentence");
  for (const p of [PORTABLE_CONVENTION, PORTABLE_CONVENTION_SHORT]) assert.doesNotMatch(p, /`|\*\*/, "plain words, so every surface can carry them");
  for (const rel of PORTABLE_IN) assert.ok(says(read(rel), PORTABLE_CONVENTION), `${rel} does not say a design system or template is portable`);
  for (const name of ["publish_document", "update_document"]) {
    assert.ok(TOOLS.find((t) => t.name === name).description.includes(PORTABLE_CONVENTION_SHORT), `${name}'s description`);
  }
  assert.ok(designBrief({ origin: "https://example.com", id: "acme", title: "Acme", description: null }).includes(PORTABLE_CONVENTION_SHORT), "a design's brief");
  // The guide, an index, says it in one sentence, and the placeholder rule too.
  for (const rel of INDEX) {
    assert.ok(says(read(rel), PORTABLE_CONVENTION_SHORT), `${rel} does not say a design system or template is portable`);
    assert.ok(says(read(rel), PLACEHOLDER_CONVENTION_SHORT), `${rel} does not say how a template writes its placeholders`);
  }
  // Negative control: a skill about comments has no business saying it.
  assert.equal(says(read("claude-plugin/skills/bs-comment/SKILL.md"), PORTABLE_CONVENTION), false);
  assert.equal(says(read("claude-plugin/skills/bs-comment/SKILL.md"), PORTABLE_CONVENTION_SHORT), false);
});

test("no built-in design system or template tells an agent which tool to use, or names a path or address of the machine it was made on", () => {
  // Their pages are made-up content and may name anything; what an agent follows is their AGENTS.md, METHOD.md, DESIGN.md and VOICE.md.
  const files = [...walk("content/designs"), ...walk("content/templates")].filter((p) => /\/bundle\/(AGENTS|METHOD|DESIGN|VOICE)\.md$/.test(p));
  assert.ok(files.length >= 150, `${files.length} files`);
  const tools = TOOLS.map((t) => t.name);
  const host = /(?:\/Users\/|\/home\/|\/private\/tmp\/|[A-Z]:\\|file:\/\/|localhost|127\.0\.0\.1|~\/|\bnpx\b|\bnpm (?:i|install|run)\b|\bbikeshed (?:publish|update|get|templates|restyle|login)\b)/;
  for (const rel of files) {
    const text = read(rel);
    const named = tools.filter((t) => new RegExp(`\\b${t}\\b`).test(text));
    assert.deepEqual(named, [], `${rel} tells an agent to use ${named.join(", ")}`);
    assert.doesNotMatch(text, host, `${rel} names a command, path or address of a machine`);
  }
});

test("every text an agent makes a template by says to write its placeholders in square brackets, word for word, and publish_document's kind says it in one sentence", () => {
  assert.equal(PLACEHOLDER_CONVENTION_SHORT.split(". ").length, 1, "one sentence");
  for (const p of [PLACEHOLDER_CONVENTION, PLACEHOLDER_CONVENTION_SHORT]) assert.doesNotMatch(p, /`|\*\*/, "plain words, so every surface can carry them");
  for (const rel of PORTABLE_IN) assert.ok(says(read(rel), PLACEHOLDER_CONVENTION), `${rel} does not say how a template writes its placeholders`);
  assert.ok(TOOLS.find((t) => t.name === "publish_document").inputSchema.properties.kind.description.includes(PLACEHOLDER_CONVENTION_SHORT), "publish_document's kind");
  // Negative control: a skill about sharing has no business saying it.
  assert.equal(says(read("claude-plugin/skills/bs-share/SKILL.md"), PLACEHOLDER_CONVENTION), false);
});

/** Every element name HTML and SVG define that a built-in's Markdown may carry as raw HTML. */
const HTML_ELEMENTS = new Set(
  ("a abbr address article aside audio b bdi bdo blockquote br button caption cite code col colgroup data dd del details dfn div dl dt em figcaption figure footer " +
    "h1 h2 h3 h4 h5 h6 header hr i img ins kbd label li main mark nav ol p picture pre q s samp section small source span strong sub summary sup table tbody td tfoot th thead time tr u ul var video wbr " +
    "svg g path circle rect line polyline polygon ellipse text tspan defs use symbol title desc").split(" "),
);

test("no built-in's Markdown writes a placeholder in angle brackets", () => {
  // Outside code, <client> is a tag the renderer keeps and the browser hides, and the editor closes on the next save.
  const files = [...walk("content/designs"), ...walk("content/templates")].filter((p) => /\/bundle\/.+\.md$/.test(p));
  assert.ok(files.length >= 150, `${files.length} files`);
  const found = [];
  for (const rel of files) {
    const text = read(rel)
      .replace(/```[\s\S]*?```/g, "")
      .replace(/`[^`\n]*`/g, "")
      .replace(/<!--[\s\S]*?-->/g, "");
    for (const m of text.matchAll(/<\/?([A-Za-z][\w-]*)([^<>]*)>/g)) {
      const name = m[1];
      if (name === "making-a-document" || name === "working-on-the-document") continue;
      if (/[@:]/.test(m[0])) continue; // an autolink, <someone@example.com> or <https://…>
      if (HTML_ELEMENTS.has(name) && name === name.toLowerCase()) continue;
      found.push(`${rel}: ${m[0]}`);
    }
  }
  assert.deepEqual(found, []);
});

const UPDATE_IN = ["docs/agents/agent-guide.md", "app/public/llms.txt", "claude-plugin/skills/bs-publish/SKILL.md", "app/public/skills/bs-publish/SKILL.md"];
const WATCH_IN = ["docs/agents/agent-guide.md", "app/public/llms.txt", "claude-plugin/skills/bs-comment/SKILL.md", "app/public/skills/bs-comment/SKILL.md"];

test("every text an agent publishes by says what an update keeps, word for word, and update_document and a design's brief say it in one sentence", () => {
  assert.equal(UPDATE_CONVENTION_SHORT.split(". ").length, 1, "one sentence");
  for (const p of [UPDATE_CONVENTION, UPDATE_CONVENTION_SHORT]) assert.doesNotMatch(p, /`|\*\*/, "plain words, so every surface can carry them");
  for (const rel of UPDATE_IN) assert.ok(says(read(rel), UPDATE_CONVENTION), `${rel} does not say what an update keeps`);
  linkedFromDevelopers("bs-publish/SKILL.md", UPDATE_CONVENTION);
  assert.ok(TOOLS.find((t) => t.name === "update_document").description.includes(UPDATE_CONVENTION_SHORT), "update_document's description");
  assert.ok(designBrief({ origin: "https://example.com", id: "acme", title: "Acme", description: null }).includes(UPDATE_CONVENTION_SHORT), "a design's brief");
  // Negative control: a skill about sharing has no business saying it.
  assert.equal(says(read("claude-plugin/skills/bs-share/SKILL.md"), UPDATE_CONVENTION), false);
});

test("every text an agent publishes or answers comments by says to watch what it publishes or updates, word for word, and the connection and the tools that publish say it in one sentence", () => {
  assert.equal(WATCH_CONVENTION_SHORT.split(". ").length, 1, "one sentence");
  // Its short form keeps the chat app's way out: told only to watch, an agent nothing can wake says it is watching.
  for (const p of [WATCH_CONVENTION, WATCH_CONVENTION_SHORT]) assert.ok(p.includes("When you've commented, tell me to check"), "the chat app's way out");
  for (const p of [WATCH_CONVENTION, WATCH_CONVENTION_SHORT]) assert.doesNotMatch(p, /`|\*\*/, "plain words, so every surface can carry them");
  assert.doesNotMatch(WATCH_CONVENTION, /an hour/, "watching stops when the person says so or the session ends, never on a timer");
  for (const rel of WATCH_IN) assert.ok(says(read(rel), WATCH_CONVENTION), `${rel} does not say to watch`);
  // The publishing skill says it in one sentence and sends an agent to bs-comment, which has the loop.
  for (const rel of PUBLISH_SKILL) assert.ok(says(read(rel), WATCH_CONVENTION_SHORT), `${rel} does not say to watch`);
  linkedFromDevelopers("bs-comment/SKILL.md", WATCH_CONVENTION);
  assert.ok(INSTRUCTIONS.includes(WATCH_CONVENTION_SHORT), "the instructions a connection gives, which may be all an agent reads");
  for (const name of ["publish_document", "update_document"]) {
    assert.ok(TOOLS.find((t) => t.name === name).description.includes(WATCH_CONVENTION_SHORT), `${name}'s description`);
  }
  // When an answer belongs in the document too, which "answer each comment" alone leaves to a guess (ADR 0065).
  for (const text of [WATCH_CONVENTION, INSTRUCTIONS]) assert.match(text, /if it asks for a change, or the document doesn't answer it clearly, revise the passage/i);
  // Negative controls: a skill about sharing, and a tool that publishes nothing.
  assert.equal(says(read("claude-plugin/skills/bs-share/SKILL.md"), WATCH_CONVENTION), false);
  assert.equal(TOOLS.find((t) => t.name === "list_documents").description.includes(WATCH_CONVENTION_SHORT), false);
});

/** Every text an agent or author is given about designs, templates and their files. */
const DESIGN_TEXTS = [...ASSETS_IN, ...["components", "design-aware", "design-rules"].flatMap((n) => [`claude-plugin/skills/bs-design/references/${n}.md`, `app/public/skills/bs-design/references/${n}.md`]), "docs/agents/agent-guide.md", "docs/development/authoring-templates.md"];
/** `get <id> --out <folder>` with nothing said about which file saves the page alone, never a design's files (SPEC §19). */
const halfFetches = (text) => [...text.matchAll(/bikeshed get [^`\n]*--out <(?:folder|dir)>/g)].map(([c]) => c).filter((c) => !/--all|--file|--source/.test(c));
/** What said a template runs nothing, before ADR 0064. */
const BANS = /no scripts, and nothing|remove every script|leaving out their scripts|a template runs nothing|A template keeps none/i;

test("no text says a command fetches a whole design that saves one file, or that a template may hold no script", () => {
  for (const rel of DESIGN_TEXTS) {
    assert.deepEqual(halfFetches(read(rel)), [], rel);
    assert.doesNotMatch(read(rel), BANS, rel);
  }
  // Negative controls: the sentences these texts held.
  assert.equal(halfFetches("or `bikeshed get <design> --out <folder>` for all of it.").length, 1);
  assert.match("no scripts, and nothing fetched from another site", BANS);
});

test("whoever builds in a design is sent to the procedure for its components", () => {
  for (const rel of ["bs-design/SKILL.md", "bs-design/references/design-aware.md", "bs-design/references/design-system.md", "bs-design/references/templates.md", "bs-publish/references/files.md"]) {
    assert.match(read(`claude-plugin/skills/${rel}`), /\/skills\/bs-design\/references\/components\.md/, rel);
  }
  const { designBrief } = require("../lib/lib/brief.js");
  const { COMPONENTS_PATH } = require("../lib/lib/design/apply.js");
  assert.ok(designBrief({ origin: "https://b.example", id: "lido", title: "Lido", description: null }).includes(`https://b.example${COMPONENTS_PATH}`));
  assert.ok(existsSync(join(ROOT, "app/public", COMPONENTS_PATH)), "and it is served there");
});
