// الطاولة ثلاثية الأبعاد: لوح جاكارو بثلاث تصاميم (خشب منقوش، مخمل وجلد ونحاس، رخام وصدف)، كرات، ورق، وحركات
import * as THREE from '../three/three.module.min.js';
import { allHoles, marbleXY, rot, trayXY, baseXY, crossPath, TIP } from './layout.js';
import { HOME, owner } from './rules.js';
import { drawFace, drawBack, CW, CH } from './cards.js';
import { COLORS } from './game.js';

const S = 10, HALF = 10.6, TOP = 1.0, DEPTH = 0.42, MR = 0.35, HR = 0.38, TRAY = TOP - 0.24;
const W2 = (xy, y = 0) => new THREE.Vector3(xy[0] * S, y, xy[1] * S);
const easeIO = t => t * t * (3 - 2 * t);
const mkCv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

export const TABLE_AR = { walnut: 'خشب جوزي', felt: 'مخمل وجلد', marble: 'رخام وصدف', oak: 'خشب فاتح' };
export const STYLE_AR = { glass: 'زجاج', pearl: 'لؤلؤ', metal: 'معدن لامع', stone: 'سيراميك مطفي' };
const DESIGN = {
  walnut: { shape: 'square', wood: 'walnut', rims: true, tray: 0x1d140e, base: 0x2a170b, side: 'walnut', cloth: ['#2b2420', '#15100d'] },
  oak: { shape: 'square', wood: 'oak', rims: true, tray: 0x3a2412, base: 0x3b2614, side: 'oak', cloth: ['#1d2633', '#0d121a'] },
  felt: { shape: 'octagon', wood: 'felt', rims: true, tray: 0x161616, base: 0x0b0d0c, side: 'walnut', cloth: ['#2c2521', '#130f0c'] },
  marble: { shape: 'circle', wood: 'travertine', rims: false, tray: 0xd9c9a8, base: 0xcbbfa8, side: 'travertine', cloth: ['#2a2522', '#141110'] },
};

export function createBoard(el) {
  const renderer = new THREE.WebGLRenderer({ canvas: el, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 16 / 9, 1, 200);
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());

  {
    const env = new THREE.Scene();
    env.add(new THREE.Mesh(new THREE.BoxGeometry(60, 30, 60), new THREE.MeshBasicMaterial({ color: 0x2a2420, side: THREE.BackSide })));
    const panel = (w, h, pos, c, k) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(...pos); m.lookAt(0, 0, 0); env.add(m); };
    panel(26, 26, [0, 14.5, 0], 0xfff0dc, 3.2); panel(18, 8, [-28, 6, 6], 0xffd9b0, 1.6); panel(18, 8, [28, 5, -8], 0xcfe0ff, 1.2); panel(30, 6, [0, 4, 29], 0xffffff, 0.8);
    scene.environment = new THREE.PMREMGenerator(renderer).fromScene(env, 0.035).texture;
    scene.environmentIntensity = 0.55;
  }
  scene.add(new THREE.HemisphereLight(0xfff3e6, 0x1a120c, 0.4));
  const key = new THREE.DirectionalLight(0xffeedd, 2.0);
  key.position.set(-8, 26, 11); key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048); Object.assign(key.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 5, far: 60 });
  key.shadow.bias = -0.0004; key.shadow.radius = 4;
  scene.add(key);
  const fill = new THREE.DirectionalLight(0xbcd4ff, 0.45); fill.position.set(14, 10, -10); scene.add(fill);
  const turnLight = new THREE.PointLight(0xffd7a0, 0, 16, 1.6); scene.add(turnLight);

  const tableMat = new THREE.MeshStandardMaterial({ roughness: 0.9 });
  const table = new THREE.Mesh(new THREE.CircleGeometry(70, 64), tableMat);
  table.rotation.x = -Math.PI / 2; table.receiveShadow = true; scene.add(table);

  // ---------- اللوح (يُبنى من جديد لما يتغيّر التصميم) ----------
  const boardTex = new THREE.CanvasTexture(mkCv(2048, 2048));
  boardTex.colorSpace = THREE.SRGBColorSpace; boardTex.anisotropy = aniso;
  boardTex.repeat.set(1 / (2 * HALF), 1 / (2 * HALF)); boardTex.offset.set(0.5, 0.5);
  const sideTex = new THREE.CanvasTexture(mkCv(512, 512)); sideTex.colorSpace = THREE.SRGBColorSpace; sideTex.wrapS = sideTex.wrapT = THREE.RepeatWrapping; sideTex.repeat.set(0.08, 0.5);
  const topMat = new THREE.MeshPhysicalMaterial({ map: boardTex, roughness: 0.42, clearcoat: 0.7, clearcoatRoughness: 0.22 });
  const sideMat = new THREE.MeshPhysicalMaterial({ map: sideTex, roughness: 0.5, clearcoat: 0.5, clearcoatRoughness: 0.3 });
  const baseMat = new THREE.MeshStandardMaterial({ color: 0x15100c, roughness: 0.92 });
  const brass = new THREE.MeshStandardMaterial({ color: 0xd4ab5c, metalness: 1, roughness: 0.24, envMapIntensity: 2.2 });
  const boardGroup = new THREE.Group(); scene.add(boardGroup);
  const seatRingMats = [0, 1, 2, 3].map(() => new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3, metalness: 0.1 }));
  const holes = allHoles();

  function outline(kind, h) {
    const sh = new THREE.Shape();
    if (kind === 'circle') sh.absarc(0, 0, h, 0, Math.PI * 2, false);
    else if (kind === 'octagon') { const k = h * Math.tan(Math.PI / 8); const v = [[k, -h], [h, -k], [h, k], [k, h], [-k, h], [-h, k], [-h, -k], [-k, -h]]; sh.moveTo(...v[0]); v.slice(1).forEach(p => sh.lineTo(...p)); sh.closePath(); }
    else { const r = 1.3; sh.moveTo(-h + r, -h); sh.lineTo(h - r, -h); sh.quadraticCurveTo(h, -h, h, -h + r); sh.lineTo(h, h - r); sh.quadraticCurveTo(h, h, h - r, h); sh.lineTo(-h + r, h); sh.quadraticCurveTo(-h, h, -h, h - r); sh.lineTo(-h, -h + r); sh.quadraticCurveTo(-h, -h, -h + r, -h); }
    return sh;
  }
  function trayPath(s, shell) {
    const [cx, cy0] = trayXY(s).map(v => v * S), cy = -cy0, p = new THREE.Path();
    if (shell) {
      // صينية على شكل صدفة: حواف مموّجة جهة الزاوية
      const out = Math.atan2(cy, cx), n = 120;
      for (let i = 0; i <= n; i++) {
        const a = (i / n) * Math.PI * 2, f = Math.max(0, Math.cos(a - out));
        const rr = 0.98 + 0.12 * f * Math.abs(Math.cos((a - out) * 4.5)) + 0.08 * f;
        const px = cx + Math.cos(a) * rr, py = cy + Math.sin(a) * rr; i ? p.lineTo(px, py) : p.moveTo(px, py);
      }
    } else { const h = 0.9, r = 0.22; p.moveTo(cx - h + r, cy - h); p.lineTo(cx + h - r, cy - h); p.quadraticCurveTo(cx + h, cy - h, cx + h, cy - h + r); p.lineTo(cx + h, cy + h - r); p.quadraticCurveTo(cx + h, cy + h, cx + h - r, cy + h); p.lineTo(cx - h + r, cy + h); p.quadraticCurveTo(cx - h, cy + h, cx - h, cy + h - r); p.lineTo(cx - h, cy - h + r); p.quadraticCurveTo(cx - h, cy - h, cx - h + r, cy - h); }
    return p;
  }
  function buildBoard(kind) {
    const D = DESIGN[kind];
    boardGroup.children.slice().forEach(o => { boardGroup.remove(o); o.geometry && o.geometry.dispose(); });
    const h = D.shape === 'circle' ? 10.9 : D.shape === 'octagon' ? 10.8 : HALF;
    const top = outline(D.shape, h), base = outline(D.shape, h);
    for (const hl of holes) { const p = new THREE.Path(); p.absarc(hl.xy[0] * S, -hl.xy[1] * S, HR, 0, Math.PI * 2, true); top.holes.push(p); }
    const floorMat = new THREE.MeshStandardMaterial({ color: D.tray, roughness: 0.85 });
    for (let s = 0; s < 4; s++) {
      const tp = trayPath(s, D.shape === 'circle'); top.holes.push(tp);
      const fl = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(tp.getPoints(60))), floorMat); fl.geometry.rotateX(-Math.PI / 2); fl.position.y = TRAY; fl.receiveShadow = true; boardGroup.add(fl);
    }
    const tg = new THREE.ExtrudeGeometry(top, { depth: DEPTH, bevelEnabled: true, bevelThickness: 0.07, bevelSize: 0.07, bevelSegments: 3, curveSegments: 14 });
    tg.rotateX(-Math.PI / 2); tg.translate(0, TOP - DEPTH, 0);
    const mTop = new THREE.Mesh(tg, [topMat, sideMat]); mTop.castShadow = mTop.receiveShadow = true; boardGroup.add(mTop);
    const bg = new THREE.ExtrudeGeometry(base, { depth: TOP - DEPTH, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 2, curveSegments: 24 });
    bg.rotateX(-Math.PI / 2);
    const mBase = new THREE.Mesh(bg, [baseMat, sideMat]); mBase.receiveShadow = mBase.castShadow = true; boardGroup.add(mBase);
    baseMat.color.setHex(D.base); baseMat.roughness = kind === 'marble' ? 0.6 : 0.92;
    const rim = new THREE.TorusGeometry(HR + 0.05, 0.035, 8, 36); rim.rotateX(Math.PI / 2);
    if (D.rims) {
      const inst = new THREE.InstancedMesh(rim, brass, holes.length), m4 = new THREE.Matrix4();
      holes.forEach((hl, i) => { m4.makeTranslation(hl.xy[0] * S, TOP + 0.075, hl.xy[1] * S); inst.setMatrixAt(i, m4); });
      boardGroup.add(inst);
    }
    const lane = new THREE.TorusGeometry(HR + 0.06, 0.06, 10, 40); lane.rotateX(Math.PI / 2);
    for (const hl of holes) if (hl.kind === 'safe') { const m = new THREE.Mesh(lane, seatRingMats[hl.seat]); m.position.copy(W2(hl.xy, TOP + 0.085)); boardGroup.add(m); }
    const big = new THREE.TorusGeometry(HR + 0.2, 0.07, 10, 48); big.rotateX(Math.PI / 2);
    for (let s = 0; s < 4; s++) { const m = new THREE.Mesh(big, seatRingMats[s]); m.position.copy(W2(baseXY(s), TOP + 0.09)); boardGroup.add(m); }
    if (kind === 'felt') {
      const ring = outline('octagon', h + 0.05); ring.holes.push(outline('octagon', h - 1.05));
      const rg = new THREE.ExtrudeGeometry(ring, { depth: 0.36, bevelEnabled: true, bevelThickness: 0.22, bevelSize: 0.18, bevelSegments: 5, curveSegments: 4 });
      rg.rotateX(-Math.PI / 2); rg.translate(0, TOP + 0.02, 0);
      const leather = new THREE.MeshPhysicalMaterial({ map: leatherTex(), color: 0x2f5a3e, roughness: 0.55, clearcoat: 0.3, clearcoatRoughness: 0.5 });
      const r = new THREE.Mesh(rg, leather); r.castShadow = r.receiveShadow = true; boardGroup.add(r);
      for (let i = 0; i < 8; i++) {
        const a = Math.PI / 8 + i * Math.PI / 4, R = (h - 0.45) / Math.cos(Math.PI / 8);
        const cap = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.95, 1.25), brass);
        cap.position.set(Math.cos(a) * R, TOP + 0.3, Math.sin(a) * R); cap.rotation.y = -a; cap.castShadow = true; boardGroup.add(cap);
      }
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(1.85, 1.9, 0.12, 64), [new THREE.MeshStandardMaterial({ color: 0xb8904a, metalness: 1, roughness: 0.35 }), new THREE.MeshStandardMaterial({ map: medallionTex('sun'), metalness: 0.85, roughness: 0.32 }), brass]);
      disc.position.y = TOP + 0.06; disc.castShadow = disc.receiveShadow = true; boardGroup.add(disc);
    } else if (kind === 'marble') {
      const pearl = new THREE.MeshPhysicalMaterial({ map: medallionTex('pearl'), roughness: 0.2, iridescence: 1, iridescenceIOR: 1.7, sheen: 0.6, clearcoat: 1, clearcoatRoughness: 0.08 });
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(1.85, 1.85, 0.06, 64), [brass, pearl, brass]); disc.position.y = TOP + 0.03; boardGroup.add(disc);
      const rg = new THREE.TorusGeometry(1.9, 0.07, 10, 80); rg.rotateX(Math.PI / 2); const ringM = new THREE.Mesh(rg, brass); ringM.position.y = TOP + 0.06; boardGroup.add(ringM);
      const star = new THREE.Shape();
      for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8 - Math.PI / 2, rr = i % 4 === 0 ? 1.7 : i % 2 === 0 ? 0.95 : 0.3; i ? star.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : star.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); }
      const sg = new THREE.ExtrudeGeometry(star, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.05, bevelSegments: 2 }); sg.rotateX(-Math.PI / 2); sg.translate(0, TOP + 0.06, 0);
      const st = new THREE.Mesh(sg, new THREE.MeshStandardMaterial({ color: 0xb48a4a, metalness: 1, roughness: 0.3 })); st.castShadow = true; boardGroup.add(st);
    }
  }

  // ---------- الكرات ----------
  const marbleGeo = new THREE.SphereGeometry(MR, 40, 28);
  const marbles = [];
  for (let id = 0; id < 16; id++) {
    const m = new THREE.Mesh(marbleGeo, new THREE.MeshPhysicalMaterial());
    m.castShadow = true; m.userData = { id, q: [], pos: HOME };
    scene.add(m); marbles.push(m);
  }
  function holePos(id, pos) { return W2(marbleXY(id, pos), pos === HOME ? TRAY + MR : TOP - 0.05); }
  marbles.forEach((m, id) => m.position.copy(holePos(id, HOME)));

  const glow = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.62, 40), new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
  glow.rotation.x = -Math.PI / 2; scene.add(glow);
  let glowId = -1, glowT = 0;

  // ---------- الورق ----------
  const cardGeo = new THREE.PlaneGeometry(1.75, 1.75 * CH / CW); cardGeo.rotateX(-Math.PI / 2);
  const backGeo = cardGeo.clone(); backGeo.rotateZ(Math.PI); backGeo.rotateY(Math.PI);
  const faceCache = {}, backTex = new THREE.CanvasTexture(drawBack('crimson')); backTex.colorSpace = THREE.SRGBColorSpace; backTex.anisotropy = aniso;
  const backMat = new THREE.MeshStandardMaterial({ map: backTex, color: 0xe0dad0, roughness: 0.6, envMapIntensity: 0.35, alphaTest: 0.5 });
  function faceMat(card) {
    if (!faceCache[card]) {
      const cv = mkCv(CW, CH), tex = new THREE.CanvasTexture(cv);
      tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = aniso;
      faceCache[card] = new THREE.MeshStandardMaterial({ map: tex, color: 0xd8d2c8, roughness: 0.6, envMapIntensity: 0.35, alphaTest: 0.5 });
      drawFace(card, cv).then(() => { tex.needsUpdate = true; });
    }
    return faceCache[card];
  }
  function cardMesh(card) {
    const g = new THREE.Group();
    const f = new THREE.Mesh(cardGeo, card ? faceMat(card) : backMat), b = new THREE.Mesh(backGeo, backMat);
    f.position.y = 0.006; b.position.y = -0.006; f.castShadow = b.castShadow = true; f.receiveShadow = true;
    g.add(f, b); scene.add(g); return g;
  }
  const pile = [], flying = [];
  const deck = new THREE.Group(); scene.add(deck);
  const deckMat = new THREE.MeshStandardMaterial({ color: 0xf3ede0, roughness: 0.8 });
  const deckBox = new THREE.Mesh(new THREE.BoxGeometry(1.75, 1, 1.75 * CH / CW), [deckMat, deckMat, backMat, deckMat, deckMat, deckMat]);
  deckBox.castShadow = true; deck.add(deckBox); deck.position.set(12.8, 0, 5.5); deck.rotation.y = 0.35;
  const deckTop = new THREE.Mesh(cardGeo, backMat); deck.add(deckTop);
  function setDeck(n) { const hgt = Math.max(0.01, n * 0.014); deckBox.scale.y = hgt; deckBox.position.y = hgt / 2; deckTop.position.y = hgt + 0.004; deck.visible = n > 0; }
  setDeck(36);
  const seatEdge = (s, y = 2.4) => W2(rot(s, [0, 1.25]), y);
  function flyCard(card, from, to, rotY, flip, dur, onDone) {
    const g = cardMesh(card);
    g.position.copy(from); g.rotation.set(0, rotY, flip ? Math.PI : 0);
    flying.push({ g, from: from.clone(), to: to.clone(), r0: rotY + (Math.random() - 0.5), r1: rotY, f0: flip ? Math.PI : 0, f1: 0, t0: performance.now(), dur, onDone });
    return g;
  }

  // ---------- الشكل ----------
  let look = {};
  async function setLook(cfg, colors) {
    const cols = colors.map(c => COLORS[c] || '#ccc'), kind = DESIGN[cfg.table] ? cfg.table : 'walnut', D = DESIGN[kind];
    if (look.table !== kind) {
      look.table = kind;
      buildBoard(kind);
      await document.fonts.load('120px "Aref Ruqaa"').catch(() => {});
      paintBoard(boardTex.image, kind); boardTex.needsUpdate = true;
      paintSide(sideTex.image, D.side); sideTex.needsUpdate = true;
      Object.assign(topMat, { roughness: 0.4, clearcoat: 0.7, clearcoatRoughness: 0.22, sheen: 0 }, TOP_MAT[kind]); topMat.needsUpdate = true;
      tableMat.map && tableMat.map.dispose(); tableMat.map = new THREE.CanvasTexture(paintCloth(D.cloth)); tableMat.map.colorSpace = THREE.SRGBColorSpace; tableMat.map.wrapS = tableMat.map.wrapT = THREE.RepeatWrapping; tableMat.map.repeat.set(6, 6); tableMat.needsUpdate = true;
    }
    cols.forEach((c, s) => seatRingMats[s].color.set(c));
    if (look.back !== cfg.back) { drawBack(cfg.back, backTex.image); backTex.needsUpdate = true; }
    if (look.style !== cfg.style || look.colors !== cols.join()) marbles.forEach(m => { m.material.dispose(); m.material = marbleMat(cfg.style, cols[owner(m.userData.id)]); });
    Object.assign(look, { back: cfg.back, style: cfg.style, colors: cols.join() });
  }

  // ---------- الحركة ----------
  function setMarbles(M) { marbles.forEach((m, id) => { m.userData.q = []; m.userData.pos = M[id]; m.position.copy(holePos(id, M[id])); }); }
  let soundHook = {};
  function animate(res, M, sounds = {}) {
    let t = performance.now() + 120, end = t;
    const hop = 150;
    for (const st of res.steps) {
      const m = marbles[st.id];
      let prev = m.position.clone(), tt = t;
      if (st.swap) { m.userData.q.push({ a: prev, b: holePos(st.id, st.path[0]), t0: tt, dur: 700, h: 2.4, snd: 'swap' }); end = Math.max(end, tt + 700); continue; }
      st.path.forEach((p, i) => {
        const b = holePos(st.id, p), last = i === st.path.length - 1;
        const dur = st.from === HOME ? 560 : (last ? hop * 1.25 : hop);
        m.userData.q.push({ a: prev, b, t0: tt, dur, h: st.from === HOME ? 1.6 : 0.55, snd: last ? 'land' : 'tick' });
        prev = b; tt += dur;
      });
      t = tt + 60; end = Math.max(end, tt);
    }
    for (const k of res.kills) marbles[k].userData.q.push({ a: null, b: holePos(k, HOME), t0: end - 40, dur: 900, h: 4.5, snd: 'kill', spin: true });
    const mover = res.steps.length ? res.steps[res.steps.length - 1].id : -1;
    if (mover >= 0) { glowId = mover; glowT = end; }
    marbles.forEach((m, id) => { m.userData.pos = M[id]; });
    soundHook = sounds;
  }
  function playCard(seat, card) {
    const z = pile.length;
    const to = new THREE.Vector3((Math.random() - 0.5) * 0.6, TOP + 0.2 + Math.min(z, 30) * 0.012, (Math.random() - 0.5) * 0.6);
    const rotY = [0, Math.PI / 2, Math.PI, -Math.PI / 2][seat] + (Math.random() - 0.5) * 0.6;
    pile.push(flyCard(card, seatEdge(seat), to, rotY, true, 620));
    if (pile.length > 14) scene.remove(pile.shift());
  }
  function clearPile() { pile.splice(0).forEach(g => scene.remove(g)); }
  function deal(dealer, deckLeft) {
    setDeck(deckLeft + 16);
    for (let k = 0; k < 16; k++) {
      const s = (dealer + 1 + k) % 4;
      setTimeout(() => { setDeck(deckLeft + 15 - k); flyCard(null, deck.position.clone().add(new THREE.Vector3(0, 0.4, 0)), seatEdge(s, 1.6), [0, Math.PI / 2, Math.PI, -Math.PI / 2][s], false, 420, g => scene.remove(g)); }, k * 75);
    }
  }
  let turnSeat = -1;
  function setTurn(s) { turnSeat = s; }

  // ---------- الكاميرا والرسم ----------
  let W = 1, H = 1, shift = 0;
  function resize() {
    W = el.clientWidth || innerWidth; H = el.clientHeight || innerHeight;
    renderer.setSize(W, H, false); camera.aspect = W / H;
    const fitH = shift ? 25 : 25.5, dist = fitH / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    camera.position.set(0, dist * 0.88, dist * 0.47);
    if (shift) camera.setViewOffset(W, H, W * shift, 0, W, H); else camera.clearViewOffset();
    camera.updateProjectionMatrix();
  }
  function setShift(x) { if (x !== shift) { shift = x; resize(); } }
  resize(); addEventListener('resize', resize);
  const tmp = new THREE.Vector3();
  const ANCH = [[0.62, 1.08], [1.13, 0], [0.62, 1.08], [1.13, 0]];
  function project(s) { const a = ANCH[s]; tmp.copy(W2(rot(s, s % 2 ? [0, a[0]] : a), TOP)).project(camera); return { x: (tmp.x + 1) / 2 * W, y: (1 - tmp.y) / 2 * H }; }

  let paused = false;
  function frame(now) {
    if (paused) return;
    for (const m of marbles) {
      const q = m.userData.q;
      while (q.length) {
        const a = q[0];
        if (now < a.t0) break;
        if (!a.a) a.a = m.position.clone();
        const u = Math.min(1, (now - a.t0) / a.dur), e = easeIO(u);
        m.position.lerpVectors(a.a, a.b, e); m.position.y += Math.sin(Math.PI * u) * a.h;
        if (a.spin) m.rotation.x += 0.3;
        if (!a.started) { a.started = true; if (a.snd === 'kill' && soundHook.kill) soundHook.kill(); if (a.snd === 'swap' && soundHook.swap) soundHook.swap(); }
        if (u < 1) break;
        if (a.snd === 'tick' && soundHook.tick) soundHook.tick(); if (a.snd === 'land' && soundHook.land) soundHook.land();
        q.shift();
      }
    }
    for (let i = flying.length - 1; i >= 0; i--) {
      const f = flying[i], u = Math.min(1, (now - f.t0) / f.dur), e = easeIO(u);
      f.g.position.lerpVectors(f.from, f.to, e); f.g.position.y += Math.sin(Math.PI * u) * 2.2;
      f.g.rotation.y = f.r0 + (f.r1 - f.r0) * e; f.g.rotation.z = f.f0 + (f.f1 - f.f0) * e;
      if (u >= 1) { flying.splice(i, 1); f.onDone && f.onDone(f.g); if (soundHook.card) soundHook.card(); }
    }
    if (glowId >= 0) {
      const m = marbles[glowId], k = now < glowT ? 0 : Math.max(0, 1 - (now - glowT) / 2400);
      glow.position.set(m.position.x, TOP + 0.1, m.position.z); glow.material.opacity = 0.75 * k * (0.7 + 0.3 * Math.sin(now / 120));
    }
    if (turnSeat >= 0) { turnLight.position.copy(seatEdge(turnSeat, 3.5)); turnLight.intensity += (60 - turnLight.intensity) * 0.08; }
    else turnLight.intensity *= 0.9;
    camera.position.x = Math.sin(now / 9000) * 0.3;
    camera.lookAt(0, 0, 0.5);
    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  return { setShift, setLook, setMarbles, animate, playCard, clearPile, deal, setDeck, setTurn, project, resize, renderer, stop: () => { paused = true; }, busy: () => flying.length > 0 || marbles.some(m => m.userData.q.length) };
}

// ---------------- الخامات ----------------
const TOP_MAT = {
  walnut: { roughness: 0.36, clearcoat: 0.8 },
  oak: { roughness: 0.4, clearcoat: 0.65 },
  felt: { roughness: 0.95, clearcoat: 0, sheen: 1, sheenRoughness: 0.8, sheenColor: new THREE.Color(0x4f8a62) },
  marble: { roughness: 0.3, clearcoat: 0.9, clearcoatRoughness: 0.12 },
};

function marbleMat(style, color) {
  const c = new THREE.Color(color);
  if (style === 'metal') return new THREE.MeshPhysicalMaterial({ color: c, metalness: 1, roughness: 0.16, clearcoat: 0.6 });
  if (style === 'pearl') return new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.28, sheen: 1, sheenColor: new THREE.Color(0xffffff), sheenRoughness: 0.4, iridescence: 0.7, iridescenceIOR: 1.6, clearcoat: 0.9, clearcoatRoughness: 0.15 });
  if (style === 'stone') return new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.6, clearcoat: 0.25, clearcoatRoughness: 0.6 });
  return new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.04, transmission: 0.55, thickness: 0.6, ior: 1.5, attenuationColor: c, attenuationDistance: 0.5, clearcoat: 1, clearcoatRoughness: 0.03, specularIntensity: 1 });
}

function noiseRng(seed) { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; }
function grain(kind, w, h) {
  const cv = mkCv(w, h), c = cv.getContext('2d'), img = c.createImageData(w, h), d = img.data, rnd = noiseRng(kind.length * 977 + 5);
  const ph = Array.from({ length: 8 }, () => rnd() * 6.28);
  const pal = { walnut: [[104, 54, 24], [38, 17, 6]], oak: [[218, 168, 104], [160, 110, 60]], travertine: [[226, 211, 182], [184, 163, 126]], felt: [[34, 92, 58], [16, 52, 32]] }[kind];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const u = x / w, v = y / h; let t;
    if (kind === 'travertine') t = 0.62 + 0.05 * Math.sin(v * 160 + Math.sin(u * 7 + ph[0]) * 3) + 0.12 * Math.sin(v * 23 + Math.sin(u * 4 + ph[2]) * 1.5 + ph[1]) * Math.sin(u * 3 + ph[3]) + (rnd() - 0.5) * 0.22 - (rnd() < 0.004 ? 0.5 : 0);
    else if (kind === 'felt') t = 0.55 + (rnd() - 0.5) * 0.5 + 0.06 * Math.sin(x * 0.9) * Math.sin(y * 0.8);
    else {
      const wob = Math.sin(u * 3 + ph[0]) * 0.012 + Math.sin(u * 9 + ph[1]) * 0.004 + Math.sin(u * 1.1 + ph[3]) * 0.03 + Math.sin(v * 5 + u * 2 + ph[6]) * 0.01;
      const ring = Math.sin((v + wob) * (kind === 'oak' ? 260 : 210) + Math.sin(u * 3 + ph[2]) * 2.5);
      t = 0.55 + 0.2 * ring * Math.abs(ring) + 0.06 * Math.sin((v + wob * 2) * 900 + ph[4]) + 0.14 * Math.sin(v * 23 + Math.sin(u * 2 + ph[7]) + ph[5]) + (rnd() - 0.5) * 0.12;
    }
    t = Math.max(0, Math.min(1, t));
    const a = pal[0], b = pal[1], i = (y * w + x) * 4;
    d[i] = b[0] + (a[0] - b[0]) * t; d[i + 1] = b[1] + (a[1] - b[1]) * t; d[i + 2] = b[2] + (a[2] - b[2]) * t; d[i + 3] = 255;
  }
  c.putImageData(img, 0, 0);
  return cv;
}
const grainCache = {};
const grainOf = (kind, w) => grainCache[kind + w] || (grainCache[kind + w] = grain(kind, w, w));
function paintSide(cv, kind) {
  const c = cv.getContext('2d'); c.drawImage(grainOf(kind, 512), 0, 0);
  if (kind === 'travertine') for (let x = 0; x < 512; x += 16) { const g = c.createLinearGradient(x, 0, x + 16, 0); g.addColorStop(0, 'rgba(0,0,0,.18)'); g.addColorStop(0.5, 'rgba(255,255,255,.12)'); g.addColorStop(1, 'rgba(0,0,0,.18)'); c.fillStyle = g; c.fillRect(x, 0, 16, 512); }
}
function paintCloth([a, b]) {
  const cv = mkCv(256, 256), c = cv.getContext('2d');
  c.fillStyle = a; c.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 6000; i++) { c.fillStyle = Math.random() < 0.5 ? b : 'rgba(255,255,255,.04)'; c.fillRect(Math.random() * 256, Math.random() * 256, 1, 2); }
  return cv;
}
function leatherTex() {
  const cv = mkCv(512, 512), c = cv.getContext('2d'), r = noiseRng(9);
  c.fillStyle = '#d8d8d8'; c.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 9000; i++) { c.fillStyle = `rgba(0,0,0,${r() * 0.12})`; c.beginPath(); c.arc(r() * 512, r() * 512, 1 + r() * 2.5, 0, 7); c.fill(); }
  c.strokeStyle = 'rgba(240,225,180,.85)'; c.lineWidth = 3; c.setLineDash([10, 8]);
  for (const y of [60, 452]) { c.beginPath(); c.moveTo(0, y); c.lineTo(512, y); c.stroke(); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(0.15, 0.15); return t;
}
function medallionTex(kind) {
  const cv = mkCv(512, 512), c = cv.getContext('2d');
  c.translate(256, 256);
  if (kind === 'sun') {
    const g = c.createRadialGradient(0, 0, 10, 0, 0, 256); g.addColorStop(0, '#e9c97c'); g.addColorStop(1, '#8d6a2e'); c.fillStyle = g; c.fillRect(-256, -256, 512, 512);
    for (let i = 0; i < 72; i++) { const a = i * Math.PI / 36; c.strokeStyle = i % 2 ? 'rgba(90,60,20,.55)' : 'rgba(255,240,200,.5)'; c.lineWidth = i % 2 ? 4 : 2; c.beginPath(); c.moveTo(Math.cos(a) * 70, Math.sin(a) * 70); c.lineTo(Math.cos(a) * 236, Math.sin(a) * 236); c.stroke(); }
    c.strokeStyle = '#5c4119'; c.lineWidth = 8; c.beginPath(); c.arc(0, 0, 246, 0, 7); c.stroke(); c.beginPath(); c.arc(0, 0, 70, 0, 7); c.stroke();
    c.fillStyle = '#4a3212'; c.scale(0.9, 0.9); c.translate(-50, -54); c.fill(new Path2D('M50 4c12 19 44 35 44 57 0 15-12 24-24 24-9 0-15-5-18-10 1 10 5 17 14 21H34c9-4 13-11 14-21-3 5-9 10-18 10-12 0-24-9-24-24C6 39 38 23 50 4z'));
  } else {
    const r = noiseRng(3);
    for (let i = 0; i < 60; i++) { const a0 = r() * 6.28, a1 = a0 + 0.3 + r() * 0.5, rr = 60 + r() * 200; c.fillStyle = `hsl(${180 + r() * 140},${20 + r() * 30}%,${82 + r() * 14}%)`; c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, rr, a0, a1); c.fill(); }
    c.fillStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.arc(0, 0, 256, 0, 7); c.fill();
  }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// وجه اللوح: نقش التصميم بنفس إحداثيات layout
function paintBoard(cv, kind) {
  const N = 2048, c = cv.getContext('2d'), D = DESIGN[kind];
  c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, N, N);
  c.drawImage(grainOf(D.wood, 1024), 0, 0, N, N);
  const k = N / (2 * HALF / S);
  c.save(); c.translate(N / 2, N / 2); c.scale(k, k);
  const lw = 1 / k, gold = '#c9a24e';
  const poly = pts => { c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.closePath(); };
  const inner = crossPath(0.075), outer = crossPath(-0.075);
  if (kind === 'walnut' || kind === 'oak') {
    c.save(); poly(outer); c.shadowColor = 'rgba(0,0,0,.6)'; c.shadowBlur = 30 * lw; c.shadowOffsetY = 8 * lw; c.fillStyle = kind === 'oak' ? 'rgba(255,255,255,.08)' : 'rgba(255,207,154,.1)'; c.fill(); c.restore();
    c.strokeStyle = 'rgba(255,220,170,.35)'; c.lineWidth = 3 * lw; poly(outer); c.stroke();
    c.strokeStyle = gold; c.lineWidth = 2 * lw; poly(crossPath(-0.085)); c.stroke();
    const B0 = 0.925, B1 = 0.985;
    c.save(); c.beginPath(); c.roundRect(-B1, -B1, 2 * B1, 2 * B1, 0.11); c.roundRect(-B0, -B0, 2 * B0, 2 * B0, 0.08); c.clip('evenodd');
    c.fillStyle = '#eadcbf'; c.fillRect(-1, -1, 2, 2);
    const m = (B0 + B1) / 2, st = 0.05, dh = (B1 - B0) * 0.4;
    for (let side = 0; side < 4; side++) for (let x = -1; x <= 1.001; x += st) {
      const [px, py] = rot(side, [x, m]), [ax, ay] = rot(side, [1, 0]), [nx, ny] = rot(side, [0, 1]);
      const dia = (d, col) => { c.fillStyle = col; c.beginPath(); c.moveTo(px + ax * d, py + ay * d); c.lineTo(px + nx * d, py + ny * d); c.lineTo(px - ax * d, py - ay * d); c.lineTo(px - nx * d, py - ny * d); c.fill(); };
      dia(dh, '#8f1d1d'); dia(dh * 0.5, '#1b1310'); dia(dh * 0.2, '#eadcbf');
      c.fillStyle = '#a5541b'; c.beginPath(); c.arc(px + ax * st / 2, py + ay * st / 2, dh * 0.22, 0, 7); c.fill();
    }
    c.restore();
    c.strokeStyle = gold; c.lineWidth = 3 * lw; c.beginPath(); c.roundRect(-B1, -B1, 2 * B1, 2 * B1, 0.11); c.stroke(); c.beginPath(); c.roundRect(-B0, -B0, 2 * B0, 2 * B0, 0.08); c.stroke();
    c.save(); c.rotate(Math.PI / 8);
    const cols = ['#7a1a1a', '#f1e4c6', '#1e1410', '#f1e4c6'];
    for (let i = 0; i < 16; i++) {
      const a0 = i * Math.PI / 8, a1 = a0 + Math.PI / 8, r0 = 0.2, r1 = 0.085;
      c.fillStyle = cols[i % 4]; c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(a0) * (i % 2 ? r1 : r0), Math.sin(a0) * (i % 2 ? r1 : r0)); c.lineTo(Math.cos(a1) * (i % 2 ? r0 : r1), Math.sin(a1) * (i % 2 ? r0 : r1)); c.closePath(); c.fill();
    }
    c.strokeStyle = gold; c.lineWidth = 2.5 * lw; c.beginPath();
    for (let i = 0; i <= 16; i++) { const a = i * Math.PI / 8, r = i % 2 ? 0.085 : 0.2; i ? c.lineTo(Math.cos(a) * r, Math.sin(a) * r) : c.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
    c.stroke(); c.restore();
    c.strokeStyle = 'rgba(0,0,0,.25)'; c.lineWidth = 2 * lw; poly(inner); c.stroke();
  } else if (kind === 'felt') {
    c.save(); poly(outer); c.fillStyle = 'rgba(0,0,0,.2)'; c.fill(); c.restore();
    for (let s = 0; s < 4; s++) { const a = rot(s, [0, TIP]), b = rot(s, [0, 0.2]); c.strokeStyle = 'rgba(0,0,0,.25)'; c.lineWidth = 0.05; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke(); }
    c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = 4 * lw; poly(outer); c.stroke();
  } else {
    const R0 = 0.915, R1 = 0.99;
    c.save(); c.beginPath(); c.arc(0, 0, R1, 0, 7); c.arc(0, 0, R0, 0, 7, true); c.clip();
    c.fillStyle = '#f3efe8'; c.fillRect(-1.1, -1.1, 2.2, 2.2);
    const wave = (band, a) => (R0 + R1) / 2 + (R1 - R0) * 0.3 * Math.sin(a * 14 + band * Math.PI);
    for (let band = 0; band < 2; band++) {
      c.beginPath();
      for (let i = 0; i <= 720; i++) { const a = i * Math.PI / 360, r = wave(band, a); c.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
      for (let i = 720; i >= 0; i--) { const a = i * Math.PI / 360, r = band ? R1 + 0.01 : R0 - 0.01; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
      c.closePath(); c.fillStyle = band ? '#46aaa6' : '#dfeceee0'; c.fill();
    }
    const r = noiseRng(5); for (let i = 0; i < 1400; i++) { const a = r() * 6.28, rr = R0 + r() * (R1 - R0); c.fillStyle = `rgba(255,255,255,${r() * 0.6})`; c.fillRect(Math.cos(a) * rr, Math.sin(a) * rr, 0.004, 0.004); }
    c.strokeStyle = gold; c.lineWidth = 2 * lw;
    for (let band = 0; band < 2; band++) { c.beginPath(); for (let i = 0; i <= 720; i++) { const a = i * Math.PI / 360, rr = wave(band, a); c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } c.stroke(); }
    c.restore();
    c.strokeStyle = gold; c.lineWidth = 3 * lw; for (const rr of [R0, R1]) { c.beginPath(); c.arc(0, 0, rr, 0, 7); c.stroke(); }
    c.strokeStyle = 'rgba(150,120,70,.75)'; c.lineWidth = 2.2 * lw; poly(outer); c.stroke(); poly(inner); c.stroke();
  }
  for (const h of allHoles()) {
    const [x, y] = h.xy, g = c.createRadialGradient(x, y, HR / S * 0.9, x, y, HR / S * 1.45);
    g.addColorStop(0, 'rgba(0,0,0,.35)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.beginPath(); c.arc(x, y, HR / S * 1.45, 0, 7); c.fill();
  }
  c.restore();
}
