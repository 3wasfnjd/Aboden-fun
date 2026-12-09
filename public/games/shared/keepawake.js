// يمنع الشاشة من الانطفاء أو شاشة التوقف وقت اللعب
// ١) Wake Lock إذا المتصفح يدعمه  ٢) فيديو صغير صامت يشتغل باستمرار (للتلفزيونات والمتصفحات القديمة)
let lock = null, vid = null, started = false;

async function requestLock() {
  try {
    if ('wakeLock' in navigator && document.visibilityState === 'visible' && !lock) {
      lock = await navigator.wakeLock.request('screen');
      lock.addEventListener('release', () => { lock = null; });
    }
  } catch (e) { lock = null; }
}

function playVideo() {
  try {
    if (!vid) {
      vid = document.createElement('video');
      vid.src = new URL('./awake.mp4', import.meta.url).href;
      vid.muted = true; vid.loop = true; vid.playsInline = true;
      vid.setAttribute('muted', ''); vid.setAttribute('playsinline', ''); vid.setAttribute('webkit-playsinline', '');
      vid.setAttribute('aria-hidden', 'true');
      Object.assign(vid.style, { position: 'fixed', left: '0', bottom: '0', width: '2px', height: '2px', opacity: '0.01', pointerEvents: 'none', zIndex: '-1' });
      document.body.appendChild(vid);
    }
    if (vid.paused) vid.play().catch(() => {});
  } catch (e) { /* */ }
}

function wake() { requestLock(); playVideo(); }

export function keepAwake() {
  if (started) return;
  started = true;
  wake();
  // المتصفحات تطلب ضغطة قبل التشغيل: كل ضغطة (لمس أو ريموت) تجدد
  ['pointerdown', 'keydown', 'touchend'].forEach(ev => addEventListener(ev, () => { if (!lock || (vid && vid.paused)) wake(); }, { passive: true }));
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') wake(); });
  setInterval(() => { if (document.visibilityState === 'visible') wake(); }, 20000);
}
export const awakeState = () => ({ lock: !!lock, video: !!(vid && !vid.paused) });
