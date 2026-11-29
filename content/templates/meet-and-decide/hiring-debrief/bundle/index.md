<!-- SPDX-License-Identifier: Apache-2.0 -->

# Hiring debrief: senior data engineer, Wanjiru Kamau

For the panel that interviewed for Halcyra's senior data engineer role, and the hiring manager who decides: the decision and its reason, each interviewer's view as given before discussion, and the evidence against each criterion. Confidential to the panel and the recruiter.

- **Role:** senior data engineer, data platform team, requisition DP-07
- **Candidate:** Wanjiru Kamau
- **Interviews:** Monday, November 30, 2026
- **Debrief:** Tuesday, December 1, 2026, 40 minutes, facilitated by Beatriz Santos, recruiter
- **Panel:** Diego Fernández (hiring manager), Hyun-woo Lim (coding), Fatima Benali (system design), Aroha Ngata (working with others)
- **Criteria and scale:** agreed by the panel on November 20, before any interview
- **Notes:** from the debrief's transcript, checked by Beatriz Santos

## Decision

**Offer, at senior level.** Decided by Diego Fernández at [00:36:12], with all four interviewers in support.

The reason, as Diego gave it: strong evidence on the two criteria the panel weighted most, recovering pipelines from failure and explaining trade-offs; the testing gap is one the team can coach. [00:36:40]

## Views given before discussion

Beatriz asked each interviewer for a recommendation and its evidence before anyone discussed the candidate. Recorded as given, in that order.

1. **Hyun-woo Lim, coding: hire.** "The SQL was right first time, and the window function was the right call." [00:03:30] Two tests written where Hyun-woo expected five.
2. **Fatima Benali, system design: strong hire.** Designed a pipeline that replays from a checkpoint after a failure, without being asked. [00:07:15]
3. **Aroha Ngata, working with others: hire.** Described a disagreement over a schema change, settled by a two-week trial the candidate proposed. [00:10:48]
4. **Diego Fernández, hiring manager: hire.** Asked to explain partitioning to someone outside engineering, the candidate first asked what the listener already knew, then used an example Diego "could repeat to the clinics team tomorrow." [00:13:20]

## Evidence by criterion

Ratings are the panel's, on the scale agreed on November 20: strong evidence, some evidence, no evidence, evidence against.

| Criterion | Evidence, and who saw it | Panel's rating |
|---|---|---|
| Designs pipelines that recover from failure | Replay from checkpoints; idempotent writes; named what would still be lost. Seen by Fatima. | Strong evidence |
| Writes clear, tested SQL and Python | Correct SQL first time; two tests where five were needed. Seen by Hyun-woo. | Some evidence |
| Explains trade-offs outside engineering | Asked what the listener knew; explained partitioning by example. Seen by Diego. | Strong evidence |
| Works through disagreement | A schema dispute settled by a trial the candidate proposed. Seen by Aroha. | Some evidence |

## Discussion

- Fatima and Hyun-woo differed on whether the testing gap matters at senior level. Fatima: "the design showed testing thinking, even if the code didn't." [00:21:05] Hyun-woo kept the rating at some evidence.
- Aroha asked for evidence of disagreeing with a manager rather than a peer. These interviews have none; Beatriz will ask for it in references. [00:26:40]
- Nobody changed their recommendation.

## Next steps

| Action | Owner | By |
|---|---|---|
| Take up references, one of them a former manager | Beatriz Santos | December 4 |
| Prepare the offer at senior level | Diego Fernández | December 7 |
| Draft a testing goal for the first 90 days, for use if the offer is accepted | Hyun-woo Lim | December 11 |
