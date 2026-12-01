// SPDX-License-Identifier: Apache-2.0
// "Send to another agent…": the choices a hand-off button's caret offers, for a menu with no room for one (SPEC §26, ADR 0050).

import { Icon } from "../components/Icon";
import { Modal } from "../components/Modal";
import { AgentGlyph } from "./marks";
import type { Handoff, HandoffControls } from "./send";
import { AGENT_APPS, type AgentChoice } from "./targets";

/**
 * Picking one hands the prompt over that way, makes it the choice everywhere,
 * and closes the dialog. The chosen one says so to a screen reader too.
 */
export function AgentPicker({
  controls,
  handoff,
  onClose,
  onSent,
}: {
  controls: HandoffControls;
  handoff: Handoff;
  onClose: () => void;
  onSent?: () => void;
}) {
  const pick = (choice: AgentChoice) => {
    onClose();
    controls.send(handoff, choice);
    onSent?.();
  };
  const row = (choice: AgentChoice, label: string, glyph: React.ReactNode) => (
    <li key={choice}>
      <button type="button" className="agent-picker-item" aria-current={controls.choice === choice ? "true" : undefined} onClick={() => pick(choice)}>
        {glyph}
        <span>{label}</span>
        {controls.choice === choice ? (
          <span className="menu-item-check">
            <Icon name="check" size={14} />
          </span>
        ) : null}
      </button>
    </li>
  );
  return (
    <Modal title="Send to another agent" onClose={onClose}>
      <p className="field-hint">It opens with the prompt filled in, for you to read before you send it. The one you pick is used from now on.</p>
      <ul className="agent-picker" aria-label="Agents">
        {row("copy", "Copy prompt", <Icon name="copy" size={15} />)}
        {AGENT_APPS.map((app) => row(app.id, app.label, <AgentGlyph app={app} />))}
      </ul>
    </Modal>
  );
}
