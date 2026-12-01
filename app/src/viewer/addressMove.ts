// SPDX-License-Identifier: Apache-2.0
// The viewer's move of the bar to a document's address now, which is the same page and no second page view (SPEC §15, ADR 0048).

let pending: string | null = null;

/** Said just before the viewer replaces the bar with the address the document has now. */
export function markAddressMove(pathname: string): void {
  pending = pathname;
}

/** Whether arriving at `pathname` is that move. Asked once per arrival, and forgets the mark either way. */
export function takeAddressMove(pathname: string): boolean {
  const moved = pending === pathname;
  pending = null;
  return moved;
}
