/** One entry per ignition in a 720° cycle. The trims model unequal paths to the collector. */
export interface Motor {
  bank: number[];
  width: number;
  level: number;
  turbo: boolean;
}
function motor(bank: number[], width: number, level: number, turbo = false): Motor {
  return { bank, width, level, turbo };
}
export const motors: Record<string, Motor> = {
  gmc: motor([1.32, .78, 1.26, 1.1, .73, 1.31, .82, .7], 1.34, .85),
  sierra: motor([1.16, .88, 1.14, 1.04, .86, 1.15, .9, .87], 1.22, .92),
  landcruiser: motor([1, .98, 1.02, 1, .98, 1, 1.02, 1], 1.14, .64),
  lexus: motor([1.06, .93, 1.09, .94, 1.05, .93], .82, .87, true),
  lj70: motor([1, .98, 1.02, 1.03, .96, 1.01], 1.12, .87),
  hilux83: motor([1.24, .75, 1.16, .85], .72, 1.13),
  hilux09: motor([1.01, .99, 1.03, .97], .93, 1.03),
};
