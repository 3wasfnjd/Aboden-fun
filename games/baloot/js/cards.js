// رسم الورق الفخم: أرقام وأشكال بالـSVG، وصور الشايب والبنت والولد محفورة
const PATH = {
  H: 'M50 90C22 68 5 51 5 31 5 16 17 6 30 6c9 0 16 5 20 13 4-8 11-13 20-13 13 0 25 10 25 25 0 20-17 37-45 59z',
  D: 'M50 3Q68 28 91 50 68 72 50 97 32 72 9 50 32 28 50 3z',
  S: 'M50 4c12 19 44 35 44 57 0 15-12 24-24 24-9 0-15-5-18-10 1 10 5 17 14 21H34c9-4 13-11 14-21-3 5-9 10-18 10-12 0-24-9-24-24C6 39 38 23 50 4z',
  C: 'M50 6a19 19 0 0 1 15 31 19 19 0 1 1-9 33c1 10 5 18 13 23H31c8-5 12-13 13-23a19 19 0 1 1-9-33A19 19 0 0 1 50 6z',
};
export const RED = { H: 1, D: 1 };
const LABEL = { T: '10', J: 'J', Q: 'Q', K: 'K', A: 'A', 9: '9', 8: '8', 7: '7' };

export function suitSvg(s, cls = '') {
  return `<svg class="sv ${cls}" viewBox="0 0 100 100" aria-hidden="true"><path d="${PATH[s]}"/></svg>`;
}

// مواقع الأشكال داخل وجه الورقة (نسبة مئوية)
const L = 0, C = 50, Rr = 100;
const PIPS = {
  7: [[L, 0], [Rr, 0], [C, 25], [L, 50], [Rr, 50], [L, 100], [Rr, 100]],
  8: [[L, 0], [Rr, 0], [C, 25], [L, 50], [Rr, 50], [C, 75], [L, 100], [Rr, 100]],
  9: [[L, 0], [Rr, 0], [L, 33.3], [Rr, 33.3], [C, 50], [L, 66.7], [Rr, 66.7], [L, 100], [Rr, 100]],
  T: [[L, 0], [Rr, 0], [C, 16.7], [L, 33.3], [Rr, 33.3], [L, 66.7], [Rr, 66.7], [C, 83.3], [L, 100], [Rr, 100]],
};
const COURT = { K: 'king', Q: 'queen', J: 'jack' };
const COURT_AR = { K: 'شايب', Q: 'بنت', J: 'ولد' };

export function cardHTML(card, extra = '') {
  const r = card[0], s = card[1];
  const red = RED[s] ? ' red' : '';
  const idx = `<b>${LABEL[r]}</b>${suitSvg(s)}`;
  let face;
  if (PIPS[r]) {
    face = `<div class="pips">${PIPS[r].map(([x, y]) => `<i style="left:${x}%;top:${y}%"${y > 50 ? ' class="flip"' : ''}>${suitSvg(s)}</i>`).join('')}</div>`;
  } else if (r === 'A') {
    face = `<div class="ace"><div class="ace-ring"></div>${suitSvg(s, 'ace-pip')}</div>`;
  } else {
    face = `<div class="court"><img src="${new URL('../art/' + COURT[r] + (RED[s] ? '_r' : '_k') + '.webp', import.meta.url).href}" alt="${COURT_AR[r]}" draggable="false">${suitSvg(s, 'court-pip')}</div>`;
  }
  return `<div class="pc s-${s}${red}${extra ? ' ' + extra : ''}" data-c="${card}"><div class="pc-in"><div class="idx tl">${idx}</div><div class="idx br">${idx}</div><div class="face r-${r}">${face}</div></div></div>`;
}

export function backHTML(extra = '') {
  return `<div class="pc back${extra ? ' ' + extra : ''}"><div class="pc-back"></div></div>`;
}

// اسم الورقة بالعربي
export const cardName = c => `${({ A: 'الإكَّه', K: 'الشايب', Q: 'البنت', J: 'الولد', T: 'العشرة', 9: 'التسعة', 8: 'الثمانية', 7: 'السبعة' })[c[0]]}`;
