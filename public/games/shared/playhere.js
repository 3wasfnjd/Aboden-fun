// «العب هنا»: يد تحكم على نفس الشاشة (للعب بدون جوال)
// تفتح صفحة الجوال نفسها داخل لوحة جانبية، وتتصل بالتلفزيون محلياً على نفس الجهاز.
// الزر يظهر لما ما فيه جوالات متصلة، أو لما اللوحة مفتوحة.
let ui = null;

function css() {
  const s = document.createElement('style');
  s.textContent = `
.ph-btn{position:fixed;left:22px;bottom:22px;z-index:9000;display:flex;align-items:center;gap:10px;padding:14px 22px;border-radius:999px;border:3px solid rgba(255,255,255,.9);
  background:linear-gradient(180deg,#ff8a3d,#e0531f);color:#fff;font:800 22px/1 'Alexandria','Changa',sans-serif;box-shadow:0 10px 26px rgba(0,0,0,.45);cursor:pointer;touch-action:manipulation}
.ph-btn:active{transform:scale(.96)}
.ph-btn.hide{display:none}
.ph-panel{position:fixed;right:18px;top:50%;transform:translateY(-50%);z-index:9001;width:min(410px,34vw);height:min(860px,94vh);border-radius:34px;overflow:hidden;
  background:#000;border:6px solid #111;box-shadow:0 0 0 2px rgba(255,255,255,.25),0 30px 80px rgba(0,0,0,.6);display:none}
.ph-panel.open{display:block}
.ph-panel iframe{width:100%;height:100%;border:0;display:block;background:#0b1730}
.ph-close{position:absolute;top:10px;left:10px;z-index:2;width:44px;height:44px;border-radius:50%;border:2px solid rgba(255,255,255,.8);background:rgba(0,0,0,.55);color:#fff;font:700 24px/1 sans-serif;cursor:pointer}
.ph-min{position:absolute;top:10px;left:62px;z-index:2;height:44px;padding:0 14px;border-radius:22px;border:2px solid rgba(255,255,255,.8);background:rgba(0,0,0,.55);color:#fff;font:700 16px/1 'Alexandria',sans-serif;cursor:pointer}
`;
  document.head.appendChild(s);
}

export function playHere(code, { remoteCount = () => 0, prefix = '' } = {}) {
  // داخل وضع «جوال بس»: نبلّغ الصفحة الأم بالرمز وما نسوي زر
  if (new URLSearchParams(location.search).has('solotv')) { try { parent.postMessage({ type: 'ph-code', code }, location.origin); } catch (e) { /* */ } return null; }
  if (ui) { ui.code = code; return ui; }
  css();
  const btn = document.createElement('button');
  btn.className = 'ph-btn'; btn.type = 'button';
  btn.innerHTML = '<span style="font-size:26px">🎮</span> العب هنا';
  const panel = document.createElement('div');
  panel.className = 'ph-panel';
  panel.innerHTML = '<button class="ph-close" type="button" aria-label="إغلاق">✕</button><button class="ph-min" type="button">إخفاء</button>';
  document.body.append(btn, panel);
  ui = { code, btn, panel, frame: null };
  const qs = new URLSearchParams(location.search);
  const open = () => {
    if (!ui.frame) {
      const f = document.createElement('iframe');
      const extra = qs.has('local') ? '&local=1' : '';
      f.src = location.pathname + '?room=' + ui.code + '&here=1' + extra;
      f.allow = 'autoplay; fullscreen';
      f.title = 'يد التحكم';
      panel.appendChild(f); ui.frame = f;
    }
    panel.classList.add('open');
    setTimeout(() => { try { ui.frame.focus(); } catch (e) { /* */ } }, 300);
    sync();
  };
  // على جوال (شاشة بالطول أو صغيرة): نحول لوضع اللعب على الجوال بس
  btn.onclick = () => { if (innerWidth < 900 || innerHeight > innerWidth) location.href = soloUrl(); else open(); };
  panel.querySelector('.ph-min').onclick = () => { panel.classList.remove('open'); sync(); };
  panel.querySelector('.ph-close').onclick = () => {
    // نطلع اللاعب المحلي من الغرفة
    try { ui.frame && ui.frame.contentWindow.dispatchEvent(new Event('pagehide')); } catch (e) { /* */ }
    if (ui.frame) { ui.frame.remove(); ui.frame = null; }
    panel.classList.remove('open'); sync();
  };
  function sync() {
    const opened = panel.classList.contains('open');
    // لو فيه جوالات داخلة، التلفزيون يصير شاشة عرض: نخفي الزر (إلا لو اللاعب المحلي موجود)
    // الزر للجوال بس: على شاشة التلفزيون الكبيرة ما يطلع
    const phone = innerWidth < 900 || innerHeight > innerWidth;
    const show = phone && !opened && (remoteCount() === 0 || !!ui.frame);
    btn.classList.toggle('hide', !show);
    btn.innerHTML = ui.frame ? '<span style="font-size:26px">🎮</span> يد التحكم' : '<span style="font-size:26px">🎮</span> العب هنا';
  }
  ui.sync = sync;
  // نستنى شاشة البداية تخلص قبل ما يطلع الزر
  btn.classList.add('hide');
  setTimeout(() => { setInterval(sync, 1000); sync(); }, 4500);
  return ui;
}

const qsl = () => new URLSearchParams(location.search).has('local') ? '&local=1' : '';
export function soloUrl() { return location.pathname + '?solo=1' + qsl(); }

// ---------- «العب بجوالك بس»: الشاشة فوق ويد التحكم تحت، على نفس الجوال ----------
export function soloLayout() {
  const s = document.createElement('style');
  s.textContent = `
html,body{margin:0;height:100%;overflow:hidden;background:#0b1730}
.solo{position:fixed;inset:0;display:flex;flex-direction:column;background:var(--solo-bg,#0b1730);background-size:cover;padding-top:env(safe-area-inset-top)}
.solo .s-tv{flex:none;width:calc(100% - 16px);margin:8px 8px 0;aspect-ratio:16/9;height:auto;max-height:48vh;border:0;border-radius:18px;display:block;background:#000;
  box-shadow:0 10px 26px rgba(0,0,0,.45),0 0 0 2px rgba(255,255,255,.14)}
.solo .s-pad{flex:1;width:100%;border:0;display:block;background:transparent;min-height:0}
.solo .s-wait{flex:1;display:grid;place-items:center;color:#fff;font:700 20px 'Alexandria',sans-serif}
@media (orientation:landscape){
  .solo{flex-direction:row;align-items:center;padding:0 env(safe-area-inset-right) 0 env(safe-area-inset-left)}
  .solo .s-tv{flex:1;width:auto;height:calc(100% - 16px);max-height:none;aspect-ratio:auto;margin:8px 0 8px 8px}
  .solo .s-pad,.solo .s-wait{flex:none;width:min(400px,40vw);height:100%}
}
`;
  document.head.appendChild(s);
  for (const id of ['home', 'tvView', 'phoneView']) { const e = document.getElementById(id); if (e) e.style.display = 'none'; }
  const wrap = document.createElement('div'); wrap.className = 'solo';
  const tv = document.createElement('iframe'); tv.className = 's-tv'; tv.allow = 'autoplay; fullscreen'; tv.title = 'الشاشة';
  tv.src = location.pathname + '?tv=1&solotv=1' + qsl();
  const wait = document.createElement('div'); wait.className = 's-wait'; wait.textContent = 'نجهّز يد التحكم…';
  wrap.append(tv, wait); document.body.appendChild(wrap);
  // صوت واحد مشترك: لمسة يد التحكم تشغّل صوت الشاشة اللي فوق
  let actx = null;
  window.__soloAudio = () => { if (!actx) { const AC = window.AudioContext || window.webkitAudioContext; actx = AC ? new AC() : null; } return actx; };
  const wake = () => { try { const c = window.__soloAudio(); if (c && c.state !== 'running') c.resume(); } catch (x) { /* */ } };
  let pad = null;
  addEventListener('message', e => {
    if (e.origin !== location.origin || !e.data || e.data.type !== 'ph-code' || pad) return;
    pad = document.createElement('iframe'); pad.className = 's-pad'; pad.allow = 'autoplay; fullscreen'; pad.title = 'يد التحكم';
    pad.src = location.pathname + '?room=' + e.data.code + '&here=1&solopad=1' + qsl();
    pad.addEventListener('load', () => {
      // صفحة وحدة: خلفية يد التحكم تصير خلفية الكل
      try {
        const d = pad.contentDocument, w = pad.contentWindow;
        const cs = w.getComputedStyle(d.body), ch = w.getComputedStyle(d.documentElement);
        const pick = c => (c.backgroundImage && c.backgroundImage !== 'none') || (c.backgroundColor && c.backgroundColor !== 'rgba(0, 0, 0, 0)');
        const src = pick(cs) ? cs : ch;
        wrap.style.backgroundColor = src.backgroundColor; wrap.style.backgroundImage = src.backgroundImage;
        const st = d.createElement('style');
        // صفحة وحدة + ما نطلب لف الجوال (يد التحكم تشتغل بالطول هنا)
        st.textContent = 'html,body{background:transparent!important}#rotHint,.rot-hint,.rotate-hint{display:none!important}';
        d.head.appendChild(st);
        for (const ev of ['pointerdown', 'touchstart', 'keydown']) w.addEventListener(ev, wake, true);
      } catch (x) { /* */ }
    });
    wait.replaceWith(pad);
    let tries = 0;
    const t = setInterval(() => {
      tries++;
      try {
        const d = pad.contentDocument, inp = d && d.getElementById('inName'), go = d && d.getElementById('btnJoin');
        if (inp && go && inp.offsetParent !== null) {
          if (!inp.value) { let n = ''; try { n = localStorage.getItem('solo.name') || ''; } catch (x) { /* */ } inp.value = n || 'أنت'; inp.dispatchEvent(new Event('input', { bubbles: true })); }
          go.click(); clearInterval(t);
        }
      } catch (x) { /* */ }
      if (tries > 60) clearInterval(t);
    }, 250);
  });
}

// داخل الشاشة اللي فوق (وضع العب هنا على الجوال): بدون تنبيه الصوت، والصوت من الصفحة الأم
export function soloTv() {
  const st = document.createElement('style');
  st.textContent = '#tvTapAudio,.tap-audio,#soundState,.sound-state{display:none!important}';
  document.head.appendChild(st);
  try {
    if (parent && parent !== window && parent.__soloAudio) {
      const shared = function () { return parent.__soloAudio(); };
      window.AudioContext = shared; window.webkitAudioContext = shared;
    }
  } catch (e) { /* */ }
}
