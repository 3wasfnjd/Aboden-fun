/** صفحات الأونلاين: فتح غرفة أو دخولها، الفرق، شريط الجولة فوق، أسماء اللاعبين على سياراتهم، والنتيجة */
import './online.css';
import type { HudState } from '../types';
import { cleanCode } from '../online/net';
import type { Online } from '../online/index';
import { cleanName, MINUTES, TEAMS, total, type Player, type Team } from '../online/room';
import { VEHICLES } from '../vehicle';
import { big, btn, h, ICON, item, svg } from './ui';

/** اللي تحتاجه من الواجهة الأساسية */
export interface Shell { open(name: string, ...el: (HTMLElement | null)[]): void; close(): void; tell(text: string, cls?: string): void; garage(): HTMLElement; home(): void; page(): string; settings(back: () => void): void; map(who: { x: number; y: number; tint: string }[], back: () => void): void }
const num = (n: number) => Math.round(n).toLocaleString('en'), clock = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`, RULES: Record<Team, string> = { drift: 'فحّط واجمع النقاط، وكل ما كانت الشرطة قريبة صارت دبل. لو مسكوك راحت نقاطك ورجعت للساحة.', cop: 'اصدمهم تخرب التفحيطة، وحاصر المهجول لين يوقف وينمسك. امنعهم من الهدف لين يخلص الوقت.' };

export class OnlineUI {
  readonly hud = h('div', 'duel'); readonly tags = h('div', 'tags'); private who = h('span', 'who', TEAMS.drift); private time = h('b', 'left'); private sum = h('span'); private fill = h('i'); private jail = h('b'); private big = h('div', 'ready'); private feed = h('div', 'feed'); private L = new Map<number, HTMLElement>(); private shown = ''; private draw: (() => void) | null = null; private noteT = 0; private weak = h('span', 'weak', 'الاتصال ضعيف');
  constructor(private net: Online, private ui: Shell) {
    this.hud.append(h('div', 'strip', h('div', 'aim', this.who, h('div', 'track', this.fill), this.sum), this.time, h('div', 'jail', svg(ICON.siren), this.jail)), this.feed, this.weak); net.view = {
      room: () => { if (this.ui.page() === 'online room') this.draw?.(); }, play: () => { this.ui.close(); this.shown = ''; }, end: () => this.result(), note: (t, good) => this.say(t, good), lost: back => this.say(back ? 'رجع الاتصال' : 'انقطع الاتصال، نحاول نرجعه', back), closed: why => this.home(why),
    };
  }
  get ready() { return this.big; }
  get inside() { return !!this.net.room; }
  private say(t: string, good: boolean) { const e = h('p', good ? 'good' : 'bad', t); this.feed.append(e); while (this.feed.children.length > 3) this.feed.firstChild!.remove(); setTimeout(() => e.remove(), 4200); const n = document.querySelector('.online .status'); if (n) n.textContent = t; }

  // ---------------------------------------------------------------- فتح ودخول
  home(why = '', code = '') {
    if (this.net.room) { this.room(); return; } const say = h('p', 'status' + (why ? ' bad' : ''), why), name = h('input') as HTMLInputElement, box = h('input', 'code') as HTMLInputElement; name.maxLength = 14; name.placeholder = 'اسمك'; name.value = this.net.name; name.setAttribute('aria-label', 'اسمك'); box.maxLength = 4; box.placeholder = 'ABCD'; box.value = code; box.dir = 'ltr'; box.setAttribute('aria-label', 'رمز الغرفة'); box.autocapitalize = 'characters'; for (const i of [name, box]) { i.type = 'text'; i.autocomplete = 'off'; i.spellcheck = false; i.enterKeyHint = 'done'; i.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') i.blur(); }); }
    name.addEventListener('change', () => this.net.setName(name.value.trim() ? cleanName(name.value) : '')); box.addEventListener('input', () => { const v = cleanCode(box.value); if (v !== box.value) box.value = v; });
    let busy = false; const run = async (text: string, f: () => Promise<string>) => { if (busy) return; busy = true; this.net.setName(name.value.trim() ? cleanName(name.value) : ''); say.className = 'status'; say.textContent = text; page.classList.add('wait'); const no = await f(); busy = false; page.classList.remove('wait'); if (!page.isConnected) { if (!no && !this.net.duel) this.net.leave(); return; } if (no) { say.className = 'status bad'; say.textContent = no; } else if (!this.net.duel) this.room(); };
    const join = () => { if (box.value.length < 4) { say.className = 'status bad'; say.textContent = 'اكتب الرمز، أربع حروف'; return; } void run('ندخل الغرفة…', () => this.net.join(box.value)); };
    const team = (t: Team) => h('div', 'rule ' + t, h('b', '', TEAMS[t]), h('p', '', RULES[t])), page = h('div', 'body two', h('div', 'col', h('label', 'field', h('span', '', 'اسمك'), name), big('سو غرفة', () => void run('نفتح الغرفة…', () => this.net.create())), h('div', 'enter', box, big('ادخل', join)), say), h('div', 'col', team('drift'), team('cop')));
    const pick = h('div', 'opts'), side = () => pick.replaceChildren(...(['drift', 'cop'] as Team[]).map(t => { const b = h('button', this.net.want === t ? 'on' : '', TEAMS[t]) as HTMLButtonElement; b.type = 'button'; b.addEventListener('click', () => { this.net.want = t; side(); }); return b; })); side();
    page.firstElementChild!.insertBefore(h('div', 'live', h('div', 'row', h('b', '', 'الغرفة العامة'), pick), big('ادخل على طول', () => void run('ندور لك غرفة…', () => this.net.public(this.net.want, () => page.isConnected)), 'go')), page.firstElementChild!.children[1]); page.firstElementChild!.insertBefore(h('p', 'or', 'أو مع ربعك برمز'), page.firstElementChild!.children[2]);
    this.ui.open('online', this.head('أونلاين', () => this.ui.home()), page); if (code.length === 4) say.textContent = 'اضغط «ادخل»';
  }
  private head(title: string, back: () => void, ...more: HTMLElement[]) { return h('div', 'head', btn('tool', ICON.next, 'رجوع', back), h('h2', '', title), ...more); }

  // ---------------------------------------------------------------- الغرفة
  room() {
    const r = this.net.room; if (!r) { this.home(); return; } if (this.net.duel) this.net.stop(); this.net.refresh(); const link = () => `${location.origin}${location.pathname}?room=${r.s.code}`, code = h('b', '', r.s.code), share = big('أرسل الرابط', async () => { const d = { title: 'ازبن كوميك', text: `تعال غرفتي في ازبن، الرمز ${r.s.code}`, url: link() }; try { if (navigator.share) await navigator.share(d); else { await navigator.clipboard.writeText(link()); share.textContent = 'انتسخ الرابط'; } } catch { /* سكّر النافذة */ } }, 'share');
    const lists = { drift: h('div', 'list'), cop: h('div', 'list') }, col = (t: Team) => { const b = h('button', 'team ' + t, h('div', 'cap', h('b', '', TEAMS[t]), h('span', 'pick')), lists[t]) as HTMLButtonElement; b.type = 'button'; b.addEventListener('click', () => { if (r.self?.team !== t) r.team(t); }); return b; }, A = col('drift'), B = col('cop'), foot = h('div', 'foot'), cars = this.ui.garage(), status = h('p', 'status');
    const one = (p: Player) => h('div', 'one' + (p.id === r.id ? ' me' : ''), h('b', '', p.name), h('span', '', VEHICLES.find(v => v.id === p.car)?.title ?? ''), p.host ? svg(ICON.star) : null); let was = '';
    this.draw = () => {
      if (r !== this.net.room) return; const s = r.s; code.textContent = s.code; for (const t of ['drift', 'cop'] as Team[]) lists[t].replaceChildren(...s.players.filter(p => p.team === t && !p.away).map(one)); A.classList.toggle('on', r.self?.team === 'drift'); B.classList.toggle('on', r.self?.team === 'cop'); for (const [b, t] of [[A, 'drift'], [B, 'cop']] as const) b.querySelector('.pick')!.textContent = r.self?.team === t ? 'فريقك' : 'اضغط وانقل'; const block = r.block, key = [r.mine, s.minutes, block, s.phase].join(); if (key === was) return; was = key;
      const go = big('ابدأ', () => r.start(), 'go') as HTMLButtonElement; go.disabled = !!block; status.textContent = r.mine ? block : 'ننتظر صاحب الغرفة يبدأ'; foot.replaceChildren(cars, h('div', 'opts', ...MINUTES.map(m => { const b = h('button', s.minutes === m ? 'on' : '', `${m} د`) as HTMLButtonElement; b.type = 'button'; b.disabled = !r.mine; b.addEventListener('click', () => r.setMinutes(m)); return b; })), h('div', 'start', status, ...(r.mine ? [go] : [])));
    };
    this.ui.open('online room', this.head('الغرفة', () => { this.net.leave(); this.home(); }, h('div', 'ticket', h('span', '', 'الرمز'), code), share), h('div', 'body teams', A, B), foot); this.draw();
  }
  /** بدّل سيارته وهو في الغرفة */ changed() { this.net.refresh(); }

  // ---------------------------------------------------------------- النتيجة
  private result() {
    const r = this.net.room; if (!r?.s.win) return; const s = r.s, w = s.win!, mine = r.self?.team === w, row = (p: Player) => h('div', 'one' + (p.id === r.id ? ' me' : ''), h('b', '', p.name), h('span', '', p.team === 'drift' ? (p.caught ? `انمسك ${p.caught}` : 'ما انمسك') : ''), h('em', '', p.team === 'drift' ? num(p.points) : `مسك ${p.arrests}`)), list = (t: Team) => h('div', 'team ' + t + (t === w ? ' won' : ''), h('div', 'cap', h('b', '', TEAMS[t]), h('span', 'pick', t === 'drift' ? `${num(total(s))} / ${num(s.goal)}` : `${s.players.reduce((n, p) => n + (p.team === 'cop' ? p.arrests : 0), 0)} مسكات`)), h('div', 'list', ...s.players.filter(p => p.team === t).sort((a, b) => t === 'drift' ? b.points - a.points : b.arrests - a.arrests).map(row)));
    this.ui.open('online end', h('div', 'crown ' + w, h('h1', '', w === 'drift' ? 'فاز المهجول' : 'فازت الشرطة'), h('p', '', `${s.why} · ${mine ? 'مبروك!' : 'الجولة الجاية لكم'}`)), h('div', 'body teams', list('drift'), list('cop')), h('div', 'foot', ...(r.mine ? [big('جولة ثانية', () => { if (r.block) { r.lobby(); this.room(); } else r.start(); }, 'go'), big('بدّلوا الفرق', () => { r.swap(); r.lobby(); this.room(); })] : [h('p', 'status', 'ننتظر صاحب الغرفة')]), big('الغرفة', () => { r.lobby(); this.room(); })));
  }
  /** استراحة الغرفة العامة: تبدل سيارتك وفريقك ووزنيتك واللعب شغال */
  private rest() { const t = this.net.want, to: Team = t === 'cop' ? 'drift' : 'cop'; this.ui.open('pause', h('div', 'side', h('h2', '', 'الغرفة العامة'), item(ICON.play, 'كمّل', () => this.ui.close(), 'main'), this.ui.garage(), h('div', 'pairs', item(t === 'cop' ? ICON.drift : ICON.siren, `صر ${TEAMS[to]}`, () => { this.net.switch(to); this.ui.close(); }), item(ICON.map, 'الخريطة', () => this.ui.map(this.net.dots, () => this.ui.close())), item(ICON.gear, 'الإعدادات والوزنية', () => this.ui.settings(() => this.pause())), item(ICON.out, 'اطلع من الغرفة', () => { this.net.leave(); this.home(); })))); }
  private pause() { if (this.net.open_) { this.rest(); return; } this.ui.open('pause', h('div', 'side', h('h2', '', 'الجولة شغالة'), item(ICON.play, 'كمّل', () => this.ui.close(), 'main'), h('div', 'pairs', item(ICON.map, 'الخريطة', () => this.ui.map(this.net.dots, () => this.ui.close())), item(ICON.gear, 'الإعدادات', () => this.ui.settings(() => this.pause())), item(ICON.out, this.net.room?.mine ? 'قفل الغرفة' : 'اطلع من الغرفة', () => { this.net.leave(); this.home(); })))); }

  // ---------------------------------------------------------------- وقت القيادة
  update(_s: HudState) {
    const d = this.net.duel, r = this.net.room, on = !!d && (!!r || this.net.moving); this.hud.classList.toggle('on', on); this.tags.classList.toggle('on', on && !this.ui.page()); if (d && !r && d.menu) { d.menu = false; if (!this.ui.page()) this.pause(); } if (!d || !r) { this.big.textContent = ''; return; } if (d.menu) { d.menu = false; if (!this.ui.page()) this.pause(); } if (this.ui.page() === 'menu') this.room();
    this.hud.classList.toggle('open', !!r.s.open); if (r.s.open) {
      const me = r.self, cop = me?.team === 'cop', n = cop ? me!.arrests : me?.points ?? 0, top = r.s.players.filter(p => !p.away && p.team === 'drift' && p.points > 0).sort((a, b) => b.points - a.points)[0], key = `o${r.here}|${n}|${cop}|${top?.id}|${top?.points}`; if (key !== this.shown) { this.shown = key; this.who.textContent = r.here > 1 ? `${r.here} لاعبين` : 'بانتظار لاعبين'; this.sum.textContent = top ? `${top.name} ${num(top.points)}` : ''; this.time.textContent = cop ? `مسكت ${n}` : num(n); } if (this.big.textContent) this.big.textContent = ''; this.weak.classList.toggle('on', r.silent > 3); return;
    } this.who.textContent = TEAMS.drift;
    const s = r.s, sum = total(s), left = Math.ceil(r.left), jail = s.players.reduce((n, p) => n + p.arrests, 0), key = `${sum}|${s.goal}|${left}|${jail}`; if (key !== this.shown) { this.shown = key; this.sum.textContent = `${num(sum)} / ${num(s.goal)}`; this.fill.style.transform = `scaleX(${Math.min(1, sum / Math.max(1, s.goal))})`; this.time.textContent = clock(Math.min(left, s.minutes * 60)); this.time.classList.toggle('hurry', left <= 30); this.jail.textContent = String(jail); }
    const w = d.wait, start = Math.max(0, d.t0 - d.now()) / 1000, text = start > 0 ? start > 3 ? d.team === 'cop' ? 'أنت شرطة' : 'أنت مهجول' : String(Math.ceil(start)) : w > 0 ? `انطلق بعد ${Math.ceil(w)}` : ''; if (this.big.textContent !== text) { this.big.textContent = text; this.big.className = 'ready ' + d.team; } this.weak.classList.toggle('on', r.silent > 2.5); void this.noteT;
  }
  /** أسماء اللاعبين فوق سياراتهم */
  names(m: ArrayLike<number>, tanX: number, tanY: number) {
    const d = this.net.duel; if (!d || this.ui.page()) return; const W = innerWidth, H = innerHeight, seen = new Set<number>();
    for (const c of d.cars) { if (!c.on) continue; const x = c.x - m[12], y = c.y - m[13], z = c.z + c.kind.roof + .75 - m[14], f = -(x * m[8] + y * m[9] + z * m[10]), l = Math.hypot(x, y); if (f < 2 || l > 150) continue; const u = (x * m[0] + y * m[1] + z * m[2]) / f / tanX, v = (x * m[4] + y * m[5] + z * m[6]) / f / tanY; if (Math.abs(u) > 1.05 || Math.abs(v) > 1.1) continue; seen.add(c.n); let e = this.L.get(c.n); if (!e) { e = h('div', '', h('b'), h('i')); this.L.set(c.n, e); this.tags.append(e); } const b = e.firstChild as HTMLElement; if (b.textContent !== c.who.name) b.textContent = c.who.name; const k = c.who.team + (c.safe ? ' safe' : ''); if (e.className !== k) e.className = k; (e.lastChild as HTMLElement).style.transform = `scaleX(${c.hold.toFixed(2)})`; e.style.transform = `translate(${((u * .5 + .5) * W).toFixed(1)}px,${((.5 - v * .5) * H).toFixed(1)}px) translate(-50%,-100%) scale(${Math.max(.62, Math.min(1, 26 / l)).toFixed(2)})`; }
    for (const [n, e] of this.L) if (!seen.has(n)) { e.remove(); this.L.delete(n); }
  }
}
