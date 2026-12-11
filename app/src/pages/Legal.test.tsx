// SPDX-License-Identifier: Apache-2.0
// Anonymous legal routes render their promised documents and navigation with no ambient deployment config (SPEC §21, §23).
import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import { Terms, Privacy } from "./Legal";
vi.mock("../config", () => ({ LEGAL_CONTACT: "" }));
vi.mock("../analytics", () => ({ analyticsConfigured: () => false }));
afterEach(cleanup);
it.each([["Terms of service", Terms], ["Privacy policy", Privacy]] as const)("renders %s for an anonymous reader", (heading, Component) => {
  render(<MemoryRouter><Component /></MemoryRouter>);
  expect(screen.getByRole("heading", { level: 1, name: heading })).toBeTruthy();
  expect(screen.getByText(/^Last updated /)).toBeTruthy();
  expect(Array.from(document.querySelectorAll(".legal__nav a"), (link) => link.textContent)).toEqual(["Back to your documents", "Terms", "Privacy"]);
});
it("says on every deployment, anonymously and with no config, what GitHub sync stores, sends and who sees it", () => {
  render(<MemoryRouter><Privacy /></MemoryRouter>);
  const text = (document.querySelector("main")?.textContent ?? "").replace(/\s+/g, " ");
  for (const sentence of [
    "If this deployment turned on GitHub sync and you connect a folder, it stores your GitHub login and account id for as long as the connection lasts.",
    "A commit to a synced repository names the people behind each change by the name they use here, never by their address:",
    "When a document is changed both here and on GitHub, the pull request Bikeshed opens carries its copy from here, edits saved in a draft and not yet published included. In a public repository they are public, and GitHub keeps them with the pull request after it closes.",
    "When a change comes from GitHub, the GitHub login of whoever pushed, merged or closed it is shown in the document's history to its readers,",
    "Nobody else is given access to them, except the people who can read a GitHub repository that a folder they are in is synced with.",
    "the message saying Bikeshed paused syncing a folder you own",
  ]) expect(text).toContain(sentence);
});
