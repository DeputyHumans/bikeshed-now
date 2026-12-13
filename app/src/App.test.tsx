// SPDX-License-Identifier: Apache-2.0
// Going from one page of the workspace to another keeps the workspace mounted (SPEC §7, §13).

import { act, cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter, useNavigate, type NavigateFunction } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { mounted } = vi.hoisted(() => ({ mounted: vi.fn() }));

vi.mock("./firebase", () => ({ auth: {}, db: {}, rtdb: null }));
vi.mock("./auth", () => ({
  useAuth: () => ({ user: null, gate: "ready", emailLower: "me@example.com", movingTo: null }),
}));
vi.mock("./components/AddressNotice", () => ({ AddressNotice: () => null, signingInLabel: () => "" }));
vi.mock("./pages/DocList", async () => {
  const { useEffect } = await import("react");
  const { useLocation } = await import("react-router-dom");
  return {
    DocList: ({ view }: { view?: string }) => {
      useEffect(() => void mounted(), []);
      return <p data-testid="workspace">{`${view ?? "folder"} ${useLocation().pathname}`}</p>;
    },
  };
});

import { App } from "./App";

let go: NavigateFunction;
function Go() {
  go = useNavigate();
  return null;
}

beforeEach(() => mounted.mockClear());
afterEach(cleanup);

describe("the workspace's routes", () => {
  it("keep one workspace mounted from page to page, so a folder opens without loading every list again", () => {
    render(
      <MemoryRouter initialEntries={["/everything"]}>
        <Go />
        <App />
      </MemoryRouter>,
    );
    expect(mounted).toHaveBeenCalledTimes(1);
    for (const [path, view] of [
      ["/folder/plans", "folder"],
      ["/", "recent"],
      ["/folder/notes", "folder"],
      ["/templates", "templates"],
      ["/designs", "designs"],
      ["/shared", "shared"],
      ["/everything", "everything"],
    ]) {
      act(() => void go(path));
      expect(screen.getByTestId("workspace").textContent).toBe(`${view} ${path}`);
    }
    expect(mounted).toHaveBeenCalledTimes(1);
  });
});
