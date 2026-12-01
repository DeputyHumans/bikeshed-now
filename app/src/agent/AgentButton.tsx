// SPDX-License-Identifier: Apache-2.0
// A hand-off button: the agent the person chose, with a caret to choose another, and as two entries where a menu has no room for one (SPEC §26, ADR 0050).

import { Icon } from "../components/Icon";
import { Menu, type MenuEntry } from "../components/Menu";
import { AgentGlyph } from "./marks";
import { useHandoff, type Handoff, type HandoffControls } from "./send";
import { AGENT_APPS, type AgentApp, type AgentChoice } from "./targets";

/** A button's words, given the name of the app it opens: null is Copy prompt. */
export type Wording = (name: string | null) => string;

export const sendWords: Wording = (name) => (name ? `Send to ${name}` : "Send to your agent");

/**
 * The choices as a menu's entries: Copy prompt, then every app, the chosen one
 * ticked. Picking one hands the prompt over that way at once, and makes it the
 * choice everywhere until another is picked.
 */
export function choiceEntries(choice: AgentChoice, onPick: (pick: AgentChoice) => void): MenuEntry[] {
  return [
    { id: "agent-copy", label: "Copy prompt", icon: <Icon name="copy" size={15} />, checked: choice === "copy", onSelect: () => onPick("copy") },
    { id: "agent-sep", separator: true },
    { id: "agent-open-in", label: "Open in", heading: true },
    ...AGENT_APPS.map((app) => ({
      id: `agent-${app.id}`,
      label: app.label,
      icon: <AgentGlyph app={app} />,
      checked: choice === app.id,
      onSelect: () => onPick(app.id),
    })),
  ];
}

/**
 * Where a menu has no room for a split button: the chosen way, and on a
 * device that can open these apps, an entry for the picker (`AgentPicker`).
 */
export function handoffEntries(
  controls: HandoffControls,
  handoff: Handoff,
  { onPickAnother, words = sendWords, id = "send", onSent }: { onPickAnother: () => void; words?: Wording; id?: string; onSent?: () => void },
): MenuEntry[] {
  return [
    {
      id,
      label: words(controls.app?.name ?? null),
      onSelect: () => {
        controls.send(handoff);
        onSent?.();
      },
    },
    ...(controls.touch ? [] : [{ id: `${id}-other`, label: "Send to another agent…", onSelect: onPickAnother }]),
  ];
}

export function AgentButton({
  handoff,
  words = sendWords,
  className = "btn",
  iconOnly = false,
  ariaLabel,
  title,
  onSent,
}: {
  handoff: Handoff;
  words?: Wording;
  className?: string;
  /** The mark alone, named by aria-label and its tooltip. */
  iconOnly?: boolean;
  /** A name more specific than its words, as a card's that says which item. */
  ariaLabel?: Wording;
  /** Its tooltip, given the app it opens and its words. */
  title?: (app: AgentApp | null, label: string) => string;
  /** After it is handed over, as a dialog closes or a gallery offers sign-up. */
  onSent?: () => void;
}) {
  const controls = useHandoff();
  const name = controls.app?.name ?? null;
  const label = words(name);
  const main = (
    <button
      type="button"
      className={className}
      aria-label={ariaLabel ? ariaLabel(name) : iconOnly ? label : undefined}
      title={title ? title(controls.app, label) : iconOnly ? label : undefined}
      onClick={() => {
        controls.send(handoff);
        onSent?.();
      }}
    >
      <AgentGlyph app={controls.app} onAccent={/\bbtn-primary\b/.test(className)} />
      {iconOnly ? null : label}
    </button>
  );
  // A phone or a tablet shares, whatever was chosen: these links open desktop apps.
  if (controls.touch) return main;
  return (
    <span className="split-btn">
      {main}
      <Menu
        label="Send with"
        entries={choiceEntries(controls.choice, (pick) => {
          controls.send(handoff, pick);
          onSent?.();
        })}
        trigger={({ ref, onClick, "aria-expanded": expanded }) => (
          <button
            ref={ref}
            type="button"
            className={`${className} split-btn-caret`}
            aria-label="Choose your agent"
            title="Choose your agent"
            aria-haspopup="menu"
            aria-expanded={expanded}
            onClick={onClick}
          >
            <Icon name="chevronDown" size={14} />
          </button>
        )}
      />
    </span>
  );
}
