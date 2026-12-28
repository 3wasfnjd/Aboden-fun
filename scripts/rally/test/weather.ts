import { Air, sky } from '../src/weather.ts';
const check = (ok: boolean, msg: string) => { if (!ok) throw new Error(msg); };
const air = new Air();
sky.wx = 'storm';
sky.hour = 'dawn';
let warnings = 0, flash = false;
for (let i = 0; i < 2400; i++) {
  const prev = air.light;
  air.step(1 / 60, false);
  if (air.warning) warnings++;
  if (i < 290) check(air.dust <= .35, 'warning too late');
  if (air.light > prev + .1) flash = true;
  if (air.thunder) check(flash, 'thunder before flash');
}
check(warnings === 1 && air.thunder >= 1 && air.dust > .95, 'storm progression');
check(air.fog > 62 && air.hour.dawn > .98, 'dawn fog');
sky.wx = 'rain';
for (let i = 0; i < 1800; i++) air.step(1 / 60, false);
check(air.wet > .96 && air.dust < .02, 'wet after rain');
console.log('storm warning, lightning, thunder, dawn, rain OK');
