# 0062 — An owner sees how each part was read

**Status** Accepted · **Spec** §2, §4, §6, §17, §19

## Context

The reading statistics say how many visits a document had and how long people spent with it, and its editors see each signed-in reader's visits and time (§4, §17). They say nothing about which parts were read. An owner who publishes a proposal cannot tell whether readers stopped at the second section, read the appendix twice, selected the pricing table, or clicked a diagram that does nothing. Those are the questions an owner asks before revising, and an agent revising on their behalf asks them too.

The heartbeat that carries the time already runs every minute for every reading tab, already proves the reader may read, and already keeps agents' reads apart. The frame is same-origin, so the viewer can see what the reader does in it without putting anything into it. What it can hear depends on the engine: WebKit delivers no event from a document whose frame is sandboxed without scripts, though it lets the viewer read that document's scroll, selection and state whenever it likes (§6).

## Decision

1. **A document is measured in sections.** A deck's sections are its slides, by the deck's own rules. Otherwise every drawn `h1`–`h3` starts one, with an "Opening" before the first when anything is there. A document with fewer than two headings is cut into ten bands of its height. Our own nodes never count, and there are at most 100 sections.
2. **The reading clock's time is split across them.** Each second the clock counts goes to the sections on screen, by how much of the screen each fills, so a session's sections add up to the session's time and a tab nobody is reading adds nothing here either. A section is reached once it has been on screen for a second, half of it or half the screen. The session also keeps how deep the reader got, where they started and stopped, what they went back to, and the reader's device class.
3. **What a reader does is counted, never what they read.** Selections, copies, folds opened, links followed, media played, clicks, rage clicks (three within 700 ms and 24 px), dead clicks (nothing answers within a second), and where a mouse rests, on an 8 × 8 grid of each section. A selection is counted by its length and place, never its words. A target is named by its tag and the nearest id, never its text. No cursor path is kept and nothing is replayed.
4. **Where the engine cannot hear a pointer, the detail says so.** Clicks, copies and pointer heat come only from a document that delivers events. Every session records whether it did, and every surface says in how many sessions they were measured, so nobody reads "no rage clicks" off an iPhone that could not report one.
5. **It rides on the beat, as absolute totals.** Every beat carries the session's detail so far, never a difference. The server takes the difference from what it holds, bounds each increment by the beat's own time, and adds it to the version's totals in the beat's own transaction. A retried, duplicated or reordered beat adds nothing.
6. **The owner sees it, and nobody else.** The totals and every session, anonymous ones included, are the owner's alone, checked as sharing is (`canManageSharing`). Editors keep what they had. The records are kept per version, and no client may read or write them, the owner included: the owner's endpoint, the MCP tool and the command line all go through the one gate. The owner's own reading is not measured, nor an agent's. A session is never linked to another visit, and nothing identifies an anonymous reader (§17).
7. **A reader who has turned analytics off is counted, never listed.** Their beats add to the totals, and their session is kept with no name, only so the next beat can be measured against it. The server reads the switch from their account in the beat's own transaction, not from the beat: the app learns it a moment after sign-in, and the embed page cannot read it at all.
8. **A listed session keeps its reader's account, never their address.** The address is read from the account when the owner asks, as the activity feed's is, so a reader whose account moves address reads under the new one, and one whose account is gone reads as a former account. An account move rewrites no reading record.

## Consequences

- An owner can see where a document loses its readers, what they return to, and what they expect to be a link, and an agent can be asked to revise for it.
- A reader's behaviour in a document is recorded for its owner, section by section, without asking them. Their analytics switch keeps them out of the list, and the guides say what is measured.
- Each beat with detail costs three to five more reads (the totals, the session in either place, the reader's account when signed in, the version when it is not current) and two more writes, three when a reader's switch moves their session. The version's totals take a write per beat per reader, as the document's own statistics already do.
- On a public document anyone can make up detail, exactly as they can make up visits; each increment is bounded by the time the beat reports.
- In Safari and on every iPhone, a document whose scripts are off reports no clicks, copies or pointer heat.

## Since

**2026-12-29** — a detail that fails costs only itself. It was written in the beat's own transaction, so a defect in it, a refused write or totals too contended to take another beat lost the visit and its time with it. The beat now runs again without the detail when that happens, against the same ceiling, and says so in the log; anything but contention is also reported as an error. Losing a minute of detail is the cheaper failure, and the next beat carries the session's totals so far anyway.

**2026-12-29** — a mouse and a finger are told apart, and never added together. Clicks counted a finger's taps among a mouse's clicks, and nothing said where a finger moved, swiped or pinched, so an owner could not tell a phone reader's frustration from a desktop reader's, or read the phone at all. Each kind is now its own (§4 "Engagement"): mouse over, clicks, taps, finger moves, swipes, pinches and long presses, rage and dead counted for clicks and taps apart, with where clicks and taps landed on the same grid as mouse over. The totals also keep each input's reading apart (`byInput`), and the owner's view, `get_engagement` and `bikeshed engagement` read every reader's or one input's. What was counted before stays as it was, under the name every surface now gives it, clicks or taps, and grows only from a page loaded before the change: renaming it clicks would have claimed what nobody measured. A session that began before the change never adds to an input's reading, so a filter never shows half a session. `get_engagement`'s `clicks` now means a mouse's or a pen's alone, and `rage` and `dead` became `rageClicks` and `deadClicks` beside `rageTaps` and `deadTaps`; the changelog says so.

**2026-12-29** — the grids are drawn over the page itself. A thumbnail of a section's grid says where in a section without saying over what, so the owner's view offers a map over the frame, one layer at a time. It is the viewer's own layer, as the selection button is, never the document's, so it carries no obligation under §2; it is drawn only over the version and the layout it was measured on, because cells drawn over another layout would point at the wrong words with full confidence. Shades compare density across the whole page rather than counts within a section, so the eye reads the page's hottest places, not each section's.

**2026-12-29** — a press that selects text is a selection. The viewer has kept a click that changes the selection from the document since it first did (§6), so that a deck's own script cannot move off the passage being selected, and the collector listens where the document does. The second and third clicks of a fast triple click on words therefore never reached it, and the end-to-end check that asked for a rage click on a sentence could not pass. Counting them would have made every deliberate triple click, the usual way to select a paragraph to copy, read as a reader's frustration. So the rule is now stated (§4 "Engagement"): rage clicks and the click grid are presses that select nothing, and a press that selects is counted among selections.

## What would change this

- Readers or a deployment asking to be asked first. Then the detail joins the consent banner, and the totals with it.
- Editors needing it to do their work. Then the gate becomes `isDocEditor`, and the session list needs its own decision.
- The totals' contention mattering: hundreds of readers on one version at once. Then the totals are kept in shards and summed when read.
- A browser that delivers events from a sandboxed document, or one that stops letting the parent read it. Then the two kinds of signal change places.
