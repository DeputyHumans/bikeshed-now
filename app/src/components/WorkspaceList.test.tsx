// SPDX-License-Identifier: Apache-2.0
// A document's row in the list layout: a synced document's file name, quiet after its title, only inside a connected tree (SPEC §13, §27).

import { cleanup, render } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import type { DocMeta } from "../types";

vi.mock("../firebase", () => ({ auth: {}, db: {}, rtdb: null }));
vi.mock("../firestore", () => ({ formatRelative: () => "just now", formatTimestamp: () => "9 Dec 2026, 12:00" }));

import { ToastProvider } from "./Toast";
import { DocRow } from "./WorkspaceList";

function docMeta(overrides: Partial<DocMeta> = {}): DocMeta {
  return {
    docId: "travel",
    title: "Travel",
    slug: "travel",
    ownerUid: "u-me",
    ownerEmail: "me@example.com",
    currentVersion: "v2",
    viewers: [],
    editors: [],
    members: ["me@example.com"],
    createdAt: null as never,
    updatedAt: null as never,
    ...overrides,
  };
}

function row(doc: DocMeta) {
  const { container } = render(
    <MemoryRouter>
      <ToastProvider>
        <DocRow doc={doc} through={null} menu={[]} showCover={false} owner="You" />
      </ToastProvider>
    </MemoryRouter>,
  );
  return container;
}

afterEach(cleanup);

describe("a document's row", () => {
  it("shows a synced document's file name, quiet after its title", () => {
    const container = row(docMeta({ fileName: "travel.md", sync: { root: "hb", conn: "c1", state: "synced", version: "v2" } }));
    const name = container.querySelector(".doc-file-name");
    expect(name?.textContent).toBe("travel.md");
    expect(name?.classList.contains("mono")).toBe(true);
    expect(name?.getAttribute("title")).toBe("travel.md");
    expect(name?.previousElementSibling?.textContent).toBe("Travel");
    expect(name?.closest('[data-col="name"]')).not.toBeNull();
  });

  it("shows no file name outside a connected tree, though one it left keeps its name stored, nor before it has one", () => {
    for (const doc of [
      docMeta({ fileName: "travel.md" }),
      docMeta({ fileName: "travel.md", sync: { root: "hb" } as DocMeta["sync"] }),
      docMeta({ fileName: "travel.md", sync: { root: "", conn: "c1" } }),
      docMeta({ sync: { root: "hb", conn: "c1" } }),
      docMeta({ fileName: "", sync: { root: "hb", conn: "c1" } }),
    ]) {
      const container = row(doc);
      expect(container.querySelector(".doc-file-name")).toBeNull();
      expect(container.textContent).not.toContain("travel.md");
      cleanup();
    }
  });
});
