// زر «الرئيسية» للتلفزيون والجوال مع تأكيد
const CSS = `
.hb-btn{position:absolute;z-index:40;border:3px solid rgba(255,255,255,.35);background:rgba(20,10,5,.78);color:#fff;font-family:'Alexandria',Tahoma,sans-serif;
  font-weight:800;border-radius:999px;display:flex;align-items:center;gap:10px;cursor:pointer;backdrop-filter:blur(6px);box-shadow:0 8px 20px rgba(0,0,0,.45)}
.hb-btn:focus{outline:4px solid #f5d98a}
.hb-tv{left:28px;bottom:28px;font-size:26px;padding:10px 24px 10px 18px}
.hb-icon{width:66px;height:66px;padding:0;justify-content:center;font-size:32px}
.hb-phone{position:fixed;top:max(10px,env(safe-area-inset-top));left:10px;width:42px;height:42px;justify-content:center;font-size:20px;padding:0}
.hb-ov{position:absolute;inset:0;z-index:60;display:flex;align-items:center;justify-content:center;background:rgba(10,5,2,.72);backdrop-filter:blur(4px)}
.hb-phone-ov{position:fixed}
.hb-box{background:linear-gradient(180deg,#3b2416,#1e0f07);border:4px solid #d9b45a;border-radius:32px;padding:34px 44px;text-align:center;color:#fbf3e2;font-family:'Alexandria',Tahoma,sans-serif;box-shadow:0 30px 80px #000}
.hb-box h3{font-family:'Lalezar','Alexandria',sans-serif;font-weight:400;color:#f5d98a;margin:0 0 8px}
.hb-box p{opacity:.85;margin:0 0 22px}
.hb-row{display:flex;gap:16px;justify-content:center}
.hb-row button{border:0;border-radius:18px;font-family:inherit;font-weight:800;cursor:pointer}
.hb-yes{background:linear-gradient(180deg,#f5d98a,#d9b45a);color:#24130c;box-shadow:0 5px 0 #8a6a25}
.hb-no{background:rgba(255,255,255,.12);color:#fbf3e2;border:2px solid rgba(255,255,255,.3)!important}
.hb-row button:focus{outline:4px solid #fff}
.hb-tv-ov .hb-box h3{font-size:64px}.hb-tv-ov .hb-box p{font-size:30px}.hb-tv-ov .hb-row button{font-size:34px;padding:16px 44px}
.hb-phone-ov .hb-box{margin:20px;padding:24px}.hb-phone-ov .hb-box h3{font-size:30px}.hb-phone-ov .hb-row button{font-size:20px;padding:14px 26px}
`;
let styled = false;
function style() { if (styled) return; styled = true; const s = document.createElement('style'); s.textContent = CSS; document.head.appendChild(s); }

function confirmBox(parent, cls, onYes) {
  const ov = document.createElement('div');
  ov.className = 'hb-ov ' + cls;
  ov.innerHTML = `<div class="hb-box"><h3>ترجعون للصالة؟</h3><p>اللعبة الحالية بتنتهي، واللاعبين يبقون داخلين</p>
    <div class="hb-row"><button class="hb-yes">إيه، ارجع 🏠</button><button class="hb-no">لا، كمّل</button></div></div>`;
  parent.appendChild(ov);
  const close = () => { ov.remove(); removeEventListener('keydown', key, true); };
  const yes = ov.querySelector('.hb-yes'), no = ov.querySelector('.hb-no');
  yes.onclick = e => { e.stopPropagation(); close(); onYes(); };
  no.onclick = e => { e.stopPropagation(); close(); };
  ov.addEventListener('pointerdown', e => { if (e.target === ov) close(); });
  // أزرار الريموت: يمين/يسار للتنقل، OK للتأكيد، رجوع للإلغاء
  const key = e => {
    e.stopPropagation();
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); (document.activeElement === yes ? no : yes).focus(); }
    else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); (document.activeElement === no ? no : yes).click(); }
    else if (e.key === 'Escape' || e.key === 'Backspace' || e.key === 'GoBack') { e.preventDefault(); close(); }
  };
  addEventListener('keydown', key, true);
  setTimeout(() => no.focus(), 30);
}

// التلفزيون: الزر يظهر وقت اللعب. Escape / زر الرجوع بالريموت يفتح التأكيد
export function tvHome(stage, isPlaying, onHome, pos = 'bottom', opts = {}) {
  style();
  const b = document.createElement('button');
  b.className = 'hb-btn hb-tv' + (opts.icon ? ' hb-icon' : ''); b.innerHTML = opts.icon ? '🏠' : '🏠 الرئيسية'; if (opts.icon) b.setAttribute('aria-label', 'الرئيسية'); b.style.display = 'none';
  if (pos === 'top') { b.style.bottom = 'auto'; b.style.top = '34px'; }
  stage.appendChild(b);
  const open = () => { if (isPlaying() && !stage.querySelector('.hb-ov')) confirmBox(stage, 'hb-tv-ov', onHome); };
  b.onclick = e => { e.stopPropagation(); open(); };
  addEventListener('keydown', e => {
    if ((e.key === 'Escape' || e.key === 'Backspace' || e.key === 'GoBack') && isPlaying()) { e.preventDefault(); open(); }
  });
  setInterval(() => { b.style.display = isPlaying() ? 'flex' : 'none'; }, 300);
}

// الجوال
export function phoneHome(isPlaying, onHome) {
  style();
  const b = document.createElement('button');
  b.className = 'hb-btn hb-phone'; b.innerHTML = '🏠'; b.setAttribute('aria-label', 'الرئيسية'); b.style.display = 'none';
  document.body.appendChild(b);
  b.onclick = e => { e.stopPropagation(); if (!document.querySelector('.hb-ov')) confirmBox(document.body, 'hb-phone-ov', onHome); };
  setInterval(() => { b.style.display = isPlaying() ? 'flex' : 'none'; }, 300);
}
