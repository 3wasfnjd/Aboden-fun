/** لوحات الخط السريع، مرسومة بخط اللعبة: أخضر للاتجاهات، وأحمر للسرعة، ومثلث الجمال */
const F = "'Changa', sans-serif";
export function drawSigns(): HTMLCanvasElement {
  const e = document.createElement('canvas'); e.width = 1024; e.height = 2048; const c = e.getContext('2d')!; c.fillStyle = '#777'; c.fillRect(0, 0, 1024, 1024); c.textBaseline = 'middle';
  const round = (x: number, y: number, w: number, h: number, r: number) => { c.beginPath(); c.roundRect(x, y, w, h, r); };
  const road = (y: number, rows: [string, string, string][], end = false) => {
    c.fillStyle = end ? '#0b3f86' : '#0a5a36'; c.fillRect(0, y, 1024, 256); c.strokeStyle = '#f4f4ee'; c.lineWidth = 7; round(12, y + 12, 1000, 232, 26); c.stroke(); c.fillStyle = '#f7f7f2'; const h = 212 / rows.length; rows.forEach(([ar, en, km], k) => { const m = y + 24 + h * (k + .5); c.direction = 'rtl'; c.textAlign = 'right'; c.font = `700 ${rows.length > 1 ? 74 : 96}px ${F}`; c.fillText(ar, 975, m + 2); c.direction = 'ltr'; c.textAlign = 'center'; c.font = `600 ${rows.length > 1 ? 44 : 56}px ${F}`; c.fillText(en, 440, m + 2); c.textAlign = 'left'; c.font = `700 ${rows.length > 1 ? 78 : 96}px ${F}`; c.fillText(km, 48, m + 2); }); };
  road(0, [['الرياض', 'Riyadh', '184'], ['القصيم', 'Qassim', '212']]); road(256, [['المجمعة', 'Majmaah', '36'], ['الزلفي', 'Zulfi', '78']]); road(512, [['محطة', 'Rest area', '300']], true);
  // السرعة
  c.fillStyle = '#ddd'; c.fillRect(0, 768, 256, 256); c.fillStyle = '#c01420'; c.beginPath(); c.arc(128, 896, 124, 0, 7); c.fill(); c.fillStyle = '#f6f5ef'; c.beginPath(); c.arc(128, 896, 96, 0, 7); c.fill(); c.fillStyle = '#111'; c.textAlign = 'center'; c.direction = 'ltr'; c.font = `800 100px ${F}`; c.fillText('120', 128, 902);
  // انتبه جمال: مثلث وتحته كلمة
  c.save(); c.translate(256, 768); c.fillStyle = '#f0ede2'; c.fillRect(0, 0, 256, 256); c.lineJoin = 'round'; c.strokeStyle = '#c01420'; c.lineWidth = 20; c.beginPath(); c.moveTo(128, 20); c.lineTo(238, 188); c.lineTo(18, 188); c.closePath(); c.stroke(); c.fillStyle = '#111'; camel(c, 128, 160, .82); c.font = `800 52px ${F}`; c.fillText('جمال', 128, 226); c.restore();
  // منعطف
  c.fillStyle = '#f2b51d'; c.fillRect(512, 768, 256, 256); c.strokeStyle = '#111'; c.lineWidth = 34; c.lineJoin = 'miter'; c.beginPath(); c.moveTo(600, 800); c.lineTo(690, 896); c.lineTo(600, 992); c.stroke();
  // باب الدورية
  c.fillStyle = '#eceae4'; c.fillRect(768, 768, 256, 128); c.fillStyle = '#0c2c74'; c.textAlign = 'center'; c.direction = 'rtl'; c.font = `800 104px ${F}`; c.fillText('دورية', 896, 834);
  // ---- العالم المفتوح: المخرج، الطريق الزراعي، ونهاية الطريق
  const plate = (x: number, y: number, w: number, h: number, bg: string, r = 24) => { c.fillStyle = bg; c.fillRect(x, y, w, h); c.strokeStyle = '#f4f4ee'; c.lineWidth = 7; round(x + 11, y + 11, w - 22, h - 22, r); c.stroke(); c.fillStyle = '#f7f7f2'; }, text = (t: string, x: number, y: number, px: number, align: CanvasTextAlign = 'center', weight = 700) => { c.textAlign = align; c.direction = /[؀-ۿ]/.test(t) ? 'rtl' : 'ltr'; c.font = `${weight} ${px}px ${F}`; c.fillText(t, x, y); }, arrow = (x: number, y: number, a: number, k = 1) => { c.save(); c.translate(x, y); c.rotate(a); c.scale(k, k); c.lineWidth = 17; c.lineCap = 'butt'; c.strokeStyle = '#f7f7f2'; c.beginPath(); c.moveTo(0, 46); c.lineTo(0, -40); c.moveTo(-32, -8); c.lineTo(0, -44); c.lineTo(32, -8); c.stroke(); c.restore(); };
  plate(0, 1024, 768, 256, '#0a5a36'); text('النفود', 725, 1096, 82, 'right'); text('المزارع', 725, 1196, 82, 'right'); text('Nafud', 385, 1098, 48); text('Farms', 385, 1198, 48); text('900 م', 150, 1148, 76);
  plate(0, 1280, 768, 256, '#0a5a36'); text('النفود', 725, 1352, 82, 'right'); text('المزارع', 725, 1452, 82, 'right'); text('Exit 12', 385, 1402, 60); arrow(120, 1408, .7, 1.7);
  plate(0, 1536, 512, 256, '#0a5a36'); text('مخرج', 330, 1622, 96); text('12  Exit', 330, 1722, 64); arrow(100, 1664, .7, 1.6);
  plate(512, 1536, 512, 256, '#6b4423'); text('الطريق الزراعي', 768, 1626, 72); text('Farm Road', 768, 1722, 54);
  plate(0, 1792, 384, 256, '#8f1318', 18); text('نهاية الطريق', 192, 1850, 56); text('ROADWAY END', 192, 1914, 38); text('300 M', 95, 1986, 36); text('٣٠٠ متر', 280, 1984, 42);
  c.fillStyle = '#ddd'; c.fillRect(384, 1792, 256, 256); c.fillStyle = '#c01420'; c.beginPath(); c.arc(512, 1920, 124, 0, 7); c.fill(); c.fillStyle = '#f6f5ef'; c.beginPath(); c.arc(512, 1920, 96, 0, 7); c.fill(); c.fillStyle = '#111'; text('80', 512, 1926, 112, 'center', 800); plate(640, 1792, 384, 256, '#17181a', 18); text('ساحة', 832, 1868, 76, 'center', 800); c.fillStyle = '#f4c02c'; text('التفحيط', 832, 1964, 84, 'center', 800); return e;
}
/** ظل جمل واقف؛ القدمان على (x, y) */
function camel(c: CanvasRenderingContext2D, x: number, y: number, k: number) {
  c.save(); c.translate(x, y); c.scale(k, k); c.beginPath(); c.moveTo(-42, 0); c.lineTo(-40, -34); c.quadraticCurveTo(-46, -50, -36, -60); c.quadraticCurveTo(-22, -66, -14, -76); c.quadraticCurveTo(-4, -92, 8, -74); c.quadraticCurveTo(16, -62, 28, -58); c.quadraticCurveTo(40, -58, 42, -74); c.quadraticCurveTo(43, -88, 50, -92); c.quadraticCurveTo(62, -94, 68, -85); c.lineTo(66, -80); c.lineTo(54, -80); c.quadraticCurveTo(54, -58, 46, -46); c.quadraticCurveTo(38, -36, 31, -34); c.lineTo(32, 0); c.lineTo(26, 0); c.lineTo(23, -32); c.lineTo(19, -30); c.lineTo(20, 0); c.lineTo(14, 0); c.lineTo(11, -31); c.quadraticCurveTo(-8, -25, -24, -31); c.lineTo(-25, 0); c.lineTo(-31, 0); c.lineTo(-31, -28); c.lineTo(-36, 0); c.closePath(); c.fill(); c.restore();
}
