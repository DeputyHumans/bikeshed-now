// SPDX-License-Identifier: Apache-2.0
// The source-file editor is the inline editor over a file's page: labelled, saved by hand against the version it opened, refused with the edit kept, and previewed unsaved (SPEC §25, §26).

import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { OWN_ATTR } from "../brand/dom";
import { SourceEditor } from "./SourceEditor";

const PAGE = `<!DOCTYPE html><html><head><style>body{margin:0}</style></head><body><main>
<section id="preamble"><pre><code class="language-yaml">name: Acme
colors:
  primary: "#123456"
</code></pre></section>
<section id="overview"><h2>Overview</h2><p>Plain and warm.</p></section></main></body></html>`;

let posted: Array<Record<string, unknown>> = [];
let saving: () => Response;
let previewing: () => Response;

beforeEach(() => {
  posted = [];
  saving = () => new Response(JSON.stringify({ docId: "acme", path: "DESIGN.md", versionId: "v4", deduped: false }), { status: 200 });
  previewing = () =>
    new Response(
      JSON.stringify({
        html: "<html><body><h1>Acme, previewed</h1></body></html>",
        checks: { errors: 0, warnings: 1, findings: [{ severity: "warning", message: "Body text on surface is 4.1:1, below 4.5:1." }] },
      }),
      { status: 200 },
    );
  vi.stubGlobal(
    "fetch",
    vi.fn(async (_url: string, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
      posted.push(body);
      if (body.op === "file") return new Response(JSON.stringify({ path: body.path, version: "v3", exists: true, markdown: "", html: PAGE }), { status: 200 });
      if (body.op === "file-save") return saving();
      if (body.op === "file-preview") return previewing();
      return new Response("{}", { status: 200 });
    }),
  );
});
afterEach(() => vi.unstubAllGlobals());

/** jsdom renders no `srcdoc`: the page is put in the frame by hand, and its load fired, as a browser would. */
async function loadFrame(title: string): Promise<Document> {
  const frame = screen.getByTitle(title) as HTMLIFrameElement;
  const doc = frame.contentDocument!;
  doc.documentElement.innerHTML = new DOMParser().parseFromString(frame.getAttribute("srcdoc") ?? "", "text/html").documentElement.innerHTML;
  await act(async () => {
    fireEvent.load(frame);
  });
  return doc;
}

function mount(props: Partial<Parameters<typeof SourceEditor>[0]> = {}) {
  const onSaved = vi.fn();
  const onClose = vi.fn();
  render(<SourceEditor docId="acme" title="Acme" paths={["DESIGN.md", "VOICE.md"]} start="DESIGN.md" onClose={onClose} onSaved={onSaved} {...props} />);
  return { onSaved, onClose };
}
const settle = () => act(async () => {});
const findings = () => Array.from(document.querySelectorAll(".source-findings li")).map((li) => li.textContent);
const type = (doc: Document) => act(() => void doc.dispatchEvent(new Event("input", { bubbles: true })));

describe("the source-file editor", () => {
  it("opens the file in the editor that edits documents, with its settings block labelled by decoration of ours", async () => {
    mount();
    await settle();
    expect(posted).toEqual([{ op: "file", docId: "acme", path: "DESIGN.md" }]);
    const frame = screen.getByTitle("DESIGN.md, being edited") as HTMLIFrameElement;
    expect(frame.getAttribute("sandbox")).toBe("allow-same-origin");
    const doc = await loadFrame("DESIGN.md, being edited");
    expect(doc.body.getAttribute("contenteditable")).toBe("true");
    expect(doc.querySelector(`style[${OWN_ATTR}="source-label-style"]`)?.textContent).toContain('content: "Tokens"');
    expect(screen.getByRole("toolbar", { name: "Formatting" })).toBeTruthy();
  });

  it("saves nothing as it is typed in, and saves the page by hand, against the version it opened, with the note", async () => {
    const { onSaved } = mount();
    await settle();
    const doc = await loadFrame("DESIGN.md, being edited");
    doc.querySelector("#overview p")!.textContent = "Plain, warm and quick.";
    await type(doc);
    await act(async () => {
      await new Promise((r) => setTimeout(r, 1200));
    });
    expect(posted.filter((b) => b.op === "file-save")).toEqual([]);
    expect(screen.getByRole("status", { name: "" }).textContent).toBe("Unsaved changes");
    fireEvent.change(screen.getByLabelText("Note"), { target: { value: " Warmer overview " } });
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Save" })));
    const saves = posted.filter((b) => b.op === "file-save");
    expect(saves).toHaveLength(1);
    expect(saves[0]).toMatchObject({ docId: "acme", path: "DESIGN.md", baseVersion: "v3", note: "Warmer overview" });
    const html = String(saves[0].html);
    expect(html).toContain("Plain, warm and quick.");
    expect(html).toContain("name: Acme");
    for (const artifact of ["Tokens", OWN_ATTR, "contenteditable", "spellcheck"]) expect(html, artifact).not.toContain(artifact);
    expect(onSaved).toHaveBeenCalledWith("DESIGN.md", expect.objectContaining({ versionId: "v4" }));
  }, 10_000);

  it("keeps the edit on screen, and says why, when a save is refused", async () => {
    saving = () => new Response(JSON.stringify({ error: "saving DESIGN.md waits for the review: …", unresolvedCount: 2, pendingSuggestions: 0 }), { status: 409 });
    const { onSaved } = mount();
    await settle();
    const doc = await loadFrame("DESIGN.md, being edited");
    doc.querySelector("#overview p")!.textContent = "Keep this edit.";
    await type(doc);
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Save" })));
    expect(screen.getByText("You can save it after the review: 2 open threads.")).toBeTruthy();
    expect(doc.body.textContent).toContain("Keep this edit.");
    expect(doc.body.getAttribute("contenteditable")).toBe("true");
    expect(onSaved).not.toHaveBeenCalled();
  });

  it("previews a design's unsaved edit as its page, inert, with what its checks found", async () => {
    mount();
    await settle();
    const doc = await loadFrame("DESIGN.md, being edited");
    doc.querySelector("#overview p")!.textContent = "Unsaved words.";
    await type(doc);
    await act(async () => fireEvent.click(screen.getByLabelText("Preview")));
    const ask = posted.find((b) => b.op === "file-preview")!;
    expect(ask).toMatchObject({ docId: "acme", path: "DESIGN.md" });
    expect(String(ask.html)).toContain("Unsaved words.");
    expect(String(ask.html)).not.toContain("Tokens");
    const preview = screen.getByTitle("Preview of Acme") as HTMLIFrameElement;
    expect(preview.getAttribute("sandbox")).toBe("allow-same-origin");
    expect(preview.getAttribute("srcdoc")).toContain("Acme, previewed");
    expect(findings()).toEqual(["Worth fixing: Body text on surface is 4.1:1, below 4.5:1."]);
    // The edit is behind it, kept, not gone.
    expect((screen.getByTitle("DESIGN.md, being edited") as HTMLIFrameElement).hidden).toBe(true);
    await act(async () => fireEvent.click(screen.getByLabelText("Preview")));
    expect(screen.queryByTitle("Preview of Acme")).toBeNull();
    expect((screen.getByTitle("DESIGN.md, being edited") as HTMLIFrameElement).hidden).toBe(false);
  });

  it("says why a design's edit cannot be previewed", async () => {
    previewing = () => new Response(JSON.stringify({ error: "the front matter defines no tokens", findings: [{ severity: "error", message: "No tokens." }] }), { status: 200 });
    mount();
    await settle();
    await loadFrame("DESIGN.md, being edited");
    await act(async () => fireEvent.click(screen.getByLabelText("Preview")));
    expect(screen.getByText("The front matter defines no tokens.")).toBeTruthy();
    expect(findings()).toEqual(["Must fix: No tokens."]);
  });

  it("edits instructions for agents alone, unlabelled, with no preview and no tabs", async () => {
    mount({ paths: ["AGENTS.md"], start: "AGENTS.md", title: "Invoice" });
    await settle();
    expect(screen.getByRole("dialog", { name: "Edit instructions for agents" })).toBeTruthy();
    expect(screen.queryByRole("tablist")).toBeNull();
    expect(screen.queryByLabelText("Preview")).toBeNull();
    const doc = await loadFrame("AGENTS.md, being edited");
    expect(doc.querySelector(`style[${OWN_ATTR}="source-label-style"]`)).toBeNull();
  });

  it("moves to another file only when nothing would be lost, and labels VOICE.md's settings as such", async () => {
    const confirm = vi.fn(() => false);
    vi.stubGlobal("confirm", confirm);
    mount();
    await settle();
    const doc = await loadFrame("DESIGN.md, being edited");
    await type(doc);
    fireEvent.click(screen.getByRole("tab", { name: "VOICE.md" }));
    expect(confirm).toHaveBeenCalledWith("Leave without saving your changes to DESIGN.md?");
    expect(screen.getByRole("tab", { name: "DESIGN.md" }).getAttribute("aria-selected")).toBe("true");
    confirm.mockReturnValue(true);
    fireEvent.click(screen.getByRole("tab", { name: "VOICE.md" }));
    await settle();
    expect(posted.at(-1)).toEqual({ op: "file", docId: "acme", path: "VOICE.md" });
    const voice = await loadFrame("VOICE.md, being edited");
    expect(voice.querySelector(`style[${OWN_ATTR}="source-label-style"]`)?.textContent).toContain('content: "Voice settings"');
  });
});
