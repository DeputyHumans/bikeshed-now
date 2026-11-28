<!-- SPDX-License-Identifier: Apache-2.0 -->

# Work report: the reminders service's date library

For Jordan Lee, who asked for this on Tuesday, November 24, 2026: what was done, with the evidence; what was not, and why; and three decisions waiting on you.

- **Asked by:** Jordan Lee, engineering lead
- **Done by:** a coding agent working for Jordan, in the reminders repository
- **Worked:** November 24, 14:10 to November 25, 09:40 (Pacific)
- **Status:** four of five tasks done, one blocked; nothing deployed

## What was asked

> Move the reminders service off moment-timezone onto Luxon, fix the three failing timezone tests, and open a pull request. Don't deploy anything.

Read as five tasks, each with what "done" means:

1. Replace moment-timezone in the reminders service. Done means no import of it is left under `src/`.
2. Fix the three failing timezone tests. Done means they pass without being changed to expect the old answers.
3. The whole test suite passes, with type checks and lint.
4. A pull request is open, with this report linked.
5. Reminders across the March 2027 clock change are checked in staging.

## Summary

| Task | Status | Evidence |
|---|---|---|
| 1. Replace moment-timezone | Done | [Commit 4f9c2e1](https://example.com/halcyra/reminders/commit/4f9c2e1), search below |
| 2. Fix the failing tests | Done | Test output below; the tests' expectations are unchanged |
| 3. Suite, types and lint | Done | 412 of 412 tests pass; no type or lint errors |
| 4. Pull request | Done | [Pull request 318](https://example.com/halcyra/reminders/pull/318) |
| 5. Check staging | Blocked | No access to staging; see below |

## What was done

### 1. Replaced moment-timezone

Fourteen files under `src/` changed. Every date is now a Luxon `DateTime` in the clinic's own time zone, converted to UTC only when a reminder is queued.

```console
$ npm uninstall moment-timezone && npm install luxon
removed 2 packages, added 1 package, and audited 611 packages in 4s
found 0 vulnerabilities

$ grep -rn "moment" src/ | wc -l
0
```

### 2. Fixed the three failing tests

The cause was one function, `nextSendTime`. It added 24 hours to find the same time tomorrow, so on the two days a year the clocks change, reminders went out an hour early or late. Clinics in Arizona, which does not change its clocks, were treated as if they did. It now adds one calendar day in the clinic's own zone.

Before:

```console
$ npm test -- reminders/schedule
 FAIL  src/reminders/schedule.test.ts
  ✕ next send time across the spring change (America/Denver)
  ✕ next send time across the autumn change (America/Denver)
  ✕ a clinic in America/Phoenix keeps its local time
Tests: 3 failed, 46 passed, 49 total
```

After:

```console
$ npm test -- reminders/schedule
 PASS  src/reminders/schedule.test.ts
Tests: 49 passed, 49 total
```

To check the tests were not passing by accident, the fix was reverted on a scratch branch and the same three tests failed again.

### 3. Ran the whole suite, type checks and lint

```console
$ npm test
Test Suites: 38 passed, 38 total
Tests:       412 passed, 412 total

$ npx tsc --noEmit
(no output, exit code 0)

$ npm run lint
0 problems
```

### 4. Opened the pull request

[Pull request 318](https://example.com/halcyra/reminders/pull/318), "Move reminders to Luxon and send at the clinic's local time", links this report and asks you for review. It is not merged.

## Checks run

Each was run on November 25 at 09:30, on the pull request's commit; the commands and their output are above.

| Check | Result |
|---|---|
| Schedule tests | 49 passed |
| Whole suite | 412 passed, 0 failed |
| Type check | No errors |
| Lint | 0 problems |
| Fix reverted on a scratch branch | The 3 tests failed again, as they should |
| Search for moment-timezone under `src/` | 0 matches |

## What was not done, and why

- **Staging was not checked** (task 5). I have no access to the staging environment and did not ask anyone for it. Until someone runs the March 2027 clock-change scenario there, the fix is proven by tests only.
- **The admin dashboard still uses moment-timezone.** It is a separate package (`admin/`, nine files) and was outside what you asked for.
- **Nothing was deployed**, as asked.

## Decisions waiting on you

1. **Arizona clinics' reminders move by an hour.** The fix makes reminders for 23 clinics in Arizona go out at the time they chose, which in summer is an hour later than today. Ship it as it is, or tell those clinics first? Until you decide, the pull request stays unmerged.
2. **The admin dashboard.** Move it to Luxon in a second pull request now (about two hours of work), or leave it for later?
3. **Staging access.** Grant it so I can run task 5, or have someone on the team run the scenario in `docs/staging-dst.md`.

## Files changed

- `package.json`, `package-lock.json`: moment-timezone removed, Luxon added
- `src/reminders/schedule.ts`: `nextSendTime` adds a calendar day in the clinic's zone
- `src/reminders/*.ts`, `src/clinics/hours.ts`: twelve more files move to Luxon
- `src/reminders/schedule.test.ts`: no expectations changed

## How to undo

Close pull request 318, or revert its single commit once merged:

```console
$ git revert 4f9c2e1
```
