/** ستايلات مقطع الإعادة: لون الفيلم، العدسة، المونتاج، والتأثيرات. اللي تشوفه هو نفسه اللي يتسجل. */
import type { FilmLook } from './render/post/looks.ts';
type V3 = [number, number, number];
export interface Style {
  id: string; title: string; /** يعدّل ألوان الفيلم الأصلية */ film: Partial<FilmLook>; /** فتحة العدسة: كم تنعزل السيارة عن الخلفية، ٠ = كل شي واضح */ lens: number; /** مدة فتح الغالق، ١ = كاميرا سينما */ shutter: number;
  /** لقطات قصيرة وسرعة متغيرة */ fast?: boolean; /** تبطيء لأقوى اللحظات */ slow?: boolean;
  fx: { /** لون الظلال ولون الإضاءة */ dark?: V3; light?: V3; split?: number; /** رفع السواد، تباين، تشبع */ lift?: number; punch?: number; sat?: number; mono?: number; tape?: number; bars?: number; streak?: number; leak?: number; flash?: number; whip?: number; kick?: number };
}
export const STYLES: Style[] = [
  { id: 'real', title: 'واقعي', lens: .8, shutter: 1, film: { contrast: 1.27, sat: 1.0, veil: .006, bloom: .02, vignette: .26, grain: .055, ca: .35, sharpen: .35, flare: .4, open: .16 }, fx: { lift: .012 } },
  { id: 'cinema', title: 'سينمائي', lens: 1.25, shutter: 1, slow: true, film: { contrast: 1.42, sat: 1.02, bloom: .036, vignette: .34, grain: .06, ca: .45, flare: .8 }, fx: { dark: [.0, .40, .56], light: [1.0, .66, .32], split: .8, lift: .02, bars: 1, streak: .75, sat: .94 } },
  { id: 'action', title: 'أكشن', lens: .7, shutter: .8, fast: true, slow: true, film: { contrast: 1.55, sat: 1.14, vignette: .32, grain: .05, sharpen: .8, ca: .5 }, fx: { dark: [.05, .16, .42], light: [1, .86, .62], split: .22, punch: .12, flash: .34, whip: 1, kick: 1 } },
  { id: 'gold', title: 'ذهبي', lens: 1.15, shutter: 1, slow: true, film: { contrast: 1.24, sat: 1.08, temp: .30, bloom: .06, veil: .013, vignette: .22, flare: 1, flareFrom: 9, grain: .05 }, fx: { dark: [.42, .20, .16], light: [1, .74, .36], split: .5, lift: .03, leak: .8, streak: .25 } },
  { id: 'dark', title: 'داكن', lens: 1.1, shutter: 1, slow: true, film: { contrast: 1.7, sat: .74, temp: -.16, ev: -1.0, vignette: .5, grain: .08, bloom: .03 }, fx: { dark: [.04, .20, .36], light: [.72, .84, .92], split: .34, punch: .1, sat: .8, streak: .35 } },
  { id: 'mono', title: 'أبيض وأسود', lens: 1.1, shutter: 1, slow: true, film: { contrast: 1.6, sat: 1, vignette: .42, grain: .13, bloom: .034 }, fx: { mono: 1, punch: .16, lift: .012 } },
  { id: 'tape', title: 'كاسيت', lens: 0, shutter: .6, film: { contrast: 1.2, sat: 1.12, bloom: .05, vignette: .2, sharpen: 1, grain: .05 }, fx: { tape: 1, lift: .04, sat: 1.05 } }];
const read = (k: string) => { try { return localStorage.getItem('aboden.rally.' + k); } catch { return null; } }, write = (k: string, v: string) => { try { localStorage.setItem('aboden.rally.' + k, v); } catch { /* نافذة خاصة */ } };
/** live = الإعادة شغالة */
export const reel = { live: false, tall: read('reel.tall') === '1', style: STYLES.find(s => s.id === read('reel.style')) ?? STYLES[0], best: false };
export function setStyle(id: string) { reel.style = STYLES.find(s => s.id === id) ?? STYLES[0]; write('reel.style', reel.style.id); }
export function setTall(on: boolean) { reel.tall = on; write('reel.tall', on ? '1' : '0'); }
