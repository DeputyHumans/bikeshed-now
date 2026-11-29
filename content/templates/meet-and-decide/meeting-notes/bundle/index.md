<!-- SPDX-License-Identifier: Apache-2.0 -->

# Weekly product meeting: December 1, 2026

For everyone at Halcyra's weekly product meeting, and those who missed it: what was decided, who does what by when, and what is still open.

- **When:** Tuesday, December 1, 2026, 10:00 to 10:45 Pacific
- **Chair:** Chris Novak
- **Attended:** Chris Novak, Jordan Lee, Noor Haddad, Morgan Ellis, Jules Moreau
- **Absent:** Sasha Ivanova
- **Notes:** taken from the call's transcript and checked by Chris Novak

## Decisions

1. **The waitlist beta starts on January 18,** with ten clinics that asked for it. Decided by Chris.
2. **Waitlist offers go to everyone who matches at once,** and the first to accept gets the slot, as the requirements say. Decided by Chris, closing that open question.
3. **Reminder retries stay off** until the idempotency keys in the design doc ship. Confirmed by Jordan.

## Actions

| Action | Owner | Due |
|---|---|---|
| Send the reminder design doc out for review | Morgan Ellis | December 2 |
| Mark the offers question answered in the waitlist requirements | Chris Novak | December 3 |
| Saved replies for clinics asking about the duplicate reminders | Jules Moreau | December 4 |
| Choose the ten beta clinics and invite them | Noor Haddad | December 8 |
| Ask Sasha to confirm Provider B's data processing terms | Chris Novak | December 8 |
| Propose a date for the waitlist webinar | Noor Haddad | December 15 |

## Notes

### Duplicate reminders, November 18

- Jordan: the post-incident review is published, with five actions; two are done.
- Jules: 31 clinics wrote in about it; all have had an answer. Four asked whether it will happen again.
- Morgan: the fix is idempotency keys on every attempt; the design doc goes out tomorrow.

### Waitlist

- Noor: 14 clinics have asked to join the beta. She will pick ten across small and large clinics.
- Chris: offering to everyone at once is simpler for clinics to explain to patients. Jordan agreed, provided only one patient can ever win a slot.
- Jules asked who answers patients who reply to an offer after the slot is gone. Not decided; see open questions.

### Support queue

- Noor: the help desk proposal is with the deciders, for an answer by December 11. Sasha has questions about the vendor's data terms.

## Open questions

| Question | Who will answer | By |
|---|---|---|
| Who answers patients who reply to an offer after the slot has gone: the clinic or our support? | Jules Moreau | December 8 |
| Can a clinic choose to offer slots only to existing patients? | Noor Haddad | December 11 |

## Next meeting

Tuesday, December 8, 2026, 10:00 Pacific. Chris chairs; the waitlist beta clinics are the first item.
