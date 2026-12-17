// SPDX-License-Identifier: Apache-2.0
// Where a ⋮ menu opens, below its trigger or above it at the bottom of the window, and how it drills into a submenu (SPEC §7, §13, ADR 0057).

import { act, fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Menu, menuPosition, tidySeparators, type MenuEntry } from "./Menu";

/** The window the menu was reported cropped in, and a document card's menu. */
const VIEW = { width: 1232, height: 570 };
const MENU = { width: 200, height: 250 };
const UNSCROLLED = { x: 0, y: 0 };

describe("menuPosition", () => {
  it("opens below its trigger when there is room", () => {
    const pos = menuPosition({ top: 100, bottom: 132, left: 500 }, VIEW, MENU, UNSCROLLED);
    expect(pos).toEqual({ top: 132 + 4, left: 500 });
  });

  it("opens ABOVE a trigger at the bottom of the window", () => {
    // The last card of a list scrolled to its end: below, only "Open" and half
    // of "Share…" were on screen, and scrolling to the rest closes the menu.
    const pos = menuPosition({ top: 518, bottom: 560, left: 520 }, VIEW, MENU, UNSCROLLED);
    expect(pos.top).toBe(518 - 4 - 250);
  });

  it("stays below while it just fits, and flips a pixel later", () => {
    const fits = VIEW.height - 8 - MENU.height - 4;
    expect(menuPosition({ top: fits - 32, bottom: fits, left: 500 }, VIEW, MENU, UNSCROLLED).top).toBe(fits + 4);
    expect(menuPosition({ top: fits - 31, bottom: fits + 1, left: 500 }, VIEW, MENU, UNSCROLLED).top).toBe(fits - 31 - 4 - 250);
  });

  it("fits neither side: stays on screen, over its trigger if it has to", () => {
    const short = { width: VIEW.width, height: 300 };
    // More room below: as far down as keeps its bottom on screen.
    expect(menuPosition({ top: 120, bottom: 152, left: 500 }, short, MENU, UNSCROLLED).top).toBe(300 - 8 - 250);
    // More room above: against the top edge.
    expect(menuPosition({ top: 170, bottom: 202, left: 500 }, short, MENU, UNSCROLLED).top).toBe(8);
  });

  it("keeps its top on screen when it is taller than the window", () => {
    const tiny = { width: VIEW.width, height: 200 };
    expect(menuPosition({ top: 150, bottom: 182, left: 500 }, tiny, MENU, UNSCROLLED).top).toBe(8);
  });

  it("answers in document coordinates", () => {
    const pos = menuPosition({ top: 518, bottom: 560, left: 520 }, VIEW, MENU, { x: 30, y: 1200 });
    expect(pos).toEqual({ top: 1200 + 518 - 4 - 250, left: 30 + 520 });
  });

  it("clamps to the left and right edges", () => {
    expect(menuPosition({ top: 100, bottom: 132, left: 0 }, VIEW, MENU, UNSCROLLED).left).toBe(8);
    expect(menuPosition({ top: 100, bottom: 132, left: 1200 }, VIEW, MENU, UNSCROLLED).left).toBe(VIEW.width - MENU.width - 8);
  });
});

describe("Menu", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("opens where its trigger is from inside something positioned, however far the page has scrolled", () => {
    // In the sticky header, document coordinates opened it lower by the page's scroll.
    const root = document.documentElement;
    vi.spyOn(root, "clientWidth", "get").mockReturnValue(402);
    vi.spyOn(root, "clientHeight", "get").mockReturnValue(714);
    vi.spyOn(window, "scrollY", "get").mockReturnValue(900);
    const host = document.createElement("div");
    document.body.append(host);
    vi.spyOn(HTMLElement.prototype, "offsetParent", "get").mockReturnValue(host);
    vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(100);
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
      // The header, at the top of the window; its trigger inside it.
      const box = this === host ? { top: 0, bottom: 61, left: 0, right: 402 } : { top: 8, bottom: 52, left: 340, right: 384 };
      return { ...box, width: box.right - box.left, height: box.bottom - box.top, x: box.left, y: box.top, toJSON: () => ({}) };
    });
    const { getByRole } = render(
      <Menu label="Menu" entries={[{ id: "a", label: "A" }]} trigger={(props) => <button {...props}>Open</button>} />,
      { container: host },
    );
    fireEvent.click(getByRole("button", { name: "Open" }));
    expect((host.querySelector(".menu") as HTMLElement).style.top).toBe("56px");
    host.remove();
  });

  it("keeps clear of the strip the page reserves for a scrollbar it does not show, or the page slides and closes it", () => {
    // Chrome with a 15px scrollbar, a page too short to scroll: the root's clientWidth counts the strip, the root's own box does not.
    const root = document.documentElement;
    vi.spyOn(root, "clientWidth", "get").mockReturnValue(1280);
    vi.spyOn(root, "clientHeight", "get").mockReturnValue(720);
    vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockImplementation(function (this: HTMLElement) {
      return this === root ? 1265 : this.classList.contains("menu") ? 209 : 0;
    });
    const { getByRole } = render(
      <Menu label="Menu" entries={[{ id: "a", label: "A" }]} trigger={(props) => <button {...props}>Open</button>} />,
    );
    const trigger = getByRole("button", { name: "Open" });
    vi.spyOn(trigger, "getBoundingClientRect").mockReturnValue(new DOMRect(1230, 8, 34, 34));
    fireEvent.click(trigger);
    expect(getByRole("menu").style.left).toBe(`${1265 - 209 - 8}px`);
  });

  it("marks the one chosen of a set as a ticked radio item, and leaves an ordinary item an ordinary one (ADR 0050)", () => {
    const { getByRole, container } = render(
      <Menu
        label="Send with"
        entries={[
          { id: "a", label: "Copy prompt", checked: false },
          { id: "b", label: "Codex", checked: true },
          { id: "c", label: "Open" },
        ]}
        trigger={(p) => (
          <button type="button" {...p}>
            Choose
          </button>
        )}
      />,
    );
    fireEvent.click(getByRole("button", { name: "Choose" }));
    expect(getByRole("menuitemradio", { name: "Copy prompt" }).getAttribute("aria-checked")).toBe("false");
    expect(getByRole("menuitemradio", { name: "Codex" }).getAttribute("aria-checked")).toBe("true");
    expect(getByRole("menuitem", { name: "Open" }).hasAttribute("aria-checked")).toBe(false);
    expect(container.querySelectorAll(".menu-item-check")).toHaveLength(1);
    expect(getByRole("menuitemradio", { name: "Codex" }).querySelector(".menu-item-check")).not.toBeNull();
  });

  it("closes on a tap outside it that lands on its backdrop, as a tap on the document must", () => {
    const root = document.documentElement;
    vi.spyOn(root, "clientWidth", "get").mockReturnValue(402);
    vi.spyOn(root, "clientHeight", "get").mockReturnValue(714);
    const { getByRole, container, queryByRole } = render(
      <Menu label="Menu" entries={[{ id: "a", label: "A" }]} trigger={(props) => <button {...props}>Open</button>} />,
    );
    fireEvent.click(getByRole("button", { name: "Open" }));
    expect(queryByRole("menu")).toBeTruthy();
    fireEvent.click(container.querySelector(".menu-backdrop") as HTMLElement);
    expect(queryByRole("menu")).toBeNull();
  });

  describe("a press in the document, which lands in a frame the page never hears", () => {
    let frame: HTMLIFrameElement;

    beforeEach(() => {
      vi.useFakeTimers();
      frame = document.createElement("iframe");
      document.body.append(frame);
    });
    afterEach(() => {
      frame.remove();
      vi.useRealTimers();
    });

    function opened() {
      const view = render(
        <Menu label="Menu" entries={[{ id: "a", label: "A" }]} trigger={(props) => <button {...props}>Open</button>} />,
      );
      fireEvent.click(view.getByRole("button", { name: "Open" }));
      expect(view.queryByRole("menu")).toBeTruthy();
      return view;
    }
    const settle = () => act(() => vi.runAllTimers());

    it("closes the menu: the focus goes to the frame, then the window says it lost it (Chrome, Safari)", () => {
      const { queryByRole } = opened();
      frame.focus();
      expect(document.activeElement).toBe(frame);
      fireEvent.blur(window);
      settle();
      expect(queryByRole("menu")).toBeNull();
      expect(document.activeElement).toBe(frame);
    });

    it("closes the menu: the window says it lost the focus before the frame has it (Firefox)", () => {
      const { queryByRole } = opened();
      fireEvent.blur(window);
      frame.focus();
      settle();
      expect(queryByRole("menu")).toBeNull();
    });

    it("leaves the menu open when the person goes to another window, where no frame has the focus", () => {
      const { queryByRole } = opened();
      fireEvent.blur(window);
      settle();
      expect(queryByRole("menu")).toBeTruthy();
    });
  });

  /** A document card's menu, its trigger 10px from the bottom of the window. */
  function openAtBottom() {
    // jsdom lays nothing out, so the window, the trigger's box and the menu's
    // height are stubbed: without the measured height, everything "fits" below.
    const root = document.documentElement;
    vi.spyOn(root, "clientWidth", "get").mockReturnValue(VIEW.width);
    vi.spyOn(root, "clientHeight", "get").mockReturnValue(VIEW.height);
    vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockImplementation(function (this: HTMLElement) {
      return this.classList.contains("menu") ? MENU.height : 0;
    });
    const view = render(
      <Menu
        label="Actions for a document"
        entries={[{ id: "open", label: "Open" }, { id: "share", label: "Share…" }]}
        trigger={(props) => (
          <button {...props} type="button">
            Actions
          </button>
        )}
      />,
    );
    const trigger = view.getByRole("button", { name: "Actions" });
    vi.spyOn(trigger, "getBoundingClientRect").mockReturnValue(new DOMRect(520, 518, 42, 42));
    return { ...view, trigger };
  }

  it("measures itself, so a menu opened at the bottom of the window opens upward", () => {
    const { getByRole, trigger } = openAtBottom();
    fireEvent.click(trigger);
    expect(getByRole("menu").style.top).toBe(`${518 - 4 - 250}px`);
  });

  it("is in place before its first item takes focus", () => {
    // Focus scrolls whatever it lands on into view, and a scroll closes the
    // menu. Focused where it was first drawn, at the top of the document, the
    // menu sent a scrolled list back to the top and closed on the way.
    const { trigger } = openAtBottom();
    const focusedAt: string[] = [];
    const focus = HTMLElement.prototype.focus;
    vi.spyOn(HTMLElement.prototype, "focus").mockImplementation(function (this: HTMLElement, options) {
      if (this.classList.contains("menu-item")) focusedAt.push(this.closest<HTMLElement>(".menu")!.style.top);
      focus.call(this, options);
    });
    fireEvent.click(trigger);
    expect(focusedAt).toEqual([`${518 - 4 - 250}px`]);
  });

  describe("placed in the window, for a trigger in a list that scrolls on its own", () => {
    function openFixed() {
      const root = document.documentElement;
      vi.spyOn(root, "clientWidth", "get").mockReturnValue(1280);
      vi.spyOn(root, "clientHeight", "get").mockReturnValue(800);
      // However far the page has scrolled, and inside whatever is positioned:
      // a fixed menu is placed by the window alone.
      vi.spyOn(window, "scrollY", "get").mockReturnValue(900);
      const list = document.createElement("div");
      document.body.append(list);
      const view = render(
        <Menu fixed label="Actions for a row" entries={[{ id: "rename", label: "Rename…" }]} trigger={(props) => <button {...props}>Row</button>} />,
        { container: list },
      );
      const trigger = view.getByRole("button", { name: "Row" });
      vi.spyOn(trigger, "getBoundingClientRect").mockReturnValue(new DOMRect(100, 300, 26, 26));
      fireEvent.click(trigger);
      return { ...view, list };
    }

    it("opens below its trigger in window coordinates, out of the list's clipping", () => {
      const { getByRole, list } = openFixed();
      const menu = getByRole("menu");
      expect(menu.style.position).toBe("fixed");
      expect([menu.style.top, menu.style.left]).toEqual([`${326 + 4}px`, "100px"]);
      list.remove();
    });

    it("closes when the list scrolls its trigger away, and not when it scrolls inside itself", () => {
      const { getByRole, queryByRole, list } = openFixed();
      fireEvent.scroll(getByRole("menu"));
      expect(queryByRole("menu")).toBeTruthy();
      fireEvent.scroll(list);
      expect(queryByRole("menu")).toBeNull();
      list.remove();
    });
  });

  describe("a submenu, drilled into (ADR 0057)", () => {
    function openWithSubmenu(onHtml = vi.fn()) {
      const entries: MenuEntry[] = [
        {
          id: "download",
          label: "Download",
          items: [
            { id: "html", label: "HTML", onSelect: onHtml },
            { id: "md", label: "Markdown source" },
          ],
        },
        { id: "sep", separator: true },
        { id: "details", label: "Details and versions…" },
      ];
      const view = render(<Menu label="More actions" entries={entries} trigger={(props) => <button {...props}>More</button>} />);
      fireEvent.click(view.getByRole("button", { name: "More" }));
      return view;
    }
    const focusedName = () => (document.activeElement as HTMLElement | null)?.getAttribute("aria-label") ?? document.activeElement?.textContent;

    it("marks the row that opens one, and no other", () => {
      const { getByRole } = openWithSubmenu();
      expect(getByRole("menuitem", { name: "Download" }).getAttribute("aria-haspopup")).toBe("menu");
      expect(getByRole("menuitem", { name: "Details and versions…" }).hasAttribute("aria-haspopup")).toBe(false);
    });

    it("replaces the list with its items under a row back, named for it, focus on its first item", () => {
      const { getByRole, queryByRole } = openWithSubmenu();
      fireEvent.click(getByRole("menuitem", { name: "Download" }));
      const menu = getByRole("menu");
      expect(menu.getAttribute("aria-label")).toBe("Download");
      expect(getByRole("menuitem", { name: "Back from Download" })).toBeTruthy();
      expect(queryByRole("menuitem", { name: "Details and versions…" })).toBeNull();
      expect(focusedName()).toBe("HTML");
    });

    it("stays open through a scroll that moves nothing, which going in can fire, and closes once the page has moved", () => {
      const y = vi.spyOn(window, "scrollY", "get").mockReturnValue(40);
      const { getByRole, queryByRole } = openWithSubmenu();
      fireEvent.click(getByRole("menuitem", { name: "Download" }));
      fireEvent.scroll(window);
      expect(getByRole("menuitem", { name: "Back from Download" })).toBeTruthy();
      y.mockReturnValue(41);
      fireEvent.scroll(window);
      expect(queryByRole("menu")).toBeNull();
      y.mockRestore();
    });

    it("goes in from the keyboard with the right arrow too", () => {
      const { getByRole } = openWithSubmenu();
      const row = getByRole("menuitem", { name: "Download" });
      row.focus();
      fireEvent.keyDown(row, { key: "ArrowRight" });
      expect(getByRole("menu").getAttribute("aria-label")).toBe("Download");
      expect(focusedName()).toBe("HTML");
    });

    it.each(["ArrowLeft", "Escape"])("%s goes back onto the row it came from, and leaves the menu open", (key) => {
      const { getByRole } = openWithSubmenu();
      fireEvent.click(getByRole("menuitem", { name: "Download" }));
      fireEvent.keyDown(document.activeElement as HTMLElement, { key });
      expect(getByRole("menu").getAttribute("aria-label")).toBe("More actions");
      expect(focusedName()).toBe("Download");
    });

    it("goes back from its first row", () => {
      const { getByRole } = openWithSubmenu();
      fireEvent.click(getByRole("menuitem", { name: "Download" }));
      fireEvent.click(getByRole("menuitem", { name: "Back from Download" }));
      expect(getByRole("menu").getAttribute("aria-label")).toBe("More actions");
      expect(focusedName()).toBe("Download");
    });

    it("closes onto its trigger on Escape at the top, as before", () => {
      const { getByRole, queryByRole } = openWithSubmenu();
      fireEvent.keyDown(document.activeElement as HTMLElement, { key: "Escape" });
      expect(queryByRole("menu")).toBeNull();
      expect(document.activeElement).toBe(getByRole("button", { name: "More" }));
    });

    it("closes once one of its items is chosen, and does what it says", () => {
      const onHtml = vi.fn();
      const { getByRole, queryByRole } = openWithSubmenu(onHtml);
      fireEvent.click(getByRole("menuitem", { name: "Download" }));
      fireEvent.click(getByRole("menuitem", { name: "HTML" }));
      expect(onHtml).toHaveBeenCalledOnce();
      expect(queryByRole("menu")).toBeNull();
    });

    it("walks its own items with the arrows, the row back among them", () => {
      const { getByRole } = openWithSubmenu();
      fireEvent.click(getByRole("menuitem", { name: "Download" }));
      const walked: (string | null | undefined)[] = [];
      for (let i = 0; i < 3; i += 1) {
        fireEvent.keyDown(document.activeElement as HTMLElement, { key: "ArrowDown" });
        walked.push(focusedName());
      }
      expect(walked).toEqual(["Markdown source", "Back from Download", "HTML"]);
    });

    it("opens at the top again, whichever level it closed on", () => {
      const { getByRole } = openWithSubmenu();
      fireEvent.click(getByRole("menuitem", { name: "Download" }));
      fireEvent.click(getByRole("button", { name: "More" }));
      fireEvent.click(getByRole("button", { name: "More" }));
      expect(getByRole("menu").getAttribute("aria-label")).toBe("More actions");
      expect(focusedName()).toBe("Download");
    });

    it("does not open from a disabled row", () => {
      const { getByRole } = render(
        <Menu
          label="More actions"
          entries={[{ id: "settings", label: "Settings", disabled: true, items: [{ id: "a", label: "A" }] }, { id: "b", label: "B" }]}
          trigger={(props) => <button {...props}>More</button>}
        />,
      );
      fireEvent.click(getByRole("button", { name: "More" }));
      const row = getByRole("menuitem", { name: "Settings" });
      row.focus();
      fireEvent.keyDown(row, { key: "ArrowRight" });
      expect(getByRole("menu").getAttribute("aria-label")).toBe("More actions");
    });

    it("is placed again on the way in, so a menu opened upward keeps its foot by its trigger", () => {
      const root = document.documentElement;
      vi.spyOn(root, "clientWidth", "get").mockReturnValue(VIEW.width);
      vi.spyOn(root, "clientHeight", "get").mockReturnValue(VIEW.height);
      // As tall as the rows it holds.
      vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockImplementation(function (this: HTMLElement) {
        return this.classList.contains("menu") ? this.querySelectorAll(".menu-item").length * 32 : 0;
      });
      const { getByRole } = render(
        <Menu
          label="Actions"
          entries={[
            { id: "dl", label: "Download", items: [{ id: "a", label: "A" }] },
            { id: "b", label: "B" },
            { id: "c", label: "C" },
            { id: "d", label: "D" },
          ]}
          trigger={(props) => <button {...props}>Actions</button>}
        />,
      );
      const trigger = getByRole("button", { name: "Actions" });
      vi.spyOn(trigger, "getBoundingClientRect").mockReturnValue(new DOMRect(520, 518, 42, 42));
      fireEvent.click(trigger);
      expect(getByRole("menu").style.top).toBe(`${518 - 4 - 4 * 32}px`);
      fireEvent.click(getByRole("menuitem", { name: "Download" }));
      expect(getByRole("menu").style.top).toBe(`${518 - 4 - 2 * 32}px`);
    });

    it("holds the width it had at the top while a submenu is on show", () => {
      vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockImplementation(function (this: HTMLElement) {
        return this.classList.contains("menu") ? 264 : 0;
      });
      const { getByRole } = openWithSubmenu();
      expect(getByRole("menu").style.minWidth).toBe("");
      fireEvent.click(getByRole("menuitem", { name: "Download" }));
      expect(getByRole("menu").style.minWidth).toBe("264px");
      fireEvent.click(getByRole("menuitem", { name: "Back from Download" }));
      expect(getByRole("menu").style.minWidth).toBe("");
    });
  });
});

describe("tidySeparators", () => {
  const sep = (id: string): MenuEntry => ({ id, separator: true });
  const item = (id: string): MenuEntry => ({ id, label: id });
  const ids = (entries: MenuEntry[]) => tidySeparators(entries).map((e) => e.id);

  it("draws a separator only between two things", () => {
    expect(ids([sep("s0"), item("a"), sep("s1"), sep("s2"), item("b"), sep("s3")])).toEqual(["a", "s1", "b"]);
  });

  it("leaves no line where a whole group came out empty", () => {
    expect(ids([item("a"), sep("s1"), sep("s2"), sep("s3"), item("b")])).toEqual(["a", "s1", "b"]);
  });

  it("leaves a list with nothing to separate alone", () => {
    expect(ids([item("a"), item("b")])).toEqual(["a", "b"]);
    expect(ids([sep("s")])).toEqual([]);
  });
});
