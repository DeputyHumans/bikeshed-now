<!-- SPDX-License-Identifier: Apache-2.0 -->

# Payments team retrospective: November 16 to 27, 2026

For Selvara's payments team, and for the next retrospective, which opens by checking the changes agreed here: last time's changes checked, what went well, what did not and why, and the changes the team commits to.

- **Held:** Friday, November 27, 2026, 50 minutes
- **Facilitator:** Ngozi Eze
- **Team:** Kofi Boateng, Lucía Fernández, Mikael Virtanen, Hana Dvořák, Ngozi Eze
- **Notes:** from the session's transcript, checked by Ngozi Eze. Points are recorded without who raised them, as the team agreed at the start.

## Last time's changes, checked

| Change from November 13 | Done? | Did it help? |
|---|---|---|
| Review pull requests within one working day. Owner: Mikael Virtanen | Yes | Yes: "nothing waited more than a day this time." [00:03:12] |
| A written plan before any database migration. Owner: Hana Dvořák | Partly: two of three migrations | Too early to say |
| A demo for support every Thursday. Owner: Lucía Fernández | No: dropped after the first week | Not known; moved to Tuesdays, below. [00:06:40] |

## What went well

- The new checkout ran at 10 per cent of customers for two weeks with no rise in failed payments.
- Pairing on the gift card timeout found its cause in a day.
- Reviews were faster, as above.

## What did not

- The gift card balance check still times out under load, which puts the gift card launch date at risk.
- Two of the five planned stories were not finished.
- The support demo lapsed.

## Why

Causes are conditions, never people.

- **The timeout:** the load test used a hundred gift cards, not the thousands customers hold at peak, and nobody owned the test data. [00:18:25]
- **Unfinished stories:** two days went to an unplanned fix after the payment provider changed its API on November 18. [00:24:10]
- **The demo:** Thursdays clash with the release, and no other slot was agreed. [00:29:55]

## Changes we commit to

Three at most, each with an owner and a way to tell at the next retrospective whether it worked.

| Change | Owner | How we will know |
|---|---|---|
| Load tests use gift card volumes copied from production | Kofi Boateng | The next load test report states its volumes |
| Keep one day a sprint free for unplanned provider work | Ngozi Eze | Unplanned work fits in it, or we say how far it ran over |
| Move the support demo to Tuesdays | Lucía Fernández | Two demos held by the next retrospective |

## Raised, not taken on this time

- Rotating who runs the release.
- A shared glossary of payment errors.

## Next retrospective

Friday, December 11, 2026. It opens with the three changes above.
