/** Presentation only: each sport owns the meaning and lifecycle of its action. */
export class PowerBar {
  static steps(elapsed: number, maximum: number): number {
    if (!Number.isFinite(elapsed) || !Number.isFinite(maximum) || maximum <= 0) return 0;
    return Math.floor(Math.max(0, Math.min(1, elapsed / maximum)) * 10);
  }

  static render(label: string, color: string, filled: number, suffix = ""): string {
    const count = Math.max(0, Math.min(10, Math.floor(Number.isFinite(filled) ? filled : 0)));
    return `${color}${label} §f[${color}${"█".repeat(count)}§7${"░".repeat(10 - count)}§f]${suffix ? ` ${suffix}` : ""}`;
  }
}
