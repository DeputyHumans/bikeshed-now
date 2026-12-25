// SPDX-License-Identifier: Apache-2.0
// Every built-in design system and template meets the catalogue's bar, and an invoice adds up (SPEC §25, §26).

const test = require("node:test");
const assert = require("node:assert/strict");
const { existsSync, readdirSync, readFileSync, statSync } = require("node:fs");
const { join, relative } = require("node:path");

const { compileDesignBundle } = require("../lib/lib/design/bundle.js");
const { externalFetches } = require("../lib/lib/design/fetches.js");
const { vocabularyDeclarations, deriveVocabulary } = require("../lib/lib/design/vocabulary.js");
const { credentialIn } = require("../lib/lib/credentials.js");
const { makingPart, workingPart } = require("../lib/lib/instructions.js");
const { describePage } = require("../lib/lib/describe.js");

const ROOT = join(__dirname, "..", "..");
const DESIGNS = join(ROOT, "content", "designs");
const TEMPLATES = join(ROOT, "content", "templates");
// Each category is a folder of the platform tree, named by its folder.json (SPEC §26).
// Categories nest: Pitch and present holds Fundraising and Sales (scripts/lib/catalogue-tree.mjs).
const categoryDirs = (root) =>
  readdirSync(root).map((c) => join(root, c)).filter((c) => existsSync(join(c, "folder.json"))).flatMap((c) => [c, ...categoryDirs(c)]);
const folderName = (dir) => JSON.parse(readFileSync(join(dir, "..", "folder.json"), "utf8")).name;

const walk = (dir) =>
  readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
const bundleOf = (dir) => walk(join(dir, "bundle")).map((abs) => ({ rel: relative(join(dir, "bundle"), abs).split("\\").join("/"), data: readFileSync(abs) }));
const itemDirs = (root) => categoryDirs(root).flatMap((c) => readdirSync(c).map((n) => join(c, n))).filter((d) => existsSync(join(d, "manifest.json")));
const designDirs = itemDirs(DESIGNS);
const templateDirs = itemDirs(TEMPLATES);
const manifestOf = (dir) => JSON.parse(readFileSync(join(dir, "manifest.json"), "utf8"));
const vocabulary = new Set(
  vocabularyDeclarations(deriveVocabulary({ colors: new Map(), typography: new Map(), rounded: new Map(), spacing: new Map(), components: new Map(), symbolTable: new Map() })).map(([n]) => n),
);

test("every built-in category is a named folder that holds something, named once", () => {
  for (const root of [DESIGNS, TEMPLATES]) {
    const dirs = categoryDirs(root);
    const names = dirs.map((d) => JSON.parse(readFileSync(join(d, "folder.json"), "utf8")).name);
    assert.ok(names.every((n) => typeof n === "string" && n.trim() && n.length <= 120), names.join(", "));
    assert.equal(new Set(names).size, names.length, `a category name is used twice: ${names.join(", ")}`);
    for (const d of dirs) assert.ok(readdirSync(d).some((n) => existsSync(join(d, n, "manifest.json")) || existsSync(join(d, n, "folder.json"))), `${relative(ROOT, d)} is empty`);
  }
  // Every directory under a space is a category; nothing sits loose beside them.
  for (const root of [DESIGNS, TEMPLATES]) {
    for (const n of readdirSync(root)) assert.ok(existsSync(join(root, n, "folder.json")), `${relative(ROOT, join(root, n))} has no folder.json`);
  }
});

test("every built-in design system compiles with no error and no warning, and its slug is used once", async () => {
  const slugs = designDirs.map((d) => manifestOf(d).slug);
  assert.equal(new Set(slugs).size, slugs.length);
  assert.ok(designDirs.length >= 10, `${designDirs.length} designs`);
  for (const dir of designDirs) {
    const m = manifestOf(dir);
    assert.equal(m.kind, "design", m.slug);
    assert.ok(!("builtin" in m) && !("category" in m), `${m.slug}: a built-in is where it is filed, not a field`);
    const made = await compileDesignBundle({ files: bundleOf(dir), fallbackTitle: m.title });
    assert.ok(!("error" in made), `${m.slug}: ${made.error}`);
    const notable = made.compiled.findings.filter((f) => f.severity !== "info").map((f) => `${f.rule}: ${f.message}`);
    assert.deepEqual(notable, [], m.slug);
  }
});

test("the Bikeshed design is the app's own palette", () => {
  // A design that drifted from the app's tokens would dress documents in a Bikeshed that is not.
  const source = readFileSync(join(DESIGNS, "quiet-and-classic", "bikeshed", "bundle", "DESIGN.md"), "utf8");
  const tokens = readFileSync(join(ROOT, "app", "src", "brand", "tokens.ts"), "utf8");
  const token = (name) => new RegExp(`\\b${name}: "([^"]+)"`).exec(tokens)[1];
  const colour = (role) => new RegExp(`^  ${role}: "([^"]+)"`, "m").exec(source)[1].toLowerCase();
  assert.equal(colour("primary"), token("accent"));
  assert.equal(colour("on-primary"), token("onAccent"));
  assert.equal(colour("secondary"), token("annotation"));
  assert.equal(colour("surface"), token("bg"));
  assert.equal(colour("on-surface"), token("ink"));
  assert.equal(colour("error"), token("danger"));
  assert.equal(colour("outline"), token("line"));
});

test("the Bikeshed design's mark reaches every document it dresses, as --logo", async () => {
  const dir = join(DESIGNS, "quiet-and-classic", "bikeshed");
  const made = await compileDesignBundle({ files: bundleOf(dir), fallbackTitle: "Bikeshed" });
  const mark = readFileSync(join(dir, "bundle", "logo", "bikeshed-mark.svg"));
  const copied = made.compiled.output.find((f) => f.rel === "_design/graphics/logo/bikeshed-mark.svg");
  assert.ok(copied && copied.data.equals(mark), made.compiled.output.map((f) => f.rel).join(", "));
  assert.match(made.compiled.css, /\n  --logo: url\("graphics\/logo\/bikeshed-mark\.svg"\);\n/);
  // What a document wearing it is given is every _design/ file of the version, the mark among them.
  assert.ok(made.files.some((f) => f.rel === "_design/graphics/logo/bikeshed-mark.svg"));
});

test("every other built-in design brings an effects layer and a sample logo for each ground, and Accessible moves nothing", async () => {
  for (const dir of designDirs.filter((d) => manifestOf(d).slug !== "design-bikeshed")) {
    const m = manifestOf(dir);
    assert.ok(existsSync(join(dir, "bundle", "effects.css")), `${m.slug}: no effects.css`);
    const made = await compileDesignBundle({ files: bundleOf(dir), fallbackTitle: m.title });
    const css = made.compiled.css;
    // A template draws the logo on the page, on a dark page and on the brand ground.
    for (const p of ["--logo", "--logo-dark", "--logo-on-primary"]) {
      assert.match(css, new RegExp(`\\n  ${p}: url\\("graphics/[^"]+\\.svg"\\);\\n`), `${m.slug}: ${p}`);
    }
    // Every graphic design.css names, in either scheme, is a file the document is given.
    for (const [, rel] of css.matchAll(/url\("graphics\/([^"]+)"\)/g)) {
      assert.ok(made.files.some((f) => f.rel === `_design/graphics/${rel}`), `${m.slug}: ${rel} is named but not given`);
    }
  }
  const accessible = designDirs.find((d) => manifestOf(d).slug === "design-accessible");
  const { compiled } = await compileDesignBundle({ files: bundleOf(accessible), fallbackTitle: "Accessible" });
  assert.match(compiled.css, /\n  --motion-enter: none;\n  --motion-ambient: none;\n/);
  assert.match(compiled.css, /\n  --duration-fast: 0ms;\n  --duration-normal: 0ms;\n/);
  assert.doesNotMatch(compiled.css, /@keyframes/, "Accessible animates nothing");
});

/** The scripts of a page a template may not carry: one written into it, or one that is not a file of the template's own (ADR 0064). */
const strayScripts = (html, own) =>
  [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)(?:<\/script\s*>|$)/gi)]
    .filter(([, attributes, body]) => body.trim() !== "" || !own.includes(/\ssrc\s*=\s*"([^"]+)"/i.exec(attributes)?.[1]))
    .map(([tag]) => tag);

test("a template's script is a file of its own, or it is found", () => {
  const own = ["index.html", "lido/components/navigation/menu.js"];
  assert.deepEqual(strayScripts('<p>x</p><script src="lido/components/navigation/menu.js" defer></script>', own), []);
  for (const bad of ["<script>go()</script>", '<script src="lido/menu.js"></script>', '<script src="https://x.example/a.js"></script>', '<script src="lido/components/navigation/menu.js">go()</script>', "<SCRIPT>go()"]) {
    assert.equal(strayScripts(bad, own).length, 1, bad);
  }
});

test("every built-in template meets the bar", () => {
  assert.ok(templateDirs.length >= 6, `${templateDirs.length} templates`);
  const designs = new Set(designDirs.map((d) => d.split("/").pop()));
  for (const dir of templateDirs) {
    const m = manifestOf(dir);
    const where = relative(ROOT, dir);
    assert.equal(m.kind, "template", where);
    assert.ok(!("builtin" in m) && !("category" in m), `${where}: a built-in is where it is filed, not a field`);
    assert.ok(folderName(dir).trim(), `${where}: a category with no name`);
    assert.ok(designs.has(m.design), `${where}: design ${m.design}`);
    assert.ok(typeof m.description === "string" && m.description.length > 20, `${where}: description`);
    const files = bundleOf(dir);
    const page = files.find((f) => f.rel === m.entry);
    assert.ok(page, `${where}: no ${m.entry}`);
    for (const f of files) {
      if (/\.(html?|md|css|svg)$/.test(f.rel)) assert.deepEqual(externalFetches(f.data.toString()), [], `${where}/${f.rel} loads from another site`);
    }
    // Its instructions for agents: two parts, each lean, nothing secret.
    const agents = files.find((f) => f.rel === "AGENTS.md")?.data.toString();
    assert.ok(agents, `${where}: no AGENTS.md`);
    assert.equal(credentialIn(agents), null, `${where}: AGENTS.md`);
    const making = makingPart(agents);
    const working = workingPart(agents);
    assert.ok(making && working, `${where}: AGENTS.md needs both parts`);
    assert.ok(making.split("\n").length <= 25, `${where}: the making part is ${making.split("\n").length} lines`);
    assert.ok(working.split("\n").length <= 27, `${where}: the working part is ${working.split("\n").length} lines`);
    assert.ok((working.match(/^## /gm) ?? []).length <= 4, `${where}: the working part has more than four headings`);
    const text = page.data.toString();
    if (m.entry.endsWith(".html")) {
      assert.match(text, /<link rel="stylesheet" href="_design\/design\.css">/, `${where}: links its design`);
      assert.match(text, /<title>[^<]+<\/title>/, `${where}: <title>`);
      assert.ok(describePage("html", text), `${where}: <meta name="description">`);
      assert.deepEqual(strayScripts(text, files.map((f) => f.rel)), [], `${where}: a script that is not a file of its own`);
      assert.doesNotMatch(text, /<[^>]*\son[a-z]+\s*=/i, `${where}: an inline handler`);
      const style = (text.match(/<style[^>]*>([\s\S]*?)<\/style>/i) ?? [, ""])[1];
      assert.doesNotMatch(style, /#[0-9a-fA-F]{3,8}\b|\brgba?\(|\bhsla?\(/, `${where}: a literal colour; style through the vocabulary`);
      const own = new Set([...style.matchAll(/(--[a-z0-9-]+)\s*:/g)].map((x) => x[1]));
      const unknown = [...new Set([...style.matchAll(/var\((--[a-z0-9-]+)/g)].map((x) => x[1]))].filter((n) => !vocabulary.has(n) && !own.has(n));
      assert.deepEqual(unknown, [], `${where}: custom properties the vocabulary does not define`);
      // Chrome's print dialog lays a Letter page out about 740 px wide, so a phone rule
      // not limited to screens laid the Invoice out for a phone on paper, two pages.
      assert.deepEqual(style.match(/@media\s*\((?:max|min)-width[^)]*\)/g) ?? [], [], `${where}: a width rule applies on paper too; say screen`);
      // An italic is the text face's own (D-29): a display, headline or title role is often a face with no italic, so a rule that
      // slants one sets the text family, whose true italic every design ships, or the browser fakes a slant.
      for (const [rule] of style.matchAll(/[^{}]+\{[^}]*\}/g)) {
        if (/font-style:\s*italic/.test(rule) && /font:\s*var\(--type-(?:display|headline|title)-/.test(rule)) {
          assert.match(rule, /font-family:\s*var\(--font-body\)/, `${where}: an italic on a display, headline or title role is faked where that face has none; set font-family: var(--font-body)`);
        }
      }
      // A link left to the browser shows in its own blue, whatever the design says.
      if (/<a\s/i.test(text)) assert.match(style, /(^|[\s,}])a\s*\{[^}]*color:\s*var\(--color-/m, `${where}: links are styled through the vocabulary`);
    } else {
      assert.ok(describePage("markdown", text), `${where}: a first paragraph saying whose review it serves`);
    }
  }
});

/** Money in cents, from "1,200.00" or "−4,000.00". */
const cents = (s) => Math.round(Number(s.replace(/[,\s]/g, "").replace("\u2212", "-")) * 100);

test("the invoice's every amount is its quantity times its price, and its totals add up", () => {
  const html = readFileSync(join(TEMPLATES, "sell-and-bill", "invoice", "bundle", "index.html"), "utf8");
  const rows = [...html.matchAll(/<tr>\s*<td class="desc">([\s\S]*?)<\/td>\s*<td class="num qty">([\d,]+)<\/td><td class="num unit">([\d,.]+)<\/td><td class="num">([\d,.]+)<\/td>/g)];
  assert.equal(rows.length, 9);
  let subtotal = 0;
  let taxable = 0;
  for (const [, desc, qty, unit, amount] of rows) {
    const q = Number(qty.replace(/,/g, ""));
    assert.equal(Math.round(q * cents(unit)), cents(amount), `${desc.replace(/<[^>]+>/g, " ").trim()}: ${qty} × ${unit}`);
    subtotal += cents(amount);
    if (/Taxable/.test(desc)) taxable += cents(amount);
  }
  const cell = (label) => cents(new RegExp(`<th scope="row">${label}[^<]*</th><td>([^<]+)</td>`).exec(html)[1]);
  assert.equal(cell("Subtotal"), subtotal);
  const taxes = [...html.matchAll(/<th scope="row">[^<]*tax ([\d.]+)% <span class="base">on&nbsp;([\d,.]+)<\/span><\/th><td>([\d,.]+)<\/td>/g)];
  assert.equal(taxes.length, 2);
  let tax = 0;
  for (const [, rate, base, amount] of taxes) {
    assert.equal(cents(base), taxable, "tax is charged on the taxable lines");
    assert.equal(Math.round((cents(base) * Number(rate)) / 100), cents(amount), `${rate}% of ${base}`);
    tax += cents(amount);
  }
  assert.equal(cell("Total"), subtotal + tax);
  assert.equal(cell("Amount(?: |&nbsp;)due \\(USD\\)"), cell("Total") + cell("Deposit,"));
  assert.match(html, /\$12,564\.80/, "the amount due in the header matches");
});

test("the quote's lines, taxes, optional line and payment schedule all add up", () => {
  const html = readFileSync(join(TEMPLATES, "sell-and-bill", "quote", "bundle", "index.html"), "utf8");
  const rows = [...html.matchAll(/<tr( class="optional")?>\s*<td class="desc">([\s\S]*?)<\/td>\s*<td class="num qty">([\d,]+)<\/td><td class="num unit">([\d,.]+)<\/td><td class="num">([\d,.]+)<\/td>/g)];
  assert.equal(rows.length, 7);
  let subtotal = 0;
  let taxable = 0;
  let optional = 0;
  for (const [, opt, desc, qty, unit, amount] of rows) {
    assert.equal(Math.round(Number(qty.replace(/,/g, "")) * cents(unit)), cents(amount), `${desc.replace(/<[^>]+>/g, " ").trim()}: ${qty} × ${unit}`);
    if (opt) optional += cents(amount);
    else subtotal += cents(amount);
    if (!opt && /Taxable/.test(desc)) taxable += cents(amount);
  }
  const cell = (label) => cents(new RegExp(`<th scope="row">${label}[^<]*</th><td>([^<]+)</td>`).exec(html)[1]);
  assert.equal(cell("Subtotal"), subtotal, "the optional line is not in the subtotal");
  const taxes = [...html.matchAll(/<th scope="row">[^<]*tax ([\d.]+)% <span class="base">on&nbsp;([\d,.]+)<\/span><\/th><td>([\d,.]+)<\/td>/g)];
  assert.equal(taxes.length, 2);
  let tax = 0;
  for (const [, rate, base, amount] of taxes) {
    assert.equal(cents(base), taxable, "tax is charged on the taxable lines");
    assert.equal(Math.round((cents(base) * Number(rate)) / 100), cents(amount), `${rate}% of ${base}`);
    tax += cents(amount);
  }
  const total = cell("Total \\(USD\\)");
  assert.equal(total, subtotal + tax);
  assert.equal(cents(/With the optional[^:]*: ([\d,.]+)\./.exec(html)[1]), total + optional, "the total with the optional line, untaxed");
  const schedule = [...html.matchAll(/<th scope="row">[^<]*, (\d+)%<\/th><td class="num">([\d,.]+)<\/td>/g)];
  assert.deepEqual(schedule.map(([, share]) => Number(share)), [40, 40, 20]);
  for (const [, share, amount] of schedule) assert.equal(cents(amount), Math.round((total * Number(share)) / 100), `${share}% of the total`);
  assert.equal(schedule.reduce((n, [, , amount]) => n + cents(amount), 0), total, "the payments come to the total");
  assert.match(html, /<span class="amount">\$11,510\.40<\/span>/, "and the total at the top matches");
});
