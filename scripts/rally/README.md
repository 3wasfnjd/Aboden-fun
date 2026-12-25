# تطعيس الشاص (نسخة الجوال)

مصدر `public/games/rally`. مبنية على Trollvei 84 من @matthewabides: الكود MIT، والأصول CC BY 4.0 (انظر `public/licences.txt`).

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
