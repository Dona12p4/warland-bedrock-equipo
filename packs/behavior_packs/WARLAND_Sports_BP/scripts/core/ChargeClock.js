/** Timing shared by charged actions; execution and cancellation belong to the sport. */
export class ChargeClock {
    constructor(startedAt, maximumTicks) {
        this.startedAt = startedAt;
        this.maximumTicks = maximumTicks;
        if (!Number.isFinite(startedAt) || !Number.isFinite(maximumTicks) || maximumTicks <= 0) {
            throw new RangeError("ChargeClock requires a valid start and positive duration");
        }
    }
    elapsed(now) {
        return Math.max(0, now - this.startedAt);
    }
    isFull(now) {
        return this.elapsed(now) >= this.maximumTicks;
    }
}
