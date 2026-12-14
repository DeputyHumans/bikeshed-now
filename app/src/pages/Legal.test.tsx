// SPDX-License-Identifier: Apache-2.0
// Anonymous legal routes render their promised documents and navigation with no ambient deployment config (SPEC §21, §23).
import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import { Terms, Privacy } from "./Legal";
vi.mock("../config", () => ({ LEGAL_CONTACT: "" }));
const configured = vi.hoisted(() => ({ monitoring: false }));
vi.mock("../analytics", () => ({ analyticsConfigured: () => false }));
vi.mock("../monitoring", () => ({ monitoringConfigured: () => configured.monitoring }));
afterEach(() => {
  cleanup();
  configured.monitoring = false;
});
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
    "If this deployment turned on GitHub sync, a folder synced with a repository sends GitHub the published documents in it, each under its file name, in directories named after its folders.",
    "GitHub stores them, and anyone who can read the repository can read them.",
    "If this deployment turned on GitHub sync and you connect a folder, it stores your GitHub login and account id for as long as the connection lasts, and asks that login to review each pull request it opens for a conflict there,",
    "Your GitHub token is used only to learn your login and list the repositories the App is installed on that you can push to, and is never stored.",
    "A commit to a synced repository names the people behind each change by the name they use here, never by their address:",
    "When a document is changed both here and on GitHub, the pull request Bikeshed opens carries its copy from here, edits saved in a draft and not yet published included. In a public repository they are public, and GitHub keeps them with the pull request after it closes.",
    "A change that comes from GitHub is made here as the synced folder's owner, and the GitHub login of whoever pushed, merged or closed it is kept with the change and with the folder's connection to GitHub, including the logins of people with no account here.",
    "Nobody else is given access to them, except that, if this deployment turned on GitHub sync, a document in a folder synced with a GitHub repository can be read by anyone who can read that repository.",
    "Email you ask for, such as a verification code or the code confirming a permanent deletion, still sends, as do invitations and, if this deployment turned on GitHub sync, the message saying Bikeshed paused syncing a folder you own.",
  ]) expect(text).toContain(sentence);
});

it("names Sentry and what it receives, and offers the device's choice where only error reports are configured", () => {
  render(<MemoryRouter><Privacy /></MemoryRouter>);
  const sentry = screen.getByText("Sentry").closest("li")!;
  expect(sentry.textContent).toMatch(/without asking/);
  expect(sentry.textContent).toMatch(/Replays and page timings reach it only if you allowed/);
  expect(screen.getByText(/has not configured analytics/)).toBeTruthy();
  cleanup();
  configured.monitoring = true;
  window.localStorage.setItem("bshd-consent", "granted");
  render(<MemoryRouter><Privacy /></MemoryRouter>);
  expect(screen.getByRole("button", { name: "Withdraw it" })).toBeTruthy();
  window.localStorage.clear();
});
