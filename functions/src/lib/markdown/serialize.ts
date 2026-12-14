// SPDX-License-Identifier: Apache-2.0
// Edited HTML back to Markdown, server-side (SPEC §11).

import TurndownService from "turndown";
import { MARKDOWN_THEME_ID } from "./theme";
import { trimFinalNewlines, trimLineEnds } from "./trim";

// turndown-plugin-gfm ships CommonJS with no ESM interop shim.
// eslint-disable-next-line @typescript-eslint/no-var-requires
const turndownGfm = require("turndown-plugin-gfm") as {
  gfm: TurndownService.Plugin;
};

/**
 * Why this runs on the server
 * --------------------------
 * The editor edits the rendered DOM, exactly as it does for an HTML document, so
 * a save arrives as HTML. Converting it here rather than in the browser means
 * one implementation instead of two, and keeps the app's runtime dependency
 * budget at seven (docs/architecture/overview.md).
 *
 * The contract this must satisfy
 * ------------------------------
 * This file is the whole-file save, and it is now the fallback. A browser save
 * goes through `splice.ts` first, which keeps the source lines of every block
 * the editor did not change and accepts its result only if it means exactly
 * what this file's output means (ADR 0052). So the rules below decide what an
 * edited block looks like, and what the whole file looks like whenever the
 * splice declines.
 *
 * Written whole, `md -> html -> md'` may normalize: `*` bullets become `-`,
 * setext headings become ATX, an indented code block becomes a fenced one, a
 * reference link becomes inline, a hard-wrapped paragraph becomes one line.
 *
 * `md' -> html' -> md''` must change NOTHING. Idempotence is what keeps a
 * whole-file save from degrading a document one save at a time, and it is what
 * lets the splice compare the two by meaning.
 *
 * Normalization must also never be LOSSY. Bugs of that shape are fixed
 * explicitly below — strikethrough emitted with a single tilde, raw HTML
 * silently dropped, and raw text (a script, a stylesheet, a textarea) collapsed
 * onto one line — because each is idempotent while still destroying the
 * author's content on the first save, which is the worst possible combination.
 */

/**
 * Every element markdown-it (plus this codebase's two plugins) can generate.
 *
 * Anything NOT in this set came from raw HTML the author wrote, and is kept
 * verbatim. That is the principled version of a hand-maintained keep-list: the
 * question "did we produce this element, or did the author?" has an exact
 * answer, and the answer is this set.
 */
const GENERATED_ELEMENTS = new Set([
  "html", "head", "body", "title", "meta", "link", "style",
  "main", "section",
  "p", "h1", "h2", "h3", "h4", "h5", "h6",
  "ul", "ol", "li", "blockquote", "pre", "code",
  "em", "strong", "s", "del", "a", "img", "hr", "br",
  "table", "thead", "tbody", "tr", "th", "td",
]);

/** The classes the renderer puts on a GitHub alert's blockquote. */
const ALERT_CLASS = /(?:^|\s)markdown-alert-(note|tip|important|warning|caution)(?:\s|$)/;

/** The placeholder a comment is parked in while turndown walks the tree. */
const COMMENT_ATTR = "data-md-comment";

/**
 * A one-character prefix on the parked payload, so the placeholder always has
 * text. `<!---->` base64-encodes to the empty string, and an empty placeholder
 * is blank again — which is precisely the case this whole arrangement exists to
 * avoid. It is not a character base64 can produce, so stripping it is exact.
 */
const COMMENT_SENTINEL = "#";

/** Document scaffolding that carries no authored content. */
const DOCUMENT_CHROME = ["head", "title", "meta", "link", "base"];

/**
 * Elements whose content is raw text rather than prose. Turndown collapses
 * whitespace in every text node before any rule runs, exempting only `<pre>`,
 * and in these the whitespace is meaning: a script's line break ends its `//`
 * comment, and a textarea's text is its value. So their text is parked as a
 * token with no whitespace in it and restored after turndown and `tidy` have
 * both finished (`parkRawText`, `restoreRawText`).
 */
const RAW_TEXT = new Set(["script", "style", "textarea"]);

/** The token raw text travels as. Base64 has no whitespace and no `)`. */
const RAW_TOKEN = /^bshd-raw\(([A-Za-z0-9+/=]*)\)$/;

/**
 * Where a raw-text element stands as a block of its own. Markdown-it puts an
 * HTML block directly in the body, a heading's section or a blockquote; turndown
 * parses inside its own `x-turndown` root. Anywhere else — a paragraph, a cell,
 * a list item — it is inline, and moving it out would split the text around it.
 */
const BLOCK_PARENTS = new Set([
  "x-turndown", "body", "main", "section", "article", "aside", "header",
  "footer", "nav", "div", "blockquote", "details", "figure",
]);

/**
 * The minimum of a DOM node these rules touch.
 *
 * @types/turndown types its filter callbacks as `HTMLElement`, which only
 * resolves with the DOM lib enabled. Enabling that for the whole functions build
 * would make `document.querySelector` typecheck inside a Node process, which is
 * a worse trade than one local structural type. At runtime turndown parses with
 * its own bundled DOM implementation, so these are the real shapes.
 */
interface MinimalNode {
  nodeName: string;
  nodeType?: number;
  nodeValue?: string | null;
  id?: string;
  type?: string;
  checked?: boolean;
  isBlock?: boolean;
  outerHTML?: string;
  parentNode?: MinimalNode | null;
  previousSibling?: MinimalNode | null;
  nextSibling?: MinimalNode | null;
  children?: ArrayLike<MinimalNode>;
  getAttribute?: (name: string) => string | null;
  setAttribute?: (name: string, value: string) => void;
  removeAttribute?: (name: string) => void;
  childNodes?: ArrayLike<MinimalNode>;
}

function asNode(node: unknown): MinimalNode {
  return node as MinimalNode;
}

/** Adapt a structural predicate to the filter type @types/turndown declares. */
function nodeFilter(
  predicate: (node: MinimalNode) => boolean,
): TurndownService.Filter {
  return predicate as unknown as TurndownService.Filter;
}

function tagOf(node: MinimalNode): string {
  return (node.nodeName || "").toLowerCase();
}

const HEADINGS = new Set(["h1", "h2", "h3", "h4", "h5", "h6"]);

/** The elements a line break cannot leave: what Markdown writes as a block of its own, a cell, a list item. */
const BREAK_BLOCKS = new Set([
  ...HEADINGS, "p", "li", "td", "th", "blockquote", "pre", "div", "section", "main",
  "article", "aside", "header", "footer", "nav", "figure", "figcaption", "details",
  "summary", "dd", "dt", "body", "x-turndown",
]);

/** The block a node stands in, or null at the root. */
function blockOf(node: MinimalNode): MinimalNode | null {
  for (let p = node.parentNode ?? null; p; p = p.parentNode ?? null) {
    if (BREAK_BLOCKS.has(tagOf(p))) return p;
  }
  return null;
}

/** Elements that are content with no text: an image, a control, a drawing. */
const REPLACED = new Set(["img", "input", "svg", "video", "audio", "iframe", "object", "embed", "canvas", "picture", "math", "hr"]);

/** Whether a node shows anything: text other than whitespace, or an element that is content in itself. */
function shows(node: MinimalNode): boolean {
  // Unicode whitespace, a non-breaking space among it, is not content: an editor leaves one after a last break.
  if (node.nodeType === 3) return /\S/u.test(node.nodeValue ?? "");
  if (node.nodeType !== 1) return false;
  const tag = tagOf(node);
  if (tag === "br") return false;
  if (REPLACED.has(tag)) return true;
  return Array.from(node.childNodes ?? []).some(shows);
}

/** Elements that start a block of their own in Markdown, so the line before them ends there. */
const LINE_ENDERS = new Set([...BREAK_BLOCKS, "ul", "ol", "dl", "table", "hr"]);

/** Whether anything shows after `node` on its line: before the end of `block`, or a nested block such as a list. */
function contentAfter(node: MinimalNode, block: MinimalNode | null): boolean {
  for (let n: MinimalNode | null = node; n && n !== block; n = n.parentNode ?? null) {
    for (let s = n.nextSibling ?? null; s; s = s.nextSibling ?? null) {
      if (s.nodeType === 1 && LINE_ENDERS.has(tagOf(s))) return false;
      if (shows(s)) return true;
    }
  }
  return false;
}

/** Whether anything shows before `node` on its line, within its own parent. `known` has the answer for each comment before it. */
function contentBefore(node: MinimalNode, known: Map<MinimalNode, boolean>): boolean {
  for (let s = node.previousSibling ?? null; s; s = s.previousSibling ?? null) {
    const before = known.get(s);
    if (before !== undefined) return before;
    if (s.nodeType === 1 && (tagOf(s) === "br" || LINE_ENDERS.has(tagOf(s)))) return false;
    if (shows(s)) return true;
  }
  return false;
}

/** Whether what a node shows begins (`first`) or ends (`last`) with a block of its own. */
function edgeIsBlock(node: MinimalNode | undefined, edge: "first" | "last"): boolean {
  if (!node || node.nodeType !== 1) return false;
  if (LINE_ENDERS.has(tagOf(node)) || RAW_TEXT.has(tagOf(node)) || node.getAttribute?.(COMMENT_ATTR) != null) return true;
  return GENERATED_ELEMENTS.has(tagOf(node)) && edgeIsBlock(shownAt(node, edge), edge);
}

function shownAt(node: MinimalNode, edge: "first" | "last"): MinimalNode | undefined {
  const shown = Array.from(node.childNodes ?? []).filter(shows);
  return edge === "first" ? shown[0] : shown[shown.length - 1];
}

/** A cell's Markdown as a row holds it: on one line, each `|` escaped, in parked raw text too. */
function inCell(content: string): string {
  return escapePipes(content)
    .replace(/bshd-raw\(([A-Za-z0-9+/=]*)\)/g, (_all, text: string) => `bshd-raw(${toBase64(escapePipes(fromBase64(text)))})`)
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line !== "")
    .join("<br>");
}

const escapePipes = (text: string): string => text.replace(/\|/g, "\\|");
const toBase64 = (text: string): string => Buffer.from(text, "utf8").toString("base64");
const fromBase64 = (text: string): string => Buffer.from(text, "base64").toString("utf8");

const BLANK_LINE = /\n[ \t]*\n/;

/** A comment parked in an element that is written as the author's HTML. */
const PARKED_COMMENT = new RegExp(`<span ${COMMENT_ATTR}="1">${COMMENT_SENTINEL}([A-Za-z0-9+/=]*)</span>`, "g");

/**
 * An element of the author's as they wrote it, its comments with it. A blank
 * line ends an HTML block, so a comment that holds one stands as a block of its
 * own, which is the only way Markdown could have put it there.
 */
function verbatim(node: MinimalNode): string {
  return (node.outerHTML ?? "").replace(PARKED_COMMENT, (_all, body: string) => {
    const comment = `<!--${fromBase64(body)}-->`;
    return BLANK_LINE.test(comment) ? `\n\n${comment}\n\n` : comment;
  });
}

type Replacement = (content: string, node: unknown, options: unknown) => string;

/** The rule that writes an element: one added here for its tag, else turndown's own. */
function ruleFor(service: TurndownService, name: string, tag: string): Replacement {
  const { rules, options } = service as unknown as { rules: { array: Array<{ filter: unknown; replacement: Replacement }> }; options: { rules: Record<string, { replacement: Replacement }> } };
  return (rules.array.find((rule) => rule.filter === tag) ?? options.rules[name]).replacement;
}

function createService(): TurndownService {
  const service: TurndownService = new TurndownService({
    headingStyle: "atx",
    hr: "---",
    bulletListMarker: "-",
    codeBlockStyle: "fenced",
    fence: "```",
    emDelimiter: "*",
    strongDelimiter: "**",
    linkStyle: "inlined",
    preformattedCode: true,
    /**
     * Turndown treats an element with no text content as "blank" and drops it,
     * BEFORE any rule or keep filter is consulted. For an authored
     * `<div id="chart"></div>` — the fill target of a script, and the exact
     * shape this product's sample documents use — that is silent data loss on
     * the first save. Blank elements we did not generate are therefore emitted
     * verbatim, and so is what stands in a blank element we did generate: a
     * drawing on a line of its own is all its paragraph holds.
     */
    blankReplacement: (content, node): string => {
      const n = asNode(node);
      if (!GENERATED_ELEMENTS.has(tagOf(n)) && typeof n.outerHTML === "string") {
        return n.isBlock ? `\n\n${verbatim(n)}\n\n` : verbatim(n);
      }
      const marks = tagOf(n) === "li" ? "listItem" : tagOf(n) === "blockquote" ? "blockquote" : null;
      // An item or a quote is its marker too, and its own rule writes that.
      if (content.includes("<") && marks) return ruleFor(service, marks, tagOf(n))(content, node, service.options);
      if (content.includes("<")) return n.isBlock ? `\n\n${content.trim()}\n\n` : content;
      return n.isBlock ? "\n\n" : "";
    },
    keepReplacement: (_content, node) => (asNode(node).isBlock ? `\n\n${verbatim(asNode(node))}\n\n` : verbatim(asNode(node))),
  });

  service.use(turndownGfm.gfm);

  // turndown escapes `[` and `]` in text. A footnote reference or definition
  // (`[^label]`) is written by the author that way and must come back so.
  // Not when `(` or `[` follows: `\[^1\](x)` is literal text, and bare it would
  // become a link. (`:` is handled by the reference rule in render.ts.) An
  // underscore between letters opens no emphasis, so a label keeps its own.
  const escapeText = service.escape.bind(service);
  service.escape = (text: string) =>
    escapeText(parkedBreaks ? text.replace(/\uE002/g, "\n") : text).replace(/\\\[\^((?:[^\]\\\s]|(?<=[\p{L}\p{N}])\\_(?=[\p{L}\p{N}]))+)\\\](?![(\[])/gu, (_all, label: string) => `[^${label.replace(/\\_/g, "_")}]`);

  // markdown-it writes a column's alignment as `style="text-align:…"`;
  // turndown-plugin-gfm reads only an `align` attribute. Lend it one for the
  // length of the row, on the DOM turndown is converting, so a table that is
  // kept as authored HTML is never touched.
  const gfmRow = service.rules.array.find((r) => r.filter === "tr");
  if (gfmRow) {
    const replacement = gfmRow.replacement as (c: string, n: unknown, o: unknown) => string;
    service.addRule("tableRowAlignment", {
      filter: "tr",
      replacement: (content, node, options) => {
        const lent: MinimalNode[] = [];
        for (const cell of Array.from(asNode(node).childNodes ?? []) as MinimalNode[]) {
          if (!cell.getAttribute || cell.getAttribute("align")) continue;
          const m = /(?:^|;)\s*text-align:\s*(left|center|right)\s*(?:;|$)/i.exec(cell.getAttribute("style") ?? "");
          if (m) {
            cell.setAttribute?.("align", m[1].toLowerCase());
            lent.push(cell);
          }
        }
        try {
          return replacement(content, node, options);
        } finally {
          for (const c of lent) c.removeAttribute?.("align");
        }
      },
    });
  }

  // A table row is one line and `|` ends a cell wherever it stands, in code, a
  // link, raw HTML or a comment alike, and a row reads `\|` as the character
  // before it reads anything else. So every one in a cell is written that way:
  // left bare, the words after it became another cell and the row's last cell
  // was cut off the page. A line break would end the row, so a cell holding
  // blocks, as Enter leaves it, has `<br>` between them.
  const gfmCell = service.rules.array.find((r) => Array.isArray(r.filter) && r.filter.includes("td"));
  if (gfmCell) {
    const replacement = gfmCell.replacement as (c: string, n: unknown, o: unknown) => string;
    service.addRule("tableCellOnOneLine", {
      filter: ["th", "td"],
      replacement: (content, node, options) => replacement(inCell(content), node, options),
    });
  }

  // Rules are consulted in REVERSE order of registration, so everything added
  // below overrides both turndown's defaults and the GFM plugin.

  // Document scaffolding carries nothing the author wrote. Without this the
  // <title> text lands as a stray first line of the Markdown on every save.
  service.addRule("dropDocumentChrome", {
    filter: DOCUMENT_CHROME,
    replacement: () => "",
  });

  // The renderer's own stylesheet. Author <style> blocks are kept verbatim by
  // `rawText` below; only ours is dropped, and only by id.
  service.addRule("dropOwnTheme", {
    filter: nodeFilter(
      (node) => tagOf(node) === "style" && node.id === MARKDOWN_THEME_ID,
    ),
    replacement: () => "",
  });

  // `<section>` and `<main>` are structure this renderer adds. Unwrap them, or a
  // round trip accumulates one nesting level per save. `<article>` is
  // deliberately NOT in this list: we never generate it, so it is the author's.
  service.addRule("unwrapGeneratedStructure", {
    filter: ["section", "main"],
    replacement: (content) => `\n\n${content.trim()}\n\n`,
  });

  // `<a name="install"></a>` is a place other pages link to, not a link, and Markdown writes none, so it is the
  // author's. Turndown knows links by their `href` and wrote nothing for it.
  service.addRule("namedAnchor", {
    filter: nodeFilter((node) => tagOf(node) === "a" && !node.getAttribute?.("href") && Boolean(node.getAttribute?.("name") || node.getAttribute?.("id"))),
    replacement: (trimmed, node) => {
      const n = asNode(node);
      // In code the tag would be words of the page.
      for (let p = n.parentNode ?? null; p; p = p.parentNode ?? null) if (tagOf(p) === "code" || tagOf(p) === "pre") return trimmed;
      // Turndown trims what an inline element holds when its text begins or ends in white space, as a block of code's
      // does, and the blank lines around that block go with it: on the tag's own line its fence would be no fence.
      const before = edgeIsBlock(shownAt(n, "first"), "first") ? "\n\n" : "";
      const after = edgeIsBlock(shownAt(n, "last"), "last") ? "\n\n" : "";
      const content = `${before}${before ? trimmed.replace(/^\n+/, "") : trimmed}${after}`;
      const tag = /^<a\b(?:"[^"]*"|[^">])*>/i.exec(n.outerHTML ?? "")?.[0] ?? "<a>";
      // `<a name="x"/>` is never closed, whatever it looks like, so the parser opens it again in every block that
      // follows. Nothing on the page tells its copies from the author's, and a link goes to the first, so each is
      // written once and the rest as what they hold. A second one the source has keeps its bytes by `keysOf`'s set.
      const copy = anchorsWritten.has(tag);
      anchorsWritten.add(tag);
      if (copy) return content;
      // Straight in a list, between its items, Markdown has no line for it: it would take the next item's marker or
      // split the list. The source keeps its own until that list is edited.
      if (n.parentNode && /^(?:ul|ol)$/.test(tagOf(n.parentNode))) return trimmed;
      // The place is where it opens, and around blocks a tag on a line of Markdown would not hold them when read back.
      // One with a class or a style of its own may be there for how its words look, so it stays around them.
      const place = /^<a(?:\s+(?:name|id)="[^"]*")+\s*>$/i.test(tag);
      return place || content.includes("\n\n") ? `${tag}</a>${content}` : `${tag}${content}</a>`;
    },
  });

  // turndown-plugin-gfm emits a SINGLE tilde. markdown-it's strikethrough rule
  // requires two, so `~struck~` round-trips as literal text and the formatting
  // is gone — idempotently, which is what makes it dangerous rather than merely
  // wrong.
  service.addRule("strikethrough", {
    filter: ["del", "s"],
    replacement: (content) => (content.trim() ? `~~${content}~~` : ""),
  });

  // GitHub alerts. The renderer turns `> [!NOTE]` into a classed blockquote with
  // a title paragraph; write the marker back, and let the title go, or the
  // round trip would print the word "Note" into the quote.
  service.addRule("alertTitle", {
    filter: nodeFilter(
      (node) =>
        tagOf(node) === "p" &&
        /(^|\s)markdown-alert-title(\s|$)/.test(node.getAttribute?.("class") ?? ""),
    ),
    replacement: () => "",
  });
  service.addRule("alertBlockquote", {
    filter: nodeFilter(
      (node) =>
        tagOf(node) === "blockquote" &&
        ALERT_CLASS.test(node.getAttribute?.("class") ?? ""),
    ),
    replacement: (content, node) => {
      const type = ALERT_CLASS.exec(asNode(node).getAttribute?.("class") ?? "")?.[1] ?? "note";
      const body = trimFinalNewlines(content).replace(/^\n+/, "");
      if (alertsAsText) {
        const first = Array.from(asNode(node).children ?? []).find((c) => !/(^|\s)markdown-alert-title(\s|$)/.test(c.getAttribute?.("class") ?? ""));
        const text = `\\[!${type.toUpperCase()}\\]${body === "" ? "" : first && tagOf(first) === "p" ? ` ${body}` : `\n\n${body}`}`;
        return `\n\n${text.split("\n").map((l) => (l === "" ? ">" : `> ${l}`)).join("\n")}\n\n`;
      }
      const lines = body === "" ? [] : body.split("\n").map((l) => (l === "" ? ">" : `> ${l}`));
      return `\n\n> [!${type.toUpperCase()}]\n${lines.join("\n")}${lines.length ? "\n" : ""}\n`;
    },
  });

  // A line break, written by where it stands. A backslash before a line break
  // is a hard break only between content: a `<br>` the editor leaves at the
  // end of a block (an empty line after Enter, a Shift+Enter at the end of a
  // line) would otherwise print a visible backslash. A heading is one line, so
  // a break there is a space, and a table row is one line, so a cell keeps the
  // tag, which markdown-it passes through as HTML.
  service.addRule("hardBreak", {
    filter: "br",
    replacement: (_content, node) => {
      const n = asNode(node);
      const block = blockOf(n);
      if (!contentAfter(n, block)) return "";
      const tag = block ? tagOf(block) : "";
      if (HEADINGS.has(tag)) return " ";
      if (tag === "td" || tag === "th") return "<br>";
      return "\\\n";
    },
  });

  // GFM task list items. The renderer emits a disabled checkbox; turn it back
  // into the `[ ]` / `[x]` marker rather than keeping the input verbatim.
  service.addRule("taskListCheckbox", {
    filter: nodeFilter(
      (node) =>
        tagOf(node) === "input" &&
        node.type === "checkbox" &&
        (tagOf(node.parentNode ?? { nodeName: "" }) === "li" ||
          tagOf(node.parentNode?.parentNode ?? { nodeName: "" }) === "li"),
    ),
    replacement: (_content, node) => (asNode(node).checked ? "[x] " : "[ ] "),
  });

  /**
   * List items, with the continuation indent matched to the marker width.
   *
   * Turndown's default indents continuation by a fixed four spaces and pads the
   * bullet to match. That is valid but unidiomatic, and it is actively wrong for
   * ordered lists, where a nested list must be indented to the CONTENT column —
   * `1. ` is three characters, so two spaces of indent would un-nest it.
   */
  service.addRule("listItem", {
    filter: "li",
    replacement: (content, node, options) => {
      const n = asNode(node);
      const parent = n.parentNode;
      let prefix = `${options.bulletListMarker} `;
      if (parent && tagOf(parent) === "ol") {
        const start = parent.getAttribute?.("start");
        const index = parent.children
          ? Array.prototype.indexOf.call(parent.children, n)
          : 0;
        const first = start ? Number(start) : 1;
        prefix = `${first + index}. `;
      }
      const indent = " ".repeat(prefix.length);
      const text = content.replace(/^\n+/, "");
      const trimmed = trimFinalNewlines(text);
      const body = (trimmed === text ? text : `${trimmed}\n`)
        .replace(/\n/gm, `\n${indent}`);
      const needsBreak = n.nextSibling && !/\n$/.test(body);
      return prefix + body + (needsBreak ? "\n" : "");
    },
  });

  /**
   * Author comments, carried through a placeholder.
   *
   * Turndown never visits comment nodes — its walker handles element and text
   * nodes and returns "" for anything else — so no rule can reach one and a
   * comment is simply gone after a single save. That is silent deletion of
   * something the author wrote, and it is the third instance of the
   * lossy-but-idempotent bug this module's header calls the worst shape. Not
   * hypothetical either: every sample in `content/` opens with an SPDX comment,
   * so editing one stripped its licence header.
   *
   * The payload rides as the placeholder's TEXT, not as an attribute, and that
   * is load-bearing. Turndown treats an element with no text as blank and
   * consults `blankReplacement` before any rule — and blankness propagates, so
   * an empty placeholder would make its whole enclosing `<section>` blank and
   * the section's own replacement would drop the subtree before this rule was
   * ever asked. Text content makes the node meaningful, and everything above it
   * too.
   *
   * Base64 so a comment containing quotes, angle brackets or newlines survives
   * the trip through markup intact. `parkInTree` says where one is a block.
   */
  service.addRule("authorComment", {
    filter: nodeFilter((node) => node.getAttribute?.(COMMENT_ATTR) != null),
    replacement: (content, node) => {
      const comment = `<!--${fromBase64(content.trim().slice(COMMENT_SENTINEL.length))}-->`;
      return asNode(node).isBlock ? `\n\n${comment}\n\n` : comment;
    },
  });

  // A highlighted sample counts, since the GFM plugin writes one as a fence, from its text.
  const isCode = (node: MinimalNode): boolean => tagOf(node) === "pre" || tagOf(node) === "code" || (tagOf(node) === "div" && /highlight-/.test(node.getAttribute?.("class") ?? ""));
  // Markdown has no comment inside code, so code that holds one is HTML the author wrote.
  service.addRule("codeWithComment", {
    filter: nodeFilter((node) => parkedComments && isCode(node) && (node.outerHTML ?? "").includes(` ${COMMENT_ATTR}="1"`)),
    replacement: (_content, node) => (asNode(node).isBlock ? `\n\n${verbatim(asNode(node))}\n\n` : verbatim(asNode(node))),
  });

  /**
   * An author's script, stylesheet or textarea, verbatim, and on lines of its
   * own where it stood as a block. Without this, `<style>` — which the renderer
   * also generates, for its theme — fell through to turndown's default and its
   * CSS came out as a paragraph of visible text; and the other two, inline to
   * turndown, ran together with whatever block followed them. Their text is
   * still the parked token here; `restoreRawText` puts it back.
   */
  service.addRule("rawText", {
    filter: nodeFilter(
      (node) => RAW_TEXT.has(tagOf(node)) && node.id !== MARKDOWN_THEME_ID,
    ),
    replacement: (_content, node) => {
      const n = asNode(node);
      const html = n.outerHTML ?? "";
      return BLOCK_PARENTS.has(tagOf(n.parentNode ?? { nodeName: "" }))
        ? `\n\n${html}\n\n`
        : html;
    },
  });

  // Everything the renderer does not generate is the author's raw HTML, and is
  // emitted verbatim. Turndown's default would print an unknown element's text
  // content, quietly turning an inline <svg> or a <script> into stray prose.
  service.keep(nodeFilter((node) => !GENERATED_ELEMENTS.has(tagOf(node))));

  return service;
}

/** What is needed of the document turndown's parser makes, to park things in the tree before turndown walks it. */
interface TreeNode extends MinimalNode {
  parentNode: TreeNode | null;
  firstChild: TreeNode | null;
  nextSibling: TreeNode | null;
  nodeValue: string | null;
  textContent: string | null;
  innerHTML: string;
  insertBefore(node: TreeNode, before: TreeNode): void;
  replaceChild(node: TreeNode, old: TreeNode): void;
}
interface TreeDocument {
  body: TreeNode;
  createElement(tag: string): TreeNode;
  implementation: { createHTMLDocument(title: string): TreeDocument };
}

let documents: TreeDocument["implementation"] | null = null;

/** A page parsed as turndown would parse it, by the parser it carries: no rule sees a tree before its comments are gone. */
function parsed(html: string): { doc: TreeDocument; root: TreeNode } {
  if (!documents) {
    const probe = new TurndownService();
    probe.addRule("document", {
      filter: () => true,
      replacement: (_content, node) => {
        documents = (node as unknown as { ownerDocument: TreeDocument }).ownerDocument.implementation;
        return "";
      },
    });
    probe.turndown("<p>x</p>");
  }
  const doc = (documents as unknown as TreeDocument["implementation"]).createHTMLDocument("");
  doc.body.innerHTML = `<x-turndown id="turndown-root">${html}</x-turndown>`;
  return { doc, root: doc.body.firstChild as TreeNode };
}

/** Where a table holds rows and cells and nothing else. */
const TABLE_PARTS = new Set(["table", "thead", "tbody", "tr"]);

/** A line break that a note's own line follows. */
const NOTE_BREAK = /\n(?=\[\^[^\]\s]+\]:)/g;

/** Lift a comment out of what can't hold it: a table between its cells, and a line it would end, before the block that line is. */
function outOfLine(node: TreeNode, body: string): void {
  while (node.parentNode && TABLE_PARTS.has(tagOf(node.parentNode))) node.parentNode.parentNode?.insertBefore(node, node.parentNode);
  if (!body.includes("\n")) return;
  const block = blockOf(node) as TreeNode | null;
  const tag = block ? tagOf(block) : "";
  if (!block || tag === "td" || tag === "th" || !(HEADINGS.has(tag) || BLANK_LINE.test(body))) return;
  let from: TreeNode = node;
  while (from.parentNode && from !== block && (from.parentNode !== block || tag === "p" || HEADINGS.has(tag))) from = from.parentNode;
  if (from !== node) from.parentNode?.insertBefore(node, from);
}

/**
 * Park every HTML comment in a placeholder element, and every line break before
 * a footnote's `[^label]:` as a character turndown keeps. Notes on consecutive
 * lines are one paragraph here and several notes to GitHub, which looks for one
 * only where a line begins, so joined by a space all but the first were gone.
 * Any other break in a paragraph is a space, as ever.
 *
 * Done on the tree, since a placeholder written into the markup is moved by the
 * parser wherever an element can't hold it: out of a paragraph, a select or a
 * drawing. A comment is a block, on lines of its own, where nothing stands
 * before it on its line, because Markdown reads all of a line that begins with
 * one as HTML. Otherwise it stays in its line, and in the author's own HTML it
 * stays where it is.
 */
function parkInTree(html: string): TreeNode {
  const { doc, root } = parsed(html);
  const comments: Array<{ node: TreeNode; kept: boolean }> = [];
  const breaks = !html.includes("\uE002");
  // Not by recursion: a page can nest deeper than the stack.
  const within = (node: TreeNode, held: { kept: boolean; line: boolean }): { kept: boolean; line: boolean } => {
    const tag = tagOf(node);
    return { kept: held.kept || (node !== root && !GENERATED_ELEMENTS.has(tag)), line: held.line || tag === "pre" || tag === "code" || tag === "td" || tag === "th" || HEADINGS.has(tag) };
  };
  const held = [within(root, { kept: false, line: false })];
  for (let node: TreeNode | null = root.firstChild; node; ) {
    const here: { kept: boolean; line: boolean } = held[held.length - 1];
    if (node.nodeType === 8) comments.push({ node, kept: here.kept });
    else if (node.nodeType === 3 && breaks && !here.kept && !here.line && node.nodeValue?.includes("\n[^")) {
      const text = node.nodeValue.replace(NOTE_BREAK, "\uE002");
      if (text !== node.nodeValue) {
        node.nodeValue = text;
        parkedBreaks = true;
      }
    }
    if (node.nodeType === 1 && node.firstChild) {
      held.push(within(node, here));
      node = node.firstChild;
      continue;
    }
    while (node && node !== root && !node.nextSibling) {
      node = node.parentNode;
      held.pop();
    }
    node = node && node !== root ? node.nextSibling : null;
  }
  const known = new Map<MinimalNode, boolean>();
  for (const { node, kept } of comments) {
    const body = node.nodeValue ?? "";
    if (!kept) outOfLine(node, body);
    const parent = node.parentNode as TreeNode;
    const tag = tagOf(parent);
    const inLine = contentBefore(node, known);
    const block = !kept && (tag === "ul" || tag === "ol" || ((tag === "p" || tag === "li" || BLOCK_PARENTS.has(tag)) && (BLANK_LINE.test(body) || !inLine)));
    const placeholder = doc.createElement(block ? "div" : "span");
    placeholder.setAttribute?.(COMMENT_ATTR, "1");
    placeholder.textContent = COMMENT_SENTINEL + toBase64(body);
    parent.replaceChild(placeholder, node);
    known.set(placeholder, inLine);
    parkedComments = true;
  }
  // Turndown copies a tree before it works on one, and this parser's copy leaves out what a template holds. This tree is the save's own.
  Object.defineProperty(root, "cloneNode", { value: () => root });
  return root;
}

/**
 * Swap the text inside every script, style and textarea for a token turndown
 * cannot collapse. Comments are matched in the same pass and left alone, so a
 * `<script>` written inside a comment is not touched — `parkInTree` carries
 * the comment whole — and a `<!--` inside a script is never seen as one.
 * Safe on the string: markdown-it escapes `<` in code, so every match here is
 * markup the author wrote.
 */
function parkRawText(html: string): string {
  return html.replace(
    /<!--[\s\S]*?-->|<(script|style|textarea)(\b[^>]*)>([\s\S]*?)<\/\1\s*>/gi,
    (all, tag: string | undefined, attrs: string, text: string) =>
      tag === undefined
        ? all
        : `<${tag}${attrs}>bshd-raw(${Buffer.from(text, "utf8").toString("base64")})</${tag}>`,
  );
}

/** Put parked raw text back, exactly, after `tidy` has had its say. */
function restoreRawText(markdown: string): string {
  return markdown.replace(
    /(<(script|style|textarea)\b[^>]*>)(bshd-raw\([A-Za-z0-9+/=]*\))(<\/\2>)/gi,
    (all, open: string, _tag: string, token: string, close: string) => {
      const m = RAW_TOKEN.exec(token);
      return m ? `${open}${Buffer.from(m[1], "base64").toString("utf8")}${close}` : all;
    },
  );
}

/** A run of spaces this long in code is parked while turndown works: its last step looks for the output's end from every space in one. */
const LONG_RUN = /<!--[\s\S]*?-->|<(\/?)(?:pre|code)\b|[ \t]{256,}/gi;

/**
 * Put a token for each long run of spaces inside code, `runs` holding them.
 * The run's first and last stay, since the code rule reads whether code begins
 * and ends with a space. Outside code, turndown makes a run one space itself.
 */
function parkLongRuns(html: string, runs: string[]): string {
  // A page with the token's own character in it could hold a token of its own, and is left as it is.
  if (!/[ \t]{256}/.test(html) || html.includes("\uE000")) return html;
  let depth = 0;
  return html.replace(LONG_RUN, (found: string, close: string | undefined) => {
    // A comment is parked whole.
    if (found.startsWith("<!--")) return found;
    if (close === undefined) return depth > 0 ? `${found[0]}\uE000${runs.push(found.slice(1, -1)) - 1}\uE001${found[found.length - 1]}` : found;
    depth = Math.max(0, depth + (close === "" ? 1 : -1));
    return found;
  });
}

/** The runs back where their tokens are, before `tidy` trims the ends of lines. */
const restoreLongRuns = (markdown: string, runs: string[]): string =>
  runs.length === 0 ? markdown : markdown.replace(/\uE000(\d+)\uE001/g, (token, i: string) => runs[Number(i)] ?? token);

let service: TurndownService | null = null;
/** Set for the length of one conversion, which never waits. */
let alertsAsText = false;
/** Whether the page in hand has a comment, or a line break before a note, parked in it. */
let parkedComments = false;
let parkedBreaks = false;
/** The opening tags of the named anchors written so far in this conversion. */
let anchorsWritten = new Set<string>();

/** Collapse runs of blank lines and normalize the trailing newline. */
function tidy(markdown: string): string {
  return `${trimLineEnds(markdown.replace(/\r\n?/g, "\n"))
    .replace(/\n{3,}/g, "\n\n")
    .trim()}\n`;
}

/**
 * Convert an edited HTML document back to Markdown.
 *
 * Accepts a whole document or a fragment: turndown parses with a DOM
 * implementation of its own, so `<head>` is handled by the rules above rather
 * than by string surgery on the input.
 *
 * `alerts: "text"` writes an alert as the quote that says the same to a reader
 * who knows none: the splice compares an old page's blocks by such a reading
 * (drawnbefore.ts), where an alert somebody wrote as HTML has to match itself.
 *
 * `anchors` is the named anchors already written, for a page converted a piece at a time.
 */
export function htmlToMarkdown(html: string, opts: { alerts?: "text"; anchors?: Set<string> } = {}): string {
  if (!service) service = createService();
  // Raw text is restored LAST: `tidy` strips trailing spaces and squeezes blank
  // lines, and inside a script or a textarea those are the author's.
  const runs: string[] = [];
  const parked = parkLongRuns(parkRawText(html ?? ""), runs);
  alertsAsText = opts.alerts === "text";
  anchorsWritten = opts.anchors ?? new Set();
  try {
    const page = parked.includes("<!--") || parked.includes("\n[^") ? (parkInTree(parked) as unknown as Parameters<TurndownService["turndown"]>[0]) : parked;
    return restoreRawText(tidy(restoreLongRuns(service.turndown(page), runs)));
  } finally {
    alertsAsText = parkedComments = parkedBreaks = false;
  }
}
