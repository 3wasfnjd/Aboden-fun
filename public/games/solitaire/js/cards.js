// رسم الورق: عاجي بحافة مذهّبة، رموز موزعة مثل الورق الكلاسيكي، صور بأسلوب المنمنمات، وخلفية سوداء بزخرفة ذهبية وشعار عبودين
const PATH = {
  H: 'M50 90C22 68 5 51 5 31 5 16 17 6 30 6c9 0 16 5 20 13 4-8 11-13 20-13 13 0 25 10 25 25 0 20-17 37-45 59z',
  D: 'M50 3Q68 28 91 50 68 72 50 97 32 72 9 50 32 28 50 3z',
  S: 'M50 4c12 19 44 35 44 57 0 15-12 24-24 24-9 0-15-5-18-10 1 10 5 17 14 21H34c9-4 13-11 14-21-3 5-9 10-18 10-12 0-24-9-24-24C6 39 38 23 50 4z',
  C: 'M50 6a19 19 0 0 1 15 31 19 19 0 1 1-9 33c1 10 5 18 13 23H31c8-5 12-13 13-23a19 19 0 1 1-9-33A19 19 0 0 1 50 6z',
};
const LABEL = { A: 'A', T: '10', J: 'J', Q: 'Q', K: 'K' };
const COURT = { K: 'king', Q: 'queen', J: 'jack' };
const BASE = new URL('../', import.meta.url).href;
export const suitPath = s => PATH[s];
export const suitSvg = (s, cls = '') => `<svg class="sv ${cls}" viewBox="0 0 100 100" aria-hidden="true"><path d="${PATH[s]}"/></svg>`;

// أماكن الرموز (x من 0 إلى 1، y من 0 إلى 1) — مثل الورق الأصلي
const L = 0, M = 0.5, R = 1;
const PIPS = {
  2: [[M, 0], [M, 1]],
  3: [[M, 0], [M, .5], [M, 1]],
  4: [[L, 0], [R, 0], [L, 1], [R, 1]],
  5: [[L, 0], [R, 0], [M, .5], [L, 1], [R, 1]],
  6: [[L, 0], [R, 0], [L, .5], [R, .5], [L, 1], [R, 1]],
  7: [[L, 0], [R, 0], [M, .25], [L, .5], [R, .5], [L, 1], [R, 1]],
  8: [[L, 0], [R, 0], [M, .25], [L, .5], [R, .5], [M, .75], [L, 1], [R, 1]],
  9: [[L, 0], [R, 0], [L, 1 / 3], [R, 1 / 3], [M, .5], [L, 2 / 3], [R, 2 / 3], [L, 1], [R, 1]],
  10: [[L, 0], [R, 0], [M, 1 / 6], [L, 1 / 3], [R, 1 / 3], [L, 2 / 3], [R, 2 / 3], [M, 5 / 6], [L, 1], [R, 1]],
};
const STAR = 'M50 2 61 23 84 16 77 39 98 50 77 61 84 84 61 77 50 98 39 77 16 84 23 61 2 50 23 39 16 16 39 23Z';

export function cardEl(c) {
  const r = c[0], s = c[1];
  const red = s === 'H' || s === 'D';
  const lab = LABEL[r] || r;
  const n = r === 'T' ? 10 : +r;
  let center;
  if (COURT[r]) center = `<div class="court"><img src="${BASE}art/${COURT[r]}.webp" alt="" draggable="false"></div>`;
  else if (r === 'A') center = `<div class="ace"><svg class="rosette" viewBox="0 0 100 100"><path d="${STAR}"/><circle cx="50" cy="50" r="30"/></svg>${suitSvg(s, 'big')}</div>`;
  else {
    const pips = PIPS[n].map(([x, y]) => `<i style="left:${x * 100}%;top:${y * 100}%"${y > .5 ? ' class="dn"' : ''}>${suitSvg(s)}</i>`).join('');
    center = `<div class="pips">${pips}</div><div class="pip">${suitSvg(s)}</div>`;
  }
  const el = document.createElement('div');
  el.className = 'card' + (red ? ' red' : '') + (COURT[r] ? ' face-card' : '');
  el.dataset.c = c;
  el.innerHTML = `<div class="flip"><div class="face front">
      <div class="idx tl"><b${r === 'T' ? ' class="ten"' : ''}>${lab}</b>${suitSvg(s)}</div>${center}<div class="idx br"><b${r === 'T' ? ' class="ten"' : ''}>${lab}</b>${suitSvg(s)}</div><span class="sheen"></span>
    </div><div class="face back"><img src="${BASE}assets/aboden-games-white.svg" alt="" draggable="false"></div></div>`;
  return el;
}
