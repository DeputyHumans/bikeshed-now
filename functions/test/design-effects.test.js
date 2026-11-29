// SPDX-License-Identifier: Apache-2.0
// A design's effects.css is read by a small grammar and written again, and its graphics are checked before any document carries them (SPEC §25).

const test = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync, readdirSync, statSync } = require("node:fs");
const { join, relative } = require("node:path");

const { compileDesign } = require("../lib/lib/design/compile.js");
const { parseEffects } = require("../lib/lib/design/effects.js");
const { graphicProblem, logoCandidate, wantedGraphics } = require("../lib/lib/design/graphics.js");
const { EFFECT_DEFAULTS, EFFECT_PROPERTIES, COLOR_ROLES } = require("../lib/lib/design/vocabulary.js");

const NIMBUS = join(__dirname, "fixtures", "design", "nimbus");
const walk = (d) => readdirSync(d).flatMap((n) => (statSync(join(d, n)).isDirectory() ? walk(join(d, n)) : [join(d, n)]));
/** The Nimbus fixture's files as a design's bundle holds them, its golden stylesheet left out. */
const nimbusFiles = (extra = {}) => {
  const files = new Map(walk(NIMBUS).filter((p) => !p.endsWith("design.css")).map((p) => [relative(NIMBUS, p), readFileSync(p)]));
  for (const [k, v] of Object.entries(extra)) {
    if (v === null) files.delete(k);
    else files.set(k, Buffer.isBuffer(v) ? v : Buffer.from(v));
  }
  return files;
};
const nimbus = (extra) => {
  const files = nimbusFiles(extra);
  return compileDesign({ source: files.get("DESIGN.md").toString(), files });
};
const context = {
  files: new Set(["logo.svg", "logo/mark.png", "graphics/grid.svg", "fonts/a.woff2", "notes.txt"]),
  colors: new Set(COLOR_ROLES.map((r) => `--color-${r}`)),
};
const parse = (text) => parseEffects(text, context);
const errors = (p) => p.findings.filter((f) => f.severity === "error");
const rootOf = (css) => /^:root \{\n([\s\S]*?)\n\}/m.exec(css)[1];
const darkOf = (css) => /@media \(prefers-color-scheme: dark\) \{([\s\S]*?)\n\}/.exec(css)[1];
const printOf = (css) => /@media print \{([\s\S]*?)\n\}/.exec(css)[1];
const reducedOf = (css) => /@media \(prefers-reduced-motion: reduce\) \{([\s\S]*?)\n\}/.exec(css)[1];

test("every kind of value the grammar takes is read and written again from its parts", () => {
  const p = parse(`
    /* a comment, ignored */
    :root {
      --shadow-1: 0 1PX 2px RGB(0 0 0 / .1);
      --shadow-2:inset 0 0 0 1px var(--color-outline),0 8px 24px -6px #0000002E;
      --gradient-brand: linear-gradient( to right , var(--color-primary) , #FFF 50% );
      --gradient-surface: repeating-radial-gradient(circle closest-side at center, transparent, currentColor 10px);
      --gradient-accent: conic-gradient(from 0.25turn in oklch, hsl(200 50% 40%), hsla(20, 60%, 50%, 0.8));
      --surface-raised: color-mix(in srgb, 70% var(--color-surface), transparent);
      --backdrop: blur(12px) saturate(140%) brightness(1.05) contrast(1) hue-rotate(10deg);
      --glow: 0 0 24px rgba(59, 47, 201, 50%);
      --rule-weight: 0.5pt;
      --rule-style: double;
      --display-case: UPPERCASE;
      --logo: url('logo.svg');
      --pattern: url( "./graphics/grid.svg" );
      --ornament: none;
      --motion-enter: bs-in 400ms ease-out 50ms 1 normal forwards;
      --motion-ambient: bs-in 20s steps(4, jump-none) infinite alternate both;
    }
    @keyframes bs-in { from, 50% { opacity: 0; transform: translate(0, 8px) rotate(-1deg); } to { opacity: 100%; filter: blur(0px); background-position: left 10% top 0; } }
  `);
  assert.deepEqual(errors(p), []);
  const v = Object.fromEntries([...p.light].map(([k, d]) => [k, d.value]));
  assert.deepEqual(v, {
    "--shadow-1": "0 1px 2px rgb(0 0 0 / .1)",
    "--shadow-2": "inset 0 0 0 1px var(--color-outline), 0 8px 24px -6px #0000002e",
    "--gradient-brand": "linear-gradient(to right, var(--color-primary), #fff 50%)",
    "--gradient-surface": "repeating-radial-gradient(circle closest-side at center, transparent, currentcolor 10px)",
    "--gradient-accent": "conic-gradient(from 0.25turn in oklch, hsl(200 50% 40%), hsla(20, 60%, 50%, 0.8))",
    "--surface-raised": "color-mix(in srgb, var(--color-surface) 70%, transparent)",
    "--backdrop": "blur(12px) saturate(140%) brightness(1.05) contrast(1) hue-rotate(10deg)",
    "--glow": "0 0 24px rgba(59, 47, 201, 50%)",
    "--rule-weight": "0.5pt",
    "--rule-style": "double",
    "--display-case": "uppercase",
    "--logo": 'url("graphics/logo.svg")',
    "--pattern": 'url("graphics/graphics/grid.svg")',
    "--ornament": "none",
    "--motion-enter": "bs-in 400ms ease-out 50ms 1 normal forwards",
    "--motion-ambient": "bs-in 20s steps(4, jump-none) infinite alternate both",
  });
  assert.deepEqual([...p.images].sort(), ["graphics/grid.svg", "logo.svg"]);
  assert.deepEqual(p.keyframes, [
    {
      name: "bs-in",
      frames: [
        { selectors: ["from", "50%"], declarations: [["opacity", "0"], ["transform", "translate(0, 8px) rotate(-1deg)"]] },
        { selectors: ["to"], declarations: [["opacity", "100%"], ["filter", "blur(0px)"], ["background-position", "left 10% top 0"]] },
      ],
    },
  ]);
});

/**
 * What an effects.css must never do, each refused as an error of its own rule.
 * `payload` is a string that must not reach the stylesheet. Each case is
 * paired with `ok`, the nearest thing the grammar does take, so a refusal
 * that came from something else in the line would show as the pair failing.
 */
const REFUSED = [
  { why: "an @import", css: '@import url("https://evil.example/x.css");', payload: "evil" },
  { why: "an @import of a file of its own", css: '@import "graphics/grid.svg";\n:root { --glow: none; }', payload: "@import" },
  { why: "any other at-rule", css: "@font-face { font-family: X; }", payload: "font-family" },
  { why: "@media other than the dark scheme", css: "@media print { :root { --glow: 0 0 7px #123456; } }", payload: "#123456" },
  { why: "a dark @media with more conditions", css: "@media (prefers-color-scheme: dark) and (min-width: 1px) { :root { --glow: 0 0 7px #123456; } }", payload: "#123456" },
  { why: "another selector", css: "body { background: red; }", payload: "background: red" },
  { why: "a selector list", css: ":root, body { --glow: 0 0 7px #123456; }", ok: ":root { --glow: 0 0 7px #123456; }", payload: "#123456" },
  { why: "two :root blocks", css: ":root { --glow: 0 0 7px #123456; }\n:root { --shadow-1: 0 0 7px #654321; }", payload: "#654321" },
  { why: "an inset glow, which a text shadow cannot draw", css: ":root { --glow: inset 0 -0.45em 0 #ff6a13; }", ok: ":root { --glow: 0 -0.45em 0 #ff6a13; }", payload: "#ff6a13" },
  { why: "a glow with a spread, which a text shadow cannot take", css: ":root { --glow: 0 0 4px 2px #12ab34; }", ok: ":root { --glow: 0 0 4px #12ab34; }", payload: "#12ab34" },
  { why: "expression()", css: ":root { --shadow-1: expression(alert(1)); }", ok: ":root { --shadow-1: 0 0 1px #ff0000; }", payload: "expression" },
  { why: "attr()", css: ":root { --surface-raised: attr(title); }", ok: ":root { --surface-raised: #ff0000; }", payload: "attr(" },
  { why: "env()", css: ":root { --rule-weight: env(safe-area-inset-top); }", ok: ":root { --rule-weight: 2px; }", payload: "env(" },
  { why: "an escape", css: ':root { --logo: url("lo\\67o.svg"); }', ok: ':root { --logo: url("logo.svg"); }', payload: "\\" },
  { why: "a '<'", css: ":root { --glow: 0 0 1px red</style><script>alert(1)</script>; }", payload: "script" },
  { why: "a second declaration after ';'", css: ":root { --glow: 0 0 1px #f00; background: url(//evil.example/x); }", ok: ":root { --glow: 0 0 1px #f00; }", payload: "evil" },
  { why: "a '}' that closes :root early", css: ":root { --glow: 0 0 1px #123456 } body { background: #654321 }", ok: ":root { --glow: 0 0 1px #123456 }", payload: "#654321" },
  { why: "!important", css: ":root { --glow: none !important; }", ok: ":root { --glow: none; }", payload: "important" },
  { why: "a property that is not an effect", css: ":root { --color-primary: #ff0000; }", ok: ":root { --surface-raised: #ff0000; }", payload: "--color-primary: #ff0000" },
  { why: "an ordinary property", css: ":root { background: #ff0000; }", payload: "background: #ff0000" },
  { why: "an external url", css: ':root { --logo: url("https://evil.example/logo.svg"); }', ok: ':root { --logo: url("logo.svg"); }', payload: "evil" },
  { why: "a protocol-relative url", css: ':root { --pattern: url("//evil.example/p.svg"); }', ok: ':root { --pattern: url("graphics/grid.svg"); }', payload: "evil" },
  { why: "a data: url", css: ':root { --pattern: url("data:image/svg+xml,<svg/>"); }', payload: "data:" },
  { why: "a javascript: url", css: ':root { --logo: url("javascript:alert(1)"); }', payload: "javascript" },
  { why: "an absolute url", css: ':root { --logo: url("/logo.svg"); }', ok: ':root { --logo: url("logo.svg"); }', payload: '"/logo' },
  { why: "a url that climbs out", css: ':root { --logo: url("graphics/../../secret.svg"); }', payload: "secret" },
  { why: "a url with a query", css: ':root { --logo: url("logo.svg?v=1"); }', payload: "v=1" },
  { why: "an unquoted url", css: ":root { --logo: url(logo.svg); }", ok: ':root { --logo: url("logo.svg"); }', payload: "url(logo" },
  { why: "a url to a file the design does not have", css: ':root { --logo: url("missing.svg"); }', ok: ':root { --logo: url("logo.svg"); }', payload: "missing" },
  { why: "a url to a file that is not an image", css: ':root { --logo: url("notes.txt"); }', payload: "notes" },
  { why: "a url on a property that is not an image", css: ':root { --shadow-1: url("logo.svg"); }', ok: ':root { --logo: url("logo.svg"); }', payload: "--shadow-1: url" },
  { why: "a url as a colour", css: ':root { --surface-raised: url("logo.svg"); }', payload: "--surface-raised: url" },
  { why: "a url in a gradient property", css: ':root { --gradient-brand: url("logo.svg"); }', ok: ":root { --gradient-brand: linear-gradient(#000, #fff); }", payload: "--gradient-brand: url" },
  { why: "two images in an image property", css: ':root { --pattern: url("logo.svg"), url("graphics/grid.svg"); }', ok: ':root { --pattern: url("graphics/grid.svg"); }', payload: "--pattern: url" },
  { why: "a gradient in an image property", css: ":root { --pattern: linear-gradient(#000, #fff); }", payload: "--pattern: linear" },
  { why: "var() naming something not a colour", css: ":root { --glow: 0 0 1px var(--logo); }", ok: ":root { --glow: 0 0 1px var(--color-primary); }", payload: "var(--logo)" },
  { why: "var() with a fallback", css: ":root { --glow: 0 0 1px var(--color-primary, red); }", payload: "red)" },
  { why: "var() of a colour the design does not define", css: ":root { --glow: 0 0 1px var(--color-nope); }", payload: "--color-nope" },
  { why: "a unit outside the grammar", css: ":root { --rule-weight: 1vh; }", ok: ":root { --rule-weight: 1px; }", payload: "1vh" },
  { why: "a keyframe animating a layout property", css: "@keyframes bs-grow { from { width: 0; } to { width: 100px; } }", ok: "@keyframes bs-grow { from { opacity: 0; } to { opacity: 1; } }", payload: "width" },
  { why: "a keyframe animating position", css: "@keyframes bs-slide { to { top: 10px; margin-left: 4px; } }", payload: "margin-left" },
  { why: "a keyframes not named bs-", css: "@keyframes spin { to { transform: rotate(1turn); } }", ok: "@keyframes bs-spin { to { transform: rotate(1turn); } }", payload: "spin {" },
  { why: "an animation naming keyframes the file does not have", css: ":root { --motion-enter: bs-nope 1s; }", ok: ":root { --motion-enter: bs-nope 1s; }\n@keyframes bs-nope { to { opacity: 1; } }", payload: "bs-nope" },
  { why: "an animation that is not a bs- name", css: ":root { --motion-enter: fadein 1s; }", payload: "fadein" },
  { why: "an unclosed comment", css: ":root { --glow: 0 0 7px #123456; } /* and then", ok: ":root { --glow: 0 0 7px #123456; } /* and then */", payload: "#123456" },
  { why: "an unclosed string", css: ':root { --logo: url("logo.svg); }', payload: "logo.svg)" },
  { why: "a control character", css: ":root { --glow: 0 0 7px #123456\u0000; }", payload: "#123456" },
  { why: "a character outside ASCII", css: ":root { --glow: 0 0 7px #123456; --shadow-1: 0 0 1px рed; }", payload: "#123456" },
];

test("anything outside the grammar is an error of its own rule, and none of it reaches the stylesheet", async () => {
  const design = "---\nname: T\ncolors:\n  primary: \"#1a4d8f\"\n---\n\n## Overview\n\nT.\n";
  const files = (css) => new Map([["DESIGN.md", Buffer.from(design)], ["effects.css", Buffer.from(css)], ["logo.svg", Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>')], ["graphics/grid.svg", Buffer.from("<svg/>")], ["notes.txt", Buffer.from("x")]]);
  for (const c of REFUSED) {
    const p = parse(c.css);
    assert.ok(errors(p).some((f) => f.rule === "bikeshed/effects"), `${c.why}: not refused`);
    const made = await compileDesign({ source: design, files: files(c.css) });
    assert.equal(made.blocking, true, `${c.why}: the design is not blocked`);
    const body = made.css.replace(/^\/\*[^\n]*\*\/\n/, "");
    assert.ok(!body.includes(c.payload), `${c.why}: ${c.payload} reached the stylesheet`);
    if (c.ok) {
      // The pair: the nearest thing that is allowed, so the refusal is for what the case says.
      assert.deepEqual(errors(parse(c.ok)), [], `${c.why}: its allowed pair is refused too`);
    }
  }
});

test("a declaration with a bad value is dropped and said; the rest of the file still reads", () => {
  const p = parse(":root {\n  --glow: 0 0 1px expression(x);\n  --shadow-1: 0 1px 2px #000;\n}\n");
  assert.equal(errors(p).length, 1);
  assert.match(errors(p)[0].message, /^effects\.css line 2: --glow: expression\(\) is not a colour/);
  assert.deepEqual([...p.light.keys()], ["--shadow-1"]);
  // A file that breaks the grammar's structure is not partly used.
  const broken = parse(":root { --shadow-1: 0 1px 2px #000; } body { x: y }");
  assert.equal(broken.light.size, 0);
  assert.match(errors(broken)[0].message, /Nothing in this file was used/);
});

test("a design without an effects layer defines every effect, flat", async () => {
  const design = "---\nname: T\ncolors:\n  primary: \"#1a4d8f\"\n  dark:\n    primary: \"#9dc1ff\"\n---\n\n## Overview\n\nT.\n";
  const c = await compileDesign({ source: design, files: new Map([["DESIGN.md", Buffer.from(design)]]) });
  const root = rootOf(c.css);
  for (const p of EFFECT_PROPERTIES) assert.ok(root.includes(`  ${p}: ${EFFECT_DEFAULTS[p]};`), `${p} is not its default`);
  // The flat look: nothing raised, nothing moving, no images, a gradient that is its colour.
  assert.equal(EFFECT_DEFAULTS["--shadow-2"], "none");
  assert.equal(EFFECT_DEFAULTS["--motion-enter"], "none");
  assert.equal(EFFECT_DEFAULTS["--logo"], "none");
  assert.equal(EFFECT_DEFAULTS["--gradient-brand"], "linear-gradient(var(--color-band), var(--color-band))");
  assert.equal(EFFECT_DEFAULTS["--gradient-surface"], "linear-gradient(var(--color-surface-variant), var(--color-surface-variant))");
  assert.equal(EFFECT_DEFAULTS["--gradient-accent"], "linear-gradient(var(--color-secondary), var(--color-secondary))");
  assert.equal(EFFECT_DEFAULTS["--surface-raised"], "var(--color-surface)");
  assert.equal(EFFECT_DEFAULTS["--rule-weight"], "1px");
  assert.equal(EFFECT_DEFAULTS["--rule-style"], "solid");
  assert.equal(EFFECT_DEFAULTS["--display-case"], "none");
  assert.doesNotMatch(darkOf(c.css), /--(shadow|glow|logo|motion|gradient)/, "a dark scheme changes no effect the design did not");
  assert.doesNotMatch(c.css, /@keyframes/);
  assert.deepEqual(c.output.map((o) => o.rel), ["_design/design.css"], "and carries no graphic");
});

test("every design.css registers the effects that hold an address as URLs, so each resolves beside the stylesheet, not the page", async () => {
  // An unregistered custom property's url() is resolved against the page that
  // reads it, in Chromium, WebKit and Firefox alike: url("graphics/logo.svg")
  // from _design/design.css asked for graphics/logo.svg beside the page, and
  // 404'd. Registered as <url>, all three resolve it where it is declared, at
  // any depth; registered as <image>, Chromium still did not (measured).
  const design = "---\nname: T\ncolors:\n  primary: \"#1a4d8f\"\n---\n\n## Overview\n\nT.\n";
  const c = await compileDesign({ source: design, files: new Map([["DESIGN.md", Buffer.from(design)]]) });
  const registered = [...c.css.matchAll(/@property (--[a-z-]+) \{\n  syntax: "<url> \| none";\n  inherits: true;\n  initial-value: none;\n\}/g)].map((m) => m[1]);
  assert.deepEqual(registered, ["--logo", "--logo-on-primary", "--logo-dark", "--pattern", "--ornament"]);
  assert.equal((c.css.match(/@property /g) ?? []).length, 5, "and nothing else is registered");
  assert.ok(c.css.indexOf("@property") < c.css.indexOf(":root {"), "before the values that need it");
  // Every effect the grammar lets hold a url() is one of them.
  const { EFFECT_KINDS } = require("../lib/lib/design/vocabulary.js");
  assert.deepEqual(Object.keys(EFFECT_KINDS).filter((p) => EFFECT_KINDS[p] === "image"), registered);
  for (const p of Object.keys(EFFECT_KINDS).filter((k) => !registered.includes(k))) {
    assert.ok(errors(parse(`:root { ${p}: url("logo.svg"); }`)).length > 0, `${p} takes a url()`);
  }
});

test("the effects layer is light, dark where it says, flat on paper and still for a reader who asks", async () => {
  const c = await nimbus();
  assert.equal(c.blocking, false, JSON.stringify(c.findings));
  const root = rootOf(c.css);
  assert.match(root, /--shadow-2: 0 8px 24px -6px rgba\(22, 21, 43, 0\.18\), 0 2px 4px rgb\(22 21 43 \/ 6%\);/);
  assert.match(root, /--motion-enter: bs-rise 480ms cubic-bezier\(0\.2, 0, 0, 1\) both;/);
  assert.match(c.css, /@keyframes bs-rise \{/);
  const dark = darkOf(c.css);
  assert.match(dark, /--shadow-2: 0 12px 32px -8px #00000099;/);
  assert.match(dark, /--glow: 0 0 32px #a9a2ff80;/);
  assert.doesNotMatch(dark, /--gradient-brand/);
  const print = printOf(c.css);
  for (const p of ["--shadow-1", "--shadow-2", "--shadow-3", "--backdrop", "--glow", "--motion-enter", "--motion-ambient"]) assert.match(print, new RegExp(`${p}: none;`), `${p} in print`);
  assert.doesNotMatch(print, /--(gradient|logo|pattern|ornament)-?[a-z-]*:/, "gradients and images stay on paper");
  assert.match(print, /print-color-adjust: exact;/);
  const still = reducedOf(c.css);
  assert.match(still, /--motion-enter: none;/);
  assert.match(still, /--motion-ambient: none;/);
  assert.doesNotMatch(still, /--shadow/, "a reader who asks for less motion still sees depth");
});

test("a dark block in a design with no dark scheme is said, and not used", async () => {
  const design = "---\nname: T\ncolors:\n  primary: \"#1a4d8f\"\n---\n\n## Overview\n\nT.\n";
  const css = "@media (prefers-color-scheme: dark) { :root { --glow: 0 0 8px #fff; } }";
  const c = await compileDesign({ source: design, files: new Map([["DESIGN.md", Buffer.from(design)], ["effects.css", Buffer.from(css)]]) });
  assert.ok(c.findings.some((f) => f.rule === "bikeshed/effects" && f.severity === "warning" && /no dark colours/.test(f.message)), JSON.stringify(c.findings));
  assert.equal(c.blocking, false);
  assert.doesNotMatch(c.css, /0 0 8px #fff/);
});

test("graphics are copied to _design/graphics/ under their own paths, and only the compiler writes their url()", async () => {
  const c = await nimbus();
  assert.deepEqual(c.output.map((o) => o.rel), [
    "_design/design.css",
    "_design/graphics/graphics/grid.svg",
    "_design/graphics/graphics/rule.svg",
    "_design/graphics/logo/nimbus-on-primary.svg",
    "_design/graphics/logo/nimbus.svg",
  ]);
  assert.equal(c.output[4].data.toString(), readFileSync(join(NIMBUS, "logo", "nimbus.svg"), "utf8"), "the bytes, untouched");
  const root = rootOf(c.css);
  assert.match(root, /--logo: url\("graphics\/logo\/nimbus\.svg"\);/, "the plain logo, found as the page finds one, since effects.css does not set --logo");
  assert.match(root, /--logo-on-primary: url\("graphics\/logo\/nimbus-on-primary\.svg"\);/);
  assert.match(root, /--ornament: url\("graphics\/graphics\/rule\.svg"\);/, "./ is taken off");
  // Every address in the stylesheet is one the compiler wrote, to a file it copied.
  const urls = [...c.css.matchAll(/url\("([^"]+)"\)/g)].map((m) => m[1]);
  for (const u of urls) assert.ok(c.output.some((o) => o.rel === `_design/${u}`), `${u} is not a copied file`);
  // A graphic nothing names is not copied.
  const unused = await nimbus({ "graphics/unused.svg": "<svg/>" });
  assert.ok(!unused.output.some((o) => o.rel.endsWith("unused.svg")));
});

test("an effects.css that sets --logo is the logo, and one that sets it to none has none", async () => {
  const set = await nimbus({ "effects.css": ':root { --logo: url("logo/nimbus-on-primary.svg"); }' });
  assert.match(rootOf(set.css), /--logo: url\("graphics\/logo\/nimbus-on-primary\.svg"\);/);
  assert.ok(!set.output.some((o) => o.rel === "_design/graphics/logo/nimbus.svg"), "the one found is not copied");
  const none = await nimbus({ "effects.css": ":root { --logo: none; }" });
  assert.match(rootOf(none.css), /--logo: none;/);
  assert.deepEqual(none.output.filter((o) => o.rel.includes("graphics")), []);
});

test("the logo found is the plainest: at the root before a folder, a variant last", () => {
  assert.equal(logoCandidate(["logos/b.svg", "logo/a.svg", "logo-dark.svg", "logo.svg"]), "logo.svg");
  assert.equal(logoCandidate(["logo/brand-dark.svg", "logo/brand.svg"]), "logo/brand.svg");
  assert.equal(logoCandidate(["logo/on-primary.svg", "logo/zz.png"]), "logo/zz.png");
  assert.equal(logoCandidate(["logo.jpg"]), null, "a JPEG is shown on the page but is not a graphic a document carries");
  assert.equal(logoCandidate(["images/logo.svg", "brand.svg"]), null);
  assert.deepEqual(wantedGraphics('a { b: url("graphics/grid.svg") } c { d: url("https://x.example/y.svg") }', ["graphics/grid.svg", "logo.svg", "z.svg"]), ["graphics/grid.svg", "logo.svg"]);
});

const SVG_REFUSED = [
  ["a script", '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>', /has a script/],
  ["a namespaced script", '<svg xmlns:s="http://www.w3.org/2000/svg"><s:script>alert(1)</s:script></svg>', /has a script/],
  ["a foreignObject", "<svg><foreignObject><div>x</div></foreignObject></svg>", /foreignObject/],
  ["an event handler", '<svg onload="alert(1)"><rect/></svg>', /event handler/],
  ["an event handler in another case", '<svg><rect ONCLICK="x()"/></svg>', /event handler/],
  ["an external href", '<svg><image href="https://evil.example/x.png"/></svg>', /outside itself/],
  ["an xlink:href to a file", '<svg><use xlink:href="other.svg#a"/></svg>', /outside itself/],
  ["a javascript href", '<svg><a href="javascript:alert(1)"><rect/></a></svg>', /outside itself/],
  ["an unquoted href", "<svg><a href=x><rect/></a></svg>", /outside itself/],
  ["a data: image", '<svg><image href="data:image/png;base64,AAAA"/></svg>', /outside itself/],
  ["a DOCTYPE", '<!DOCTYPE svg [<!ENTITY x "y">]><svg>&x;</svg>', /DOCTYPE or an entity/],
  ["an animated link", '<svg><a href="#a"><set attributeName="href" to="javascript:x"/></a></svg>', /animates a link/],
  ["a url() to a file", '<svg><style>rect { fill: url(other.svg#g) }</style><rect/></svg>', /url\(\)/],
  ["an @import", '<svg><style>@import "x.css";</style></svg>', /imports/],
  ["UTF-16", Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from("<svg><script>x</script></svg>", "utf16le")]), /not UTF-8/],
  ["not an SVG at all", "<html><body>hi</body></html>", /not an SVG/],
];

test("an SVG that could run, link out or load anything is refused, and one that names only its own parts is not", () => {
  for (const [why, body, re] of SVG_REFUSED) {
    const problem = graphicProblem("logo.svg", Buffer.isBuffer(body) ? body : Buffer.from(body));
    assert.match(problem ?? "", re, why);
  }
  for (const f of ["logo/nimbus.svg", "logo/nimbus-on-primary.svg", "graphics/grid.svg", "graphics/rule.svg"]) {
    assert.equal(graphicProblem(f, readFileSync(join(NIMBUS, f))), null, f);
  }
  const bikeshed = join(__dirname, "..", "..", "content", "designs", "quiet-and-classic", "bikeshed", "bundle", "logo", "bikeshed-mark.svg");
  assert.equal(graphicProblem("logo/bikeshed-mark.svg", readFileSync(bikeshed)), null, "Bikeshed's own mark, with its own <style>, passes");
});

test("a PNG or WebP is what its bytes say, and any graphic is at most 200 KB", () => {
  const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(16)]);
  const webp = Buffer.concat([Buffer.from("RIFF"), Buffer.alloc(4), Buffer.from("WEBPVP8 "), Buffer.alloc(8)]);
  assert.equal(graphicProblem("a.png", png), null);
  assert.equal(graphicProblem("a.webp", webp), null);
  assert.match(graphicProblem("a.png", webp), /not a PNG/);
  assert.match(graphicProblem("a.webp", png), /not a WebP/);
  assert.match(graphicProblem("a.png", Buffer.from("<svg/>")), /not a PNG/);
  assert.match(graphicProblem("a.png", Buffer.concat([png, Buffer.alloc(200 * 1024)])), /at most 200 KB/);
  assert.equal(graphicProblem("a.png", Buffer.concat([png.subarray(0, 8), Buffer.alloc(200 * 1024 - 8)])), null, "exactly 200 KB is allowed");
  assert.match(graphicProblem("a.svg", Buffer.from(`<svg>${" ".repeat(200 * 1024)}</svg>`)), /at most 200 KB/);
});

test("a graphic that fails its check is an error, is not copied, and takes the declarations naming it with it", async () => {
  const c = await nimbus({ "graphics/grid.svg": '<svg onload="alert(1)"/>' });
  assert.equal(c.blocking, true);
  const f = c.findings.find((x) => x.rule === "bikeshed/graphics");
  assert.equal(f?.path, "graphics/grid.svg", JSON.stringify(c.findings));
  assert.equal(f.severity, "error");
  assert.ok(!c.output.some((o) => o.rel.endsWith("grid.svg")));
  assert.match(rootOf(c.css), /--pattern: none;/, "the pattern falls back to none");
  assert.doesNotMatch(c.css, /grid\.svg/);
  // The logo found, when it fails, is an error too.
  const logo = await nimbus({ "effects.css": null, "logo/nimbus.svg": "<svg><script>x</script></svg>" });
  assert.ok(logo.findings.some((x) => x.rule === "bikeshed/graphics" && x.path === "logo/nimbus.svg"), JSON.stringify(logo.findings));
  assert.match(rootOf(logo.css), /--logo: none;/);
  // A graphic not in hand cannot be checked, so it is not trusted.
  const carried = nimbusFiles();
  carried.set("graphics/grid.svg", { size: 300, sha256: "a".repeat(64) });
  const unread = await compileDesign({ source: carried.get("DESIGN.md").toString(), files: carried });
  assert.ok(unread.findings.some((x) => x.rule === "bikeshed/graphics" && /could not be read/.test(x.message)), JSON.stringify(unread.findings));
});

test("the stylesheet's second lock drops an effect the effects layer could not have written", async () => {
  // Every effect value comes from the grammar; this is the lock behind it, for a bug in front of it.
  const { designCss } = require("../lib/lib/design/compile.js");
  const c = await nimbus();
  const v = c.vocabulary;
  const hostile = {
    "--logo": 'url("https://evil.example/x.svg")',
    "--pattern": 'url("graphics/../../secret.svg")',
    "--ornament": "url(graphics/x.svg)",
    "--shadow-1": "0 0 1px expression(alert(1))",
    "--glow": "0 0 1px red; } body { color: red",
    "--backdrop": "blur(1px) /* */",
    "--surface-raised": "attr(data-x)",
  };
  const css = designCss({ ...v, effects: { ...v.effects, light: { ...v.effects.light, ...hostile } } }, [], []);
  for (const [p, value] of Object.entries(hostile)) assert.ok(!css.includes(`${p}: ${value}`), `${p}: ${value} reached the stylesheet`);
  assert.match(css, /--motion-enter: bs-rise 480ms/, "and the rest stays");
  assert.match(designCss(v, [], []), /--pattern: url\("graphics\/graphics\/grid\.svg"\);/, "an address the compiler wrote passes");
});

test("a drop cap is normal, or two to four lines deep, and nothing else", () => {
  const value = (v) => {
    const p = parse(`:root { --initial-letter: ${v}; }`);
    return errors(p).length ? null : p.light.get("--initial-letter")?.value;
  };
  assert.equal(value("3"), "3");
  assert.equal(value("none"), "normal", "none is written as the property's own word for no drop cap");
  assert.equal(value("normal"), "normal");
  for (const bad of ["5", "1", "2.5", "3px", "drop"]) assert.equal(value(bad), null, bad);
  assert.equal(EFFECT_DEFAULTS["--initial-letter"], "normal");
});
