// SPDX-License-Identifier: Apache-2.0
// A design's or document's source files edited in the existing editor: rendered for it, and Markdown again from it (SPEC §25, §26).

import { renderMarkdown } from "../markdown/render";
import { htmlToMarkdown } from "../markdown/serialize";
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
 * The file as a page the inline editor works on (ADR 0007): Markdown rendered
 * by the one renderer, its front matter shown as a fenced YAML block at the
 * top so it can be edited in place and put back where it came from. The page
 * is the editor's, never stored.
 */
export function sourceToHtml(markdown: string, title: string): string {
  const { frontMatter, body } = splitFrontMatter(markdown);
  const shown = frontMatter === null ? body : `\`\`\`yaml\n${frontMatter}\n\`\`\`\n\n${body.replace(/^\n+/, "")}`;
  return renderMarkdown(partsAsComments(shown), { title }).html;
}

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
 * the one serializer, and, when the file opened with front matter, the YAML
 * block it was shown as put back in front. A page saved untouched is the file
 * it was made from, so a save without a change mints no version.
 */
export function htmlToSource(html: string, original: string): string {
  const markdown = partsAsTags(htmlToMarkdown(html));
  // What the page serializes to when nothing was changed. The serializer
  // writes some Markdown its own way (a table's rule row, a list's marker), so
  // the edit is compared with this rather than with the file: a part of the
  // file that compares equal is kept exactly as written.
  const baseline = partsAsTags(htmlToMarkdown(sourceToHtml(original, "")));
  if (markdown === baseline) return original;
  const { frontMatter, body: originalBody } = splitFrontMatter(original);
  if (frontMatter === null) return markdown;
  const edited = splitShown(markdown);
  const untouched = splitShown(baseline);
  if (!edited || !untouched) return markdown;
  const yaml = edited.yaml === untouched.yaml ? frontMatter : edited.yaml;
  const body = edited.body === untouched.body ? originalBody : `\n${edited.body}`;
  return `---\n${yaml}\n---\n${body}`;
}

/** The YAML block the front matter was shown as, and the Markdown after it. */
function splitShown(markdown: string): { yaml: string; body: string } | null {
  const m = /^```ya?ml\n([\s\S]*?)\n```[ \t]*(?:\n+|$)/.exec(markdown);
  return m ? { yaml: m[1], body: markdown.slice(m[0].length) } : null;
}
