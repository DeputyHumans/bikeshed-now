<!-- SPDX-License-Identifier: Apache-2.0 -->

# Decision: one reminder provider, and a fallback

For anyone at Halcyra who later asks why reminders are sent this way, and what would change it.

- **Status:** accepted on December 9, 2026 · DR-014 · supersedes nothing
- **Deciders:** Jordan Lee, Morgan Ellis and Sasha Ivanova

## Context

Provider A sends every reminder. In October 2026 about 5,500 a month were lost to timeouts, and on November 18 retries without an idempotency key sent 6,214 patients a reminder twice ([post-incident review](https://example.com/halcyra/incidents/2026-11-18)).

## Options compared

| Option | For | Against | Cost a month |
|---|---|---|--:|
| A. Provider A, safe retries | Simplest | Nothing sent in an outage | $21,400 |
| B. A, with B as a fallback | Survives outages | A second contract; we stop repeats on B | $21,900 |
| C. Split between A and B | Both always tested | Loses A's volume discount | $23,600 |
| D. All on Provider B | One provider | No repeat protection; 18% dearer | $25,252 |

At October's volume, from the providers' November 2026 quotes; B and C include B's $500 minimum.

## The decision

**B.** Every reminder goes to Provider A first, with an idempotency key, and moves to Provider B only when A is down and no attempt at it was, or might have been, accepted ([design doc](https://example.com/halcyra/docs/reminder-delivery)).

## Consequences

- **Good:** retries never send twice; sending survives an outage; we have a tested way off Provider A.
- **Bad:** $6,000 a year, mostly unused; a failover test each month; some reminders up to 10 minutes late.

## What would change it

- Provider B adds idempotency keys at A's price: reconsider C.
- Provider A has more than two outages over 30 minutes in a quarter: reconsider D.
- Failovers happen more than once a month: write a new record that supersedes this one.
