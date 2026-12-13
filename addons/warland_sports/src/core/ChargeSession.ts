import { ChargeClock } from "./ChargeClock.js";

/** Idempotent release preserves the original power while a sport retries an action. */
export class ChargeSession {
  readonly clock: ChargeClock;
  private releasedAt: number | undefined;

  constructor(startedAt: number, maximumTicks: number) {
    this.clock = new ChargeClock(startedAt, maximumTicks);
  }

  release(now: number): number {
    if (this.releasedAt === undefined) this.releasedAt = this.clock.elapsed(now);
    return this.releasedAt;
  }

  ready(now: number): boolean {
    return this.releasedAt !== undefined || this.clock.isFull(now);
  }

  actionTicks(now: number): number {
    return this.releasedAt ?? Math.min(this.clock.maximumTicks, this.clock.elapsed(now));
  }
}
