# تطعيس الشاص (نسخة الجوال)

مصدر `public/games/rally`. مبنية على Trollvei 84 من @matthewabides: الكود MIT، والأصول CC BY 4.0 (انظر [CREDITS.txt](CREDITS.txt)، فيه حقوق كل الموديلات والأصوات).

- `src/mobile`: الواجهة العربية وأزرار اللمس والإعدادات.
- `tools/shrink_textures.py` و`tools/shrink_packs.mjs`: تصغير أصول المستودع الأصلي (`public/assets`).
- البناء: `npm ci`، ضع الأصول المصغّرة في `public/assets`، ثم `npx vite build && node tools/manifest.mjs dist/assets`، وانسخ `dist` إلى `public/games/rally`.
- `src/vehicle.ts`: السيارة ومقاساتها (الشاص فقط). لإضافة سيارة: عرّفها هنا وضع ملفاتها في `public/assets/<مجلدها>`.
- `tools/shas`: تحويل موديل GLB إلى صيغة اللعبة (تخفيف المثلثات، خرائط الإضاءة، ثم `squeeze.mjs`). موديل الشاص من DR1KING100K، ‏CC BY 4.0.
- `src/map.ts`: الخرائط (نفود، خط سريع، غابة). الرمال محسوبة بالكود في `src/world/desert.ts`، ورسمها في `src/render/desert.ts`.
- `src/game/traffic.ts`: سيارات الخط السريع.
- `src/paint.ts`: ألوان الشاص والاستكرات والكتابة الخلفية. الشكل الأساسي: بيج مع `factory`.
- `tools/shas/driver.py`: رأس السائق بالشماغ. `tools/desert`: الخيمة والسيارات والشجيرات وتموج الرمل.
- الفحص بدون شاشة: `node --experimental-transform-types test/maps.ts highway` أو `nafud`.
- العالم المفتوح: `src/world/world.ts` (الطرق والأرض)، `src/render/world_view.ts` (الأشجار والكوبري)، `src/game/challenges.ts` (التحديات). الافتراضي `?map=world`.
- السيارات: المقاسات والقوة في `src/vehicle.ts`، والتحويل من GLB في `tools/cars/build.py` مع وصف المواد في `tools/cars/cars.py`، ثم `squeeze.mjs`.
- الفحص: `test/open.ts` جولة كاملة، و`test/steer.ts` ثبات الاتجاه والدرفت لكل سيارة.
- تبديل السيارة بدون تحميل: `useVehicle` في `src/vehicle.ts` يبدل الأرقام، و`App.change` يحمّل الموديل ويركبه. مقاسات السيارة في الشيدر داخل `F.dim`.
- التفحيط: `stunt` و`slip` في `src/physics/driver.ts`، والدفع واللف في `src/physics/car.ts`، والنقاط في `src/game/drift.ts`. الفحص `test/tafheet.ts`.
- العالم خريطة واحدة (`world`) وفيها ساحة التفحيط (`yard`). ملفات الغابة القديمة (stage, sky, veg, rain) لا تُنشر.
- الإعادة بلقطات مرحلة الغابة الأصلية: `Director.planFree`. الخريطة الصغيرة: `src/mobile/minimap.ts`.
- الدوريات: `src/game/police.ts` (المراقبة، المطاردة، المسك والهروب)، والصفارة في `src/audio/siren.ts`. الفحص: `test/police.ts`.
- محطة البنزين: الأرض والمسارات في `src/world/world.ts` (`stop` و`in` و`out`)، والمباني في `signs_mesh.ts`، والظل في `src/render/station.ts`. الفحص: `test/stop.ts`.
- الشماغ: القائمة في `src/driver_look.ts`، وكل واحد في `assets/man/رقمه` وصورته في `public/shemagh`. لإضافة واحد: `tools/man/shemagh.py` ثم سطر في القائمة.
- اللوحات: `src/render/plate.ts`، ومكانها لكل سيارة `plate` في `src/vehicle.ts`. ثوب السائق ويديه: `tools/man/body.py`.
- الحوادث: `src/damage/model.ts` يحسب الضربات، و`src/render/crumple.ts` يحولها لشبكة انبعاج يقرؤها شيدر السيارة. سيارات الخط والدوريات: `crushed` في `desert.wgsl`. التأثير على القيادة: `limp` في `src/game/game.ts`.
- القيادة: `src/physics/law.ts` (نفسه لسيارتك وللدوريات). القانون مأخوذ من `stepCar` في مستودع كساب (سرعة لف من الدركسون، وانزلاق يتلاشى بمعدل ثابت)، والتفحيط من هجولة. النوابض وتضاريس الأرض من المحرك الأصلي.
- عرض الطرق: الخط السريع في `src/map.ts` (`LANES` و`OURS`)، والفرعية لكل نقطة في `Way.ww`.
