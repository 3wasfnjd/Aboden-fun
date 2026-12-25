/** لوحات الخط السريع، مرسومة بخط اللعبة: أخضر للاتجاهات، وأحمر للسرعة، ومثلث الجمال */
const F = "'Changa', sans-serif";
export function drawSigns(): HTMLCanvasElement {
  const e = document.createElement('canvas'); e.width = e.height = 1024; const c = e.getContext('2d')!; c.fillStyle = '#777'; c.fillRect(0, 0, 1024, 1024); c.textBaseline = 'middle';
  const round = (x: number, y: number, w: number, h: number, r: number) => { c.beginPath(); c.roundRect(x, y, w, h, r); };
  const road = (y: number, rows: [string, string, string][], end = false) => {
    c.fillStyle = end ? '#0b3f86' : '#0a5a36'; c.fillRect(0, y, 1024, 256); c.strokeStyle = '#f4f4ee'; c.lineWidth = 7; round(12, y + 12, 1000, 232, 26); c.stroke(); c.fillStyle = '#f7f7f2'; const h = 212 / rows.length; rows.forEach(([ar, en, km], k) => { const m = y + 24 + h * (k + .5); c.direction = 'rtl'; c.textAlign = 'right'; c.font = `700 ${rows.length > 1 ? 74 : 96}px ${F}`; c.fillText(ar, 975, m + 2); c.direction = 'ltr'; c.textAlign = 'center'; c.font = `600 ${rows.length > 1 ? 44 : 56}px ${F}`; c.fillText(en, 440, m + 2); c.textAlign = 'left'; c.font = `700 ${rows.length > 1 ? 78 : 96}px ${F}`; c.fillText(km, 48, m + 2); }); };
  road(0, [['الرياض', 'Riyadh', '184'], ['القصيم', 'Qassim', '212']]); road(256, [['المجمعة', 'Majmaah', '36'], ['الزلفي', 'Zulfi', '78']]); road(512, [['محطة', 'Rest area', '300']], true);
  // السرعة
  c.fillStyle = '#ddd'; c.fillRect(0, 768, 256, 256); c.fillStyle = '#c01420'; c.beginPath(); c.arc(128, 896, 124, 0, 7); c.fill(); c.fillStyle = '#f6f5ef'; c.beginPath(); c.arc(128, 896, 96, 0, 7); c.fill(); c.fillStyle = '#111'; c.textAlign = 'center'; c.direction = 'ltr'; c.font = `800 100px ${F}`; c.fillText('120', 128, 902);
  // انتبه جمال: مثلث وتحته كلمة
  c.save(); c.translate(256, 768); c.fillStyle = '#f0ede2'; c.fillRect(0, 0, 256, 256); c.lineJoin = 'round'; c.strokeStyle = '#c01420'; c.lineWidth = 20; c.beginPath(); c.moveTo(128, 20); c.lineTo(238, 188); c.lineTo(18, 188); c.closePath(); c.stroke(); c.fillStyle = '#111'; camel(c, 128, 160, .82); c.font = `800 52px ${F}`; c.fillText('جمال', 128, 226); c.restore();
  // منعطف
  c.fillStyle = '#f2b51d'; c.fillRect(512, 768, 256, 256); c.strokeStyle = '#111'; c.lineWidth = 34; c.lineJoin = 'miter'; c.beginPath(); c.moveTo(600, 800); c.lineTo(690, 896); c.lineTo(600, 992); c.stroke(); return e;
}
/** ظل جمل واقف؛ القدمان على (x, y) */
function camel(c: CanvasRenderingContext2D, x: number, y: number, k: number) {
  c.save(); c.translate(x, y); c.scale(k, k); c.beginPath(); c.moveTo(-42, 0); c.lineTo(-40, -34); c.quadraticCurveTo(-46, -50, -36, -60); c.quadraticCurveTo(-22, -66, -14, -76); c.quadraticCurveTo(-4, -92, 8, -74); c.quadraticCurveTo(16, -62, 28, -58); c.quadraticCurveTo(40, -58, 42, -74); c.quadraticCurveTo(43, -88, 50, -92); c.quadraticCurveTo(62, -94, 68, -85); c.lineTo(66, -80); c.lineTo(54, -80); c.quadraticCurveTo(54, -58, 46, -46); c.quadraticCurveTo(38, -36, 31, -34); c.lineTo(32, 0); c.lineTo(26, 0); c.lineTo(23, -32); c.lineTo(19, -30); c.lineTo(20, 0); c.lineTo(14, 0); c.lineTo(11, -31); c.quadraticCurveTo(-8, -25, -24, -31); c.lineTo(-25, 0); c.lineTo(-31, 0); c.lineTo(-31, -28); c.lineTo(-36, 0); c.closePath(); c.fill(); c.restore();
}
