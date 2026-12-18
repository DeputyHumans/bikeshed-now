// SPDX-License-Identifier: Apache-2.0
// Work run a few at a time: a folder's cascade, a publish's staged uploads (SPEC §13, §24)

/**
 * Run `fn` over `items`, at most `limit` at once. After the first failure no
 * more start; every one already started is waited for, and then that failure
 * is thrown, so nothing is still writing once the caller hears that it failed.
 */
export async function eachBounded<T>(items: readonly T[], fn: (item: T, index: number) => Promise<unknown>, limit: number): Promise<void> {
  const state: { next: number; failure: { error: unknown } | null } = { next: 0, failure: null };
  const worker = async (): Promise<void> => {
    while (state.failure === null && state.next < items.length) {
      const index = state.next++;
      try {
        await fn(items[index], index);
      } catch (error) {
        state.failure ??= { error };
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(Math.max(1, limit), items.length) }, worker));
  if (state.failure) throw state.failure.error;
}
