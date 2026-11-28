// SPDX-License-Identifier: Apache-2.0
// "Send to your agent": the share sheet on touch where there is one, the clipboard everywhere else, and a toast that says which (SPEC §26).

import { useCallback } from "react";
import { useToast } from "../components/Toast";
import { useCoarsePointer } from "../hooks/useMediaQuery";
import { copyText } from "../viewer/target";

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

/** Hand `text` over, and say how. */
export function useSendToAgent(): (text: string) => void {
  const toast = useToast();
  const touch = useCoarsePointer();
  return useCallback(
    (text: string) => {
      void sendText(text, touch).then((sent) => {
        if (sent === "shared" || sent === "copied") toast.show(SENT_WORDS[sent]);
        else if (sent === "failed") toast.error("This browser wouldn't copy it. Try again, or select and copy it yourself.");
      });
    },
    [toast, touch],
  );
}
