# قائمة التحقق / Verification checklist

## قبل الرفع (Backup)
- [ ] انسخ نسخة احتياطية من config.js و demo.html و assets/js/{app,agent,i18n}.js الحالية.
- [ ] ارفع الملفات بنفس المسارات، وملف جديد: assets/css/demo-presets.css

## الفحص
1. [ ] افتح demo.html وتأكد من عدم وجود أخطاء في Console (F12).
2. [ ] جرّب الروابط: demo.html?preset=education ، ?preset=fitness ، ?preset=branches ، ?preset=general ، وقيمة خاطئة ?preset=x (ترجع إلى general).
3. [ ] بدّل ع / EN في كل سيناريو: الاتجاه (RTL/LTR) يتغير ويعاد بدء المحادثة بلغة صحيحة.
4. [ ] "شاهد المحاكاة دون إرسال": لا طلب في تبويب Network ولا سطر جديد في Google Sheets.
5. [ ] "أرسل طلبًا فعليًا": سطر جديد في Sheets، إشعار تيليجرام/بريد، وعمود notes يبدأ بـ [Sandbox:...]. إن لم يظهر عمود preset فهذا طبيعي (المعلومة محفوظة داخل notes).
6. [ ] رابط مخصص: demo.html?preset=education&biz=اسم النشاط&utm_source=google&utm_campaign=test
7. [ ] pricing.html: يظهر بانر "برنامج العملاء المؤسسين" فوق الباقات؛ وتأكد أن pricing.html و index.html لا يحتويان نصوص "50%" أو "بدل $149" القديمة (ملفاتك الثابتة، لم أرها).
8. [ ] تأكد من عدم تغيّر الأيقونات في services.html و about.html و pricing.html.
