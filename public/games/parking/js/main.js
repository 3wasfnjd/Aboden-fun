import { startTv } from './tv.js?v=2';
import { startPhone } from './phone.js?v=2';
import { unlock } from './audio.js?v=2';
import { startSolo } from './solo.js?v=2';

const qs = new URLSearchParams(location.search);
const home = document.getElementById('home');
if (qs.has('room') || qs.has('play')) { home.classList.add('hidden'); startPhone(); }
else if (qs.has('tv')) { home.classList.add('hidden'); startTv(); }
else if (qs.has('solo')) { home.classList.add('hidden'); startSolo(); }
else {
  document.getElementById('btnTv').onclick = () => { unlock(); home.classList.add('hidden'); startTv(); };
  document.getElementById('btnPhone').onclick = () => { home.classList.add('hidden'); startPhone(); };
  document.getElementById('btnSolo').onclick = () => { unlock(); home.classList.add('hidden'); startSolo(); };
}
