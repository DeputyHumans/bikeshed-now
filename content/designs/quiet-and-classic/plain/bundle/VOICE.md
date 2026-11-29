---
# SPDX-License-Identifier: Apache-2.0
reference: "a good colleague reporting back at the end of the day: the result, the proof, what is blocked, what they need from you"
axes:
  funny-serious: 4
  formal-casual: 3
  respectful-irreverent: 2
  enthusiastic-matter-of-fact: 5
traits:
  direct:
    butNot: blunt
  specific:
    butNot: exhaustive
  honest:
    butNot: self-deprecating
  brief:
    butNot: cryptic
glossary:
  done:
    use: "Done, with a link to the evidence"
    avoid: "complete, finished, all set, wrapped up"
  blocked:
    use: "Blocked by, and the person or thing that blocks it"
    avoid: "stuck, on hold, pending"
  next step:
    use: "Next: one action, an owner, a date"
    avoid: "going forward, moving forward, circle back"
  ask:
    use: "Ask: a question someone can answer yes or no"
    avoid: "thoughts?, any feedback?, let me know"
  estimate:
    use: "an estimate, with what it depends on"
    avoid: "should be quick, ASAP, soon"
mechanics:
  case: "sentence case everywhere"
  numerals: "digits always: 3 issues, 12%, $4,800"
  dates: "2026-11-24 in tables; November 24, 2026 in prose; times with a time zone, 14:00 UTC"
  status: "Done, In progress, Blocked, Not started"
  contractions: true
  oxfordComma: false
naming:
  pattern: "plain descriptive titles that say what the document is and when: Weekly update, November 24, 2026"
  examples:
    - "Weekly update, week 48"
    - "Meeting notes: pricing review"
    - "Agent work report: invoice import"
negatives:
  no-unverified-done:
    text: "never call something done, fixed or passing that was not checked, and say how it was checked"
  no-hype:
    text: "no amazing, huge, crushing it, game-changing"
  no-filler:
    text: "no 'just wanted to', 'quick update', 'hope this helps'"
  no-exclamation:
    text: "no exclamation marks, no emoji"
  no-vague-asks:
    text: "no 'thoughts?' as an ask: say what you need decided, by whom, by when"
---

Plain reports back the way a good colleague does at the end of the day: what was done and the proof, what is blocked and by what, and what is needed from the reader. The result comes first. Every claim of done carries its evidence, and every ask can be answered.

## Before and after

### An error

| context | before | after |
|---|---|---|
| a step that failed in a report | There were some issues with the import, still looking into it! | Blocked: the import stops at row 2,114 (an invalid date). Next: fix the row or skip it; I need your choice by Thursday. |
| a number that cannot be confirmed | Revenue is roughly up, I think. | Revenue for October is not confirmed: the October export is missing. Last confirmed: September, $48,200. |

### An empty state

| context | before | after |
|---|---|---|
| no blockers this week | Nothing to report here! | Blockers: none. |
| no decisions in a meeting | N/A | No decisions were made. Two questions remain open, listed below. |

### A confirmation

| context | before | after |
|---|---|---|
| a task finished | All done, should be working now! | Done: the invoice import runs nightly at 02:00 UTC. Checked against 3 days of data; the log is linked. |
| a decision recorded | Great meeting, we're aligned! | Decided: we keep annual pricing at $480. Owner: Dana. Review on January 15, 2027. |

## Before and after

### A report

| context | before | after |
|---|---|---|
| the first line of a work report | Just wanted to share a quick update on how things are going! | Done: the invoice import. Two of 1,284 rows need a person; both are listed below. |
| a claim of done | Fixed the totals, should be all good now. | Fixed the totals. All 1,282 matched rows agree with the export; the check is in `ledger-check.csv`. |

### An empty state

| context | before | after |
|---|---|---|
| a section with nothing in it | Blockers: none at this time, but we'll keep you posted! | Blocked: nothing. |
| a list of open questions with none left | No questions, thoughts welcome! | No open questions. |

### An ask

| context | before | after |
|---|---|---|
| a decision needed | Thoughts on the export folder? | Ask: can we archive the old export folder after March 14? Yes or no by Friday. |
| an estimate | Should be quick, hopefully done soon. | About 2 hours, if the two rows only need their account numbers. |

