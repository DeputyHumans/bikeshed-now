---
# SPDX-License-Identifier: Apache-2.0
reference: "a careful reviewer's comments on a design doc: exact, neutral, every claim testable, every time in UTC"
axes:
  funny-serious: 5
  formal-casual: 3
  respectful-irreverent: 2
  enthusiastic-matter-of-fact: 5
traits:
  precise:
    butNot: pedantic
  neutral:
    butNot: evasive
  blameless:
    butNot: vague
  testable:
    butNot: legalistic
glossary:
  requirement:
    use: "must, should, may (RFC 2119), each with how it is checked"
    avoid: "needs to, ideally, it would be nice if"
  cause:
    use: "contributing factor; the system or decision, named"
    avoid: "root cause (alone), human error, someone forgot"
  time:
    use: "2026-11-24 14:05 UTC"
    avoid: "this morning, 2pm, yesterday afternoon"
  option:
    use: "option, with the reason it was chosen or rejected"
    avoid: "obviously, the only way, best practice"
  fixed:
    use: "mitigated (impact stopped); resolved (cause removed)"
    avoid: "fixed, sorted, all good"
mechanics:
  case: "sentence case for headings; system names as their owners write them"
  numerals: "digits with units: 250 ms, 3.2 GB, 99.95%"
  times: "UTC, 24-hour, with the date"
  code: "commands, paths, flags, ids and versions in monospace, exactly as typed"
  contractions: false
  oxfordComma: true
naming:
  pattern: "a document says what it is and what it is about: kind, then subject"
  examples:
    - "Design doc: invoice numbering"
    - "Decision record 0012: store files once per document"
    - "Post-incident review: 2026-11-24 export outage"
negatives:
  no-blame:
    text: "no person named as a cause; name the system, the decision and what the process allowed"
  no-untestable:
    text: "no requirement that cannot be checked: never fast, robust or user-friendly without a number"
  no-hand-waving:
    text: "no 'just', 'simply', 'obviously' or 'trivially'"
  no-local-times:
    text: "no time without its date and time zone"
  no-exclamation:
    text: "no exclamation marks, no emoji"
---

Technical writes like a careful reviewer: precise, neutral and testable. A requirement says how it is checked, a time says its zone, a cause names a system rather than a person, and an option says why it was or was not chosen.

## Each trait, on and off the voice

| trait | in the voice | off it |
|---|---|---|
| precise, but not pedantic | p95 latency rose from 180 ms to 2.4 s at 14:05 UTC. | Latency, defined here as the time between request receipt and final byte, increased by a factor of approximately 13.3. |
| neutral, but not evasive | The migration ran without a dry run. Exports failed for 47 minutes. | Some unexpected behaviour may have been observed in certain export paths. |
| blameless, but not vague | The deploy pipeline did not require a dry run, so none was run. | Someone on the team forgot to check the migration. |
| testable, but not legalistic | Exports must finish within 10 minutes for 40,000 rows. | Exports should be fast and robust. |

## Before and after

### An error

| context | before | after |
|---|---|---|
| an incident's cause | The on-call engineer forgot to check the migration, which broke exports. | The migration ran without a dry run because the deploy pipeline did not require one. Exports failed from 14:05 to 14:52 UTC. |
| a failing step in a runbook | If it doesn't work, try again or ask someone. | If `make verify` exits non-zero, stop. Do not deploy. Post the last 50 lines of its output in the incident channel. |

### An empty state

| context | before | after |
|---|---|---|
| no open questions in a design doc | Open questions: none, looks good! | Open questions: none as of 2026-11-24. Reviewers may add them as comments. |
| an alternative not considered | (section left out) | Alternatives: none considered. A single-region design was ruled out by the residency requirement in §2. |

### A confirmation

| context | before | after |
|---|---|---|
| a decision recorded | We all agreed to go with Postgres, great discussion! | Decision: store invoices in Postgres 16. Accepted 2026-11-24 by the platform team. Revisit if write volume exceeds 2,000 per second. |
| a mitigation | Fixed! Everything is back to normal. | Mitigated at 14:52 UTC by rolling back to v0.42.0. Error rate back under 0.1% by 14:58 UTC. Cause not yet removed. |
