**Live Demo:** https://hussa-almusayab.github.io/malath/
# ملاذ | Malath

**إسعاف رقمي للأسرة، وركن آمن للأطفال.** موقع (ثم تطبيق) بالعربية يقدّم:

1. **أحتاج مساعدة الآن:** خطوات هادئة ومرتبة (أول 5 دقائق، واليوم، وخلال أسبوع، وما لا تفعلينه) عند اختراق حساب أو احتيال مالي أو الضغط على رابط مشبوه.
2. **ركن الأطفال (8 إلى 12 سنة):** قصص قصيرة بخيارات مع «فانوس» لطيف يرافق الطفل، في موضوعات متنوعة: الأمان الرقمي، والقيم والأخلاق (الصدق والأمانة والإحسان والتثبّت)، والخصوصية والاستئذان، والوقت والصحة. ينطلق المشروع من قيم الإسلام، وتُعرض النصوص الشرعية **بعد توثيقها فقط**.

**الخصوصية:** لا حسابات، ولا تتبّع، ولا خادم. ملفات الأطفال (اسم الفانوس وفئة عمرية وتقدّم القصص) تبقى في متصفح الجهاز فقط، وتُدار من بوابة للأهل.

> مشروع توعوي لا يغني عن الجهات الرسمية، وليس استشارة قانونية أو مالية.

## English summary
A static, offline-capable (PWA) Arabic website: a calm step-by-step rescue guide for account takeovers, scams and suspicious links, plus a child-safe corner (ages 8–12) with branching stories, a friendly lantern mascot, and per-child profiles that live only in the device's browser. No accounts, no tracking, strict CSP, and every official reference / religious text is verified before it is shown.

## التشغيل محليًا
    python tools/build.py            # يتحقق من المحتوى ويبني مجلد site/
    cd site && python -m http.server 8000     # ثم افتحي http://localhost:8000

## الاختبارات
    pip install -r requirements-dev.txt
    pytest -q
    npm install && npm test          # اختبارات الواجهة (jsdom)

## الهيكل
    content/rescue/   مسارات النجدة (JSON)
    content/kids/     قصص الأطفال (JSON)
    core/             التحقق من بنية المحتوى
    web/              كود الموقع (HTML/CSS/JS بلا مكتبات) وصور الهوية
    brand/source/     ملفات الشعار والفانوس الأصلية (لا تُعدَّل)
    tools/            build.py وmake_assets.py وcheck_unverified.py
    site/             ناتج البناء (هو ما يُنشر)
    docs/             الخطة والخصوصية ودليل المحتوى والنشر

## أهم القواعد
- كل جهة أو رقم رسمي له `verified` و`verified_date` وإلا ظهر بتنبيه «تحقق من الموقع الرسمي».
- النصوص الشرعية تُعرض فقط إذا `verified: true`.
- قصص الأطفال تبقى «قيد المراجعة» حتى يراجعها مختص/ة.
- قبل أي نشر: `python tools/check_unverified.py`.

المؤلفة: Hussa Almusayab · الكود: MIT · الشعار والفانوس: حقوق محفوظة.
