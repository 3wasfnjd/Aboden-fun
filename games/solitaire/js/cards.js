// رسم الورق: عاجي بإطار ذهبي، والصور بأسلوب المنمنمات، والخلفية سوداء بشعار عبودين
const PATH = {
  H: 'M50 90C22 68 5 51 5 31 5 16 17 6 30 6c9 0 16 5 20 13 4-8 11-13 20-13 13 0 25 10 25 25 0 20-17 37-45 59z',
  D: 'M50 3Q68 28 91 50 68 72 50 97 32 72 9 50 32 28 50 3z',
  S: 'M50 4c12 19 44 35 44 57 0 15-12 24-24 24-9 0-15-5-18-10 1 10 5 17 14 21H34c9-4 13-11 14-21-3 5-9 10-18 10-12 0-24-9-24-24C6 39 38 23 50 4z',
  C: 'M50 6a19 19 0 0 1 15 31 19 19 0 1 1-9 33c1 10 5 18 13 23H31c8-5 12-13 13-23a19 19 0 1 1-9-33A19 19 0 0 1 50 6z',
};
const LABEL = { A: 'A', T: '10', J: 'J', Q: 'Q', K: 'K' };
const COURT = { K: 'king', Q: 'queen', J: 'jack' };
const BASE = new URL('../', import.meta.url).href;
export const suitSvg = (s, cls = '') => `<svg class="sv ${cls}" viewBox="0 0 100 100" aria-hidden="true"><path d="${PATH[s]}"/></svg>`;

export function cardEl(c) {
  const r = c[0], s = c[1];
  const red = s === 'H' || s === 'D';
  const lab = LABEL[r] || r;
  let center;
  if (COURT[r]) center = `<div class="court"><img src="${BASE}art/${COURT[r]}.webp" alt="" draggable="false"></div>`;
  else if (r === 'A') center = `<div class="ace">${suitSvg(s)}</div>`;
  else center = `<div class="pip">${suitSvg(s)}</div>`;
  const el = document.createElement('div');
  el.className = 'card' + (red ? ' red' : '');
  el.dataset.c = c;
  el.innerHTML = `<div class="flip"><div class="face front">
      <div class="idx tl"><b>${lab}</b>${suitSvg(s)}</div>${center}<div class="idx br"><b>${lab}</b>${suitSvg(s)}</div>
    </div><div class="face back"><img src="${BASE}assets/aboden-games-white.svg" alt="" draggable="false"></div></div>`;
  return el;
}
