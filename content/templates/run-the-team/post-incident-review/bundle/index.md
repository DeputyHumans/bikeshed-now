<!-- SPDX-License-Identifier: Apache-2.0 -->

# Post-incident review: reminders sent twice, November 18, 2026

For Halcyra's team, and for clinics when the summary at the end is shared: what happened, who it affected, how it was found and fixed, its causes, and what we are changing. Blameless: it is about systems and conditions, not people.

- **Incident:** INC-2026-031, severity 2
- **Duration:** 1 hour 29 minutes, 14:02 to 15:31 UTC
- **Review written:** Tuesday, November 24, 2026, by Jordan Lee with the responders
- **Status:** actions in progress

## Summary

For 89 minutes on November 18, 6,214 patients at 188 clinics received the same appointment reminder twice by SMS. Our SMS provider was accepting messages but answering slowly, and the retries we had added on October 20 treated each slow answer as a failure and sent the message again. Turning retries off stopped new duplicates; retries already queued kept sending until 15:31. No reminder was lost, no appointment changed, and no patient data left our systems.

## Impact

| Measure | Count | Source |
|---|--:|---|
| Patients who got a duplicate SMS | 6,214 | Send log, deduplicated by patient |
| Clinics affected | 188 of 410 | Send log |
| Duplicate messages sent | 6,377 | Send log; 163 patients got three |
| Patients who replied "C" to a duplicate, cancelling | 41 | Appointment log |
| Of those, who rebooked within 48 hours | 33 | Appointment log |
| Clinics who wrote to support | 31 | Help desk |
| Extra SMS cost | $95.66 | Provider invoice, at $0.015 a message |

## Timeline

All times are UTC, on November 18, 2026, from the send log, the provider's status page and the incident channel.

| Time | What happened |
|---|---|
| 13:58 | Provider A's response times rise above 10 s; it keeps accepting messages (provider's status page) |
| 14:02 | First duplicate reminder sent (send log) |
| 14:19 | A clinic calls support: a patient asked why they got two texts |
| 14:26 | Support opens an incident in the incident channel; severity 3 |
| 14:31 | On-call engineer joins and finds retries rising in the send dashboard |
| 14:41 | Severity raised to 2; the cause is suspected to be retries after timeouts |
| 14:52 | Retries turned off with the `reminders.retry` flag |
| 14:52 to 15:31 | Retries already in the queue keep sending; the flag is read only when a retry is queued |
| 15:31 | Last duplicate sent; queue empty (send log) |
| 15:40 | Queue confirmed empty; incident moved to monitoring |
| 16:05 | Status page updated for clinics |
| 17:10 | Provider A's response times return to normal (provider's status page) |
| 17:30 | Incident closed |

## How it was found

A clinic phoned support at 14:19, 17 minutes after the first duplicate. We had no alert on duplicate sends or on retry volume, so a customer found it before we did.

## Causes

These are the conditions that together let it happen. None of them is a person.

1. **Retries carried no idempotency key.** A retry after a timeout looked to Provider A like a new message, so it sent it.
2. **A timeout was treated as a failure.** Our code read "no answer in 10 s" as "not sent", when Provider A had in fact accepted the message.
3. **The kill switch did not reach queued work.** The flag was checked when a retry was queued, not when it was sent, so turning it off left 39 minutes of retries in the queue.
4. **Nothing watched retry volume.** Retries ran at 40 times their normal rate for 17 minutes without an alert.
5. **The retry change was tested only against a provider that failed cleanly.** No test covered a provider that accepts a message and answers late.

## What went well

- Support opened the incident seven minutes after the first call, with the clinic's details and a screenshot.
- The flag existed, and turning it off took one command.
- The send log had every attempt, so the impact could be counted exactly within a day.
- Every clinic that wrote in had an answer by the end of November 19.

## What went badly

- A customer found the problem, 17 minutes in.
- The flag stopped new retries but not queued ones, so duplicates went on for 39 minutes after it was turned off.
- The status page was updated 2 hours and 3 minutes after the first duplicate.
- Severity was set to 3 at first, because the incident form has no category for "messages to patients".

## Where we were lucky

- Provider A was slow, not down. Had it been down, every retry would have failed too, and reminders would have been lost rather than doubled.
- It happened midweek. On a Monday morning we send about four times as many reminders an hour, so the same slowness would have doubled four times as many.
- A duplicate reminder only repeats information. Had the template included a link to confirm or pay, patients could have acted twice.

## Actions

| Action | Owner | Due | Ticket and status |
|---|---|---|---|
| Add keys that stop a retry sending twice | Morgan Ellis | December 17 | REM-412, in progress |
| Check the flag when a retry is sent, not when it is queued | Morgan Ellis | November 25 | REM-413, done November 23 |
| Alert when retries pass three times their normal rate for 5 minutes | Jordan Lee | December 4 | OPS-208, done December 2 |
| Test against a provider that accepts and answers late | Morgan Ellis | December 17 | REM-414, in progress |
| Add "messages to patients" to the incident form's categories | Jules Moreau | December 1 | OPS-209, not started |
| Update the status page within 30 minutes of declaring an incident | Jules Moreau | December 1 | OPS-210, in progress |

## Customer summary

*For sharing with clinics. Plain, and without internal detail.*

On Wednesday, November 18, between 14:02 and 15:31 UTC (6:02 and 7:31 a.m. Pacific), some of your patients received the same appointment reminder twice by text. This happened because our system resent reminders when our text message provider was slow to confirm them, even though they had already been sent. No appointments were changed by us, no reminders were lost, and no patient information was exposed. Patients who replied "C" to the second message cancelled their appointment as they would have with the first. We have stopped resending reminders until a fix that cannot send twice is in place, and we have added an alert so that we, not you, notice first. We are sorry for the confusion this caused at your front desk.
