/** WGSL text that every shader of the world starts with: uniforms, soft light, sky and fog, materials, sun. */
import frame from './wgsl/frame.wgsl?raw';
import ends from './wgsl/ends.wgsl?raw';
import ambient from './wgsl/ambient.wgsl?raw';
import brdf from './wgsl/brdf.wgsl?raw';
import surface from './wgsl/surface.wgsl?raw';
import sun from './wgsl/sun.wgsl?raw';
import light from './wgsl/light.wgsl?raw';
import around from './wgsl/around.wgsl?raw';
import beside from './wgsl/outside_light.wgsl?raw';
import desert from './wgsl/desert_light.wgsl?raw';
import { DESERT, MAP_WGSL } from '../map';
import { FOLD_WGSL } from './fold';

/** خرائط الرمل: كل دالة في desert_light.wgsl تحل محل الدالة التي لها نفس الاسم */
function swap(code: string): string {
  for (const part of desert.split('// ---- fn ').slice(1)) { const nl = part.indexOf('\n'), name = part.slice(0, nl).trim(), body = part.slice(nl + 1), at = code.indexOf(`fn ${name}(`); if (at < 0) throw new Error('no function ' + name); let depth = 0, k = code.indexOf('{', at); for (;; k++) { if (code[k] === '{') depth++; else if (code[k] === '}' && --depth === 0) break; } code = code.slice(0, at) + body + code.slice(k + 1); }
  return MAP_WGSL + FOLD_WGSL + code;
}
const all = [frame, ends, ambient, brdf, surface, sun, light, beside].join('\n');
export const SHARED = DESERT ? swap(all) : all;
/** For road, ditch water, props: uses group 1. */
export const SHARED_GROUND = SHARED + '\n' + around;
