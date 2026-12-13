/** Camera movement during a charge, shared by sports with curved shots. */
export class TurnCurve {
  private last: number;
  private accumulated = 0;
  constructor(private readonly start: number) { this.last = start; }

  private static delta(from: number, to: number): number {
    let delta = to - from;
    while (delta > 180) delta -= 360;
    while (delta < -180) delta += 360;
    return delta;
  }

  observe(yaw: number): void {
    const delta = TurnCurve.delta(this.last, yaw);
    if (Math.abs(delta) > 0.4 && Math.abs(delta) < 45) this.accumulated += delta;
    this.last = yaw;
  }

  get turn(): number { return this.accumulated; }

  strength(yaw: number): number {
    const turn = Math.abs(this.accumulated) > 1.5 ? this.accumulated : TurnCurve.delta(this.start, yaw);
    return Math.abs(turn) > 1.5 ? Math.sign(turn) * Math.min(1.5, Math.abs(turn) / 12) : 0;
  }
}
