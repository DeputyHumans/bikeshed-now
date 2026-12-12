// SPDX-License-Identifier: Apache-2.0
// A design's or document's source files edited in the existing editor: rendered for it, and Markdown again from it (SPEC §25, §26).

import { renderMarkdown } from "../markdown/render";
import { htmlToMarkdown } from "../markdown/serialize";
import { splitFrontMatter as splitHidden } from "../markdown/frontmatter";
import { splitFrontMatter } from "./voice";
import { MAKING_TAG, WORKING_TAG } from "../instructions";

/** The files the editor opens beside a page: a design's sources, and anyone's instructions for agents. */
export const EDITABLE_FILES = ["DESIGN.md", "VOICE.md", "AGENTS.md"] as const;

export function isEditableFile(path: unknown): path is (typeof EDITABLE_FILES)[number] {
  return typeof path === "string" && (EDITABLE_FILES as readonly string[]).includes(path);
}

/** What an AGENTS.md starts as when a person adds one: the lean shape, empty (§26). */
export const AGENTS_STARTER = `# Instructions for agents

## What this is

## Who reads it

## Rules

## When you change it
`;

/**
 * What a template's AGENTS.md starts as: its two parts in their tags (§26), the
 * making part's first two rules, and the lean shape every document made from
 * it starts with.
 */
export const TEMPLATE_AGENTS_STARTER = `# Instructions for agents

<${MAKING_TAG}>

- **Ask first:**
- **Never invent:**

</${MAKING_TAG}>

<${WORKING_TAG}>

## What this is

## Who reads it

## Rules

## When you change it

</${WORKING_TAG}>
`;

/**
 * A file's front matter as it is written, in the parts a save puts back: the
 * opening fence with its line break, a byte order mark before it, the lines
 * between, the break before the closing fence, and that fence with the break
 * after it. Joined, and the body after them, they are the file.
 */
interface Block {
  open: string;
  inner: string;
  gap: string;
  close: string;
  body: string;
  lang: "yaml" | "toml";
}

/**
 * The file's front matter: what this file's own parser reads as one
 * (./voice.ts), else what the page's renderer hides (../markdown/frontmatter.ts),
 * which also takes TOML, a byte order mark, spaces after the opening fence and
 * an empty block. Every block either knows is shown in the editor: one only
 * the renderer knew was missing from the page, and an edited save dropped it.
 */
function blockOf(markdown: string): Block | null {
  const own = splitFrontMatter(markdown);
  const hidden = own.frontMatter === null ? splitHidden(markdown) : null;
  if (hidden && hidden.kind === null) return null;
  const body = hidden ? hidden.body : own.body;
  const prefix = markdown.slice(0, markdown.length - body.length);
  const open = prefix.slice(0, prefix.indexOf("\n") + 1);
  // The closing fence is the last line, with or without a break of its own.
  const close = prefix.lastIndexOf("\n", prefix.length - 2) + 1;
  const inside = prefix.slice(open.length, close);
  const gap = /\r?\n$/.exec(inside)?.[0] ?? "";
  return { open, inner: inside.slice(0, inside.length - gap.length), gap, close: prefix.slice(close), body, lang: hidden?.kind === "toml" ? "toml" : "yaml" };
}

/**
 * The file as a page the inline editor works on (ADR 0007): Markdown rendered
 * by the one renderer, its front matter shown as a fenced YAML or TOML block at
 * the top so it can be edited in place and put back where it came from. The
 * page is the editor's, never stored.
 */
export function sourceToHtml(markdown: string, title: string): string {
  const block = blockOf(markdown);
  if (block === null) return renderMarkdown(partsAsComments(markdown), { title }).html;
  // Longer than any run of backticks in the block, which would otherwise end it there.
  const fence = "`".repeat(Math.max(2, ...(block.inner.match(/`+/g) ?? []).map((run) => run.length)) + 1);
  const shown = `${fence}${block.lang}\n${block.inner}${block.inner === "" ? "" : "\n"}${fence}\n\n${block.body.replace(/^\n+/, "")}`;
  // Marked as the front matter's, and the page as one that marks it, so a save knows the block from one of the body's own.
  return renderMarkdown(partsAsComments(shown), { title }).html
    .replace("<html ", `<html ${SHOWN}="marked" `)
    .replace("<pre>", `<pre ${SHOWN}="">`);
}

/** On the page's root, that the front matter's block is marked; on a `<pre>`, that it is that block. On the editor's page only. */
const SHOWN = "data-front-matter";

/**
 * A template's AGENTS.md wraps its two parts in tags (§26). Rendered as they
 * are, the page's sections, one a heading, would split them: the browser
 * closes a tag at the end of the section it opened in, and the next save would
 * leave its part outside it. So the editor carries each tag as a comment,
 * which no section can split and the serializer keeps, and the save puts the
 * tag back.
 */
const PART_TAG = new RegExp(`^([ \\t]*)<(/?)(${MAKING_TAG}|${WORKING_TAG})>([ \\t]*)$`, "gm");
const PART_COMMENT = new RegExp(`<!--<(/?)(${MAKING_TAG}|${WORKING_TAG})>-->`, "g");

function partsAsComments(markdown: string): string {
  return markdown.replace(PART_TAG, (_all, indent: string, slash: string, tag: string, rest: string) => `${indent}<!--<${slash}${tag}>-->${rest}`);
}

function partsAsTags(markdown: string): string {
  return markdown.replace(PART_COMMENT, (_all, slash: string, tag: string) => `<${slash}${tag}>`);
}

/**
 * The edited page as the file again: Markdown from the editor's HTML through
 * the one serializer, and, when the file opened with front matter, the block
 * it was shown as put back in front, between its own fences, byte for byte
 * unless the person edited it. A page saved untouched is the file it was made
 * from, so a save without a change mints no version.
 */
export function htmlToSource(html: string, original: string): string {
  const markdown = partsAsTags(htmlToMarkdown(html));
  // What the page serializes to when nothing was changed. The serializer
  // writes some Markdown its own way (a table's rule row, a list's marker), so
  // the edit is compared with this rather than with the file: a part of the
  // file that compares equal is kept exactly as written.
  const opened = sourceToHtml(original, "");
  if (markdown === partsAsTags(htmlToMarkdown(opened))) return original;
  const block = blockOf(original);
  const eol = (text: string, like: string): string => (like.includes("\r\n") ? text.replace(/\n/g, "\r\n") : text);
  if (block === null) return eol(markdown, original);
  const untouched = shownOf(opened, block.lang);
  const edited = shownOf(html, block.lang);
  // Deleted from the page, it is deleted from the file.
  if (edited.inner === null) return eol(edited.body, original);
  const front = edited.inner === untouched.inner ? block.open + block.inner + block.gap : block.open + eol(`${edited.inner}\n`, block.open);
  if (edited.body === untouched.body) return front + block.close + block.body;
  const body = eol(`\n${edited.body}`, block.body || block.open);
  // A closing fence that ended the file has no line break of its own.
  return front + block.close + (/\n$/.test(block.close) ? "" : eol("\n", block.open)) + body;
}

/** The front matter's block on the editor's page, by its mark. */
const SHOWN_BLOCK = new RegExp(`<pre\\b[^>]*\\s${SHOWN}\\b[^>]*>[\\s\\S]*?</pre\\s*>`, "i");
/** The page's root, when it marks that block. */
const MARKS_IT = new RegExp(`<html\\b[^>]*\\s${SHOWN}=`, "i");

/**
 * The front matter as the page shows it, null when the page no longer does,
 * and the rest of the page as Markdown. The block is known by its mark, never
 * by being first: with the front matter empty or deleted, the first YAML on
 * the page may be the body's own. A page opened before blocks were marked is
 * read by what it opens with, as it was then.
 */
function shownOf(html: string, lang: Block["lang"]): { inner: string | null; body: string } {
  if (!MARKS_IT.test(html)) {
    const markdown = partsAsTags(htmlToMarkdown(html));
    return splitShown(markdown, lang) ?? { inner: null, body: markdown };
  }
  const shown = SHOWN_BLOCK.exec(html);
  const body = partsAsTags(htmlToMarkdown(shown ? html.slice(0, shown.index) + html.slice(shown.index + shown[0].length) : html));
  if (!shown) return { inner: null, body };
  // By its text, whatever the editor made of the elements in it. The serializer leaves an empty block out.
  const text = shown[0].replace(/<br\b[^>]*>/gi, "\n").replace(/<\/?[a-z][^>]*>/gi, "");
  return { inner: splitShown(htmlToMarkdown(`<pre><code class="language-${lang}">${text}</code></pre>`), lang)?.inner ?? "", body };
}

/** The block the front matter was shown as, and the Markdown after it. */
function splitShown(markdown: string, lang: Block["lang"]): { inner: string; body: string } | null {
  const m = (lang === "toml" ? /^(`{3,})toml\n([\s\S]*?)\n\1[ \t]*(?:\n+|$)/ : /^(`{3,})ya?ml\n([\s\S]*?)\n\1[ \t]*(?:\n+|$)/).exec(markdown);
  return m ? { inner: m[2], body: markdown.slice(m[0].length) } : null;
}
