// SPDX-License-Identifier: Apache-2.0
// What the sync chip says to a screen reader, what a tap tells everybody, and that it never moves (SPEC §27).

import { fireEvent, render, screen } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { Icon } from "./Icon";
import { SyncChip } from "./SyncChip";

const github = vi.hoisted(() => ({ available: vi.fn(async () => ({ available: true, web: "https://ghe.example.com" })) }));
vi.mock("../github", async (importOriginal) => ({ ...(await importOriginal<typeof import("../github")>()), githubAvailability: github.available }));
vi.mock("../firebase", () => ({ auth: { currentUser: { email: "Ana@Example.com" } } }));
import { ToastProvider } from "./Toast";
import type { ChipWords } from "../workspace/sync";

const WORDS: ChipWords = { kind: "refused", label: "Refused", explanation: "A file looks like it holds a key or token, so none of this document goes to GitHub.", icon: "alert" };

const renderChip = (words = WORDS, onOpen?: () => void) =>
  render(
    <ToastProvider>
      <SyncChip words={words} onOpen={onOpen} />
    </ToastProvider>,
  );

const CONFLICT: ChipWords = {
  kind: "conflict", label: "#12", name: "Changed on both sides, in pull request #12", explanation: "It changed in Bikeshed and on GitHub. Pull request #12 on GitHub has Bikeshed's copy.", icon: "fork",
  pull: { repo: "acme/handbook", number: 12 },
};

/** A tab as window.open gives one, where it was sent. */
function stubTab(allowed = true) {
  const tab = { opener: {} as unknown, closed: false, location: { replace: vi.fn() }, close: vi.fn() };
  const open = vi.spyOn(window, "open").mockReturnValue(allowed ? (tab as unknown as Window) : null);
  return { tab, open };
}

afterEach(() => vi.restoreAllMocks());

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

  it("a conflict's chip that names its pull request opens it on GitHub, in a tab opened in the tap, and says nothing else", async () => {
    const { tab, open } = stubTab();
    renderChip(CONFLICT);
    fireEvent.click(screen.getByRole("button", { name: CONFLICT.name }));
    expect(open).toHaveBeenCalledWith("", "_blank");
    expect(tab.opener, "GitHub's page has no hold on this one").toBeNull();
    await vi.waitFor(() => expect(tab.location.replace).toHaveBeenCalledWith("https://ghe.example.com/acme/handbook/pull/12"));
    expect(github.available).toHaveBeenCalledWith("ana@example.com");
    expect(screen.queryByText(CONFLICT.explanation, { selector: ":not([title])" })).toBeNull();
  });

  it("with no tab allowed, a conflict's chip says its sentence instead; one with no pull request named only says it", async () => {
    stubTab(false);
    renderChip(CONFLICT);
    fireEvent.click(screen.getByRole("button", { name: CONFLICT.name }));
    expect(await screen.findByText(CONFLICT.explanation, { selector: ":not([title])" })).toBeTruthy();
    const { open } = stubTab();
    open.mockClear();
    const { pull: _pull, ...unnamed } = CONFLICT;
    renderChip({ ...unnamed, name: "Changed on both sides, in pull request #13" });
    fireEvent.click(screen.getByRole("button", { name: "Changed on both sides, in pull request #13" }));
    expect(open).not.toHaveBeenCalled();
  });

  it("with onOpen, a tap does that instead of saying its sentence", () => {
    const onOpen = vi.fn();
    renderChip({ kind: "attention", label: "2 need attention", explanation: "2 items in Handbook need attention.", icon: "alert" }, onOpen);
    fireEvent.click(screen.getByRole("button", { name: "2 need attention" }));
    expect(onOpen).toHaveBeenCalledTimes(1);
    expect(screen.queryByText("2 items in Handbook need attention.", { selector: ":not([title])" })).toBeNull();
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
