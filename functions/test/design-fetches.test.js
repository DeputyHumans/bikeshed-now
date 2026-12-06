// SPDX-License-Identifier: Apache-2.0
// What a page, a Markdown file or a stylesheet loads, read by the one scanner the template refusal uses: every load, local or not, and the refusal's own answer unchanged, the refusal being SPEC §26's (SPEC §27).

const { test } = require("node:test");
const assert = require("node:assert/strict");

const lib = () => require("../lib/lib/design/fetches.js");

/**
 * The refusal's scanner as it stood before it found local loads too, copied here so it can't drift with the code under test:
 * `externalFetches` must answer exactly what this answers, for every text.
 */
const BEFORE = [
  [/\b(?:src|srcset|poster|data)\s*=\s*["']?\s*(?:https?:)?\/\//i, "a src="],
  [/<link\b[^>]*\bhref\s*=\s*["']?\s*(?:https?:)?\/\//i, "a <link href>"],
  [/url\(\s*['"]?\s*(?:https?:)?\/\//i, "a url()"],
  [/@import\s+(?:url\()?\s*['"]?\s*(?:https?:)?\/\//i, "an @import"],
  [/!\[[^\]]*\]\(\s*<?(?:https?:)?\/\//i, "a Markdown image"],
  [/<(?:iframe|object|embed)\b[^>]*\b(?:src|data)\s*=\s*["']?\s*(?:https?:)?\/\//i, "an embedded page"],
];
const before = (text) => BEFORE.filter(([re]) => re.test(text)).map(([, what]) => what);

const urls = (text, kind) => lib().referencesIn(text, kind).map((r) => r.url);

test("referencesIn finds a page's local loads as well as another site's: src, poster, data, a stylesheet link, url(), @import and an embedded page", () => {
  const html = [
    '<link rel="stylesheet" href="css/site.css">',
    "<link rel=icon href=//cdn.example.com/i.png>",
    '<a href="about.html">About</a>',
    "<img src='img/a.png' alt=x>",
    '<video poster="img/still.jpg" src=media/film.mp4></video>',
    '<object data="doc.pdf"></object>',
    '<iframe src="frame.html"></iframe>',
    '<div style="background: url(img/bg.png)"></div>',
    "<style>@import 'print.css'; .x { background: url( \"img/x.png\" ) }</style>",
  ].join("\n");
  assert.deepEqual(urls(html, "html"), [
    "css/site.css",
    "//cdn.example.com/i.png",
    "img/a.png",
    "img/still.jpg",
    "media/film.mp4",
    "doc.pdf",
    "doc.pdf",
    "frame.html",
    "frame.html",
    "img/bg.png",
    "print.css",
    "img/x.png",
  ], "an <a href> is followed, never fetched, so it is no load; an embedded page's src is both a src= and an embedded page");
});

test("referencesIn reads every entry of a srcset, and each one's address alone", () => {
  const got = lib().referencesIn('<img srcset="img/a-1x.png 1x, img/a-2x.png 2x,img/a-3x.png 3x" src="img/a.png">', "html");
  assert.deepEqual(got.map((r) => r.url), ["img/a-1x.png", "img/a-2x.png", "img/a-3x.png", "img/a.png"]);
});

test("referencesIn reads a Markdown image only in Markdown, and a stylesheet only for url() and @import", () => {
  const md = '# Travel\n\n![Map](../img/map.png "The map")\n\n![Logo](<img/my logo.png>)\n\n<img src="img/raw.png">\n';
  assert.deepEqual(urls(md, "markdown"), ["../img/map.png", "img/my logo.png", "img/raw.png"]);
  assert.deepEqual(urls(md, "html"), ["img/raw.png"], "in HTML, Markdown's image syntax is text");
  const css = '@import url("base.css");\n@font-face { src: url(../fonts/a.woff2) format("woff2"); }\n.x { background: url(\'img/x.png\'); } /* src="no.png" */\n';
  assert.deepEqual(urls(css, "css"), ["base.css", "base.css", "../fonts/a.woff2", "img/x.png"], "an @import url() is both, and a src= in a stylesheet is no load");
});

test("referencesIn reads a quoted address to its own closing quote, whatever it holds, and nothing inside it is a load of its own", () => {
  assert.deepEqual(urls('<img src="img/data=1.png">', "html"), ["img/data=1.png"]);
  assert.deepEqual(urls('.x { background: url("img/a-url(1).png") }', "css"), ["img/a-url(1).png"]);
  assert.deepEqual(urls('<img srcset="a.png 1x, img/poster=2.png 2x">', "html"), ["a.png", "img/poster=2.png"]);
  assert.deepEqual(urls("![a](<img/data=1.png>)", "markdown"), ["img/data=1.png"]);
  assert.deepEqual(urls('<video src="a.mp4" poster=still.png></video><img src=b.png>', "html"), ["a.mp4", "still.png", "b.png"], "outside a quote, each is its own");
});

test("referencesIn keeps each load's place in the text, so the first a page shows comes first", () => {
  const got = lib().referencesIn('<p>![b](b.png)</p><img src="a.png">![c](c.png)', "markdown");
  assert.deepEqual(got.map((r) => [r.url, r.how]), [["b.png", "a Markdown image"], ["a.png", "a src="], ["c.png", "a Markdown image"]]);
});

const CORPUS = [
  "",
  "<p>nothing</p>",
  '<img src="//x.example/a.png">',
  '<img src="https://x.example/a.png">',
  "<img src=HTTP://x.example/a.png>",
  '<img src="img/a.png">',
  '<img srcset="a.png 1x, //x.example/b.png 2x">',
  '<img srcset=",//x.example/b.png">',
  '<img data-src="//x.example/lazy.png">',
  '<img src="a data=//x.example/inner">',
  "<img src='\"//x.example/a.png'>",
  '<img src=""//x.example/a.png>',
  '<link rel="stylesheet" href="local.css" data-href="//x.example/a.css">',
  '<link href="//x.example/a.css" rel=stylesheet title="local.css">',
  "<link <link href=//x.example/a.css>",
  '<link rel=stylesheet>\n<a href="//x.example/page">',
  "<linkhref=//x.example/a.css>",
  '<LINK HREF="//x.example/a.css">',
  "url(//x.example/a.png)",
  "url( 'https://x.example/a.png' )",
  "myurl(//x.example/a.png)",
  "url(url(//x.example/a.png))",
  "@import url(//x.example/a.css);",
  "@import url (//x.example/a.css);",
  "@import 'https://x.example/a.css';",
  "@importurl(//x.example/a.css)",
  "@import url(url(//x.example/a.css))",
  "![a](//x.example/a.png)",
  "![a ![b](//x.example/b.png)",
  "![a](<//x.example/a.png>)",
  "![a] (//x.example/a.png)",
  "![a](local.png) ![b](https://x.example/b.png)",
  '<iframe src="frame.html" data-x="1" src2="//x.example">',
  '<iframe title="a" src="//x.example/frame">',
  '<object type=a data="//x.example/doc.pdf">',
  "<embed src=//x.example/e.swf>",
  '<iframe srcset="//x.example/frame">',
  "<iframe\nsrc=//x.example/frame>",
  '<video poster="//x.example/still.jpg">',
  "<img src = '  //x.example/a.png'>",
  '<img\tsrc\t=\t"\t//x.example/a.png">',
  "<p>src= //x.example</p>",
  "<p>src=//x.example data=/local</p>",
  "<style>.a{background:url(\"//x.example/a.png\")}</style>",
  // Markdown takes no space after its `<`, so none of these is another site's address.
  "![a](< //x.example/a.png>)",
  "![a](<\t//x.example/a.png>)",
  "![a](< https://x.example/a.png>)",
  "<img src=\" //x.example/a.png\">",
  "url( ' //x.example/a.png' )",
];

test("externalFetches answers exactly what it answered before, on every text the corpus holds", () => {
  for (const text of CORPUS) assert.deepEqual(lib().externalFetches(text), before(text), JSON.stringify(text));
});

test("externalFetches answers exactly what it answered before, on 10,000 texts made of the scanner's own pieces", () => {
  const PIECES = [
    "<img ", "<link ", "<iframe ", "<object ", "<embed ", "<a ", "<video ", "src", "srcset", "poster", "data", "href", "data-src", "src2",
    "=", " = ", '"', "'", " ", "\t", "\n", ">", "<", "url(", "url( ", ")", "@import ", "@import url(", "![", "](", "]", "[", "<", ",",
    "//", "https://", "HTTP://", "http:", "x.example/a.png", "a.png", "1x", "2x", ";", "local.css", "my", "url",
    // Whitespace after each opener and each quote, which an address may or may not start with.
    "](< ", "](<\t", "(< ", "< ", "=\" ", "=' ", "url(\" ", "url(' ", "@import \" ", "src= ", "data=\t",
  ];
  let seed = 20261206;
  const random = () => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  };
  let found = 0;
  for (let i = 0; i < 10000; i++) {
    let text = "";
    for (let n = 1 + Math.floor(random() * 24); n > 0; n--) text += PIECES[Math.floor(random() * PIECES.length)];
    const want = before(text);
    if (want.length > 0) found += 1;
    assert.deepEqual(lib().externalFetches(text), want, JSON.stringify(text));
  }
  assert.ok(found > 600, `the texts reach the refusal often enough to mean something: ${found}`);
});

test("externalFetches answers exactly what it answered before on long texts too, and on long runs of the scanner's own openers", () => {
  const PIECES = [
    "<img ", "<link ", "<iframe ", "<a ", "src", "srcset", "data", "href", "=", " ", "\n", ">", "\"", "'", "url(", ")", "@import ", "![", "](", "]", ",",
    "//", "https://", "x.example/a.png", "a.png", "1x", ";", "local.css",
  ];
  let seed = 20261207;
  const random = () => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  };
  for (let i = 0; i < 40; i++) {
    let text = "";
    for (let n = 0; n < 2000; n++) text += PIECES[Math.floor(random() * PIECES.length)];
    assert.deepEqual(lib().externalFetches(text), before(text), `long text ${i}`);
  }
  for (const opener of ["src=", "srcset=", "url(", "src=\"", "@import ", "<link href=", "<iframe src=", "data="]) {
    for (const tail of ["", "//x.example/a.png", "a.png"]) {
      const text = opener.repeat(20_000) + tail;
      assert.deepEqual(lib().externalFetches(text), before(text), `${opener} × 20,000 then ${JSON.stringify(tail)}`);
    }
  }
});

/**
 * The CPU milliseconds a call takes, the least of three runs, as lib/head.ts's test measures it: a busy runner stretches the wall
 * clock, while a quadratic scan is slow in CPU time on every run.
 */
function timed(fn) {
  let best = Infinity;
  for (let run = 0; run < 3; run++) {
    const started = process.cpuUsage();
    fn();
    const { user, system } = process.cpuUsage(started);
    best = Math.min(best, (user + system) / 1000);
  }
  return best;
}
/**
 * Four scans of a megabyte, one per kind and `externalFetches`, take about 230 ms of CPU here when they are linear; a quadratic
 * scanner took over a minute for one of them. Three seconds leaves a slow runner under coverage room many times over, and is still
 * twenty times below the quadratic one, so the bound separates the two without depending on how fast the machine is.
 */
const TIME_BUDGET_MS = 3_000;
const MEGABYTE = 1024 * 1024;

test("a megabyte after one unclosed quote scans in linear time: the quote is read as far as its cap, and what follows on its own", () => {
  for (const text of ['src="' + "src=".repeat(MEGABYTE / 4), "url('" + "url(".repeat(MEGABYTE / 4), 'srcset="' + "a.png 1x, ".repeat(MEGABYTE / 10), 'src="' + "a".repeat(MEGABYTE)]) {
    const ms = timed(() => {
      lib().externalFetches(text);
      for (const kind of ["html", "markdown", "css"]) lib().referencesIn(text, kind);
    });
    assert.ok(ms < TIME_BUDGET_MS, `${JSON.stringify(text.slice(0, 12))}: took ${ms.toFixed(0)} ms`);
  }
});

for (const opener of ["src=", "srcset=", "url(", "src=\"", "srcset='", "url('", "@import ", "<link href=", "<iframe src=", "![", "![a](<"]) {
  test(`a megabyte of ${JSON.stringify(opener)} repeated scans in linear time, whatever it is read as`, () => {
    const text = opener.repeat(Math.ceil(MEGABYTE / opener.length));
    const ms = timed(() => {
      lib().externalFetches(text);
      for (const kind of ["html", "markdown", "css"]) lib().referencesIn(text, kind);
    });
    assert.ok(ms < TIME_BUDGET_MS, `took ${ms.toFixed(0)} ms`);
  });
}
