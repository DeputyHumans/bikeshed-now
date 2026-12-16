// SPDX-License-Identifier: Apache-2.0
// Connecting an app from the account page, and telling a connected app from a token (SPEC §19, §23)

import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { Timestamp } from "firebase/firestore";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ToastProvider } from "../components/Toast";
import { revokeToken } from "../tokens";
import type { TokenSummary } from "../types";
import { Account } from "./Account";

/** One user object, as the real provider gives: the page subscribes per user. */
const signedIn = vi.hoisted(() => ({ user: { uid: "u1", displayName: "Ana Lima" }, emailLower: "ana@example.com" }));
vi.mock("../auth", () => ({ useAuth: () => signedIn }));

/** Vitest loads app/.env.local; analytics must not pick up a real id. */
vi.mock("../analytics", () => ({ setAnalyticsOptOut: async () => {} }));

const store = vi.hoisted(() => ({ tokens: [] as unknown[] }));

/** No Firestore: the subscriptions answer once, from the store above. */
vi.mock("../firestore", () => ({
  watchUser: (_uid: string, cb: (r: null) => void) => {
    cb(null);
    return () => {};
  },
  watchMyTokens: (_uid: string, cb: (t: unknown[]) => void) => {
    cb(store.tokens);
    return () => {};
  },
  listMyTeams: (_email: string, cb: (t: unknown[]) => void) => {
    cb([]);
    return () => {};
  },
  saveUserProfile: async () => {},
  formatRelative: (ts: unknown) => (ts ? "2d ago" : "never"),
}));

vi.mock("../tokens", () => ({
  createToken: vi.fn(),
  revokeToken: vi.fn(async () => ({ revoked: true })),
  isUnused: (t: { lastUsedAt?: unknown; revokedAt?: unknown }) => !t.lastUsedAt && !t.revokedAt,
}));

vi.mock("../components/TeamsSection", () => ({ TeamsSection: () => null }));

/** What the name field saves, standing in for profiles.ts and its two Firestore calls. */
const chooseName = vi.hoisted(() => vi.fn(async (_uid: string, _email: string, typed: string, provider: string | null) => typed.trim() || provider));
vi.mock("../profiles", () => ({ chooseName }));

const when = Timestamp.fromMillis(1_700_000_000_000);

const PAT: TokenSummary = {
  tokenId: "tok-pat",
  name: "laptop CLI",
  channel: "cli",
  createdAt: when,
  lastUsedAt: when,
  revokedAt: null,
};

const APP: TokenSummary = {
  tokenId: "tok-oauth",
  name: "Claude",
  channel: "mcp",
  createdAt: when,
  lastUsedAt: when,
  revokedAt: null,
  kind: "oauth",
  clientHost: "claude.ai",
  clientVerified: true,
  registration: "cimd",
};

const INDEX = {
  plugin: "skills/bikeshed-plugin.zip",
  skills: [
    {
      name: "bs-comment",
      description: "Reading review comments.",
      path: "skills/bs-comment/SKILL.md",
      archive: "skills/bs-comment.zip",
    },
    {
      name: "bs-publish",
      description: "Publishing a write-up.",
      path: "skills/bs-publish/SKILL.md",
      archive: "skills/bs-publish.zip",
    },
    // A shape the page must not turn into a link.
    { name: "odd", description: "x", path: "skills/odd/SKILL.md", archive: "javascript:alert(1)" },
  ],
};

let skillsResponse: () => Promise<Response>;

beforeEach(() => {
  store.tokens = [PAT, APP];
  vi.mocked(revokeToken).mockClear();
  skillsResponse = async () =>
    new Response(JSON.stringify(INDEX), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL) =>
      String(input) === "/skills/index.json" ? skillsResponse() : new Response("", { status: 404 }),
    ),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function renderAccount() {
  return render(
    <MemoryRouter>
      <ToastProvider>
        <Account />
      </ToastProvider>
    </MemoryRouter>,
  );
}

/** The token row whose name is exactly `name`. */
const row = (name: string) => {
  const rows = [...document.querySelectorAll<HTMLElement>(".token-row")];
  const found = rows.find((r) => r.querySelector("strong")?.textContent === name);
  if (!found) throw new Error(`no row named ${name}`);
  return found;
};

describe("connect an app", () => {
  it("links to the steps for each app", () => {
    renderAccount();
    expect(screen.getByRole("link", { name: /^Steps for each app/ }).getAttribute("href")).toBe("/d/docs-agents#connect");
  });

  it("gives the address at the live origin", () => {
    renderAccount();
    // jsdom's origin, read the same way the page reads it. A literal host here
    // would be asserting against ambient config.
    const url = `${window.location.origin}/mcp`;
    expect(screen.getByText(url, { selector: ".connect-url .token-value" })).toBeDefined();
    expect(screen.getByText(`claude mcp add --transport http bikeshed ${url}`)).toBeDefined();
  });

  it("copies the address", () => {
    const writeText = vi.fn();
    Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
    renderAccount();
    const box = document.querySelector<HTMLElement>(".connect-url");
    fireEvent.click(within(box as HTMLElement).getByRole("button", { name: /Copy/ }));
    expect(writeText).toHaveBeenCalledWith(`${window.location.origin}/mcp`);
  });

  const downloads = () =>
    screen
      .getAllByRole("link")
      .filter((a) => a.hasAttribute("download"))
      .map((a) => a.getAttribute("href"));

  it("leads with the one plugin, then offers each skill's zip, and nothing else", async () => {
    renderAccount();
    await screen.findByRole("heading", { name: "Skills for your agent" });
    expect(downloads()).toEqual([
      "/skills/bikeshed-plugin.zip",
      "/skills/bs-comment.zip",
      "/skills/bs-publish.zip",
    ]);
  });

  it("says where the plugin goes, and to take the single skills out first", async () => {
    renderAccount();
    await screen.findByRole("heading", { name: "Skills for your agent" });
    const block = screen.getByRole("heading", { name: "Skills for your agent" }).parentElement!;
    expect(block.textContent).toContain("Customize > Plugins > Add > Upload plugin");
    expect(block.textContent).toMatch(/remove them first/i);
  });

  it("keeps the single zips for the plan without plugins, and out of the way", async () => {
    renderAccount();
    await screen.findByRole("heading", { name: "Skills for your agent" });
    const single = screen.getByRole("link", { name: "bs-comment" });
    expect(single.closest("details")?.querySelector("summary")?.textContent).toMatch(/free plan/i);
    expect(screen.getByRole("link", { name: /Download the Bikeshed plugin/ }).closest("details")).toBeNull();
  });

  /** The skills block once it has loaded. */
  const skillsBlock = async () =>
    (await screen.findByRole("heading", { name: "Skills for your agent" })).parentElement!;

  /** Render as if this page were served from `href`, the way a deployment is. */
  const renderAt = (href: string) => {
    vi.stubGlobal("location", new URL(href));
    renderAccount();
  };

  it("says the plugin is instructions only, and that an upload does not update itself", async () => {
    renderAccount();
    const { textContent } = await skillsBlock();
    expect(textContent).toMatch(/instructions only/i);
    expect(textContent).toMatch(/connect the app above/i);
    expect(textContent).toMatch(/doesn't update itself/i);
  });

  it("gives the other apps a command naming this deployment", async () => {
    // With no --origin the CLI falls back to the last sign-in, then bikeshed.now,
    // so a self-hosted deployment's reader would install somebody else's skills.
    renderAt("https://docs.example.com/account");
    const { textContent } = await skillsBlock();
    for (const dir of [".claude/skills", ".agents/skills"]) {
      expect(textContent).toContain(`npx -y bikeshed-now skills install ${dir} --origin https://docs.example.com`);
    }
  });

  it("offers the marketplace on bikeshed.now, for Claude's apps and Claude Code", async () => {
    renderAt("https://bikeshed.now/account");
    const { textContent } = await skillsBlock();
    expect(textContent).toContain("Customize > Plugins > Add > Add marketplace");
    expect(textContent).toContain("claude plugin marketplace add DeputyHumans/bikeshed-now");
    expect(textContent).toContain("claude plugin install bikeshed@bikeshed");
  });

  it.each(["https://docs.example.com", "https://bikeshed.now.example.com", "http://bikeshed.now"])(
    "keeps the marketplace from %s, because its skills name another address",
    async (origin) => {
      // Adding it there hands that person skills naming bikeshed.now, and the CLI
      // sends its stored token to whichever address is set.
      renderAt(`${origin}/account`);
      const { textContent } = await skillsBlock();
      expect(textContent).not.toMatch(/marketplace/i);
      expect(textContent).not.toContain("DeputyHumans");
    },
  );

  it("still gives the commands when a deployment has no plugin yet", async () => {
    skillsResponse = async () =>
      new Response(JSON.stringify({ skills: INDEX.skills }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    renderAccount();
    const { textContent } = await skillsBlock();
    expect(textContent).toContain(`skills install .claude/skills --origin ${window.location.origin}`);
    expect(textContent).not.toMatch(/Upload plugin/);
  });

  it("offers no plugin link when the index's path is not one of ours", async () => {
    skillsResponse = async () =>
      new Response(JSON.stringify({ ...INDEX, plugin: "javascript:alert(1)" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    renderAccount();
    await screen.findByRole("heading", { name: "Skills for your agent" });
    expect(downloads()).toEqual(["/skills/bs-comment.zip", "/skills/bs-publish.zip"]);
  });

  it("still offers the single zips when a deployment has no plugin yet", async () => {
    // A deployment built before the plugin existed serves an index without it.
    skillsResponse = async () =>
      new Response(JSON.stringify({ skills: INDEX.skills }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    renderAccount();
    await screen.findByRole("heading", { name: "Skills for your agent" });
    expect(downloads()).toEqual(["/skills/bs-comment.zip", "/skills/bs-publish.zip"]);
  });

  it("hides the skills when the index cannot be read", async () => {
    // A deployment without the zips answers a missing path with the SPA's HTML.
    skillsResponse = async () => new Response("<!doctype html>", { status: 200 });
    renderAccount();
    await waitFor(() => expect(fetch).toHaveBeenCalledWith("/skills/index.json"));
    // Let the failed parse settle before asserting on what it left behind.
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(screen.queryByRole("heading", { name: "Skills for your agent" })).toBeNull();
  });
});

describe("the access token list", () => {
  it("shows a connected app by where it lives, and a token by its channel", () => {
    renderAccount();
    const app = row("Claude");
    const pat = row("laptop CLI");

    expect(app.dataset.kind).toBe("app");
    expect(app.textContent).toContain("claude.ai");
    expect(app.textContent).toContain("connected 2d ago");
    expect(app.textContent).not.toContain("mcp ·");

    expect(pat.dataset.kind).toBe("token");
    expect(pat.textContent).toContain("cli · created 2d ago");
    expect(pat.textContent).not.toContain("connected");
  });

  it("quotes the name of an app whose host was not checked", () => {
    store.tokens = [{ ...APP, name: "Totally Claude", clientVerified: false, registration: "dcr" }];
    renderAccount();
    expect(screen.getByText("Totally Claude").tagName).toBe("Q");
  });

  it("says when an organisation connected the app, and what revoking it means (ADR 0026)", () => {
    store.tokens = [{ ...APP, managedBy: "identity.example" }];
    renderAccount();
    const app = row("Claude");
    expect(app.textContent).toContain("connected by your organisation 2d ago");
    expect(within(app).getByRole("button", { name: "Revoke" }).title).toMatch(/organisation won't be able to connect this or any other app/);
  });

  it("says a revoked organisation connection stays revoked, and leaves an ordinary one plain", () => {
    store.tokens = [
      { ...APP, managedBy: "identity.example", revokedAt: when },
      { ...APP, tokenId: "tok-own", name: "My Claude", revokedAt: when },
    ];
    renderAccount();
    expect(row("Claude").textContent).toContain("revoked · your organisation can't connect apps for you again");
    expect(row("My Claude").textContent).not.toContain("organisation");
  });

  it("revokes a connected app by its token id", async () => {
    renderAccount();
    fireEvent.click(within(row("Claude")).getByRole("button", { name: "Revoke" }));
    await waitFor(() => expect(revokeToken).toHaveBeenCalledTimes(1));
    expect(revokeToken).toHaveBeenCalledWith("tok-oauth");
  });
});

describe("your name", () => {
  beforeEach(() => {
    chooseName.mockClear();
  });

  it("starts as the short form of your sign-in name, and says how others see it", () => {
    renderAccount();
    const field = screen.getByRole("textbox", { name: "Your name" }) as HTMLInputElement;
    expect(field.value).toBe("Ana L");
    expect(screen.getByText(/People who read the same documents see you as/).textContent).toContain("Ana L");
    // Nothing typed, nothing to save.
    expect((screen.getByRole("button", { name: "Save" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("saves what you type, and shows its short form before you do", async () => {
    renderAccount();
    const field = screen.getByRole("textbox", { name: "Your name" });
    fireEvent.change(field, { target: { value: "Annie Lima-Ross" } });
    expect(screen.getByText(/People who read the same documents see you as/).textContent).toContain("Annie L");
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Save" })));
    expect(chooseName).toHaveBeenCalledWith("u1", "ana@example.com", "Annie Lima-Ross", "Ana Lima");
  });

  it("emptied, says it goes back to the sign-in name, and saves the empty choice", async () => {
    renderAccount();
    fireEvent.change(screen.getByRole("textbox", { name: "Your name" }), { target: { value: "" } });
    expect(screen.getByText(/People who read the same documents see you as/).textContent).toContain("Ana L");
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Save" })));
    expect(chooseName).toHaveBeenCalledWith("u1", "ana@example.com", "", "Ana Lima");
  });
});
