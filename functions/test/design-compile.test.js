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
  assert.equal(DESIGN_COMPILER_VERSION, 2);
  assert.equal(c.blocking, false);
  assert.equal(c.hasTokens, true);
  assert.equal(c.name, "Acme");
  assert.deepEqual(c.output.map((o) => o.rel), [DESIGN_CSS, "_design/fonts/AcmeSans-Regular.woff2"]);
  assert.equal(c.output[1].data.toString(), "wOF2 test bytes");
});

test("the Nimbus design, with an effects layer, a logo and a pattern, compiles to exactly its golden stylesheet", async () => {
  // The second golden: every kind of effect, a dark block, keyframes, and the graphics' addresses.
  const dir = join(__dirname, "fixtures", "design", "nimbus");
  const rels = ["DESIGN.md", "effects.css", "logo/nimbus.svg", "logo/nimbus-on-primary.svg", "graphics/grid.svg", "graphics/rule.svg"];
  const files = new Map(rels.map((r) => [r, readFileSync(join(dir, r))]));
  const c = await compileDesign({ source: files.get("DESIGN.md").toString(), files });
  const golden = join(dir, "design.css");
  if (process.env.BIKESHED_WRITE_GOLDEN) writeFileSync(golden, c.css);
  assert.equal(c.css, readFileSync(golden, "utf8"));
  assert.deepEqual(c.findings.filter((f) => f.severity !== "info"), []);
  assert.deepEqual(c.swatch, { colors: ["#3b2fc9", "#0e7c86", "#b4237a", "#fbfbfe", "#16152b"], font: "Georgia" });
});

test("a design's swatch is its five colours, light, and its heading family, or none when it names none", async () => {
  const c = await compileDesign({ source: acmeSource, files: acmeFiles() });
  assert.deepEqual(c.swatch, { colors: ["#1a4d8f", "#e4572e", "#e4572e", "#ffffff", "#17202b"], font: "Acme Sans" });
  const bare = await compile(minimal('colors:\n  primary: "#1A4D8F"'));
  assert.equal(bare.swatch.font, null, "a design that names no family has none, not the system stack");
  assert.equal(bare.swatch.colors[0], "#1a4d8f");
  const serif = await compile(minimal('colors:\n  primary: "#1A4D8F"\ntypography:\n  headline-lg:\n    fontFamily: Georgia, serif\n    fontSize: 30px'));
  assert.equal(serif.swatch.font, "Georgia");
});

test("print sets the type scale in points from the design's own sizes: 16px is 10.5pt, and larger type prints larger", async () => {
  const { printPoints } = require("../lib/lib/design/vocabulary.js");
  assert.equal(printPoints("16px"), "10.5pt");
  assert.equal(printPoints("1rem"), "10.5pt");
  assert.equal(printPoints("19px"), "12.5pt", "rounded to a quarter point");
  assert.equal(printPoints("13px"), "8.5pt");
  assert.equal(printPoints("1.5"), null, "a leading relative to the size stays as it is");
  const c = await compileDesign({ source: acmeSource, files: acmeFiles() });
  const print = /@media print \{([\s\S]*?)\n\}/.exec(c.css)[1];
  assert.match(print, /--text-body-md: 10\.5pt;/);
  assert.match(print, /--type-body-md: 400 10\.5pt\/1\.55 "Acme Sans", ui-sans-serif/);
  assert.match(print, /--text-headline-lg: 21pt;/);
  // A leading in pixels is scaled with the size it goes with.
  const px = await compile(minimal('colors:\n  primary: "#000000"\ntypography:\n  body-md:\n    fontSize: 16px\n    lineHeight: 24px'));
  assert.match(/@media print \{([\s\S]*?)\n\}/.exec(px.css)[1], /--leading-body-md: 15.75pt;[\s\S]*--type-body-md: 400 10\.5pt\/15\.75pt/);
  // The built-in Accessible design reads larger than Plain on screen, so it must on paper too.
  const { compileDesignBundle } = require("../lib/lib/design/bundle.js");
  const { readdirSync, statSync } = require("node:fs");
  const { relative } = require("node:path");
  const bodyPt = async (slug) => {
    const dir = join(__dirname, "..", "..", "content", "designs", "quiet-and-classic", slug, "bundle");
    const walk = (d) => readdirSync(d).flatMap((n) => (statSync(join(d, n)).isDirectory() ? walk(join(d, n)) : [join(d, n)]));
    const made = await compileDesignBundle({ files: walk(dir).map((p) => ({ rel: relative(dir, p), data: readFileSync(p) })), fallbackTitle: slug });
    return Number(/--text-body-md: ([\d.]+)pt;/.exec(/@media print \{([\s\S]*?)\n\}/.exec(made.compiled.css)[1])[1]);
  };
  const [accessible, plain] = [await bodyPt("accessible"), await bodyPt("plain")];
  assert.ok(accessible >= 12, `Accessible body text prints at ${accessible}pt`);
  assert.ok(accessible > plain, `Accessible ${accessible}pt, Plain ${plain}pt`);
});

test("fast is never slower than normal: upstream's own motion names, named tokens, and one token alone", async () => {
  const motion = (tokens) => minimal(`colors:\n  primary: "#000000"\nmotion:\n${tokens}`);
  const durations = async (src) => {
    const c = await compile(src);
    return [/--duration-fast: ([^;]+);/.exec(c.css)[1], /--duration-normal: ([^;]+);/.exec(c.css)[1]];
  };
  // Upstream's recommended names say neither fast nor normal: the shortest is fast, the next normal.
  const upstream = "  surface-enter:\n    duration: 280ms\n  state-change:\n    duration: 100ms\n  surface-exit:\n    duration: 200ms";
  assert.deepEqual(await durations(motion(upstream)), ["100ms", "200ms"]);
  assert.deepEqual(await durations(motion("  fast:\n    duration: 120ms\n  normal:\n    duration: 240ms")), ["120ms", "240ms"], "names, when they say");
  assert.deepEqual(await durations(motion("  fast:\n    duration: 400ms\n  normal:\n    duration: 150ms")), ["150ms", "400ms"], "named the wrong way round, they swap");
  assert.deepEqual(await durations(motion("  surface-enter:\n    duration: 300ms")), ["120ms", "300ms"], "one token is normal");
  assert.deepEqual(await durations(motion("  surface-enter:\n    duration: 80ms")), ["80ms", "80ms"], "and the default fast gives way to it");
  assert.deepEqual(await durations(motion("  quick:\n    duration: 450ms")), ["450ms", "450ms"], "a slow fast one makes the default normal give way");
  assert.deepEqual(await durations(motion("  quick:\n    duration: 90ms\n  hover:\n    duration: 60ms\n  enter:\n    duration: 300ms")), ["90ms", "300ms"], "a fast one by name takes the next longer as normal");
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

test("a design without a dark scheme is light only, and prints in the colours it shows", async () => {
  const c = await compile(minimal('colors:\n  primary: "#1A4D8F"'));
  assert.match(c.css, /color-scheme: light;/);
  assert.doesNotMatch(c.css, /prefers-color-scheme: dark/);
  // Print still has its type in points and no depth, but no colour to put back.
  const print = /@media print \{([\s\S]*?)\n\}/.exec(c.css)[1];
  assert.doesNotMatch(print, /--color-|color-scheme/);
  assert.match(print, /--text-body-md: /);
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

test("derived secondary text and links read at 4.5:1 on the raised surface as well as the ground, in both schemes (D-67)", () => {
  const ds = (pairs) => ({ colors: new Map(pairs.map(([k, v]) => [k, resolved(v)])), typography: new Map(), rounded: new Map(), spacing: new Map(), components: new Map(), symbolTable: new Map() });
  const ratio = (a, b) => wcagContrast(resolved(a), resolved(b));
  const cases = [
    // Four colours and nothing else: the design whose derived secondary text read 4.27:1 on its derived raised surface.
    [["primary", "#1A4D8F"], ["on-primary", "#FFFFFF"], ["surface", "#FFFFFF"], ["on-surface", "#17202B"]],
    // A dark scheme that names only its ground: its links and secondary text are derived there too.
    [["primary", "#2b6cb0"], ["dark.surface", "#121218"]],
    // A raised surface the design sets itself, darker than the derived one would be.
    [["primary", "#6b5bd6"], ["surface", "#f7f3ee"], ["surface-variant", "#e9e1d6"], ["on-surface", "#2a2522"], ["dark.surface", "#1c1916"]],
  ];
  let raisedChecks = 0;
  for (const pairs of cases) {
    const v = deriveVocabulary(ds(pairs));
    for (const [scheme, c] of [["light", v.colors.light], ["dark", v.colors.dark]]) {
      if (!c) continue;
      for (const [ink, ground] of [["on-surface-variant", "surface"], ["on-surface-variant", "surface-variant"], ["primary", "surface"], ["primary", "surface-variant"]]) {
        if (!v.derived.includes(`color.${scheme}.${ink}`)) continue;
        if (ground === "surface-variant") raisedChecks++;
        const r = ratio(c[ink], c[ground]);
        assert.ok(r >= 4.5, `${JSON.stringify(pairs)}, ${scheme}: ${ink} ${c[ink]} on ${ground} ${c[ground]} is ${r.toFixed(2)}:1`);
      }
    }
  }
  assert.ok(raisedChecks >= 5, `only ${raisedChecks} derived inks were read on the raised surface`);
});

test("text on the raised surface below 4.5:1 is a warning too, naming the pair", async () => {
  const c = await compile(minimal('colors:\n  primary: "#1A4D8F"\n  surface-variant: "#F5F5F5"\n  on-surface-variant: "#6F757C"'));
  const f = c.findings.find((x) => x.rule === "bikeshed/vocabulary-contrast" && /on surface-variant/.test(x.message));
  assert.ok(f, JSON.stringify(c.findings));
  assert.match(f.message, /^on-surface-variant on surface-variant is 4\.27:1 in light, below the 4\.5:1 secondary text on the raised surface needs/);
  assert.equal(c.blocking, false);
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

test("a shipped face may be scaled with size-adjust, a percentage from 50% to 200%; anything else is left out", async () => {
  const sheet = (v) => `@font-face { font-family: "Acme Sans"; src: url("AcmeSans-Regular.woff2") format("woff2"); size-adjust: ${v}; }`;
  const ok = await compileDesign({ source: acmeSource, files: acmeFiles({ "fonts/fonts.css": sheet("93%") }) });
  assert.match(ok.css, /@font-face \{[^}]*size-adjust: 93%;[^}]*\}/);
  const decimal = await compileDesign({ source: acmeSource, files: acmeFiles({ "fonts/fonts.css": sheet("92.5%") }) });
  assert.match(decimal.css, /size-adjust: 92\.5%;/);
  for (const bad of ["93", "0%", "49.9%", "200.1%", "250%", "calc(93%)", "1e2%", "-93%"]) {
    const c = await compileDesign({ source: acmeSource, files: acmeFiles({ "fonts/fonts.css": sheet(bad) }) });
    assert.doesNotMatch(c.css, /size-adjust/, bad);
    assert.match(c.css, /@font-face \{[^}]*font-family: "Acme Sans";/, `${bad}: the face itself is still shipped`);
  }
});

test("a font file two faces share is written once, and both faces are kept", async () => {
  // A version that lists a path twice is refused whole when it is read, so nothing of the design would open.
  const face = (family) => `@font-face { font-family: "${family}"; src: url("AcmeSans-Regular.woff2") format("woff2"); }\n`;
  const c = await compileDesign({ source: acmeSource, files: acmeFiles({ "fonts/fonts.css": face("Acme Sans") + face("Acme Display") }) });
  assert.deepEqual(c.output.map((o) => o.rel), [DESIGN_CSS, "_design/fonts/AcmeSans-Regular.woff2"]);
  assert.match(c.css, /@font-face \{[^}]*font-family: "Acme Sans";/);
  assert.match(c.css, /@font-face \{[^}]*font-family: "Acme Display";/);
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
