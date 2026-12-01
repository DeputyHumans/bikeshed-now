// SPDX-License-Identifier: Apache-2.0
// Fork asks first: the copy's title, prefilled from the original's, and its folder in the original's space (SPEC §21).

import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { FolderMeta } from "../types";
import type { AddressCheck } from "../address";

vi.mock("../auth", () => ({ useAuth: () => ({ user: { uid: "u1" }, emailLower: "me@example.com", gate: "ready" }) }));
// The live check, as POST /address answers it: free unless a test says otherwise.
const { checkAddress } = vi.hoisted(() => ({ checkAddress: vi.fn(async (_candidate: string, _id?: string): Promise<AddressCheck> => ({ status: "available" })) }));
vi.mock("../address", async (importOriginal) => ({ ...(await importOriginal<typeof import("../address")>()), checkAddress }));

import { ConflictError } from "../api";
import { ForkDialog, forkTitle } from "./ForkDialog";
import { TITLE_LIMIT } from "./RenameDialog";

beforeEach(() => {
  checkAddress.mockReset();
  checkAddress.mockResolvedValue({ status: "available" });
});

function folder(folderId: string, name: string, extra: Partial<FolderMeta> = {}): FolderMeta {
  return {
    folderId, name, parentId: null, ancestors: [], depth: 0,
    ownerEmail: "me@example.com", members: ["me@example.com"], viewers: [], editors: [],
    ...extra,
  } as unknown as FolderMeta;
}

const SALES = folder("sales", "Sales", { members: ["me@example.com", "ana@example.com"] });
const MINE = folder("mine", "Mine");
const LETTERS = folder("letters", "Letters", { kind: "template" } as Partial<FolderMeta>);

function open(props: Partial<Parameters<typeof ForkDialog>[0]> = {}) {
  const onFork = vi.fn(async () => {});
  const onClose = vi.fn();
  render(<ForkDialog title="Q3 plan" kind="document" folders={[SALES, MINE, LETTERS]} onFork={onFork} onClose={onClose} {...props} />);
  return { onFork, onClose };
}

const dialog = () => screen.getByRole("dialog");
const field = () => within(dialog()).getByLabelText("Title") as HTMLInputElement;
const addressField = () => within(dialog()).getByLabelText("Address") as HTMLInputElement;
const putIn = () => within(dialog()).getByRole("button", { name: /^Put in/ });
const button = (name: string) => within(dialog()).getByRole("button", { name }) as HTMLButtonElement;
/** Press the dialog's button once the address has been checked and found free. */
async function press(name: string) {
  await waitFor(() => expect(button(name).disabled).toBe(false));
  await act(async () => fireEvent.click(button(name)));
}

describe("the title a fork starts with", () => {
  it("is the original's, said to be a fork, or a copy for a template", () => {
    expect(forkTitle("Q3 plan", "document")).toBe("Q3 plan (fork)");
    expect(forkTitle("Q3 plan", "design")).toBe("Q3 plan (fork)");
    expect(forkTitle("Invoice", "template")).toBe("Invoice (copy)");
  });

  it("is shortened where the original's is near the limit, so the field never opens refused", () => {
    const long = forkTitle("x".repeat(TITLE_LIMIT - 1), "document");
    expect(long.length).toBe(TITLE_LIMIT);
    expect(long.endsWith(" (fork)")).toBe(true);
  });
});

describe("the Fork dialog", () => {
  it("opens on the title, prefilled, at the root of the original's space", () => {
    open();
    expect(dialog().getAttribute("aria-label")).toBe("Fork “Q3 plan”");
    expect(document.activeElement).toBe(field());
    expect(field().value).toBe("Q3 plan (fork)");
    expect(putIn().textContent).toBe("Documents");
    expect(within(dialog()).getByText("Only you will be able to read it.")).toBeTruthy();
  });

  it("forks with the title and the folder chosen, and says who will read it there", async () => {
    const { onFork } = open();
    fireEvent.change(field(), { target: { value: " Q3 plan for Sales " } });
    fireEvent.click(putIn());
    // The original's space alone: a template folder is no place for a document.
    expect(within(dialog()).getAllByRole("option").map((o) => o.textContent)).toEqual(["Documents (no folder)", "Mine", "Sales"]);
    fireEvent.click(within(dialog()).getByRole("option", { name: "Sales" }));
    expect(putIn().textContent).toBe("Documents ▸ Sales");
    expect(within(dialog()).getByText("The members of Sales will be able to read it.")).toBeTruthy();

    await press("Fork");
    expect(onFork).toHaveBeenCalledTimes(1);
    expect(onFork).toHaveBeenCalledWith({ title: "Q3 plan for Sales", folderId: "sales", address: "q3-plan-for-sales" });
  });

  it("leaves Built in out of Put in, wherever it opens, and forks into a folder made there", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: string, init?: RequestInit) => {
        const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
        return new Response(JSON.stringify({ folderId: "new-1", name: body.name }), { status: 200 });
      }),
    );
    try {
      const builtIn = folder("built-in", "Built in", { platform: true } as Partial<FolderMeta>);
      const calm = folder("calm", "Calm", { parentId: "built-in", ancestors: ["built-in"], depth: 1 } as Partial<FolderMeta>);
      const { onFork } = open({ folders: [SALES, MINE, LETTERS, builtIn, calm] });
      fireEvent.click(putIn());
      // A copy is its maker's, so never into Built in, which everyone reads, even for a superadmin who sees it.
      expect(within(dialog()).getAllByRole("option").map((o) => o.textContent)).toEqual(["Documents (no folder)", "Mine", "Sales"]);
      fireEvent.click(within(dialog()).getByRole("button", { name: "New folder" }));
      const name = within(dialog()).getByRole("textbox", { name: "New folder name" });
      fireEvent.change(name, { target: { value: "Drafts" } });
      await act(async () => fireEvent.keyDown(name, { key: "Enter" }));
      expect(putIn().textContent).toBe("Documents ▸ Drafts");
      await press("Fork");
      expect(onFork).toHaveBeenCalledWith({ title: "Q3 plan (fork)", folderId: "new-1", address: "q3-plan-fork" });
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("starts in the folder being looked at when it is of the original's space, and at the root when not", () => {
    const first = render(<ForkDialog title="Q3 plan" kind="document" folders={[SALES, LETTERS]} fromFolderId="sales" onFork={async () => {}} onClose={() => {}} />);
    expect(putIn().textContent).toBe("Documents ▸ Sales");
    first.unmount();
    render(<ForkDialog title="Q3 plan" kind="document" folders={[SALES, LETTERS]} fromFolderId="letters" onFork={async () => {}} onClose={() => {}} />);
    expect(putIn().textContent).toBe("Documents");
  });

  it("copies a template into Templates, under the word on its button", async () => {
    const { onFork } = open({ title: "Invoice", kind: "template" });
    expect(dialog().getAttribute("aria-label")).toBe("Copy “Invoice”");
    fireEvent.click(putIn());
    expect(within(dialog()).getAllByRole("option").map((o) => o.textContent)).toEqual(["Templates (no folder)", "Letters"]);
    await press("Copy");
    expect(onFork).toHaveBeenCalledWith({ title: "Invoice (copy)", folderId: null, address: "invoice-copy" });
  });

  it("refuses an empty title or one past the limit, and sends nothing", async () => {
    const { onFork } = open();
    fireEvent.change(field(), { target: { value: " " } });
    expect(within(dialog()).getByText("Give it a title.")).toBeTruthy();
    // The address is free: what holds Fork back is the title.
    await within(dialog()).findByText("Available");
    const fork = within(dialog()).getByRole("button", { name: "Fork" }) as HTMLButtonElement;
    expect(fork.disabled).toBe(true);
    fireEvent.change(field(), { target: { value: "x".repeat(TITLE_LIMIT + 1) } });
    await within(dialog()).findByText("Available");
    expect(fork.disabled).toBe(true);
    await act(async () => fireEvent.submit(field().form!));
    expect(onFork).not.toHaveBeenCalled();
  });

  it("says a refusal in the server's words and stays open with what was chosen", async () => {
    const onFork = vi.fn(async () => {
      throw new Error("You can't add documents to that folder.");
    });
    render(<ForkDialog title="Q3 plan" kind="document" folders={[SALES]} fromFolderId="sales" onFork={onFork} onClose={() => {}} />);
    await press("Fork");
    expect(within(dialog()).getByRole("alert").textContent).toBe("You can't add documents to that folder.");
    expect(putIn().textContent).toBe("Documents ▸ Sales");
    expect((within(dialog()).getByRole("button", { name: "Fork" }) as HTMLButtonElement).disabled).toBe(false);
  });
});

describe("the fork's address (ADR 0048)", () => {
  it("is suggested from the title, follows it until it is typed, and is checked without naming any document", async () => {
    open();
    expect(addressField().value).toBe("q3-plan-fork");
    // The host the bar would show, before the field.
    expect(addressField().closest(".address-field")?.textContent).toBe(`${window.location.host}/d/`);
    await within(dialog()).findByText("Available");
    expect(checkAddress).toHaveBeenCalledTimes(1);
    expect(checkAddress).toHaveBeenLastCalledWith("q3-plan-fork", undefined);

    fireEvent.change(field(), { target: { value: "Acme plan" } });
    expect(addressField().value).toBe("acme-plan");
    fireEvent.change(addressField(), { target: { value: "acme-2027" } });
    fireEvent.change(field(), { target: { value: "Acme plan, later" } });
    expect(addressField().value).toBe("acme-2027");
    await within(dialog()).findByText("Available");
    expect(checkAddress).toHaveBeenLastCalledWith("acme-2027", undefined);
  });

  it("waits for the check, and holds Fork back while the address is taken or badly written", async () => {
    checkAddress.mockResolvedValue({ status: "taken", suggestion: "q3-plan-fork-2" });
    const { onFork } = open();
    await within(dialog()).findByText("Taken");
    expect(button("Fork").disabled).toBe(true);
    // The check's own free address is one press away.
    checkAddress.mockResolvedValue({ status: "available" });
    fireEvent.click(button("Use q3-plan-fork-2"));
    expect(addressField().value).toBe("q3-plan-fork-2");
    await press("Fork");
    expect(onFork).toHaveBeenCalledWith({ title: "Q3 plan (fork)", folderId: null, address: "q3-plan-fork-2" });

    fireEvent.change(addressField(), { target: { value: "Q3--plan" } });
    expect(within(dialog()).getByText("Lowercase letters, digits and single hyphens")).toBeTruthy();
    expect(button("Fork").disabled).toBe(true);
  });

  it("says a 409 where the check is said, and makes nothing", async () => {
    const onFork = vi.fn(async () => {
      throw new ConflictError("taken", { error: "taken" });
    });
    const onClose = vi.fn();
    render(<ForkDialog title="Q3 plan" kind="document" folders={[]} onFork={onFork} onClose={onClose} />);
    await press("Fork");
    expect(onFork).toHaveBeenCalledTimes(1);
    expect(within(dialog()).getByText("Taken")).toBeTruthy();
    expect(within(dialog()).queryByRole("alert")).toBeNull();
    expect(button("Fork").disabled).toBe(true);
    expect(onClose).not.toHaveBeenCalled();
  });
});
