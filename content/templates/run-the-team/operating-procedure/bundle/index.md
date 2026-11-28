<!-- SPDX-License-Identifier: Apache-2.0 -->

# Procedure: restore a clinic's deleted appointments

For whoever at Halcyra restores deleted appointments next, perhaps for the first time: when to do it, the exact steps with a check after each, and what to do when a step fails.

- **Owner:** Jordan Lee, engineering lead
- **Last tested:** Tuesday, November 10, 2026, by Morgan Ellis, on the staging copy of clinic C-0412
- **Next review:** Wednesday, February 10, 2027

## Purpose

Bring back appointments a clinic deleted by mistake, exactly as they were, without touching anything changed since. Deleted appointments are kept for 30 days.

## When to use it, and when not

**Use it when** a clinic's admin asks in a support ticket for appointments deleted in the last 30 days, naming the practitioner and dates.

**Do not use it when:**

- The deletion was more than 30 days ago: escalate to engineering for a backup restore.
- The request is not from the clinic's admin, or not in a ticket.
- The appointments were cancelled, not deleted: the clinic restores those from its day view.

## Roles

| Role | Who | What they do |
|---|---|---|
| Requester | The clinic's admin | Asks in a ticket, and confirms the result |
| Operator | A support engineer | Runs the steps below |
| Approver | The engineering on-call | Approves the restore in step 5 |

## Before you start

- [ ] The ticket names the clinic, the practitioner, the date range, and roughly when the appointments were deleted.
- [ ] You have the `appointments-restore` role in the admin console. Jordan Lee grants it; ask in the engineering channel.
- [ ] `halcyra-admin` 3.2 or later is installed, and you have signed in with `halcyra-admin login`, which opens your browser; there is no password or token to copy.
- [ ] You know who the engineering on-call is today: the on-call calendar, or (555) 010-0177.

## Steps

1. **Find the clinic's id** from the ticket's clinic name.

   ```console
   $ halcyra-admin clinics find "Riverside Physio"
   C-0412  Riverside Physio  Spokane, WA  admin: front@example.com
   ```

   You should see one clinic, whose admin's address matches the ticket's sender. If you see several, match on that address.

2. **List the deleted appointments** in the range the clinic gave.

   ```console
   $ halcyra-admin appointments deleted --clinic C-0412 --from 2026-11-16 --to 2026-11-20
   38 deleted appointments, deleted 2026-11-13 15:02–15:04 UTC by user U-8810
   ```

   You should see a count, and a deletion time that matches what the clinic told you.

3. **Check for conflicts** with appointments booked since the deletion.

   ```console
   $ halcyra-admin appointments restore --clinic C-0412 --from 2026-11-16 --to 2026-11-20 --dry-run
   38 to restore, 2 conflicts:
     2026-11-18 09:00 Dr Lin   now booked: A-552190
     2026-11-19 14:30 Dr Lin   now booked: A-553017
   ```

   You should see the number to restore and any conflicts. Conflicting slots are never overwritten.

4. **Ask the clinic about any conflicts** in the ticket: restore the rest and leave these, or stop.

   You should have their answer in the ticket before going on.

5. **Ask the on-call to approve** the restore. Paste the dry run's output in the ticket and assign it to them.

   You should see their approval in the ticket. Do not go on without it.

6. **Run the restore,** with the ticket number.

   ```console
   $ halcyra-admin appointments restore --clinic C-0412 --from 2026-11-16 --to 2026-11-20 --skip-conflicts --ticket SUP-20931
   Restored 36 of 38. Skipped 2 conflicts. Patients notified: 0.
   ```

   You should see "Restored", the count you expected, and "Patients notified: 0". Restoring never messages patients.

7. **Check one restored appointment** in the clinic's day view, using "View as clinic" in the admin console.

   You should see it at its original time, with its patient and notes.

## If a step fails

| What you see | What to do | Who to call |
|---|---|---|
| "Permission denied" | Stop: you do not have the role yet | Jordan Lee |
| `0 deleted appointments` | Check the dates with the clinic; the range is in the clinic's time zone | Nobody |
| More than 500 to restore | Stop, and run it with the on-call | Engineering on-call, (555) 010-0177 |
| The restore stops partway with an error | Do not run it again. Paste the output in the ticket | Engineering on-call, (555) 010-0177 |
| "Patients notified" is not 0 | Tell the clinic at once that patients may have been messaged | Jordan Lee |

## Afterwards

- [ ] Ask the clinic's admin to confirm the appointments look right, in the ticket.
- [ ] Record in the ticket: the commands run, their output, who approved, and the clinic's confirmation.
- [ ] Remove the `appointments-restore` role if it was granted only for this restore.

## Owner and next review

Jordan Lee owns this procedure. Its next review is on **Wednesday, February 10, 2027**, or sooner if the restore command changes: someone runs every step on staging. Comment on any step that was wrong or unclear.

## Changes

| Date | Change | By |
|---|---|---|
| November 10, 2026 | Added the dry run (step 3) and the on-call approval (step 5); tested on staging | Morgan Ellis |
| August 4, 2026 | First version | Jordan Lee |
