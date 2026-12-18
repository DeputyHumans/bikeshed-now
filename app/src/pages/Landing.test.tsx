// SPDX-License-Identifier: Apache-2.0
// Only a signed-out visitor gets the landing page, and only at / (SPEC §7).

import { readFileSync } from "node:fs";
import { join } from "node:path";

import { act, render, screen, fireEvent, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { App } from "../App";
import { agentInstructions } from "../agent/handoff";
import { ToastProvider } from "../components/Toast";
import { Landing } from "./Landing";
import { coverUrl } from "../thumbs";
import type { AuthGate } from "../auth";
import appPackage from "../../package.json";
// Every hand-off button reads one agent choice; here, a stand-in for the account's (ADR 0050).
vi.mock("../agent/choice", () => import("../agent/choiceStub"));

/**
 * The gate is the subject, so it is the thing driven directly. `vi.hoisted` is
 * required because vi.mock's factory runs above every other statement in the
 * file, and a plain const would still be in the temporal dead zone.
 */
const auth = vi.hoisted(() => ({ gate: "loading" as AuthGate, user: null as { uid: string } | null }));
const layout = vi.hoisted(() => ({ singleColumn: false, mediaBase: "", githubSync: "off" as "off" | "superadmins" | "everyone" }));

vi.mock("../hooks/useMediaQuery", async (importOriginal) => ({
  ...await importOriginal<typeof import("../hooks/useMediaQuery")>(),
  useIsSingleColumn: () => layout.singleColumn,
}));

vi.mock("../config", async (importOriginal) => ({
  ...await importOriginal<typeof import("../config")>(),
  get LANDING_MEDIA_BASE_URL() { return layout.mediaBase; },
  get GITHUB_SYNC() { return layout.githubSync; },
}));

vi.mock("../auth", () => ({
  useAuth: () => ({
    gate: auth.gate,
    user: auth.user,
    emailLower: "",
    signOut: vi.fn(),
  }),
}));

/**
 * Vitest loads app/.env.local, so analytics would otherwise pick up whatever
 * measurement id happens to be configured and log from a unit test. Stub the
 * module rather than assert around the ambient value.
 */
// Account preference restoration has its own sequence tests; routing stays hermetic.
vi.mock("../accountPreferences", () => ({ useAccountPreferences: () => true }));

vi.mock("../analytics", () => ({
  initAnalytics: () => {},
  logPageView: () => {},
  // False keeps the consent banner out of the tree: it only appears where
  // analytics is configured, and it is not the subject here.
  analyticsConfigured: () => false,
}));

/**
 * The routed destinations are reduced to markers on purpose. What changed is
 * WHICH of them a gate selects; their contents are covered by their own tests,
 * and rendering DocList for real would open Firestore subscriptions.
 */
vi.mock("./DocList", () => ({ DocList: () => <p>WORKSPACE</p> }));
vi.mock("./SignUp", () => ({ SignUp: () => <p>SIGN-IN SCREEN</p> }));
vi.mock("./SharedFolder", () => ({ SharedFolder: () => <p>SHARED FOLDER</p> }));

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <ToastProvider>
        <App />
      </ToastProvider>
    </MemoryRouter>,
  );
}

const hero = () =>
  screen.queryByRole("heading", { name: /Everyone has an opinion/i });

beforeEach(() => {
  auth.gate = "loading";
  auth.user = null;
  layout.singleColumn = false;
  layout.mediaBase = "";
  layout.githubSync = "off";
});

it("moves one agent card around the same video without losing its position across desktop, mobile, and desktop", () => {
  layout.mediaBase = "https://storage.googleapis.com/demo-bikeshed-media/landing/v1";
  const page = () => <MemoryRouter><ToastProvider><Landing /></ToastProvider></MemoryRouter>;
  const { container, rerender } = render(page());
  const video = container.querySelector("video")!;
  video.currentTime = 27;

  for (const singleColumn of [false, true, false]) {
    layout.singleColumn = singleColumn;
    rerender(page());
    expect(container.querySelector("video")).toBe(video);
    expect(video.currentTime).toBe(27);
    const cards = screen.getAllByRole("complementary", { name: "Put your agent to work" });
    expect(cards).toHaveLength(1);
    const card = cards[0];
    expect(hero()!.closest("section")!.contains(card)).toBe(!singleColumn);
    expect(Boolean(card.compareDocumentPosition(video) & Node.DOCUMENT_POSITION_FOLLOWING)).toBe(!singleColumn);
  }
});

describe("who gets the landing page", () => {
  it("shows it to a signed-out visitor at /", () => {
    auth.gate = "signed_out";
    renderAt("/");
    expect(hero()).not.toBeNull();
    expect(screen.queryByText("SIGN-IN SCREEN")).toBeNull();
  });

  it("shows the workspace, not the landing page, once the gate is ready", () => {
    auth.gate = "ready";
    renderAt("/");
    expect(screen.getByText("WORKSPACE")).toBeDefined();
    expect(hero()).toBeNull();
  });

  /**
   * The regression that matters most.
   *
   * These three are signed-in-but-not-admitted: somebody mid-flow, waiting on a
   * verification code or reading why their address was refused. Marketing in
   * place of the form they need would strand them, and `not_allowed` carries a
   * message the deployment wrote for them.
   */
  it.each<AuthGate>(["needs_email", "needs_verification", "not_allowed"])(
    "sends %s to the sign-in screen at /, never the landing page",
    (gate) => {
      auth.gate = gate;
      renderAt("/");
      expect(screen.getByText("SIGN-IN SCREEN")).toBeDefined();
      expect(hero()).toBeNull();
    },
  );

  /** The landing page is opted into by `/` alone, not by being signed out. */
  it("sends a signed-out visitor at /account to the sign-in screen", () => {
    auth.gate = "signed_out";
    renderAt("/account");
    expect(screen.getByText("SIGN-IN SCREEN")).toBeDefined();
    expect(hero()).toBeNull();
  });

  /** The signed-out answer: the public platform folders and what they hold, naming nobody (SPEC §26). */
  const PUBLIC_LISTING = {
    builtIn: [
      { id: "template-cv", title: "CV", kind: "template", description: null, folder: "Built in ▸ Career", folderId: "career", mine: false, updatedAt: null },
      { id: "editorial", title: "Editorial", kind: "design", description: null, folder: "Built in ▸ Calm", folderId: "calm", mine: false, updatedAt: null },
    ],
    folders: [
      { folderId: "t-root", name: "Built in", parentId: null, kind: "template", ancestors: [], platform: true },
      { folderId: "career", name: "Career", parentId: "t-root", kind: "template", ancestors: ["t-root"] },
      { folderId: "d-root", name: "Built in", parentId: null, kind: "design", ancestors: [], platform: true },
      { folderId: "calm", name: "Calm", parentId: "d-root", kind: "design", ancestors: ["d-root"] },
    ],
    maintains: false,
  };
  const answerListing = (listing: unknown = PUBLIC_LISTING) =>
    vi.stubGlobal(
      "fetch",
      vi.fn(async (_url: string, init?: RequestInit) => {
        expect(init?.method ?? "GET").toBe("GET");
        return new Response(JSON.stringify(listing), { status: 200 });
      }),
    );

  /** A folder's link opens what it reaches without an account (SPEC §17). */
  it("shows a signed-out visitor at /templates the gallery of what Built in holds, and a member their workspace", async () => {
    answerListing();
    try {
      auth.gate = "signed_out";
      const { unmount } = renderAt("/templates");
      await act(async () => {});
      expect(screen.getByRole("heading", { level: 1, name: "Templates" })).toBeTruthy();
      expect(screen.queryByText("SIGN-IN SCREEN")).toBeNull();
      // Its Built in folders as chips with their counts, not a folder to open first.
      expect(within(screen.getByRole("navigation", { name: "Folders" })).getAllByRole("button").map((b) => b.textContent)).toEqual(["All 1", "Career 1"]);
      const cv = screen.getByRole("link", { name: "CV" }).closest("article") as HTMLElement;
      expect(within(cv).getByRole("link", { name: "Preview" }).getAttribute("href")).toBe("/d/template-cv");
      expect(within(cv).getByRole("button", { name: "Use CV with your agent" })).toBeTruthy();
      unmount();

      auth.gate = "ready";
      auth.user = { uid: "u1" };
      renderAt("/templates");
      expect(screen.getByText("WORKSPACE")).toBeTruthy();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("shows a signed-out visitor at /designs the public design systems the same way", async () => {
    answerListing();
    try {
      auth.gate = "signed_out";
      renderAt("/designs");
      await act(async () => {});
      expect(screen.getByRole("heading", { level: 1, name: "Design systems" })).toBeTruthy();
      expect(screen.queryByText("SIGN-IN SCREEN")).toBeNull();
      expect(within(screen.getByRole("navigation", { name: "Folders" })).getAllByRole("button").map((b) => b.textContent)).toEqual(["All 1", "Calm 1"]);
      expect(screen.getByRole("link", { name: "Editorial" }).getAttribute("href")).toBe("/d/editorial");
      expect(screen.getByRole("link", { name: "Templates" }).getAttribute("href")).toBe("/templates");
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("hands a signed-out visitor at /folder/f1 to the shared-folder page once the platform folders say it is none of theirs", async () => {
    answerListing();
    try {
      auth.gate = "signed_out";
      renderAt("/folder/f1?k=key");
      expect(screen.queryByText("SHARED FOLDER")).toBeNull();
      await act(async () => {});
      expect(screen.getByText("SHARED FOLDER")).toBeDefined();
      expect(screen.queryByText("SIGN-IN SCREEN")).toBeNull();
      expect(hero()).toBeNull();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("shows the spinner, not the landing page, while the gate is loading", () => {
    auth.gate = "loading";
    renderAt("/");
    expect(hero()).toBeNull();
    expect(screen.queryByText("SIGN-IN SCREEN")).toBeNull();
  });
});

/**
 * Checking each gate in isolation is what let the consent bug through: every
 * state passed alone, and the only sequence a real visitor performs was never
 * run. A visitor does not arrive in a state, they TRANSITION through them, so
 * these drive the change inside one mount.
 */
describe("the sequences a real visitor performs", () => {
  it("loading -> signed_out -> ready swaps the landing page for the workspace", () => {
    auth.gate = "loading";
    const { rerender } = renderAt("/");
    expect(hero()).toBeNull();

    auth.gate = "signed_out";
    rerender(
      <MemoryRouter initialEntries={["/"]}>
        <ToastProvider>
          <App />
        </ToastProvider>
      </MemoryRouter>,
    );
    expect(hero()).not.toBeNull();

    auth.gate = "ready";
    rerender(
      <MemoryRouter initialEntries={["/"]}>
        <ToastProvider>
          <App />
        </ToastProvider>
      </MemoryRouter>,
    );
    expect(screen.getByText("WORKSPACE")).toBeDefined();
    expect(hero()).toBeNull();
  });

  it("signed_out -> needs_verification replaces the landing page with the form", () => {
    auth.gate = "signed_out";
    const { rerender } = renderAt("/");
    expect(hero()).not.toBeNull();

    auth.gate = "needs_verification";
    rerender(
      <MemoryRouter initialEntries={["/"]}>
        <ToastProvider>
          <App />
        </ToastProvider>
      </MemoryRouter>,
    );
    expect(screen.getByText("SIGN-IN SCREEN")).toBeDefined();
    expect(hero()).toBeNull();
  });
});

/**
 * A router <Link> renders the same `href="/docs"` as a plain anchor, so the
 * attribute proves nothing. What differs is the click: a Link cancels it and
 * navigates inside the app, where /docs meets the catch-all route and lands on
 * /. Only a click the page lets through reaches Hosting's redirect to the
 * guide. A listener on window runs after React's, so it sees that decision,
 * then cancels the click itself because jsdom cannot navigate.
 */
function letsThrough(link: HTMLElement): boolean {
  let through = false;
  const look = (e: Event) => {
    through = !e.defaultPrevented;
    e.preventDefault();
  };
  window.addEventListener("click", look);
  try {
    fireEvent.click(link);
  } finally {
    window.removeEventListener("click", look);
  }
  return through;
}

describe("the GitHub section", () => {
  it("is on the landing page only where GitHub sync is open to everyone, and links its guide", () => {
    auth.gate = "signed_out";
    for (const [sync, shown] of [["off", false], ["superadmins", false], ["everyone", true]] as const) {
      layout.githubSync = sync;
      const view = renderAt("/");
      expect(hero(), sync).not.toBeNull();
      expect(screen.queryByRole("heading", { name: "Keep it in step with GitHub" }) !== null, sync).toBe(shown);
      expect(screen.queryByRole("link", { name: "How GitHub sync works" })?.getAttribute("href"), sync).toBe(shown ? "/d/docs-github" : undefined);
      view.unmount();
    }
  });
});

describe("the Docs link", () => {
  it("is in the header and the landing footer for a signed-out visitor", () => {
    auth.gate = "signed_out";
    renderAt("/");
    const links = screen.getAllByRole("link", { name: "Docs" });
    expect(links).toHaveLength(2);
    expect(links[0].closest("header")).not.toBeNull();
    expect(links[1].closest("footer")).not.toBeNull();
    for (const link of links) {
      expect(link.getAttribute("href")).toBe("/docs");
      expect(letsThrough(link)).toBe(true);
    }
  });

  it("stays in the header once signed in, where there is no landing page", () => {
    auth.gate = "ready";
    auth.user = { uid: "u1" };
    renderAt("/");
    expect(screen.getByText("WORKSPACE")).toBeDefined();
    const links = screen.getAllByRole("link", { name: "Docs" });
    expect(links).toHaveLength(1);
    expect(links[0].closest("header")).not.toBeNull();
    expect(links[0].getAttribute("href")).toBe("/docs");
    expect(letsThrough(links[0])).toBe(true);
  });
});

describe("the agent instructions", () => {
  it("links to the guide at the live origin", () => {
    auth.gate = "signed_out";
    renderAt("/");
    // Asserted by suffix. jsdom supplies its own origin, and pinning a literal
    // one here would be asserting against ambient config.
    const link = screen.getByRole("link", { name: /llms\.txt$/ });
    expect(link.getAttribute("href")).toBe("/llms.txt");
  });

  it("copies the instructions, which name the guide", async () => {
    const writeText = vi.fn();
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });

    auth.gate = "signed_out";
    renderAt("/");
    fireEvent.click(screen.getByRole("button", { name: "Copy instructions" }));

    expect(writeText).toHaveBeenCalledTimes(1);
    const copied = writeText.mock.calls[0][0] as string;
    expect(copied).toBe(agentInstructions(window.location.origin));
    expect(copied).toContain("/llms.txt");
    // The paste is the only always-on instruction a person gives their agent, so
    // it has to carry the two things the guide cannot make happen by itself:
    // installing the skills, and not publishing somewhere else instead.
    expect(copied).toContain("install the skills");
    expect(copied).toContain("built-in artifact tool");
    expect(await screen.findByText("Instructions copied")).toBeDefined();
  });

  it("copies the address alone from the glyph, not the whole instructions", () => {
    const writeText = vi.fn();
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });

    auth.gate = "signed_out";
    renderAt("/");
    fireEvent.click(screen.getByRole("button", { name: /copy the address/i }));

    const copied = writeText.mock.calls[0][0] as string;
    expect(copied).toMatch(/\/llms\.txt$/);
    // The distinction between the two buttons is the point of having both.
    expect(copied).not.toContain("Publish to Bikeshed");
    expect(screen.getByText("Address copied")).toBeDefined();
  });

  it("builds every reference from the origin it is given", () => {
    const text = agentInstructions("https://example.test");
    expect(text).toContain("https://example.test/llms.txt");
    expect(text).toContain("https://example.test/mcp");
    // The CLI defaults to another deployment, so the login names this one.
    expect(text).toContain("bikeshed-now login --origin https://example.test");
    expect(text).not.toContain("bikeshed.now");
  });

  /**
   * An agent told to ask for a token asks for one, and a person pastes a
   * credential into a chat. Connecting by address needs neither (SPEC §23).
   */
  it("asks for a connector or a browser login, never a minted token", () => {
    const text = agentInstructions("https://example.test");
    expect(text).toContain("as a connector");
    expect(text).not.toMatch(/mint/i);
    expect(text).not.toMatch(/access token/i);
  });

  it("says what to do with Bikeshed, then how to connect, and carries no rule: the channel it connects through delivers it (ADR 0056)", () => {
    const text = agentInstructions("https://example.test");
    expect(text.split("\n")[0]).toBe("Publish my write-ups for other people to Bikeshed at https://example.test, and answer the comments they leave.");
    expect(text).toContain("watch each one for comments until I tell you to stop");
    expect(text).not.toContain("AGENTS.md comes first");
  });
});

describe("Start from a template", () => {
  const builtIn = (title: string, id = `template-${title.toLowerCase().replace(/\s+/g, "-")}`) => ({
    id,
    title,
    kind: "template",
    description: `${title}, described`,
    folder: "Somewhere",
    owner: "op@example.com",
    updatedAt: null,
  });
  const answer = (items: unknown[]) =>
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ builtIn: items }), { status: 200 })));
  const row = () => screen.queryByRole("region", { name: "Start from a template" });

  function Where() {
    const at = useLocation();
    return <output data-testid="where">{at.pathname + at.search}</output>;
  }
  const mountLanding = () =>
    render(
      <MemoryRouter>
        <ToastProvider>
          <Routes>
            <Route path="*" element={<Where />} />
          </Routes>
          <Landing />
        </ToastProvider>
      </MemoryRouter>,
    );

  afterEach(() => vi.unstubAllGlobals());

  it("keeps its room while the list is on its way", () => {
    vi.stubGlobal("fetch", vi.fn(() => new Promise(() => {})));
    mountLanding();
    expect(row()?.getAttribute("aria-busy")).toBe("true");
  });

  it("is not there at all, and says nothing, when the deployment has no built-ins", async () => {
    answer([]);
    mountLanding();
    await act(async () => {});
    expect(row()).toBeNull();
    expect(screen.queryByText(/didn.t work|could not|error/i)).toBeNull();
  });

  it("offers the four, in its order, each to make here through sign-up or to send to an agent", async () => {
    answer([builtIn("Agent work report"), builtIn("CV"), builtIn("Pitch deck"), builtIn("Invoice"), builtIn("Client proposal")]);
    mountLanding();
    await act(async () => {});
    const section = row()!;
    expect(Array.from(section.querySelectorAll(".doc-card-title")).map((e) => e.textContent)).toEqual([
      "Invoice",
      "Client proposal",
      "Pitch deck",
      "Agent work report",
    ]);
    expect(within(section).getAllByRole("button", { name: "Make it here" })).toHaveLength(4);
    expect(within(section).getByRole("button", { name: "Send Invoice to your agent" })).toBeTruthy();
    expect(within(section).getByRole("link", { name: "See all templates" }).getAttribute("href")).toBe("/templates");
    fireEvent.click(within(section).getAllByRole("button", { name: "Make it here" })[0]);
    expect(screen.getByTestId("where").textContent).toBe(`/signup?next=${encodeURIComponent("/templates?use=template-invoice")}`);
  });

  it("picks the four by their catalogue ids, so a rename in its folder keeps one and a namesake is not taken", async () => {
    answer([
      builtIn("Bill a client", "template-invoice"),
      builtIn("Invoice", "someone-elses-invoice"),
      builtIn("Pitch deck"),
      builtIn("Client proposal"),
      builtIn("Agent work report"),
    ]);
    mountLanding();
    await act(async () => {});
    expect(Array.from(row()!.querySelectorAll(".doc-card-title")).map((e) => e.textContent)).toEqual([
      "Bill a client",
      "Client proposal",
      "Pitch deck",
      "Agent work report",
    ]);
  });
});

describe("the landing entry points", () => {
  it.each([0, 1])("Get started link %i reaches the sign-in flow", (index) => {
    auth.gate = "signed_out";
    renderAt("/");
    fireEvent.click(screen.getAllByRole("link", { name: "Get started" })[index]);
    expect(screen.getByText("SIGN-IN SCREEN")).toBeDefined();
  });

  it("identifies the app release actually built", () => {
    auth.gate = "signed_out";
    renderAt("/");
    expect(screen.getByText(`Self-hosted. Apache-2.0. v${appPackage.version}.`)).toBeDefined();
  });
});

/** The repository every package already names, so the links cannot drift from it. */
const REPOSITORY: string = JSON.parse(readFileSync(join(__dirname, "..", "..", "..", "package.json"), "utf8"))
  .repository.url.replace(/^git\+/, "").replace(/\.git$/, "");

describe("the link to the source", () => {
  it("is in the footer, named for what it opens", () => {
    auth.gate = "signed_out";
    renderAt("/");
    expect(screen.getByRole("link", { name: "GitHub" }).getAttribute("href")).toBe(REPOSITORY);
  });
});

describe("what a crawler reads in place of this page", () => {
  /** No spaces at all: the heading's second line is a span of its own, with none between. */
  const squeezed = (text: string | null) => (text ?? "").replace(/\s/g, "");
  const template = new DOMParser().parseFromString(readFileSync(join(__dirname, "..", "..", "index.html"), "utf8"), "text/html");
  const block = template.querySelector(".crawler-text");

  it("is inside the element the app replaces", () => {
    expect(block?.closest("#root")).not.toBeNull();
  });

  it("says only what the landing page says, so the two cannot drift", () => {
    auth.gate = "signed_out";
    const { container } = renderAt("/");
    const page = squeezed(container.textContent);
    const sentences = Array.from(block?.querySelectorAll("h1, h2, p") ?? [])
      .map((el) => el.textContent ?? "")
      // The landing page's name is its wordmark, an image of it in the header.
      .filter((text) => text !== "Bikeshed");
    expect(sentences.length).toBeGreaterThan(5);
    for (const sentence of sentences) expect(page).toContain(squeezed(sentence));
  });

  it("links to what a crawler that stops here should read next", () => {
    const links = Array.from(block?.querySelectorAll("a") ?? []).map((a) => a.getAttribute("href"));
    expect(links).toEqual(["/docs", "/docs/developers", "/llms.txt", "/terms", "/privacy", REPOSITORY]);
  });
});

describe("the landing's design systems", () => {
  afterEach(() => vi.unstubAllGlobals());

  /**
   * Every card used to draw the swatch, "Aa" over colour stripes, in a face the
   * app never loads, so the designs differed only by their stripes. A design's
   * cover is the poster its page opens on: drawn where one was captured, as the
   * gallery draws it, and the swatch only where none was.
   */
  it("draws each design's cover where one was captured, and its swatch only where none was", async () => {
    const design = (id: string, folderId: string, thumb?: { versionId: string; cover: string }) => ({
      id,
      title: id === "d-bingo" ? "Bingo" : "Plain",
      kind: "design",
      description: null,
      folder: "Built in",
      folderId,
      owner: "op@example.com",
      updatedAt: null,
      swatch: { colors: ["#4b14a8", "#1d8139", "#ce7600", "#f8fcf2", "#141b13"], font: "Bikeshed Bingo Display" },
      ...(thumb ? { thumb } : {}),
    });
    const thumb = { versionId: "v7", cover: "k1" };
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ builtIn: [design("d-bingo", "loud", thumb), design("d-plain", "quiet")] }), { status: 200 })));
    render(<MemoryRouter><ToastProvider><Landing /></ToastProvider></MemoryRouter>);
    await act(async () => {});
    const row = screen.getByRole("region", { name: "Dress it in a design" });
    const bingo = within(row).getByRole("link", { name: "Bingo" });
    const plain = within(row).getByRole("link", { name: "Plain" });
    const img = bingo.querySelector("img");
    expect(img?.getAttribute("src")).toBe(coverUrl("d-bingo", thumb));
    expect(img?.getAttribute("alt")).toBe("");
    expect(bingo.textContent).not.toContain("Aa");
    expect(plain.querySelector("img")).toBeNull();
    expect(plain.textContent).toContain("Aa");
    expect(bingo.getAttribute("href")).toBe("/d/d-bingo");
  });

  it("picks one from each Built in folder, in the catalogue's order, at most six", async () => {
    const { designPicks } = await import("./Landing");
    const d = (id: string, folderId: string) => ({ id, title: id, kind: "design" as const, description: null, folder: null, folderId, mine: false, updatedAt: null });
    const many = ["a", "b", "c", "d", "e", "f", "g"].flatMap((f) => [d(`${f}1`, f), d(`${f}2`, f)]);
    expect(designPicks(many).map((i) => i.id)).toEqual(["a1", "b1", "c1", "d1", "e1", "f1"]);
    expect(designPicks([{ ...d("t", "x"), kind: "template" as const }])).toEqual([]);
  });
});
