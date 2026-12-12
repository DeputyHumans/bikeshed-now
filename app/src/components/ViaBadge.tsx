// SPDX-License-Identifier: Apache-2.0
// That something other than a person in the browser acted, as one word, with what acted behind it (SPEC §17, §27, ADR 0023).

import { Icon } from "./Icon";
import { useToast } from "./Toast";

/** The badge's one word for a channel: GitHub for a change a sync pass brought in from it, agent for anything else automated. */
export function badgeWord(channel: string | null | undefined): "GitHub" | "agent" {
  return channel === "github" ? "GitHub" : "agent";
}

/**
 * Server-derived, so stated as fact. Nothing for a person in the browser: the
 * caller passes `viaOf(actor)` (provenance.ts), which is null for them.
 *
 * The page says `agent`; `title` is the caller's sentence with the words the
 * server stored. A change GitHub made, `channel` "github", says `GitHub`
 * instead, with the server's words as its title as they are ("GitHub, pushed
 * by @dana (1a2b3c4)"), since they already say what acted and who pushed: it
 * is never called an agent (SPEC §27). It is a button because those words
 * have to be reachable without a hover: tooltips do not exist on touch. It
 * stops the click because it sits inside things that take one, and a
 * comment's thread is one of them.
 */
export function ViaBadge({ via, title: sentence, channel }: { via: string | null; title: string; channel?: string | null }) {
  const toast = useToast();
  if (!via) return null;
  const github = channel === "github";
  const title = github ? via : sentence;
  return (
    <button
      type="button"
      className="chip badge-automated"
      title={title}
      onClick={(event) => {
        event.stopPropagation();
        toast.show(title);
      }}
    >
      <Icon name={github ? "sync" : "agent"} size={12} />
      {badgeWord(channel)}
    </button>
  );
}
