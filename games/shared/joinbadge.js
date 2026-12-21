// رمز الغرفة الصغير على التلفزيون وقت اللعب (عشان أي أحد يدخل واللعبة شغّالة)
const CSS = `
.jb2{position:absolute;z-index:35;display:none;flex-direction:column;align-items:center;gap:4px;padding:10px 10px 6px;border-radius:18px;
  background:rgba(10,10,18,.78);border:3px solid rgba(255,255,255,.28);box-shadow:0 10px 26px rgba(0,0,0,.45);backdrop-filter:blur(6px);pointer-events:none}
.jb2-qr{width:104px;height:104px;background:#fff;border-radius:8px;padding:4px}
.jb2-qr svg{width:100%;height:100%;display:block}
.jb2-code{font-family:'Changa','Alexandria',monospace;font-weight:800;font-size:30px;letter-spacing:4px;direction:ltr;color:#fff;line-height:1.1}
.jb2.bright{z-index:90;background:#0b1730;border:4px solid #F5C04A;backdrop-filter:none;opacity:1;filter:none;mix-blend-mode:normal}
.jb2.bright .jb2-qr{padding:8px}
.jb2.bright .jb2-code{color:#FFD86B;text-shadow:0 2px 0 #000}
`;
let styled = false;
export function tvJoinBadge(stage, code, url, isPlaying, pos = {}) {
  if (!styled) { styled = true; const s = document.createElement('style'); s.textContent = CSS; document.head.appendChild(s); }
  const b = document.createElement('div');
  b.className = 'jb2';
  const p = Object.assign({ right: '26px', bottom: '26px' }, pos);
  for (const k of ['left', 'right', 'top', 'bottom']) if (p[k] != null) b.style[k] = p[k];
  b.innerHTML = `<div class="jb2-qr"></div><b class="jb2-code">${code}</b>`;
  if (p.bright) b.classList.add('bright');
  if (p.size) { b.firstChild.style.width = b.firstChild.style.height = p.size + 'px'; b.lastChild.style.fontSize = Math.round(p.size * 0.24) + 'px'; }
  try { const q = window.qrcode(0, 'M'); q.addData(url); q.make(); b.firstChild.innerHTML = q.createSvgTag({ cellSize: 4, margin: 1, scalable: true }); }
  catch (e) { b.firstChild.style.display = 'none'; }
  stage.appendChild(b);
  const tick = () => { b.style.display = isPlaying() ? 'flex' : 'none'; };
  tick(); setInterval(tick, 300);
  return b;
}
