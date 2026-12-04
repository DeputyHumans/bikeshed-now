// SPDX-License-Identifier: Apache-2.0
// Its owner's switch: whether its editors and approvers may share it (SPEC §2, ADR 0055).

/**
 * On unless its owner turns it off, existing documents included. Off keeps
 * changing who has access to the owner, and takes back nothing: what an
 * editor already gave stays until the owner changes it.
 */
export function ShareSetting({
  reshare,
  busy,
  onChange,
}: {
  reshare: boolean;
  busy: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <div className="checkbox-row share-setting">
      <input id="share-reshare" type="checkbox" checked={reshare} disabled={busy} onChange={(e) => onChange(e.target.checked)} />
      <label htmlFor="share-reshare">
        <strong>Editors and approvers can share it</strong>
        <span className="field-hint share-setting-hint">
          {reshare
            ? "They can add people and change anyone’s access but yours, up to their own role, and file it in their folders for those folders’ people. Who can see it in general stays yours."
            : "Only you change who has access. What they already gave stays until you change it."}
        </span>
      </label>
    </div>
  );
}
