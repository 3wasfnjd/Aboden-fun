import { startTv } from './tv.js?h=6';
import { startPhone } from './phone.js?h=6';
import { unlock } from './audio.js?v=2';

const qs = new URLSearchParams(location.search);
const home = document.getElementById('home');
// «العب بجوالك بس»: الشاشة ويد التحكم على نفس الجوال
const solo = qs.has('solo');
if (solo) import('../../shared/playhere.js?v=5').then(m => m.soloLayout());
if (qs.has('solotv')) import('../../shared/playhere.js?v=5').then(m => m.soloTv());

if (solo) home.classList.add('hidden');
else if (qs.has('room') || qs.has('play')) {
  home.classList.add('hidden');
  startPhone();
} else if (qs.has('tv')) {
  home.classList.add('hidden');
  startTv();
} else {
  document.getElementById('btnTv').onclick = () => { unlock(); home.classList.add('hidden'); startTv(); };
  document.getElementById('btnPhone').onclick = () => { home.classList.add('hidden'); startPhone(); };
  const bp = document.getElementById('btnPhone'), bs = bp.cloneNode(true);
  bs.id = 'btnSolo'; bs.textContent = '🎮 العب هنا';
  bs.onclick = () => { location.href = location.pathname + '?solo=1' + (qs.has('local') ? '&local=1' : ''); };
  bp.after(bs);
}
