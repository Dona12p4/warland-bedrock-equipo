/** Camera movement during a charge, shared by sports with curved shots. */
export class TurnCurve {
    constructor(start) {
        this.start = start;
        this.accumulated = 0;
        this.last = start;
    }
    static delta(from, to) {
        let delta = to - from;
        while (delta > 180)
            delta -= 360;
        while (delta < -180)
            delta += 360;
        return delta;
    }
    observe(yaw) {
        const delta = TurnCurve.delta(this.last, yaw);
        if (Math.abs(delta) > 0.4 && Math.abs(delta) < 45)
            this.accumulated += delta;
        this.last = yaw;
    }
    get turn() { return this.accumulated; }
    strength(yaw) {
        const turn = Math.abs(this.accumulated) > 1.5 ? this.accumulated : TurnCurve.delta(this.start, yaw);
        return Math.abs(turn) > 1.5 ? Math.sign(turn) * Math.min(1.5, Math.abs(turn) / 12) : 0;
    }
}
