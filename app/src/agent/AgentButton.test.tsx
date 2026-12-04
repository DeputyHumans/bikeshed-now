// SPDX-License-Identifier: Apache-2.0
// A hand-off button: the caret picks an agent, hands it over at once and makes it every button's; the main part repeats it; touch shares (SPEC §26, ADR 0050).

import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ToastProvider } from "../components/Toast";
import { AgentButton } from "./AgentButton";
import { agentChoice } from "./choiceStub";
import { opener } from "./send";

vi.mock("./choice", () => import("./choiceStub"));

let writeText: ReturnType<typeof vi.fn>;

beforeEach(() => {
  agentChoice.reset();
  writeText = vi.fn(async () => {});
  Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
  vi.spyOn(opener, "open").mockImplementation(() => {});
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function two(onSent = vi.fn()) {
  render(
    <ToastProvider>
      <AgentButton handoff={{ text: () => "first" }} onSent={onSent} />
      <AgentButton handoff={{ text: () => "second" }} words={(name) => `Use with ${name ?? "your agent"}`} />
    </ToastProvider>,
  );
  return onSent;
}

describe("choosing the agent", () => {
  it("hands it over that way at once from the caret, and every button names it from then on", async () => {
    const onSent = two();
    expect(screen.getByRole("button", { name: "Send to your agent" })).toBeTruthy();
    fireEvent.click(screen.getAllByRole("button", { name: "Choose your agent" })[0]);
    fireEvent.click(screen.getByRole("menuitemradio", { name: "Claude Code, in a terminal" }));
    expect(opener.open).toHaveBeenCalledWith("claude-cli://open?q=first", "app");
    expect(writeText).toHaveBeenCalledWith("first");
    expect(onSent).toHaveBeenCalledOnce();
    expect(agentChoice.get()).toBe("claude-code-cli");
    expect(screen.getByRole("button", { name: "Send to Claude Code" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Use with Claude Code" })).toBeTruthy();
    expect(await screen.findByText(/^Opening Claude Code\. The prompt is on your clipboard too/)).toBeTruthy();
  });

  it("repeats the choice from the main part of any button", () => {
    agentChoice.set("cursor");
    two();
    fireEvent.click(screen.getByRole("button", { name: "Use with Cursor" }));
    expect(opener.open).toHaveBeenCalledWith("cursor://anysphere.cursor-deeplink/prompt?text=second", "app");
    expect(writeText).toHaveBeenCalledWith("second");
  });

  it("ticks the choice in the caret, and Copy prompt there copies and is the choice again", async () => {
    agentChoice.set("codex");
    two();
    fireEvent.click(screen.getAllByRole("button", { name: "Choose your agent" })[1]);
    expect(screen.getByRole("menuitemradio", { name: "ChatGPT" }).getAttribute("aria-checked")).toBe("true");
    fireEvent.click(screen.getByRole("menuitemradio", { name: "Copy prompt" }));
    expect(writeText).toHaveBeenCalledWith("second");
    expect(opener.open).not.toHaveBeenCalled();
    expect(agentChoice.get()).toBe("copy");
    expect(screen.getByRole("button", { name: "Send to your agent" })).toBeTruthy();
    expect(await screen.findByText("Copied: paste it to your agent")).toBeTruthy();
  });

  it("copies instead of putting a link key in a web address, and says why", async () => {
    agentChoice.set("grok");
    render(
      <ToastProvider>
        <AgentButton handoff={{ text: () => "keyed", keyed: true }} />
      </ToastProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Send to Grok" }));
    expect(opener.open).not.toHaveBeenCalled();
    expect(writeText).toHaveBeenCalledWith("keyed");
    expect(await screen.findByText(/link key, which a web address mustn't hold/)).toBeTruthy();
  });
});

describe("on a phone or a tablet", () => {
  it("shares, whatever was chosen, and offers no caret: these links open desktop apps", async () => {
    vi.stubGlobal("matchMedia", (query: string) => ({
      matches: /pointer: coarse/.test(query),
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
    }));
    const share = vi.fn(async () => {});
    Object.defineProperty(navigator, "share", { value: share, configurable: true });
    agentChoice.set("claude");
    render(
      <ToastProvider>
        <AgentButton handoff={{ text: () => "on the go" }} />
      </ToastProvider>,
    );
    expect(screen.queryByRole("button", { name: "Choose your agent" })).toBeNull();
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Send to your agent" })));
    expect(share).toHaveBeenCalledWith({ text: "on the go" });
    expect(opener.open).not.toHaveBeenCalled();
    Reflect.deleteProperty(navigator, "share");
  });
});

describe("in a menu with no room for a caret", () => {
  it("is offered as its own dialog, whose pick hands it over and is the choice", async () => {
    const { AgentPicker } = await import("./AgentPicker");
    const { useHandoff } = await import("./send");
    const onClose = vi.fn();
    function Harness() {
      const controls = useHandoff();
      return <AgentPicker controls={controls} handoff={{ text: () => "picked" }} onClose={onClose} />;
    }
    render(
      <ToastProvider>
        <Harness />
      </ToastProvider>,
    );
    const dialog = screen.getByRole("dialog", { name: "Send to another agent" });
    expect(within(dialog).getByRole("button", { name: "Copy prompt" }).getAttribute("aria-current")).toBe("true");
    fireEvent.click(within(dialog).getByRole("button", { name: "VS Code Agents" }));
    expect(onClose).toHaveBeenCalledOnce();
    expect(opener.open).toHaveBeenCalledWith("vscode://agents/new?prompt=picked", "app");
    expect(agentChoice.get()).toBe("vscode");
  });
});
