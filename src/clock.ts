export const STEP = 1 / 60;

export class FixedClock {
  private carry = 0;

  advance(elapsed: number, rate: number, step: (dt: number) => void) {
    if (!Number.isFinite(elapsed) || !Number.isFinite(rate) || rate < 0) return;
    this.carry += Math.min(Math.max(0, elapsed), 0.1) * rate;
    while (this.carry >= STEP) {
      step(STEP);
      this.carry -= STEP;
    }
  }

  reset() { this.carry = 0; }
}
