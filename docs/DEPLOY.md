# النشر

الموقع **ملفات ثابتة** (مجلد `site/`)، فلا يحتاج خادمًا.

## GitHub Pages (الأسهل)
1. أنشئي مستودعًا باسم `malath` وارفعي المشروع (مع مجلد `site/`).
2. من **Settings ← Pages ← Source** اختاري **GitHub Actions**.
3. عند كل دفع إلى `main` يُنشر الموقع تلقائيًا (ملف `.github/workflows/pages.yml`).
4. عدّلي `ISSUES_URL` في `config.py` إلى رابط مستودعك ثم `python tools/build.py`.

## Cloudflare Pages أو Netlify (أمان أقوى)
ارفعي مجلد `site/` كما هو. الملف `_headers` يضبط سياسة الأمان (CSP) و`nosniff` و`no-referrer` وغيرها، وهي لا تعمل على GitHub Pages، لذا يبقى الاعتماد على وسم CSP داخل الصفحة هناك.

## قبل النشر العام (قائمة)
- [ ] `python tools/check_unverified.py` لا يعرض شيئًا (مراجع ونصوص موثّقة).
- [ ] قصص الأطفال `reviewed: true` بعد مراجعة مختصة.
- [ ] سياسة الخصوصية روجعت قانونيًا.
- [ ] جُرّب الموقع على جوال حقيقي (أندرويد وآيفون) وبدون إنترنت.
- [ ] صورة معاينة المشاركة: ضعي رابطًا مطلقًا بعد معرفة العنوان (`og:image`) باستخدام `brand/social-preview.png`.
