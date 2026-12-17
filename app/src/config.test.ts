// SPDX-License-Identifier: Apache-2.0
// The build's GitHub sync setting is read as the server reads its flag, so a misspelling never shows the welcome (SPEC §27).

import { describe, expect, it } from "vitest";

import { githubSyncOf } from "./config";

describe("githubSyncOf", () => {
  it("takes superadmins and everyone, trimmed and in any case, as BIKESHED_GITHUB_SYNC is read", () => {
    expect(githubSyncOf("superadmins")).toBe("superadmins");
    expect(githubSyncOf(" Everyone\n")).toBe("everyone");
  });

  it("reads anything else as off: unset, empty, a misspelling, or off itself", () => {
    for (const raw of ["", "off", "on", "true", "1", "everybody", "super admins"]) expect(githubSyncOf(raw), raw).toBe("off");
  });
});
