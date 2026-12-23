# رالي الغابة (نسخة الجوال)

مصدر `public/games/rally`. مبنية على Trollvei 84 من @matthewabides: الكود MIT، والأصول CC BY 4.0 (انظر `public/licences.txt`).

- `src/mobile`: الواجهة العربية وأزرار اللمس والإعدادات.
- `tools/shrink_textures.py` و`tools/shrink_packs.mjs`: تصغير أصول المستودع الأصلي (`public/assets`).
- البناء: `npm ci`، ضع الأصول المصغّرة في `public/assets`، ثم `npx vite build && node tools/manifest.mjs dist/assets`، وانسخ `dist` إلى `public/games/rally`.
