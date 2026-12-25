/** واجهة الجوال: التحميل، القائمة، أزرار القيادة، العدادات، التوقف، والنتيجة. */
import './ui.css';
import type { HudState, Phase, Settings } from '../types';
import { clock, delta } from '../ui/format';
import { boot, choose, crashed, lite, loadSettings, quality, saveSettings, setInfo, setSimple, setSmooth, smooth, showInfo, simpleLight, type Pick } from './settings';
import { DESERT, DUNES, MAP, MAPS, ROAD, setMap } from '../map';
import { COLORS, PHRASES, STICKERS, paint, setPaint } from '../paint';
import { release, zone } from './touch';

export { chosen, loadSettings, saveSettings } from './settings';
export interface UIEvents { start(): void; restart(): void; resume(): void; menu(): void; replay(): void; settings(s: Settings): void; pause(): void; key(a: 'camera' | 'reset' | 'pause'): void; info(): string; /** الورشة: زاوية الكاميرا حول السيارة، أو null للرجوع */ show(a: number | null): void; turn(by: number): void }

const h = (tag: string, cls = '', ...kids: (string | Node | null)[]) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids.filter((k): k is string | Node => k !== null)); return e; };
const svg = (body: string, box = '0 0 48 48') => { const t = document.createElement('template'); t.innerHTML = `<svg viewBox="${box}" aria-hidden="true">${body}</svg>`; return t.content.firstChild as SVGElement; };
const ICON = {
  left: '<path d="M30 8 14 24l16 16"/>', right: '<path d="m18 8 16 16-16 16"/>',
  gas: '<rect x="15" y="5" width="18" height="34" rx="5"/><path d="M20 13h8M20 20h8M20 27h8"/>', brake: '<rect x="7" y="12" width="34" height="20" rx="5"/><path d="M15 18v8M24 18v8M33 18v8"/>',
  hand: '<circle cx="24" cy="24" r="13"/><path d="M24 17v8M24 30v1M6 14a21 21 0 0 0 0 20M42 14a21 21 0 0 1 0 20"/>',
  pause: '<path d="M17 11v26M31 11v26"/>', camera: '<rect x="5" y="14" width="28" height="22" rx="5"/><path d="m33 22 10-6v18l-10-6"/>', reset: '<path d="M38 24a14 14 0 1 1-4-10M35 5v10H25"/>',
};
const btn = (cls: string, icon: string, label: string, run?: () => void) => { const b = h('button', cls, svg(icon)) as HTMLButtonElement; b.type = 'button'; b.setAttribute('aria-label', label); if (run) b.addEventListener('click', run); return b; };
const big = (label: string, run: () => void, cls = '') => { const b = h('button', 'big ' + cls, label) as HTMLButtonElement; b.type = 'button'; b.addEventListener('click', run); return b; };

const STEPS: Record<string, string> = { Stage: 'المسار', Light: 'الإضاءة', Sound: 'الصوت', Road: 'الطريق', Land: 'الأرض', Forest: 'الغابة', Sun: 'الشمس', Sand: 'الطعوس', Car: 'السيارة', Reflections: 'الانعكاسات', Rain: 'المطر', 'Water and smoke': 'الماء والدخان', Shaders: 'تجهيز الرسوم', Film: 'الألوان' };
const BEND = ['مطب قفز', 'منعطف حاد جدًا', 'منعطف حاد', 'منعطف قوي', 'منعطف متوسط', 'منعطف خفيف', 'انحناء بسيط'];
/** سهم المنعطف بحسب شدته ١ … ٦، لليمين؛ اليسار صورته المعكوسة */
const ARROW = ['<path d="M10 40c10 0 8-20 14-20s4 20 14 20M24 6v8"/>', '<path d="M12 42V20a10 10 0 0 1 20 0v16M25 29l7 8 7-8"/>', '<path d="M14 42V18h22M28 9l9 9-9 9"/>', '<path d="M14 42V26c0-6 4-10 10-10h12M28 7l9 9-9 9"/>', '<path d="M15 42V30c0-5 2-8 6-11l12-9M22 8l12 1-1 12"/>', '<path d="M18 42V28c0-5 2-8 5-11l8-9M20 9l12-2v12"/>', '<path d="M21 42V26c0-5 1-7 3-10l4-9M18 13l10-7 4 12"/>'];
const SHAS_CREDIT = 'https://sketchfab.com/3d-models/194b33a136f947b8aec574936aa8681e';
const MAN_CREDIT = 'https://sketchfab.com/3d-models/188561c25f1d4a9b9b90124c0b3c75d7';
const CREDIT = 'https://github.com/matthewthedude/rallybench';

export class UI {
  readonly el = h('div', 'ui'); board: unknown = null;
  private s: Settings; private phase: Phase | '' = ''; private isReady = false; private dead = false; private page: HTMLElement | null = null; private loadEl: HTMLElement; private bar = h('i'); private stepEl = h('span', 'step'); private pct = h('b', 'pct', '0%');
  private drive: HTMLElement; private time = h('b', 'time', '0:00.0'); private pen = h('span', 'pen'); private speed = h('b', 'kmh', '0'); private gear = h('span', 'gear', 'N'); private rev = h('i'); private note = h('div', 'note'); private noteText = h('span'); private noteDist = h('b'); private noteKey = ''; private road = h('i'); private count = h('div', 'count'); private say = h('div', 'say'); private infoEl = h('div', 'info'); private drop: (() => void)[] = []; private due = 0; private shown: Record<string, string> = {}; private sayT = 0; private splits = 0; private pens = 0; private infoT = 0;

  constructor(root: HTMLElement, settings: Settings, private on: UIEvents) {
    this.s = { ...settings }; const logo = h('img', 'logo') as HTMLImageElement; logo.src = 'brand/aboden-games-white.svg'; logo.alt = 'عبودين قيمز';
    this.loadEl = h('section', 'load', logo, h('div', 'track', this.bar), h('div', 'state', this.stepEl, this.pct), lite && crashed ? h('p', 'small', `توقفت المرة السابقة عند: ${STEPS[crashed] ?? crashed}. نجرب الآن الوضع الخفيف.`) : null);
    const L = btn('pad left', ICON.left, 'يسار'), R = btn('pad right', ICON.right, 'يمين'), G = btn('pad gas', ICON.gas, 'بنزين'), B = btn('pad brake', ICON.brake, 'فرامل'), H = btn('pad hand', ICON.hand, 'فرامل يد');
    const steer = h('div', 'zone steer', L, R), feet = h('div', 'zone feet', H, B, G); this.drop = [zone(steer, [[L, 'left'], [R, 'right']]), zone(feet, [[G, 'gas'], [B, 'brake'], [H, 'hand']])];
    this.note.append(h('span', 'sign'), h('div', '', this.noteDist, this.noteText));
    this.drive = h('section', 'drive', steer, feet, h('div', 'top', h('div', 'clock', this.time, this.pen), h('div', 'way', this.road)), this.note, h('div', 'dial', h('div', 'rev', this.rev), h('div', 'nums', this.gear, this.speed, h('small', '', 'كم/س'))),
      h('div', 'tools', btn('tool', ICON.pause, 'إيقاف', () => this.on.key('pause')), btn('tool', ICON.camera, 'الكاميرا', () => this.on.key('camera')), btn('tool', ICON.reset, 'رجوع للطريق', () => this.on.key('reset'))), this.count, this.say);
    const back = h('section', 'watch', big('إنهاء الإعادة', () => this.on.key('pause')));
    this.el.append(this.drive, back, this.loadEl, this.infoEl, h('section', 'turn', svg('<rect x="15" y="5" width="18" height="34" rx="4"/><path d="M8 30a18 18 0 0 0 12 13M20 43l-6 1M20 43l-1-6"/>'), h('p', '', 'لف الجوال بالعرض'))); root.append(this.el); this.el.dataset.page = 'loading';
    document.addEventListener('gesturestart', e => e.preventDefault(), { passive: false } as AddEventListenerOptions); addEventListener('blur', () => this.free()); document.addEventListener('visibilitychange', () => { if (document.hidden) { this.free(); this.on.pause(); } }); matchMedia('(orientation: portrait)').addEventListener('change', e => { if (e.matches) { this.free(); this.on.pause(); } });
  }
  private free() { for (const f of this.drop) f(); release(); }
  get modal() { return !this.isReady || !!this.page || this.dead; }
  setTrack() { /* لا خريطة في هذه النسخة */ }
  setSettings(s: Settings) { this.s = { ...s }; }
  slowGpu() { /* يخص الكمبيوتر */ }

  // ------------------------------------------------------------------ التحميل
  private bootStep = '';
  loading(x: number, step: string, detail = '') {
    const f = Math.floor(x * 100); (this.bar as HTMLElement).style.transform = `scaleX(${x})`; this.pct.textContent = f + '%'; const mb = /(\d+) of (\d+)/.exec(detail); if (step || mb) this.stepEl.textContent = (STEPS[step] ?? step) + (mb ? `  ${mb[1]} من ${mb[2]} ميجا` : '');
    if (step && step !== this.bootStep && !this.isReady) { this.bootStep = step; if (!mb) boot(step); }
  }
  ready() { this.isReady = true; boot(null); this.loadEl.classList.add('gone'); setTimeout(() => this.loadEl.remove(), 700); }

  // ------------------------------------------------------------------ أعطال
  unsupported(why = '') { this.stop('متصفحك لا يدعم هذه الرسوم', 'تحتاج آيفون بنظام iOS 26 أو أحدث على سفاري، أو أندرويد حديث على كروم.', why); }
  deviceLost(why = '') { this.stop('توقف معالج الرسوم', 'أعد فتح الصفحة. سنجرب الوضع الخفيف تلقائيًا.', why); boot('Shaders'); }
  fatal(title: string, why: string) { void title; this.stop('ما قدرت اللعبة تشتغل', 'تأكد من الاتصال وأعد فتح الصفحة.', why); }
  private stop(title: string, text: string, why: string) { this.dead = this.isReady = true; boot(null); this.free(); this.loadEl.remove(); this.open('fatal', h('div', 'panel', h('h2', '', title), h('p', '', text), why ? h('p', 'why', why.slice(0, 260)) : null, big('إعادة المحاولة', () => location.reload(), 'go'))); }

  // ------------------------------------------------------------------ الصفحات
  private open(name: string, el: HTMLElement) { this.page?.remove(); this.page = h('section', 'page ' + name, el); this.el.append(this.page); this.el.dataset.page = name; this.free(); }
  private close(name: string) { this.page?.remove(); this.page = null; this.el.dataset.page = name; }
  private enter(p: Phase, s: HudState) {
    this.phase = p; this.due = 0;
    if (p === 'menu') this.menu(s); else if (p === 'pause') this.pause(s); else if (p === 'finish') { if (this.done === s.result && s.result) this.finish(s); else { this.close('finish'); this.due = performance.now() + 1700; } } else this.close(p === 'replay' ? 'replay' : 'drive');
    if (p === 'countdown') { this.splits = this.pens = 0; this.done = null; this.shown = {}; }
  }
  private go() { const d = document.documentElement as any; if (/Android/.test(navigator.userAgent) && !document.fullscreenElement) d.requestFullscreen?.({ navigationUI: 'hide' }).then(() => (screen.orientation as any)?.lock?.('landscape')).catch(() => {}); this.on.start(); }
  private menu(s: HudState) {
    const credit = h('a', '', 'Trollvei 84') as HTMLAnchorElement, cc = h('a', '', 'CC BY 4.0') as HTMLAnchorElement, shas = h('a', '', 'DR1KING100K') as HTMLAnchorElement, man = h('a', '', 'ASYKIN') as HTMLAnchorElement; credit.href = CREDIT; man.href = MAN_CREDIT; shas.href = SHAS_CREDIT; cc.href = 'https://creativecommons.org/licenses/by/4.0/'; for (const a of [credit, cc, shas, man]) { a.target = '_blank'; a.rel = 'noopener'; }
    this.open('menu', h('div', 'side', h('h1', '', MAP.title), h('p', 'sub', s.best ? `أفضل وقت لك ${clock(s.best, 2, true)}` : MAP.text), big('انطلق', () => this.go(), 'go'), h('div', 'maps', ...Object.values(MAPS).map(m => { const b = h('button', m.id === MAP.id ? 'on' : '', m.title) as HTMLButtonElement; b.type = 'button'; b.setAttribute('aria-pressed', String(m.id === MAP.id)); b.addEventListener('click', () => { if (m.id !== MAP.id) { b.textContent = 'لحظة…'; setMap(m.id); } }); return b; })), h('div', 'pair', big('الورشة', () => this.workshop(() => this.menu(s))), big('الإعدادات', () => this.settings(() => this.menu(s)))), h('p', 'credit', 'نسخة جوال معدّلة من ', credit, ' من ', h('bdi', '', '@matthewabides'), '، برخصة ', cc, h('br'), 'موديل الشاص معدّل من ', shas, ' والسائق من ', man, '، بنفس الرخصة')));
  }
  /** الورشة: لون الشاص واستكراته، والسيارة تدور أمامك */
  private workshop(back: () => void) {
    const group = (title: string, ...kids: Node[]) => h('div', 'group', h('h3', '', title), ...kids), all: (() => void)[] = [], refresh = () => all.forEach(f => f()), pick = (cls: string, label: string, is: () => boolean, run: () => void, ...kids: Node[]) => { const b = h('button', cls, ...(kids.length ? kids : [label])) as HTMLButtonElement; b.type = 'button'; b.setAttribute('aria-label', label); b.addEventListener('click', () => { run(); refresh(); }); all.push(() => { b.classList.toggle('on', is()); b.setAttribute('aria-pressed', String(is())); }); return b; };
    const colors = h('div', 'swatches', ...COLORS.map(c => { const b = pick('swatch', c.title, () => paint.color === c.id, () => setPaint({ color: c.id }), h('i')); (b.firstChild as HTMLElement).style.background = c.hex; return b; }));
    const stickers = h('div', 'chips', ...STICKERS.map(c => pick('', c.title, () => paint.sticker === c.id, () => setPaint({ sticker: c.id }))));
    const field = h('input') as HTMLInputElement; field.type = 'text'; field.maxLength = 18; field.placeholder = 'اكتب عبارتك'; field.setAttribute('aria-label', 'عبارة الزجاج الخلفي'); field.enterKeyHint = 'done'; field.value = paint.text; field.addEventListener('input', () => { setPaint({ text: field.value }); refresh(); }); field.addEventListener('focus', () => this.on.show(180)); field.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') field.blur(); });
    const words = h('div', 'chips', ...PHRASES.map(t => pick('', t || 'بدون', () => paint.text === t, () => { setPaint({ text: t }); field.value = t; this.on.show(180); })));
    this.open('shop', h('div', 'side work', h('div', 'row head', h('h2', '', 'الورشة'), big('تم', () => { this.on.show(null); back(); }, 'go')), group('اللون', colors), group('الاستكر', stickers), group('الزجاج الخلفي', words, field))); refresh(); this.on.show(75);
    const el = this.page!; let x = NaN; el.addEventListener('pointerdown', e => { if (e.target === el) x = e.clientX; }); el.addEventListener('pointermove', e => { if (x === x) { this.on.turn((e.clientX - x) * .4); x = e.clientX; } }); for (const n of ['pointerup', 'pointercancel']) el.addEventListener(n, () => { x = NaN; });
  }
  private pause(s: HudState) { this.open('pause', h('div', 'side', h('h1', '', 'توقف'), h('p', 'sub', DUNES ? `${clock(s.time, 1, true)}، ${s.target ? `باقي ${s.target.of - s.target.n + 1} أعلام` : ''}` : `${clock(s.time, 1, true)}، باقي ${(s.toGo / 1000).toFixed(2)} كم`), big('كمّل', () => this.on.resume(), 'go'), big('أعد من البداية', () => this.on.restart()), big('الإعدادات', () => this.settings(() => this.pause(s))), big('القائمة', () => this.on.menu()))); }
  private done: HudState['result'] = null;
  private finish(s: HudState) {
    this.due = 0; const r = this.done = s.result; if (!r) { this.on.menu(); return; } const last = r.previousBest, fresh = r.best && last === null;
    this.open('result', h('div', 'side', h('h1', '', r.best ? 'رقم جديد!' : 'وصلت!'), h('b', 'final', clock(r.time, 2, true)), h('p', 'sub', fresh ? 'أول وقت مسجل لك' : last !== null ? `${delta(r.time - last)} عن أفضل وقت` : ''), h('dl', '', h('dt', '', 'أعلى سرعة'), h('dd', '', `${Math.round(r.topSpeed * 3.6)} كم/س`), ...(DUNES ? [] : [h('dt', '', 'العقوبات'), h('dd', '', r.penalties ? `${r.penalties} ث` : 'لا شيء')]), ...(ROAD ? [h('dt', '', 'تجاوزت'), h('dd', '', `${s.passed ?? 0} سيارة`)] : [])), big('مرة ثانية', () => this.on.restart(), 'go'), ...(DESERT ? [] : [big('شاهد الإعادة', () => this.on.replay())]), big('القائمة', () => this.on.menu())));
  }
  private settings(back: () => void) {
    const row = (label: string, options: [string, () => boolean, () => void][]) => { const g = h('div', 'opts'), draw = () => g.replaceChildren(...options.map(([t, is, run]) => { const b = h('button', is() ? 'on' : '', t) as HTMLButtonElement; b.type = 'button'; b.addEventListener('click', () => { run(); draw(); }); return b; })); draw(); return h('div', 'row', h('span', '', label), g); };
    const set = (o: Partial<Settings>) => { this.s = { ...this.s, ...o }; saveSettings(this.s); this.on.settings({ ...this.s }); }, q = (p: Pick, t: string): [string, () => boolean, () => void] => [t, () => quality() === p, () => { this.s = choose(p, this.s); this.on.settings({ ...this.s }); }], v = (x: number, t: string): [string, () => boolean, () => void] => [t, () => Math.abs(this.s.volume - x) < .05, () => set({ volume: x })], a = (x: number, t: string): [string, () => boolean, () => void] => [t, () => Math.abs(this.s.steeringHelp - x) < .05, () => set({ steeringHelp: x })];
    this.open('settings', h('div', 'panel two', h('div', 'row head', h('h2', '', 'الإعدادات'), big('رجوع', back, 'go')), row('الرسوم', [q('auto', 'تلقائي'), q('low', 'خفيف'), q('medium', 'متوسط'), q('high', 'عالي')]), row('الأولوية', [['وضوح', () => !smooth(), () => { setSmooth(false, this.s); this.on.settings({ ...this.s }); }], ['سلاسة', () => smooth(), () => { setSmooth(true, this.s); this.on.settings({ ...this.s }); }]]), row('مساعدة القيادة', [a(1, 'كاملة'), a(.5, 'متوسطة'), a(0, 'بدون')]), row('الصوت', [v(0, 'مغلق'), v(.4, 'هادي'), v(.8, 'عالي')]), row('شبح أفضل وقت', [['يظهر', () => this.s.ghost, () => set({ ghost: true })], ['مخفي', () => !this.s.ghost, () => set({ ghost: false })]]), row('الانعكاسات', DESERT ? [['من السماء', () => true, () => {}]] : [['حية', () => !simpleLight(), () => { if (simpleLight() && setSimple(false)) location.reload(); }], ['بسيطة', () => simpleLight(), () => { if (!simpleLight() && setSimple(true)) location.reload(); }]]), row('معلومات الأداء', [['تظهر', () => showInfo(), () => setInfo(true, this.s)], ['مخفية', () => !showInfo(), () => setInfo(false, this.s)]])));
  }

  // ------------------------------------------------------------------ أثناء القيادة
  private put(el: HTMLElement, key: string, v: string) { if (this.shown[key] !== v) { this.shown[key] = v; el.textContent = v; } }
  private tell(t: string, cls = '') { this.say.textContent = t; this.say.className = 'say on ' + cls; this.sayT = performance.now() + 2200; }
  update(s: HudState) {
    if (this.dead || !this.isReady) return; if (s.phase !== this.phase) this.enter(s.phase, s); const now = performance.now(); if (this.due && now > this.due) this.finish(s);
    if (now > this.infoT) { this.infoT = now + 500; const t = showInfo() ? this.on.info() : ''; if (this.infoEl.textContent !== t) this.infoEl.textContent = t; }
    if (this.page || s.phase === 'replay') return;
    this.put(this.time, 'time', clock(s.time, 1, true)); if (!ROAD) this.put(this.pen, 'pen', s.penalties ? `+${s.penalties} ث` : ''); this.put(this.speed, 'kmh', String(Math.round(Math.abs(s.speed) * 3.6))); this.put(this.gear, 'gear', s.gear < 0 ? 'R' : s.gear === 0 ? 'N' : String(s.gear));
    const rev = Math.min(1, Math.max(0, s.rpm / 8000)).toFixed(2); if (this.shown.rev !== rev) { this.shown.rev = rev; this.rev.style.transform = `scaleX(${rev})`; this.rev.classList.toggle('hot', +rev > .88); } const way = Math.min(1, Math.max(0, s.progress)).toFixed(3); if (this.shown.way !== way) { this.shown.way = way; this.road.style.transform = `scaleX(${way})`; }
    const c = s.phase === 'countdown' ? String(Math.max(0, Math.ceil(s.countdown))) : ''; if (this.shown.count !== c) { this.shown.count = c; this.count.textContent = c; this.count.classList.remove('pop'); if (c) { void this.count.offsetWidth; this.count.classList.add('pop'); } else if (s.phase === 'drive') this.tell('انطلق!', 'good'); }
    const q = s.target; if (DUNES) { this.note.classList.toggle('on', !!q); if (q) { if (this.noteKey !== 'flag') { this.noteKey = 'flag'; this.note.classList.add('flag'); this.note.firstElementChild!.replaceChildren(svg('<path d="M24 42V8M12 20 24 8l12 12"/>')); } (this.note.firstElementChild!.firstElementChild as SVGElement).style.transform = `rotate(${(q.angle * 57.3).toFixed(0)}deg)`; this.put(this.noteText, 'flag', `العلم ${q.n} من ${q.of}`); this.put(this.noteDist, 'dist', `${Math.round(q.distance / 5) * 5} م`); } }
    if (ROAD) this.put(this.pen, 'pen', s.penalties ? `+${s.penalties} ث` : s.passed ? `تجاوزت ${s.passed}` : '');
    const n = DUNES ? null : s.note, key = n ? n.grade + '/' + n.side : ''; if (!DUNES && key !== this.noteKey) { this.noteKey = key; this.note.classList.toggle('on', !!n); if (n) { const g = Math.min(6, Math.max(0, n.grade)), a = svg(ARROW[g]); if (n.side < 0) a.style.transform = 'scaleX(-1)'; this.note.firstElementChild!.replaceChildren(a); this.note.classList.toggle('hard', g === 1 || g === 2); this.noteText.textContent = BEND[g]; } } if (n) this.put(this.noteDist, 'dist', n.distance > 5 ? `${Math.round(n.distance / 10) * 10} م` : 'الآن');
    if (s.penalties > this.pens) { this.tell(`+${s.penalties - this.pens} ثوانٍ عقوبة`, 'bad'); } this.pens = s.penalties; if (s.splits.length > this.splits) { const q = s.splits[s.splits.length - 1]; this.tell((DUNES ? 'وصلت العلم! ' : '') + clock(q.time, 1, true) + (q.delta !== null ? `  ${delta(q.delta, 1)}` : ''), q.delta !== null && q.delta > 0 ? 'bad' : 'good'); } this.splits = s.splits.length;
    if (s.wrongWay) this.tell('اتجاهك معكوس', 'bad'); if (this.sayT && now > this.sayT) { this.sayT = 0; this.say.classList.remove('on'); }
  }
}
