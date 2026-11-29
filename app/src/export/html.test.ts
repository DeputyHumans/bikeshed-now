// SPDX-License-Identifier: Apache-2.0
// Downloads go through the gated paths, with sane filenames (SPEC §2, §11).

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { downloadEntry, downloadSource, downloadZip } from "./html";

function anchors(): HTMLAnchorElement[] {
  return clicked;
}

let clicked: HTMLAnchorElement[] = [];

describe("downloads", () => {
  beforeEach(() => {
    clicked = [];
    vi.stubGlobal("URL", {
      ...URL,
      createObjectURL: () => "blob:test",
      revokeObjectURL: () => {},
    });
    // Capture the anchor instead of letting jsdom try to navigate, which it
    // cannot do and would log as an unimplemented feature on every test.
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      clicked.push(this);
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("fetches the entry through the gated content path", async () => {
    const fetchMock = vi.fn(async () => new Response("<p>x</p>", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    await downloadEntry("d1", "v2", "index.html", "Q3 Memo");
    expect(fetchMock).toHaveBeenCalledWith("/content/d1/v2/index.html", {
      credentials: "same-origin",
    });
    expect(anchors()[0].download).toBe("Q3-Memo.html");
  });

  it("names the Markdown source by its own extension", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("# x", { status: 200 })));
    await downloadSource("d1", "v2", "index.md", "Q3 Memo");
    expect(anchors()[0].download).toBe("Q3-Memo.md");
  });

  it("sanitizes a hostile title into a filename", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("x", { status: 200 })));
    await downloadEntry("d1", "v2", "index.html", "../../etc/passwd");
    // No separators survive, and no leading dots: a file called "..-..-etc"
    // is hidden on Unix and tells the reader nothing.
    expect(anchors()[0].download).toBe("etc-passwd.html");
    expect(anchors()[0].download).not.toContain("/");
  });

  it("falls back to a usable name when the title sanitizes away entirely", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("x", { status: 200 })));
    await downloadEntry("d1", "v2", "index.html", "///");
    expect(anchors()[0].download).toBe("document.html");
  });

  it("explains an expired session rather than failing silently", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(null, { status: 401 })));
    await expect(downloadEntry("d1", "v2", "index.html", "x")).rejects.toThrow(
      /session expired/i,
    );
  });

  it("carries an unlisted link's token, so a reader without an account can download what they read", async () => {
    const fetchMock = vi.fn(async () => new Response("# x", { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);
    await downloadEntry("d1", "v2", "index.html", "Q3 Memo", { linkKey: "tok_123" });
    await downloadSource("d1", "v2", "index.md", "Q3 Memo", "tok_123");
    expect(fetchMock.mock.calls.map((c) => (c as unknown[])[0])).toEqual([
      "/content/~tok_123/d1/v2/index.html",
      "/content/~tok_123/d1/v2/index.md",
    ]);
    expect(anchors()[1].download).toBe("Q3-Memo.md");
    downloadZip("d1", "v2", "tok_123");
    expect(anchors()[2].getAttribute("href")).toBe("/download/d1/v2?k=tok_123");
  });

  it("sends a multi-file bundle through the server, not the browser", () => {
    // Assembling a zip client-side would mean a zip library, and the app ships
    // with none by design.
    downloadZip("d1", "v2");
    expect(anchors()[0].getAttribute("href")).toBe("/download/d1/v2");
    expect(anchors()[0].rel).toBe("noopener");
  });
});

describe("download failures", () => {
  beforeEach(() => {
    clicked = [];
  });

  it("reports the status when the fetch fails for another reason", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(null, { status: 500 })));
    await expect(downloadEntry("d1", "v2", "index.html", "x")).rejects.toThrow(/500/);
  });
});

describe("a page that wears a design", () => {
  /** What was saved, read back. */
  let saved: Blob[] = [];
  const PAGE =
    '<!DOCTYPE html><html><head><title>Q3</title><link rel="stylesheet" href="_design/design.css"></head><body><h1>Q3</h1></body></html>';
  const CSS = ':root{--color-primary:#123456}@font-face{font-family:"Acme Sans";src:url("fonts/acme.woff2") format("woff2")}h1::after{content:"</style>"}';

  beforeEach(() => {
    clicked = [];
    saved = [];
    // A URL that still constructs: the export resolves the stylesheet against the page.
    class TestURL extends URL {
      static createObjectURL = (blob: Blob) => {
        saved.push(blob);
        return "blob:test";
      };
      static revokeObjectURL = () => {};
    }
    vi.stubGlobal("URL", TestURL);
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
      clicked.push(this);
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  const serve = (files: Record<string, Response>) => {
    const asked: string[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        asked.push(url);
        return files[url]?.clone() ?? new Response(null, { status: 404 });
      }),
    );
    return asked;
  };
  // A Response's blob reads itself; jsdom's own Blob, which the export makes, is read by its FileReader.
  const text = (blob: Blob) =>
    typeof blob.text === "function"
      ? blob.text()
      : new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result));
          reader.readAsText(blob);
        });

  it("downloads with its stylesheet and fonts in it, so the one file keeps its look offline", async () => {
    const asked = serve({
      "/content/q3/v4/index.html": new Response(PAGE, { status: 200 }),
      "/content/q3/v4/_design/design.css": new Response(CSS, { status: 200 }),
      "/content/q3/v4/_design/fonts/acme.woff2": new Response(new Uint8Array([1, 2, 3]), { status: 200, headers: { "content-type": "font/woff2" } }),
    });
    await downloadEntry("q3", "v4", "index.html", "Q3");
    expect(asked).toEqual(["/content/q3/v4/index.html", "/content/q3/v4/_design/design.css", "/content/q3/v4/_design/fonts/acme.woff2"]);
    const html = await text(saved[0]);
    expect(html).not.toContain('href="_design/design.css"');
    expect(html).toContain("<style>:root{--color-primary:#123456}");
    expect(html).toContain('url("data:font/woff2;base64,AQID")');
    // Nothing in the stylesheet can close the element it now sits in.
    expect(html).toContain('content:"<\\/style>"');
    expect(html.match(/<\/style>/g)).toHaveLength(1);
    expect(html).toContain("<h1>Q3</h1>");
    expect(anchors()[0].download).toBe("Q3.html");
  });

  it("reads them through the link a reader came by", async () => {
    const asked = serve({
      "/content/~tok/q3/v4/index.html": new Response(PAGE, { status: 200 }),
      "/content/~tok/q3/v4/_design/design.css": new Response(":root{}", { status: 200 }),
    });
    await downloadEntry("q3", "v4", "index.html", "Q3", { linkKey: "tok" });
    expect(asked).toEqual(["/content/~tok/q3/v4/index.html", "/content/~tok/q3/v4/_design/design.css"]);
    expect(await text(saved[0])).toContain("<style>:root{}</style>");
  });

  it("keeps the link when the stylesheet cannot be had, rather than download nothing", async () => {
    serve({ "/content/q3/v4/index.html": new Response(PAGE, { status: 200 }) });
    await downloadEntry("q3", "v4", "index.html", "Q3");
    expect(await text(saved[0])).toBe(PAGE);
  });

  it("leaves a page that wears none, and the Markdown source, exactly as they were served", async () => {
    const own = '<html><head><link rel="stylesheet" href="own.css"></head><body>x</body></html>';
    const source = '# Q3\n\n<link rel="stylesheet" href="_design/design.css">';
    const asked = serve({
      "/content/q3/v4/index.html": new Response(own, { status: 200 }),
      "/content/q3/v4/index.md": new Response(source, { status: 200 }),
    });
    await downloadEntry("q3", "v4", "index.html", "Q3");
    await downloadSource("q3", "v4", "index.md", "Q3");
    expect(asked).toEqual(["/content/q3/v4/index.html", "/content/q3/v4/index.md"]);
    expect(await text(saved[0])).toBe(own);
    expect(await text(saved[1])).toBe(source);
  });
});
