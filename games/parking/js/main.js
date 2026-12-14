// «زحمة الألعاب» — لعبة جوال
import { startSolo } from './solo.js?v=4';
const sp = document.getElementById('splash');
startSolo();
setTimeout(() => { sp.classList.add('out'); setTimeout(() => sp.remove(), 900); }, 2200);
