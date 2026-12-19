/**
 * ============================================================
 * مسار الأعمال الذكي — نظام التسجيل والإشعارات
 * Masar Business Systems — Intake & Alerts Backend
 * Google Apps Script Web App + Google Sheets + Email + Telegram
 * ============================================================
 */

/* ============================================================
   1) الإعدادات — عدّل هذه القيم فقط
   ============================================================ */
var CONFIG = {
  /**
   * معرف جدول Google Sheets (الجزء بين /d/ و /edit في رابط الجدول).
   * تأكد أنه مطابق لرابط جدولك بالضبط.
   */
  SHEET_ID: "1KjjEBnIKSlTs9ps8drRXtVA44RvTTGi_zljwjX9rCG8",

  SHEET_NAME: "Leads",

  /** بريد الإدارة لاستقبال الإشعارات. يمكن وضع أكثر من بريد مفصول بفاصلة. */
  NOTIFY_EMAILS: ["e.m.elhawary@gmail.com"],

  /** اسم المرسل في رسائل البريد. */
  SENDER_NAME: "Masar Business Systems",

  /** توكن بوت تيليجرام من @BotFather. اتركه فارغًا لتعطيل إشعارات تيليجرام. */
  TELEGRAM_BOT_TOKEN: "9299395939:AAGFnbdkRUC98l7-nVCxD78kh-PLNTBtPiQ",

  /** معرف المحادثة أو القناة (Chat ID). */
  TELEGRAM_CHAT_ID: "361373919",

  /** رقم واتساب الإدارة بصيغة دولية بدون + أو مسافات. */
  WHATSAPP_BUSINESS_NUMBER: "201111383748",

  /** اختياري: إن وضعت قيمة هنا، ضع نفس القيمة في config.js ضمن api.token. */
  API_TOKEN: "",

  /** المنطقة الزمنية. */
  TIMEZONE: "Africa/Cairo",

  /** أقصى طول للملاحظات (حرفًا). */
  MAX_NOTES_LENGTH: 1500,

  /** أدنى فارق بالثواني بين طلبين من نفس الرقم. */
  RATE_LIMIT_SECONDS: 10,

  ALLOWED_REQUEST_TYPES: ["training", "service", "other", "contact", "package", "demo"]
};

/* ============================================================
   2) الثوابت الداخلية
   ============================================================ */
var HEADERS = [
  "Reference",                 // A
  "Timestamp",                 // B
  "Status",                    // C
  "Language",                  // D
  "Request Type",              // E
  "Program Key",               // F
  "Program / Service",         // G
  "Full Name",                 // H
  "Phone / WhatsApp",          // I
  "Email",                     // J
  "Notes",                     // K
  "Consent",                   // L
  "Source",                    // M
  "Page URL",                  // N
  "WhatsApp Alert (Admin)",    // O
  "WhatsApp Reply (Customer)", // P
  "Email Alert",               // Q
  "Telegram Alert",            // R
  "Request ID",                // S
  "Submitted At (ISO)"         // T
];

var COL = {
  REF: 1, TIMESTAMP: 2, STATUS: 3, LANG: 4, TYPE: 5, PROGRAM_KEY: 6, PROGRAM: 7,
  NAME: 8, PHONE: 9, EMAIL: 10, NOTES: 11, CONSENT: 12, SOURCE: 13, PAGE_URL: 14,
  WA_ADMIN: 15, WA_REPLY: 16, EMAIL_ALERT: 17, TELEGRAM_ALERT: 18, REQUEST_ID: 19, SUBMITTED_ISO: 20
};

var STATUS_NEW = "New / جديد";
var STATUS_OPTIONS = ["New / جديد", "Contacted / تم التواصل", "Registered / مسجَّل", "Closed / مغلق"];
var DEFAULT_REF_PREFIX = "MSR";

var TEXT = {
  ar: {
    newRequest: "طلب جديد",
    ref: "رقم المرجع",
    date: "التاريخ",
    type: "نوع الطلب",
    program: "البرنامج / الخدمة",
    name: "الاسم الكامل",
    phone: "الهاتف / واتساب",
    email: "البريد الإلكتروني",
    notes: "ملاحظات",
    language: "اللغة",
    source: "المصدر",
    status: "الحالة",
    langAr: "العربية",
    langEn: "English",
    noNotes: "—",
    newStatus: "جديد",
    openAdmin: "فتح رسالة واتساب للإدارة",
    replyCustomer: "الرد على العميل عبر واتساب",
    subjectPrefix: "[طلب جديد]",
    footer: "أُرسل هذا الإشعار تلقائيًا من نظام التسجيل — مسار الأعمال الذكي",
    greeting: "وصلنا طلبك، وسنراجعه ونتواصل معك قريبًا.",
    team: "فريق مسار الأعمال الذكي"
  },
  en: {
    newRequest: "New request",
    ref: "Reference",
    date: "Date",
    type: "Request type",
    program: "Programme / service",
    name: "Full name",
    phone: "Phone / WhatsApp",
    email: "Email",
    notes: "Notes",
    language: "Language",
    source: "Source",
    status: "Status",
    langAr: "Arabic",
    langEn: "English",
    noNotes: "—",
    newStatus: "New",
    openAdmin: "Open WhatsApp alert for admin",
    replyCustomer: "Reply to customer on WhatsApp",
    subjectPrefix: "[New request]",
    footer: "Sent automatically by the Masar Business Systems intake system",
    greeting: "We have received your request and will review it shortly.",
    team: "Masar Business Systems"
  }
};

var REQUEST_TYPE_LABELS = {
  training: { ar: "تسجيل في برنامج تدريبي", en: "Training registration" },
  service: { ar: "طلب خدمة رقمية", en: "Digital service request" },
  other: { ar: "استفسار أو موضوع آخر", en: "Other enquiry" },
  contact: { ar: "طلب تواصل / استشارة", en: "Contact / consultation request" },
  package: { ar: "طلب باقة", en: "Package request" },
  demo: { ar: "طلب عرض ديمو", en: "Demo request" }
};

/* ============================================================
   3) نقاط الدخول (Web App)
   ============================================================ */

/** فحص سريع: افتح رابط النشر في المتصفح للتأكد من أن الخدمة تعمل. */
function doGet(e) {
  return json_({
    ok: true,
    service: "masar-intake",
    version: "1.0.1",
    message: "Masar intake endpoint is running. Send a POST request with JSON."
  });
}

/** استقبال طلبات الموقع. */
function doPost(e) {
  var lock = LockService.getScriptLock();
  var locked = false;

  try {
    if (!e || !e.postData || !e.postData.contents) {
      return json_({ ok: false, code: "BAD_REQUEST", message: "Empty request body." });
    }
    if (e.postData.contents.length > 30000) {
      return json_({ ok: false, code: "BAD_REQUEST", message: "Request is too large." });
    }

    var data;
    try {
      data = JSON.parse(e.postData.contents);
    } catch (parseErr) {
      return json_({ ok: false, code: "BAD_REQUEST", message: "Invalid JSON body." });
    }
    if (!data || typeof data !== "object" || Array.isArray(data)) {
      return json_({ ok: false, code: "BAD_REQUEST", message: "Invalid request format." });
    }

    if (CONFIG.API_TOKEN && String(data.token || "") !== CONFIG.API_TOKEN) {
      return json_({ ok: false, code: "UNAUTHORIZED", message: "Invalid token." });
    }

    // Honeypot: bots fill hidden fields. Pretend success, store nothing.
    if (String(data.website || "").trim() !== "") {
      return json_({
        ok: true, ref: "", saved: false, mode: "live", status: "ignored",
        alerts: { sheets: "skipped", email: "skipped", telegram: "skipped" },
        whatsapp: { admin: "", reply: "" }
      });
    }

    var checked = validate_(data);
    if (checked.errors.length) {
      return json_({ ok: false, code: "VALIDATION", fields: checked.errors, message: "Please check the highlighted fields." });
    }
    var lead = checked.value;

    lock.waitLock(20000);
    locked = true;

    var sheet = getSheet_();
    var existing = findExisting_(sheet, lead.requestId);
    if (existing) {
      var existingAdmin = existing.adminLink || buildWaLink_(CONFIG.WHATSAPP_BUSINESS_NUMBER, buildAdminWhatsApp_(lead, existing.ref, lead.lang));
      var existingReply = existing.replyLink || buildWaLink_(intlPhone_(lead.phoneDigits), buildCustomerReply_(lead, existing.ref, lead.lang));
      lock.releaseLock();
      locked = false;
      return json_({
        ok: true, ref: existing.ref, duplicate: true, saved: true, mode: "live", status: existing.status,
        alerts: { sheets: "skipped", email: "skipped", telegram: "skipped" },
        whatsapp: { admin: existingAdmin, reply: existingReply }
      });
    }

    var cache = CacheService.getScriptCache();
    var rateKey = "masar_rl_" + lead.phoneDigits;
    if (cache.get(rateKey)) {
      lock.releaseLock();
      locked = false;
      return json_({ ok: false, code: "RATE_LIMIT", message: "Please wait a few seconds before sending another request." });
    }
    cache.put(rateKey, "1", CONFIG.RATE_LIMIT_SECONDS);

    var now = new Date();
    var tz = getTimezone_();
    var ref = generateRef_(sheet, now, tz);
    var adminWaText = buildAdminWhatsApp_(lead, ref, lead.lang);
    var replyWaText = buildCustomerReply_(lead, ref, lead.lang);
    var adminWaLink = buildWaLink_(CONFIG.WHATSAPP_BUSINESS_NUMBER, adminWaText);
    var replyWaLink = buildWaLink_(intlPhone_(lead.phoneDigits), replyWaText);

    var rowNumber = sheet.getLastRow() + 1;
    var row = [
      ref,
      now,
      STATUS_NEW,
      lead.lang,
      lead.requestType,
      forSheet_(lead.programKey),
      forSheet_(lead.program),
      forSheet_(lead.name),
      forSheet_(lead.phone),
      forSheet_(lead.email),
      forSheet_(lead.notes),
      "Yes",
      forSheet_(lead.source),
      forSheet_(lead.pageUrl),
      adminWaLink,
      replyWaLink,
      "pending",
      "pending",
      forSheet_(lead.requestId),
      now.toISOString()
    ];
    sheet.getRange(rowNumber, 1, 1, HEADERS.length).setValues([row]);

    lock.releaseLock();
    locked = false;

    var emailStatus = "skipped";
    var telegramStatus = "skipped";

    if (CONFIG.NOTIFY_EMAILS && CONFIG.NOTIFY_EMAILS.length) {
      try {
        sendEmailAlert_(lead, ref, tz, now, adminWaLink, replyWaLink);
        emailStatus = "sent";
      } catch (mailErr) {
        emailStatus = "failed";
        console.error("Email alert failed: " + (mailErr && mailErr.stack || mailErr));
      }
    }

    if (CONFIG.TELEGRAM_BOT_TOKEN && CONFIG.TELEGRAM_CHAT_ID) {
      try {
        sendTelegramAlert_(lead, ref, tz, now, adminWaLink, replyWaLink);
        telegramStatus = "sent";
      } catch (tgErr) {
        telegramStatus = "failed";
        console.error("Telegram alert failed: " + (tgErr && tgErr.stack || tgErr));
      }
    }

    try {
      sheet.getRange(rowNumber, COL.EMAIL_ALERT, 1, 2).setValues([[emailStatus, telegramStatus]]);
    } catch (statusErr) {
      console.error("Could not update alert status columns: " + statusErr);
    }

    return json_({
      ok: true,
      ref: ref,
      saved: true,
      duplicate: false,
      mode: "live",
      status: "new",
      alerts: { sheets: "sent", email: emailStatus, telegram: telegramStatus },
      whatsapp: { admin: adminWaLink, reply: replyWaLink }
    });
  } catch (err) {
    console.error("doPost failed: " + (err && err.stack || err));
    if (locked) { try { lock.releaseLock(); } catch (ignore) {} }
    return json_({ ok: false, code: "SERVER_ERROR", message: "Unexpected server error. Please try again." });
  }
}

/* ============================================================
   4) التحقق من البيانات وتنظيفها
   ============================================================ */
function validate_(data) {
  var errors = [];
  var clean = function (value) {
    return String(value === undefined || value === null ? "" : value)
      .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "")
      .trim();
  };

  var oneLine = function (value) { return clean(value).replace(/\s+/g, " "); };
  var lang = data.lang === "en" ? "en" : "ar";
  var requestType = clean(data.requestType).toLowerCase() || "contact";
  var name = oneLine(data.name);
  var phone = oneLine(data.phone);
  var email = oneLine(data.email).toLowerCase();
  var program = oneLine(data.program);
  var programKey = oneLine(data.programKey);
  var notes = clean(data.notes);
  var consent = data.consent === true || String(data.consent).toLowerCase() === "true";
  var source = clean(data.source);
  var pageUrl = clean(data.pageUrl);
  var requestId = clean(data.requestId);
  var phoneDigits = phone.replace(/\D/g, "");

  if (name.length < 2 || name.length > 80) errors.push("name");
  if (!/^[+\d\s().-]+$/.test(phone) || phoneDigits.length < 8 || phoneDigits.length > 15) errors.push("phone");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || email.length > 120) errors.push("email");
  if (!program || program.length > 180) errors.push("program");
  if (programKey.length > 80) errors.push("programKey");
  if (notes.length > CONFIG.MAX_NOTES_LENGTH) errors.push("notes");
  if (CONFIG.ALLOWED_REQUEST_TYPES.indexOf(requestType) === -1) errors.push("requestType");
  if (!consent) errors.push("consent");
  if (source.length > 100) errors.push("source");
  if (pageUrl.length > 600) errors.push("pageUrl");
  if (requestId.length > 100) errors.push("requestId");

  return {
    errors: errors,
    value: {
      lang: lang,
      requestType: requestType,
      name: name,
      phone: phone,
      phoneDigits: phoneDigits,
      email: email,
      program: program,
      programKey: programKey.slice(0, 80),
      notes: notes,
      consent: consent,
      source: source.slice(0, 100),
      pageUrl: pageUrl.slice(0, 600),
      requestId: (requestId || Utilities.getUuid()).slice(0, 100)
    }
  };
}

/** يمنع تفسير المدخلات كصيغ (Formula injection) عند كتابتها في Google Sheets. */
function forSheet_(value) {
  var s = String(value === undefined || value === null ? "" : value);
  return /^[=+\-@\t\r]/.test(s) ? "'" + s : s;
}

/* ============================================================
   5) Google Sheets
   ============================================================ */

function getTimezone_() {
  return CONFIG.TIMEZONE || Session.getScriptTimeZone() || "Africa/Cairo";
}

function getSpreadsheet_() {
  if (CONFIG.SHEET_ID) return SpreadsheetApp.openById(CONFIG.SHEET_ID);

  var bound = null;
  try { bound = SpreadsheetApp.getActiveSpreadsheet(); } catch (ignore) {}
  if (bound) return bound;

  var props = PropertiesService.getScriptProperties();
  var savedId = props.getProperty("SPREADSHEET_ID");
  if (savedId) {
    try { return SpreadsheetApp.openById(savedId); } catch (ignore2) {}
  }

  var created = SpreadsheetApp.create("Masar Business Systems — Leads");
  var sheets = created.getSheets();
  if (sheets.length === 1 && sheets[0].getName() === "Sheet1") {
    sheets[0].setName(CONFIG.SHEET_NAME);
  }
  props.setProperty("SPREADSHEET_ID", created.getId());
  return created;
}

function getSheet_() {
  var ss = getSpreadsheet_();
  var sheet = ss.getSheetByName(CONFIG.SHEET_NAME);
  if (!sheet) sheet = ss.insertSheet(CONFIG.SHEET_NAME);
  if (sheet.getLastRow() === 0) setupSheet_(sheet);
  return sheet;
}

/**
 * تهيئة الجدول: العناوين، التنسيق، القوائم المنسدلة، وأعرض الأعمدة.
 * شغّل هذه الدالة مرة واحدة من محرر Apps Script. لا تحذف أي بيانات موجودة.
 */
function setupSheet() {
  var sheet = getSheet_();
  setupSheet_(sheet);
  var url = sheet.getParent().getUrl();
  Logger.log("Sheet is ready: " + url);
  return url;
}

function setupSheet_(sheet) {
  sheet.getRange(1, 1, 1, HEADERS.length)
    .setValues([HEADERS])
    .setBackground("#0A2239")
    .setFontColor("#FFFFFF")
    .setFontWeight("bold")
    .setFontSize(10)
    .setVerticalAlignment("middle")
    .setHorizontalAlignment("left");
  sheet.setFrozenRows(1);
  sheet.setRowHeight(1, 38);

  var widths = [148, 160, 138, 78, 120, 118, 215, 165, 146, 205, 300, 76, 110, 230, 300, 300, 92, 100, 230, 220];
  for (var i = 0; i < widths.length; i++) {
    sheet.setColumnWidth(i + 1, widths[i]);
  }

  var bodyRows = Math.max(sheet.getMaxRows() - 1, 1);

  var dataRange = sheet.getRange(2, 1, bodyRows, HEADERS.length);
  dataRange.setVerticalAlignment("top");
  dataRange.setFontSize(10);
  sheet.getRange(2, COL.NOTES, bodyRows, 2).setWrapStrategy(SpreadsheetApp.WrapStrategy.WRAP);
  sheet.getRange(2, COL.WA_ADMIN, bodyRows, 2).setWrapStrategy(SpreadsheetApp.WrapStrategy.CLIP);

  // عمود الهاتف نصي حتى لا تضيع علامة + أو الأصفار
  sheet.getRange(2, COL.PHONE, bodyRows, 1).setNumberFormat("@");

  var statusRule = SpreadsheetApp.newDataValidation().requireValueInList(STATUS_OPTIONS, true).build();
  sheet.getRange(2, COL.STATUS, bodyRows, 1).setDataValidation(statusRule);

  var rule = SpreadsheetApp.newConditionalFormatRule()
    .whenTextEqualTo(STATUS_NEW)
    .setBackground("#FFF4D6")
    .setRanges([sheet.getRange(2, COL.STATUS, bodyRows, 1)])
    .build();
  sheet.setConditionalFormatRules([rule]);
}

function findExisting_(sheet, requestId) {
  if (!requestId) return null;
  var lastRow = sheet.getLastRow();
  if (lastRow < 2) return null;
  var finder = sheet.getRange(2, COL.REQUEST_ID, lastRow - 1, 1).createTextFinder(requestId).matchEntireCell(true).findNext();
  if (!finder) return null;
  var row = finder.getRow();
  return {
    ref: String(sheet.getRange(row, COL.REF).getValue() || ""),
    status: String(sheet.getRange(row, COL.STATUS).getValue() || "new"),
    adminLink: String(sheet.getRange(row, COL.WA_ADMIN).getValue() || ""),
    replyLink: String(sheet.getRange(row, COL.WA_REPLY).getValue() || "")
  };
}

function generateRef_(sheet, now, tz) {
  var stamp = Utilities.formatDate(now, tz, "yyMMdd");
  var chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  for (var attempt = 0; attempt < 6; attempt++) {
    var code = "";
    for (var i = 0; i < 4; i++) code += chars.charAt(Math.floor(Math.random() * chars.length));
    var ref = DEFAULT_REF_PREFIX + "-" + stamp + "-" + code;
    var lastRow = sheet.getLastRow();
    var exists = lastRow >= 2 && sheet.getRange(2, COL.REF, lastRow - 1, 1).createTextFinder(ref).matchEntireCell(true).findNext();
    if (!exists) return ref;
  }
  return DEFAULT_REF_PREFIX + "-" + stamp + "-" + Utilities.getUuid().replace(/-/g, "").slice(0, 8).toUpperCase();
}

/* ============================================================
   6) صياغة الرسائل وروابط واتساب
   ============================================================ */

function escapeHtml_(value) {
  return String(value === undefined || value === null ? "" : value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** يحوّل الرقم إلى صيغة دولية مناسبة لرابط wa.me (يدعم الأرقام المصرية والعمانية والدولية). */
function intlPhone_(digits) {
  var d = String(digits || "").replace(/\D/g, "");
  if (d.indexOf("00") === 0) d = d.slice(2);
  if (d.length === 11 && d.indexOf("01") === 0) d = "20" + d;
  else if (d.length === 8 && d.charAt(0) === "9") d = "968" + d;
  return d;
}

function buildWaLink_(number, text) {
  var digits = String(number || "").replace(/\D/g, "");
  if (!digits) return "";
  return "https://wa.me/" + digits + "?text=" + encodeURIComponent(String(text || ""));
}

function typeLabel_(requestType, lang) {
  var item = REQUEST_TYPE_LABELS[requestType] || REQUEST_TYPE_LABELS.contact;
  return item[lang] || item.ar;
}

function truncate_(value, max) {
  var s = String(value || "").replace(/\s+/g, " ").trim();
  if (s.length <= max) return s;
  return s.slice(0, max).trim() + "…";
}

function formatDate_(now, tz) {
  return Utilities.formatDate(now, tz, "yyyy-MM-dd HH:mm");
}

function buildAdminWhatsApp_(lead, ref, lang) {
  var T = TEXT[lang];
  var lines = [
    (lang === "ar" ? "طلب جديد — مسار الأعمال الذكي" : "New request — Masar Business Systems"),
    T.ref + ": " + ref,
    T.type + ": " + typeLabel_(lead.requestType, lang),
    T.program + ": " + (lead.program || "—"),
    T.name + ": " + lead.name,
    T.phone + ": " + lead.phone,
    T.email + ": " + lead.email,
    T.notes + ": " + (lead.notes ? truncate_(lead.notes, 150) : T.noNotes),
    T.language + ": " + (lang === "ar" ? T.langAr : T.langEn)
  ];
  return lines.join("\n");
}

function buildCustomerReply_(lead, ref, lang) {
  var T = TEXT[lang];
  var lines = lang === "ar"
    ? [
        "مرحبًا " + lead.name + "،",
        T.greeting,
        T.program + ": " + (lead.program || "—"),
        T.ref + ": " + ref,
        T.team
      ]
    : [
        "Hello " + lead.name + ",",
        T.greeting,
        T.program + ": " + (lead.program || "—"),
        T.ref + ": " + ref,
        T.team
      ];
  return lines.join("\n");
}

/* ============================================================
   7) الإشعارات: البريد الإلكتروني وتيليجرام
   ============================================================ */

function sendEmailAlert_(lead, ref, tz, now, adminWaLink, replyWaLink) {
  var T = TEXT[lead.lang];
  var dateText = formatDate_(now, tz);
  var subject = T.subjectPrefix + " " + ref + " — " + lead.name + " · " + lead.program;

  var rows = [
    [T.ref, ref],
    [T.date, dateText],
    [T.type, typeLabel_(lead.requestType, lead.lang)],
    [T.program, lead.program || "—"],
    [T.name, lead.name],
    [T.phone, lead.phone],
    [T.email, lead.email],
    [T.notes, lead.notes || "—"],
    [T.language, lead.lang === "ar" ? T.langAr : T.langEn],
    [T.source, lead.source || "—"],
    [T.status, T.newStatus + " (" + STATUS_NEW + ")"]
  ];

  var rowsHtml = rows.map(function (row) {
    var value = escapeHtml_(row[1]).replace(/\n/g, "<br>");
    return '<tr>' +
      '<td style="padding:9px 0;border-bottom:1px solid #ece7dd;color:#5d6d7c;font-size:13px;width:38%;vertical-align:top;">' + escapeHtml_(row[0]) + '</td>' +
      '<td style="padding:9px 0;border-bottom:1px solid #ece7dd;color:#0a2239;font-size:14px;font-weight:600;vertical-align:top;">' + value + '</td>' +
      '</tr>';
  }).join("");

  var buttonStyle = "display:inline-block;padding:11px 18px;border-radius:999px;font-size:13px;font-weight:700;text-decoration:none;margin:0 6px 8px 0;";
  var buttons = "";
  if (replyWaLink) buttons += '<a href="' + escapeHtml_(replyWaLink) + '" style="' + buttonStyle + 'background:#1FA855;color:#ffffff;" target="_blank" rel="noopener">' + escapeHtml_(T.replyCustomer) + '</a>';
  if (adminWaLink) buttons += '<a href="' + escapeHtml_(adminWaLink) + '" style="' + buttonStyle + 'background:#C79A45;color:#071a2b;" target="_blank" rel="noopener">' + escapeHtml_(T.openAdmin) + '</a>';

  var htmlBody =
    '<!doctype html><html lang="' + lead.lang + '" dir="' + (lead.lang === "ar" ? "rtl" : "ltr") + '"><body style="margin:0;padding:20px;background:#f5f2eb;font-family:Arial,Tahoma,sans-serif;direction:' + (lead.lang === "ar" ? "rtl" : "ltr") + ';">' +
      '<div style="max-width:640px;margin:0 auto;">' +
        '<div style="background:#0a2239;color:#ffffff;padding:22px 24px;border-radius:16px 16px 0 0;">' +
          '<div style="font-size:11px;letter-spacing:2px;color:#e0bd77;font-weight:bold;">MASAR BUSINESS SYSTEMS</div>' +
          '<div style="font-size:21px;font-weight:bold;margin-top:6px;color:#ffffff;">' + escapeHtml_(T.newRequest) + ' · ' + escapeHtml_(ref) + '</div>' +
        '</div>' +
        '<div style="background:#ffffff;border:1px solid #e5e0d6;border-top:0;border-radius:0 0 16px 16px;padding:22px 24px;">' +
          '<table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="border-collapse:collapse;">' + rowsHtml + '</table>' +
          (buttons ? '<div style="margin-top:20px;">' + buttons + '</div>' : '') +
          '<p style="margin:22px 0 0;font-size:12px;color:#7b8794;line-height:1.7;">' + escapeHtml_(T.footer) + '</p>' +
        '</div>' +
      '</div>' +
    '</body></html>';

  var plainBody = [
    T.newRequest + " — " + ref,
    T.ref + ": " + ref,
    T.date + ": " + dateText,
    T.type + ": " + typeLabel_(lead.requestType, lead.lang),
    T.program + ": " + (lead.program || "—"),
    T.name + ": " + lead.name,
    T.phone + ": " + lead.phone,
    T.email + ": " + lead.email,
    T.notes + ": " + (lead.notes || "—"),
    T.language + ": " + (lead.lang === "ar" ? T.langAr : T.langEn),
    T.source + ": " + (lead.source || "—"),
    "",
    T.replyCustomer + ": " + (replyWaLink || "—"),
    T.openAdmin + ": " + (adminWaLink || "—"),
    "",
    T.footer
  ].join("\n");

  MailApp.sendEmail({
    to: CONFIG.NOTIFY_EMAILS.join(","),
    subject: subject,
    body: plainBody,
    htmlBody: htmlBody,
    name: CONFIG.SENDER_NAME,
    replyTo: lead.email
  });
}

function sendTelegramAlert_(lead, ref, tz, now, adminWaLink, replyWaLink) {
  var T = TEXT[lead.lang];
  var e = escapeHtml_;
  var lines = [
    "<b>" + e(T.newRequest) + " — " + e(CONFIG.SENDER_NAME) + "</b>",
    "",
    "<b>" + e(T.ref) + ":</b> <code>" + e(ref) + "</code>",
    "<b>" + e(T.date) + ":</b> " + e(formatDate_(now, tz)),
    "<b>" + e(T.type) + ":</b> " + e(typeLabel_(lead.requestType, lead.lang)),
    "<b>" + e(T.program) + ":</b> " + e(lead.program || "—"),
    "<b>" + e(T.name) + ":</b> " + e(lead.name),
    "<b>" + e(T.phone) + ":</b> " + e(lead.phone),
    "<b>" + e(T.email) + ":</b> " + e(lead.email),
    "<b>" + e(T.notes) + ":</b> " + e(lead.notes ? truncate_(lead.notes, 500) : T.noNotes)
  ];

  var keyboard = [];
  if (adminWaLink) keyboard.push([{ text: T.openAdmin, url: adminWaLink }]);
  if (replyWaLink) keyboard.push([{ text: T.replyCustomer, url: replyWaLink }]);

  var payload = {
    chat_id: CONFIG.TELEGRAM_CHAT_ID,
    text: lines.join("\n"),
    parse_mode: "HTML",
    disable_web_page_preview: true
  };
  if (keyboard.length) payload.reply_markup = { inline_keyboard: keyboard };

  var url = "https://api.telegram.org/bot" + CONFIG.TELEGRAM_BOT_TOKEN + "/sendMessage";
  var response = UrlFetchApp.fetch(url, {
    method: "post",
    contentType: "application/json",
    payload: JSON.stringify(payload),
    muteHttpExceptions: true
  });
  var code = response.getResponseCode();
  var body = response.getContentText();
  if (code < 200 || code >= 300) {
    throw new Error("Telegram API HTTP " + code + ": " + body);
  }
  var parsed;
  try { parsed = JSON.parse(body); } catch (ignore) { parsed = null; }
  if (!parsed || parsed.ok !== true) {
    throw new Error("Telegram API rejected the message: " + body);
  }
}

/* ============================================================
   8) أدوات مساعدة واختبار
   ============================================================ */

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function testSetup() {
  var sample = {
    requestId: "test-" + Date.now(),
    lang: "ar",
    requestType: "contact",
    programKey: "general",
    program: "اختبار النظام",
    name: "طلب اختبار",
    phone: "+201111383748",
    email: (CONFIG.NOTIFY_EMAILS && CONFIG.NOTIFY_EMAILS[0]) || "e.m.elhawary@gmail.com",
    notes: "هذه رسالة اختبار من Apps Script للتأكد من الجدول والبريد وتيليجرام. يمكنك حذف هذا الصف.",
    consent: true,
    source: "apps-script-test",
    pageUrl: "",
    website: "",
    token: CONFIG.API_TOKEN || ""
  };
  var output = doPost({ postData: { contents: JSON.stringify(sample) } });
  Logger.log(output.getContent());
  return output.getContent();
}

function testNotifications() {
  var tz = getTimezone_();
  var now = new Date();
  var sample = {
    lang: "ar", requestType: "contact", program: "اختبار الإشعارات",
    name: "اختبار مسار", phone: "+201111383748", email: CONFIG.NOTIFY_EMAILS[0] || "e.m.elhawary@gmail.com",
    notes: "رسالة اختبار للإشعارات فقط.", source: "apps-script-test"
  };
  var ref = "TEST-" + Utilities.formatDate(now, tz, "yyMMdd-HHmm");
  var adminLink = buildWaLink_(CONFIG.WHATSAPP_BUSINESS_NUMBER, buildAdminWhatsApp_(sample, ref, "ar"));
  var replyLink = buildWaLink_(intlPhone_("201111383748"), buildCustomerReply_(sample, ref, "ar"));
  var result = { email: "skipped", telegram: "skipped" };
  if (CONFIG.NOTIFY_EMAILS && CONFIG.NOTIFY_EMAILS.length) {
    try { sendEmailAlert_(sample, ref, tz, now, adminLink, replyLink); result.email = "sent"; }
    catch (err) { result.email = "failed: " + err; }
  }
  if (CONFIG.TELEGRAM_BOT_TOKEN && CONFIG.TELEGRAM_CHAT_ID) {
    try { sendTelegramAlert_(sample, ref, tz, now, adminLink, replyLink); result.telegram = "sent"; }
    catch (err) { result.telegram = "failed: " + err; }
  }
  Logger.log(JSON.stringify(result, null, 2));
  return result;
}

function onOpen() {
  try {
    SpreadsheetApp.getUi()
      .createMenu("مسار | Masar")
      .addItem("تهيئة الجدول | Setup sheet", "setupSheet")
      .addItem("اختبار النظام | Test system", "testSetup")
      .addItem("اختبار الإشعارات فقط | Test alerts only", "testNotifications")
      .addToUi();
  } catch (ignore) {}
}