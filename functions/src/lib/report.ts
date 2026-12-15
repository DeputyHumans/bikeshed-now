// SPDX-License-Identifier: Apache-2.0
// Report an error a handler caught and answered for, and send what was recorded before the answer or the run ends (SPEC §15, ADR 0059).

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

/**
 * Wait for what was recorded to leave, at most two seconds. A scheduled run
 * has no caller waiting on it, and once it returns the instance may get no CPU
 * to send its counts with. It never throws; without a DSN it does nothing.
 */
export async function flushReports(): Promise<void> {
  try {
    await Sentry.flush(2000);
  } catch {
    /* A flush that cannot be made is not the run's failure. */
  }
}
