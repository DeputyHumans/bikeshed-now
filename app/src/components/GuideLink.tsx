// SPDX-License-Identifier: Apache-2.0
// A link from a window to the guide section that explains it, in a new tab so nothing half filled in is lost (SPEC §2).

import { GUIDES, type GuideName } from "../guides";

export function GuideLink({ guide }: { guide: GuideName }) {
  const { to, label } = GUIDES[guide];
  return (
    <a className="guide-link" href={to} target="_blank" rel="noopener" aria-label={`${label}, opens in a new tab`}>
      {label} <span aria-hidden="true">↗</span>
    </a>
  );
}
