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
  btn.onclick = open;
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
    const show = !opened && (remoteCount() === 0 || !!ui.frame);
    btn.classList.toggle('hide', !show);
    btn.innerHTML = ui.frame ? '<span style="font-size:26px">🎮</span> يد التحكم' : '<span style="font-size:26px">🎮</span> العب هنا';
  }
  ui.sync = sync;
  // نستنى شاشة البداية تخلص قبل ما يطلع الزر
  btn.classList.add('hide');
  setTimeout(() => { setInterval(sync, 1000); sync(); }, 4500);
  return ui;
}
