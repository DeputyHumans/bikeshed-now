// SPDX-License-Identifier: Apache-2.0
// A list searched by typing, worked wholly from the keyboard, and closed without closing what is around it (SPEC §27).

import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { Modal } from "./Modal";
import { SearchList, type SearchOption } from "./SearchList";

afterEach(cleanup);

const OPTIONS: SearchOption[] = ["main", "docs", "release/1.0", "release/2.0"].map((v) => ({ value: v, label: v }));

function mount(over: Partial<Parameters<typeof SearchList>[0]> = {}) {
  const onChoose = vi.fn();
  const onAction = vi.fn();
  const onClose = vi.fn();
  render(
    <Modal title="Around it" onClose={onClose}>
      <SearchList label="Branch" value="docs" shown="docs" options={OPTIONS} onChoose={onChoose} action={{ label: (t) => `New ${t}`, onChoose: onAction }} {...over} />
    </Modal>,
  );
  const open = () => {
    fireEvent.click(screen.getByRole("button", { name: /^Branch: / }));
    return screen.getByRole("combobox", { name: "Branch" });
  };
  return { onChoose, onAction, onClose, open };
}
const rows = () => screen.getAllByRole("option").map((o) => o.textContent);
const active = () => document.getElementById(screen.getByRole("combobox").getAttribute("aria-activedescendant")!)?.textContent;

describe("SearchList", () => {
  it("opens on what is chosen, moves with the arrows, Home and End, never past either end, and Enter chooses", () => {
    const { open, onChoose } = mount();
    const box = open();
    expect(document.activeElement).toBe(box);
    expect(active()).toBe("docs");
    expect(screen.getByRole("option", { selected: true }).textContent).toBe("docs");
    fireEvent.keyDown(box, { key: "ArrowDown" });
    expect(active()).toBe("release/1.0");
    fireEvent.keyDown(box, { key: "Home" });
    fireEvent.keyDown(box, { key: "ArrowUp" });
    expect(active()).toBe("main");
    fireEvent.keyDown(box, { key: "End" });
    fireEvent.keyDown(box, { key: "ArrowDown" });
    expect(active()).toBe("New ");
    fireEvent.keyDown(box, { key: "ArrowUp" });
    fireEvent.keyDown(box, { key: "Enter" });
    expect(onChoose.mock.calls).toEqual([["release/2.0"]]);
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Branch: docs" }));
  });

  it("finds by any part in any case, keeps the last row with what was typed, and says when nothing matches", () => {
    const { open, onAction } = mount();
    const box = open();
    fireEvent.change(box, { target: { value: " LEASE/2 " } });
    expect(rows()).toEqual(["release/2.0", "New LEASE/2"]);
    fireEvent.change(box, { target: { value: "zzz" } });
    expect(rows()).toEqual(["New zzz"]);
    expect(screen.getByRole("status").textContent).toBe("Nothing here has that name.");
    fireEvent.keyDown(box, { key: "Enter" });
    expect(onAction.mock.calls).toEqual([["zzz"]]);
  });

  it("Escape closes the list alone, with nothing chosen; leaving it closes it too", () => {
    const { open, onChoose, onClose } = mount();
    fireEvent.keyDown(open(), { key: "Escape" });
    expect(screen.queryByRole("combobox")).toBeNull();
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.blur(open(), { relatedTarget: screen.getByRole("button", { name: "Close" }) });
    expect(screen.queryByRole("combobox")).toBeNull();
    expect(onChoose).not.toHaveBeenCalled();
  });

  it("is brought into view when it opens, since it opens in place and a dialog may end above its rows", () => {
    const seen: string[] = [];
    Element.prototype.scrollIntoView = function (this: Element) {
      seen.push(this.className);
    };
    try {
      const { open } = mount();
      expect(seen).toEqual([]);
      open();
      expect(seen).toContain("search-list");
    } finally {
      delete (Element.prototype as Partial<Element>).scrollIntoView;
    }
  });

  it("stays until a press beside it comes up, so what is below doesn't move from under the pointer", async () => {
    const { open } = mount();
    const box = open();
    const beside = screen.getByRole("button", { name: "Close" });
    fireEvent.mouseDown(beside);
    fireEvent.blur(box, { relatedTarget: beside });
    expect(screen.queryByRole("listbox")).toBeTruthy();
    fireEvent.mouseUp(beside);
    await waitFor(() => expect(screen.queryByRole("listbox")).toBeNull());
    // Left by the keyboard, it closes at once; and so it does for a select, whose menu may keep the release.
    fireEvent.blur(open(), { relatedTarget: beside });
    expect(screen.queryByRole("listbox")).toBeNull();
    const select = document.createElement("select");
    const again = open();
    fireEvent.mouseDown(document.body);
    fireEvent.blur(again, { relatedTarget: select });
    expect(screen.queryByRole("listbox")).toBeNull();
  });

  it("draws two hundred of a long list, says so, and finds the rest by typing", () => {
    const many = Array.from({ length: 450 }, (_, i) => ({ value: `b${i}`, label: `b${i}` }));
    const { open } = mount({ options: many, action: undefined });
    const box = open();
    expect(rows()).toHaveLength(200);
    expect(screen.getByRole("status").textContent).toBe("200 of 450 shown. Type to find the rest.");
    fireEvent.change(box, { target: { value: "b449" } });
    expect(rows()).toEqual(["b449"]);
  });
});
