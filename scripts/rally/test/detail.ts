import { Pace, PRESETS } from '../src/app/pace.ts';
import { shellDetail } from '../src/render/detail.ts';

function check(ok: boolean) { if (!ok) throw Error('detail regression'); }
check(shellDetail(0, 14, .5) === 0);
check(shellDetail(1, 14, .5) === 1);
check(shellDetail(1, 51, .5) === 2);
check(shellDetail(2, 44, .5) === 2);
check(shellDetail(2, 44, .25) === 1);
check(shellDetail(2, 14, .5, true) === 0);

const pace = new Pace();
pace.use(PRESETS.high);
for (let k = 1; k <= 150; k++) {
  pace.step(0, 45, 45*k);
  if (k % 30 === 0) {
    check(pace.pressure === Math.min(4, k/30));
    check(k === 150 ? pace.scale < 1 : pace.scale === 1);
  }
}
