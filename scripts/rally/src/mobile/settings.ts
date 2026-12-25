/** إعدادات نسخة الجوال وحفظها بين الزيارات. */
import { DESERT } from '../map';
import { DEFAULT_SETTINGS, type Quality, type Settings } from '../types';

const KEY = 'aboden.rally.settings', BOOT = 'aboden.rally.boot', FAILS = 'aboden.rally.fails';
export type Pick = 'auto' | Quality;
let pick: Pick = 'auto', info = false, fluid = false;
const PIXELS: Record<string, number> = { auto: 1920, low: 1440, medium: 1920, high: 2400 };
/** السلاسة أهم من الوضوح؟ */
export const smooth = () => fluid;
export function setSmooth(v: boolean, s: Settings) { fluid = v; saveSettings(s); }
/** هل اختار اللاعب جودة الرسوم بنفسه؟ */
export const chosen = () => pick !== 'auto' || lite;
export const quality = () => pick;
export const showInfo = () => info;
/** الانعكاسات البسيطة هي الأصل: أخف وأضمن. الحية يختارها اللاعب، وترجع بسيطة لو طلعت بقيم خاطئة على هذا الجوال */
const MIRROR = 'aboden.rally.simple'; let simple = true; try { simple = localStorage.getItem(MIRROR) !== '0'; } catch { /* نافذة خاصة */ }
export const simpleLight = () => simple || DESERT;
export function setSimple(v: boolean): boolean { try { localStorage.setItem(MIRROR, v ? '1' : '0'); return localStorage.getItem(MIRROR) === (v ? '1' : '0'); } catch { return false; } }

/** إذا توقفت الصفحة أثناء التحميل في المرة السابقة، نبدأ بالوضع الخفيف. */
let failed = ''; try { failed = localStorage.getItem(BOOT) ?? ''; } catch { /* نافذة خاصة */ }
export const crashed = failed;
let times = 0; try { times = Number(localStorage.getItem(FAILS)) || 0; if (failed) localStorage.setItem(FAILS, String(++times)); } catch { /* نافذة خاصة */ }
/** مرتين توقف: يبقى الوضع الخفيف إلى أن يختار اللاعب الرسوم بنفسه */
export const lite = !!failed || times > 1 || /[?&]lite=1/.test(location.search);
export function boot(step: string | null) { try { if (step === null) localStorage.removeItem(BOOT); else localStorage.setItem(BOOT, step); } catch { /* نافذة خاصة */ } }

export function loadSettings(): Settings {
  const s: Settings = { ...DEFAULT_SETTINGS };
  try {
    const o = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    if (['auto', 'low', 'medium', 'high'].includes(o.pick)) pick = o.pick; info = !!o.info; fluid = !!o.fluid;
    if (typeof o.volume === 'number') s.volume = Math.min(1, Math.max(0, o.volume));
    if (typeof o.help === 'number') s.steeringHelp = Math.min(1, Math.max(0, o.help));
    if (typeof o.ghost === 'boolean') s.ghost = o.ghost;
  } catch { /* قيم تالفة: نرجع للأصل */ }
  s.maxPixels = PIXELS[pick]; if (pick !== 'auto') s.quality = pick; if (lite) { s.quality = 'low'; s.maxPixels = 960; } return s;
}
export function saveSettings(s: Settings) { try { localStorage.setItem(KEY, JSON.stringify({ pick, info, fluid, volume: s.volume, help: s.steeringHelp, ghost: s.ghost })); } catch { /* نافذة خاصة */ } }
export function choose(p: Pick, s: Settings): Settings { pick = p; try { localStorage.removeItem(FAILS); } catch { /* نافذة خاصة */ } const o = { ...s, quality: p === 'auto' ? s.quality : p, maxPixels: PIXELS[p] }; saveSettings(o); return o; }
export function setInfo(v: boolean, s: Settings) { info = v; saveSettings(s); }
