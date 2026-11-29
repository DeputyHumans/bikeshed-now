// SPDX-License-Identifier: Apache-2.0
// A DESIGN.md compiles to a design.css made only of validated values, with Bikeshed's rules beside the library's (SPEC §25).

const test = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync, writeFileSync } = require("node:fs");
const { join } = require("node:path");

const { compileDesign, DESIGN_CSS, DESIGN_COMPILER_VERSION } = require("../lib/lib/design/compile.js");
const { readVoice } = require("../lib/lib/design/voice.js");
const { deriveVocabulary, wcagContrast, resolved } = require("../lib/lib/design/vocabulary.js");

const ACME = join(__dirname, "fixtures", "design", "acme");
const acmeSource = readFileSync(join(ACME, "DESIGN.md"), "utf8");
const FONT_SHEET = '@font-face { font-family: "Acme Sans"; src: url("AcmeSans-Regular.woff2") format("woff2"); font-weight: 400 700; font-style: normal; }\n';

function acmeFiles(extra = {}) {
  return new Map(
    Object.entries({
      "DESIGN.md": acmeSource,
      "fonts/fonts.css": FONT_SHEET,
      "fonts/AcmeSans-Regular.woff2": "wOF2 test bytes",
      "components/button.html": "<button>Pay</button>",
      ...extra,
    }).map(([k, v]) => [k, Buffer.isBuffer(v) ? v : Buffer.from(v)]),
  );
}

const compile = (source, files) => compileDesign({ source, files: files ?? new Map([["DESIGN.md", Buffer.from(source)]]) });
const minimal = (front, body = "## Overview\n\nPlain.\n") => `---\nversion: alpha\nname: T\n${front}\n---\n\n${body}`;

test("the Acme design compiles to exactly the golden stylesheet", async () => {
  // The compiled bytes are a version's bytes: a change here mints a new
  // version of every document a design is applied to after it, so it is a
  // change to make on purpose, with DESIGN_COMPILER_VERSION moved.
  const c = await compileDesign({ source: acmeSource, files: acmeFiles() });
  const golden = join(ACME, "design.css");
  if (process.env.BIKESHED_WRITE_GOLDEN) writeFileSync(golden, c.css);
  assert.equal(c.css, readFileSync(golden, "utf8"));
  assert.equal(DESIGN_COMPILER_VERSION, 1);
  assert.equal(c.blocking, false);
  assert.equal(c.hasTokens, true);
  assert.equal(c.name, "Acme");
  assert.deepEqual(c.output.map((o) => o.rel), [DESIGN_CSS, "_design/fonts/AcmeSans-Regular.woff2"]);
  assert.equal(c.output[1].data.toString(), "wOF2 test bytes");
});

test("a colour the vocabulary reads is not reported as orphaned", async () => {
  const c = await compileDesign({ source: acmeSource, files: acmeFiles() });
  assert.deepEqual(c.findings.filter((f) => f.rule === "orphaned-tokens"), []);
  // Negative control: a colour nothing reads still is.
  const extra = acmeSource.replace('  outline: "#C9D1DB"\n', '  outline: "#C9D1DB"\n  unused-teal: "#0F8B8D"\n');
  const d = await compileDesign({ source: extra, files: acmeFiles({ "DESIGN.md": extra }) });
  assert.ok(d.findings.some((f) => f.rule === "orphaned-tokens" && f.path === "colors.unused-teal"), JSON.stringify(d.findings));
});

test("an author's own colour takes its dark value in the dark scheme, and its light one in print", async () => {
  // A real-agent trial found a colour outside the vocabulary kept its light value in dark mode.
  const own = acmeSource
    .replace('  outline: "#C9D1DB"\n  dark:\n', '  outline: "#C9D1DB"\n  secondary-container: "#E8F0FA"\n  dark:\n    secondary-container: "#1B2A3A"\n');
  assert.notEqual(own, acmeSource);
  const c = await compileDesign({ source: own, files: acmeFiles({ "DESIGN.md": own }) });
  const dark = /@media \(prefers-color-scheme: dark\) \{([\s\S]*?)\n\}/.exec(c.css)[1];
  const print = /@media print \{([\s\S]*?)\n\}/.exec(c.css)[1];
  assert.match(dark, /--color-secondary-container: #1b2a3a;/i);
  assert.match(print, /--color-secondary-container: #e8f0fa;/i);
  assert.deepEqual(c.findings.filter((f) => f.rule === "orphaned-tokens"), [], "its dark value is used, so it is not orphaned");
});

test("a design without a dark scheme is light only, and prints as it is", async () => {
  const c = await compile(minimal('colors:\n  primary: "#1A4D8F"'));
  assert.match(c.css, /color-scheme: light;/);
  assert.doesNotMatch(c.css, /prefers-color-scheme: dark/);
  assert.doesNotMatch(c.css, /@media print/);
  assert.match(c.css, /prefers-reduced-motion: reduce/);
});

test("roles the design leaves out are derived legibly", () => {
  const ds = {
    colors: new Map([["primary", resolved("#2b6cb0")]]),
    typography: new Map(),
    rounded: new Map(),
    spacing: new Map(),
    components: new Map(),
    symbolTable: new Map(),
  };
  const v = deriveVocabulary(ds);
  const ratio = (a, b) => wcagContrast(resolved(a), resolved(b));
  const l = v.colors.light;
  assert.equal(l.surface, "#ffffff");
  assert.ok(ratio(l["on-primary"], l.primary) >= 4.5, `on-primary ${l["on-primary"]}`);
  assert.ok(ratio(l["on-surface-variant"], l.surface) >= 4.5, `on-surface-variant ${l["on-surface-variant"]}`);
  assert.ok(ratio(l.error, l.surface) >= 4.5);
  assert.ok(v.derived.includes("color.light.on-primary"));
  assert.ok(!v.derived.includes("color.light.primary"));
  assert.equal(v.colors.dark, null);
});

test("nothing a token says can close a rule or name an address", async () => {
  const hostile = minimal(
    [
      'colors:\n  primary: "#000000"',
      "typography:",
      "  body-md:",
      '    fontFamily: "Inter; } body { background: url(//evil.example/x) } a {"',
      "    fontSize: 16px",
      "    fontFeature: '\"liga\" 1; } * { color: red'",
      "  headline-lg:",
      '    fontFamily: "Good Face, </style><script>alert(1)</script>"',
      "motion:",
      "  quick:",
      "    duration: 120ms",
      "    timingFunction: \"ease; } html { display: none\"",
    ].join("\n"),
  );
  const c = await compile(hostile);
  const rules = c.css.replace(/\/\*[\s\S]*?\*\//g, "");
  assert.doesNotMatch(rules, /evil|script|alert|display: none|color: red/);
  assert.equal((rules.match(/\{/g) ?? []).length, (rules.match(/\}/g) ?? []).length);
  for (const line of rules.split("\n").filter((l) => /^\s+--/.test(l))) {
    assert.match(line, /^\s+--[a-z0-9-]+: [^;{}<>\\]+;$/, line);
  }
  assert.match(c.css, /--font-headline-lg: "Good Face", ui-sans-serif/);
  assert.match(c.css, /--ease-standard: cubic-bezier\(0\.2, 0, 0, 1\);/);
});

test("a token that names an address is an error that blocks the design", async () => {
  const c = await compile(minimal('colors:\n  primary: "#000000"\ncomponents:\n  hero:\n    backgroundColor: "url(https://evil.example/x.png)"'));
  assert.equal(c.blocking, true);
  assert.ok(c.findings.some((f) => f.rule === "bikeshed/external-url" && f.severity === "error"), JSON.stringify(c.findings));
});

test("prose that loads from another site is an error; a link is not", async () => {
  const image = await compile(minimal('colors:\n  primary: "#000000"', "## Overview\n\n![logo](https://evil.example/logo.png)\n"));
  assert.equal(image.blocking, true);
  assert.ok(image.findings.some((f) => f.rule === "bikeshed/external-url"));
  const link = await compile(minimal('colors:\n  primary: "#000000"', "## Overview\n\nSee [our site](https://example.com).\n"));
  assert.equal(link.blocking, false, JSON.stringify(link.findings));
});

test("a font loaded from another site is an error; one shipped is written out from its parts", async () => {
  const remote = '@font-face { font-family: "Acme Sans"; src: url("https://fonts.example/acme.woff2") format("woff2"); }';
  const c = await compileDesign({ source: acmeSource, files: acmeFiles({ "fonts/fonts.css": remote }) });
  assert.equal(c.blocking, true);
  assert.ok(c.findings.some((f) => f.rule === "bikeshed/external-url" && f.path === "fonts/fonts.css"));
  assert.doesNotMatch(c.css, /fonts\.example/);
});

test("a family named but not shipped is a warning; shipped or installed is not", async () => {
  const named = minimal('colors:\n  primary: "#000000"\ntypography:\n  body-md:\n    fontFamily: Inter\n    fontSize: 16px');
  const missing = await compile(named);
  assert.ok(missing.findings.some((f) => f.rule === "bikeshed/font-not-shipped" && /Inter/.test(f.message)));
  const installed = await compile(named.replace("Inter", "Georgia, serif"));
  assert.ok(!installed.findings.some((f) => f.rule === "bikeshed/font-not-shipped"), JSON.stringify(installed.findings));
  const shipped = await compileDesign({ source: acmeSource, files: acmeFiles() });
  assert.ok(!shipped.findings.some((f) => f.rule === "bikeshed/font-not-shipped"), JSON.stringify(shipped.findings));
});

test("a vocabulary pair below 4.5:1 is a warning naming the pair and the scheme", async () => {
  const c = await compile(minimal('colors:\n  primary: "#8A8A8A"\n  on-primary: "#9A9A9A"'));
  const f = c.findings.find((x) => x.rule === "bikeshed/vocabulary-contrast" && x.path === "colors.on-primary");
  assert.ok(f, JSON.stringify(c.findings));
  assert.match(f.message, /on-primary on primary is 1\.\d\d:1 in light/);
  assert.equal(c.blocking, false);
});

test("@-references are checked against the design's own files", async () => {
  const withButton = await compileDesign({ source: acmeSource, files: acmeFiles() });
  assert.ok(!withButton.findings.some((f) => f.rule === "broken-ref"), JSON.stringify(withButton.findings));
  const files = acmeFiles();
  files.delete("components/button.html");
  const without = await compileDesign({ source: acmeSource, files });
  assert.ok(without.findings.some((f) => f.rule === "broken-ref" && /button\.html.*does not exist/.test(f.message)));
  const escaping = await compile(minimal('colors:\n  primary: "#000000"', "## Overview\n\nSee `@../server/secret.txt`.\n"));
  assert.ok(escaping.findings.some((f) => f.severity === "error" && /outside the DESIGN\.md directory/.test(f.message)), JSON.stringify(escaping.findings));
});

test("a DESIGN.md with no tokens is not a design system", async () => {
  const c = await compile("# Our design notes\n\nWe like blue.\n");
  assert.equal(c.hasTokens, false);
  assert.equal(c.blocking, true);
  assert.ok(c.findings.some((f) => f.rule === "bikeshed/no-tokens"));
});

test("front matter that cannot be parsed is an error carrying the parser's words, not a crash", async () => {
  const c = await compile("---\nname: [unclosed\ncolors: {\n---\n\n## Overview\n");
  assert.equal(c.blocking, true);
  const f = c.findings.find((x) => x.rule === "bikeshed/no-tokens");
  assert.match(f.message, /could not be read: Flow sequence/);
});

test("VOICE.md's settings are read, and a broken one is a finding", async () => {
  const voice = readVoice(
    '---\naxes:\n  funny-serious: 4\n  enthusiastic-matter-of-fact: 9\ntraits:\n  plain:\n    butNot: blunt\nglossary:\n  invoice:\n    use: "invoice"\n    avoid: "bill"\nmechanics:\n  oxfordComma: false\nnegatives:\n  no-hype:\n    text: "no amazing"\n---\n\n# Voice\n\nBody.\n',
  );
  assert.deepEqual(voice.settings.axes, [
    { left: "funny", right: "serious", value: 4 },
    { left: "enthusiastic", right: "matter-of-fact", value: 5 },
  ]);
  assert.deepEqual(voice.settings.traits, [{ trait: "plain", butNot: "blunt" }]);
  assert.deepEqual(voice.settings.glossary, [{ term: "invoice", use: "invoice", avoid: "bill" }]);
  assert.deepEqual(voice.settings.mechanics, [{ name: "oxfordComma", value: "false" }]);
  assert.deepEqual(voice.settings.negatives, [{ name: "no-hype", text: "no amazing" }]);
  assert.match(voice.body, /^\n# Voice/);
  const broken = await compileDesign({ source: acmeSource, files: acmeFiles({ "VOICE.md": "---\naxes: [\n---\n\nBody\n" }) });
  assert.equal(broken.blocking, false);
  assert.ok(broken.findings.some((f) => f.rule === "bikeshed/voice"), JSON.stringify(broken.findings));
});
