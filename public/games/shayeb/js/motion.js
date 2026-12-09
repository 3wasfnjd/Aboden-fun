// حساسات الجوال: نكتشف هل اللاعب نفّذ الأمر
export const sensor = { seen: false, beta: null, gamma: null, lin: 0, ag: 9.8, rot: 0 };

export async function askPermission() {
  let ok = true;
  try {
    if (typeof DeviceMotionEvent !== 'undefined' && typeof DeviceMotionEvent.requestPermission === 'function') {
      ok = (await DeviceMotionEvent.requestPermission()) === 'granted';
    }
    if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
      await DeviceOrientationEvent.requestPermission();
    }
  } catch (e) { ok = false; }
  return ok;
}

let lastT = 0, det = null;
export function startSensors() {
  addEventListener('devicemotion', e => {
    const now = performance.now();
    const dt = lastT ? Math.min(0.1, (now - lastT) / 1000) : 0.016;
    lastT = now;
    const ag = e.accelerationIncludingGravity, a = e.acceleration, r = e.rotationRate;
    if (!ag || ag.x === null) return;
    sensor.seen = true;
    sensor.ag = Math.hypot(ag.x, ag.y, ag.z);
    sensor.lin = a && a.x !== null ? Math.hypot(a.x, a.y, a.z) : Math.abs(sensor.ag - 9.81);
    sensor.rot = r && r.alpha !== null ? Math.hypot(r.alpha || 0, r.beta || 0, r.gamma || 0) : 0;
    if (det) det.motion(dt);
  });
  addEventListener('deviceorientation', e => {
    if (e.beta === null) return;
    sensor.seen = true;
    sensor.beta = e.beta; sensor.gamma = e.gamma;
    if (det) det.orient();
  });
}

// الكاشف: كل أمر له شرط. trapOrMotion = يبلّغ done أول ما يتحقق الشرط
export function arm(cmdId, onDone, onFail, wrongId) {
  const t0 = performance.now();
  const grace = () => performance.now() - t0 > 350;
  const st = { e: 0, hold: 0, armed: false, rot: 0, fall: 0, move: 0, fired: false, holdT: 0 };
  const fire = f => { if (st.fired) return; st.fired = true; f(); };
  const holdCond = {
    flip: () => sensor.beta !== null && Math.abs(sensor.beta) > 140,
    upright: () => sensor.beta !== null && sensor.beta > 65 && sensor.beta < 115,
    tiltR: () => sensor.gamma !== null && sensor.gamma > 40 && Math.abs(sensor.beta || 0) < 130,
    tiltL: () => sensor.gamma !== null && sensor.gamma < -40 && Math.abs(sensor.beta || 0) < 130,
  }[cmdId];
  const wrongCond = wrongId === 'tiltR' ? () => sensor.gamma !== null && sensor.gamma > 40 && Math.abs(sensor.beta || 0) < 130
    : wrongId === 'tiltL' ? () => sensor.gamma !== null && sensor.gamma < -40 && Math.abs(sensor.beta || 0) < 130 : null;
  let wrongT = 0;
  const needHold = cmdId === 'upright' ? 0.3 : 0.22;
  let lastO = performance.now();
  det = {
    motion(dt) {
      if (st.fired || !grace()) return;
      if (cmdId === 'shake') { st.e += Math.max(0, sensor.lin - 9) * dt; if (st.e > 2.2) fire(onDone); }
      else if (cmdId === 'spin') { st.rot += sensor.rot * dt; if (st.rot > 330) fire(onDone); }
      else if (cmdId === 'jump') {
        if (sensor.ag < 3.5) st.fall += dt; else st.fall = 0;
        if (st.fall > 0.06 || sensor.ag > 24) fire(onDone);
      } else if (cmdId === 'freeze') {
        st.move += Math.max(0, sensor.lin - 2.5) * dt + Math.max(0, sensor.rot - 120) * dt * 0.01;
        if (st.move > 0.35) fire(onFail);
      }
    },
    orient() {
      if (st.fired || !holdCond) return;
      const now = performance.now(), dt = Math.min(0.2, (now - lastO) / 1000); lastO = now;
      if (wrongCond && grace()) { if (wrongCond()) { wrongT += dt; if (wrongT > 0.22) return fire(onFail); } else wrongT = 0; }
      const c = holdCond();
      if (!c) { st.armed = true; st.holdT = 0; return; }
      if (!st.armed || !grace()) return;
      st.holdT += dt;
      if (st.holdT >= needHold) fire(onDone);
    },
  };
  return () => { det = null; };
}
export function disarm() { det = null; }
