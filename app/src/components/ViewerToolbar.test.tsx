// SPDX-License-Identifier: Apache-2.0
// The expiry sits on the toolbar, beside the version, and the trail starts at the item's space (SPEC §7, §17, §26).

import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { afterEach, describe, expect, test, vi } from "vitest";
import { phoneActions, ViewerToolbar } from "./ViewerToolbar";
import { ToastProvider } from "./Toast";
import { offersRename } from "../roles";
import type { MenuEntry } from "./Menu";
// Every hand-off button reads one agent choice; here, a stand-in for the account's (ADR 0050).
vi.mock("../agent/choice", () => import("../agent/choiceStub"));

const auth = vi.hoisted(() => ({ user: { uid: "u" }, emailLower: "someone@example.com", gate: "ready", signOut: async () => {} }));
vi.mock("../auth", () => ({ useAuth: () => auth }));
/** The explorer beside the viewer, as its shell would hand it down; off unless a test turns it on. */
const explorer = vi.hoisted(() => ({ available: false, open: false, drawer: false, toggle: () => {}, setSuppressed: () => {} }));
vi.mock("../viewer/explorer", () => ({ EXPLORER_ID: "doc-explorer", useExplorer: () => explorer }));
/** Where the wordmark goes, as the open page says it; Recent unless a test files the document. */
const home = vi.hoisted(() => ({ to: "/" }));
vi.mock("../viewer/homeLink", () => ({ useHomeTo: () => home.to }));

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

/** Where the router is, for a test that follows a menu item. */
function Where() {
  return <output data-testid="where">{useLocation().pathname}</output>;
}
const navigated = () => screen.getByTestId("where").textContent;

function renderToolbar(props: Partial<Parameters<typeof ViewerToolbar>[0]> = {}) {
  return render(
    <MemoryRouter>
      <Where />
      <ToastProvider>
        <ViewerToolbar
          title="Quarterly review"
          folderId={null}
          folders={[]}
          versionLabel="v4"
          peers={[]}
          following={null}
          onToggleFollow={() => {}}
          commentsOpen={false}
          onToggleComments={() => {}}
          canEdit={false}
          editing={false}
          onToggleEdit={() => {}}
          canShare={false}
          onShare={() => {}}
          offerTrust={false}
          onOpenTrust={() => {}}
          hasSlides={false}
          railOpen={false}
          onToggleRail={() => {}}
          onOverview={() => {}}
          onPresent={() => {}}
          menuEntries={[]}
          pane="doc"
          onPane={() => {}}
          singleColumn={false}
          {...props}
        />
      </ToastProvider>
    </MemoryRouter>,
  );
}

describe("the sync chip on the toolbar", () => {
  const PAUSED = { kind: "paused", label: "Paused", explanation: "Paused. Resume it to carry on.", icon: "pause" } as const;

  test("sits beside the version, named by its label whatever the width", () => {
    renderToolbar({ sync: PAUSED });
    const chip = screen.getByRole("button", { name: "Paused" });
    expect(chip.classList.contains("sync-chip")).toBe(true);
    expect(chip.getAttribute("title")).toBe("Paused. Resume it to carry on.");
  });

  test("is not there for a document with no marker, and adds nothing to the bar", () => {
    const { container } = renderToolbar();
    expect(container.querySelector(".sync-chip")).toBeNull();
  });
});

describe("the expiry on the toolbar", () => {
  test("is the chip right after the version, not a row of its own", () => {
    // It used to be a banner above the document, for every future date —
    // eleven months of a row the frame could have had.
    const { container } = renderToolbar({ expiresAt: Date.now() + 3 * DAY + HOUR });
    const version = container.querySelector(".chip.mono") as HTMLElement;
    expect(version.textContent).toBe("v4");
    const next = version.nextElementSibling as HTMLElement;
    expect(next.classList.contains("expiry-chip")).toBe(true);
    expect(next.textContent).toBe("Goes private in 3 days");
  });

  test("is absent when the document never expires", () => {
    const { container } = renderToolbar({ expiresAt: null });
    expect(container.querySelector(".expiry-chip")).toBeNull();
  });

  test("hands the owner's tap to whoever changes the date", () => {
    const onExpiry = vi.fn();
    renderToolbar({ expiresAt: Date.now() + 3 * DAY + HOUR, onExpiry });
    fireEvent.click(screen.getByRole("button", { name: "Goes private in 3 days" }));
    expect(onExpiry).toHaveBeenCalledTimes(1);
  });
});

describe("forking from the toolbar", () => {
  test("a reader gets Fork in the slot an owner's Share takes, never both", () => {
    // The bar overflowed at 400px once already; Fork must not add a button to
    // anybody's toolbar, only fill the one an owner has and a reader does not.
    const onFork = vi.fn();
    const reader = renderToolbar({ canShare: false, onFork });
    const fork = screen.getByRole("button", { name: "Fork" });
    expect(fork.getAttribute("title")).toMatch(/author sees that it was forked/);
    fireEvent.click(fork);
    expect(onFork).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("button", { name: "Share" })).toBeNull();
    reader.unmount();

    renderToolbar({ canShare: true, onFork });
    expect(screen.getByRole("button", { name: "Share" })).toBeDefined();
    expect(screen.queryByRole("button", { name: "Fork" })).toBeNull();
  });

  test("the fork chip says what it is in words, the change included", () => {
    const onOpenForks = vi.fn();
    renderToolbar({
      forked: true,
      forkCount: 2,
      lineage: {
        forked: true,
        ancestors: [{ docId: "q3", title: "Q3 plan", versionId: "v2", changed: true }],
        hiddenAncestor: false,
      },
      onOpenForks,
    });
    const chip = screen.getByRole("button", {
      name: "Forked from Q3 plan. The original has changed since. Forked 2 times",
    });
    expect(chip.hasAttribute("data-changed")).toBe(true);
    expect(chip.textContent).toBe("Fork · 2");
    fireEvent.click(chip);
    expect(onOpenForks).toHaveBeenCalledTimes(1);
  });

  test("a document that is neither a fork nor forked has no chip", () => {
    const { container } = renderToolbar({ forked: false, forkCount: 0, onOpenForks: () => {} });
    expect(container.querySelector(".fork-chip")).toBeNull();
  });
});

describe("a reader who came through a folder's link", () => {
  test("is offered no comments, and told when their link ends rather than that the document expires", () => {
    renderToolbar({ expiresAt: Date.now() + 3 * DAY, expiryOf: "folder-link", onToggleComments: undefined });
    expect(screen.queryByRole("button", { name: /comments/i })).toBeNull();
    const chip = screen.getByRole("button", { name: /sharing ends/i });
    expect(chip.getAttribute("title")).toMatch(/through a shared folder/);
  });
});

describe("printing from the toolbar", () => {
  test("is a button of its own, just before the More menu, that says it saves a PDF too", () => {
    // It lived under More → Download, where somebody who wanted a PDF had to
    // open a menu to find out it was there at all.
    const onPrint = vi.fn();
    renderToolbar({ onPrint });
    const print = screen.getByRole("button", { name: "Print" });
    expect(print.getAttribute("title")).toBe("Print or save as PDF");
    expect(print.nextElementSibling?.getAttribute("aria-label")).toBe("More actions");
    fireEvent.click(print);
    expect(onPrint).toHaveBeenCalledTimes(1);
  });

  test("is not on the bar when the viewer has left it to the menu, as it does on a phone", () => {
    renderToolbar();
    expect(screen.queryByRole("button", { name: "Print" })).toBeNull();
  });
});

describe("the version chip", () => {
  test("opens the document's details when the viewer offers them", () => {
    const onDetails = vi.fn();
    renderToolbar({ versionLabel: "v7 · 6 min", onDetails });
    const chip = screen.getByRole("button", { name: "v7 · 6 min" });
    expect(chip.getAttribute("title")).toMatch(/Details/);
    fireEvent.click(chip);
    expect(onDetails).toHaveBeenCalledTimes(1);
  });

  test("is a label and nothing more when there is nothing to open", () => {
    const { container } = renderToolbar();
    expect(container.querySelector(".chip.mono")?.tagName).toBe("SPAN");
  });
});


describe("the trail back out of a document", () => {
  test("goes to Documents for somebody signed in, and to the front page for somebody who is not", () => {
    // Signed out there is no workspace: /everything would ask them to sign up.
    const signedIn = renderToolbar();
    expect(screen.getByRole("link", { name: "Documents" }).getAttribute("href")).toBe("/everything");
    signedIn.unmount();
    renderToolbar({ signedIn: false });
    expect(screen.getByRole("link", { name: "Documents" }).getAttribute("href")).toBe("/");
  });

  test("starts at the root of the item's own space: Templates for a template, Design systems for a design system", () => {
    const template = renderToolbar({ kind: "template" });
    expect(screen.getByRole("link", { name: "Templates" }).getAttribute("href")).toBe("/templates");
    expect(screen.queryByRole("link", { name: "Documents" })).toBeNull();
    template.unmount();
    const design = renderToolbar({ kind: "design" });
    expect(screen.getByRole("link", { name: "Design systems" }).getAttribute("href")).toBe("/designs");
    design.unmount();
  });

  test("goes signed out to the public Templates and Design systems pages, which need no account (SPEC §26)", () => {
    const template = renderToolbar({ kind: "template", signedIn: false });
    expect(screen.getByRole("link", { name: "Templates" }).getAttribute("href")).toBe("/templates");
    template.unmount();
    renderToolbar({ kind: "design", signedIn: false });
    expect(screen.getByRole("link", { name: "Design systems" }).getAttribute("href")).toBe("/designs");
  });
});

describe("phoneActions", () => {
  const base = { canEdit: true, canShare: true, canFork: true, hasSlides: false };
  test.each([
    // A document: Present is the rarest thing to do on a phone, so it gives first.
    [4, base, ["edit", "share", "present"], []],
    [3, base, ["edit", "share"], ["present"]],
    // A reader forks where an owner shares, so no reader's row is wider.
    [4, { ...base, canShare: false }, ["edit", "fork", "present"], []],
    [4, { ...base, canShare: false, canEdit: false }, ["fork", "present"], []],
    [3, { ...base, canShare: false, canEdit: false }, ["fork", "present"], []],
    // Nothing to offer but presenting.
    [3, { canEdit: false, canShare: false, canFork: false, hasSlides: false }, ["present"], []],
    // A deck: moving between slides and presenting them is what it is for.
    [4, { ...base, hasSlides: true }, ["slides", "present", "share"], ["edit"]],
    [3, { ...base, hasSlides: true }, ["slides", "present"], ["share", "edit"]],
    [4, { ...base, hasSlides: true, canShare: false, canEdit: false }, ["slides", "present", "fork"], []],
    // On its side a phone has room for all of it.
    [6, { ...base, hasSlides: true }, ["slides", "present", "share", "edit"], []],
    // A template's page: Use is the labelled primary action, so it leads.
    [4, { ...base, canShare: false, canEdit: false, canUse: true }, ["use", "fork", "present"], []],
    [3, { ...base, canShare: false, canEdit: false, canUse: true }, ["use", "fork"], ["present"]],
  ])("%i slots, %j", (slots, flags, row, menu) => {
    expect(phoneActions({ slots: slots as number, ...(flags as typeof base) })).toEqual({ row, menu });
  });
});

describe("a template's page, and Send to your agent (SPEC §26)", () => {
  test("has a Template chip, Use as the labelled primary action, and Fork called Copy the template", () => {
    const onUse = vi.fn();
    const { container } = renderToolbar({ onUseTemplate: onUse, onFork: () => {}, forkLabel: "Copy the template" });
    expect(container.querySelector(".kind-chip")?.textContent).toBe("Template");
    const use = screen.getByRole("button", { name: "Use this template" });
    expect(use.className).toContain("btn-primary");
    fireEvent.click(use);
    expect(onUse).toHaveBeenCalledOnce();
    expect(screen.getByRole("button", { name: "Copy the template" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Fork" })).toBeNull();
  });

  test("has neither on a document", () => {
    const { container } = renderToolbar({ onFork: () => {} });
    expect(container.querySelector(".kind-chip")).toBeNull();
    expect(screen.queryByRole("button", { name: "Use this template" })).toBeNull();
    expect(screen.getByRole("button", { name: "Fork" })).toBeTruthy();
  });

  test("Send to your agent is a button beside the menu with a caret that chooses the agent, and in a condensed bar two entries in the menu", async () => {
    const writeText = vi.fn(async () => {});
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    const text = vi.fn(() => "the hand-off");
    const { unmount } = renderToolbar({ handoff: { text } });
    const send = screen.getByRole("button", { name: "Send to your agent" });
    // An icon at every width, its name and tooltip kept: its label took the
    // room the people present need, and folded two readers of a deck at
    // 1280px into "+2".
    expect(send.querySelector(".btn-label")).toBeNull();
    expect(send.textContent).toBe("");
    expect(send.getAttribute("title")).toBe("Send to your agent: copy what your agent needs to work on this");
    fireEvent.click(send);
    expect(writeText).toHaveBeenCalledWith("the hand-off");
    expect(await screen.findByText("Copied: paste it to your agent")).toBeTruthy();
    // The caret beside it offers every agent, Copy prompt ticked.
    fireEvent.click(screen.getByRole("button", { name: "Choose your agent" }));
    expect(screen.getByRole("menuitemradio", { name: "Copy prompt" }).getAttribute("aria-checked")).toBe("true");
    expect(screen.getByRole("menuitemradio", { name: "Claude Code, in a terminal" }).getAttribute("aria-checked")).toBe("false");
    unmount();

    vi.stubGlobal("matchMedia", (query: string) => ({
      matches: /max-width/.test(query) ? true : /min-width: 360px/.test(query),
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
    }));
    try {
      renderToolbar({ handoff: { text }, singleColumn: true });
      expect(screen.queryByRole("button", { name: "Send to your agent" })).toBeNull();
      fireEvent.click(screen.getByRole("button", { name: "More actions" }));
      fireEvent.click(screen.getByRole("menuitem", { name: "Send to your agent" }));
      expect(writeText).toHaveBeenCalledTimes(2);
      // The other entry opens the caret's choices as a dialog.
      fireEvent.click(screen.getByRole("button", { name: "More actions" }));
      fireEvent.click(screen.getByRole("menuitem", { name: "Send to another agent…" }));
      expect(within(screen.getByRole("dialog", { name: "Send to another agent" })).getByRole("button", { name: "Copy prompt" })).toBeTruthy();
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe("on a phone", () => {
  const phone = (width: number) =>
    vi.stubGlobal("matchMedia", (query: string) => {
      const max = query.match(/^\(max-width: (\d+)px\)/);
      const min = query.match(/^\(min-width: (\d+)px\)/);
      return {
        matches: max ? width <= Number(max[1]) : min ? width >= Number(min[1]) : false,
        media: query,
        addEventListener: () => {},
        removeEventListener: () => {},
      };
    });
  afterEach(() => vi.unstubAllGlobals());

  const owner = {
    canEdit: true,
    canShare: true,
    onFork: () => {},
    onOpenForks: () => {},
    singleColumn: true,
    signedIn: true,
    versionLabel: "v3 · 4 min",
  };
  const openMore = () => fireEvent.click(screen.getByRole("button", { name: "More actions" }));

  test("the way home leads where the header's wordmark does: from a filed document, its folder", () => {
    phone(402);
    home.to = "/folder/plans";
    try {
      renderToolbar(owner);
      expect(screen.getByRole("link", { name: "Bikeshed home" }).getAttribute("href")).toBe("/folder/plans");
    } finally {
      home.to = "/";
    }
  });

  test("the first row is the way home, the title and one menu, with no version chip", () => {
    phone(402);
    const { container } = renderToolbar(owner);
    expect(screen.getByRole("link", { name: "Bikeshed home" })).toBeTruthy();
    expect(screen.getByText("Quarterly review")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Menu" })).toBeTruthy();
    expect(container.querySelector(".version-chip")).toBeNull();
  });

  test("the version moves to the menu, and so does a date with time left in it", () => {
    phone(402);
    renderToolbar({ ...owner, expiresAt: Date.now() + 60 * DAY });
    expect(screen.queryByRole("button", { name: /^Goes private/ })).toBeNull();
    openMore();
    expect(screen.getByText("v3 · 4 min").className).toBe("menu-label");
    expect(screen.getByRole("menuitem", { name: /^Goes private/ })).toBeTruthy();
  });

  test("the sync chip stays in the first row, once, and is still named by its label", () => {
    phone(402);
    const { container } = renderToolbar({ ...owner, sync: { kind: "waiting", label: "Waiting", explanation: "Held.", icon: "clock" } });
    expect(container.querySelectorAll(".sync-chip")).toHaveLength(1);
    expect(screen.getByRole("button", { name: "Waiting" })).toBeTruthy();
  });

  test("a date in its last week stays in view, and is not listed twice", () => {
    phone(402);
    renderToolbar({ ...owner, expiresAt: Date.now() + 3 * DAY });
    expect(screen.getByRole("button", { name: /^Goes private/ })).toBeTruthy();
    openMore();
    expect(screen.queryByRole("menuitem", { name: /^Goes private/ })).toBeNull();
  });

  test("at 320 px Present waits in the menu; at 360 px it has a slot", () => {
    phone(320);
    const { unmount } = renderToolbar(owner);
    expect(screen.queryByRole("button", { name: "Present" })).toBeNull();
    openMore();
    expect(screen.getByRole("menuitem", { name: "Present" })).toBeTruthy();
    unmount();

    phone(360);
    renderToolbar(owner);
    expect(screen.getByRole("button", { name: "Present" })).toBeTruthy();
    openMore();
    expect(screen.queryByRole("menuitem", { name: "Present" })).toBeNull();
  });

  test("the trust offer is left to the banner, which says it in words", () => {
    phone(402);
    renderToolbar({ ...owner, offerTrust: true });
    expect(screen.queryByRole("button", { name: "Scripts blocked" })).toBeNull();
  });

  test("a deck lists All slides and whatever had no slot", () => {
    phone(402);
    renderToolbar({ ...owner, hasSlides: true });
    expect(screen.getByRole("button", { name: "Slides" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Present" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Edit" })).toBeNull();
    openMore();
    expect(screen.getByRole("menuitem", { name: "All slides" })).toBeTruthy();
    expect(screen.getByRole("menuitem", { name: "Edit" })).toBeTruthy();
  });

  test("the folder holding the document is one tap into the first row's menu", () => {
    phone(402);
    const folders = [{ folderId: "f1", name: "Board papers", ancestors: [] }] as never;
    renderToolbar({ ...owner, folderId: "f1", folders });
    fireEvent.click(screen.getByRole("button", { name: "Menu" }));
    expect(screen.getByRole("menuitem", { name: "Documents" })).toBeTruthy();
    expect(screen.getByRole("menuitem", { name: "Board papers" })).toBeTruthy();
  });

  test("the menu's way out names the item's space, and goes to its root", () => {
    phone(402);
    renderToolbar({ ...owner, kind: "design" });
    fireEvent.click(screen.getByRole("button", { name: "Menu" }));
    expect(screen.queryByRole("menuitem", { name: "Documents" })).toBeNull();
    fireEvent.click(screen.getByRole("menuitem", { name: "Design systems" }));
    expect(navigated()).toBe("/designs");
  });

  test("beyond a phone the toolbar is as it was", () => {
    phone(768);
    const { container } = renderToolbar({ ...owner, onDetails: () => {} });
    expect(container.querySelector(".version-chip")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Menu" })).toBeNull();
    expect(screen.queryByRole("link", { name: "Bikeshed home" })).toBeNull();
  });
});

describe("the explorer's toggle", () => {
  const phone = (width: number) =>
    vi.stubGlobal("matchMedia", (query: string) => {
      const max = query.match(/^\(max-width: (\d+)px\)/);
      const min = query.match(/^\(min-width: (\d+)px\)/);
      return {
        matches: max ? width <= Number(max[1]) : min ? width >= Number(min[1]) : false,
        media: query,
        addEventListener: () => {},
        removeEventListener: () => {},
      };
    });
  afterEach(() => {
    vi.unstubAllGlobals();
    explorer.available = false;
    explorer.open = false;
  });

  test("comes before everything else in the bar, the title included", () => {
    explorer.available = true;
    const { container } = renderToolbar();
    const first = container.querySelector(".viewer-toolbar")!.firstElementChild as HTMLElement;
    expect(first.getAttribute("aria-label")).toBe("Explorer");
    expect(first.getAttribute("aria-controls")).toBe("doc-explorer");
    expect(first.getAttribute("aria-expanded")).toBe("false");
  });

  test("on a phone too, before the way home, leaving the row of actions as it was", () => {
    explorer.available = true;
    explorer.open = true;
    phone(402);
    const { container } = renderToolbar({ canEdit: true, canShare: true, singleColumn: true });
    const bar = container.querySelector(".viewer-toolbar")!;
    expect((bar.firstElementChild as HTMLElement).getAttribute("aria-label")).toBe("Explorer");
    expect((bar.firstElementChild as HTMLElement).getAttribute("aria-expanded")).toBe("true");
    expect((bar.children[1] as HTMLElement).getAttribute("aria-label")).toBe("Bikeshed home");
    expect(within(container.querySelector(".viewer-toolbar-actions") as HTMLElement).queryByRole("button", { name: "Explorer" })).toBeNull();
  });

  test("is not drawn where the explorer is not offered", () => {
    renderToolbar();
    expect(screen.queryByRole("button", { name: "Explorer" })).toBeNull();
  });

  test("hands the press to the explorer", () => {
    explorer.available = true;
    const toggle = vi.fn();
    explorer.toggle = toggle;
    renderToolbar();
    fireEvent.click(screen.getByRole("button", { name: "Explorer" }));
    expect(toggle).toHaveBeenCalledTimes(1);
  });
});

describe("renaming from the toolbar (SPEC §13)", () => {
  const phone = () =>
    vi.stubGlobal("matchMedia", (query: string) => {
      const max = query.match(/^\(max-width: (\d+)px\)/);
      const min = query.match(/^\(min-width: (\d+)px\)/);
      return {
        matches: max ? 402 <= Number(max[1]) : min ? 402 >= Number(min[1]) : false,
        media: query,
        addEventListener: () => {},
        removeEventListener: () => {},
      };
    });
  afterEach(() => vi.unstubAllGlobals());

  const record = { ownerEmail: "owner@example.com", editors: ["e@example.com"], viewers: ["v@example.com"], editorMembers: ["owner@example.com", "e@example.com"], publicEdit: true };
  /** The viewer's wiring: the toolbar is handed Rename only where the gate offers it. Rename… in ⋮ is the menu's own (viewer/menu.ts). */
  const as = (who: string, viewing: typeof record | null = record) => {
    const onRename = vi.fn();
    renderToolbar({ onRename: offersRename(viewing, who) ? onRename : undefined });
    return onRename;
  };

  test("an editor's title is the button that renames", () => {
    const onRename = as("e@example.com");
    const title = screen.getByRole("button", { name: "Rename “Quarterly review”" });
    expect(title.textContent).toBe("Quarterly review");
    expect(title.getAttribute("aria-current")).toBe("page");
    fireEvent.click(title);
    expect(onRename).toHaveBeenCalledTimes(1);
  });

  test("a reader, and an open editor who is no editor, get the title as words", () => {
    // The reader, the open editor who holds only a read grant, and the
    // passer-by who reads the public projection and no record at all.
    for (const [who, viewing] of [["v@example.com", record], ["stranger@example.com", record], ["stranger@example.com", null]] as const) {
      as(who, viewing);
      expect(screen.queryByRole("button", { name: /^Rename/ })).toBeNull();
      expect(screen.getByText("Quarterly review").tagName).toBe("SPAN");
      cleanup();
    }
  });

  test("on a phone, the same title button, for an editor alone", () => {
    phone();
    const onRename = as("owner@example.com");
    fireEvent.click(screen.getByRole("button", { name: "Rename “Quarterly review”" }));
    expect(onRename).toHaveBeenCalledTimes(1);
    cleanup();

    as("v@example.com");
    expect(screen.queryByRole("button", { name: /^Rename/ })).toBeNull();
  });
});

describe("what ⋮ leaves to the bar (ADR 0057)", () => {
  afterEach(() => vi.unstubAllGlobals());

  /** The menu's rows that matter here, as viewerMenu lists them for everyone they apply to. */
  const MENU: MenuEntry[] = [
    { id: "share", label: "Share…", onSelect: () => {} },
    { id: "fork", label: "Fork…", onSelect: () => {} },
    { id: "details", label: "Details and versions…", onSelect: () => {} },
  ];
  const menuLabels = () => {
    fireEvent.click(screen.getByRole("button", { name: "More actions" }));
    const labels = Array.from(document.querySelectorAll(".menu .menu-item")).map((el) => el.textContent);
    fireEvent.keyDown(document, { key: "Escape" });
    return labels;
  };
  /** A phone at `width` px, which decides how many actions its row has room for. */
  const phoneAt = (width: number) =>
    vi.stubGlobal("matchMedia", (query: string) => {
      const max = query.match(/^\(max-width: (\d+)px\)/);
      const min = query.match(/^\(min-width: (\d+)px\)/);
      return {
        matches: max ? width <= Number(max[1]) : min ? width >= Number(min[1]) : false,
        media: query,
        addEventListener: () => {},
        removeEventListener: () => {},
      };
    });

  test("leaves out Share… where the bar shows Share, and keeps Fork…, which a member finds only here", () => {
    renderToolbar({ menuEntries: MENU, canShare: true, onFork: () => {} });
    expect(screen.getByRole("button", { name: "Share" })).toBeTruthy();
    expect(menuLabels()).toEqual(["Fork…", "Details and versions…"]);
  });

  test("leaves out Fork… where the bar shows Fork", () => {
    renderToolbar({ menuEntries: MENU, canShare: false, onFork: () => {} });
    expect(screen.getByRole("button", { name: "Fork" })).toBeTruthy();
    expect(menuLabels()).toEqual(["Share…", "Details and versions…"]);
  });

  test("keeps both where the bar shows neither, as for a copy not yet published, whose rows say why they wait", () => {
    renderToolbar({ menuEntries: MENU, canShare: false, onFork: undefined });
    expect(menuLabels()).toEqual(["Share…", "Fork…", "Details and versions…"]);
  });

  test("on a phone, leaves out only what its row has room for", () => {
    // 402 px, a deck: Slides, Present, Share and More, so Share… is not listed twice.
    phoneAt(402);
    renderToolbar({ menuEntries: MENU, canShare: true, onFork: () => {}, hasSlides: true, singleColumn: true });
    expect(within(document.querySelector(".viewer-toolbar-actions") as HTMLElement).getByRole("button", { name: "Share" })).toBeTruthy();
    expect(menuLabels()).not.toContain("Share…");
    cleanup();
    // 359 px: Slides, Present and More; Share waits in the menu.
    phoneAt(359);
    renderToolbar({ menuEntries: MENU, canShare: true, onFork: () => {}, hasSlides: true, singleColumn: true });
    expect(within(document.querySelector(".viewer-toolbar-actions") as HTMLElement).queryByRole("button", { name: "Share" })).toBeNull();
    expect(menuLabels()).toContain("Share…");
  });

  test("on a phone, lists Forks… for a document that has been forked, not only for a fork, and not for one that is neither", () => {
    phoneAt(402);
    const onOpenForks = vi.fn();
    renderToolbar({ onOpenForks, forked: false, forkCount: 2, singleColumn: true });
    fireEvent.click(screen.getByRole("button", { name: "More actions" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Forks…" }));
    expect(onOpenForks).toHaveBeenCalledTimes(1);
    cleanup();
    renderToolbar({ onOpenForks, forked: false, forkCount: 0, singleColumn: true });
    expect(menuLabels()).not.toContain("Forks…");
  });
});

test("shows the design it wears as a chip that opens Design…, and nothing where it is given none", () => {
  const onOpen = vi.fn();
  renderToolbar({ design: { title: "Editorial", onOpen } });
  const chip = screen.getByRole("button", { name: /Design: Editorial/ });
  expect(chip.getAttribute("aria-haspopup")).toBe("dialog");
  fireEvent.click(chip);
  expect(onOpen).toHaveBeenCalledTimes(1);
});

test("draws no design chip for a reader, who is given none", () => {
  renderToolbar({ design: null });
  expect(screen.queryByRole("button", { name: /^Design:/ })).toBeNull();
});

describe("a design system's page (SPEC §25)", () => {
  test.each([true, false])("offers Use this design system, signed in %s, as the primary action where Use this template would be, with the palette", (signedIn) => {
    const onUseDesign = vi.fn();
    renderToolbar({ onUseDesign, kind: "design", signedIn, onFork: () => {} });
    const use = screen.getByRole("button", { name: "Use this design system" });
    expect(use.className).toContain("btn-primary");
    // It keeps its label down to a phone, as Use this template does.
    expect(use.className).toContain("btn-keep-label");
    expect(use.querySelector(".btn-label")?.textContent).toBe("Use this design system");
    expect(use.querySelector("path")?.getAttribute("d")).toMatch(/^M12 3a9 9 0 1 0 0 18/);
    // First in the actions, where Use this template stands on a template's page.
    expect(use.parentElement?.classList.contains("viewer-toolbar-actions")).toBe(true);
    expect(use.parentElement?.firstElementChild).toBe(use);
    fireEvent.click(use);
    expect(onUseDesign).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("button", { name: "Use this template" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Use this design" })).toBeNull();
  });

  test("on a phone, leads the row", () => {
    expect(phoneActions({ slots: 3, canEdit: false, canShare: false, canFork: true, hasSlides: false, canUse: true }).row[0]).toBe("use");
    vi.stubGlobal("matchMedia", (query: string) => ({
      // 359 px: three slots, so Use, Fork and More, and Present in the menu.
      matches: /max-width/.test(query),
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
    }));
    try {
      const onUseDesign = vi.fn();
      renderToolbar({ onUseDesign, kind: "design", onFork: () => {}, singleColumn: true });
      const row = document.querySelector(".viewer-toolbar-actions") as HTMLElement;
      expect(within(row).getByRole("button", { name: "Use this design system" })).toBeTruthy();
      fireEvent.click(within(row).getByRole("button", { name: "Use this design system" }));
      expect(onUseDesign).toHaveBeenCalledTimes(1);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
