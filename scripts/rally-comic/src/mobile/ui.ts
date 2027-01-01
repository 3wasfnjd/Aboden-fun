/** واجهة الجوال: التحميل، القائمة، أزرار القيادة، العدادات، التوقف، والنتيجة. */
import './ui.css';
import './print.css';
import './menus.css';
import type { HudState, Phase, Settings } from '../types';
import { clock, delta } from '../ui/format';
import { setSky, sky } from '../weather';
import { boot, started, choose, crashed, lite, loadSettings, quality, saveSettings, setSmooth, smooth, setArrows, useArrows, hides, setHides, type Pick } from './settings';
import { DESERT, DUNES, ROAD, WORLD } from '../map';
import type { World } from '../world/world';
import { MiniMap, type Dot } from './minimap';
import { CHALLENGES, rank, WHERE, type Challenge, type Place, type Where } from '../game/challenges';
import { LIFTS } from '../physics/two';
import { setup, SETUPS } from '../physics/setup';
import { VEHICLE, VEHICLES } from '../vehicle';
import { DRIVERS, driver } from '../driver_look';
import { COLORS, PLATE_LETTERS, STICKERS, TINTS, paint, plateDigits, setPaint } from '../paint';
import { drawPlate } from '../render/plate';
import { release, slider, zone } from './touch';
import { patrols, setPatrols } from '../game/police';
import { save } from './recorder';
import { reel, STYLES } from '../reel';
import { OnlineUI } from './online';
import type { Online } from '../online/index';

export { chosen, loadSettings, saveSettings } from './settings';
export interface UIEvents { online: Online; start(): void; restart(): void; resume(): void; menu(): void; replay(): void; settings(s: Settings): void; pause(): void; key(a: 'camera' | 'reset' | 'pause' | 'hazard'): void; /** شماغ السائق */ dress(id: string): Promise<boolean>; /** الورشة: زاوية الكاميرا حول السيارة، أو null للرجوع */ show(a: number | null, near?: boolean): void; turn(by: number): void; /** الإعادة */ reel(): Reel; film(o: { hold: boolean }): void; seek(t: number): void; /** وقف الزمن، والجولة، والسحب (راديان)، وعصا المشي */ freeze(on: boolean): void; tour(on: boolean): void; look(yaw: number, pitch: number): void; glide(x: number, y: number): void; /** وزنية السيارة */ setup(id: string): void; style(id: string): void; tall(on: boolean): void; best(on: boolean): void; record(): boolean; stopRecord(): Promise<File | null>; /** العالم */ place(p: Place): void; spot(): Dot & { car: number; goal: { x: number; y: number } | null; cops: { x: number; y: number; siren: boolean; tint?: string }[] }; world(): World; vehicle(id: string, tell: (x: number) => void): Promise<boolean>; quest(c: Challenge | null, here?: boolean): void; done(): Set<string> }
export interface Reel { t: number; end: number; hold: boolean; ready: boolean; recording: number; frozen: boolean; tour: boolean }

export const h = (tag: string, cls = '', ...kids: (string | Node | null)[]) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids.filter((k): k is string | Node => k !== null)); return e; };
export const svg = (body: string, box = '0 0 48 48') => { const t = document.createElement('template'); t.innerHTML = `<svg viewBox="${box}" aria-hidden="true">${body}</svg>`; return t.content.firstChild as SVGElement; };
export const ICON: Record<string, string> = {
  left: '<path d="M30 8 14 24l16 16"/>', right: '<path d="m18 8 16 16-16 16"/>',
  gas: '<rect x="15" y="5" width="18" height="34" rx="5"/><path d="M20 13h8M20 20h8M20 27h8"/>', brake: '<rect x="7" y="12" width="34" height="20" rx="5"/><path d="M15 18v8M24 18v8M33 18v8"/>',
  hand: '<circle cx="24" cy="24" r="13"/><path d="M24 17v8M24 30v1M6 14a21 21 0 0 0 0 20M42 14a21 21 0 0 1 0 20"/>',
  pause: '<path d="M17 11v26M31 11v26"/>', camera: '<rect x="5" y="14" width="28" height="22" rx="5"/><path d="m33 22 10-6v18l-10-6"/>', film: '<rect x="6" y="11" width="36" height="26" rx="4"/><path d="m20 18 11 6-11 6z"/>', play: '<path d="m17 10 20 14-20 14z"/>', close: '<path d="m13 13 22 22M35 13 13 35"/>', reset: '<path d="M38 24a14 14 0 1 1-4-10M35 5v10H25"/>',
};
Object.assign(ICON, {
  freeze: '<path d="M13 6h22M13 42h22M16 6v7c0 5 8 7 8 11s-8 6-8 11v7M32 6v7c0 5-8 7-8 11s8 6 8 11v7"/>', orbit: '<circle cx="24" cy="24" r="5"/><path d="M39 17c4 7-4 14-15 14S5 27 7 20c2-5 10-8 19-7"/><path d="m21 7 6 6-6 6"/>',
  net: '<circle cx="17" cy="17" r="7"/><path d="M5 41c0-9 5-14 12-14s12 5 12 14"/><path d="M31 11a7 7 0 0 1 0 13M35 28c5 2 8 6 8 13"/>', siren: '<path d="M14 36V24a10 10 0 0 1 20 0v12M9 41h30M24 4v4M8 11l3 3M40 11l-3 3"/>',
  hazard: '<path d="M24 7 43 40H5z"/><path d="M24 19 33 34H15z"/>',
  lift: '<g transform="rotate(-32 34 41)"><path d="M9 41V29l5-3 4-9h15l4 9 3 3v12z"/><path d="M15 26h21"/></g><path d="M5 44h38"/>', star: '<path d="m24 6 5.5 11.6 12.7 1.7-9.3 8.8 2.3 12.6L24 34.6l-11.2 6.1 2.3-12.6-9.3-8.8 12.7-1.7z"/>', cloud: '<path d="M14 34a8 8 0 0 1 0-16 11 11 0 0 1 21-1 8.600 8.600 0 0 1-1 17z"/><path d="M17 41l1-2M25 42l1-3M33 41l1-2"/>', cars: '<path d="M6 33V24l5-2 4-9h18l4 9 5 2v9z"/><path d="M11 22h26"/><circle cx="14" cy="34" r="4"/><circle cx="34" cy="34" r="4"/>', check: '<path d="m10 25 10 10 19-22"/>', out: '<path d="M28 9H11v30h17M21 24h20M34 16l8 8-8 8"/>',
  back: '<path d="M24 9v29M12 27l12 12 12-12"/>', wrench: '<path d="M31 8a10 10 0 0 0-9 14L8 36l5 5 14-14a10 10 0 0 0 13-12l-6 6-6-2-2-6 6-6z"/>',
  head: '<circle cx="24" cy="23" r="8"/><path d="M9 41c5-6 4-12 4-19C13 12 18 6 24 6s11 6 11 16c0 7-1 13 4 19M13 16h22"/>', drift: '<circle cx="19" cy="21" r="12"/><circle cx="19" cy="21" r="4"/><path d="M31 33c5-1 6-6 11-5M27 40c6 0 8-5 14-4"/>', prev: '<path d="M30 10 16 24l14 14"/>', next: '<path d="m18 10 14 14-14 14"/>', paint: '<path d="M24 6s13 14 13 23a13 13 0 0 1-26 0C11 20 24 6 24 6z"/>', flag: '<path d="M12 43V6M12 9h24l-6 8 6 8H12"/>', gear: '<path d="M8 14h20M36 14h4M8 34h4M20 34h20"/><circle cx="32" cy="14" r="4"/><circle cx="16" cy="34" r="4"/>', map: '<path d="m6 12 12-5 12 5 12-5v29l-12 5-12-5-12 5zM18 7v29M30 12v29"/>',
});
export const btn = (cls: string, icon: string, label: string, run?: () => void) => { const b = h('button', cls, svg(icon)) as HTMLButtonElement; b.type = 'button'; b.setAttribute('aria-label', label); if (run) b.addEventListener('click', run); return b; };
export const big = (label: string, run: () => void, cls = '') => { const b = h('button', 'big ' + cls, label) as HTMLButtonElement; b.type = 'button'; b.addEventListener('click', run); return b; };

/** عبارات التحميل: ترتيبها عشوائي وتتبدل كل ثانيتين ونص */
const HYPE = ['الدرب فاضي يا الذيب، والميدان ياحميدان', 'دوووس ولا توقف', 'انتبه من الحكومه، لا تطرح', 'أول دعسة دايم لها طعم غير', 'من جد وجد، ومن وزن الطارة عقد', 'لا تشيل رجلك عن البنزين، خابرينك قدها', 'اللي يهاب ما يفحّط', 'النفود ياطير البر', 'سرها يا ذيبان', 'اليوم تكسر رقمك وتخلي العلوم لك', 'كفو يا طارة', 'الدركسون بيدك يا الذيب… ورّنا علومك', 'هنا مدرسة'].sort(() => Math.random() - .5);

/** سطر فيه أيقونة */
export const item = (icon: string, label: string, run: () => void, cls = '') => { const b = h('button', 'item ' + cls, svg(icon), h('span', '', label)) as HTMLButtonElement; b.type = 'button'; b.addEventListener('click', run); return b; };
const stars = (n: number) => { const e = h('span', 'stars', ...[1, 2, 3].map(k => { const i = svg(ICON.star); if (k <= n) i.classList.add('on'); return i; })); e.setAttribute('aria-label', `الصعوبة ${n} من 3`); return e; };

export class UI {
  readonly el = h('div', 'ui'); board: unknown = null;
  private s: Settings; private phase: Phase | '' = ''; private isReady = false; private dead = false; private page: HTMLElement | null = null; private loadEl = document.getElementById('cover')!;
  private bar = this.loadEl.querySelector('i')!;
  private stepEl = this.loadEl.querySelector('.step')!;
  private pct = this.loadEl.querySelector('.pct')!;
  private chaseT = h('b'); private chaseB = h('i'); private chaseN = h('span', 'beacons', h('i'), h('i'), h('i')); private chaseEl = h('div', 'chase-now', this.chaseN, this.chaseT, h('span', 'bar', this.chaseB)); private fix = btn('tool fix', ICON.wrench, 'إصلاح وتعديل السيارة', () => this.on.key('reset'));
  private flash = btn('tool flash', ICON.hazard, 'فليشر', () => this.on.key('hazard')); private lift!: HTMLButtonElement; private needle = h('i'); private leanEl = h('div', 'lean', h('span'), this.needle); private endT = h('b'); private endS = h('span'); private endGo!: HTMLButtonElement; private endAt = ''; private endEl = h('div', 'ended'); private endId = '';
  private halt = btn('tool freeze', ICON.freeze, 'وقف الزمن', () => this.on.freeze(true)); private brake!: HTMLButtonElement; private drive: HTMLElement; private map: MiniMap; private driftN = h('b'); private driftX = h('span'); private driftEl = h('div', 'drift-now', this.driftN, this.driftX); private speed = h('b', 'kmh', '0'); private questT = h('b'); private questV = h('span'); private questEl = h('div', 'quest-now', this.questT, this.questV); private say = h('div', 'say'); private drop: (() => void)[] = []; private due = 0; private shown: Record<string, string> = {}; private sayT = 0; private offerAt = ''; private offer = (() => { const b = h('button', 'offer') as HTMLButtonElement; b.type = 'button'; b.addEventListener('click', () => { const c = CHALLENGES.find(q => q.id === this.offerAt); if (c) this.on.quest(c, true); }); return b; })(); 

  constructor(root: HTMLElement, settings: Settings, private on: UIEvents) {
    this.s = { ...settings }; if (lite && crashed) {
      this.loadEl.append(h('p', 'small', 'نجرّب الرسوم الخفيفة بعد التوقف السابق'));
    }
    const L = btn('pad left', ICON.left, 'يسار'), R = btn('pad right', ICON.right, 'يمين'), G = btn('pad gas', ICON.gas, 'بنزين'), B = this.brake = btn('pad brake', ICON.hand, 'هاند بريك، وللرجوع إذا وقفت'), H = btn('pad drift', ICON.drift, 'تفحيط'), U = this.lift = btn('pad lift', ICON.lift, 'على كفرين');
    const knob = h('i', 'knob'), base = h('div', 'wheel', svg(ICON.left), svg(ICON.right), knob), pull = h('div', 'zone pull', base), steer = h('div', 'zone steer', L, R), feet = h('div', 'zone feet', H, B, U, G); this.drop = [slider(pull, base, knob), zone(steer, [[L, 'left'], [R, 'right']]), zone(feet, [[G, 'gas'], [B, 'brake'], [H, 'hand'], [U, 'lift']])];
    this.map = new MiniMap(() => this.on.world()); this.map.el.setAttribute('role', 'button'); this.map.el.setAttribute('aria-label', 'الخريطة'); this.map.el.addEventListener('click', () => this.bigMap());
    const wake = h('div', 'wake'); for (const n of ['touchstart', 'touchend']) wake.addEventListener(n, e => { if (e.cancelable) e.preventDefault(); }, { passive: false }); wake.addEventListener('pointerdown', () => { this.seenAt = performance.now() + 1500; });
    this.drive = h('section', 'drive', wake, pull, steer, feet, h('div', 'corner', this.map.el, h('div', 'lines', this.chaseEl, this.questEl, this.driftEl, this.say, this.offer)), h('div', 'dial', this.speed), this.leanEl, this.endEl,
      h('div', 'tools', btn('tool', ICON.pause, 'إيقاف', () => this.on.key('pause')), btn('tool', ICON.camera, 'الكاميرا', () => this.on.key('camera')), btn('tool', ICON.film, 'إعادة المشاهدة', () => this.on.replay()), this.halt, this.flash, this.fix));
    this.endGo = item(ICON.reset, 'مرة ثانية', () => { const c = CHALLENGES.find(q => q.id === this.endId); this.endEl.classList.remove('on'); if (c) this.on.quest(c); }); this.endEl.append(h('div', '', this.endT, this.endS), this.endGo, btn('shutit', ICON.close, 'إخفاء', () => this.endEl.classList.remove('on')));
    const back = this.reel(); this.net = new OnlineUI(on.online, { open: (n, ...e) => this.open(n, ...e), close: () => this.close('drive'), tell: (t, c) => this.tell(t, c), garage: () => this.garage(), home: () => this.menu(this.hudNow!), page: () => this.page ? this.el.dataset.page ?? '' : '', settings: b => this.settings(b), map: (who, b) => { const q = this.on.spot(); this.open('map', h('div', 'panel wide', this.map.full({ ...q, yaw: q.car }, null, who)), btn('tool shut', ICON.close, 'رجوع', b)); } });
    this.el.append(this.drive, this.net.tags, this.net.hud, this.net.ready, back, this.loadEl, h('section', 'turn', svg('<rect x="15" y="5" width="18" height="34" rx="4"/><path d="M8 30a18 18 0 0 0 12 13M20 43l-6 1M20 43l-1-6"/>'), h('p', '', 'لف الجوال بالعرض'))); root.append(this.el); this.el.dataset.page = 'loading';
    document.addEventListener('gesturestart', e => e.preventDefault(), { passive: false } as AddEventListenerOptions); addEventListener('blur', () => this.free()); document.addEventListener('visibilitychange', () => { if (document.hidden) { this.free(); this.on.pause(); } }); matchMedia('(orientation: portrait)').addEventListener('change', e => { if (e.matches) { this.free(); this.on.pause(); } });
  }
  // ------------------------------------------------------------------ الإعادة: شريط زمن، سرعة، كاميرات، وتسجيل
  private syncReel: () => void = () => {};
  private reel(): HTMLElement {
    const on = this.on, range = h('input') as HTMLInputElement; range.type = 'range'; range.min = '0'; range.step = '0.05'; range.setAttribute('aria-label', 'وقت الإعادة'); let held = false; range.addEventListener('pointerdown', () => { held = true; }); for (const n of ['pointerup', 'pointercancel', 'change']) range.addEventListener(n, () => { held = false; }); range.addEventListener('input', () => on.seek(+range.value));
    const play = btn('tool', ICON.pause, 'تشغيل وإيقاف', () => { const r = on.reel(); if (r.hold && r.t > r.end - .1) on.seek(Math.max(0, r.end - 25)); on.film({ hold: !r.hold }); });
    let file: File | null = null; const dot = h('span', 'recdot'), text = h('span', '', 'تسجيل'), rec = h('button', 'big rec', dot, text) as HTMLButtonElement, keep = big('احفظ الفيديو', async () => { if (file && await save(file)) this.tell('تم', 'good'); }, 'go keep'), styles = STYLES.map(s => { const b = h('button', '', s.title) as HTMLButtonElement; b.type = 'button'; b.addEventListener('click', () => { on.style(s.id); mark(); }); return b; }), tall = big('طولي', () => { on.tall(!reel.tall); mark(); }, 'tallbtn'), best = big('أفضل اللحظات', () => { on.best(!reel.best); on.film({ hold: false }); mark(); }, 'bestbtn'), mark = () => { styles.forEach((b, k) => { const x = STYLES[k] === reel.style; b.classList.toggle('on', x); b.setAttribute('aria-pressed', String(x)); }); for (const [b, x] of [[tall, reel.tall], [best, reel.best]] as const) { b.classList.toggle('on', x); b.setAttribute('aria-pressed', String(x)); } }, bar = h('div', 'reel', h('div', 'line make', h('div', 'chips', ...styles), tall, best), h('div', 'line', play, btn('tool', ICON.freeze, 'وقف الزمن', () => on.freeze(true)), range, rec, keep)), sec = h('section', 'watch', this.still(() => stop()), btn('tool shut', ICON.close, 'إنهاء الإعادة', () => { void stop(); on.key('pause'); }), bar); rec.type = 'button'; keep.hidden = true; mark();
    // الإيقاف من أول لمسة وما ينتظر المتصفح؛ والضغطة الزايدة بعده ما تبدأ تسجيل جديد وتضيّع المقطع
    let busy = false, ended = 0;
    const stop = async () => { if (!on.reel().recording || busy) return; busy = true; ended = performance.now(); rec.classList.remove('on'); rec.classList.add('wait'); text.textContent = 'تسجيل'; sec.classList.remove('rolling'); file = await on.stopRecord(); busy = false; ended = performance.now(); rec.classList.remove('wait'); keep.hidden = !file; if (!file) this.tell('ما اكتمل التسجيل', 'bad'); }, begin = () => { if (busy || performance.now() - ended < 1200) return; file = null; keep.hidden = true; if (!on.reel().frozen && (on.reel().t > on.reel().end - .3 || reel.best)) on.seek(reel.best ? 0 : Math.max(0, on.reel().end - 25)); if (on.record()) { on.film({ hold: false }); sec.classList.add('rolling'); rec.classList.add('on'); } else this.tell('التسجيل غير متاح في هذا المتصفح', 'bad'); }, toggle = () => { if (on.reel().recording) void stop(); else begin(); };
    rec.addEventListener('pointerdown', e => { e.preventDefault(); toggle(); }); rec.addEventListener('click', e => { if (e.detail === 0) toggle(); });
    let was = ''; this.syncReel = () => { const r = on.reel(); if (!held) range.value = String(r.t); range.max = String(r.end); const k = `${r.hold}|${r.recording ? Math.floor(r.recording) : ''}`; if (r.recording && r.hold && !r.frozen) void stop(); if (k === was) return; was = k; play.replaceChildren(svg(r.hold ? ICON.play : ICON.pause)); if (!busy) text.textContent = r.recording ? `إيقاف ${Math.floor(r.recording)} ث` : 'تسجيل'; rec.classList.toggle('on', !!r.recording && !busy); };
    return sec;
  }
  /** الأونلاين */ net!: OnlineUI; private hudNow: HudState | null = null;
  // ------------------------------------------------------------------ وقف الزمن: سحب يلف النظر، عصا تمشي، وزر يكمل
  private iced = false; private syncStill: () => void = () => {}; private iceWake: () => void = () => {};
  private still(stop: () => Promise<void>): HTMLElement {
    const on = this.on, pad = h('div', 'gaze'), knob = h('i'), stick = h('div', 'stick', knob), tour = item(ICON.orbit, 'جولة', () => { on.tour(!on.reel().tour); this.syncStill(); }, 'round'), go = item(ICON.play, 'كمّل', async () => { /* في القيادة ما فيه زر إيقاف، فالتسجيل يخلص أول ويبان زر الحفظ */ if (on.reel().recording && this.phase === 'drive') { await stop(); return; } on.freeze(false); }, 'go');
    let id = -1, x = 0, y = 0, far = false, seen = 0; const box = h('div', 'still', pad, stick, h('div', 'bar', go, tour)), wake = () => { seen = performance.now(); box.classList.remove('quiet'); }; box.addEventListener('pointerdown', wake, true); pad.addEventListener('pointerdown', e => { if (id >= 0) return; far = false; id = e.pointerId; x = e.clientX; y = e.clientY; try { pad.setPointerCapture(id); } catch { /* ارتفع */ } }); pad.addEventListener('pointermove', e => { if (e.pointerId !== id) return; /* اللمسة وحدها تطلّع الأزرار، والسحب يمسك الكاميرا */ if (!far && Math.hypot(e.clientX - x, e.clientY - y) < 8) return; if (!far) { far = true; x = e.clientX; y = e.clientY; } wake(); const k = 1.5 / innerHeight; on.look((e.clientX - x) * k, (y - e.clientY) * k); x = e.clientX; y = e.clientY; }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) pad.addEventListener(n, e => { if (e.pointerId === id) id = -1; });
    let sid = -1; const put = (e: PointerEvent) => { const r = stick.getBoundingClientRect(), R = r.width * .34; let a = (e.clientX - r.left - r.width / 2) / R, b = (e.clientY - r.top - r.height / 2) / R; const l = Math.hypot(a, b); if (l > 1) { a /= l; b /= l; } knob.style.transform = `translate(${(a * R).toFixed(1)}px,${(b * R).toFixed(1)}px)`; on.glide(a, -b); }, off = () => { sid = -1; knob.style.transform = ''; on.glide(0, 0); };
    stick.addEventListener('pointerdown', e => { e.stopPropagation(); if (sid >= 0) return; sid = e.pointerId; try { stick.setPointerCapture(sid); } catch { /* ارتفع */ } put(e); }); stick.addEventListener('pointermove', e => { if (e.pointerId === sid) put(e); }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) stick.addEventListener(n, e => { if (e.pointerId === sid) off(); });
    for (const el of [pad, stick]) for (const n of ['touchstart', 'touchmove', 'touchend']) el.addEventListener(n, e => { if (e.cancelable) e.preventDefault(); }, { passive: false });
    this.drop.push(() => { id = -1; if (sid >= 0) off(); }); this.iceWake = wake; this.syncStill = () => { const t = on.reel().tour; if (sid >= 0) seen = performance.now(); box.classList.toggle('quiet', performance.now() - seen > 3200); if (tour.classList.contains('on') !== t) { tour.classList.toggle('on', t); tour.setAttribute('aria-pressed', String(t)); } };
    return box;
  }
  private free() { for (const f of this.drop) f(); release(); }
  get modal() { return !this.isReady || !!this.page || this.dead; }
  setTrack() { /* لا خريطة في هذه النسخة */ }
  setSettings(s: Settings) { this.s = { ...s }; }
  slowGpu() { /* يخص الكمبيوتر */ }

  // ------------------------------------------------------------------ التحميل
  private bootStep = ''; private born = performance.now(); private hype = 0;
  loading(x: number, step: string, detail = '') {
    if (this.isReady) return;
    if (!this.hype) { const next = () => { this.stepEl.textContent = HYPE[Math.floor((performance.now() - this.born) / 2600) % HYPE.length]; }; next(); this.hype = window.setInterval(next, 400); }
    const value = Math.floor(Math.min(1, x) * 100);
    this.bar.style.transform = 'scaleX(' + x + ')';
    this.bar.parentElement!.setAttribute('aria-valuenow', String(value));
    this.pct.textContent = value + '%';
    if (step && step !== this.bootStep) {
      this.bootStep = step;
      if (!detail) boot(step);
    }
  }
  ready() {
    this.loading(1, '');
    clearInterval(this.hype); this.stepEl.textContent = 'جاهز!';
    this.isReady = true;
    started();
    this.loadEl.classList.add('gone');
    setTimeout(() => this.loadEl.remove(), 500);
  }

  // ------------------------------------------------------------------ أعطال
  unsupported(why = '') { this.stop('متصفحك لا يدعم هذه الرسوم', 'فعّل تسريع الرسوم أو افتح اللعبة بمتصفح يدعم WebGL 2.', why); }
  deviceLost(why = '') { if (document.hidden) document.addEventListener('visibilitychange', () => location.reload(), { once: true }); this.stop('توقف معالج الرسوم', 'اضغط الزر وترجع اللعبة.', why); }
  fatal(title: string, why: string) { void title; this.stop('ما قدرت اللعبة تشتغل', /^A part/.test(why) ? 'تأكد من الاتصال وأعد فتح الصفحة.' : 'كرت الرسم في جهازك رفض جزء من اللعبة. صوّر لنا هذي الشاشة.', why); }
  private stop(title: string, text: string, why: string) { this.dead = this.isReady = true; boot(null); this.free(); this.loadEl.remove(); this.open('fatal', h('div', 'panel', h('h2', '', title), h('p', '', text), why ? h('p', 'why', why.slice(0, 260)) : null, big('إعادة المحاولة', () => location.reload(), 'go'))); }

  // ------------------------------------------------------------------ الصفحات
  private open(name: string, ...el: (HTMLElement | null)[]) { this.page?.remove(); this.page = h('section', 'page ' + name, ...el); this.el.append(this.page); this.el.dataset.page = name; this.free(); }
  private close(name: string) { this.page?.remove(); this.page = null; this.el.dataset.page = name; }
  private enter(p: Phase, s: HudState) {
    this.phase = p; this.due = 0;
    if (p === 'menu' && this.net.inside) this.net.room(); else if (p === 'menu' && this.page && this.el.dataset.page === 'online') { /* طلع من غرفة ورجع لصفحة الأونلاين */ this.hudNow = s; } else if (p === 'menu') this.menu(s); else if (p === 'pause') this.pause(s); else if (p === 'finish') { if (this.done === s.result && s.result) this.finish(s); else { this.close('finish'); this.due = performance.now() + 1700; } } else this.close(p === 'replay' ? 'replay' : 'drive');
    this.iced = false; if (p === 'countdown') { this.done = null; this.shown = {}; } this.el.classList.toggle('arrows', useArrows()); this.el.classList.remove('calm'); this.seenAt = performance.now() + 900;
  }
  private go() { const d = document.documentElement as any; if (/Android/.test(navigator.userAgent) && !document.fullscreenElement) d.requestFullscreen?.({ navigationUI: 'hide' }).then(() => (screen.orientation as any)?.lock?.('landscape')).catch(() => {}); this.on.start(); }
  private menu(s: HudState) { this.hudNow = s;
    const tab = (icon: string, t: string, run: () => void) => { const b = btn('tab', icon, t, run); b.append(h('span', '', t)); return b; }, back = () => this.menu(s);
const n = this.on.done().size, R = rank(n), chip = h('button', 'rank', svg(ICON.star), h('b', '', R.title), h('span', '', `${n} / ${CHALLENGES.length}`)) as HTMLButtonElement; chip.type = 'button'; chip.addEventListener('click', () => this.quests(back));
    this.open('menu', chip, h('div', 'cars', this.garage()), h('div', 'low', big('انطلق', () => this.go(), 'go'), h('div', 'tabs', (() => { const b = tab(ICON.net, 'أونلاين', () => this.net.home()); b.classList.add('net'); return b; })(), tab(ICON.flag, 'التحديات', () => this.quests(back)), tab(ICON.paint, 'الورشة', () => this.workshop(back)), tab(ICON.head, 'السائق', () => this.wardrobe(back)), tab(ICON.cloud, 'الطقس', () => this.skies(back)), tab(ICON.gear, 'الإعدادات', () => this.settings(back)))), ...(lite ? [big('الرسوم خفيفة الآن. رجّع الجودة الكاملة', () => { this.s = choose('auto', this.s); location.reload(); }, 'lite')] : []));
  }
  private busy = false;
  /** السيارات: سهم يمين ويسار، والسيارة تتبدل قدامك بدون تحميل الصفحة */
  private garage(): HTMLElement {
    const I = ICON, name = h('b'), tag = h('span', 'tag'), bar = h('i'), dots = h('div', 'dots', ...VEHICLES.map(() => h('i'))), draw = (id: string) => { const k = VEHICLES.findIndex(v => v.id === id); name.textContent = VEHICLES[k].title; tag.textContent = VEHICLES[k].tag ?? ''; [...dots.children].forEach((d, i) => d.classList.toggle('on', i === k)); }, box = h('div', 'garage'); let want = VEHICLE.id;
    const step = async (by: number) => { const k = VEHICLES.findIndex(v => v.id === want); want = VEHICLES[(k + by + VEHICLES.length) % VEHICLES.length].id; draw(want); if (this.busy) return; this.busy = true; box.classList.add('busy'); while (VEHICLE.id !== want) { const id = want; if (!await this.on.vehicle(id, x => { bar.style.transform = `scaleX(${id === want ? x : 0})`; })) { want = VEHICLE.id; draw(want); name.textContent = 'ما وصلت، جرّب ثانية'; break; } } this.busy = false; if (this.net.inside) this.net.changed(); box.classList.remove('busy'); bar.style.transform = 'scaleX(0)'; };
    box.append(btn('tool', I.next, 'السيارة السابقة', () => void step(-1)), h('div', 'name', name, tag, dots, h('div', 'track', bar)), btn('tool', I.prev, 'السيارة التالية', () => void step(1))); draw(want); return box;
  }
  /** الخريطة الكاملة: اضغط مكان وتنتقل له على طول */
  private bigMap() { if (this.on.online.duel) { this.on.key('pause'); return; } this.on.pause(); const q = this.on.spot(); this.open('map', h('div', 'panel wide', this.map.full({ ...q, yaw: q.car }, p => this.on.place(p))), btn('tool shut', ICON.close, 'رجوع', () => this.on.resume())); }
  /** قائمة التحديات موزعة على الأماكن */
  /** السحب على الفراغ يلف الكاميرا */
  private spin() {
    const el = this.page!; let x = NaN; el.addEventListener('pointerdown', e => { if (e.target === el) x = e.clientX; }); el.addEventListener('pointermove', e => { if (x === x) { this.on.turn((e.clientX - x) * .4); x = e.clientX; } }); for (const n of ['pointerup', 'pointercancel']) el.addEventListener(n, () => { x = NaN; });
  }
  /** اختيار الشماغ والكاميرا قريبة من السائق */
  private wardrobe(back: () => void) {
    const B = DRIVERS.map(d => { const i = h('img') as HTMLImageElement; i.src = `shemagh/${d.id}.webp`; i.alt = ''; i.draggable = false; const b = h('button', 'look', i, h('span', '', d.title)) as HTMLButtonElement; b.type = 'button'; b.addEventListener('click', () => { const p = this.on.dress(d.id); mark(); b.classList.add('wait'); void p.then(() => { B.forEach(q => q.classList.remove('wait')); mark(); }); }); return b; }), mark = () => B.forEach((b, k) => { const on = DRIVERS[k].id === driver.look; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
    this.open('shop', h('div', 'side work', h('div', 'row head', h('h2', '', 'السائق'), big('تم', () => { this.on.show(null); back(); }, 'go')), h('div', 'looks', ...B), VEHICLE.closed ? h('p', 'small', 'زجاج هذه السيارة مظلل، فالسائق يبان في الشاص واللكزس واللاندكروزر.') : null)); mark(); this.on.show(-48, !VEHICLE.closed); this.spin();
  }
  /** آخر لحظة احتاج فيها يشوف الأزرار */ private seenAt = 0; private slowAt = 0; private taught = false; private endGone = 0; private tabAt: Where | 'cars' = 'highway';
  private quests(back: () => void) {
    const done = this.on.done(), R = rank(done.size), grid = h('div', 'cards'), tabs: [Where | 'cars', string][] = [...(Object.keys(WHERE) as Where[]).map(w => [w, WHERE[w]] as [Where, string]), ['cars', 'حسب السيارة']], list = (t: Where | 'cars') => CHALLENGES.filter(c => t === 'cars' ? c.car : c.place === t);
    const card = (c: Challenge) => {
      const car = c.car && VEHICLES.find(v => v.id === c.car), fill = h('i'), b = h('button', 'card' + (done.has(c.id) ? ' done' : ''), h('div', 'cap', h('b', '', c.title), done.has(c.id) ? svg(ICON.check) : null), h('p', '', c.text), h('div', 'foot', stars(c.hard), car ? h('span', 'with', svg(ICON.cars), car.title) : null), h('div', 'fill', fill)) as HTMLButtonElement; b.type = 'button';
      b.addEventListener('click', async () => { if (this.busy) return; if (car && VEHICLE.id !== car.id) { this.busy = true; b.classList.add('wait'); const ok = await this.on.vehicle(car.id, x => { (fill as HTMLElement).style.transform = `scaleX(${x})`; }); this.busy = false; b.classList.remove('wait'); if (!ok) { b.querySelector('p')!.textContent = 'ما وصلت السيارة، جرّب ثانية'; return; } if (!b.isConnected) return; } this.on.quest(c); }); return b;
    };
    const bar = h('div', 'chips places'), draw = () => { bar.replaceChildren(...tabs.map(([t, name]) => { const L = list(t), n = L.filter(c => done.has(c.id)).length, b = h('button', t === this.tabAt ? 'on' : '', name, h('small', '', `${n}/${L.length}`)) as HTMLButtonElement; b.type = 'button'; b.addEventListener('click', () => { if (this.busy) return; this.tabAt = t; draw(); }); return b; })); grid.replaceChildren(...list(this.tabAt).map(card)); grid.scrollTop = 0; };
    const way = h('i'); (way as HTMLElement).style.transform = `scaleX(${done.size / CHALLENGES.length})`; draw();
    this.open('quests', h('div', 'head', btn('tool', ICON.next, 'رجوع', () => { if (!this.busy) back(); }), h('h2', '', 'التحديات'), h('div', 'level', h('div', '', h('b', '', R.title), h('span', '', R.next ? `باقي ${R.next - done.size} للقب الجاي` : 'خلصتها كلها')), h('div', 'way', way))), bar, grid);
  }
  /** الورشة: لون الشاص واستكراته، والسيارة تدور أمامك */
  private workshop(back: () => void) {
    const group = (title: string, ...kids: Node[]) => h('div', 'group', h('h3', '', title), ...kids), all: (() => void)[] = [], refresh = () => all.forEach(f => f()), pick = (cls: string, label: string, is: () => boolean, run: () => void, ...kids: Node[]) => { const b = h('button', cls, ...(kids.length ? kids : [label])) as HTMLButtonElement; b.type = 'button'; b.setAttribute('aria-label', label); b.addEventListener('click', () => { run(); refresh(); }); all.push(() => { b.classList.toggle('on', is()); b.setAttribute('aria-pressed', String(is())); }); return b; };
    const colors = h('div', 'swatches', ...COLORS.map(c => { const b = pick('swatch', c.title, () => paint.color === c.id, () => setPaint({ color: c.id }), h('i')); (b.firstChild as HTMLElement).style.background = c.hex; return b; }));
    const stickers = h('div', 'chips', ...STICKERS.filter(c => VEHICLE.id === 'shas' || c.id !== 'factory').map(c => pick('', c.title, () => paint.sticker === c.id, () => setPaint({ sticker: c.id }))));
    const tints = h('div', 'chips tints', ...TINTS.map((c, k) => { const b = pick('', c.title, () => paint.tint === k, () => { setPaint({ tint: k }); this.on.show(48); }, h('i'), h('span', '', c.title)); (b.firstChild as HTMLElement).style.setProperty('--k', String(c.side)); return b; }));
    // اللوحة: أرقام وثلاثة حروف، وصورتها تتغير وأنت تكتب
    const show = h('div', 'plate'), redraw = () => show.replaceChildren(drawPlate(paint.digits, paint.letters, 512)), field = h('input') as HTMLInputElement; field.type = 'text'; field.inputMode = 'numeric'; field.maxLength = 4; field.autocomplete = 'off'; field.setAttribute('aria-label', 'أرقام اللوحة'); field.enterKeyHint = 'done'; field.value = paint.digits;
    field.addEventListener('input', () => { const v = plateDigits(field.value); if (field.value !== v) field.value = v; if (v) { setPaint({ digits: v }); redraw(); } }); field.addEventListener('focus', () => this.on.show(180)); field.addEventListener('blur', () => { field.value = paint.digits; }); field.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') field.blur(); });
    const letters = [0, 1, 2].map(k => { const q = document.createElement('select'); q.setAttribute('aria-label', ['الحرف الأول', 'الحرف الثاني', 'الحرف الثالث'][k]); for (const l of Object.keys(PLATE_LETTERS)) { const o = document.createElement('option'); o.value = l; o.textContent = l === 'ه' ? 'هـ' : l; q.append(o); } q.value = paint.letters[k]; q.addEventListener('change', () => { const a = [...paint.letters]; a[k] = q.value; setPaint({ letters: a.join('') }); redraw(); this.on.show(180); }); return q; }); redraw();
    this.open('shop', h('div', 'side work', h('div', 'row head', h('h2', '', 'التعديل'), big('تم', () => { this.on.show(null); back(); }, 'go')), group('اللون', colors), ...(VEHICLE.closed ? [] : [group('التظليل', tints)]), group('اللوحة', show, h('div', 'plate-in', ...letters, field)), group('الاستكر', stickers))); refresh(); this.on.show(75);
    this.spin();
  }
  private pause(_s: HudState) { if (this.page?.classList.contains('map')) return; const back = () => this.pause(_s); this.open('pause', h('div', 'side', h('h2', '', 'استراحة'), item(ICON.play, 'كمّل', () => this.on.resume(), 'main'), h('div', 'pairs', ...(_s.quest ? [item(ICON.close, 'اترك التحدي', () => { this.on.quest(null); this.on.resume(); })] : [item(ICON.flag, 'التحديات', () => this.quests(back))]), item(ICON.map, 'الخريطة', () => this.bigMap()), item(ICON.film, 'الإعادة', () => { this.on.resume(); this.on.replay(); }), item(ICON.cloud, 'الطقس والأنوار', () => this.skies(back)), item(ICON.gear, 'الإعدادات', () => this.settings(back)), item(ICON.cars, 'السيارات', () => this.on.menu())))); }
  private done: HudState['result'] = null;
  private finish(s: HudState) {
    this.due = 0; const r = this.done = s.result; if (!r) { this.on.menu(); return; } const last = r.previousBest, fresh = r.best && last === null;
    this.open('result', h('div', 'side', h('h1', '', r.best ? 'رقم جديد!' : 'وصلت!'), h('b', 'final', clock(r.time, 2, true)), h('p', 'sub', fresh ? 'أول وقت مسجل لك' : last !== null ? `${delta(r.time - last)} عن أفضل وقت` : ''), h('dl', '', h('dt', '', 'أعلى سرعة'), h('dd', '', `${Math.round(r.topSpeed * 3.6)} كم/س`), ...(DUNES ? [] : [h('dt', '', 'العقوبات'), h('dd', '', r.penalties ? `${r.penalties} ث` : 'لا شيء')]), ...(ROAD ? [h('dt', '', 'تجاوزت'), h('dd', '', `${s.passed ?? 0} سيارة`)] : [])), big('مرة ثانية', () => this.on.restart(), 'go'), ...(DESERT ? [] : [big('شاهد الإعادة', () => this.on.replay())]), big('القائمة', () => this.on.menu())));
  }
  /** الطقس والوقت وأنوار السيارة. الجو يتغير ورا اللوحة وأنت تختار */
  private skies(back: () => void) {
    const row = <K extends keyof typeof sky>(label: string, key: K, all: [string, (typeof sky)[K]][]) => { const g = h('div', 'opts'), draw = () => g.replaceChildren(...all.map(([t, v]) => { const b = h('button', sky[key] === v ? 'on' : '', t) as HTMLButtonElement; b.type = 'button'; b.addEventListener('click', () => { setSky({ [key]: v }); draw(); }); return b; })); draw(); return h('div', 'row', h('span', '', label), g); };
    this.open('settings skies', h('div', 'panel two', h('div', 'row head', h('h2', '', 'الطقس والأنوار'), big('رجوع', back, 'go')), row('الطقس', 'wx', [['تلقائي', 'auto'], ['صحو', 'clear'], ['غائم', 'cloudy'], ['مطر', 'rain'], ['غبار', 'haze'], ['عاصفة', 'storm']]), row('الوقت', 'hour', [['تلقائي', 'auto'], ['نهار', 'day'], ['العصر الذهبي', 'golden'], ['مغرب', 'dusk'], ['ليل', 'night']]), row('أنوار سيارتك', 'lamps', [['تلقائي', 'auto'], ['شغالة', 'on'], ['مطفية', 'off']])));
  }
  private settings(back: () => void) {
    const row = (label: string, options: [string, () => boolean, () => void][]) => { const g = h('div', options.length > 4 ? 'opts five' : 'opts'), draw = () => g.replaceChildren(...options.map(([t, is, run]) => { const b = h('button', is() ? 'on' : '', t) as HTMLButtonElement; b.type = 'button'; b.addEventListener('click', () => { run(); draw(); }); return b; })); draw(); return h('div', 'row', h('span', '', label), g); };
    const set = (o: Partial<Settings>) => { this.s = { ...this.s, ...o }; saveSettings(this.s); this.on.settings({ ...this.s }); }, q = (p: Pick, t: string): [string, () => boolean, () => void] => [t, () => quality() === p, () => { this.s = choose(p, this.s); this.on.settings({ ...this.s }); }], v = (x: number, t: string): [string, () => boolean, () => void] => [t, () => Math.abs(this.s.volume - x) < .05, () => set({ volume: x })], a = (x: number, t: string): [string, () => boolean, () => void] => [t, () => Math.abs(this.s.steeringHelp - x) < .05, () => set({ steeringHelp: x })];
    const about = h('p', 'small', setup().text), fitRow = h('div', 'row fit', h('span', '', 'وزنية السيارة'), row('', SETUPS.map(q => [q.title, () => setup().id === q.id, () => { this.on.setup(q.id); about.textContent = setup().text; }] as [string, () => boolean, () => void])).lastElementChild!, about);
    this.open('settings', h('div', 'panel two', h('div', 'row head', h('h2', '', 'الإعدادات'), big('رجوع', back, 'go')), row('الرسوم', [q('auto', 'تلقائي'), q('old', 'قديم'), q('low', 'خفيف'), q('medium', 'متوسط'), q('high', 'عالي')]), row('الأولوية', [['وضوح', () => !smooth(), () => { setSmooth(false, this.s); this.on.settings({ ...this.s }); }], ['سلاسة', () => smooth(), () => { setSmooth(true, this.s); this.on.settings({ ...this.s }); }]]), row('الدركسون', [['سحب', () => !useArrows(), () => setArrows(false, this.s)], ['سهمين', () => useArrows(), () => setArrows(true, this.s)]]), row('أزرار القيادة', [['تختفي', () => hides(), () => setHides(true, this.s)], ['ظاهرة', () => !hides(), () => setHides(false, this.s)]]), fitRow, row('مساعدة القيادة', [a(1, 'كاملة'), a(.5, 'متوسطة'), a(0, 'بدون')]), row('الصوت', [v(0, 'مغلق'), v(.4, 'هادي'), v(.8, 'عالي')]), row('الدوريات', [['تطاردك', () => patrols, () => setPatrols(true)], ['بدون', () => !patrols, () => setPatrols(false)]])));
  }

  // ------------------------------------------------------------------ أثناء القيادة
  private duelWas: unknown = null; private sideWas = '';
  private put(el: HTMLElement, key: string, v: string) { if (this.shown[key] !== v) { this.shown[key] = v; el.textContent = v; } }
  private tell(t: string, cls = '') { this.say.textContent = t; this.say.className = 'say on ' + cls; this.sayT = performance.now() + 2200; }
  update(s: HudState) {
    if (this.dead || !this.isReady) return; if (s.phase !== this.phase) this.enter(s.phase, s); const now = performance.now(); if (this.due && now > this.due) this.finish(s);
    this.hudNow = s; this.net.update(s); 
    if (!!s.frozen !== this.iced) { this.iced = !!s.frozen; this.iceWake(); this.free(); this.el.dataset.page = this.iced ? 'freeze' : s.phase === 'replay' ? 'replay' : this.page ? this.el.dataset.page : 'drive'; this.seenAt = now + 900; }
    if (s.phase === 'replay' || s.frozen) this.syncReel(); if (s.frozen) { this.syncStill(); return; } if (this.sayT && now > this.sayT) { this.sayT = 0; this.say.classList.remove('on'); } if (this.page || s.phase === 'replay') return;
    this.put(this.speed, 'kmh', String(Math.round(Math.abs(s.speed) * 3.6))); if (s.say) { this.tell(s.say.text, s.say.good ? 'good' : 'bad'); s.say = null; }
    { const slow = Math.abs(s.speed) < 1.5; if (!slow) this.slowAt = 0; else if (!this.slowAt) this.slowAt = now; if ((slow && now - this.slowAt > 450) || !hides()) this.seenAt = Math.max(this.seenAt, now); this.el.classList.toggle('calm', now - this.seenAt > 1600); }
    this.drive.classList.toggle('film', !!s.cinema); { const k = Math.abs(s.speed) < 1.2 || s.gear < 0 ? 'back' : 'hand'; if (this.brake.dataset.does !== k) { this.brake.dataset.does = k; this.brake.replaceChildren(svg(ICON[k])); } }
    { const c = s.chase, w = s.wear ?? 0; this.chaseEl.classList.toggle('on', !!c); if (c) { const m = c.hold > .05 ? 'hold' : c.hide > .02 ? 'hide' : ''; this.put(this.chaseT, 'ch', c.text ? c.text : m === 'hold' ? 'تحرك!' : m === 'hide' ? 'كمّل، تضيعهم' : `${Math.round(c.near)} م`); this.chaseEl.dataset.now = m; this.chaseB.style.transform = `scaleX(${m === 'hold' ? c.hold : c.hide})`; for (let k = 0; k < 3; k++) this.chaseN.children[k].classList.toggle('on', k < c.level); } const d = w > .6 ? 'bad' : w > .3 ? 'worn' : ''; if (this.fix.dataset.wear !== d) this.fix.dataset.wear = d; }
    { const z = s.hazard ?? 0; this.flash.classList.toggle('on', z > 0); this.flash.classList.toggle('lit', z > 1); }
    { const k = LIFTS.has(VEHICLE.id) && setup().id !== 'ski'; this.lift.classList.toggle('has', k); this.lift.classList.toggle('ready', !!s.canLift || !!s.two); const t = s.two; this.leanEl.classList.toggle('on', !!t); if (t) { this.needle.style.transform = `translateX(${(t.lean * t.side * 46).toFixed(1)}cqw)`; this.leanEl.classList.toggle('risk', Math.abs(t.lean) > .55); if (!this.taught) { this.taught = true; this.tell('لف جهة المؤشر عشان توازنها', 'good'); } } }
    { const e = s.ended, k = e ? e.id + e.text : ''; if (k !== this.endAt) { this.endAt = k; this.endEl.classList.toggle('on', !!e); if (e) { const n = this.on.done().size, R = rank(n); this.endId = e.id; this.endEl.classList.toggle('bad', !e.good); this.endT.textContent = e.text; this.endS.textContent = e.good ? `${R.title} · ${n} من ${CHALLENGES.length}` : CHALLENGES.find(c => c.id === e.id)?.title ?? ''; this.endGone = now + 9000; } } if (this.endGone && now > this.endGone) { this.endGone = 0; this.endEl.classList.remove('on'); } }
    this.put(this.questT, 'qt', s.quest?.title ?? ''); const q = s.target; this.put(this.questV, 'qv', s.quest ? s.quest.text + (q ? ` · ${Math.round(q.distance / 10) * 10} م` : '') : ''); this.questEl.classList.toggle('on', !!s.quest);
    const o = s.offer ?? ''; if (o !== this.offerAt) { this.offerAt = o; const c = CHALLENGES.find(q => q.id === o); if (c) this.offer.replaceChildren(svg(ICON.flag), h('b', '', c.title)); this.offer.classList.toggle('on', !!c); }
    const D = s.drift, live = !!D && D.points > 40, over = !!D && !live && D.shown < 2.2; this.driftEl.classList.toggle('on', live || over); this.driftEl.classList.toggle('done', over); if (D && (live || over)) { this.put(this.driftN, 'dn', (live ? D.points : D.last).toLocaleString('en')); this.put(this.driftX, 'dx', live ? D.mult > 1 ? `×${D.mult}` : '' : D.record ? 'رقم جديد' : ''); }
    const p = this.on.spot(), D2 = this.on.online.duel; this.map.draw(p, p.goal, now, p.cops, D2 ? 300 : undefined); const side = D2 ? D2.team : ''; if (D2 !== this.duelWas || side !== this.sideWas) { this.duelWas = D2; this.sideWas = side; this.el.classList.toggle('versus', !!D2); this.el.classList.toggle('police', D2?.team === 'cop'); this.flash.replaceChildren(svg(D2?.team === 'cop' ? ICON.siren : ICON.hazard)); this.flash.setAttribute('aria-label', D2?.team === 'cop' ? 'السفتي' : 'فليشر'); }
  }
}
