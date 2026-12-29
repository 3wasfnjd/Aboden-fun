/** السائق: نفس الاختيار لكل السيارات. كل واحد في مجلد assets/man/اسمه (الجسم والراس مع بعض)، وصورته في shemagh/اسمه.webp. لإضافة واحد جديد: tools/man/build.py ثم سطر هنا */
export const DRIVERS: { id: string; title: string }[] = [{ id: 'white', title: 'أبيض ملثم' }, { id: 'navy', title: 'كحلي بعقال' }, { id: 'brown', title: 'بني ملثم' }];
const KEY = 'aboden.rally.shemagh', read = () => { try { const v = localStorage.getItem(KEY); return DRIVERS.some(d => d.id === v) ? v! : DRIVERS[0].id; } catch { return DRIVERS[0].id; } };
export const driver = { look: read() };
export function setDriver(id: string) { driver.look = id; try { localStorage.setItem(KEY, id); } catch { /* نافذة خاصة */ } }
/** صفحة السائق: القزاز نازل حتى يبان */
export const windows = { down: false };
export const headFolder = () => 'man/' + driver.look;
/** غير المختار: ما ينزل إلا لو اختاره */
export const otherHead = (path: string) => path.startsWith('man/') && !path.startsWith(headFolder() + '/');
