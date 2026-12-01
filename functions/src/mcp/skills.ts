// SPDX-License-Identifier: Apache-2.0
// The skills /mcp serves under the MCP Skills extension, and the resources they are read as (SPEC §19).

/**
 * Five skills, each a SKILL.md and at most a `references/` folder of Markdown,
 * served as `skill://<name>/<path>` resources (ADR 0051).
 *
 * The bytes are `functions/src/generated/skills.ts`, which is the
 * `app/public/skills` copy, placeholder and all, stamped here with this
 * deployment's own origin the way `tools/stamp-deployment.mjs` stamps the
 * hosted copy. So the address a skill names is the one this function's tools
 * return, and a skill read over MCP is the same file `/skills/` downloads from
 * the same deployment, with the same digest.
 *
 * A host verifies every file it reads against the digest and size listed here
 * and treats a mismatch, or a file the list does not name, as a failure. So the
 * list is complete, each digest is over exactly the bytes `resources/read`
 * returns, and both are computed from the one stamped string.
 */

import { createHash } from "node:crypto";
import { publicOrigin } from "../config";
import { SKILLS } from "../generated/skills";

export const SKILLS_EXTENSION = "io.modelcontextprotocol/skills";

/** What a served skill names until it is stamped (`tools/stamp-deployment.mjs`). */
const TOKEN = "https://<deployment>";

const MIME = "text/markdown";

export interface SkillFile {
  uri: string;
  digest: string;
  size: number;
}

export interface SkillEntry {
  uri: string;
  frontmatter: Record<string, string>;
  resources: SkillFile[];
}

export interface SkillResource {
  uri: string;
  name: string;
  description?: string;
  mimeType: string;
  size: number;
}

interface Catalogue {
  origin: string;
  skills: SkillEntry[];
  resources: SkillResource[];
  texts: Map<string, string>;
}

/**
 * `split`/`join`, as the hosted stamp does: a replacement string would expand
 * `$&` and its kind inside an origin. With no origin configured the hosted copy
 * is served as written, and so is this one.
 */
export function stampSkill(text: string, origin: string): string {
  return origin ? text.split(TOKEN).join(origin) : text;
}

export function skillUri(name: string, path: string): string {
  return `skill://${name}/${path}`;
}

function build(origin: string): Catalogue {
  const skills: SkillEntry[] = [];
  const resources: SkillResource[] = [];
  const texts = new Map<string, string>();
  for (const skill of SKILLS) {
    const files: SkillFile[] = [];
    for (const file of skill.files) {
      const uri = skillUri(skill.name, file.path);
      const text = stampSkill(file.text, origin);
      const bytes = Buffer.from(text, "utf8");
      const digest = `sha256:${createHash("sha256").update(bytes).digest("hex")}`;
      files.push({ uri, digest, size: bytes.length });
      texts.set(uri, text);
      const isSkill = file.path === "SKILL.md";
      resources.push({
        uri,
        name: isSkill ? skill.frontmatter.name : file.path.slice(file.path.lastIndexOf("/") + 1),
        ...(isSkill ? { description: skill.frontmatter.description } : {}),
        mimeType: MIME,
        size: bytes.length,
      });
    }
    skills.push({ uri: skillUri(skill.name, "SKILL.md"), frontmatter: { ...skill.frontmatter }, resources: files });
  }
  return { origin, skills, resources, texts };
}

let cached: Catalogue | null = null;

/** Built once per instance, and again only if the origin it was stamped with changes. */
function catalogue(): Catalogue {
  const origin = publicOrigin();
  if (!cached || cached.origin !== origin) cached = build(origin);
  return cached;
}

export function listSkills(): SkillEntry[] {
  return catalogue().skills;
}

/** The entry for a skill's SKILL.md URI, or null when no skill served here has it. */
export function getSkill(uri: string): SkillEntry | null {
  return catalogue().skills.find((s) => s.uri === uri) ?? null;
}

/** Every file of every skill, as `resources/list` describes them. */
export function listSkillResources(): SkillResource[] {
  return catalogue().resources;
}

/** One file's contents, or null when no skill served here has that URI. */
export function readSkillResource(uri: string): { uri: string; mimeType: string; text: string } | null {
  const text = catalogue().texts.get(uri);
  return text === undefined ? null : { uri, mimeType: MIME, text };
}
