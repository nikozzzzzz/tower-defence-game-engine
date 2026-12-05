export const STEP = 1 / 60;
const MAX_STEPS_PER_ADVANCE = 30;

export class FixedClock {
  private carry = 0;

  advance(elapsed: number, rate: number, step: (dt: number) => void) {
    if (!Number.isFinite(elapsed) || !Number.isFinite(rate) || rate < 0) return;
    const scaled = Math.min(Math.max(0, elapsed), 0.1) * rate;
    this.carry += Math.min(scaled, MAX_STEPS_PER_ADVANCE * STEP);
    for (let i = 0; i < MAX_STEPS_PER_ADVANCE && this.carry >= STEP; i++) {
      this.carry -= STEP;
      step(STEP);
    }
  }

  reset() { this.carry = 0; }
}
