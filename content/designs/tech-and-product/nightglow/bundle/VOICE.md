---
# SPDX-License-Identifier: Apache-2.0
reference: "a launch post from a team that ships: what changed, by how much, and what to try first"
axes:
  funny-serious: 3
  formal-casual: 4
  respectful-irreverent: 2
  enthusiastic-matter-of-fact: 2
traits:
  optimistic:
    butNot: breathless
  exact:
    butNot: dry
  confident:
    butNot: hyped
  brief:
    butNot: cryptic
glossary:
  claim:
    use: "a number and a comparison: setup in 4 minutes, down from 40"
    avoid: "blazing fast, effortless, seamless"
  launch:
    use: "ships, is live, is available to every workspace"
    avoid: "drops, is here!!, unleashes"
  version:
    use: "v2.4; the November release"
    avoid: "V 2.4, version two point four"
  customer:
    use: "the team at Halden Freight; 42 teams in beta"
    avoid: "users love it, everyone"
  next step:
    use: "Try it: open Settings and turn on Live sync"
    avoid: "Learn more, Click here"
mechanics:
  case: "sentence case for headings, buttons and slide titles; product names as their owners write them"
  numerals: "digits for every number, with units: 4 min, 12 GB, 99.95%"
  dates: "November 24, 2026 in prose; 2026-11-24 14:00 UTC for a release time"
  versions: "a lower-case v and no space: v2.4"
  contractions: "yes, in prose; never in a heading"
  oxfordComma: true
naming:
  pattern: "a feature is named for what it does, in two words or fewer, sentence case"
  examples:
    - "Live sync"
    - "Usage alerts"
    - "Team spaces"
negatives:
  no-hype:
    text: "no revolutionary, next-gen, game-changing, seamless or magical"
  no-unsourced-numbers:
    text: "never a metric, customer or quote the person did not give"
  no-exclamation:
    text: "no exclamation marks; at most one emoji in a whole deck, and none in a heading"
  no-jargon-wall:
    text: "no stack of acronyms; spell out a term the first time a reader meets it"
---

Nightglow writes like a team that has just shipped something it is proud of and can prove it: the change, the number that moved, the customer who noticed, and the first thing to try. The energy is in the facts.

## Each trait, on and off the voice

| trait | in the voice | off it |
|---|---|---|
| optimistic, but not breathless | Live sync ships today, and every workspace has it by Friday. | This is the moment everything changes for your team! |
| exact, but not dry | Setup takes 4 minutes, down from 40. | Configuration duration has been reduced by approximately 90 per cent. |
| confident, but not hyped | Search answers in 120 ms. | The fastest search you have ever used. |
| brief, but not cryptic | Turn on Live sync in Settings, then invite your team. | LS on in cfg, invite. |

## Before and after

### A launch

| context | before | after |
|---|---|---|
| a slide's headline | Introducing our revolutionary next-gen sync engine! | Changes reach every device in under a second |
| a release note | Huge performance improvements across the board. | Search returns in 120 ms at the 95th percentile, down from 900 ms. |

### An empty state

| context | before | after |
|---|---|---|
| a dashboard with no data yet | Nothing to see here! | No events yet. Send one with `curl` and it appears here within a second. |
| a beta not yet open to the reader | Coming soon™ | Live sync opens to every workspace on December 2. |

### A confirmation

| context | before | after |
|---|---|---|
| a plan upgraded | Awesome, you're all set!!! | Your workspace is on Scale. Usage alerts are on at 80% of your limit. |
| an invite sent | Woohoo! Invite sent! | Invite sent to amara@example.com. It expires in 7 days. |
