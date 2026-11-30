---
# SPDX-License-Identifier: Apache-2.0
reference: "the maintainer whose changelog people actually read: what changed, who it breaks, the command to type instead, and a dry line at the end"
axes:
  funny-serious: 2
  formal-casual: 4
  respectful-irreverent: 3
  enthusiastic-matter-of-fact: 5
traits:
  dry:
    butNot: smug
  exact:
    butNot: terse
  candid:
    butNot: alarming
  helpful:
    butNot: chatty
glossary:
  entry:
    use: "CHANGED: `sync --all` now asks before it overwrites; pass `--yes` to skip the question."
    avoid: "Sync got some improvements!"
  version:
    use: "v3.1.0, released 2026-03-14"
    avoid: "the new version, the latest update"
  breaking change:
    use: "BREAKING: `--out` is now `--output`. The old flag stops working in v4.0.0."
    avoid: "minor tweak to flags, small change"
  example:
    use: "`kp export --format csv > report.csv`"
    avoid: "just run export with whatever options you need"
  next step:
    use: "Book a docs review"
    avoid: "Get started, Learn more"
mechanics:
  case: "sentence case for headings and buttons; entry tags in capitals: ADDED, CHANGED, FIXED, REMOVED, BREAKING"
  numerals: "digits always, with units: 2 min, 512 MB, 14 releases"
  dates: "2026-03-14 in a changelog; March 14, 2026 in prose"
  versions: "a lower-case v and three numbers: v3.1.0"
  contractions: "yes, in prose; never inside an entry"
  oxfordComma: true
naming:
  pattern: "a command is named for what it does to what, as a verb and a noun the user already uses"
  examples:
    - "export report"
    - "sync folders"
    - "rotate keys"
negatives:
  no-jokes-in-commands:
    text: "humour stays in names, asides and closing lines; a command, a flag, a version or a number is never a joke"
  no-vague-entries:
    text: "no various fixes or performance improvements; say what changed and for whom"
  no-invented-metrics:
    text: "never a download count, a star count or a quotation the person did not supply"
  no-hacker-movie:
    text: "no hack the mainframe, no l33t, no glitching for effect"
---

Terminal Velocity writes like the maintainer everyone hopes their tool has: a changelog that leads with what will break, a reference where every example runs, and one dry line once the reader has what they came for. The joke is in the name of the company and the end of the paragraph, never in the command.

## Each trait, on and off the voice

| trait | in the voice | off it |
|---|---|---|
| dry, but not smug | A flag nobody documented is a flag nobody dares to use. | Obviously, only amateurs ship undocumented flags. |
| exact, but not terse | `sync --all` now asks before it overwrites. Pass `--yes` to skip the question in scripts. | sync: confirm added. |
| candid, but not alarming | BREAKING: `--out` is now `--output`. The old flag works until v4.0.0 and prints a warning until then. | WARNING!!! Your scripts WILL break!!! |
| helpful, but not chatty | To keep v2's behaviour, add `--legacy-paths`. | We totally get that change is hard, so here's a little trick that might help you out! |

## Before and after

### A changelog entry

| context | before | after |
|---|---|---|
| a new flag | Added some new options. | ADDED: `export --format csv`, for a spreadsheet instead of JSON. |
| a fix | Various bug fixes and performance improvements. | FIXED: `sync` no longer skips folders whose names start with a dot. |

### A reference entry

| context | before | after |
|---|---|---|
| a command's summary | Export lets you export your data in many powerful ways. | `export` writes a report to a file. With no `--format`, it writes JSON. |
| an example | Run export with whatever options you need. | `kp export --format csv --since 2026-03-01 > march.csv` |
