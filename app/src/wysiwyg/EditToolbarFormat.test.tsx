// SPDX-License-Identifier: Apache-2.0
// Late format metadata cannot offer formatting that the source cannot preserve, or that its design sets (SPEC §11, §25).

import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { EditToolbar } from "./EditToolbar";

it("holds presentation controls until format is known while keeping common text controls usable", () => {
  const props = { doc: null, saveState: "saved" as const, onCommit: () => {}, onExit: () => {} };
  const view = render(<EditToolbar {...props} format={null} />);
  for (const name of ["Underline", "Align left", "Align centre", "Font", "Text colour"]) {
    const control = screen.getByLabelText(name) as HTMLButtonElement;
    expect(control.disabled, name).toBe(true);
    expect(control.title, name).toContain("Loading document format");
  }
  expect((screen.getByRole("button", { name: "Bold" }) as HTMLButtonElement).disabled).toBe(false);
  view.rerender(<EditToolbar {...props} format="markdown" />);
  expect((screen.getByRole("button", { name: "Underline" }) as HTMLButtonElement).disabled).toBe(true);
  expect(screen.getByRole("button", { name: "Underline" }).title).toContain("Markdown cannot express");
  view.rerender(<EditToolbar {...props} format="html" />);
  for (const name of ["Underline", "Align left", "Align centre", "Font", "Text colour"]) expect((screen.getByLabelText(name) as HTMLButtonElement).disabled, name).toBe(false);
});

it("turns the font, colour and alignment controls off on a page that wears a design, and says why", () => {
  const designed = new DOMParser().parseFromString('<html><head><link rel="stylesheet" href="_design/design.css"></head><body><p>x</p></body></html>', "text/html");
  const own = new DOMParser().parseFromString('<html><head><link rel="stylesheet" href="own.css"></head><body><p>x</p></body></html>', "text/html");
  const props = { saveState: "saved" as const, onCommit: () => {}, onExit: () => {}, format: "html" as const };
  const view = render(<EditToolbar {...props} doc={designed} />);
  for (const name of ["Align left", "Align centre", "Font", "Text colour"]) {
    const control = screen.getByLabelText(name) as HTMLButtonElement;
    expect(control.disabled, name).toBe(true);
    expect(control.title, name).toBe("Its design sets the fonts, colours and alignment, so they can't be changed here.");
  }
  // What the page's own markup carries is still the author's to set.
  expect((screen.getByRole("button", { name: "Underline" }) as HTMLButtonElement).disabled).toBe(false);
  expect((screen.getByRole("button", { name: "Bold" }) as HTMLButtonElement).disabled).toBe(false);
  view.rerender(<EditToolbar {...props} doc={own} />);
  for (const name of ["Align left", "Align centre", "Font", "Text colour"]) expect((screen.getByLabelText(name) as HTMLButtonElement).disabled, name).toBe(false);
});

it("says Save, and what leaving keeps, where the editor is told to", () => {
  render(
    <EditToolbar
      doc={null}
      format="markdown"
      saveState="dirty"
      onCommit={() => {}}
      onExit={() => {}}
      commitLabel="Save"
      exitTitle="Close the editor. Nothing is saved until you press Save."
    />,
  );
  expect(screen.getByRole("button", { name: "Save" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "Done" }).title).toBe("Close the editor. Nothing is saved until you press Save.");
});
