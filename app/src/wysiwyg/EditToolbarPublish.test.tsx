// SPDX-License-Identifier: Apache-2.0
// A copy's first publish says Publish, and who will be able to read it; every other is a new version (SPEC §26).

import { render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { EditToolbar } from "./EditToolbar";

const props = { doc: null, format: "html" as const, saveState: "saved" as const, onCommit: () => {}, onExit: () => {} };

it("says Publish on a copy's first publish, and who will read it", () => {
  render(<EditToolbar {...props} firstPublish="Publish: the members of Invoices will be able to read it" />);
  const button = screen.getByRole("button", { name: "Publish" });
  expect(button.title).toBe("Publish: the members of Invoices will be able to read it");
  expect(screen.queryByRole("button", { name: "Save as new version" })).toBeNull();
});

it("keeps saying why it cannot publish, when it cannot", () => {
  render(<EditToolbar {...props} firstPublish="Publish: only you will be able to read it" commitDisabled commitDisabledReason="Resolve the open comments first." />);
  expect(screen.getByRole("button", { name: "Publish" }).title).toBe("Resolve the open comments first.");
});

it("saves a new version of anything already published", () => {
  render(<EditToolbar {...props} />);
  expect(screen.getByRole("button", { name: "Save as new version" })).toBeTruthy();
});
