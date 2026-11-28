// SPDX-License-Identifier: Apache-2.0
// What POST /folder is sent: a root's folder names its space, a subfolder never does (SPEC §26 "Three spaces").

import { beforeEach, describe, expect, it, vi } from "vitest";

const { post } = vi.hoisted(() => ({ post: vi.fn(async () => ({ folderId: "f", name: "n" })) }));
vi.mock("./api", () => ({ post, get: vi.fn() }));

import { createFolder } from "./folders";

beforeEach(() => post.mockClear());

describe("createFolder", () => {
  it("names the space of a folder made at its root", async () => {
    await createFolder("Layouts", null, "templates");
    expect(post).toHaveBeenLastCalledWith("/folder", { name: "Layouts", parentId: null, space: "templates" });
  });

  it("leaves the space out inside a folder, whose kind the server takes from the parent and would refuse to contradict", async () => {
    await createFolder("Invoices", "layouts", "templates");
    expect(post).toHaveBeenLastCalledWith("/folder", { name: "Invoices", parentId: "layouts" });
    await createFolder("Plans");
    expect(post).toHaveBeenLastCalledWith("/folder", { name: "Plans", parentId: null });
  });
});
