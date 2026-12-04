// SPDX-License-Identifier: Apache-2.0
// Design… marks what a document wears, previews a design on it inert and whole, applies it in two moves, says what that does, and which gate refused it (SPEC §25).

import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { DesignDialog } from "./DesignDialog";
import { ToastProvider } from "./Toast";
// Every hand-off button reads one agent choice; here, a stand-in for the account's (ADR 0050).
vi.mock("../agent/choice", () => import("../agent/choiceStub"));

const DESIGNS = {
  yours: [
    { id: "mine", title: "Mine", kind: "design", description: "Ours, warm", folder: null, mine: true, updatedAt: null },
    { id: "house", title: "House", kind: "design", description: null, folder: null, mine: true, updatedAt: null },
  ],
  shared: [{ id: "team", title: "Team", kind: "design", description: null, folder: null, mine: false, updatedAt: null }],
  usedBefore: [],
  builtIn: [{ id: "plain", title: "Plain", kind: "design", description: null, folder: "Built in", mine: false, updatedAt: null }],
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
const restyles = () => posted.filter((b) => b.op === "restyle");
/** The one primary button, whatever it says it will do. */
const primary = () => document.querySelector(".modal-foot .btn-primary") as HTMLButtonElement | null;
const consequence = () => document.querySelector(".design-consequence")?.textContent ?? "";
const option = (name: string) => screen.getByRole("option", { name });
const names = () => within(screen.getByRole("listbox", { name: "Design" })).getAllByRole("option").map((o) => o.getAttribute("aria-label"));
/** Where the picker looks, by the name on its side. */
const look = (name: string) =>
  fireEvent.click(within(screen.getByRole("navigation", { name: "Where to look" })).getAllByRole("button").find((b) => b.querySelector(".design-source-name")?.textContent === name)!);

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

  it("opens on the design it wears, selected and marked Current, with nothing to do until another is chosen", async () => {
    mount();
    await settle();
    expect(option("Acme").getAttribute("aria-selected")).toBe("true");
    expect(option("Acme").querySelector(".chip")?.textContent).toBe("Current");
    expect(primary()!.textContent).toBe("Current design");
    expect(primary()!.disabled).toBe(true);
    expect(consequence()).toBe("Choose another design to see it on this page.");
  });

  it("suggests what it wears, this folder's and No design for Markdown, and has the rest a click away, grouped as everywhere", async () => {
    mount();
    await settle();
    // Acme is worn though no list holds it, so it is suggested where it can be seen and kept.
    expect(names()).toEqual(["Acme", "House", "No design"]);
    look("Everything");
    const list = screen.getByRole("listbox", { name: "Design" });
    expect(Array.from(list.querySelectorAll(".design-group-title")).map((h) => h.textContent)).toEqual(["Yours", "Your team", "Built in"]);
    expect(names()).toEqual(["Mine", "House", "Team", "Plain", "No design"]);
  });

  it("offers an HTML page that links the design no No design: its design can be changed, not taken off", async () => {
    mount({ format: "html" });
    await settle();
    expect(names()).toEqual(["Acme", "House"]);
  });

  it("switches design in two moves, the card and then Use, on the version on screen, and says first what that does", async () => {
    const { onApplied } = mount();
    await settle();
    look("Everything");
    fireEvent.click(option("Mine"));
    await settle();
    expect(screen.getByTitle("Preview of Q3 plan").getAttribute("srcdoc")).toContain("Q3 in mine");
    expect(primary()!.textContent).toBe("Use Mine");
    expect(consequence()).toBe("Publishes v5; its readers see the new look.");
    await act(async () => fireEvent.click(primary()!));
    expect(restyles()).toEqual([{ op: "restyle", docId: "q3", baseVersion: "v4", design: "mine" }]);
    expect(onApplied).toHaveBeenCalledWith(expect.objectContaining({ versionId: "v5" }));
    expect(screen.getByText("Now wearing Mine, as v5.")).toBeTruthy();
  });

  it("undoes a change of design with a version of its own, back to what it wore, from the notice", async () => {
    const { onApplied } = mount();
    await settle();
    look("Everything");
    fireEvent.click(option("Mine"));
    await act(async () => fireEvent.click(primary()!));
    restyled = () => new Response(JSON.stringify({ docId: "q3", versionId: "v6", deduped: false, design: { id: "acme", version: "v4", title: "Acme" } }), { status: 200 });
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Undo" })));
    expect(restyles().at(-1)).toEqual({ op: "restyle", docId: "q3", baseVersion: "v5", design: "acme" });
    expect(screen.getByText("Back in Acme, as v6.")).toBeTruthy();
    expect(onApplied).toHaveBeenLastCalledWith(expect.objectContaining({ versionId: "v6" }));
  });

  it("draws a design the list knows the version of from the page in hand, its stylesheet swapped, asking the server nothing", async () => {
    const versioned = { ...DESIGNS, yours: DESIGNS.yours.map((d) => ({ ...d, version: d.id === "mine" ? "v2" : "v1" })) };
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init?: RequestInit) => {
        if (url.startsWith("/template?")) return new Response(JSON.stringify(versioned), { status: 200 });
        const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
        posted.push(body);
        if (body.op === "preview") return new Response(JSON.stringify({ html: '<html><head><link rel="stylesheet" href="/content/acme/v4/_design/design.css"></head><body><p>Q3</p></body></html>', design: null }), { status: 200 });
        return new Response("{}", { status: 200 });
      }),
    );
    mount();
    await settle();
    look("Everything");
    fireEvent.click(option("Mine"));
    await settle();
    expect(screen.getByTitle("Preview of Q3 plan").getAttribute("srcdoc")).toContain('href="/content/mine/v2/_design/design.css"');
    expect(previews()).toEqual(["acme"]); // one page from the server; the next design is its stylesheet
  });

  it("previews a design under the pointer without choosing it, and goes back to the one chosen when the pointer leaves", async () => {
    mount();
    await settle();
    look("Everything");
    fireEvent.mouseEnter(option("Team"));
    await settle();
    expect(screen.getByTitle("Preview of Q3 plan").getAttribute("srcdoc")).toContain("Q3 in team");
    expect(primary()!.textContent).toBe("Current design");
    fireEvent.mouseLeave(screen.getByRole("listbox", { name: "Design" }));
    await settle();
    expect(screen.getByTitle("Preview of Q3 plan").getAttribute("srcdoc")).toContain("Q3 in acme");
  });

  it("keeps the note out of the way until asked for, and sends it", async () => {
    mount();
    await settle();
    expect(screen.queryByLabelText("Note")).toBeNull();
    look("Everything");
    fireEvent.click(option("Mine"));
    fireEvent.click(screen.getByRole("button", { name: "Add a note" }));
    fireEvent.change(screen.getByLabelText("Note"), { target: { value: "  Our new look  " } });
    await act(async () => fireEvent.click(primary()!));
    expect(restyles()).toEqual([{ op: "restyle", docId: "q3", baseVersion: "v4", design: "mine", note: "Our new look" }]);
  });

  it("applies from the keyboard too: the arrows preview, Ctrl or ⌘ + Enter uses", async () => {
    mount();
    await settle();
    option("Acme").focus();
    fireEvent.keyDown(option("Acme"), { key: "ArrowDown" });
    await settle();
    expect(document.activeElement).toBe(option("House"));
    expect(previews()).toEqual(["acme", "house"]);
    await act(async () => fireEvent.keyDown(option("House"), { key: "Enter", ctrlKey: true }));
    expect(restyles()).toEqual([{ op: "restyle", docId: "q3", baseVersion: "v4", design: "house" }]);
  });

  it("takes a Markdown page's design off with No design, and says so on the button", async () => {
    mount();
    await settle();
    fireEvent.click(option("No design"));
    await settle();
    expect(previews()).toEqual(["acme", null]);
    expect(primary()!.textContent).toBe("Remove the design");
    await act(async () => fireEvent.click(primary()!));
    expect(restyles()).toEqual([{ op: "restyle", docId: "q3", baseVersion: "v4", design: null }]);
  });

  it("says which gate refused it, in words, and keeps the dialog open", async () => {
    restyled = () =>
      new Response(JSON.stringify({ error: "restyling waits for the review: Resolve all comments before publishing a new version.", unresolvedCount: 3, pendingSuggestions: 1 }), { status: 409 });
    const { onApplied } = mount();
    await settle();
    look("Everything");
    fireEvent.click(option("Mine"));
    await act(async () => fireEvent.click(primary()!));
    expect(screen.getByRole("alert").textContent).toBe("You can restyle it after the review: 3 open threads, 1 of them a suggested edit.");
    expect(onApplied).not.toHaveBeenCalled();
  });

  it("holds Use while the review is open, says why, and leads to the threads", async () => {
    const onShowReview = vi.fn();
    mount({ held: "after the review: 2 open threads", onShowReview });
    await settle();
    look("Everything");
    fireEvent.click(option("Mine"));
    expect(primary()!.textContent).toBe("Use Mine");
    expect(primary()!.disabled).toBe(true);
    expect(screen.getByText("You can restyle it after the review: 2 open threads.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "See the open threads" }));
    expect(onShowReview).toHaveBeenCalledTimes(1);
  });

  it("starts on an updated design, marks it, and updates it into its latest version", async () => {
    mount({ binding: { ...ACME, current: "v5", outOfDate: true }, initial: { id: "acme", title: "Acme" } });
    await settle();
    expect(now()).toBe("Acme · its folder's design when it was made");
    expect(Array.from(option("Acme").querySelectorAll(".chip")).map((c) => c.textContent)).toEqual(["Current", "Update available"]);
    expect(primary()!.textContent).toBe("Update to Acme");
    expect(primary()!.disabled).toBe(false);
    await act(async () => fireEvent.click(primary()!));
    expect(restyles()[0]).toMatchObject({ design: "acme", baseVersion: "v4" });
  });

  it("says an update that changes nothing it wears is up to date, and hands the result on so what it wears is asked again", async () => {
    // A design republished with only its own page changed: no version is made, and the server records the latest as worn.
    restyled = () => new Response(JSON.stringify({ docId: "q3", versionId: "v4", deduped: true, design: { id: "acme", version: "v5", title: "Acme", reason: "chosen" } }), { status: 200 });
    const { onApplied } = mount({ binding: { ...ACME, current: "v5", outOfDate: true }, initial: { id: "acme", title: "Acme" } });
    await settle();
    await act(async () => fireEvent.click(primary()!));
    expect(screen.getByText("Up to date with Acme: its latest version looks the same here, so no new version was made.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Undo" })).toBeNull();
    expect(onApplied).toHaveBeenCalledWith(expect.objectContaining({ deduped: true }));
  });

  it("says nothing changed when another design leaves the page as it was", async () => {
    restyled = () => new Response(JSON.stringify({ docId: "q3", versionId: "v4", deduped: true, design: { id: "mine", version: "v2", title: "Mine", reason: "chosen" } }), { status: 200 });
    mount();
    await settle();
    look("Everything");
    fireEvent.click(option("Mine"));
    await act(async () => fireEvent.click(primary()!));
    expect(screen.getByText("Nothing changed: it already wears that design.")).toBeTruthy();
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
    expect(option("No design").getAttribute("aria-selected")).toBe("true");
    expect(option("No design").querySelector(".chip")?.textContent).toBe("Current");
    expect(primary()!.textContent).toBe("Current design");
    expect(primary()!.disabled).toBe(true);
  });

  it("says a design that is gone is gone, and starts on nothing rather than on taking it off", async () => {
    mount({ binding: { ...ACME, available: false } });
    await settle();
    expect(now()).toBe("Acme · its folder's design when it was made · no longer available");
    expect(screen.getByText("Choose a design to see it here.")).toBeTruthy();
    expect(previews()).toEqual([]);
    expect(primary()!.textContent).toBe("Choose a design");
    expect(primary()!.disabled).toBe(true);
  });

  it("offers a page that sets its own styles to its agent instead, with the task first and where the procedure is, and previews nothing", async () => {
    const writeText = vi.fn(async () => {});
    vi.stubGlobal("navigator", { ...navigator, clipboard: { writeText } });
    const { onClose } = mount({ format: "html", wearsDesign: false, binding: null });
    await settle();
    expect(screen.getByText("This page sets its own styles.")).toBeTruthy();
    expect(primary()).toBeNull();
    expect(screen.queryByRole("listbox")).toBeNull();
    expect(previews()).toEqual([]);
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Have your agent make it design-aware" })));
    const text = (writeText.mock.calls[0] as unknown as [string])[0];
    // The task leads, and the agent is sent to the procedure, not told to work it out (ADR 0056).
    expect(text.split("\n")[0]).toMatch(/^Make the Bikeshed document "Q3 plan", at .+ \(id [^,]+, version v4\), design-aware, so that a design system can dress it\.$/);
    expect(text).toContain(`Follow the steps at ${window.location.origin}/skills/bs-design/references/design-aware.md,`);
    expect(text).toContain("Ask me which design it should wear, then publish your change with update_document against version v4");
    expect(text).not.toContain("AGENTS.md comes first");
    expect(onClose).toHaveBeenCalled();
  });

  it("on a copy not published yet, says what it wears and when that can change, and offers nothing to apply", async () => {
    mount({ unpublished: true, binding: { ...ACME, reason: "template" } });
    await settle();
    expect(now()).toBe("Acme · its template's design");
    expect(screen.getByText("You can change its design once it's published.")).toBeTruthy();
    expect(primary()).toBeNull();
    expect(previews()).toEqual([]);
  });

  it("tells a template's editor that what was made from it stays as it is, and a scripted page's that its scripts stop", async () => {
    mount({ kind: "template", runsScripts: true });
    await settle();
    look("Everything");
    fireEvent.click(option("Mine"));
    expect(screen.getByText("Documents already made from it don't change.")).toBeTruthy();
    expect(screen.getByText("Its scripts stop until someone trusts it again.")).toBeTruthy();
  });

  it("lays the page out at the stage's width and scales it to its column, so the whole width shows, whatever the column", async () => {
    let report: (width: number, height: number) => void = () => {};
    class Measured {
      constructor(private readonly cb: (entries: Array<{ contentRect: { width: number; height: number } }>) => void) {}
      observe() {
        report = (width, height) => this.cb([{ contentRect: { width, height } }]);
        report(640, 500);
      }
      disconnect() {}
    }
    vi.stubGlobal("ResizeObserver", Measured);
    mount();
    await settle();
    const frame = () => screen.getByTitle("Preview of Q3 plan") as HTMLIFrameElement;
    expect([frame().style.width, frame().style.height, frame().style.transform]).toEqual(["1280px", "1000px", "scale(0.5)"]);
    act(() => report(320, 400));
    expect([frame().style.width, frame().style.height, frame().style.transform]).toEqual(["1280px", "1600px", "scale(0.25)"]);
  });
});
