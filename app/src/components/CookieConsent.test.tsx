// SPDX-License-Identifier: Apache-2.0
// The consent card asks only when there is something to ask, and Allow starts both things it asked about (SPEC §15).

import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ analytics: false, monitoring: false, inits: 0, consents: 0 }));

vi.mock("../analytics", () => ({
  analyticsConfigured: () => state.analytics,
  initAnalytics: () => {
    state.inits += 1;
  },
}));
vi.mock("../monitoring", () => ({
  monitoringConfigured: () => state.monitoring,
  monitoringConsentGranted: () => {
    state.consents += 1;
  },
}));

import { CookieConsent } from "./CookieConsent";

const show = () => render(<MemoryRouter><CookieConsent /></MemoryRouter>);

beforeEach(() => {
  Object.assign(state, { analytics: false, monitoring: false, inits: 0, consents: 0 });
  window.localStorage.clear();
});

describe("CookieConsent", () => {
  it("asks nothing on a deployment with neither analytics nor Sentry", () => {
    const { container } = show();
    expect(container.innerHTML).toBe("");
  });

  it("asks on a deployment with Sentry alone, because replays and timings need a yes", () => {
    state.monitoring = true;
    show();
    expect(screen.getByRole("complementary", { name: "Cookie choices" })).toBeTruthy();
  });

  it("starts analytics and Sentry's recording on Allow", () => {
    state.analytics = true;
    state.monitoring = true;
    show();
    fireEvent.click(screen.getByRole("button", { name: "Allow" }));
    expect(state.inits).toBe(1);
    expect(state.consents).toBe(1);
    expect(window.localStorage.getItem("bshd-consent")).toBe("granted");
  });

  it("starts neither on No thanks", () => {
    state.analytics = true;
    state.monitoring = true;
    show();
    fireEvent.click(screen.getByRole("button", { name: "No thanks" }));
    expect(state.inits).toBe(0);
    expect(state.consents).toBe(0);
  });
});
