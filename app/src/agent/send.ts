// SPDX-License-Identifier: Apache-2.0
// "Send to your agent": the share sheet on touch, else the agent the person chose, opened with the prompt, or the clipboard, and a toast that says which (SPEC §26, ADR 0050).

import { useCallback } from "react";
import { useToast } from "../components/Toast";
import { useCoarsePointer } from "../hooks/useMediaQuery";
import { copyText } from "../viewer/target";
import { useAgentChoice } from "./choice";
import { appOf, linkFor, type AgentApp, type AgentChoice, type Refusal } from "./targets";

export type Sent = "shared" | "copied" | "cancelled" | "failed";

/**
 * The share sheet is asked for first and synchronously, inside the press, so
 * the browser still counts it as the person's gesture. Dismissing the sheet is
 * the person's answer, not a failure, so nothing is copied after it.
 */
export async function sendText(text: string, touch: boolean): Promise<Sent> {
  if (touch && typeof navigator.share === "function") {
    try {
      await navigator.share({ text });
      return "shared";
    } catch (e) {
      if ((e as { name?: string }).name === "AbortError") return "cancelled";
    }
  }
  return (await copyText(text)) ? "copied" : "failed";
}

export const SENT_WORDS: Record<"shared" | "copied", string> = {
  shared: "Shared",
  copied: "Copied: paste it to your agent",
};

const NOT_COPIED = "This browser wouldn't copy it. Try again, or select and copy it yourself.";

/** What a button hands over: its prompt, built when it is pressed, and whether a link key is in it. */
export interface Handoff {
  text: () => string;
  /** A link key opened the item and the prompt carries it: no web address may hold it. */
  keyed?: boolean;
  /** What the toast says once it is copied, where a page says it its own way. */
  copied?: string;
}

/**
 * How a link is opened, as one object so a test can stand in for it: jsdom
 * follows no link, and no browser says whether an app took one.
 *
 * A link to an app is clicked, as its maker documents it, and the browser
 * hands it to the operating system with the page left where it is. A web
 * address opens in a tab of its own.
 */
export const opener = {
  open(url: string, opens: AgentApp["opens"]): void {
    if (opens === "tab") {
      window.open(url, "_blank", "noopener");
      return;
    }
    const a = document.createElement("a");
    a.href = url;
    a.rel = "noopener";
    a.hidden = true;
    document.body.append(a);
    a.click();
    a.remove();
  },
};

export type Opened =
  | { kind: "opened"; app: AgentApp; copied: boolean }
  | { kind: "refused"; app: AgentApp; why: Refusal; copied: boolean };

/**
 * Open `app` with `text`. The clipboard gets the whole prompt first, inside the
 * press: no browser can tell whether the app is installed, and a tab opened
 * first would take the focus a clipboard write needs. Then the link, unless the
 * prompt is too long for it or carries a link key a web address must not.
 */
export async function handOver(app: AgentApp, text: string, { origin, keyed }: { origin: string; keyed: boolean }): Promise<Opened> {
  const copying = copyText(text);
  const link = linkFor(app, text, { origin, keyed });
  if ("url" in link) opener.open(link.url, app.opens);
  const copied = await copying;
  return "url" in link ? { kind: "opened", app, copied } : { kind: "refused", app, why: link.refused, copied };
}

/** What the toast says about `outcome`, and whether it is an error. */
export function openedWords(outcome: Opened): { message: string; error: boolean } {
  const { app, copied } = outcome;
  if (outcome.kind === "opened") {
    const opening = copied ? `Opening ${app.name}. The prompt is on your clipboard too, if it doesn't open.` : `Opening ${app.name}.`;
    return { message: app.hint ? `${opening} ${app.hint}` : opening, error: false };
  }
  if (!copied) return { message: NOT_COPIED, error: true };
  const why =
    outcome.why === "keyed"
      ? `It carries this item's link key, which a web address mustn't hold`
      : `It's too long for ${app.name}'s link`;
  return { message: `${why}, so it was copied: paste it into ${app.name}.`, error: false };
}

export interface HandoffControls {
  /** What the person chose, whatever this device does with it. */
  choice: AgentChoice;
  /** The app a press opens here: none on touch, which shares, or when the choice is to copy. */
  app: AgentApp | null;
  touch: boolean;
  /** Hand it over the chosen way, or the way `pick` says, which then becomes the choice. */
  send: (handoff: Handoff, pick?: AgentChoice) => void;
}

/** Hand a prompt over, the way the person chose, and say how. */
export function useHandoff(): HandoffControls {
  const toast = useToast();
  const touch = useCoarsePointer();
  const [choice, choose] = useAgentChoice();
  const send = useCallback(
    (handoff: Handoff, pick?: AgentChoice) => {
      if (pick !== undefined && pick !== choice) void choose(pick);
      // A phone or a tablet shares: these links open desktop apps.
      const app = touch ? null : appOf(pick ?? choice);
      const text = handoff.text();
      if (!app) {
        void sendText(text, touch).then((sent) => {
          if (sent === "copied") toast.show(handoff.copied ?? SENT_WORDS.copied);
          else if (sent === "shared") toast.show(SENT_WORDS.shared);
          else if (sent === "failed") toast.error(NOT_COPIED);
        });
        return;
      }
      void handOver(app, text, { origin: window.location.origin, keyed: Boolean(handoff.keyed) }).then((outcome) => {
        const { message, error } = openedWords(outcome);
        if (error) toast.error(message);
        else toast.show(message);
      });
    },
    [toast, touch, choice, choose],
  );
  return { choice, app: touch ? null : appOf(choice), touch, send };
}
