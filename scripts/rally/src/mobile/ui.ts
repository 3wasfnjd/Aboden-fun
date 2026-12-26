/** واجهة الجوال: التحميل، القائمة، أزرار القيادة، العدادات، التوقف، والنتيجة. */
import './ui.css';
import type { HudState, Phase, Settings } from '../types';
import { clock, delta } from '../ui/format';
import { setSky, sky } from '../weather';
import { boot, started, choose, crashed, lite, loadSettings, quality, saveSettings, setSimple, setSmooth, smooth, simpleLight, setArrows, useArrows, type Pick } from './settings';
import { DESERT, DUNES, ROAD, WORLD } from '../map';
import type { World } from '../world/world';
import { MiniMap, type Dot } from './minimap';
import { CHALLENGES, PLACES, type Challenge, type Place } from '../game/challenges';
import { VEHICLE, VEHICLES } from '../vehicle';
import { DRIVERS, driver } from '../driver_look';
import { COLORS, PLATE_LETTERS, STICKERS, paint, plateDigits, setPaint } from '../paint';
import { drawPlate } from '../render/plate';
import { release, slider, zone } from './touch';
import { patrols, setPatrols } from '../game/police';
import { save } from './recorder';
import { reel, STYLES } from '../reel';

export { chosen, loadSettings, saveSettings } from './settings';
export interface UIEvents { start(): void; restart(): void; resume(): void; menu(): void; replay(): void; settings(s: Settings): void; pause(): void; key(a: 'camera' | 'reset' | 'pause'): void; /** شماغ السائق */ dress(id: string): Promise<boolean>; /** الورشة: زاوية الكاميرا حول السيارة، أو null للرجوع */ show(a: number | null, near?: boolean): void; turn(by: number): void; /** الإعادة */ reel(): Reel; film(o: { hold: boolean }): void; seek(t: number): void; style(id: string): void; tall(on: boolean): void; best(on: boolean): void; record(): boolean; stopRecord(): Promise<File | null>; /** العالم */ place(p: Place): void; spot(): Dot & { car: number; goal: { x: number; y: number } | null; cops: { x: number; y: number; siren: boolean }[] }; world(): World; vehicle(id: string, tell: (x: number) => void): Promise<boolean>; quest(c: Challenge | null, here?: boolean): void; done(): Set<string> }
export interface Reel { t: number; end: number; hold: boolean; ready: boolean; recording: number }

const h = (tag: string, cls = '', ...kids: (string | Node | null)[]) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids.filter((k): k is string | Node => k !== null)); return e; };
const svg = (body: string, box = '0 0 48 48') => { const t = document.createElement('template'); t.innerHTML = `<svg viewBox="${box}" aria-hidden="true">${body}</svg>`; return t.content.firstChild as SVGElement; };
const ICON: Record<string, string> = {
  left: '<path d="M30 8 14 24l16 16"/>', right: '<path d="m18 8 16 16-16 16"/>',
  gas: '<rect x="15" y="5" width="18" height="34" rx="5"/><path d="M20 13h8M20 20h8M20 27h8"/>', brake: '<rect x="7" y="12" width="34" height="20" rx="5"/><path d="M15 18v8M24 18v8M33 18v8"/>',
  hand: '<circle cx="24" cy="24" r="13"/><path d="M24 17v8M24 30v1M6 14a21 21 0 0 0 0 20M42 14a21 21 0 0 1 0 20"/>',
  pause: '<path d="M17 11v26M31 11v26"/>', camera: '<rect x="5" y="14" width="28" height="22" rx="5"/><path d="m33 22 10-6v18l-10-6"/>', film: '<rect x="6" y="11" width="36" height="26" rx="4"/><path d="m20 18 11 6-11 6z"/>', play: '<path d="m17 10 20 14-20 14z"/>', close: '<path d="m13 13 22 22M35 13 13 35"/>', reset: '<path d="M38 24a14 14 0 1 1-4-10M35 5v10H25"/>',
};
Object.assign(ICON, {
  back: '<path d="M24 9v29M12 27l12 12 12-12"/>', wrench: '<path d="M31 8a10 10 0 0 0-9 14L8 36l5 5 14-14a10 10 0 0 0 13-12l-6 6-6-2-2-6 6-6z"/>',
  head: '<circle cx="24" cy="23" r="8"/><path d="M9 41c5-6 4-12 4-19C13 12 18 6 24 6s11 6 11 16c0 7-1 13 4 19M13 16h22"/>', drift: '<circle cx="19" cy="21" r="12"/><circle cx="19" cy="21" r="4"/><path d="M31 33c5-1 6-6 11-5M27 40c6 0 8-5 14-4"/>', prev: '<path d="M30 10 16 24l14 14"/>', next: '<path d="m18 10 14 14-14 14"/>', paint: '<path d="M24 6s13 14 13 23a13 13 0 0 1-26 0C11 20 24 6 24 6z"/>', flag: '<path d="M12 43V6M12 9h24l-6 8 6 8H12"/>', gear: '<path d="M8 14h20M36 14h4M8 34h4M20 34h20"/><circle cx="32" cy="14" r="4"/><circle cx="16" cy="34" r="4"/>', map: '<path d="m6 12 12-5 12 5 12-5v29l-12 5-12-5-12 5zM18 7v29M30 12v29"/>',
});
const btn = (cls: string, icon: string, label: string, run?: () => void) => { const b = h('button', cls, svg(icon)) as HTMLButtonElement; b.type = 'button'; b.setAttribute('aria-label', label); if (run) b.addEventListener('click', run); return b; };
const big = (label: string, run: () => void, cls = '') => { const b = h('button', 'big ' + cls, label) as HTMLButtonElement; b.type = 'button'; b.addEventListener('click', run); return b; };

/** عبارات التحميل: ترتيبها عشوائي وتتبدل كل ثانيتين ونص */
const HYPE = ['الدرب فاضي يا الذيب، والميدان ياحميدان', 'دوووس ولا توقف', 'انتبه من الحكومه، لا تطرح', 'أول دعسة دايم لها طعم غير', 'من جد وجد، ومن وزن الطارة عقد', 'لا تشيل رجلك عن البنزين، خابرينك قدها', 'اللي يهاب ما يفحّط', 'النفود ياطير البر', 'سرها يا ذيبان', 'اليوم تكسر رقمك وتخلي العلوم لك', 'كفو يا طارة', 'الدركسون بيدك يا الذيب… ورّنا علومك', 'هنا مدرسة'].sort(() => Math.random() - .5);

export class UI {
  readonly el = h('div', 'ui'); board: unknown = null;
  private s: Settings; private phase: Phase | '' = ''; private isReady = false; private dead = false; private page: HTMLElement | null = null; private loadEl: HTMLElement; private bar = h('i'); private stepEl = h('span', 'step'); private pct = h('b', 'pct', '0%');
  private chaseT = h('b'); private chaseB = h('i'); private chaseN = h('span', 'beacons', h('i'), h('i'), h('i')); private chaseEl = h('div', 'chase-now', this.chaseN, this.chaseT, h('span', 'bar', this.chaseB)); private fix = btn('tool fix', ICON.wrench, 'إصلاح وتعديل السيارة', () => this.on.key('reset'));
  private brake!: HTMLButtonElement; private drive: HTMLElement; private map: MiniMap; private driftN = h('b'); private driftX = h('span'); private driftEl = h('div', 'drift-now', this.driftN, this.driftX); private speed = h('b', 'kmh', '0'); private questT = h('b'); private questV = h('span'); private questEl = h('div', 'quest-now', this.questT, this.questV); private say = h('div', 'say'); private drop: (() => void)[] = []; private due = 0; private shown: Record<string, string> = {}; private sayT = 0; private offerAt = ''; private offer = (() => { const b = h('button', 'offer') as HTMLButtonElement; b.type = 'button'; b.addEventListener('click', () => { const c = CHALLENGES.find(q => q.id === this.offerAt); if (c) this.on.quest(c, true); }); return b; })(); 

  constructor(root: HTMLElement, settings: Settings, private on: UIEvents) {
    this.s = { ...settings }; const logo = h('img', 'logo') as HTMLImageElement; logo.src = 'brand/aboden-games-white.svg'; logo.alt = 'عبودين قيمز';
    this.loadEl = h('section', 'load', logo, h('div', 'track', this.bar), h('div', 'state', this.stepEl, this.pct), lite && crashed ? h('p', 'small', 'توقفت المرة السابقة، فنجرب الآن الرسوم الخفيفة.') : null);
    const L = btn('pad left', ICON.left, 'يسار'), R = btn('pad right', ICON.right, 'يمين'), G = btn('pad gas', ICON.gas, 'بنزين'), B = this.brake = btn('pad brake', ICON.hand, 'هاند بريك، وللرجوع إذا وقفت'), H = btn('pad drift', ICON.drift, 'تفحيط');
    const knob = h('i', 'knob'), base = h('div', 'wheel', svg(ICON.left), svg(ICON.right), knob), pull = h('div', 'zone pull', base), steer = h('div', 'zone steer', L, R), feet = h('div', 'zone feet', H, B, G); this.drop = [slider(pull, base, knob), zone(steer, [[L, 'left'], [R, 'right']]), zone(feet, [[G, 'gas'], [B, 'brake'], [H, 'hand']])];
    this.map = new MiniMap(() => this.on.world()); this.map.el.setAttribute('role', 'button'); this.map.el.setAttribute('aria-label', 'الخريطة'); this.map.el.addEventListener('click', () => this.bigMap());
    this.drive = h('section', 'drive', pull, steer, feet, h('div', 'corner', this.map.el, h('div', 'lines', this.chaseEl, this.questEl, this.driftEl, this.say, this.offer)), h('div', 'dial', this.speed),
      h('div', 'tools', btn('tool', ICON.pause, 'إيقاف', () => this.on.key('pause')), btn('tool', ICON.camera, 'الكاميرا', () => this.on.key('camera')), btn('tool', ICON.film, 'إعادة المشاهدة', () => this.on.replay()), this.fix));
    const back = this.reel();
    this.el.append(this.drive, back, this.loadEl, h('section', 'turn', svg('<rect x="15" y="5" width="18" height="34" rx="4"/><path d="M8 30a18 18 0 0 0 12 13M20 43l-6 1M20 43l-1-6"/>'), h('p', '', 'لف الجوال بالعرض'))); root.append(this.el); this.el.dataset.page = 'loading';
    document.addEventListener('gesturestart', e => e.preventDefault(), { passive: false } as AddEventListenerOptions); addEventListener('blur', () => this.free()); document.addEventListener('visibilitychange', () => { if (document.hidden) { this.free(); this.on.pause(); } }); matchMedia('(orientation: portrait)').addEventListener('change', e => { if (e.matches) { this.free(); this.on.pause(); } });
  }
  // ------------------------------------------------------------------ الإعادة: شريط زمن، سرعة، كاميرات، وتسجيل
  private syncReel: () => void = () => {};
  private reel(): HTMLElement {
    const on = this.on, range = h('input') as HTMLInputElement; range.type = 'range'; range.min = '0'; range.step = '0.05'; range.setAttribute('aria-label', 'وقت الإعادة'); let held = false; range.addEventListener('pointerdown', () => { held = true; }); for (const n of ['pointerup', 'pointercancel', 'change']) range.addEventListener(n, () => { held = false; }); range.addEventListener('input', () => on.seek(+range.value));
    const play = btn('tool', ICON.pause, 'تشغيل وإيقاف', () => { const r = on.reel(); if (r.hold && r.t > r.end - .1) on.seek(Math.max(0, r.end - 25)); on.film({ hold: !r.hold }); });
    let file: File | null = null; const dot = h('span', 'recdot'), text = h('span', '', 'تسجيل'), rec = h('button', 'big rec', dot, text) as HTMLButtonElement, keep = big('احفظ الفيديو', async () => { if (file && await save(file)) this.tell('تم', 'good'); }, 'go keep'), styles = STYLES.map(s => { const b = h('button', '', s.title) as HTMLButtonElement; b.type = 'button'; b.addEventListener('click', () => { on.style(s.id); mark(); }); return b; }), tall = big('طولي', () => { on.tall(!reel.tall); mark(); }, 'tallbtn'), best = big('أفضل اللحظات', () => { on.best(!reel.best); on.film({ hold: false }); mark(); }, 'bestbtn'), mark = () => { styles.forEach((b, k) => { const x = STYLES[k] === reel.style; b.classList.toggle('on', x); b.setAttribute('aria-pressed', String(x)); }); for (const [b, x] of [[tall, reel.tall], [best, reel.best]] as const) { b.classList.toggle('on', x); b.setAttribute('aria-pressed', String(x)); } }, bar = h('div', 'reel', h('div', 'line make', h('div', 'chips', ...styles), tall, best), h('div', 'line', play, range, rec, keep)), sec = h('section', 'watch', btn('tool shut', ICON.close, 'إنهاء الإعادة', () => { void stop(); on.key('pause'); }), bar); rec.type = 'button'; keep.hidden = true; mark();
    const stop = async () => { if (!on.reel().recording) return; file = await on.stopRecord(); keep.hidden = !file; sec.classList.remove('rolling'); if (!file) this.tell('ما اكتمل التسجيل', 'bad'); }; rec.addEventListener('click', () => { if (on.reel().recording) { void stop(); return; } file = null; keep.hidden = true; if (on.reel().t > on.reel().end - .3 || reel.best) on.seek(reel.best ? 0 : Math.max(0, on.reel().end - 25)); if (on.record()) { on.film({ hold: false }); sec.classList.add('rolling'); } else this.tell('التسجيل غير متاح في هذا المتصفح', 'bad'); });
    let was = ''; this.syncReel = () => { const r = on.reel(); if (!held) range.value = String(r.t); range.max = String(r.end); const k = `${r.hold}|${r.recording ? Math.floor(r.recording) : ''}`; if (r.recording && r.hold) void stop(); if (k === was) return; was = k; play.replaceChildren(svg(r.hold ? ICON.play : ICON.pause)); text.textContent = r.recording ? `إيقاف ${Math.floor(r.recording)} ث` : 'تسجيل'; rec.classList.toggle('on', !!r.recording); };
    return sec;
  }
  private free() { for (const f of this.drop) f(); release(); }
  get modal() { return !this.isReady || !!this.page || this.dead; }
  setTrack() { /* لا خريطة في هذه النسخة */ }
  setSettings(s: Settings) { this.s = { ...s }; }
  slowGpu() { /* يخص الكمبيوتر */ }

  // ------------------------------------------------------------------ التحميل
  private bootStep = ''; private born = performance.now(); private hype = 0;
  loading(x: number, step: string, detail = '') {
    const f = Math.floor(x * 100); (this.bar as HTMLElement).style.transform = `scaleX(${x})`; this.pct.textContent = f + '%'; const mb = /(\d+) of (\d+)/.exec(detail); if (!this.hype) { const next = () => { const n = Math.floor((performance.now() - this.born) / 2600) % HYPE.length; if (this.stepEl.textContent !== HYPE[n]) { this.stepEl.textContent = HYPE[n]; this.stepEl.classList.remove('in'); void this.stepEl.offsetWidth; this.stepEl.classList.add('in'); } }; next(); this.hype = window.setInterval(next, 400); }
    if (step && step !== this.bootStep && !this.isReady) { this.bootStep = step; if (!mb) boot(step); }
  }
  ready() { this.isReady = true; clearInterval(this.hype); started(); this.loadEl.classList.add('gone'); setTimeout(() => this.loadEl.remove(), 700); }

  // ------------------------------------------------------------------ أعطال
  unsupported(why = '') { this.stop('متصفحك لا يدعم هذه الرسوم', 'تحتاج آيفون بنظام iOS 26 أو أحدث على سفاري، أو أندرويد حديث على كروم.', why); }
  deviceLost(why = '') { if (document.hidden) document.addEventListener('visibilitychange', () => location.reload(), { once: true }); this.stop('توقف معالج الرسوم', 'اضغط الزر وترجع اللعبة.', why); }
  fatal(title: string, why: string) { void title; this.stop('ما قدرت اللعبة تشتغل', 'تأكد من الاتصال وأعد فتح الصفحة.', why); }
  private stop(title: string, text: string, why: string) { this.dead = this.isReady = true; boot(null); this.free(); this.loadEl.remove(); this.open('fatal', h('div', 'panel', h('h2', '', title), h('p', '', text), why ? h('p', 'why', why.slice(0, 260)) : null, big('إعادة المحاولة', () => location.reload(), 'go'))); }

  // ------------------------------------------------------------------ الصفحات
  private open(name: string, ...el: (HTMLElement | null)[]) { this.page?.remove(); this.page = h('section', 'page ' + name, ...el); this.el.append(this.page); this.el.dataset.page = name; this.free(); }
  private close(name: string) { this.page?.remove(); this.page = null; this.el.dataset.page = name; }
  private enter(p: Phase, s: HudState) {
    this.phase = p; this.due = 0;
    if (p === 'menu') this.menu(s); else if (p === 'pause') this.pause(s); else if (p === 'finish') { if (this.done === s.result && s.result) this.finish(s); else { this.close('finish'); this.due = performance.now() + 1700; } } else this.close(p === 'replay' ? 'replay' : 'drive');
    if (p === 'countdown') { this.done = null; this.shown = {}; } this.el.classList.toggle('arrows', useArrows());
  }
  private go() { const d = document.documentElement as any; if (/Android/.test(navigator.userAgent) && !document.fullscreenElement) d.requestFullscreen?.({ navigationUI: 'hide' }).then(() => (screen.orientation as any)?.lock?.('landscape')).catch(() => {}); this.on.start(); }
  private menu(s: HudState) {
    const tab = (icon: string, t: string, run: () => void) => { const b = btn('tab', icon, t, run); b.append(h('span', '', t)); return b; }, back = () => this.menu(s);
    this.open('menu', h('div', 'cars', this.garage()), h('div', 'low', h('div', 'tabs', tab(ICON.paint, 'اللون واللوحة', () => this.workshop(back)), tab(ICON.head, 'الشماغ', () => this.wardrobe(back)), tab(ICON.flag, 'التحديات', () => this.quests(back)), tab(ICON.gear, 'الإعدادات', () => this.settings(back))), big('انطلق', () => this.go(), 'go')), ...(lite ? [big('الرسوم خفيفة الآن. رجّع الجودة الكاملة', () => { this.s = choose('auto', this.s); location.reload(); }, 'lite')] : []));
  }
  private busy = false;
  /** السيارات: سهم يمين ويسار، والسيارة تتبدل قدامك بدون تحميل الصفحة */
  private garage(): HTMLElement {
    const I = ICON, name = h('b'), bar = h('i'), dots = h('div', 'dots', ...VEHICLES.map(() => h('i'))), draw = (id: string) => { const k = VEHICLES.findIndex(v => v.id === id); name.textContent = VEHICLES[k].title; [...dots.children].forEach((d, i) => d.classList.toggle('on', i === k)); }, box = h('div', 'garage'); let want = VEHICLE.id;
    const step = async (by: number) => { const k = VEHICLES.findIndex(v => v.id === want); want = VEHICLES[(k + by + VEHICLES.length) % VEHICLES.length].id; draw(want); if (this.busy) return; this.busy = true; box.classList.add('busy'); while (VEHICLE.id !== want) { const id = want; if (!await this.on.vehicle(id, x => { bar.style.transform = `scaleX(${id === want ? x : 0})`; })) { want = VEHICLE.id; draw(want); name.textContent = 'ما وصلت، جرّب ثانية'; break; } } this.busy = false; box.classList.remove('busy'); bar.style.transform = 'scaleX(0)'; };
    box.append(btn('tool', I.next, 'السيارة السابقة', () => void step(-1)), h('div', 'name', name, dots, h('div', 'track', bar)), btn('tool', I.prev, 'السيارة التالية', () => void step(1))); draw(want); return box;
  }
  /** الخريطة الكاملة: اضغط مكان وتنتقل له على طول */
  private bigMap() { this.on.pause(); const q = this.on.spot(); this.open('map', h('div', 'panel wide', this.map.full({ ...q, yaw: q.car }, p => this.on.place(p))), btn('tool shut', ICON.close, 'رجوع', () => this.on.resume())); }
  /** قائمة التحديات موزعة على الأماكن */
  /** السحب على الفراغ يلف الكاميرا */
  private spin() {
    const el = this.page!; let x = NaN; el.addEventListener('pointerdown', e => { if (e.target === el) x = e.clientX; }); el.addEventListener('pointermove', e => { if (x === x) { this.on.turn((e.clientX - x) * .4); x = e.clientX; } }); for (const n of ['pointerup', 'pointercancel']) el.addEventListener(n, () => { x = NaN; });
  }
  /** اختيار الشماغ والكاميرا قريبة من السائق */
  private wardrobe(back: () => void) {
    const B = DRIVERS.map(d => { const i = h('img') as HTMLImageElement; i.src = `shemagh/${d.id}.webp`; i.alt = ''; i.draggable = false; const b = h('button', 'look', i, h('span', '', d.title)) as HTMLButtonElement; b.type = 'button'; b.addEventListener('click', () => { const p = this.on.dress(d.id); mark(); b.classList.add('wait'); void p.then(() => { B.forEach(q => q.classList.remove('wait')); mark(); }); }); return b; }), mark = () => B.forEach((b, k) => { const on = DRIVERS[k].id === driver.look; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
    this.open('shop', h('div', 'side work', h('div', 'row head', h('h2', '', 'الشماغ'), big('تم', () => { this.on.show(null); back(); }, 'go')), h('div', 'looks', ...B), VEHICLE.closed ? h('p', 'small', 'زجاج هذه السيارة مظلل، فالسائق يبان في الشاص واللكزس واللاندكروزر.') : null)); mark(); this.on.show(-48, !VEHICLE.closed); this.spin();
  }
  private quests(back: () => void) {
    const done = this.on.done(), col = (p: Place) => h('div', 'group', h('h3', '', PLACES[p]), ...CHALLENGES.filter(c => c.place === p).map(c => { const b = h('button', 'quest' + (done.has(c.id) ? ' done' : ''), h('b', '', c.title), h('span', '', c.text)) as HTMLButtonElement; b.type = 'button'; b.addEventListener('click', () => { this.on.quest(c); }); return b; }));
    this.open('quests', h('div', 'panel wide', h('div', 'row head', h('h2', '', 'التحديات'), h('span', 'sub', `خلصت ${done.size} من ${CHALLENGES.length}`), big('رجوع', back, 'go')), h('div', 'cols', col('yard'), col('highway'), col('nafud'), col('farm'))));
  }
  /** الورشة: لون الشاص واستكراته، والسيارة تدور أمامك */
  private workshop(back: () => void) {
    const group = (title: string, ...kids: Node[]) => h('div', 'group', h('h3', '', title), ...kids), all: (() => void)[] = [], refresh = () => all.forEach(f => f()), pick = (cls: string, label: string, is: () => boolean, run: () => void, ...kids: Node[]) => { const b = h('button', cls, ...(kids.length ? kids : [label])) as HTMLButtonElement; b.type = 'button'; b.setAttribute('aria-label', label); b.addEventListener('click', () => { run(); refresh(); }); all.push(() => { b.classList.toggle('on', is()); b.setAttribute('aria-pressed', String(is())); }); return b; };
    const colors = h('div', 'swatches', ...COLORS.map(c => { const b = pick('swatch', c.title, () => paint.color === c.id, () => setPaint({ color: c.id }), h('i')); (b.firstChild as HTMLElement).style.background = c.hex; return b; }));
    const stickers = h('div', 'chips', ...STICKERS.filter(c => VEHICLE.id === 'shas' || c.id !== 'factory').map(c => pick('', c.title, () => paint.sticker === c.id, () => setPaint({ sticker: c.id }))));
    // اللوحة: أرقام وثلاثة حروف، وصورتها تتغير وأنت تكتب
    const show = h('div', 'plate'), redraw = () => show.replaceChildren(drawPlate(paint.digits, paint.letters, 512)), field = h('input') as HTMLInputElement; field.type = 'text'; field.inputMode = 'numeric'; field.maxLength = 4; field.autocomplete = 'off'; field.setAttribute('aria-label', 'أرقام اللوحة'); field.enterKeyHint = 'done'; field.value = paint.digits;
    field.addEventListener('input', () => { const v = plateDigits(field.value); if (field.value !== v) field.value = v; if (v) { setPaint({ digits: v }); redraw(); } }); field.addEventListener('focus', () => this.on.show(180)); field.addEventListener('blur', () => { field.value = paint.digits; }); field.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') field.blur(); });
    const letters = [0, 1, 2].map(k => { const q = document.createElement('select'); q.setAttribute('aria-label', ['الحرف الأول', 'الحرف الثاني', 'الحرف الثالث'][k]); for (const l of Object.keys(PLATE_LETTERS)) { const o = document.createElement('option'); o.value = l; o.textContent = l === 'ه' ? 'هـ' : l; q.append(o); } q.value = paint.letters[k]; q.addEventListener('change', () => { const a = [...paint.letters]; a[k] = q.value; setPaint({ letters: a.join('') }); redraw(); this.on.show(180); }); return q; }); redraw();
    this.open('shop', h('div', 'side work', h('div', 'row head', h('h2', '', 'التعديل'), big('تم', () => { this.on.show(null); back(); }, 'go')), group('اللون', colors), group('اللوحة', show, h('div', 'plate-in', ...letters, field)), group('الاستكر', stickers))); refresh(); this.on.show(75);
    this.spin();
  }
  private pause(_s: HudState) { if (this.page?.classList.contains('map')) return; const back = () => this.pause(_s); this.open('pause', h('div', 'side', big('كمّل', () => this.on.resume(), 'go'), ...(_s.quest ? [big('اترك التحدي', () => { this.on.quest(null); this.on.resume(); })] : [big('التحديات', () => this.quests(back))]), big('الخريطة', () => this.bigMap()), big('إعادة المشاهدة', () => { this.on.resume(); this.on.replay(); }), big('الطقس والأنوار', () => this.skies(back)), big('الإعدادات', () => this.settings(back)), big('السيارات', () => this.on.menu()))); }
  private done: HudState['result'] = null;
  private finish(s: HudState) {
    this.due = 0; const r = this.done = s.result; if (!r) { this.on.menu(); return; } const last = r.previousBest, fresh = r.best && last === null;
    this.open('result', h('div', 'side', h('h1', '', r.best ? 'رقم جديد!' : 'وصلت!'), h('b', 'final', clock(r.time, 2, true)), h('p', 'sub', fresh ? 'أول وقت مسجل لك' : last !== null ? `${delta(r.time - last)} عن أفضل وقت` : ''), h('dl', '', h('dt', '', 'أعلى سرعة'), h('dd', '', `${Math.round(r.topSpeed * 3.6)} كم/س`), ...(DUNES ? [] : [h('dt', '', 'العقوبات'), h('dd', '', r.penalties ? `${r.penalties} ث` : 'لا شيء')]), ...(ROAD ? [h('dt', '', 'تجاوزت'), h('dd', '', `${s.passed ?? 0} سيارة`)] : [])), big('مرة ثانية', () => this.on.restart(), 'go'), ...(DESERT ? [] : [big('شاهد الإعادة', () => this.on.replay())]), big('القائمة', () => this.on.menu())));
  }
  /** الطقس والوقت وأنوار السيارة. الجو يتغير ورا اللوحة وأنت تختار */
  private skies(back: () => void) {
    const row = <K extends keyof typeof sky>(label: string, key: K, all: [string, (typeof sky)[K]][]) => { const g = h('div', 'opts'), draw = () => g.replaceChildren(...all.map(([t, v]) => { const b = h('button', sky[key] === v ? 'on' : '', t) as HTMLButtonElement; b.type = 'button'; b.addEventListener('click', () => { setSky({ [key]: v }); draw(); }); return b; })); draw(); return h('div', 'row', h('span', '', label), g); };
    this.open('settings skies', h('div', 'panel two', h('div', 'row head', h('h2', '', 'الطقس والأنوار'), big('رجوع', back, 'go')), row('الطقس', 'wx', [['تلقائي', 'auto'], ['صحو', 'clear'], ['غائم', 'cloudy'], ['مطر', 'rain'], ['غبار', 'haze'], ['عاصفة', 'storm']]), row('الوقت', 'hour', [['تلقائي', 'auto'], ['نهار', 'day'], ['مغرب', 'dusk'], ['ليل', 'night']]), row('أنوار سيارتك', 'lamps', [['تلقائي', 'auto'], ['شغالة', 'on'], ['مطفية', 'off']])));
  }
  private settings(back: () => void) {
    const row = (label: string, options: [string, () => boolean, () => void][]) => { const g = h('div', 'opts'), draw = () => g.replaceChildren(...options.map(([t, is, run]) => { const b = h('button', is() ? 'on' : '', t) as HTMLButtonElement; b.type = 'button'; b.addEventListener('click', () => { run(); draw(); }); return b; })); draw(); return h('div', 'row', h('span', '', label), g); };
    const set = (o: Partial<Settings>) => { this.s = { ...this.s, ...o }; saveSettings(this.s); this.on.settings({ ...this.s }); }, q = (p: Pick, t: string): [string, () => boolean, () => void] => [t, () => quality() === p, () => { this.s = choose(p, this.s); this.on.settings({ ...this.s }); }], v = (x: number, t: string): [string, () => boolean, () => void] => [t, () => Math.abs(this.s.volume - x) < .05, () => set({ volume: x })], a = (x: number, t: string): [string, () => boolean, () => void] => [t, () => Math.abs(this.s.steeringHelp - x) < .05, () => set({ steeringHelp: x })];
    this.open('settings', h('div', 'panel two', h('div', 'row head', h('h2', '', 'الإعدادات'), big('رجوع', back, 'go')), row('الرسوم', [q('auto', 'تلقائي'), q('low', 'خفيف'), q('medium', 'متوسط'), q('high', 'عالي')]), row('الأولوية', [['وضوح', () => !smooth(), () => { setSmooth(false, this.s); this.on.settings({ ...this.s }); }], ['سلاسة', () => smooth(), () => { setSmooth(true, this.s); this.on.settings({ ...this.s }); }]]), row('الدركسون', [['سحب', () => !useArrows(), () => setArrows(false, this.s)], ['سهمين', () => useArrows(), () => setArrows(true, this.s)]]), row('مساعدة القيادة', [a(1, 'كاملة'), a(.5, 'متوسطة'), a(0, 'بدون')]), row('الصوت', [v(0, 'مغلق'), v(.4, 'هادي'), v(.8, 'عالي')]), row('الانعكاسات', DESERT ? [['من السماء', () => true, () => {}]] : [['حية', () => !simpleLight(), () => { if (simpleLight() && setSimple(false)) location.reload(); }], ['بسيطة', () => simpleLight(), () => { if (!simpleLight() && setSimple(true)) location.reload(); }]]), row('الدوريات', [['تطاردك', () => patrols, () => setPatrols(true)], ['بدون', () => !patrols, () => setPatrols(false)]])));
  }

  // ------------------------------------------------------------------ أثناء القيادة
  private put(el: HTMLElement, key: string, v: string) { if (this.shown[key] !== v) { this.shown[key] = v; el.textContent = v; } }
  private tell(t: string, cls = '') { this.say.textContent = t; this.say.className = 'say on ' + cls; this.sayT = performance.now() + 2200; }
  update(s: HudState) {
    if (this.dead || !this.isReady) return; if (s.phase !== this.phase) this.enter(s.phase, s); const now = performance.now(); if (this.due && now > this.due) this.finish(s);
    if (s.phase === 'replay') this.syncReel(); if (this.sayT && now > this.sayT) { this.sayT = 0; this.say.classList.remove('on'); } if (this.page || s.phase === 'replay') return;
    this.put(this.speed, 'kmh', String(Math.round(Math.abs(s.speed) * 3.6))); if (s.say) { this.tell(s.say.text, s.say.good ? 'good' : 'bad'); s.say = null; }
    this.drive.classList.toggle('film', !!s.cinema); { const k = Math.abs(s.speed) < 1.2 || s.gear < 0 ? 'back' : 'hand'; if (this.brake.dataset.does !== k) { this.brake.dataset.does = k; this.brake.replaceChildren(svg(ICON[k])); } }
    { const c = s.chase, w = s.wear ?? 0; this.chaseEl.classList.toggle('on', !!c); if (c) { const m = c.hold > .05 ? 'hold' : c.hide > .02 ? 'hide' : ''; this.put(this.chaseT, 'ch', m === 'hold' ? 'تحرك!' : m === 'hide' ? 'كمّل، تضيعهم' : `${Math.round(c.near)} م`); this.chaseEl.dataset.now = m; this.chaseB.style.transform = `scaleX(${m === 'hold' ? c.hold : c.hide})`; for (let k = 0; k < 3; k++) this.chaseN.children[k].classList.toggle('on', k < c.level); } const d = w > .6 ? 'bad' : w > .3 ? 'worn' : ''; if (this.fix.dataset.wear !== d) this.fix.dataset.wear = d; }
    this.put(this.questT, 'qt', s.quest?.title ?? ''); const q = s.target; this.put(this.questV, 'qv', s.quest ? s.quest.text + (q ? ` · ${Math.round(q.distance / 10) * 10} م` : '') : ''); this.questEl.classList.toggle('on', !!s.quest);
    const o = s.offer ?? ''; if (o !== this.offerAt) { this.offerAt = o; const c = CHALLENGES.find(q => q.id === o); if (c) this.offer.replaceChildren(svg(ICON.flag), h('b', '', c.title)); this.offer.classList.toggle('on', !!c); }
    const D = s.drift, live = !!D && D.points > 40, over = !!D && !live && D.shown < 2.2; this.driftEl.classList.toggle('on', live || over); this.driftEl.classList.toggle('done', over); if (D && (live || over)) { this.put(this.driftN, 'dn', (live ? D.points : D.last).toLocaleString('en')); this.put(this.driftX, 'dx', live ? D.mult > 1 ? `×${D.mult}` : '' : D.record ? 'رقم جديد' : ''); }
    const p = this.on.spot(); this.map.draw(p, p.goal, now, p.cops);
  }
}
