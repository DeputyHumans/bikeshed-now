// SPDX-License-Identifier: Apache-2.0
// What counts as a speaker note in a document, and how many it holds (SPEC §6).

/**
 * The deck kit's aside after each slide, and the `aside.notes` other deck
 * tools put inside one. The same list as SPEAKER_NOTES_SELECTOR in
 * functions/src/lib/conventions.ts, which states the convention agents follow;
 * functions/test/conventions.test.js holds the two equal.
 */
export const SPEAKER_NOTES_SELECTOR = ".speaker-notes, aside.notes";

/** The rule that hides every speaker note, outranking a deck's own `display`. */
export const NOTES_HIDDEN_CSS = `${SPEAKER_NOTES_SELECTOR}{display:none!important}`;

/** How many speaker notes a document holds: none means no switch for them. */
export function speakerNotesIn(doc: Document | null | undefined): number {
  return doc?.querySelectorAll(SPEAKER_NOTES_SELECTOR).length ?? 0;
}
