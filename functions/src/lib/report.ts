// SPDX-License-Identifier: Apache-2.0
// Report an error a handler caught and answered for, before the answer goes (SPEC §15, ADR 0059).

import * as Sentry from "@sentry/node";

/**
 * A handler that catches an error and answers 500 never throws, so Sentry's
 * wrapper around it sees nothing. This reports it, and waits for the report to
 * leave, at most two seconds: once the response is sent, Cloud Run may give the
 * instance no CPU to send anything with. It never throws and never changes the
 * response; without a DSN it does nothing (instrument.ts).
 */
export async function reportError(error: unknown, where: string): Promise<void> {
  try {
    Sentry.captureException(error, { tags: { where } });
    await Sentry.flush(2000);
  } catch {
    /* A report that cannot be made is not the caller's failure. */
  }
}
