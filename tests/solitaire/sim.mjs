import { Klondike, rankVal } from '../../public/games/solitaire/js/engine.js';
let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.error('FAIL:', m); } };
const count = g => g.tab.flat().length + g.stock.length + g.waste.length + g.found.flat().length;
const uniq = g => new Set([...g.tab.flat(), ...g.stock, ...g.waste, ...g.found.flat()].map(x => x.c)).size;

// التوزيع
{
  const g = new Klondike(42);
  ok(count(g) === 52 && uniq(g) === 52, 'deck of 52 unique');
  ok(g.tab.every((c, i) => c.length === i + 1 && c[i].up && c.slice(0, i).every(x => !x.up)), 'tableau layout');
  ok(g.stock.length === 24, 'stock 24');
  const h = new Klondike(42); ok(JSON.stringify(h.tab) === JSON.stringify(g.tab), 'same seed same deal');
}
// القوانين
{
  const g = new Klondike(1);
  g.tab = [[{ c: 'KS', up: true }], [{ c: 'QH', up: true }], [{ c: 'QS', up: true }], [], [], [], []];
  ok(g.canDrop(g.cardsAt({ t: 'tab', i: 1 }), { t: 'tab', i: 0 }), 'red Q on black K');
  ok(!g.canDrop(g.cardsAt({ t: 'tab', i: 2 }), { t: 'tab', i: 0 }), 'black Q not on black K');
  ok(g.canDrop([{ c: 'KH', up: true }], { t: 'tab', i: 3 }) && !g.canDrop([{ c: 'QH', up: true }], { t: 'tab', i: 3 }), 'only king to empty');
  ok(g.canDrop([{ c: 'AD', up: true }], { t: 'found', i: 0 }) && !g.canDrop([{ c: '2D', up: true }], { t: 'found', i: 0 }), 'ace starts foundation');
  g.found[0] = [{ c: 'AD', up: true }];
  ok(g.canDrop([{ c: '2D', up: true }], { t: 'found', i: 0 }) && !g.canDrop([{ c: '2H', up: true }], { t: 'found', i: 0 }), 'same suit up');
}
// لعب عشوائي ذكي: تلميح + تراجع، تحقق ثبات العدد
let wins = 0, games = 400;
for (let s = 0; s < games; s++) {
  const g = new Klondike(1000 + s, s % 2 ? 3 : 1);
  let steps = 0, stuck = 0;
  while (!g.won() && steps++ < 3000) {
    if (g.canAutoComplete()) { while (g.autoStep()); break; }
    const h = g.hint();
    if (!h) break;
    if (h.draw) { g.draw(); if (++stuck > 3 * (g.stock.length + g.waste.length + 3)) break; continue; }
    if (!g.move(h.from, h.to)) { fails++; console.error('hint gave illegal move', s, JSON.stringify(h)); break; }
    stuck = 0;
    ok(count(g) === 52 && uniq(g) === 52, 'card count stable');
  }
  if (g.won()) wins++;
  // تراجع كامل يرجع للتوزيع الأصلي
  const fresh = new Klondike(1000 + s, s % 2 ? 3 : 1);
  let u = 0; while (g.history.length && u++ < 600) g.undo();
  if (g.history.length === 0 && u < 500) ok(JSON.stringify(g.tab) === JSON.stringify(fresh.tab), 'undo back to start');
  ok(g.found.every(f => f.every((x, i) => rankVal(x.c) === i + 1)), 'foundations ordered');
}
console.log(`hint-bot won ${wins}/${games}`);
ok(wins > 20, 'some games winnable by the hint bot');
// حفظ واسترجاع
{
  const g = new Klondike(77); g.draw(); const h = g.hint(); if (h && !h.draw) g.move(h.from, h.to);
  const r = Klondike.fromJSON(JSON.parse(JSON.stringify(g.toJSON())));
  ok(r.snap() === g.snap(), 'save/restore');
}
console.log(fails ? `${fails} FAILURES` : '✓ سوليتير: المنطق سليم');
process.exit(fails ? 1 : 0);
