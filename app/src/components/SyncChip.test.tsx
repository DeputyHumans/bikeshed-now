// SPDX-License-Identifier: Apache-2.0
// What the sync chip says to a screen reader, what a tap tells everybody, and that it never moves (SPEC §27).

import { fireEvent, render, screen } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { Icon } from "./Icon";
import { SyncChip } from "./SyncChip";
import { ToastProvider } from "./Toast";
import type { ChipWords } from "../workspace/sync";

const WORDS: ChipWords = { kind: "refused", label: "Refused", explanation: "A file looks like it holds a password or key, so none of this document goes to GitHub.", icon: "alert" };

const renderChip = (words = WORDS) =>
  render(
    <ToastProvider>
      <SyncChip words={words} />
    </ToastProvider>,
  );

describe("the sync chip", () => {
  it("carries its words in its accessible name and its title, while the label may be hidden", () => {
    renderChip();
    const chip = screen.getByRole("button", { name: "Refused" });
    expect(chip.className).toBe("chip sync-chip");
    expect(chip.getAttribute("data-sync")).toBe("refused");
    expect(chip.getAttribute("title")).toBe(WORDS.explanation);
    expect(chip.querySelector(".chip-label")?.textContent).toBe("Refused");
  });

  it("a conflict's chip shows ⑂ and its number, and says in full what the number is", () => {
    renderChip({ kind: "conflict", label: "#7", name: "Changed on both sides, in pull request #7", explanation: "It changed in Bikeshed and on GitHub. Pull request #7 on GitHub has Bikeshed's copy.", icon: "fork" });
    const chip = screen.getByRole("button", { name: "Changed on both sides, in pull request #7" });
    expect(chip.querySelector(".chip-label")?.textContent).toBe("#7");
    expect(chip.getAttribute("data-sync")).toBe("conflict");
  });

  it("a conflict's chip wears ⑂ in the warning colour, as what needs a person does", () => {
    renderChip({ kind: "conflict", label: "#12", name: "Changed on both sides, in pull request #12", explanation: "It changed in Bikeshed and on GitHub. Pull request #12 on GitHub has Bikeshed's copy.", icon: "fork" });
    const chip = screen.getByRole("button", { name: "Changed on both sides, in pull request #12" });
    expect(chip.querySelector("svg")?.outerHTML).toBe(renderToStaticMarkup(<Icon name="fork" size={12} />));
    const css = readFileSync("src/styles/primitives.css", "utf8");
    const warn = (css.match(/[^{}]*\{[^}]*color: var\(--color-warn\);[^}]*\}/g) ?? []).filter((rule) => rule.includes(".sync-chip"));
    expect(warn.some((rule) => rule.includes('.sync-chip[data-sync="conflict"]'))).toBe(true);
  });

  it("toasts its explanation when tapped", () => {
    renderChip();
    fireEvent.click(screen.getByRole("button", { name: "Refused" }));
    expect(screen.getByText(WORDS.explanation, { selector: ":not([title])" })).toBeTruthy();
  });

  it("has no animation, inline or in any rule of the stylesheet that names it", () => {
    renderChip({ ...WORDS, kind: "syncing", label: "Syncing", icon: "sync" });
    const chip = screen.getByRole("button", { name: "Syncing" });
    const css = readFileSync("src/styles/primitives.css", "utf8");
    expect(chip.getAttribute("style") ?? "").not.toMatch(/animation|transition/);
    const rules = css.match(/[^{}]*\.sync-chip[^{}]*\{[^}]*\}/g) ?? [];
    expect(rules.length).toBeGreaterThan(0);
    for (const rule of rules) expect(rule).not.toMatch(/animation|transition/);
  });
});
