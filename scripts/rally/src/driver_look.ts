/** شماغ السائق: نفس الاختيار لكل السيارات. كل واحد في مجلد assets/man/رقمه، وصورته في shemagh/رقمه.webp. لإضافة واحد جديد: tools/man/shemagh.py ثم سطر هنا */
export const DRIVERS: { id: string; title: string }[] = [{ id: '2', title: 'ملثم' }, { id: '5', title: 'بعقال' }, { id: '1', title: 'مرمي' }, { id: '3', title: 'مقصب' }, { id: '4', title: 'ملفوف' }, { id: '6', title: 'عصابة' }];
const KEY = 'aboden.rally.shemagh', read = () => { try { const v = localStorage.getItem(KEY); return DRIVERS.some(d => d.id === v) ? v! : DRIVERS[0].id; } catch { return DRIVERS[0].id; } };
export const driver = { look: read() };
export function setDriver(id: string) { driver.look = id; try { localStorage.setItem(KEY, id); } catch { /* نافذة خاصة */ } }
/** صفحة الشماغ: القزاز نازل حتى يبان القماش بلونه */
export const windows = { down: false };
export const headFolder = () => 'man/' + driver.look;
/** شماغ غير المختار: ما ينزل إلا لو اختاره */
export const otherHead = (path: string) => path.startsWith('man/') && !path.startsWith(headFolder() + '/');
