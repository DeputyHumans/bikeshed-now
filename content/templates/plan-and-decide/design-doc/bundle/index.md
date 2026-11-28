<!-- SPDX-License-Identifier: Apache-2.0 -->

# Design: reminder delivery with safe retries and a second provider

For Halcyra's engineers reviewing, by Wednesday, December 9, 2026, how reminders are retried without sending twice, and how they keep going when our SMS and email provider is down.

- **Author:** Morgan Ellis, engineering
- **Reviewers:** Jordan Lee (engineering lead), Jules Moreau (support lead)
- **Status:** in review
- **Updated:** Wednesday, December 2, 2026
- **Related:** [Post-incident review, November 18](https://example.com/halcyra/incidents/2026-11-18), ticket REM-412

## Summary

Every attempt to send a reminder carries one idempotency key, so a retry after a timeout cannot become a second message. An attempt whose outcome is unknown is checked with the provider before anything is resent. When Provider A is down, reminders that were never accepted move to Provider B, our new fallback. Nothing ever goes to both providers for the same reminder while either attempt might have succeeded.

## Context

Halcyra sends appointment reminders for 410 clinics: 1.9 million in October 2026, 82% by SMS and 18% by email, all through Provider A.

| Provider A, October 2026 | Share of send requests |
|---|--:|
| Accepted on the first request | 99.71% |
| Timed out after 10 s | 0.21% |
| Returned a 5xx error | 0.08% |

Source: our send log, October 1 to 31, UTC.

Until October we never retried, so a timed-out reminder was lost. On October 20 we added up to two retries, without an idempotency key. On November 18, Provider A accepted requests but answered them only after our 10 s timeout, and 6,214 patients got the same reminder twice (see the post-incident review). Retries are switched off again; lost reminders are back.

## Goals and non-goals

**Goals**

- No patient gets the same reminder twice because of a retry.
- A reminder that Provider A did not accept is retried, and reaches the patient within 15 minutes of its planned time.
- When Provider A is unavailable for more than two minutes, reminders go through Provider B.

**Non-goals**

- Sending through both providers at once to save money or compare them.
- Changing what a reminder says, when it is planned, or which channel a patient chose.
- Delivery receipts for email, which neither provider gives reliably.
- Reminders sent by clinics from their own SMS numbers, which go through a separate path.

## The design

### Components

```text
 reminder planner ──► send queue ──► sender ──► Provider A   (primary)
                          ▲            │   └──► Provider B   (fallback, circuit open only)
                          │            ▼
                      retry timer   reminder_attempts table ◄── status checker
```

- **Sender** takes a reminder from the queue, writes an attempt row with status `sending`, and calls the provider.
- **Status checker** runs every minute for attempts left `unknown`, and asks the provider what happened to that key.
- **Circuit breaker** in the sender opens for Provider A after 20 failed requests in 60 s, and closes after two minutes of successful probes.

### Data

```sql
CREATE TABLE reminder_attempts (
  reminder_id          uuid        NOT NULL,
  attempt              smallint    NOT NULL,
  provider             text        NOT NULL CHECK (provider IN ('provider-a', 'provider-b')),
  idempotency_key      text        NOT NULL,
  status               text        NOT NULL CHECK (status IN ('sending', 'accepted', 'rejected', 'unknown')),
  provider_message_id  text,
  sent_at              timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (reminder_id, attempt)
);

-- At most one attempt per reminder may ever be accepted.
CREATE UNIQUE INDEX reminder_attempts_one_accepted
  ON reminder_attempts (reminder_id)
  WHERE status = 'accepted';
```

The idempotency key is the reminder's id and channel, `"<reminder_id>:<channel>"`, the same for every attempt at that reminder.

### Interfaces

Both providers are wrapped in one interface, so the sender never branches on which it is talking to:

```typescript
type Channel = "sms" | "email";
type ProviderId = "provider-a" | "provider-b";

interface SendRequest {
  /** The same for every attempt at one reminder, so a provider can drop a repeat. */
  idempotencyKey: string;
  channel: Channel;
  to: string;
  body: string;
}

type SendResult =
  | { kind: "accepted"; providerMessageId: string }
  | { kind: "rejected"; reason: string } // permanent: a bad number, or the patient opted out
  | { kind: "unknown"; reason: string }; // a timeout or a 5xx: it may or may not have been sent

interface ReminderProvider {
  id: ProviderId;
  send(request: SendRequest): Promise<SendResult>;
  /** What the provider did with a key, or null if it has no record of it. */
  lookup(idempotencyKey: string): Promise<SendResult | null>;
}
```

Provider A accepts an `Idempotency-Key` header and drops a repeated key for 24 hours, and answers a lookup by key, according to its API documentation (read November 24, 2026). Provider B has neither; its wrapper keeps the key in our own table and never sends a key it has already sent.

### The retry rule

Pseudocode, not the implementation:

```text
on result of attempt n for reminder r:
  accepted  -> mark accepted; done
  rejected  -> mark rejected; tell the clinic; done
  unknown   -> mark unknown; wait for the status checker:
                 lookup says accepted  -> mark accepted; done
                 lookup says not found -> retry with the same key (n + 1), at most 3 attempts
                 lookup fails          -> try again next minute, for up to 10 minutes,
                                          then retry with the same key
  provider A circuit open and r has no attempt that is accepted or unknown
            -> send through provider B with the same key
```

### Failure modes

| What fails | What we see | What happens |
|---|---|---|
| Provider A times out but sends | `unknown`, then the lookup says accepted | Marked accepted; nothing resent |
| Provider A times out and does not send | `unknown`, then the lookup says not found | Resent with the same key, up to 3 attempts |
| Provider A is down | 20 failures in 60 s; circuit opens | New reminders go to Provider B; `unknown` ones wait for a lookup |
| Provider A's lookup is down too | Lookups fail | After 10 minutes, resent to Provider A with the same key, which it drops if it already sent it |
| Provider B is down while A is down | Both fail | Reminders wait in the queue; support is paged after 5 minutes |
| Two senders take the same reminder | Both write attempt rows | The unique index lets only one become `accepted`; the other attempt never calls a provider again |

## Alternatives rejected

| Alternative | Why we rejected it |
|---|---|
| Retry without an idempotency key, with a longer timeout | A longer timeout makes duplicates rarer, not impossible; November 18's answers took up to 41 s |
| Send through both providers and cancel the slower one | Neither provider can cancel an SMS once it is queued, so every reminder risks going twice |
| Move everything to Provider B | It sends from fewer US numbers and has no idempotency keys; it costs 18% more per message at our volume |
| No retries at all, as today | Loses about 5,500 reminders a month, at October's timeout and error rates |

## Security and privacy

- Reminders hold a patient's first name, the clinic's name and the appointment time, nothing clinical. Provider B receives the same fields as Provider A, under the data processing terms Sasha Ivanova is signing.
- Attempt rows keep no message body, only ids and statuses, and are deleted after 90 days.
- Provider B's API key is stored in the secret manager under `reminders/provider-b`, and only the sender's service account can read it.

## Rollout and rollback

| Date | Step | Check before the next step |
|---|---|---|
| December 14 | Keys on Provider A; retries still off | No change in send rate or errors |
| December 15 | Retries on for 5% of clinics | Zero duplicate reminders in the send log for 24 hours |
| December 17 | Retries on for every clinic | Zero duplicates; lost reminders under 0.01% |
| January 5 | Provider B as fallback, circuit breaker on | One planned failover in staging and one in production at 03:00 UTC |

**Rollback:** turn off the `reminders.retry_v2` flag. The sender goes back to one attempt with no retries, which is how it runs today. The attempts table stays, unused.

## Testing

- Unit tests for the retry rule, one per row of the failure modes table.
- Contract tests against both providers' sandboxes, including a repeated idempotency key.
- In staging, a fault injector makes Provider A accept a request and answer after 30 s. Passes when no reminder is sent twice across 10,000 sends.
- A load test at 18,600 reminders a minute, three times our busiest minute so far (6,200, on October 5 at 13:00 UTC).

## Open questions

| Question | Decider | Answer by |
|---|---|---|
| Is 15 minutes late acceptable for a reminder planned 24 hours ahead? | Jules Moreau | December 7 |
| Should a reminder that fails on both providers be shown to the clinic? | Jordan Lee | December 9 |

## Decision log

| Date | Decision | Who |
|---|---|---|
| November 23, 2026 | Keep retries off until the keys ship | Jordan Lee |
| November 30, 2026 | Provider B as fallback only, never in parallel | Jordan Lee, Morgan Ellis |
| December 2, 2026 | Fail over only reminders with no accepted or unknown attempt | Morgan Ellis |
