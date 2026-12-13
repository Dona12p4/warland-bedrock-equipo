import { ChargeClock } from "./ChargeClock.js";
/** Idempotent release preserves the original power while a sport retries an action. */
export class ChargeSession {
    constructor(startedAt, maximumTicks) {
        this.clock = new ChargeClock(startedAt, maximumTicks);
    }
    release(now) {
        if (this.releasedAt === undefined)
            this.releasedAt = this.clock.elapsed(now);
        return this.releasedAt;
    }
    ready(now) {
        return this.releasedAt !== undefined || this.clock.isFull(now);
    }
    actionTicks(now) {
        return this.releasedAt ?? Math.min(this.clock.maximumTicks, this.clock.elapsed(now));
    }
}
