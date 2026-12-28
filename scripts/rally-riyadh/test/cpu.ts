import { WORLD, MAP } from '../src/map.ts';
import { World } from '../src/world/world.ts';
import { DesertTrack } from '../src/world/desert.ts';
import { Game } from '../src/game/game.ts';
import { DEFAULT_SETTINGS } from '../src/types.ts';
let t0 = performance.now(); const track = (WORLD ? new World() : new DesertTrack()).as; console.log(MAP.id, 'build ms', (performance.now() - t0) | 0);
const g = new Game(track, null, { ...DEFAULT_SETTINGS }), I = (g as any).input; I.poll = () => { I.actions.clear(); I.drive.steer = 0; I.drive.throttle = 1; I.drive.brake = 0; I.drive.handbrake = 0; };
for (const p of WORLD ? ['highway', 'nafud', 'farm'] : ['x']) { g.start(); if (WORLD) (g as any).spawn(p); for (let k = 0; k < 300; k++) g.update(1 / 60); const l: number[] = []; for (let k = 0; k < 900; k++) { const a = performance.now(); g.update(1 / 60); l.push(performance.now() - a); } l.sort((a, b) => a - b); console.log(p, 'ms median', l[450].toFixed(2), '99%', l[890].toFixed(2), 'max', l[899].toFixed(2)); }
