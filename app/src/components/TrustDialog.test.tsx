// SPDX-License-Identifier: Apache-2.0
// Who is offered which way to run a document's scripts, and what each press sends (SPEC §6c, ADR 0066).

import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { DocMeta, TeamMeta } from "../types";

const post = vi.hoisted(() => vi.fn(async (_path: string, _body: Record<string, unknown>): Promise<unknown> => ({ ok: true })));
const get = vi.hoisted(() => vi.fn(async (_path: string): Promise<unknown> => ({})));
vi.mock("../api", () => ({ post, get }));
vi.mock("../analytics", () => ({ logEvent: () => {} }));
vi.mock("./Person", () => ({ Person: ({ email }: { email: string }) => <span>{email}</span> }));

import { ToastProvider } from "./Toast";
import { TrustDialog } from "./TrustDialog";

const ANA = "ana@example.com";
const BO = "bo@example.com";
const CY = "cy@example.com";
const design = { teamId: "t1", name: "Design", ownerEmail: ANA, admins: [ANA], members: [ANA, BO, CY], scripts: [CY] } as unknown as TeamMeta;
const doc = (over: Partial<DocMeta> = {}) => ({ docId: "d1", ownerUid: "u-ana", ownerEmail: ANA, currentVersion: "v2", ...over }) as DocMeta;

function open(me: string, over: Partial<Parameters<typeof TrustDialog>[0]> = {}) {
  const onClose = vi.fn();
  const onPersonalTrust = vi.fn(async () => {});
  render(
    <ToastProvider>
      <TrustDialog docId="d1" versionId="v2" meta={doc()} me={me} teams={[design]} running={false} othersEdit={false} personallyTrusted={false} onClose={onClose} onPersonalTrust={onPersonalTrust} {...over} />
    </ToastProvider>,
  );
  return { onClose, onPersonalTrust };
}
const buttons = () => screen.getAllByRole("button").map((b) => b.getAttribute("aria-label") ?? b.textContent);

beforeEach(() => {
  post.mockReset();
  post.mockResolvedValue({ ok: true });
  get.mockReset();
  get.mockResolvedValue({ canTrustForEveryone: false, teams: [{ teamId: "t1", name: "Design" }] });
});

describe("a member of a team its owner runs it for", () => {
  const on = { meta: doc({ trustedTeams: ["t1"] }) };

  it("is told who asks and what agreeing gives away, before the button that agrees", async () => {
    const { onClose, onPersonalTrust } = open(BO, on);
    const asked = screen.getByText(/runs this document’s scripts for Design/).textContent;
    expect(asked).toContain(ANA);
    expect(asked).toContain("documents that Design’s owner and admins turn on will run their scripts for you, now and later");
    expect(asked).toContain("A script can do anything you can do in Bikeshed.");
    expect(buttons()).toEqual(expect.arrayContaining(["Agree for Design", "Only this document", "Keep it sandboxed"]));
    fireEvent.click(screen.getByRole("button", { name: "Agree for Design" }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(post.mock.calls).toEqual([["/team", { op: "scripts", teamId: "t1", agree: true }]]);
    expect(onPersonalTrust).not.toHaveBeenCalled();
    expect(get).not.toHaveBeenCalled();
  });

  it("may run only this one instead, which agrees to nothing", async () => {
    const { onPersonalTrust } = open(BO, on);
    fireEvent.click(screen.getByRole("button", { name: "Only this document" }));
    await waitFor(() => expect(onPersonalTrust).toHaveBeenCalledWith(true));
    expect(post).not.toHaveBeenCalled();
  });

  it("who agreed already is not asked again, and stops them from here", async () => {
    const { onPersonalTrust } = open(CY, { ...on, running: true });
    expect(screen.queryByRole("button", { name: /Agree|Run it/ })).toBeNull();
    expect(screen.getByText(/because you agreed to run scripts from Design/)).toBeTruthy();
    expect(screen.getByText(/covers every document they turned on, not only this one/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Stop running them" }));
    await waitFor(() => expect(post.mock.calls).toEqual([["/team", { op: "scripts", teamId: "t1", agree: false }]]));
    expect(onPersonalTrust).not.toHaveBeenCalled();
  });

  it("who ran only this document can sandbox it again", async () => {
    const { onPersonalTrust } = open("eve@example.com", { teams: [], running: true, personallyTrusted: true });
    fireEvent.click(screen.getByRole("button", { name: "Sandbox it again for me" }));
    await waitFor(() => expect(onPersonalTrust).toHaveBeenCalledWith(false));
  });
});

describe("who is not asked for a team", () => {
  it.each([
    ["a member of a team it is not on for", BO, {}],
    ["somebody outside the team", "eve@example.com", { meta: doc({ trustedTeams: ["t1"] }), teams: [] }],
    ["a reader who is no member of the document", BO, { meta: null }],
    ["a member when its owner no longer runs the team", BO, { meta: doc({ trustedTeams: ["t1"], ownerEmail: CY }) }],
  ])("%s", (_, me, over) => {
    open(me, over);
    expect(screen.queryByRole("button", { name: /Agree|for Design/ })).toBeNull();
    expect(screen.getByRole("button", { name: "Run it for me" })).toBeTruthy();
  });
});

describe("its owner", () => {
  it("runs it for a team they run, on the version on screen, told how far that reaches", async () => {
    const { onClose } = open(ANA);
    fireEvent.click(await screen.findByRole("button", { name: "Run it for Design" }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(post.mock.calls).toEqual([["/trust", { docId: "d1", team: "t1", versionId: "v2", trusted: true }]]);
    expect(screen.getByText(/1 of 2 people so far/)).toBeTruthy();
    expect(screen.queryByText(/Other people can edit/)).toBeNull();
    expect(screen.queryByRole("button", { name: "Trust it for everyone" })).toBeNull();
  });

  it("is warned when somebody else could have changed what the scripts do", async () => {
    open(ANA, { othersEdit: true });
    expect(await screen.findByText(/Other people can edit this document, so check what its scripts do first/)).toBeTruthy();
  });

  it("can stop one that is on, even one no longer offered to them", async () => {
    get.mockResolvedValue({ canTrustForEveryone: false, teams: [] });
    open(ANA, { meta: doc({ trustedTeams: ["t1"] }), running: true });
    fireEvent.click(await screen.findByRole("button", { name: "Stop for Design" }));
    await waitFor(() => expect(post.mock.calls).toEqual([["/trust", { docId: "d1", team: "t1", versionId: "v2", trusted: false }]]));
  });

  it("keeps the dialog open, and says why, when a newer version came in meanwhile", async () => {
    post.mockRejectedValue(new Error("A newer version has been published. Look at it first, then turn its scripts on."));
    const { onClose } = open(ANA);
    fireEvent.click(await screen.findByRole("button", { name: "Run it for Design" }));
    expect(await screen.findByText(/Look at it first/)).toBeTruthy();
    expect(onClose).not.toHaveBeenCalled();
  });

  it("is offered everyone only when the server says so", async () => {
    get.mockResolvedValue({ canTrustForEveryone: true, teams: [] });
    open(ANA);
    fireEvent.click(await screen.findByRole("button", { name: "Trust it for everyone" }));
    // On the version on screen, so a newer one nobody looked at is refused.
    await waitFor(() => expect(post.mock.calls.map(([path, body]) => [path, body])).toEqual([["/trust", { docId: "d1", versionId: "v2", trusted: true }]]));
  });
});
