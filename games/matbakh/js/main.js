import { startTv } from './tv.js?v=2';
import { startPhone } from './phone.js?v=3';
import { unlock } from './audio.js?v=2';

const qs = new URLSearchParams(location.search);
const home = document.getElementById('home');

if (qs.has('room') || qs.has('play')) {
  home.classList.add('hidden');
  startPhone();
} else if (qs.has('tv')) {
  home.classList.add('hidden');
  startTv();
} else {
  document.getElementById('btnTv').onclick = () => { unlock(); home.classList.add('hidden'); startTv(); };
  document.getElementById('btnPhone').onclick = () => { home.classList.add('hidden'); startPhone(); };
}
