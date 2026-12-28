// @ts-nocheck
(globalThis as any).__car = process.argv[2];
const { loadTrack, plane } = await import('./physics.lib.ts'); const { drive, STYLES, planFor } = await import('./physics.drivers.ts');
const { Car, newControls } = await import('../src/physics/car.ts'); const { Ai, PACE, Plan } = await import('../src/physics/ai.ts'); const { CAR, HZ, G } = await import('../src/physics/params.ts');
const { Driver, newInput } = await import('../src/physics/driver.ts');
const track = await loadTrack(), KEYS = { analogSteer: false, analogPedals: false, help: .5, gearbox: 'auto' };
{ const c = new Car(track), con = newControls(); c.place(60, track.sample(60).lineD); con.brake = 1; for (let k=0;k<3*HZ;k++) c.step(con); const o = [c.pos[2]-track.sample(60).z, Array.from(c.heave), Array.from(c.load).map(Math.round), c.vel]; console.log('stand', JSON.stringify(o)); }
{ const c = new Car(plane()), d = new Driver(c), i = newInput(); c.place(0,0); i.throttle=1; let t=0, t100=0; for (let k=0;k<25*HZ;k++){ c.step(d.step(i,KEYS)); if(!t100&&c.speed>100/3.6)t100=c.t; } console.log('0-100', t100.toFixed(2), 'top', (c.speed*3.6).toFixed(0)); }
{ const c = new Car(plane()), d = new Driver(c), i = newInput(); c.place(0,0,0,100/3.6); i.brake=1; const y=c.pos[1]; while(c.speed>.3&&c.t<20)c.step(d.step(i,KEYS)); console.log('brake 100-0', (c.pos[1]-y).toFixed(1),'m'); }
for (const v0 of [15,22,28]) { const c = new Car(plane()), d = new Driver(c), i = newInput(); c.place(0,0,0,v0); i.steer=1; i.throttle=.4; let roll=0,ay=0,up=0; for(let k=0;k<4*HZ;k++){c.step(d.step(i,KEYS));roll=Math.max(roll,Math.abs(c.rot[1]??0));const n=Array.from(c.load).filter(x=>x<=0).length;up=Math.max(up,n);const z=c.q; const tilt=1-2*(z[0]**2+z[1]**2);ay=Math.max(ay,Math.acos(Math.min(1,Math.abs(tilt)))*57.3)} console.log('full lock at',v0,'tilt max',ay.toFixed(1),'wheels up',up,'v',c.speed.toFixed(1)); }
for (const st of STYLES) { const c = new Car(track); const plan = planFor ? planFor(track, st) : new Plan(track, PACE); const r = drive(c, plan, st); console.log(st.name.padEnd(14), JSON.stringify(r).slice(0,330)); }
