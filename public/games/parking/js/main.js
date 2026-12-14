const qs = new URLSearchParams(location.search);
const home = document.getElementById('home');
const tv = () => import('./tv.js?v=3').then(m => m.startTv());
const phone = () => import('./phone.js?v=3').then(m => m.startPhone());
const solo = () => import('./solo.js?v=3').then(m => m.startSolo());
const unlock = () => import('./audio.js?v=3').then(m => m.unlock());
if (qs.has('room') || qs.has('play')) { home.classList.add('hidden'); phone(); }
else if (qs.has('tv')) { home.classList.add('hidden'); tv(); }
else if (qs.has('solo')) { home.classList.add('hidden'); solo(); }
else {
  document.getElementById('btnTv').onclick = () => { unlock(); home.classList.add('hidden'); tv(); };
  document.getElementById('btnPhone').onclick = () => { home.classList.add('hidden'); phone(); };
  document.getElementById('btnSolo').onclick = () => { unlock(); home.classList.add('hidden'); solo(); };
}
