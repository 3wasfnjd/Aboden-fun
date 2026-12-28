/** Multipliers relative to the original pickup on dry tarmac. */
export interface Handling {
  turn: number; brake: number; breakaway: number; roll: number;
  transfer: number; sand: number; damping: number;
}
const profile = (turn: number, brake: number, breakaway: number, roll: number,
  transfer: number, sand: number, damping: number): Handling =>
  ({ turn, brake, breakaway, roll, transfer, sand, damping });

export const handling: Record<string, Handling> = {
  shas: profile(1, 1, 1, 1, 1, 1, 1),
  lj70: profile(1.16, .98, 1.03, 1.22, 1.12, 1.05, .94),
  hilux83: profile(1.06, .91, 1.06, 1.02, 1.08, .86, .89),
  hilux09: profile(1.02, 1.03, 1.12, .98, .98, .98, 1.02),
  lexus: profile(.91, 1.15, 1.32, .72, .76, .91, 1.16),
  landcruiser: profile(.94, 1.04, 1.21, .93, .97, 1.38, 1.09),
  gmc: profile(.84, .83, 1.15, 1.05, 1.22, .85, .96),
};

export const setup = { airedDown: false, cargo: false };
export class Sand {
  depth = 0;
  bog = 0;
  reset() { this.depth = this.bog = 0; }
  step(dt: number, soft: number, speed: number, gas: number, reverse: boolean,
    weight: number, ability: number, low: boolean) {
    const support = ability * (low ? 1.5 : 1);
    const sink = soft * Math.min(1.25, weight / support) / (1 + speed * speed * .034);
    this.depth += (sink - this.depth) * Math.min(1, dt * (sink > this.depth ? 3 : 7));
    const digging = !reverse && !low && speed < 3 && gas > .78 && soft > .74;
    this.bog = Math.min(1, Math.max(0, this.bog + dt * (digging ?
      this.depth * .74 : reverse || low ? -1.8 : speed > 4 ? -1 : -.28)));
    return Math.min(1, this.depth * .26 + this.bog * .84);
  }
}
