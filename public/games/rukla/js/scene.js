// منظور الملعب بالأمتار: نقطة الجزاء عند Z=0 والمرمى عند Z=11
// نفس الحسبة للتلفزيون والجوال، عشان المسار اللي ترسمه بالجوال هو نفسه اللي يطير بالتلفزيون
export const GW = 7.32, GH = 2.44, GZ = 11, BR = 0.11, GRAV = 9.8;

export function camera(F, Zc, Hc, cx, cy) { return { F, Zc, Hc, cx, cy }; }
export function proj(C, X, Y, Z) {
  const k = C.F / Math.max(0.05, Z + C.Zc);
  return { x: C.cx + X * k, y: C.cy - (Y - C.Hc) * k, k };
}
// نقطة على الشاشة → مكانها على مستوى ثابت Z
export function unproj(C, x, y, Z) {
  const k = C.F / (Z + C.Zc);
  return { X: (x - C.cx) / k, Y: C.Hc - (y - C.cy) / k };
}
// u: من يسار المرمى (0) ليمينه (1)، v: من الأرض (0) للعارضة (1)
export const aimWorld = a => ({ X: (a.u - 0.5) * GW, Y: Math.max(BR, a.v * GH) });

// ارسم خط على الأرض كمضلع بعرض حقيقي (بالأمتار)
export function groundQuad(ctx, C, x1, z1, x2, z2, w) {
  const dx = x2 - x1, dz = z2 - z1, l = Math.hypot(dx, dz) || 1, nx = -dz / l * w / 2, nz = dx / l * w / 2;
  const P = [[x1 + nx, z1 + nz], [x2 + nx, z2 + nz], [x2 - nx, z2 - nz], [x1 - nx, z1 - nz]].map(([x, z]) => proj(C, x, 0, z));
  ctx.beginPath(); P.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)); ctx.closePath(); ctx.fill();
}

// العشب: أشرطة قص بالعرض + خطوط الملعب
export function drawPitch(ctx, C, zFar, zNear, opts = {}) {
  const X0 = -60, X1 = 60;
  const band = 11 / 4;
  for (let i = Math.floor(zNear / band) - 1; i * band < zFar; i++) {
    const za = Math.max(zNear, i * band), zb = Math.min(zFar, (i + 1) * band);
    if (zb <= za) continue;
    const a = proj(C, X0, 0, za), b = proj(C, X1, 0, za), c = proj(C, X1, 0, zb), d = proj(C, X0, 0, zb);
    ctx.fillStyle = (i & 1) ? (opts.c1 || '#2e8b3f') : (opts.c2 || '#277c37');
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.lineTo(d.x, d.y); ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = opts.line || 'rgba(255,255,255,.86)';
  const lw = 0.12;
  groundQuad(ctx, C, -60, GZ, 60, GZ, lw);                       // خط المرمى
  for (const s of [-1, 1]) {
    groundQuad(ctx, C, s * 9.16, GZ, s * 9.16, GZ - 5.5, lw);     // منطقة المرمى الصغيرة
    groundQuad(ctx, C, s * 20.16, GZ, s * 20.16, Math.max(zNear + 0.05, GZ - 16.5), lw); // منطقة الجزاء
  }
  groundQuad(ctx, C, -9.16 - lw / 2, GZ - 5.5, 9.16 + lw / 2, GZ - 5.5, lw);
  // نقطة الجزاء
  const s0 = proj(C, 0, 0, 0);
  if (s0.y < (opts.maxY || 1e9)) { ctx.beginPath(); ctx.ellipse(s0.x, s0.y, 0.13 * s0.k, 0.13 * s0.k * 0.32, 0, 0, Math.PI * 2); ctx.fill(); }
}

// القائمين والعارضة والشبكة
export function goalFrame(C) {
  const f = (X, Y, Z) => proj(C, X, Y, Z);
  const h = GW / 2;
  return {
    fl: f(-h, 0, GZ), fr: f(h, 0, GZ), tl: f(-h, GH, GZ), tr: f(h, GH, GZ),
    // الشبكة: السقف يرجع متر، وتنزل للأرض على عمق مترين
    btl: f(-h + 0.25, GH - 0.25, GZ + 1.1), btr: f(h - 0.25, GH - 0.25, GZ + 1.1),
    bbl: f(-h + 0.25, 0, GZ + 2.0), bbr: f(h - 0.25, 0, GZ + 2.0),
  };
}
export function drawNet(ctx, C, disp, alpha = 0.42) {
  const G = goalFrame(C);
  const L = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
  const line = pts => { ctx.beginPath(); pts.forEach((p, i) => { const [ox, oy] = disp ? disp(p.x, p.y) : [0, 0]; i ? ctx.lineTo(p.x + ox, p.y + oy) : ctx.moveTo(p.x + ox, p.y + oy); }); ctx.stroke(); };
  ctx.save();
  // عتمة داخل المرمى
  ctx.fillStyle = 'rgba(5,10,25,.26)';
  ctx.beginPath(); ctx.moveTo(G.tl.x, G.tl.y); ctx.lineTo(G.tr.x, G.tr.y); ctx.lineTo(G.fr.x, G.fr.y); ctx.lineTo(G.fl.x, G.fl.y); ctx.fill();
  ctx.strokeStyle = `rgba(235,240,255,${alpha})`; ctx.lineWidth = Math.max(1, C.F / 1200);
  const NX = 30, NY = 10;
  // الجدار الخلفي (من حافة السقف الخلفية للأرض)
  for (let i = 0; i <= NX; i++) { const u = i / NX, a = L(G.btl, G.btr, u), b = L(G.bbl, G.bbr, u); const pts = []; for (let j = 0; j <= NY; j++) pts.push(L(a, b, j / NY)); line(pts); }
  for (let j = 0; j <= NY; j++) { const v = j / NY, a = L(G.btl, G.bbl, v), b = L(G.btr, G.bbr, v); const pts = []; for (let i = 0; i <= NX; i++) pts.push(L(a, b, i / NX)); line(pts); }
  // السقف
  for (let i = 0; i <= NX; i++) { const u = i / NX; line([L(G.tl, G.tr, u), L(G.btl, G.btr, u)]); }
  for (let j = 1; j < 4; j++) { const v = j / 4; line([L(G.tl, G.btl, v), L(G.tr, G.btr, v)]); }
  // الجانبين
  for (const [ft, fb, bt, bb] of [[G.tl, G.fl, G.btl, G.bbl], [G.tr, G.fr, G.btr, G.bbr]]) {
    for (let j = 0; j <= NY; j++) { const v = j / NY; line([L(ft, fb, v), L(bt, bb, v)]); }
    for (let i = 1; i < 5; i++) { const u = i / 5; line([L(ft, bt, u), L(fb, bb, u)]); }
  }
  // حوامل الشبكة
  ctx.strokeStyle = 'rgba(200,205,215,.6)'; ctx.lineWidth = Math.max(1.5, C.F / 500);
  ctx.beginPath(); ctx.moveTo(G.tl.x, G.tl.y); ctx.lineTo(G.btl.x, G.btl.y); ctx.lineTo(G.bbl.x, G.bbl.y);
  ctx.moveTo(G.tr.x, G.tr.y); ctx.lineTo(G.btr.x, G.btr.y); ctx.lineTo(G.bbr.x, G.bbr.y);
  ctx.moveTo(G.btl.x, G.btl.y); ctx.lineTo(G.btr.x, G.btr.y); ctx.stroke();
  ctx.restore();
}
export function drawPosts(ctx, C, shadow = true) {
  const h = GW / 2, pw = 0.12;
  const a = proj(C, -h - pw, GH + pw, GZ), b = proj(C, -h, 0, GZ), c = proj(C, h, GH + pw, GZ), d = proj(C, h + pw, 0, GZ);
  const post = (x0, y0, x1, y1) => {
    const g = ctx.createLinearGradient(x0, 0, x1, 0);
    g.addColorStop(0, '#9aa3b5'); g.addColorStop(0.35, '#ffffff'); g.addColorStop(0.7, '#e8ebf2'); g.addColorStop(1, '#8c94a6');
    ctx.fillStyle = g; ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
  };
  ctx.save();
  if (shadow) { ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = 14; ctx.shadowOffsetY = 5; }
  post(a.x, a.y, b.x, b.y);
  post(c.x, c.y, d.x, d.y);
  const bar = proj(C, 0, GH, GZ);
  const g = ctx.createLinearGradient(0, a.y, 0, bar.y);
  g.addColorStop(0, '#ffffff'); g.addColorStop(0.6, '#e4e8f0'); g.addColorStop(1, '#9aa3b5');
  ctx.fillStyle = g; ctx.fillRect(a.x, a.y, d.x - a.x, bar.y - a.y);
  ctx.restore();
}
