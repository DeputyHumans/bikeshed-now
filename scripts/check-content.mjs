#!/usr/bin/env node
// SPDX-License-Identifier: Apache-2.0
// The sample documents demonstrate specific properties; this keeps them doing so (SPEC §12).

/**
 * The samples are not decoration. Each one exists to exercise something, and a
 * well-meaning edit can quietly stop it doing so:
 *
 *   - Adding a script to design-review-shortener would break the half of the
 *     trust condition it demonstrates — that a document with no scripts never
 *     prompts. Nothing else in the suite would notice.
 *   - Adding an external URL to any of them would make it stop being a
 *     self-contained bundle, which is the property the authoring guide asks
 *     everybody else to maintain.
 *   - Removing an id would silently degrade every anchor in that section to
 *     document scope, which is exactly the failure the samples warn about.
 *
 * So the properties are asserted rather than described.
 */

import { readFileSync, readdirSync, existsSync } from "node:fs";
import { IMAGE_BUDGET, IMAGE_FILE, imageProblems } from "./lib/images.mjs";
import { catalogueCategories, strays } from "./lib/catalogue-tree.mjs";
import { buildDecks } from "../tools/build-decks.mjs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const CONTENT = join(ROOT, "content");

const problems = [];
let imageBytes = 0;
const check = (ok, message) => {
  if (!ok) problems.push(message);
};

/**
 * Properties every sample must have, whatever it is demonstrating.
 *
 * The external-URL rule is about what the browser FETCHES, not about what the
 * document mentions. A `<a href="https://…">` is a link a reader may choose to
 * follow; `src=`, `<link rel=stylesheet>`, `url()` and `@import` are requests
 * the browser makes on its own, before the reader does anything, and those are
 * what leak a confidential document's reader to a third party.
 *
 * Distinguishing them matters here because the Markdown sample legitimately
 * links out to example.com. A rule that banned both would either fail on that
 * or — worse — be quietly relaxed until it meant nothing.
 */
function checkUniversal(name, file, text) {
  const where = `${name}/${file}`;
  const ASSET_FETCHES = [
    [/\bsrc\s*=\s*"https?:\/\//, "src="],
    [/<link\b[^>]*href\s*=\s*"https?:\/\//, "<link href="],
    [/url\(\s*['"]?https?:\/\//, "url()"],
    [/@import\s+(?:url\()?['"]https?:\/\//, "@import"],
    [/!\[[^\]]*\]\(\s*https?:\/\//, "![](…) image"],
  ];
  for (const [re, what] of ASSET_FETCHES) {
    check(
      !re.test(text),
      `${where}: ${what} fetches from a third party. Every sample must be self-contained — a reader's browser should never contact anybody to RENDER one. Outbound <a href> links are fine.`,
    );
  }
  check(
    !/data:image/.test(text),
    `${where}: an image inlined as data:. A picture is a file of the bundle, referenced by a relative path, stored once (lib/images.mjs).`,
  );
  check(
    text.includes("SPDX-License-Identifier: Apache-2.0"),
    `${where}: no SPDX identifier.`,
  );
}

/**
 * The published guides, content/docs, content/docs-developers, and the
 * embed, templates, design systems and GitHub guides filed beside them, are not
 * samples, but they are checked like them, and by the same rules: what makes
 * one a good document to read and comment on in the viewer makes the other one.
 */
function guideRules(name) {
  return (source, report) => {
    // Comments never render, and the guide's own header describes these very
    // rules in their own syntax, so the checks read the markup without them.
    const text = source.replace(/<!--[\s\S]*?-->/g, "");
    // Each guide is published through the CLI, so it arrives sandboxed, and
    // the first thing a newcomer would meet is a prompt to trust it. Hence no
    // script at all, and no inline handler, which is a script by another name.
    report(
      !/<script/i.test(text),
      `${name} must contain NO script: it is published through the CLI, so a script would greet every newcomer with a trust prompt.`,
    );
    report(
      !/<[^>]*\son[a-z]+\s*=/i.test(text),
      `${name} must contain no inline on…= handler: it is a script, and the guide runs none.`,
    );
    // Each chapter is what a comment anchors to. One without an id scopes its
    // comments to <body>, where any edit above shifts them all.
    const chapters = text.match(/<[a-z]+\b[^>]*\bclass="chapter\b[^>]*>/g) || [];
    const anonymous = chapters.filter((tag) => !/\bid="[^"]+"/.test(tag));
    report(
      chapters.length >= 3 && anonymous.length === 0,
      `${name} has ${chapters.length} chapters, ${anonymous.length} without an id: a chapter's comments anchor to its id.`,
    );
    // The guide is prose, so it must never look like a deck. A run of sibling
    // id-bearing <section>s is how the viewer finds slides (viewer/deck.ts),
    // and whether it then pages depends only on the reader's window height —
    // on a laptop these chapters ARE about a screen tall. So the shape a deck
    // has is ruled out here, rather than measured on one screen.
    report(
      !/<(?:section|article)\b/.test(text) && !/\bclass="(?:[^"]*\s)?slide(?:\s[^"]*)?"/.test(text),
      `${name} must not use <section>, <article> or a "slide" class: those are what make the viewer treat a document as slides.`,
    );
    // The universal rule stops third-party fetches. This one is stricter: a
    // guide still carrying its own stylesheet may fetch this deployment's own
    // typeface and nothing else. A published one has no stylesheet to ask.
    const urls = [...text.matchAll(/url\(\s*['"]?([^'")\s]+)/g)].map((m) => m[1]);
    const strays = urls.filter((url) => !url.startsWith("/fonts/"));
    report(
      strays.length === 0,
      `${name} fetches ${strays.join(", ")}: the only url() it may use is the deployment's own /fonts/.`,
    );
    // How the guides are written: docs/development/writing-guides.md. Each rule
    // below stops one way they grew to 26 minutes of reading.
    const body = text.replace(/<head\b[\s\S]*?<\/head>|<svg\b[\s\S]*?<\/svg>/g, " ");
    guides.set(name, {
      ids: new Set([...body.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1])),
      links: [...body.matchAll(/\shref="([^"]+)"/g)].map((m) => m[1]),
    });
    const budget = GUIDE_WORDS[name];
    const words = countWords(body);
    report(!budget || words <= budget, `${name} has ${words} words, over its ${budget}. Take something out, or put the fact in the guide that owns it.`);
    if (name in GUIDE_WORDS) {
      for (const [, item] of body.matchAll(/<(?:li|dd)\b[^>]*>([\s\S]*?)<\/(?:li|dd)>/g)) {
        const n = countWords(item);
        report(n <= 45, `${name} has a bullet of ${n} words, over 45: "${plain(item).slice(0, 60)}…". Split it, or say less.`);
      }
      // A guide wears Bikeshed's own design and adds nothing to it, so a change there reaches every guide.
      const sheets = [...text.matchAll(/<link\b[^>]*\brel="stylesheet"[^>]*>/g)].map((m) => m[0].match(/\bhref="([^"]*)"/)?.[1]);
      report(
        sheets.join(" ") === "_design/design.css guide.css" && !/<style\b|<[a-z][^<>]*\sstyle\s*=/i.test(text),
        `${name} must link _design/design.css then guide.css, and have no style of its own: what a guide needs goes in the design's components/guide/guide.css.`,
      );
      // Labels the stylesheet sets apart still need a space between them, or a crawler and an agent read "Publisha plan".
      const joined = body.match(/[^<>]{0,20}<\/(?:b|i|strong|span|em)><(?:b|i|strong|span|em)\b[^>]*>[^<]{0,20}/);
      report(!joined, `${name}: "${joined?.[0]}" reads as one word without the stylesheet. Put a space between the two elements.`);
      // And speaks in its voice. Code, keys and commands are quoted as they are typed.
      const spoken = plain(body.replace(/<(code|pre|kbd)\b[\s\S]*?<\/\1>/g, " ").replace(/&quot;|&#39;|&apos;/g, "'"));
      for (const [pattern, why] of GUIDE_VOICE) {
        const at = spoken.search(pattern);
        report(at < 0, `${name}: "…${spoken.slice(Math.max(0, at - 25), at + 35)}…" ${why} (the design's VOICE.md).`);
      }
    }
  };
}

/** The most words a guide may show, and no limit for the reference. One not listed here is not published yet. */
const GUIDE_WORDS = {
  docs: 1000,
  "docs-publish": 1000,
  "docs-review": 900,
  "docs-sharing": 1100,
  "docs-agents": 1000,
  "docs-present": 900,
  "docs-meetings": 600,
  "docs-templates": 900,
  "docs-design-systems": 1100,
  "docs-embed": 700,
  "docs-developers": 1500,
  "docs-github": 1100,
  "docs-github-developers": 1300,
  "docs-reference": null,
};

/** What the design's VOICE.md rules out that a pattern can find. The rest of it takes a reader. */
const GUIDE_VOICE = [
  [/['"]/, "has a straight quote; prose uses curly ones"],
  [/!/, "has an exclamation mark"],
  [/\b(?:two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\b/i, "spells a number out; write the digit"],
  [/\b(?:click|tap)(?:s|ped|ping|ed|ing)?\b/i, "names the gesture; choose a control instead"],
  [/\b(?:log ?in|log ?out|logged (?:in|out))\b/i, "says log in; Bikeshed says sign in"],
  [/\b(?:unlisted|snapshots?|redlines?|tutorials?|assistants?)\b/i, "uses a word the glossary avoids"],
  [/\b(?:simply|seamless(?:ly)?|effortless(?:ly)?)\b/i, "tells the reader how easy it is"],
];

/** The stylesheet every guide carries a copy of. */
const GUIDE_CSS = "designs/quiet-and-classic/bikeshed/bundle/components/guide/guide.css";

/** What each guide links to and can be linked at, gathered as each is read. */
const guides = new Map();

const plain = (html) => html.replace(/<[^>]+>/g, " ").replace(/&[a-z]+;|&#\d+;/g, " ").replace(/\s+/g, " ").trim();
const countWords = (html) => plain(html).split(" ").filter((word) => /[\p{L}\p{N}]/u.test(word)).length;

/** The guide and section an address names, or null when it names no guide. */
function guideAt(href, from) {
  const [path, section] = href.split("#");
  const name = path === "" ? from : path === "/docs" ? "docs" : path === "/docs/developers" ? "docs-developers" : path.match(/^\/d\/(docs[a-z-]*)$/)?.[1];
  return name ? { name, section } : null;
}

/** A link to a guide or a section that isn't there is a dead end nobody reports. One stylesheet, the design's, keeps the guides one set. */
function checkGuidesTogether() {
  const css = readFileSync(join(CONTENT, GUIDE_CSS), "utf8");
  // One column for words, tables and figures alike: the only width in it is the column's.
  const caps = css.replace(/\/\*[\s\S]*?\*\/|@media[^{]*/g, "").match(/max-(?:width|inline-size)\s*:(?!\s*(?:60rem|none)\s*[;}])[^;}]+|[\d.]ch\b/g) ?? [];
  check(caps.length === 0, `${GUIDE_CSS}: ${caps.join(", ")} gives something a width narrower than the 60rem column.`);
  for (const name of Object.keys(GUIDE_WORDS)) check(guides.has(name), `${name}: listed in GUIDE_WORDS, but content/${name} is missing.`);
  for (const [name, guide] of guides) {
    for (const href of guide.links) {
      const to = guideAt(href, name);
      if (!to) continue;
      const target = guides.get(to.name);
      check(target && (!to.section || target.ids.has(to.section)), `${name} links to ${href}, which is not there.`);
      check(!(name in GUIDE_WORDS) || to.name in GUIDE_WORDS, `${name} links to ${href}, a guide that is not published.`);
    }
    if (!(name in GUIDE_WORDS)) continue;
    const own = join(CONTENT, name, "bundle", "guide.css");
    check(existsSync(own) && readFileSync(own, "utf8") === css, `${name}/guide.css is not a copy of content/${GUIDE_CSS}. Change that one, then copy it.`);
  }
}

const EXPECTATIONS = {
  "bikeshed-tour": (text, report) => {
    // The SCRIPTED half of the trust condition.
    report(
      /<script/.test(text),
      "bikeshed-tour must contain a script: it is the sample that proves the trust prompt appears.",
    );
    report(
      text.includes('id="dot-nav"') && /<nav id="dot-nav"[^>]*>\s*<\/nav>/.test(text),
      "bikeshed-tour's #dot-nav must stay EMPTY in the markup: it is the sample for the editor's generated-container marking.",
    );
    const details = (text.match(/<details>/g) || []).length;
    report(details >= 6, `bikeshed-tour has ${details} <details>; it needs several, and at least one nested, to exercise recursive rehydration.`);
    report(
      /<details>[\s\S]*?<details>/.test(text),
      "bikeshed-tour must contain a NESTED <details>: rehydration opens every collapsed ancestor, not just the nearest.",
    );
    const svgs = (text.match(/<svg/g) || []).length;
    report(svgs >= 3, `bikeshed-tour has ${svgs} inline SVG; it needs several to exercise per-diagram SVG export.`);
    report(text.includes("@media print"), "bikeshed-tour must carry a print stylesheet.");
  },
  "deck-quarter-review": (text, report) => {
    // The DECK. The navigator is gated on slides measuring about one viewport
    // tall, so shortening these does not make the sample worse — it makes it
    // stop being the thing it is here to be, with nothing else noticing.
    report(
      /min-height:\s*100vh/.test(text),
      "deck-quarter-review's slides must be a viewport tall: that measurement is the only thing that makes the slide navigator appear.",
    );
    // Every sizing rule has to live on the CONTAINER, because a thumbnail
    // reproduces a slide's ancestors precisely so rules like this still apply.
    report(
      /\.deck\s*>\s*section\s*\{/.test(text),
      "deck-quarter-review must size its slides through `.deck > section`: a container-scoped rule is what the preview's ancestor chain exists to reproduce.",
    );
    report(
      (text.match(/<section id="/g) || []).length >= 6,
      "deck-quarter-review needs its sections: they are the slides, and they are what comments anchor to.",
    );
    // A third proof of the trust prompt would be noise; a deck that renders
    // identically either way is what makes this a demonstration of NAVIGATION.
    report(
      !/<script/.test(text),
      "deck-quarter-review must contain NO script: it demonstrates the deck navigator, and it can only do that cleanly if it renders the same trusted or not.",
    );
  },
  "deck-animated": (text, report) => {
    // The deck whose slides previewed blank. Each pattern below is a different
    // reason a thumbnail can show a slide's first frame instead of its last, so
    // losing any one of them stops the sample proving that fix.
    report(
      /<script/.test(text),
      "deck-animated must contain a script: it is what stacks the slides and moves `.active`, the state a preview never runs.",
    );
    report(
      /height:\s*100vh/.test(text),
      "deck-animated's slides must be a viewport tall, or the navigator and its thumbnails never appear.",
    );
    report(
      /\.js \.slide \.anim\s*\{\s*opacity:\s*0;?\s*\}/.test(text) &&
        // `none` excluded: the reduced-motion rule names the same selector.
        /\.js \.slide\.active \.anim\s*\{[^}]*animation:\s*(?!none\b)[\w-]+\s/.test(text),
      "deck-animated needs content hidden at opacity:0 that animates in only under `.slide.active`.",
    );
    report(
      /\.js \.slide \.bar\s*\{[^}]*width:\s*0/.test(text) &&
        /\.js \.slide\.active \.bar\s*\{[^}]*width:\s*var\(--w\)/.test(text),
      "deck-animated needs bars that start at width:0 and fill only under `.slide.active`: a final state that forcing opacity cannot reach.",
    );
    report(
      /\.badge\s*\{[^}]*animation:[^;}]*\d(?:\.\d+)?s[^;}]*\d(?:\.\d+)?s[^;}]*\bboth\b/.test(text),
      "deck-animated needs a delayed animation with fill-mode `both`, which holds its element invisible until the delay runs out.",
    );
  },
  "design-review-shortener": (text, report) => {
    // The SCRIPT-FREE half. This is the assertion that matters most in this file.
    report(
      !/<script/.test(text),
      "design-review-shortener must contain NO script: it is the sample that proves a static document never prompts for trust.",
    );
    report(
      (text.match(/<section id="/g) || []).length >= 8,
      "design-review-shortener needs its sections, which are what the open questions anchor to.",
    );
  },
  "markdown-reference": (text, report) => {
    report(
      /^#\s/m.test(text),
      "markdown-reference must use headings: they are what become sections, and sections are what anchors scope to.",
    );
    report(
      /<details>/.test(text) && /<div id="generated">/.test(text),
      "markdown-reference must keep its raw-HTML block: it demonstrates that raw HTML flows through the existing trust model.",
    );
    // The Markdown half of the trust proof. A and B prove both halves for
    // hand-authored HTML; without a script HERE, nothing in the repository
    // demonstrates that a Markdown document's raw HTML obeys the same model.
    report(
      /<script/.test(text),
      "markdown-reference must contain a <script> inside its raw-HTML block: it is the sample that proves the trust model reaches Markdown documents too.",
    );
  },
  ...Object.fromEntries(Object.keys(GUIDE_WORDS).map((name) => [name, guideRules(name)])),
};

for (const name of readdirSync(CONTENT)) {
  const bundle = join(CONTENT, name, "bundle");
  if (!existsSync(bundle)) continue;

  const manifestPath = join(CONTENT, name, "manifest.json");
  check(existsSync(manifestPath), `${name}: no manifest.json.`);
  if (existsSync(manifestPath)) {
    const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
    for (const field of ["title", "entry", "owner"]) {
      check(manifest[field], `${name}/manifest.json: missing "${field}".`);
    }
    // RFC 2606 reserves example.com precisely so documentation cannot name a
    // real address by accident.
    check(
      /@example\.(com|org|net)$/.test(manifest.owner ?? ""),
      `${name}/manifest.json: owner must be an example.com address, never a real one.`,
    );
    for (const viewer of manifest.viewers ?? []) {
      check(
        /@example\.(com|org|net)$/.test(viewer),
        `${name}/manifest.json: viewer "${viewer}" must be an example.com address.`,
      );
    }
  }

  let combined = "";
  const images = [];
  const pages = [];
  for (const file of readdirSync(bundle)) {
    if (IMAGE_FILE.test(file)) {
      images.push({ rel: file, data: readFileSync(join(bundle, file)) });
      continue;
    }
    const text = readFileSync(join(bundle, file), "utf8");
    checkUniversal(name, file, text);
    if (/\.html?$/i.test(file)) pages.push({ rel: file, text });
    // A linked stylesheet is not words; a guide's is compared whole, below.
    if (!/\.css$/i.test(file)) combined += text;
  }
  const credits = existsSync(join(bundle, "CREDITS.md")) ? readFileSync(join(bundle, "CREDITS.md"), "utf8") : null;
  const sampleImages = imageProblems({ item: name, files: images, credits, pages, budget: IMAGE_BUDGET.sample });
  for (const problem of sampleImages.problems) check(false, problem);
  imageBytes += sampleImages.bytes;

  const expect = EXPECTATIONS[name];
  if (expect) {
    expect(combined, (ok, message) => check(ok, message));
  }
}
checkGuidesTogether();

/**
 * The built-in catalogue (SPEC §26): every design system under
 * content/designs/<category>/ and every template under
 * content/templates/<category>/, each category a platform folder named by its
 * folder.json. Where an item is filed is what makes it built in, so a
 * manifest never says so itself.
 * They are published to every account, so they are held to what every sample
 * is held to, file by file at any depth: nothing fetched from another site,
 * no image inlined as data:, an SPDX line; and every picture a file of the
 * bundle that lib/images.mjs passes (sized, without camera metadata,
 * credited, within budget). Categories nest (lib/catalogue-tree.mjs). A font and its licence are binary or upstream
 * text, and are left to tools/build-font.py and NOTICE. The catalogue's own
 * bar, what a template must hold, is functions/test/catalogue.test.js.
 */
const CATALOGUE_TEXT = /\.(?:html?|md|css|svg|json)$/i;
const walk = (dir) =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)).map((f) => join(e.name, f)) : [e.name]));
for (const space of ["designs", "templates"]) {
  for (const stray of strays(CONTENT, space)) {
    check(false, `${stray}: under a space, a directory is a category (with a folder.json naming it) or an item (with a manifest.json).`);
  }
  for (const category of catalogueCategories(CONTENT, space)) {
    const where = category.dir.slice(CONTENT.length + 1);
    const name = category.path[category.path.length - 1];
    check(typeof name === "string" && name.trim().length > 0 && name.length <= 120, `${where}/folder.json: "name" must be a folder name.`);
    for (const dir of category.items) {
      const item = dir.slice(CONTENT.length + 1);
      const manifest = JSON.parse(readFileSync(join(dir, "manifest.json"), "utf8"));
      for (const field of ["title", "slug", "entry", "owner", "kind"]) check(manifest[field], `${item}/manifest.json: missing "${field}".`);
      check(!("builtin" in manifest) && !("category" in manifest), `${item}/manifest.json: "builtin" and "category" are gone: an item is built in by being filed in a platform folder.`);
      check(/@example\.(com|org|net)$/.test(manifest.owner ?? ""), `${item}/manifest.json: owner must be an example.com address, never a real one.`);
      const bundle = join(dir, "bundle");
      check(existsSync(join(bundle, manifest.entry ?? "")), `${item}: its entry, ${manifest.entry}, is not in its bundle.`);
      const files = walk(bundle);
      const pages = [];
      for (const file of files.filter((f) => CATALOGUE_TEXT.test(f))) {
        const text = readFileSync(join(bundle, file), "utf8");
        checkUniversal(item, file, text);
        if (/\.html?$/i.test(file)) pages.push({ rel: file, text });
      }
      const images = files.filter((f) => IMAGE_FILE.test(f) && !f.startsWith("fonts/")).map((rel) => ({ rel, data: readFileSync(join(bundle, rel)) }));
      // A method is the template's: short enough to follow, and named by the making part that sends an agent to it.
      if (existsSync(join(bundle, "METHOD.md"))) {
        const lines = readFileSync(join(bundle, "METHOD.md"), "utf8").split("\n").length;
        check(lines <= 200, `${item}/METHOD.md: ${lines} lines, over 200.`);
        const agents = existsSync(join(bundle, "AGENTS.md")) ? readFileSync(join(bundle, "AGENTS.md"), "utf8") : "";
        check(/^<making-a-document>$(?:(?!^<\/making-a-document>$)[\s\S])*METHOD\.md/m.test(agents), `${item}: has a METHOD.md its AGENTS.md making part never sends an agent to.`);
      }
      // A built-in template's AGENTS.md is written as every new template's is: its two parts in their tags (SPEC §26).
      if (manifest.kind === "template") {
        const agents = existsSync(join(bundle, "AGENTS.md")) ? readFileSync(join(bundle, "AGENTS.md"), "utf8") : "";
        for (const tag of ["making-a-document", "working-on-the-document"]) {
          check(new RegExp(`^<${tag}>$[\\s\\S]+^</${tag}>$`, "m").test(agents), `${item}/AGENTS.md: its ${tag} part is not between <${tag}> and </${tag}>, each on a line of its own.`);
        }
      }
      const credits = existsSync(join(bundle, "CREDITS.md")) ? readFileSync(join(bundle, "CREDITS.md"), "utf8") : null;
      const checked = imageProblems({ item, files: images, credits, pages, budget: manifest.kind === "design" ? IMAGE_BUDGET.design : IMAGE_BUDGET.template });
      for (const problem of checked.problems) check(false, problem);
      imageBytes += checked.bytes;
    }
  }
}
// A deck's page is written by the deck kit from its deck.json; a page edited by hand drifts from it, as a policy file would.
for (const path of buildDecks(join(CONTENT, "templates"))) check(false, `${path}: differs from what its deck.json makes; change deck.json and run node tools/build-decks.mjs`);
check(imageBytes <= IMAGE_BUDGET.total, `content: ${(imageBytes / 1048576).toFixed(1)} MB of images in all, over ${IMAGE_BUDGET.total / 1048576} MB`);

if (problems.length > 0) {
  console.error(`sample content (${problems.length} problem(s)):`);
  for (const problem of problems) console.error(`  ${problem}`);
  process.exit(1);
}

console.log("content: every sample still demonstrates what it is there for");
