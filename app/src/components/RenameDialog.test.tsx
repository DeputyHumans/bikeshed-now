// SPDX-License-Identifier: Apache-2.0
// The Rename dialog: saves a title the server will take, refuses one it would not, says the server's refusal in its words, and moves an owner's address once it is checked (SPEC §13, ADR 0048).

import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { AddressBook, AddressCheck } from "../address";

const { renameItem, renameFileOf } = vi.hoisted(() => ({ renameItem: vi.fn(), renameFileOf: vi.fn() }));
vi.mock("../folders", () => ({ renameItem, renameFileOf }));
const addresses = vi.hoisted(() => ({
  checkAddress: vi.fn(async (_candidate: string, _id?: string): Promise<AddressCheck> => ({ status: "available" })),
  listAddresses: vi.fn(async (id: string): Promise<AddressBook> => ({ address: id, aliases: [] })),
  changeAddress: vi.fn(async (_id: string, address: string): Promise<AddressBook> => ({ address, aliases: [] })),
  retireAddress: vi.fn(async (id: string, _old: string): Promise<AddressBook> => ({ address: id, aliases: [] })),
}));
vi.mock("../address", async (importOriginal) => ({ ...(await importOriginal<typeof import("../address")>()), ...addresses }));

import { ApiError, ConflictError } from "../api";
import { CHECK_DELAY_MS } from "./AddressField";
import { RenameDialog, TITLE_LIMIT } from "./RenameDialog";
import { RENAME_LINES } from "../workspace/sync";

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

describe("the address, for everyone else", () => {
  beforeEach(() => vi.clearAllMocks());

  it("is shown as the bar reads it, and said to be its owner's to change", () => {
    render(<RenameDialog docId="q3-plan-k3x9qa" address="acme-q3" title="Q3 plan" onClose={() => {}} />);
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByText(`${window.location.host}/d/acme-q3`)).toBeTruthy();
    expect(within(dialog).getByText("Only its owner can change the address.")).toBeTruthy();
    expect(within(dialog).queryByLabelText("Address")).toBeNull();
    expect(addresses.listAddresses).not.toHaveBeenCalled();
  });

  it("is a built-in's catalogue address, even for its owner", () => {
    render(<RenameDialog docId="template-cv" title="CV" owner builtIn onClose={() => {}} />);
    expect(screen.getByText("A built-in keeps its catalogue address.")).toBeTruthy();
    expect(screen.queryByLabelText("Address")).toBeNull();
    expect(addresses.listAddresses).not.toHaveBeenCalled();
  });
});

describe("the address, for its owner", () => {
  const address = () => screen.getByLabelText("Address") as HTMLInputElement;
  const retype = (value: string) => fireEvent.change(address(), { target: { value } });
  const status = () => address().closest(".field")!.querySelector(".address-status")!;

  function own(props: Partial<Parameters<typeof RenameDialog>[0]> = {}) {
    const onClose = vi.fn();
    const onRenamed = vi.fn();
    const onAddress = vi.fn();
    render(
      <RenameDialog docId="q3-plan-k3x9qa" address="q3-plan-k3x9qa" title="Q3 plan (fork)" owner onClose={onClose} onRenamed={onRenamed} onAddress={onAddress} {...props} />,
    );
    return { onClose, onRenamed, onAddress };
  }

  beforeEach(() => {
    vi.clearAllMocks();
    renameItem.mockReset();
    renameItem.mockResolvedValue({ ok: true });
    // Each test's own answers end with it.
    addresses.checkAddress.mockReset();
    addresses.checkAddress.mockResolvedValue({ status: "available" });
    addresses.listAddresses.mockReset();
    addresses.listAddresses.mockImplementation(async (id: string) => ({ address: id, aliases: [] }));
    addresses.changeAddress.mockReset();
    addresses.changeAddress.mockImplementation(async (_id: string, to: string) => ({ address: to, aliases: [] }));
    addresses.retireAddress.mockReset();
    addresses.retireAddress.mockImplementation(async (id: string) => ({ address: id, aliases: [] }));
  });
  afterEach(() => vi.useRealTimers());

  it("starts at its address, with nothing to save and nothing checked", async () => {
    own();
    expect(address().value).toBe("q3-plan-k3x9qa");
    expect(address().closest(".address-field")?.textContent).toBe(`${window.location.host}/d/`);
    expect(save().disabled).toBe(true);
    await waitFor(() => expect(addresses.listAddresses).toHaveBeenCalledWith("q3-plan-k3x9qa"));
    expect(addresses.checkAddress).not.toHaveBeenCalled();
  });

  it("offers the address a new title suggests without moving it, so a title alone saves alone", async () => {
    const { onAddress, onClose } = own();
    type("Acme plan");
    expect(address().value).toBe("q3-plan-k3x9qa");
    fireEvent.click(screen.getByRole("button", { name: "Use acme-plan" }));
    expect(address().value).toBe("acme-plan");
    fireEvent.click(screen.getByRole("button", { name: "Keep q3-plan-k3x9qa" }));
    expect(address().value).toBe("q3-plan-k3x9qa");

    await act(async () => fireEvent.click(save()));
    expect(addresses.changeAddress).not.toHaveBeenCalled();
    expect(renameItem).toHaveBeenCalledWith("doc", "q3-plan-k3x9qa", "Acme plan");
    expect(onAddress).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("checks once typing has paused for the address in the field, and only then", async () => {
    vi.useFakeTimers();
    own();
    for (const value of ["a", "ac", "acm", "acme-q3"]) retype(value);
    expect(status().textContent).toBe("Checking…");
    expect(save().disabled).toBe(true);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(CHECK_DELAY_MS - 1);
    });
    expect(addresses.checkAddress).not.toHaveBeenCalled();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1);
    });
    expect(addresses.checkAddress.mock.calls).toEqual([["acme-q3", "q3-plan-k3x9qa"]]);
    expect(status().textContent).toBe("Available");
    expect(save().disabled).toBe(false);
  });

  it.each([
    [{ status: "available" }, "Available", false],
    [{ status: "taken" }, "Taken", true],
    [{ status: "yours" }, "One of its own", false],
    [{ status: "yours", retired: true }, "Retired, one of its own", false],
    [{ status: "reserved" }, "Reserved", true],
    [{ status: "invalid" }, "Lowercase letters, digits and single hyphens", true],
  ] as [AddressCheck, string, boolean][])("says %j as %s", async (answer, words, held) => {
    addresses.checkAddress.mockResolvedValue(answer);
    own();
    retype("acme-q3");
    await waitFor(() => expect(status().textContent).toBe(words));
    expect(save().disabled).toBe(held);
  });

  it("says how an address is written without asking, and takes its own id back without asking", async () => {
    own({ address: "acme-q3" });
    retype("Acme Q3");
    expect(status().textContent).toBe("Lowercase letters, digits and single hyphens");
    expect(address().getAttribute("aria-invalid")).toBe("true");
    expect(save().disabled).toBe(true);
    retype("q3-plan-k3x9qa");
    expect(status().textContent).toBe("One of its own");
    expect(save().disabled).toBe(false);
    await new Promise((r) => setTimeout(r, CHECK_DELAY_MS + 20));
    expect(addresses.checkAddress).not.toHaveBeenCalled();
  });

  it("offers the check's free address for a taken one", async () => {
    addresses.checkAddress.mockResolvedValueOnce({ status: "taken", suggestion: "acme-q3-2" });
    own();
    retype("acme-q3");
    fireEvent.click(await screen.findByRole("button", { name: "Use acme-q3-2" }));
    expect(address().value).toBe("acme-q3-2");
    await waitFor(() => expect(status().textContent).toBe("Available"));
  });

  it("says when the day's checks are used up, and asks no more", async () => {
    addresses.checkAddress.mockRejectedValue(new ApiError("too many checks today", 429));
    own();
    retype("acme-q3");
    await waitFor(() => expect(status().textContent).toBe("Today's address checks are used up. Try again tomorrow."));
    expect(save().disabled).toBe(true);
    retype("acme-q4");
    expect(status().textContent).toBe("Today's address checks are used up. Try again tomorrow.");
    await new Promise((r) => setTimeout(r, CHECK_DELAY_MS + 20));
    expect(addresses.checkAddress).toHaveBeenCalledTimes(1);
  });

  it("lists its old addresses, retires one, and shows a retired one as retired", async () => {
    addresses.listAddresses.mockResolvedValue({
      address: "acme-q3",
      aliases: [
        { address: "q3-plan-fork", retired: false },
        { address: "q3-draft", retired: true },
      ],
    });
    addresses.retireAddress.mockResolvedValue({
      address: "acme-q3",
      aliases: [
        { address: "q3-plan-fork", retired: true },
        { address: "q3-draft", retired: true },
      ],
    });
    own({ address: "acme-q3" });
    const list = await screen.findByRole("region", { name: "Old addresses keep reaching it" });
    const row = (text: string) => within(list).getByText(text).closest("li") as HTMLElement;
    expect(within(row("q3-draft")).getByText("Retired")).toBeTruthy();
    expect(within(row("q3-draft")).queryByRole("button")).toBeNull();

    await act(async () => fireEvent.click(within(row("q3-plan-fork")).getByRole("button", { name: "Retire q3-plan-fork" })));
    expect(addresses.retireAddress).toHaveBeenCalledWith("q3-plan-k3x9qa", "q3-plan-fork");
    expect(within(row("q3-plan-fork")).getByText("Retired")).toBeTruthy();
    expect(within(row("q3-plan-fork")).queryByRole("button")).toBeNull();
  });

  it("says a refused retirement in the server's words", async () => {
    addresses.listAddresses.mockResolvedValue({ address: "acme-q3", aliases: [{ address: "q3-plan-fork", retired: false }] });
    addresses.retireAddress.mockRejectedValue(new ApiError("that is its address now", 400));
    own({ address: "acme-q3" });
    fireEvent.click(await screen.findByRole("button", { name: "Retire q3-plan-fork" }));
    expect((await screen.findByRole("alert")).textContent).toBe("that is its address now");
  });

  it("saves both, the address first, then moves the viewer and closes", async () => {
    const order: string[] = [];
    addresses.changeAddress.mockImplementation(async (_id: string, to: string) => {
      order.push("address");
      return { address: to, aliases: [{ address: "q3-plan-k3x9qa", retired: false }] };
    });
    renameItem.mockImplementation(async () => {
      order.push("title");
      return { ok: true };
    });
    const { onAddress, onRenamed, onClose } = own();
    type("Acme Q3");
    retype("acme-q3");
    await waitFor(() => expect(save().disabled).toBe(false));
    await act(async () => fireEvent.click(save()));

    expect(addresses.changeAddress).toHaveBeenCalledWith("q3-plan-k3x9qa", "acme-q3");
    expect(renameItem).toHaveBeenCalledWith("doc", "q3-plan-k3x9qa", "Acme Q3");
    expect(order).toEqual(["address", "title"]);
    expect(onAddress).toHaveBeenCalledWith("acme-q3");
    expect(onRenamed).toHaveBeenCalledWith("Acme Q3");
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("says a 409 where the check is said, and saves neither", async () => {
    addresses.changeAddress.mockRejectedValue(new ConflictError("taken", { error: "taken" }));
    const { onAddress, onClose } = own();
    type("Acme Q3");
    retype("acme-q3");
    await waitFor(() => expect(save().disabled).toBe(false));
    await act(async () => fireEvent.click(save()));

    expect(status().textContent).toBe("Taken");
    expect(save().disabled).toBe(true);
    expect(renameItem).not.toHaveBeenCalled();
    expect(onAddress).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("says a 400 in the server's words, under the address, and saves neither", async () => {
    addresses.changeAddress.mockRejectedValue(new ApiError("a document holds at most 10 addresses", 400));
    const { onClose } = own();
    type("Acme Q3");
    retype("acme-q3");
    await waitFor(() => expect(save().disabled).toBe(false));
    await act(async () => fireEvent.click(save()));

    const alert = screen.getByRole("alert");
    expect(alert.textContent).toBe("a document holds at most 10 addresses");
    expect(alert.closest(".field")).toBe(address().closest(".field"));
    expect(renameItem).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
    // Typing again clears it: it was about the address that was sent.
    retype("acme-q4");
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("keeps a moved address moved when the title is then refused, and sends only the title again", async () => {
    renameItem.mockRejectedValueOnce(new Error("this document has expired — change or clear its expiry to edit it"));
    const { onAddress, onClose } = own();
    type("Acme Q3");
    retype("acme-q3");
    await waitFor(() => expect(save().disabled).toBe(false));
    await act(async () => fireEvent.click(save()));

    expect(onAddress).toHaveBeenCalledWith("acme-q3");
    expect(screen.getByRole("alert").textContent).toBe("this document has expired — change or clear its expiry to edit it");
    expect(onClose).not.toHaveBeenCalled();
    await act(async () => fireEvent.click(save()));
    expect(addresses.changeAddress).toHaveBeenCalledTimes(1);
    expect(renameItem).toHaveBeenCalledTimes(2);
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe("a synced document's file name (SPEC §27)", () => {
  const TITLE_LINE = "The name Bikeshed lists it under. Changing it never renames the file.";
  const FILE_LINE = "Its name in its folder, here and on GitHub. Changing it renames the file on GitHub too.";
  const ADDRESS_LINE = "Its link. Changing it never renames the file.";
  const name = () => screen.getByLabelText("File name") as HTMLInputElement;
  const rename = (value: string) => fireEvent.change(name(), { target: { value } });
  const hints = (el: Element) => Array.from(el.closest(".field")!.querySelectorAll(".field-hint")).map((h) => h.textContent);

  function synced(props: Partial<Parameters<typeof RenameDialog>[0]> = {}) {
    const onClose = vi.fn();
    const onRenamed = vi.fn();
    const onAddress = vi.fn();
    render(<RenameDialog docId="travel" title="Travel" fileName="travel.md" synced fileEditor onClose={onClose} onRenamed={onRenamed} onAddress={onAddress} {...props} />);
    return { onClose, onRenamed, onAddress };
  }

  beforeEach(() => {
    vi.clearAllMocks();
    renameItem.mockReset();
    renameItem.mockResolvedValue({ ok: true });
    renameFileOf.mockReset();
    renameFileOf.mockImplementation(async (_id: string, to: string) => ({ fileName: to }));
    addresses.checkAddress.mockReset();
    addresses.checkAddress.mockResolvedValue({ status: "available" });
    addresses.listAddresses.mockReset();
    addresses.listAddresses.mockImplementation(async (id: string) => ({ address: id, aliases: [] }));
    addresses.changeAddress.mockReset();
    addresses.changeAddress.mockImplementation(async (_id: string, to: string) => ({ address: to, aliases: [] }));
  });

  it("shows File name with its line only when synced, and each name says what changing it changes", () => {
    expect(RENAME_LINES).toEqual({ title: TITLE_LINE, fileName: FILE_LINE, address: ADDRESS_LINE });
    synced();
    const dialog = screen.getByRole("dialog", { name: "Rename" });
    const labels = Array.from(dialog.querySelectorAll(".field-label")).map((l) => l.textContent);
    expect(labels).toEqual(["Title", "File name", "Address"]);
    expect(name().value).toBe("travel.md");
    expect(hints(field())).toEqual([TITLE_LINE]);
    expect(hints(name())).toEqual([FILE_LINE]);
    expect(hints(within(dialog).getByText(`${window.location.host}/d/travel`))).toEqual([ADDRESS_LINE, "Only its owner can change the address."]);
    // Still the title the dialog starts in.
    expect(document.activeElement).toBe(field());
  });

  it("says the Address line to its owner too, before what happens to old links", async () => {
    synced({ owner: true });
    const address = screen.getByLabelText("Address") as HTMLInputElement;
    expect(hints(address)).toEqual([ADDRESS_LINE]);
    fireEvent.change(address, { target: { value: "trips" } });
    expect(hints(address)[0]).toBe(ADDRESS_LINE);
    await act(async () => {});
  });

  it("shows no file name, and none of its words, outside a connected tree, even one it was named in", () => {
    for (const props of [{}, { fileName: "travel.md" }, { fileName: "travel.md", synced: false }]) {
      const { unmount } = render(<RenameDialog docId="travel" title="Travel" {...props} onClose={() => {}} />);
      const dialog = screen.getByRole("dialog", { name: "Rename" });
      expect(within(dialog).queryByLabelText("File name")).toBeNull();
      expect(dialog.textContent).not.toContain("file");
      expect(hints(field())).toEqual(["Links to it keep working."]);
      unmount();
    }
  });

  it("has nothing to save until the file name changes, and saves it alone through renameFileOf", async () => {
    const { onClose, onRenamed } = synced();
    expect(save().disabled).toBe(true);
    rename(" travel.md ");
    expect(save().disabled).toBe(true);
    rename(" trips.md ");
    expect(save().disabled).toBe(false);
    await act(async () => fireEvent.click(save()));
    expect(renameFileOf).toHaveBeenCalledTimes(1);
    expect(renameFileOf).toHaveBeenCalledWith("travel", "trips.md");
    expect(renameItem).not.toHaveBeenCalled();
    expect(onRenamed).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("gives a synced document with no file name yet its first", async () => {
    synced({ fileName: undefined });
    expect(name().value).toBe("");
    expect(save().disabled).toBe(true);
    rename("travel.md");
    await act(async () => fireEvent.click(save()));
    expect(renameFileOf).toHaveBeenCalledWith("travel", "travel.md");
  });

  it("saves the address, then the file name, then the title", async () => {
    const order: string[] = [];
    addresses.changeAddress.mockImplementation(async (_id: string, to: string) => (order.push("address"), { address: to, aliases: [] }));
    renameFileOf.mockImplementation(async (_id: string, to: string) => (order.push("file"), { fileName: to }));
    renameItem.mockImplementation(async () => (order.push("title"), { ok: true }));
    const { onClose } = synced({ owner: true });
    type("Trips");
    rename("trips.md");
    fireEvent.change(screen.getByLabelText("Address"), { target: { value: "trips" } });
    await waitFor(() => expect(save().disabled).toBe(false));
    await act(async () => fireEvent.click(save()));
    expect(order).toEqual(["address", "file", "title"]);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("shows the server's refusal under the field, keeps the title unsaved and as typed, and lets the person try again", async () => {
    renameFileOf.mockRejectedValueOnce(new ConflictError("A Markdown document's file name ends in .md or .markdown.", {}));
    const { onClose, onRenamed } = synced();
    type("Trips");
    rename("trips.html");
    await act(async () => fireEvent.click(save()));

    const alert = screen.getByRole("alert");
    expect(alert.textContent).toBe("A Markdown document's file name ends in .md or .markdown.");
    expect(alert.closest(".field")).toBe(name().closest(".field"));
    expect(name().getAttribute("aria-invalid")).toBe("true");
    expect(renameItem).not.toHaveBeenCalled();
    expect(onRenamed).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
    expect([field().value, name().value]).toEqual(["Trips", "trips.html"]);
    // Typing again clears it: it was about the name that was sent.
    rename("trips.md");
    expect(screen.queryByRole("alert")).toBeNull();
    await act(async () => fireEvent.click(save()));
    expect(renameFileOf).toHaveBeenLastCalledWith("travel", "trips.md");
    expect(renameItem).toHaveBeenCalledWith("doc", "travel", "Trips");
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("shows the file name read-only, with who may change it, to somebody who isn't one of its editors, and sends nothing for it", async () => {
    const { onClose } = synced({ fileEditor: false });
    const dialog = screen.getByRole("dialog", { name: "Rename" });
    expect(within(dialog).queryByLabelText("File name")).toBeNull();
    expect(Array.from(dialog.querySelectorAll(".field-label")).map((l) => l.textContent)).toEqual(["Title", "File name", "Address"]);
    const shown = within(dialog).getByText("travel.md");
    expect(shown.classList.contains("mono")).toBe(true);
    expect(hints(shown)).toEqual([FILE_LINE, "Only the document's editors can change its file name."]);
    expect(save().disabled).toBe(true);
    type("Trips");
    await act(async () => fireEvent.click(save()));
    expect(renameFileOf).not.toHaveBeenCalled();
    expect(renameItem).toHaveBeenCalledWith("doc", "travel", "Trips");
    expect(onClose).toHaveBeenCalledTimes(1);
    // Absent, it is the same: only somebody the caller says is one of its editors gets the field.
    cleanup();
    render(<RenameDialog docId="travel" title="Travel" fileName="travel.md" synced onClose={() => {}} />);
    expect(screen.queryByLabelText("File name")).toBeNull();
  });

  it("keeps a renamed file renamed when the title is then refused, and sends only the title again", async () => {
    renameItem.mockRejectedValueOnce(new ApiError("this document has expired — change or clear its expiry to edit it", 409));
    const { onClose } = synced();
    type("Trips");
    rename("trips.md");
    await act(async () => fireEvent.click(save()));
    expect(screen.getByRole("alert").closest(".field")).not.toBe(name().closest(".field"));
    expect(onClose).not.toHaveBeenCalled();
    await act(async () => fireEvent.click(save()));
    expect(renameFileOf).toHaveBeenCalledTimes(1);
    expect(renameItem).toHaveBeenCalledTimes(2);
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
