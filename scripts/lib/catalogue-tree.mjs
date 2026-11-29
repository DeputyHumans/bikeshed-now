// SPDX-License-Identifier: Apache-2.0
// The built-in catalogue's folders, at any depth, as content/<space>/ lays them out (SPEC §26).

import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

/**
 * Under content/<space>/, a directory with a folder.json is a category (a
 * platform folder, named by it) and a directory with a manifest.json is an
 * item filed in its parent category. A category may hold items, categories
 * or both, so Pitch and present can hold Fundraising and Sales. Anything
 * else under a category is a problem `strays` reports.
 *
 * Each category: `path`, its names from the space down; `key`, those joined
 * with " ▸ " as people read a folder path; `dir`; `items`, its own item
 * directories, sorted.
 */
export function catalogueCategories(contentRoot, space) {
  const out = [];
  const root = join(contentRoot, space);
  if (!existsSync(root)) return out;
  const walk = (dir, path) => {
    for (const n of readdirSync(dir).sort()) {
      const d = join(dir, n);
      if (!statSync(d).isDirectory() || !existsSync(join(d, "folder.json"))) continue;
      const name = JSON.parse(readFileSync(join(d, "folder.json"), "utf8")).name;
      const p = [...path, name];
      const items = readdirSync(d).sort().map((x) => join(d, x)).filter((x) => existsSync(join(x, "manifest.json")));
      out.push({ path: p, key: p.join(" ▸ "), dir: d, items });
      walk(d, p);
    }
  };
  walk(root, []);
  return out;
}

/** Directories under a space that are neither a category nor an item, as paths below contentRoot. */
export function strays(contentRoot, space) {
  const out = [];
  const root = join(contentRoot, space);
  if (!existsSync(root)) return out;
  const walk = (dir, rel) => {
    for (const n of readdirSync(dir).sort()) {
      const d = join(dir, n);
      if (!statSync(d).isDirectory()) continue;
      if (existsSync(join(d, "manifest.json"))) continue;
      if (existsSync(join(d, "folder.json"))) walk(d, `${rel}/${n}`);
      else out.push(`${rel}/${n}`);
    }
  };
  walk(root, space);
  return out;
}
