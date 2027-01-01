/** إعدادات نسخة الجوال وحفظها بين الزيارات. */
import { DESERT } from '../map';
import { DEFAULT_SETTINGS, type Quality, type Settings } from '../types';

const KEY = 'aboden.rally.settings', BOOT = 'aboden.rally.loading', FAILS = 'aboden.rally.crashes'; try { localStorage.removeItem('aboden.rally.boot'); localStorage.removeItem('aboden.rally.fails'); } catch { /* نافذة خاصة */ }
export type Pick = 'auto' | Quality;
let pick: Pick = 'auto', fluid = false, arrows = false, hide = true;
/** أزرار القيادة تختفي والسيارة تمشي */ export const hides = () => hide; export function setHides(v: boolean, s: Settings) { hide = v; saveSettings(s); }
/** الدركسون: سحب (الأصل) أو سهمين */ export const useArrows = () => arrows; export function setArrows(v: boolean, s: Settings) { arrows = v; saveSettings(s); }
/** أطول ضلع للصورة في الجوالات القديمة */ export const OLD = 1100;
const PIXELS: Record<string, number> = { auto: 1920, old: OLD, low: 1440, medium: 1920, high: 2400 };
/** السلاسة أهم من الوضوح؟ */
export const smooth = () => fluid;
export function setSmooth(v: boolean, s: Settings) { fluid = v; saveSettings(s); }
/** هل اختار اللاعب جودة الرسوم بنفسه؟ */
export const chosen = () => pick !== 'auto' || lite;
export const quality = () => pick;
/** الانعكاسات البسيطة هي الأصل: أخف وأضمن. الحية يختارها اللاعب، وترجع بسيطة لو طلعت بقيم خاطئة على هذا الجوال */
const MIRROR = 'aboden.rally.simple'; let simple = true; try { simple = localStorage.getItem(MIRROR) !== '0'; } catch { /* نافذة خاصة */ }
export const simpleLight = () => simple || DESERT;
export function setSimple(v: boolean): boolean { try { localStorage.setItem(MIRROR, v ? '1' : '0'); return localStorage.getItem(MIRROR) === (v ? '1' : '0'); } catch { return false; } }

/** الوضع الخفيف فقط إذا انهارت الصفحة فعلًا أثناء التحميل مرتين متتاليتين. إغلاقها أو تحديثها أو الخروج منها ليس انهيارًا، وفتحة ناجحة واحدة تصفّر العداد. */
let failed = ''; try { failed = localStorage.getItem(BOOT) ?? ''; } catch { /* نافذة خاصة */ }
export const crashed = failed;
let times = 0; try { times = Number(localStorage.getItem(FAILS)) || 0; if (failed) localStorage.setItem(FAILS, String(++times)); } catch { /* نافذة خاصة */ }
export const lite = failed !== '' && times > 1 || /[?&]lite=1/.test(location.search);
const AGAIN = 'aboden.rally.again', nav = (typeof navigator === 'undefined' ? {} : navigator) as Navigator & { deviceMemory?: number };
let shaky = 0; try { shaky = Number(sessionStorage.getItem(AGAIN)) || 0; } catch { /* نافذة خاصة */ }
/** جهاز ضعيف: نبدأ بالخفيف ونطلع إذا طلع يقدر، بدل ما نبدأ بالثقيل ويوقف */
export const weak = lite || shaky > 0 || (nav.deviceMemory ?? 8) <= 3 || /Android/.test(nav.userAgent ?? '') && (nav.hardwareConcurrency || 8) <= 4 || typeof location !== 'undefined' && /[?&]weak=1/.test(location.search);
/** كرت الرسم سحب الذاكرة وهو شغال: نفتحها من جديد بالخفيف، مرتين بالكثير */
export function reopen(): boolean { if (shaky >= 2) return false; try { sessionStorage.setItem(AGAIN, String(shaky + 1)); if (sessionStorage.getItem(AGAIN) !== String(shaky + 1)) return false; } catch { return false; } boot(null); const go = () => location.reload(); if (document.hidden) document.addEventListener('visibilitychange', go, { once: true }); else setTimeout(go, 300); return true; }
let step: string | null = null; const mark = (s: string | null) => { try { if (s === null) localStorage.removeItem(BOOT); else localStorage.setItem(BOOT, s); } catch { /* نافذة خاصة */ } };
export function boot(s: string | null) { step = s; if (s === null || !document.hidden) mark(s); }
/** اللعبة اشتغلت: ننسى التوقفات السابقة */
export function started() { boot(null); try { if (lite) localStorage.setItem(FAILS, '1'); else localStorage.removeItem(FAILS); } catch { /* نافذة خاصة */ } }
if (typeof document !== 'undefined') { addEventListener('pagehide', () => mark(null)); document.addEventListener('visibilitychange', () => mark(document.hidden ? null : step)); }

export function loadSettings(): Settings {
  const s: Settings = { ...DEFAULT_SETTINGS, grain: .3 };
  try {
    const o = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    if (['auto', 'old', 'low', 'medium', 'high'].includes(o.pick)) pick = o.pick; fluid = !!o.fluid; arrows = !!o.arrows; hide = o.hide !== false;
    if (typeof o.volume === 'number') s.volume = Math.min(1, Math.max(0, o.volume));
    if (typeof o.help === 'number') s.steeringHelp = Math.min(1, Math.max(0, o.help));
    if (typeof o.ghost === 'boolean') s.ghost = o.ghost;
  } catch { /* قيم تالفة: نرجع للأصل */ }
  s.maxPixels = PIXELS[pick]; if (pick !== 'auto') s.quality = pick; if (lite || weak && pick === 'auto') { s.quality = 'old'; s.maxPixels = OLD; } return s;
}
export function saveSettings(s: Settings) { try { localStorage.setItem(KEY, JSON.stringify({ pick, fluid, arrows, hide, volume: s.volume, help: s.steeringHelp, ghost: s.ghost })); } catch { /* نافذة خاصة */ } }
export function choose(p: Pick, s: Settings): Settings { pick = p; try { localStorage.removeItem(FAILS); } catch { /* نافذة خاصة */ } const o = { ...s, quality: p === 'auto' ? s.quality : p, maxPixels: PIXELS[p] }; saveSettings(o); return o; }
