// SPDX-License-Identifier: Apache-2.0
// A guide opens in a tab of its own, says so to somebody who can't see the arrow, and is offered where its question comes up (SPEC §2).

import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { GuideLink } from "./GuideLink";
import { TeamsSection } from "./TeamsSection";
import { ToastProvider } from "./Toast";

vi.mock("../firebase", () => ({ auth: {}, db: {} }));

describe("GuideLink", () => {
  it("opens its section in a new tab, and its name says so", () => {
    render(<GuideLink guide="teams" />);
    const link = screen.getByRole("link", { name: "How teams work, opens in a new tab" });
    expect(link.getAttribute("href")).toBe("/d/docs-sharing#teams");
    expect(link.getAttribute("target")).toBe("_blank");
    expect(link.getAttribute("rel")).toBe("noopener");
  });

  it("is in Account's Teams section, which that page's own tests stub out", () => {
    render(
      <ToastProvider>
        <TeamsSection teams={[]} emailLower="ana@example.com" />
      </ToastProvider>,
    );
    expect(screen.getByRole("link", { name: /^How teams work/ }).getAttribute("href")).toBe("/d/docs-sharing#teams");
  });
});
