// @ts-nocheck
/** الفليشر: يشتغل ويطفي بالزر، يومض حول ٨٣ مرة بالدقيقة، ويسكت لما ينطفي */
import { World } from '../src/world/world.ts'; import { Game } from '../src/game/game.ts';
const W = new World(), G = new Game(W as never); G.start(); let bad = 0; const say = (ok, ...a) => { console.log(ok ? 'ok  ' : 'FAIL', ...a); if (!ok) bad++; };
const run = n => { let ticks = 0, hi = 0, lo = 1; for (let k = 0; k < n; k++) { G.update(1 / 60); ticks += G.events.filter(e => e.type === 'flip').length; hi = Math.max(hi, W.hazard); lo = Math.min(lo, W.hazard); G.events.length = 0; } return [ticks / 2, hi, lo]; };
let r = run(300); say(r[0] === 0 && r[1] < .01, 'مطفي من البداية'); G.input.press('hazard'); r = run(600); say(Math.abs(r[0] - 14) <= 1 && r[1] > .95 && r[2] < .05, 'يومض في ١٠ ثواني', r[0]); G.input.press('hazard'); run(30); r = run(300); say(r[0] === 0 && r[1] < .02, 'انطفى');
process.exitCode = bad ? 1 : 0; process.exit();
