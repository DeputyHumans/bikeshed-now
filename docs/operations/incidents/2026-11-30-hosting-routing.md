# 2026-11-30: Hosting stopped reaching Cloud Run for three minutes

## Impact and evidence

Between about 17:24 and 17:28 UTC, signing in failed with "Could not establish a secure session. Try signing in again.", and documents showed "Internal server error". Neither message came from a function. The first is the app's own, shown when `POST /session` fails without an answer from the function. The second appears nowhere in the source.

No request that failed reached Cloud Run. There were no 5xx in the request logs, none in `run.googleapis.com/request_count`, nothing in stderr and nothing in the system logs. A sign-in that Firebase Auth completed at 17:25:43 was followed by no `/session` request at all. The one at 17:27:41 went through. Documents that did reach the content proxy were served the same bytes as an hour earlier.

The hosted health probe, which takes the same path as a reader, recorded the incident. It failed from Virginia from 17:24:30 to 17:27:20 and from Europe for about two minutes in the same window. The direct probe, which calls the function without Hosting, and the landing page, which Hosting serves without a function, passed throughout. A hosted-only failure points at Hosting's route to Cloud Run. Oregon and Europe also each lost one minute at about 15:50 the same day.

The provider posted no incident. Hosting is not linked to Cloud Logging here, so its own error responses were never recorded, and its root cause is **unconfirmed**. The same signature, with Virginia losing two minutes, appeared on 2026-11-11, the day Firebase posted elevated 502s on Hosting's dynamic content.

## Why nobody was alerted

The availability alert on each probe needs two regions failing for two consecutive minutes. Virginia and Europe overlapped for less than that. The backend-errors alert counts Cloud Run's 5xx, of which there were none.

## Follow-up

- Hold availability to 99.9% over 30 days, with one SLO per region on the hosted probe. A single SLO across regions would have scored this incident 100%, because a window counts as good if any region passed. Email when one region has two bad minutes within an hour. See [Monitoring](../monitoring.md).
- Linking Hosting to Cloud Logging would record the edge's own errors. It is a console setting, left to the operator.
