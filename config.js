/* ============================================================
   مسار الأعمال الذكي — Masar Business Systems
   ملف الإعدادات المركزي | Central configuration file
   عدّل هذا الملف فقط لتغيير الهوية، وسائل التواصل، الربط، والباقات.
   Edit THIS file only to change brand details, contact channels,
   the backend endpoint, and package content.
   ============================================================ */

window.MASAR_CONFIG = {
  brand: {
    nameAr: "مسار الأعمال الذكي",
    nameEn: "Masar Business Systems",
    shortNameAr: "مسار",
    shortNameEn: "Masar"
  },

  contact: {
    /* رقم واتساب بالصيغة الدولية بدون + أو مسافات */
    whatsappNumber: "201111383748",
    phoneDisplay: "+20 111 138 3748",
    email: "masar@code4zone.com",
    locationAr: "لجميع أنحاء العالم عن بُعد",
    locationEn: "Worldwide remotely",
    hoursAr: "الأحد – الخميس، 9:00 ص – 6:00 م",
    hoursEn: "Sunday – Thursday, 9:00 AM – 6:00 PM"
  },

  social: {
    /* اترك الحقل فارغًا لإخفاء الرابط من التذييل. Leave empty to hide a link. */
    instagram: "",
    linkedin: "",
    x: ""
  },

  api: {
    /* رابط نشر Google Apps Script بصيغة /exec.
       انسخه من: Extensions ← Apps Script ← Deploy ← New deployment ← Web app.
       اتركه فارغًا لتشغيل الموقع في «الوضع التجريبي»: تُحفظ الطلبات محليًا
       في متصفح الزائر وتُفتح رسالة واتساب جاهزة، دون تسجيل في Google Sheets.
       Paste your Apps Script Web App URL ending in /exec here.
       Leave empty to run in demo mode (browser-only, no Google Sheets). */
    endpoint: "https://script.google.com/macros/s/AKfycbyj4iTmVka32GUp-LtIsbWYYAAb-Q5T-jDwaCAelfD_Rhe0Kr3kRlSTNqbKqyg_sBR9Vw/exec",
    timeoutMs: 25000,
    /* اختياري: إن وضعت API_TOKEN في Apps Script ضع نفس القيمة هنا.
       Optional shared token. Note: a static site cannot keep secrets private. */
    token: ""
  },

  demo: {
    agentNameAr: "وكيل مسار",
    agentNameEn: "Masar Agent"
  },

  /* برنامج العملاء المؤسسين: نفس الأسعار المعلنة بلا خصومات وهمية.
     غيّر slotsTaken يدويًا كلما قبلت مشروعًا حتى يبقى العدّاد صادقًا.
     Founding-clients programme: same published prices, no fake discounts.
     Update slotsTaken by hand whenever you accept a project so the counter stays honest. */
  offer: {
    enabled: true,
    slotsTotal: 3,
    slotsTaken: 0,
    bonusSupportDays: 14
  },

  currency: "USD",

  /* نصوص الباقات — تظهر تلقائيًا في الرئيسية وصفحة الأسعار وطلب العرض. */
  packages: [
    {
      id: "launch",
      price: 79,
      priceFrom: false,
      featured: false,
      name: { ar: "باقة الانطلاقة", en: "Launch" },
      tagline: {
        ar: "ابدأ بحضور رقمي يليق بخدمتك.",
        en: "Start with a digital presence that fits your service."
      },
      bestFor: {
        ar: "للمشاريع الجديدة والمستقلين",
        en: "New projects and independent professionals"
      },
      duration: { ar: "4–6 أيام عمل", en: "4–6 business days" },
      features: {
        ar: [
          "صفحة هبوط ثنائية اللغة (عربي / إنجليزي)",
          "حتى 5 أقسام مصممة خصيصًا لخدمتك",
          "زر واتساب مباشر ونموذج تواصل ذكي",
          "إشعار بالبريد الإلكتروني عند وصول طلب",
          "ربط النطاق والنشر على Cloudflare Pages",
          "جولة تعديل واحدة داخل النطاق",
          "دعم فني لمدة 7 أيام بعد الإطلاق"
        ],
        en: [
          "Bilingual landing page (Arabic / English)",
          "Up to 5 sections tailored to your service",
          "Direct WhatsApp button and smart contact form",
          "Email alert when a new request arrives",
          "Domain connection and Cloudflare Pages deployment",
          "One revision round within scope",
          "7 days of post-launch support"
        ]
      }
    },
    {
      id: "growth",
      price: 179,
      priceFrom: false,
      featured: true,
      name: { ar: "باقة النمو", en: "Growth" },
      tagline: {
        ar: "حوّل كل زيارة إلى طلب منظم.",
        en: "Turn every visit into an organised request."
      },
      bestFor: {
        ar: "للمراكز التعليمية ومقدمي الخدمات",
        en: "Education centres and service providers"
      },
      duration: { ar: "7–10 أيام عمل", en: "7–10 business days" },
      features: {
        ar: [
          "كل ما تشمله باقة الانطلاقة",
          "وكيل استقبال وتسجيل ذكي بالعربية والإنجليزية",
          "قاعدة بيانات Google Sheets منظمة تلقائيًا",
          "إشعارات فورية عبر البريد وتيليجرام",
          "رسالة واتساب جاهزة للإرسال بضغطة واحدة",
          "ملخص طلب فوري ورقم مرجع لكل طلب",
          "جولتا تعديل داخل النطاق",
          "دعم فني لمدة 14 يومًا بعد الإطلاق"
        ],
        en: [
          "Everything in the Launch package",
          "Bilingual smart intake and registration agent",
          "Automatically organised Google Sheets database",
          "Instant alerts by email and Telegram",
          "Ready-to-send WhatsApp message in one click",
          "Instant request summary and reference number",
          "Two revision rounds within scope",
          "14 days of post-launch support"
        ]
      }
    },
    {
      id: "integrated",
      price: 349,
      priceFrom: true,
      featured: false,
      name: { ar: "الباقة المتكاملة", en: "Integrated" },
      tagline: {
        ar: "نظام مخصص بالكامل لطريقة عملك.",
        en: "A system built around how you work."
      },
      bestFor: {
        ar: "للمؤسسات والمشاريع متعددة الخدمات",
        en: "Institutions and multi-service businesses"
      },
      duration: { ar: "2–4 أسابيع", en: "2–4 weeks" },
      features: {
        ar: [
          "موقع متعدد الصفحات أو بوابة أعمال مخصصة",
          "أكثر من وكيل استقبال أو مسار تسجيل",
          "هيكلة بيانات متقدمة ولوحة متابعة",
          "ربط برمجي مخصص (دفع، تقويم، أو أنظمة أخرى)",
          "تدريب فريقك وتوثيق كامل للإدارة",
          "جولتا تعديل + اختبار قبول شامل",
          "دعم فني لمدة 30 يومًا بعد الإطلاق",
          "خطة تطوير مرحلية بعد الإطلاق"
        ],
        en: [
          "Multi-page website or custom business portal",
          "More than one intake agent or registration track",
          "Advanced data structure and tracking dashboard",
          "Custom integrations (payments, calendars or other tools)",
          "Team training and complete admin documentation",
          "Two revision rounds + full acceptance testing",
          "30 days of post-launch support",
          "A phased roadmap after launch"
        ]
      }
    }
  ]
};