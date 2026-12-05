// SPDX-License-Identifier: Apache-2.0
// A cache bounded by the characters it holds, least recently used first to go, for what a draft save reads of its base (SPEC §11).

/**
 * A function instance saves drafts at 256 MiB, and an HTML entry can be 25 MB,
 * so a cache bounded by its count of entries could hold more than the
 * instance has. This one is bounded by size: by the total, and by what any
 * one entry may be. A value larger than that is never kept, and a read
 * makes its entry the last to go.
 */
export class SizedCache<V> {
  private readonly entries = new Map<string, { value: V; size: number }>();
  private held = 0;

  constructor(
    /** The most the cache holds, summed over its entries. */
    readonly maxTotal: number,
    /** The most one entry may be; a larger one is not kept. */
    readonly maxEntry: number,
  ) {}

  get(key: string): V | undefined {
    const entry = this.entries.get(key);
    if (entry === undefined) return undefined;
    // A Map iterates in insertion order, so the first key is the least recently used.
    this.entries.delete(key);
    this.entries.set(key, entry);
    return entry.value;
  }

  set(key: string, value: V, size: number): void {
    const previous = this.entries.get(key);
    if (previous !== undefined) {
      this.entries.delete(key);
      this.held -= previous.size;
    }
    if (size > this.maxEntry) return;
    this.entries.set(key, { value, size });
    this.held += size;
    for (const [oldest, entry] of this.entries) {
      if (this.held <= this.maxTotal) break;
      this.entries.delete(oldest);
      this.held -= entry.size;
    }
  }

  /** What the cache holds now, summed. */
  get total(): number {
    return this.held;
  }

  has(key: string): boolean {
    return this.entries.has(key);
  }

  clear(): void {
    this.entries.clear();
    this.held = 0;
  }
}
