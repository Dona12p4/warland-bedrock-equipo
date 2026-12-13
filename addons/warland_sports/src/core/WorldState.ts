export interface PropertyStore {
  getDynamicProperty(key: string): unknown;
  setDynamicProperty(key: string, value: number | string): void;
}

/** Pending writes stay authoritative until the world accepts them. */
export class WorldState {
  private readonly pending = new Map<string, number | string>();
  private readonly cache = new Map<string, number | string>();

  constructor(private readonly store: PropertyStore) {}

  set(key: string, value: number | string): void {
    this.cache.set(key, value);
    this.pending.set(key, value);
    this.flush(key);
  }

  number(key: string, fallback = 0): number {
    const value = this.read(key);
    return typeof value === "number" && Number.isFinite(value) ? value : fallback;
  }

  string(key: string, fallback = ""): string {
    const value = this.read(key);
    return typeof value === "string" ? value : fallback;
  }

  retryPending(): void {
    for (const key of this.pending.keys()) this.flush(key);
  }

  hasPending(key: string): boolean { return this.pending.has(key); }

  private flush(key: string): void {
    const value = this.pending.get(key);
    if (value === undefined) return;
    try {
      this.store.setDynamicProperty(key, value);
      this.pending.delete(key);
    } catch { /* Retried on the next read or write. */ }
  }

  private read(key: string): unknown {
    if (this.pending.has(key)) {
      const value = this.pending.get(key);
      this.flush(key);
      return value;
    }
    try {
      const value = this.store.getDynamicProperty(key);
      if (typeof value === "number" || typeof value === "string") this.cache.set(key, value);
      return value ?? this.cache.get(key);
    } catch { return this.cache.get(key); }
  }
}
