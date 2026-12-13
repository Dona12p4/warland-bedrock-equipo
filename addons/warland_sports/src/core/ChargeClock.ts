/** Timing shared by charged actions; execution and cancellation belong to the sport. */
export class ChargeClock {
  constructor(readonly startedAt: number, readonly maximumTicks: number) {
    if (!Number.isFinite(startedAt) || !Number.isFinite(maximumTicks) || maximumTicks <= 0) {
      throw new RangeError("ChargeClock requires a valid start and positive duration");
    }
  }

  elapsed(now: number): number {
    return Math.max(0, now - this.startedAt);
  }

  isFull(now: number): boolean {
    return this.elapsed(now) >= this.maximumTicks;
  }
}
