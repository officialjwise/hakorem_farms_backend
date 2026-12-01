/**
 * The owner dashboard's answers kept for a moment (FR-RPT-001, NFR-023, A-420): one answer per question (the branches
 * read, the exception scope, the day and the period), never per person, so a reader is only ever given what any reader
 * of exactly the same branches would be. Every request is still authorised before an answer is looked up. Kept in the
 * process, for at most `seconds` by the application's clock; at most MAX_ENTRIES questions, the oldest dropped first.
 * Zero seconds keeps nothing.
 */
export class DashboardCache<V> {
  static readonly MAX_ENTRIES = 200;
  private readonly entries = new Map<string, { readonly at: number; readonly value: V }>();

  constructor(private readonly seconds: number) {}

  /** The kept answer to the question, or a new one made by `make` and kept. */
  async answer(question: string, now: Date, make: () => Promise<V>): Promise<V> {
    if (this.seconds <= 0) return make();
    const kept = this.entries.get(question);
    if (kept !== undefined && now.getTime() - kept.at < this.seconds * 1_000) return kept.value;
    const value = await make();
    this.entries.delete(question);
    this.entries.set(question, { at: now.getTime(), value });
    while (this.entries.size > DashboardCache.MAX_ENTRIES) this.entries.delete(this.entries.keys().next().value!);
    return value;
  }
}
