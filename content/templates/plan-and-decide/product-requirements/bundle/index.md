<!-- SPDX-License-Identifier: Apache-2.0 -->

# Product requirements: a waitlist for cancelled appointments

For Halcyra's product, design and engineering leads, signing off by Friday, December 18, 2026 what we build so that clinics fill 40% of same-day cancellations from a waitlist, in time for a launch on February 15, 2027.

- **Author:** Chris Novak, chief executive, acting as product lead
- **Sign-off by:** Friday, December 18, 2026
- **Status:** draft, open for comments
- **Related:** [Interview notes](https://example.com/halcyra/research/waitlist), [Cancellations dashboard](https://example.com/halcyra/dashboards/cancellations)

## Problem

When a patient cancels on the day, the clinic usually loses the slot. Front-desk staff phone patients who asked to come in sooner, from a paper list or memory, and most slots stay empty.

| Same-day cancellations, October 2026 | Count |
|---|--:|
| Across all 410 clinics | 3,380 |
| Refilled by the clinic | 304 (9%) |
| Left empty | 3,076 (91%) |

- At $85 a typical session, the empty slots were worth about $261,000 to our clinics in October.
- In 12 interviews in November, 10 front-desk leads said they keep a list of patients who want an earlier slot, and 9 said they rarely have time to phone it.
- Phoning takes them a median of 14 minutes per cancellation, timed at six clinics.
- "Waitlist" is the most requested feature in support emails this year: 212 requests from 96 clinics.

## Users and what they are trying to do

| Who | What they are trying to do |
|---|---|
| Front-desk staff | Fill a cancelled slot quickly, without phoning down a list while patients wait at the desk |
| Patients on a waitlist | Get an earlier appointment, and be told only about slots they can actually take |
| Practitioners | Keep their day full, without double bookings |
| Clinic owners | Recover lost revenue, and see whether the waitlist works |

## Goals and success measures

| Measure | Baseline | Target | By |
|---|--:|--:|---|
| Same-day cancellations refilled, at clinics using the waitlist | 9% | 40% | May 31, 2027 |
| Front-desk time per refilled slot | 14 min | 3 min | May 31, 2027 |
| Clinics with the waitlist turned on | 0 | 150 | March 31, 2027 |
| Waitlist offers that lead to a double booking | not measured | 0 | from launch |

Baselines are from October 2026's appointment data and the November time study. We measure each target from the appointment data, monthly, by clinic.

## Requirements

| ID | Requirement | Must or should | How we test it |
|---|---|---|---|
| R1 | A patient can join a clinic's waitlist from the booking page, for one practitioner or any, and for the times of day they can come. | Must | When a patient joins for "Dr Lin, mornings", then the clinic's waitlist shows them with those choices. |
| R2 | Front-desk staff can add a patient to the waitlist from the appointment screen. | Must | When staff add a patient, then the patient gets a confirmation by their chosen channel. |
| R3 | When an appointment is cancelled, the matching patients on the waitlist are offered the slot by SMS or email. | Must | When a slot matching three waitlisted patients is cancelled, then all three get an offer within one minute. |
| R4 | The first patient to accept gets the slot; the others are told it has gone. | Must | When two patients accept within a second, then exactly one is booked and the other is told the slot was taken. |
| R5 | An offer expires after a time the clinic sets, 15 minutes by default. | Must | When nobody accepts within 15 minutes, then the offer closes and the slot shows as free. |
| R6 | A slot is never offered once it starts in under the clinic's minimum notice, one hour by default. | Must | When a slot starts in 50 minutes, then no offer is sent. |
| R7 | The clinic can turn the waitlist on or off, and nothing is sent while it is off. | Must | When the waitlist is off, then a cancellation sends no offer. |
| R8 | A patient leaves the waitlist with one tap from any offer, or automatically once booked earlier. | Must | When a patient taps "Remove me", then they get no further offers from that clinic. |
| R9 | Staff see, for each cancellation, who was offered it and who took it. | Should | When staff open a refilled slot, then its offer history is listed with times. |
| R10 | Clinic owners see a monthly report of slots refilled and revenue recovered. | Should | When an owner opens Reports, then the waitlist month shows refilled slots and their value. |
| R11 | Offers respect each patient's quiet hours, 21:00 to 08:00 in the clinic's time zone by default. | Should | When a slot is cancelled at 22:00 for the next afternoon, then the offer is sent at 08:00. |
| R12 | Offers are sent in the patient's preferred language where the clinic has a translation. | Should | When a patient prefers Spanish and the clinic has the Spanish text, then the offer is in Spanish. |

## User flows

**A cancellation is refilled.**

1. A patient cancels a 14:00 slot at 09:30, by phone or online.
2. Halcyra finds the waitlisted patients who match the practitioner and time of day (R3).
3. Each gets an SMS: "A 14:00 slot with Dr Lin is free today. Reply YES to take it, by 09:45."
4. The first YES books the slot (R4); the clinic sees it on the day view, and the others are told it has gone.

**No one accepts.**

1. The offer expires at 09:45 (R5), and the slot shows as free.
2. Staff can offer it again or book it by hand; the history shows who was asked (R9).

## Out of scope

- Charging a patient to join a waitlist, or a deposit to accept an offer.
- Offering slots at a different clinic or location.
- Ranking the waitlist by anything other than when the patient joined.
- Group sessions and classes, which have their own booking flow.

## Open questions

| Question | Owner | Answer by |
|---|---|---|
| Do we offer to everyone at once (as written), or one patient at a time? | Chris Novak | December 11 |
| Can a clinic choose to offer only to existing patients? | Noor Haddad, from clinic interviews | December 11 |
| Which SMS sender do offers come from: the clinic's number or ours? | Jordan Lee | December 16 |

## Release plan

| Date | What happens |
|---|---|
| January 18, 2027 | Beta with 10 clinics that asked for it, R1 to R8 only |
| February 1, 2027 | Beta review: refill rate, double bookings, support questions |
| February 15, 2027 | Available to every clinic, off by default; R9 and R10 if ready |
| March 31, 2027 | Review against the success measures |

## Sign-off

| Role | Name | Signed off |
|---|---|---|
| Product | Chris Novak | Not yet |
| Design | Chris Novak, until the product designer we are hiring starts | Not yet |
| Engineering | Jordan Lee | Not yet |

Sign off with a comment on this section. A change to a requirement after sign-off keeps its ID and says what changed.
