// SPDX-License-Identifier: Apache-2.0
// The Rename dialog: saves a title the server will take, refuses one it would not, and says the server's refusal in its words (SPEC §13).

import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const { renameItem } = vi.hoisted(() => ({ renameItem: vi.fn() }));
vi.mock("../folders", () => ({ renameItem }));

import { RenameDialog, TITLE_LIMIT } from "./RenameDialog";

function open(title = "Q3 plan") {
  const onClose = vi.fn();
  const onRenamed = vi.fn();
  render(<RenameDialog docId="q3-plan" title={title} onClose={onClose} onRenamed={onRenamed} />);
  return { onClose, onRenamed };
}

const field = () => screen.getByLabelText("Title") as HTMLInputElement;
const save = () => screen.getByRole("button", { name: "Save" }) as HTMLButtonElement;
const type = (value: string) => fireEvent.change(field(), { target: { value } });

beforeEach(() => {
  renameItem.mockReset();
});

describe("the Rename dialog", () => {
  it("starts in the title field, and saves the new title, trimmed, through the organize endpoint", async () => {
    renameItem.mockResolvedValue({ ok: true });
    const { onClose, onRenamed } = open();
    expect(screen.getByRole("dialog", { name: "Rename" })).toBeTruthy();
    expect(document.activeElement).toBe(field());
    expect(field().value).toBe("Q3 plan");

    type("  Q3 plan, final  ");
    await act(async () => fireEvent.click(save()));

    expect(renameItem).toHaveBeenCalledTimes(1);
    expect(renameItem).toHaveBeenCalledWith("doc", "q3-plan", "Q3 plan, final");
    expect(onRenamed).toHaveBeenCalledWith("Q3 plan, final");
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("saves on Enter in the field, once however often it is pressed", async () => {
    let finish!: () => void;
    renameItem.mockReturnValue(new Promise((resolve) => (finish = () => resolve({ ok: true }))));
    open();
    type("Q4 plan");
    const form = field().form!;
    await act(async () => {
      fireEvent.submit(form);
      fireEvent.submit(form);
    });
    expect(renameItem).toHaveBeenCalledTimes(1);
    expect(save().disabled).toBe(true);
    await act(async () => finish());
  });

  it("has nothing to save until the title changes", () => {
    open();
    expect(save().disabled).toBe(true);
    type("Q3 plan ");
    expect(save().disabled).toBe(true);
    type("Q3 plan v2");
    expect(save().disabled).toBe(false);
  });

  it("refuses an empty title, and says why under the field", async () => {
    open();
    type("   ");
    expect(screen.getByText("Give it a title.")).toBeTruthy();
    expect(field().getAttribute("aria-invalid")).toBe("true");
    expect(save().disabled).toBe(true);
    await act(async () => fireEvent.submit(field().form!));
    expect(renameItem).not.toHaveBeenCalled();
  });

  it("refuses a title one character past the limit, and takes one at it", async () => {
    renameItem.mockResolvedValue({ ok: true });
    open();
    type("x".repeat(TITLE_LIMIT + 1));
    expect(screen.getByText("A title can be up to 200 characters. This one has 201.")).toBeTruthy();
    expect(save().disabled).toBe(true);
    await act(async () => fireEvent.submit(field().form!));
    expect(renameItem).not.toHaveBeenCalled();

    type("x".repeat(TITLE_LIMIT));
    expect(screen.queryByText(/can be up to/)).toBeNull();
    await act(async () => fireEvent.click(save()));
    expect(renameItem).toHaveBeenCalledWith("doc", "q3-plan", "x".repeat(TITLE_LIMIT));
  });

  it("says the server's refusal in its words, keeps the title as typed, and lets the person try again", async () => {
    renameItem.mockRejectedValueOnce(new Error("this document has expired — change or clear its expiry to edit it"));
    const { onClose, onRenamed } = open();
    type("Q3 plan, final");
    await act(async () => fireEvent.click(save()));

    expect(screen.getByRole("alert").textContent).toBe("this document has expired — change or clear its expiry to edit it");
    expect(field().value).toBe("Q3 plan, final");
    expect(save().disabled).toBe(false);
    expect(onClose).not.toHaveBeenCalled();
    expect(onRenamed).not.toHaveBeenCalled();

    // Typing again clears it: it was about the title that was sent.
    type("Q3 plan, final!");
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("closes on Cancel with nothing sent", () => {
    const { onClose } = open();
    type("Something else");
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(renameItem).not.toHaveBeenCalled();
  });
});
