// SPDX-License-Identifier: Apache-2.0
// Design… says what a document wears and why, previews a design on it inert, applies it to the version on screen, and says which gate refused it (SPEC §25).

import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { DesignDialog } from "./DesignDialog";
import { ToastProvider } from "./Toast";

const DESIGNS = {
  yours: [
    { id: "mine", title: "Mine", kind: "design", description: null, folder: null, owner: "me@example.com", updatedAt: null },
    { id: "house", title: "House", kind: "design", description: null, folder: null, owner: "me@example.com", updatedAt: null },
  ],
  shared: [{ id: "team", title: "Team", kind: "design", description: null, folder: null, owner: "dana@example.com", updatedAt: null }],
  usedBefore: [],
  builtIn: [{ id: "plain", title: "Plain", kind: "design", description: null, folder: "Built in", owner: "op@example.com", updatedAt: null }],
};

const ACME = { id: "acme", version: "v4", title: "Acme", reason: "folder" as const, available: true, current: "v4", outOfDate: false };

let posted: Array<Record<string, unknown>> = [];
let restyled: () => Response;

beforeEach(() => {
  posted = [];
  restyled = () => new Response(JSON.stringify({ docId: "q3", versionId: "v5", deduped: false, design: { id: "mine", version: "v2", title: "Mine" } }), { status: 200 });
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      if (url.startsWith("/template?")) return new Response(JSON.stringify(DESIGNS), { status: 200 });
      const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
      posted.push(body);
      if (body.op === "preview") return new Response(JSON.stringify({ html: `<html><body><p>Q3 in ${String(body.design)}</p></body></html>`, design: null }), { status: 200 });
      if (body.op === "restyle") return restyled();
      return new Response("{}", { status: 200 });
    }),
  );
});
afterEach(() => vi.unstubAllGlobals());

function mount(props: Partial<Parameters<typeof DesignDialog>[0]> = {}) {
  const onApplied = vi.fn();
  const onClose = vi.fn();
  render(
    <ToastProvider>
      <DesignDialog
        docId="q3"
        title="Q3 plan"
        kind="document"
        format="markdown"
        wearsDesign
        baseVersion="v4"
        unpublished={false}
        binding={ACME}
        folder={{ id: "house", title: "House" }}
        held={null}
        onClose={onClose}
        onApplied={onApplied}
        {...props}
      />
    </ToastProvider>,
  );
  return { onApplied, onClose };
}

const settle = () => act(async () => {});
const now = () => screen.getByTestId("design-now").textContent;
const previews = () => posted.filter((b) => b.op === "preview").map((b) => b.design);
const apply = () => screen.getByRole("button", { name: "Apply" }) as HTMLButtonElement;

describe("Design…", () => {
  it("says what it wears and why, and previews the one chosen as the server dresses it, in a frame that runs nothing", async () => {
    mount();
    await settle();
    expect(now()).toBe("Acme · its folder's design when it was made");
    expect(previews()).toEqual(["acme"]);
    const frame = screen.getByTitle("Preview of Q3 plan") as HTMLIFrameElement;
    expect(frame.getAttribute("sandbox")).toBe("allow-same-origin");
    expect(frame.getAttribute("srcdoc")).toContain("Q3 in acme");
  });

  it("groups the choices as everywhere: this folder's, yours, shared with you, built in, and No design for Markdown", async () => {
    mount();
    await settle();
    const list = screen.getByRole("listbox", { name: "Design" });
    expect(Array.from(list.querySelectorAll(".use-designs-heading")).map((h) => h.textContent)).toEqual([
      "This folder's design",
      "Yours",
      "Shared with you",
      "Built in",
    ]);
    // House is the folder's, so it is listed once, there.
    expect(within(list).getAllByRole("option").map((o) => o.textContent)).toEqual(["House", "Mine", "Team", "Plain", "No design"]);
  });

  it("offers an HTML page that links the design no No design: its design can be changed, not taken off", async () => {
    mount({ format: "html" });
    await settle();
    expect(within(screen.getByRole("listbox", { name: "Design" })).getAllByRole("option").map((o) => o.textContent)).toEqual(["House", "Mine", "Team", "Plain"]);
  });

  it("applies the one chosen to the version on screen, with the note, and says what it made", async () => {
    const { onApplied } = mount();
    await settle();
    fireEvent.click(screen.getByRole("option", { name: "Mine" }));
    await settle();
    expect(screen.getByTitle("Preview of Q3 plan").getAttribute("srcdoc")).toContain("Q3 in mine");
    fireEvent.change(screen.getByLabelText("Note"), { target: { value: "  Our new look  " } });
    await act(async () => fireEvent.click(apply()));
    expect(posted.filter((b) => b.op === "restyle")).toEqual([{ op: "restyle", docId: "q3", baseVersion: "v4", design: "mine", note: "Our new look" }]);
    expect(onApplied).toHaveBeenCalledWith(expect.objectContaining({ versionId: "v5" }));
    expect(screen.getByText("Published v5 in Mine.")).toBeTruthy();
  });

  it("takes a Markdown page's design off with No design", async () => {
    mount();
    await settle();
    fireEvent.click(screen.getByRole("option", { name: "No design" }));
    await settle();
    expect(previews()).toEqual(["acme", null]);
    await act(async () => fireEvent.click(apply()));
    expect(posted.find((b) => b.op === "restyle")).toEqual({ op: "restyle", docId: "q3", baseVersion: "v4", design: null });
  });

  it("says which gate refused it, in words, and keeps the dialog open", async () => {
    restyled = () =>
      new Response(JSON.stringify({ error: "restyling waits for the review: Resolve all comments before publishing a new version.", unresolvedCount: 3, pendingSuggestions: 1 }), { status: 409 });
    const { onApplied } = mount();
    await settle();
    fireEvent.click(screen.getByRole("option", { name: "Mine" }));
    await act(async () => fireEvent.click(apply()));
    expect(screen.getByRole("alert").textContent).toBe("You can restyle it after the review: 3 open threads, 1 of them a suggested edit.");
    expect(onApplied).not.toHaveBeenCalled();
  });

  it("holds Apply while the review is open, and says why", async () => {
    mount({ held: "after the review: 2 open threads" });
    await settle();
    fireEvent.click(screen.getByRole("option", { name: "Mine" }));
    expect(apply().disabled).toBe(true);
    expect(screen.getByText("You can restyle it after the review: 2 open threads.")).toBeTruthy();
  });

  it("has nothing to apply for the design it already wears, until that design moves on", async () => {
    mount();
    await settle();
    expect(apply().disabled).toBe(true);
    expect(screen.getByText("It already wears this design.")).toBeTruthy();
  });

  it("starts on an updated design, and restyles it into its latest version", async () => {
    mount({ binding: { ...ACME, current: "v5", outOfDate: true }, initial: { id: "acme", title: "Acme" } });
    await settle();
    expect(now()).toBe("Acme · its folder's design when it was made · updated since");
    expect(apply().disabled).toBe(false);
    await act(async () => fireEvent.click(apply()));
    expect(posted.find((b) => b.op === "restyle")).toMatchObject({ design: "acme", baseVersion: "v4" });
  });

  it("waits for what it wears before it starts anywhere", async () => {
    const view = render(
      <ToastProvider>
        <DesignDialog docId="q3" title="Q3 plan" kind="document" format="markdown" wearsDesign={false} baseVersion="v4" unpublished={false} binding={undefined} folder={null} held={null} onClose={() => {}} onApplied={() => {}} />
      </ToastProvider>,
    );
    await settle();
    expect(now()).toBe("…");
    expect(previews()).toEqual([]);
    view.rerender(
      <ToastProvider>
        <DesignDialog docId="q3" title="Q3 plan" kind="document" format="markdown" wearsDesign={false} baseVersion="v4" unpublished={false} binding={null} folder={null} held={null} onClose={() => {}} onApplied={() => {}} />
      </ToastProvider>,
    );
    await settle();
    expect(now()).toBe("No design");
    expect(previews()).toEqual([null]);
    expect(screen.getByText("It wears no design now.")).toBeTruthy();
  });

  it("says a design that is gone is gone, and starts on nothing rather than on taking it off", async () => {
    mount({ binding: { ...ACME, available: false } });
    await settle();
    expect(now()).toBe("Acme · its folder's design when it was made · no longer available");
    expect(screen.getByText("Choose a design to see it here.")).toBeTruthy();
    expect(previews()).toEqual([]);
    expect(apply().disabled).toBe(true);
  });

  it("offers a page that sets its own styles to its agent instead, and previews nothing", async () => {
    const writeText = vi.fn(async () => {});
    vi.stubGlobal("navigator", { ...navigator, clipboard: { writeText } });
    const { onClose } = mount({ format: "html", wearsDesign: false, binding: null });
    await settle();
    expect(screen.getByText("This page sets its own styles.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Apply" })).toBeNull();
    expect(previews()).toEqual([]);
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Have your agent make it design-aware" })));
    const text = (writeText.mock.calls[0] as unknown as [string])[0];
    expect(text).toContain('"Q3 plan"');
    expect(text).toContain("design-aware");
    expect(text).toContain("against version v4");
    expect(onClose).toHaveBeenCalled();
  });

  it("on a copy not published yet, says what it wears and when that can change, and offers nothing to apply", async () => {
    mount({ unpublished: true, binding: { ...ACME, reason: "template" } });
    await settle();
    expect(now()).toBe("Acme · its template's design");
    expect(screen.getByText("You can change its design once it's published.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Apply" })).toBeNull();
    expect(previews()).toEqual([]);
  });

  it("tells a template's editor that what was made from it stays as it is, and a scripted page's that its scripts stop", async () => {
    mount({ kind: "template", runsScripts: true });
    await settle();
    expect(screen.getByText("Documents already made from it don't change.")).toBeTruthy();
    expect(screen.getByText("Applying it stops its scripts until someone trusts it again.")).toBeTruthy();
  });
});
