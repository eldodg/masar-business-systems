/* ============================================================
   مسار الأعمال الذكي — التطبيق الأساسي
   Masar Business Systems — core site app
   Handles: language, header/footer, pricing, founding offer, contact form, demo-preset helpers, shared helpers
   ============================================================ */
(function () {
  'use strict';

  var CFG = window.MASAR_CONFIG || {};
  var I18N = window.MASAR_I18N || { ar: {}, en: {} };
  var LANGS = ['ar', 'en'];
  var PAGE = (document.body && document.body.dataset.page) || '';
  var currentLang = document.documentElement.dataset.lang === 'en' ? 'en' : 'ar';
  var lastContact = null; // { result, payload } for re-rendering after language switch
  var lastContactError = null;

  /* ---------- Tiny DOM + data helpers ---------- */
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }

  function getPath(obj, path) {
    return String(path).split('.').reduce(function (acc, key) {
      return acc && Object.prototype.hasOwnProperty.call(acc, key) ? acc[key] : undefined;
    }, obj);
  }

  function t(key, vars, lang) {
    var l = lang || currentLang;
    var value = getPath(I18N[l], key);
    if (value === undefined) value = getPath(I18N.ar, key);
    if (value === undefined) return key;
    if (vars && typeof value === 'string') {
      value = value.replace(/\{(\w+)\}/g, function (match, name) {
        return Object.prototype.hasOwnProperty.call(vars, name) ? String(vars[name]) : match;
      });
    }
    return value;
  }

  function pick(value, lang) {
    var l = lang || currentLang;
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      if (value[l] !== undefined) return value[l];
      if (value.ar !== undefined) return value.ar;
      if (value.en !== undefined) return value.en;
      return '';
    }
    return value === undefined || value === null ? '' : value;
  }

  function escapeHTML(value) {
    return String(value === undefined || value === null ? '' : value)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function digitsOnly(value) { return String(value || '').replace(/\D/g, ''); }

  function prefersReducedMotion() {
    return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  function scrollToEl(el, block) {
    if (!el) return;
    try { el.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: block || 'start' }); }
    catch (e) { el.scrollIntoView(); }
  }

  /* ---------- Validation ---------- */
  function validName(value) {
    var v = String(value || '').trim();
    return v.length >= 2 && v.length <= 80;
  }
  function validPhone(value) {
    var v = String(value || '').trim();
    if (!/^[+\d\s().-]+$/.test(v)) return false;
    var d = digitsOnly(v);
    return d.length >= 8 && d.length <= 15;
  }
  function validEmail(value) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(value || '').trim());
  }

  /* ---------- Config-derived values ---------- */
  function getWhatsAppNumber() { return digitsOnly((CFG.contact && CFG.contact.whatsappNumber) || ''); }
  function waLink(text, number) {
    var to = digitsOnly(number || getWhatsAppNumber());
    var base = to ? 'https://wa.me/' + to : 'https://wa.me/';
    return base + '?text=' + encodeURIComponent(String(text || ''));
  }
  function contactValue(key) {
    var c = CFG.contact || {};
    if (key === 'email') return c.email || '';
    if (key === 'phoneDisplay') return c.phoneDisplay || '';
    if (key === 'phoneRaw') return digitsOnly(c.phoneDisplay || '');
    if (key === 'location') return currentLang === 'ar' ? (c.locationAr || '') : (c.locationEn || '');
    if (key === 'hours') return currentLang === 'ar' ? (c.hoursAr || '') : (c.hoursEn || '');
    return '';
  }

  /* ---------- Demo sandbox helpers (?preset=, ?biz=, utm_*) ---------- */
  var DEMO_PRESETS = ['education', 'fitness', 'branches', 'general'];

  function cleanParam(value, max) {
    return String(value || '')
      .replace(/[\u0000-\u001F\u007F<>]/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, max || 40);
  }

  function readParam(name) {
    try { return new URLSearchParams(window.location.search).get(name) || ''; }
    catch (e) { return ''; }
  }

  function getDemoPreset() {
    var p = cleanParam(readParam('preset'), 20).toLowerCase();
    return DEMO_PRESETS.indexOf(p) !== -1 ? p : 'general';
  }

  // Optional business name used to personalise a sandbox link: demo.html?preset=education&biz=Name
  function getDemoBusiness() { return cleanParam(readParam('biz'), 40); }

  // Campaign tags (Google Ads etc.) so each lead shows where it came from.
  function getTrafficSource() {
    var source = cleanParam(readParam('utm_source'), 40);
    if (!source) return null;
    return { source: source, medium: cleanParam(readParam('utm_medium'), 40), campaign: cleanParam(readParam('utm_campaign'), 40) };
  }

  /* ---------- Icons (injected once as an SVG sprite) ---------- */
  var ICON_PATHS = {
    arrow: '<path d="M4 12h15M13 6l6 6-6 6"/>',
    check: '<path d="m5 12.5 4.2 4.2L19 7"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3.5 7 8.5 6 8.5-6"/>',
    phone: '<path d="M6.6 3.5h2.8l1.4 4-2 1.4a12.5 12.5 0 0 0 6.3 6.3l1.4-2 4 1.4v2.8a2 2 0 0 1-2.2 2A16.8 16.8 0 0 1 4.6 5.7a2 2 0 0 1 2-2.2Z"/>',
    pin: '<path d="M12 21s7-5.6 7-11a7 7 0 1 0-14 0c0 5.4 7 11 7 11Z"/><circle cx="12" cy="10" r="2.5"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.2 2"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    close: '<path d="m6 6 12 12M18 6 6 18"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.6 2.5 4 5.5 4 9s-1.4 6.5-4 9c-2.6-2.5-4-5.5-4-9s1.4-6.5 4-9Z"/>',
    spark: '<path d="m12 3 1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3Z"/><path d="m19 16 .8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8L19 16Z"/>',
    layers: '<path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 12.5 9 5 9-5M3 17l9 5 9-5"/>',
    bot: '<rect x="4" y="7" width="16" height="12" rx="3"/><path d="M12 3v4"/><circle cx="8.5" cy="12.5" r="1" fill="currentColor" stroke="none"/><circle cx="15.5" cy="12.5" r="1" fill="currentColor" stroke="none"/><path d="M9 16h6"/>',
    database: '<ellipse cx="12" cy="5.5" rx="8" ry="3"/><path d="M4 5.5v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6M4 11.5v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6"/>',
    layout: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M9 9v11"/>',
    shield: '<path d="M12 3 5 6v5c0 4.4 2.9 7.8 7 10 4.1-2.2 7-5.6 7-10V6l-7-3Z"/><path d="m9 12 2.2 2.2L15 10"/>',
    send: '<path d="M21 3 10.5 13.5M21 3l-6.5 18-4-7.5L3 9.5 21 3Z"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M8 3v4M16 3v4M3 10h18"/>',
    message: '<path d="M4 5h16v11H9l-5 4V5Z"/>',
    users: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6M16 5.2a3.2 3.2 0 0 1 0 6M18.5 14.5c1.8.8 3 2.7 3 5"/>',
    chart: '<path d="M4 20h16M7 16v-5M12 16V7M17 16v-8"/>',
    lock: '<rect x="5" y="10" width="14" height="10" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
    refresh: '<path d="M20 7v5h-5M4 17v-5h5"/><path d="M6.1 8.5A7 7 0 0 1 19 10M18 15.5A7 7 0 0 1 5 14"/>',
    edit: '<path d="M4 20h4l10.5-10.5a2.1 2.1 0 0 0-3-3L5 17v3Z"/><path d="m14 8 3 3"/>',
    chevron: '<path d="m6 9 6 6 6-6"/>',
    external: '<path d="M14 4h6v6M20 4l-9 9M19 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h5"/>',
    zap: '<path d="M13 2 4 14h7l-1 8 9-12h-7l1-8Z"/>',
    file: '<path d="M6 3h8l4 4v14H6V3Z"/><path d="M14 3v4h4M9 12h6M9 16h6"/>',
    code: '<path d="m8 7-5 5 5 5M16 7l5 5-5 5M13.5 4l-3 16"/>',
    grad: '<path d="m2.5 9 9.5-5 9.5 5L12 14 2.5 9Z"/><path d="M6.5 11.5V16c1.5 1.7 3.3 2.5 5.5 2.5s4-.8 5.5-2.5v-4.5M21.5 9v5"/>',
    target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.2"/>',
    'arrow-up': '<path d="M12 19V5M6 11l6-6 6 6"/>',
    star: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9L12 3Z"/>',
    instagram: '<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.2" cy="6.8" r=".9" fill="currentColor" stroke="none"/>',
    linkedin: '<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M7.5 10v7M7.5 7.2v.1M11.5 17v-4a2.5 2.5 0 0 1 5 0v4M11.5 10v7"/>',
    x: '<path d="M5 4l14 16M19 4 5 20"/>',
    whatsapp: '<path fill="currentColor" stroke="none" d="M12.04 2a9.9 9.9 0 0 0-8.4 15.17L2 22l4.94-1.59A9.9 9.9 0 1 0 12.04 2Zm0 18.06a8.16 8.16 0 0 1-4.16-1.14l-.3-.18-3.1 1 1.02-3-.2-.31a8.16 8.16 0 1 1 6.74 3.63Zm4.48-6.1c-.24-.12-1.45-.72-1.67-.8-.22-.08-.39-.12-.55.12-.16.25-.63.8-.77.97-.14.16-.28.18-.53.06a6.66 6.66 0 0 1-3.3-2.89c-.25-.43.25-.4.71-1.33.08-.16.04-.3-.02-.42-.06-.12-.55-1.33-.76-1.82-.2-.48-.4-.41-.55-.42h-.47a.9.9 0 0 0-.65.3 2.74 2.74 0 0 0-.85 2.04 4.76 4.76 0 0 0 1 2.53 10.88 10.88 0 0 0 4.16 3.68c1.55.67 2.16.73 2.94.61.47-.07 1.45-.6 1.65-1.17.2-.58.2-1.07.15-1.17-.06-.1-.22-.16-.46-.28Z"/>'
  };

  function injectSprite() {
    if ($('#masar-sprite')) return;
    var symbols = Object.keys(ICON_PATHS).map(function (name) {
      return '<symbol id="i-' + name + '" viewBox="0 0 24 24">' + ICON_PATHS[name] + '</symbol>';
    }).join('');
    var sprite = document.createElement('div');
    sprite.innerHTML = '<svg id="masar-sprite" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false" style="position:absolute;width:0;height:0;overflow:hidden">' + symbols + '</svg>';
    document.body.insertBefore(sprite, document.body.firstChild);
  }

  function icon(name, cls) {
    return '<svg class="icon' + (cls ? ' ' + cls : '') + '" aria-hidden="true" focusable="false"><use href="#i-' + name + '"></use></svg>';
  }

  function logoMark(variant) {
    var bg = variant === 'dark' ? '#123450' : '#0A2239';
    return '<svg class="brand-mark" viewBox="0 0 44 44" aria-hidden="true" focusable="false">' +
      '<rect width="44" height="44" rx="12" fill="' + bg + '"/>' +
      '<path d="M10 31V15.5c0-1.2 1.4-1.8 2.3-1L22 23l9.7-8.5c.9-.8 2.3-.2 2.3 1V31" fill="none" stroke="#F6F1E7" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<circle cx="33.5" cy="12" r="3.2" fill="#C79A45"/></svg>';
  }

  /* ---------- Header, mobile menu, footer ---------- */
  var NAV_ITEMS = [
    { key: 'home', href: 'index.html' },
    { key: 'services', href: 'services.html' },
    { key: 'pricing', href: 'pricing.html' },
    { key: 'agent', href: 'demo.html', agent: true },
    { key: 'about', href: 'about.html' }
  ];

  function renderHeader() {
    var host = $('#site-header');
    if (!host) return;
    var desktopLinks = NAV_ITEMS.map(function (item) {
      var active = PAGE === item.key;
      var cls = 'nav-link' + (active ? ' is-active' : '') + (item.agent ? ' nav-link--agent' : '');
      return '<a class="' + cls + '" href="' + item.href + '"' + (active ? ' aria-current="page"' : '') + '>' +
        (item.agent ? icon('spark') : '') + '<span>' + escapeHTML(t('nav.' + item.key)) + '</span>' +
        (item.agent ? '<span class="nav-badge">' + escapeHTML(t('nav.agentBadge')) + '</span>' : '') + '</a>';
    }).join('');

    var mobileLinks = NAV_ITEMS.concat([{ key: 'contact', href: 'contact.html' }]).map(function (item) {
      var active = PAGE === item.key;
      return '<a class="mobile-link' + (active ? ' is-active' : '') + '" href="' + item.href + '"' + (active ? ' aria-current="page"' : '') + '>' +
        '<span>' + escapeHTML(t('nav.' + item.key)) + '</span>' + icon('arrow', 'flip-rtl') + '</a>';
    }).join('');

    var langSwitch = '<div class="lang-switch" role="group" aria-label="' + escapeHTML(t('nav.language')) + '">' +
      '<button type="button" data-set-lang="ar" lang="ar" class="' + (currentLang === 'ar' ? 'is-active' : '') + '" aria-pressed="' + (currentLang === 'ar') + '">ع</button>' +
      '<button type="button" data-set-lang="en" lang="en" class="' + (currentLang === 'en' ? 'is-active' : '') + '" aria-pressed="' + (currentLang === 'en') + '">EN</button>' +
      '</div>';

    host.innerHTML =
      '<a class="skip-link" href="#main">' + escapeHTML(t('nav.skip')) + '</a>' +
      '<div class="container header-inner">' +
        '<a class="brand" href="index.html" aria-label="' + escapeHTML(t('brand.homeLabel')) + '">' + logoMark() +
          '<span class="brand-text"><strong>' + escapeHTML(t('brand.name')) + '</strong><span>' + escapeHTML(t('brand.sub')) + '</span></span>' +
        '</a>' +
        '<nav class="nav-desktop" aria-label="' + escapeHTML(t('nav.mainLabel')) + '">' + desktopLinks + '</nav>' +
        '<div class="header-actions">' + langSwitch +
          '<a class="btn btn-primary btn-sm header-cta" href="contact.html">' + icon('calendar') + '<span>' + escapeHTML(t('nav.consult')) + '</span></a>' +
          '<button class="nav-toggle" type="button" aria-label="' + escapeHTML(t('nav.menuOpen')) + '" aria-expanded="false" aria-controls="mobile-menu">' +
            '<span class="nav-toggle-open">' + icon('menu') + '</span><span class="nav-toggle-close">' + icon('close') + '</span>' +
          '</button>' +
        '</div>' +
      '</div>' +
      '<div class="mobile-menu" id="mobile-menu" hidden>' +
        '<div class="container">' +
          '<nav class="mobile-nav" aria-label="' + escapeHTML(t('nav.mobileLabel')) + '">' + mobileLinks + '</nav>' +
          '<div class="mobile-menu-actions">' +
            '<a class="btn btn-primary btn-block" href="contact.html">' + icon('calendar') + '<span>' + escapeHTML(t('nav.consult')) + '</span></a>' +
            '<a class="btn btn-wa btn-block" data-wa-generic href="' + waLink(t('wa.generic')) + '" target="_blank" rel="noopener">' + icon('whatsapp', 'icon--wa') + '<span>' + escapeHTML(t('common.whatsapp')) + '</span></a>' +
          '</div>' +
        '</div>' +
      '</div>';
  }

  function renderFooter() {
    var host = $('#site-footer');
    if (!host) return;
    var year = new Date().getFullYear();
    var quickLinks = NAV_ITEMS.concat([{ key: 'contact', href: 'contact.html' }]).map(function (item) {
      return '<li><a href="' + item.href + '">' + escapeHTML(t('nav.' + item.key)) + '</a></li>';
    }).join('');
    var serviceLinks = ['landing', 'agent', 'data', 'mvp'].map(function (key) {
      return '<li><a href="services.html#' + key + '">' + escapeHTML(t('serviceNames.' + key)) + '</a></li>';
    }).join('');

    var socials = [
      { key: 'instagram', label: 'Instagram' },
      { key: 'linkedin', label: 'LinkedIn' },
      { key: 'x', label: 'X' }
    ].filter(function (s) { return CFG.social && CFG.social[s.key]; }).map(function (s) {
      return '<a class="social-link" href="' + escapeHTML(CFG.social[s.key]) + '" target="_blank" rel="noopener" aria-label="' + s.label + '">' + icon(s.key) + '</a>';
    }).join('');

    host.innerHTML =
      '<div class="container">' +
        '<div class="footer-grid">' +
          '<div class="footer-brand">' +
            '<a class="brand brand--footer" href="index.html" aria-label="' + escapeHTML(t('brand.homeLabel')) + '">' + logoMark('dark') +
              '<span class="brand-text"><strong>' + escapeHTML(t('brand.name')) + '</strong><span>' + escapeHTML(t('brand.sub')) + '</span></span>' +
            '</a>' +
            '<p class="footer-tagline">' + escapeHTML(t('footer.tagline')) + '</p>' +
            (socials ? '<div class="footer-socials" aria-label="' + escapeHTML(t('footer.socialLabel')) + '">' + socials + '</div>' : '') +
          '</div>' +
          '<div class="footer-col"><h3>' + escapeHTML(t('footer.quickTitle')) + '</h3><ul>' + quickLinks + '</ul></div>' +
          '<div class="footer-col"><h3>' + escapeHTML(t('footer.servicesTitle')) + '</h3><ul>' + serviceLinks + '</ul></div>' +
          '<div class="footer-col"><h3>' + escapeHTML(t('footer.contactTitle')) + '</h3><ul class="footer-contact">' +
            '<li><a data-wa-generic href="' + waLink(t('wa.generic')) + '" target="_blank" rel="noopener">' + icon('whatsapp', 'icon--wa') + '<span>' + escapeHTML(t('common.whatsapp')) + '</span></a></li>' +
            '<li><a data-contact="email" href="#"><span>' + escapeHTML(contactValue('email')) + '</span></a></li>' +
            '<li><span class="footer-contact-static">' + icon('pin') + '<span data-contact="location">' + escapeHTML(contactValue('location')) + '</span></span></li>' +
            '<li><span class="footer-contact-static">' + icon('clock') + '<span data-contact="hours">' + escapeHTML(contactValue('hours')) + '</span></span></li>' +
          '</ul></div>' +
        '</div>' +
        '<div class="footer-bottom">' +
          '<p>© ' + year + ' ' + escapeHTML(t('brand.name')) + ' — ' + escapeHTML(t('footer.rights')) + '</p>' +
          '<div class="footer-legal"><a href="legal.html#privacy">' + escapeHTML(t('footer.privacy')) + '</a><a href="legal.html#terms">' + escapeHTML(t('footer.terms')) + '</a></div>' +
          '<p class="footer-made">' + escapeHTML(t('footer.madeIn')) + '</p>' +
        '</div>' +
      '</div>';
  }

  function closeMobileMenu() {
    var menu = $('#mobile-menu');
    var toggle = $('.nav-toggle');
    var header = $('.site-header');
    if (!menu || !toggle) return;
    menu.hidden = true;
    toggle.setAttribute('aria-expanded', 'false');
    toggle.setAttribute('aria-label', t('nav.menuOpen'));
    if (header) header.classList.remove('menu-open');
  }

  function toggleMobileMenu() {
    var menu = $('#mobile-menu');
    var toggle = $('.nav-toggle');
    var header = $('.site-header');
    if (!menu || !toggle) return;
    var willOpen = menu.hidden;
    menu.hidden = !willOpen;
    toggle.setAttribute('aria-expanded', String(willOpen));
    toggle.setAttribute('aria-label', t(willOpen ? 'nav.menuClose' : 'nav.menuOpen'));
    if (header) header.classList.toggle('menu-open', willOpen);
  }

  function refreshHeaderState() {
    var header = $('.site-header');
    if (header) header.classList.toggle('is-scrolled', window.scrollY > 8);
  }

  function initChromeEvents() {
    document.addEventListener('click', function (event) {
      var langBtn = event.target.closest('[data-set-lang]');
      if (langBtn) {
        setLang(langBtn.getAttribute('data-set-lang'));
        return;
      }
      var toggle = event.target.closest('.nav-toggle');
      if (toggle) {
        toggleMobileMenu();
        return;
      }
      var header = $('.site-header');
      if (header && header.classList.contains('menu-open') && !event.target.closest('.site-header')) {
        closeMobileMenu();
      }
    });
    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape') closeMobileMenu();
    });
    window.addEventListener('resize', function () {
      if (window.innerWidth > 1080) closeMobileMenu();
    }, { passive: true });
    window.addEventListener('scroll', refreshHeaderState, { passive: true });
    refreshHeaderState();
  }

  /* ---------- Global CTA ---------- */
  function dual(key, tag, cls) {
    var el = tag || 'span';
    var attr = cls ? ' class="' + cls + '"' : '';
    return '<' + el + attr + ' data-lang-block="ar">' + escapeHTML(t(key, null, 'ar')) + '</' + el + '>' +
      '<' + el + attr + ' data-lang-block="en">' + escapeHTML(t(key, null, 'en')) + '</' + el + '>';
  }

  function renderGlobalCta() {
    var host = $('#global-cta');
    if (!host) return;
    var points = ['cta.point1', 'cta.point2', 'cta.point3'].map(function (key) {
      return '<li>' + icon('check') + '<span>' + dual(key) + '</span></li>';
    }).join('');
    host.innerHTML =
      '<section class="section cta-section" aria-labelledby="cta-title">' +
        '<div class="container"><div class="cta-panel reveal">' +
          '<div class="cta-copy">' +
            '<p class="eyebrow eyebrow--light">' + dual('cta.eyebrow') + '</p>' +
            '<h2 id="cta-title">' + dual('cta.title') + '</h2>' +
            '<p class="cta-lead">' + dual('cta.lead') + '</p>' +
            '<div class="cta-actions">' +
              '<a class="btn btn-gold btn-lg" href="contact.html">' + icon('calendar') + '<span>' + dual('cta.primary') + '</span>' + icon('arrow', 'flip-rtl') + '</a>' +
              '<a class="btn btn-ghost-light btn-lg" href="demo.html">' + icon('spark') + '<span>' + dual('cta.secondary') + '</span></a>' +
            '</div>' +
          '</div>' +
          '<ul class="cta-points">' + points + '</ul>' +
        '</div></div>' +
      '</section>';
  }

  /* ---------- Pricing (rendered from config.js) ---------- */
  function priceCard(pkg, compact) {
    var id = escapeHTML(pkg.id || '');
    var name = escapeHTML(pick(pkg.name));
    var tagline = escapeHTML(pick(pkg.tagline));
    var bestFor = escapeHTML(pick(pkg.bestFor));
    var duration = escapeHTML(pick(pkg.duration));
    var price = Number(pkg.price || 0).toLocaleString('en-US');
    var features = Array.isArray(pick(pkg.features)) ? pick(pkg.features) : [];
    if (compact) features = features.slice(0, 4);

    var featureList = features.map(function (f) {
      return '<li>' + icon('check') + '<span>' + escapeHTML(f) + '</span></li>';
    }).join('');

    return '<article class="price-card' + (pkg.featured ? ' is-featured' : '') + ' reveal" id="package-' + id + '" data-delay="' + (pkg.featured ? '1' : '0') + '">' +
      (pkg.featured ? '<div class="price-badge">' + icon('spark') + '<span>' + escapeHTML(t('pricing.badge')) + '</span></div>' : '') +
      '<div class="price-head">' +
        '<h3>' + name + '</h3>' +
        '<p class="price-tagline">' + tagline + '</p>' +
      '</div>' +
      '<div class="price-amount">' +
        (pkg.priceFrom ? '<span class="price-from">' + escapeHTML(t('pricing.from')) + '</span>' : '') +
        '<strong>' + price + '</strong><span class="price-currency">' + escapeHTML(t('pricing.currency')) + '</span>' +
        '<span class="price-once">' + escapeHTML(t('pricing.once')) + '</span>' +
      '</div>' +
      '<p class="price-bestfor"><span>' + escapeHTML(t('pricing.bestFor')) + ':</span> ' + bestFor + '</p>' +
      '<div class="price-divider"></div>' +
      '<div class="price-duration">' + icon('clock') + '<span><small>' + escapeHTML(t('pricing.durationLabel')) + '</small><strong>' + duration + '</strong></span></div>' +
      '<p class="price-includes">' + escapeHTML(t('pricing.includes')) + '</p>' +
      '<ul class="price-features">' + featureList + '</ul>' +
      '<a class="btn ' + (pkg.featured ? 'btn-gold' : 'btn-primary') + ' btn-block price-cta" href="contact.html?service=package-' + id + '">' +
        '<span>' + escapeHTML(t('pricing.cta')) + '</span>' + icon('arrow', 'flip-rtl') +
      '</a>' +
    '</article>';
  }

  function renderPricing() {
    $$('[data-pricing]').forEach(function (host) {
      var compact = host.getAttribute('data-pricing') === 'compact';
      var packages = Array.isArray(CFG.packages) ? CFG.packages : [];
      host.innerHTML = packages.map(function (pkg) { return priceCard(pkg, compact); }).join('');
    });
    initReveal();
  }

  /* ---------- Founding-clients offer banner (config.offer) ---------- */
  function renderOffer() {
    var o = CFG.offer;
    var hosts = $$('[data-offer]');
    if (!hosts.length && PAGE === 'pricing' && o && o.enabled) {
      var anchor = $('[data-pricing]');
      if (anchor && anchor.parentNode) {
        var created = document.createElement('div');
        created.setAttribute('data-offer', '');
        anchor.parentNode.insertBefore(created, anchor);
        hosts = [created];
      }
    }
    hosts.forEach(function (host) {
      if (!o || !o.enabled) { host.innerHTML = ''; return; }
      var total = Number(o.slotsTotal || 0);
      var left = Math.max(0, total - Number(o.slotsTaken || 0));
      var vars = { total: total, left: left, days: Number(o.bonusSupportDays || 0) };
      var perks = ['offer.perk1', 'offer.perk2', 'offer.perk3'].map(function (key) {
        return '<li>' + icon('check') + '<span>' + escapeHTML(t(key, vars)) + '</span></li>';
      }).join('');
      host.innerHTML =
        '<aside class="offer-banner" aria-labelledby="offer-title">' +
          '<div class="offer-copy">' +
            '<h3 id="offer-title">' + icon('star') + '<span>' + escapeHTML(t('offer.title')) + '</span></h3>' +
            '<p>' + escapeHTML(t('offer.text', vars)) + '</p>' +
            '<ul class="offer-perks">' + perks + '</ul>' +
          '</div>' +
          '<div class="offer-side">' +
            '<p class="offer-slots">' + escapeHTML(left > 0 ? t('offer.slots', vars) : t('offer.full')) + '</p>' +
            '<a class="btn btn-gold" href="contact.html?service=general"><span>' + escapeHTML(t('offer.cta')) + '</span>' + icon('arrow', 'flip-rtl') + '</a>' +
          '</div>' +
        '</aside>';
    });
  }

  /* ---------- i18n application + language switch ---------- */
  function applyI18n(root) {
    var scope = root || document;
    $$('[data-i18n]', scope).forEach(function (el) {
      var v = t(el.getAttribute('data-i18n'));
      if (typeof v === 'string') el.textContent = v;
    });
    $$('[data-i18n-placeholder]', scope).forEach(function (el) {
      el.setAttribute('placeholder', t(el.getAttribute('data-i18n-placeholder')));
    });
    $$('[data-i18n-aria-label]', scope).forEach(function (el) {
      el.setAttribute('aria-label', t(el.getAttribute('data-i18n-aria-label')));
    });
    $$('[data-i18n-title]', scope).forEach(function (el) {
      el.setAttribute('title', t(el.getAttribute('data-i18n-title')));
    });
    $$('[data-i18n-content]', scope).forEach(function (el) {
      el.setAttribute('content', t(el.getAttribute('data-i18n-content')));
    });
  }

  function refreshContactBindings() {
    $$('[data-contact]').forEach(function (el) {
      var key = el.getAttribute('data-contact');
      if (key === 'email') {
        var email = contactValue('email');
        if (el.tagName === 'A') el.setAttribute('href', 'mailto:' + email);
        var span = el.querySelector('span') || el;
        span.textContent = email;
      } else if (key === 'phoneDisplay') {
        var phone = contactValue('phoneDisplay');
        if (el.tagName === 'A') el.setAttribute('href', 'tel:' + phone.replace(/\s+/g, ''));
        var pspan = el.querySelector('span') || el;
        pspan.textContent = phone;
      } else if (key === 'location' || key === 'hours') {
        var target = el.querySelector('[data-contact-text]') || el;
        target.textContent = contactValue(key);
      }
    });
  }

  function refreshStaticWaLinks() {
    $$('a[data-wa-generic]').forEach(function (a) {
      a.setAttribute('href', waLink(t('wa.generic')));
      a.setAttribute('aria-label', t('wa.float'));
    });
  }

  function setLang(lang, persist) {
    if (LANGS.indexOf(lang) === -1) return;
    currentLang = lang;
    var html = document.documentElement;
    html.lang = lang;
    html.dir = lang === 'ar' ? 'rtl' : 'ltr';
    html.dataset.lang = lang;
    if (persist !== false) {
      try { localStorage.setItem('masar_lang', lang); } catch (e) { /* storage blocked */ }
    }
    closeMobileMenu();
    applyI18n();
    renderHeader();
    renderFooter();
    renderGlobalCta();
    refreshContactBindings();
    refreshStaticWaLinks();
    renderPricing();
    renderOffer();
    populateServiceSelect();
    if (lastContact) renderContactSuccess(lastContact.result, lastContact.payload, true);
    if (lastContactError) renderContactError(lastContactError.error, lastContactError.payload, true);
    initReveal();
    document.dispatchEvent(new CustomEvent('masar:langchange', { detail: { lang: lang } }));
  }

  /* ---------- Lead payload, demo fallback, submission ---------- */
  function makeRequestId() {
    try {
      if (window.crypto && typeof window.crypto.randomUUID === 'function') return window.crypto.randomUUID();
    } catch (e) { /* ignore */ }
    return 'req-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
  }

  function buildPayload(data) {
    return {
      requestId: makeRequestId(),
      lang: currentLang,
      requestType: data.requestType || 'contact',
      programKey: data.programKey || '',
      program: data.program || '',
      name: String(data.name || '').trim(),
      phone: String(data.phone || '').trim(),
      email: String(data.email || '').trim(),
      notes: String(data.notes || '').trim(),
      consent: true,
      website: data.website || '',
      source: data.source || PAGE || 'site',
      preset: data.preset || (PAGE === 'agent' || PAGE === 'demo' ? getDemoPreset() : ''),
      pageUrl: window.location.href,
      submittedAt: new Date().toISOString(),
      client: 'masar-static-v1'
    };
  }

  function localRef() {
    var d = new Date();
    var pad = function (n) { return String(n).padStart(2, '0'); };
    var stamp = String(d.getFullYear()).slice(2) + pad(d.getMonth() + 1) + pad(d.getDate());
    return 'DEMO-' + stamp + '-' + String(Math.floor(1000 + Math.random() * 9000));
  }

  function localDemoSubmit(payload) {
    return new Promise(function (resolve) {
      window.setTimeout(function () {
        var ref = localRef();
        try {
          var key = 'masar_demo_leads';
          var list = JSON.parse(localStorage.getItem(key) || '[]');
          if (!Array.isArray(list)) list = [];
          var copy = Object.assign({}, payload, { website: '' });
          delete copy.website;
          list.unshift(Object.assign({ ref: ref, mode: 'demo' }, copy));
          localStorage.setItem(key, JSON.stringify(list.slice(0, 20)));
        } catch (e) { /* storage may be blocked */ }
        resolve({
          ok: true,
          ref: ref,
          saved: true,
          mode: 'demo',
          status: 'demo',
          alerts: { sheets: 'demo', email: 'demo', telegram: 'demo' },
          whatsapp: { admin: waLink(buildLeadMessage(payload, ref), getWhatsAppNumber()), reply: '' }
        });
      }, 520);
    });
  }

  function submitError(code, details) {
    var err = new Error(code);
    err.code = code;
    err.details = details || null;
    return err;
  }

  function submitLead(payload) {
    var endpoint = String((CFG.api && CFG.api.endpoint) || '').trim();
    if (!endpoint || /^PASTE|^YOUR_|^https?:\/\/example/i.test(endpoint)) {
      return localDemoSubmit(payload);
    }
    var controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timeoutMs = Number((CFG.api && CFG.api.timeoutMs) || 15000);
    var timer = controller ? window.setTimeout(function () { controller.abort(); }, timeoutMs) : null;

    return fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(Object.assign({}, payload, { token: (CFG.api && CFG.api.token) || '' })),
      redirect: 'follow',
      signal: controller ? controller.signal : undefined
    }).then(function (response) {
      return response.text().then(function (text) {
        var data = null;
        try { data = JSON.parse(text); } catch (e) { data = null; }
        var failCode = 'network';
        if (data && data.code === 'VALIDATION') failCode = 'validation';
        else if (data && data.code === 'RATE_LIMIT') failCode = 'rate_limit';
        if (!response.ok) throw submitError(failCode, data);
        if (!data || data.ok !== true) {
          if (data && data.code === 'VALIDATION') throw submitError('validation', data);
          if (data && data.code === 'RATE_LIMIT') throw submitError('rate_limit', data);
          throw submitError('invalid', data);
        }
        if (!data.whatsapp || !data.whatsapp.admin) {
          data.whatsapp = data.whatsapp || {};
          data.whatsapp.admin = waLink(buildLeadMessage(payload, data.ref), getWhatsAppNumber());
        }
        if (!data.mode) data.mode = 'live';
        return data;
      });
    }).catch(function (err) {
      if (err && err.name === 'AbortError') throw submitError('timeout');
      if (err && err.code) throw err;
      throw submitError('network');
    }).finally(function () {
      if (timer) window.clearTimeout(timer);
    });
  }

  function errorKeyFor(err) {
    var code = err && err.code;
    if (code === 'rate_limit') return 'rateLimit';
    if (code === 'network' || code === 'timeout' || code === 'validation') return code;
    return 'generic';
  }

  function buildLeadMessage(payload, ref) {
    var isAr = (payload.lang || currentLang) === 'ar';
    var notes = String(payload.notes || '').replace(/\s+/g, ' ').trim();
    if (notes.length > 150) notes = notes.slice(0, 150).trim() + '…';
    var program = payload.program || (payload.programKey ? t('topics.' + payload.programKey, null, payload.lang || currentLang) : '') || '—';
    var lines = isAr
      ? [
          'طلب جديد — مسار الأعمال الذكي',
          'المرجع: ' + (ref || '—'),
          'البرنامج / الخدمة: ' + program,
          'الاسم: ' + payload.name,
          'واتساب: ' + payload.phone,
          'البريد: ' + payload.email,
          'ملاحظات: ' + (notes || '—'),
          'اللغة: العربية'
        ]
      : [
          'New request — Masar Business Systems',
          'Reference: ' + (ref || '—'),
          'Programme / service: ' + program,
          'Name: ' + payload.name,
          'WhatsApp: ' + payload.phone,
          'Email: ' + payload.email,
          'Notes: ' + (notes || '—'),
          'Language: English'
        ];
    return lines.join('\n');
  }

  /* ---------- Contact form (contact.html) ---------- */
  function topicKeys() {
    var topics = I18N[currentLang] && I18N[currentLang].topics ? I18N[currentLang].topics : {};
    return Object.keys(topics);
  }

  function populateServiceSelect() {
    var select = $('#cf-topic');
    if (!select) return;
    var previous = select.value;
    var keys = topicKeys();
    select.innerHTML = '<option value="">' + escapeHTML(t('contactUi.selectPlaceholder')) + '</option>' +
      keys.map(function (key) {
        return '<option value="' + escapeHTML(key) + '">' + escapeHTML(t('topics.' + key)) + '</option>';
      }).join('');
    if (previous && keys.indexOf(previous) !== -1) select.value = previous;
  }

  function preselectContactTopic() {
    var select = $('#cf-topic');
    if (!select) return;
    var params = new URLSearchParams(window.location.search);
    var keys = topicKeys();
    var wanted = params.get('service') || params.get('package') || '';
    if (params.get('topic') === 'demo') wanted = 'demo-request';
    else if (!wanted && params.get('topic')) wanted = params.get('topic');
    if (['launch', 'growth', 'integrated'].indexOf(wanted) !== -1) wanted = 'package-' + wanted;
    if (wanted && keys.indexOf(wanted) !== -1) select.value = wanted;
  }

  function setFieldError(form, key, message) {
    var errEl = form.querySelector('[data-error-for="' + key + '"]');
    if (errEl) {
      errEl.textContent = message || '';
      errEl.hidden = !message;
    }
    var field = form.querySelector('[name="' + key + '"]');
    if (field) {
      if (message) field.setAttribute('aria-invalid', 'true');
      else field.removeAttribute('aria-invalid');
    }
  }

  function clearFormErrors(form) {
    $$('[data-error-for]', form).forEach(function (el) { el.hidden = true; el.textContent = ''; });
    $$('[aria-invalid]', form).forEach(function (el) { el.removeAttribute('aria-invalid'); });
  }

  function setContactSubmitting(form, submitting) {
    form.dataset.submitting = submitting ? '1' : '0';
    var btn = form.querySelector('button[type="submit"]');
    if (!btn) return;
    btn.disabled = submitting;
    var label = btn.querySelector('[data-submit-label]');
    if (label) label.textContent = submitting ? t('contactUi.submitting') : t('contactUi.submit');
    btn.classList.toggle('is-loading', submitting);
  }

  function renderContactSuccess(result, payload, keepScroll) {
    var form = $('#contact-form');
    var panel = $('#contact-success');
    if (!form || !panel) return;
    form.hidden = true;
    panel.hidden = false;
    var formHead = form.closest('.form-card') ? form.closest('.form-card').querySelector('.form-card-head') : null;
    if (formHead) formHead.hidden = true;
    var refEl = $('#cs-ref');
    if (refEl) refEl.textContent = result.ref || '—';
    var demoNote = $('#cs-demo-note');
    if (demoNote) demoNote.hidden = result.mode !== 'demo';
    var alerts = result.alerts || {};
    var partial = result.mode !== 'demo' && (alerts.email === 'failed' || alerts.telegram === 'failed');
    var partialEl = $('#cs-partial');
    if (partialEl) partialEl.hidden = !partial;
    var waBtn = $('#cs-whatsapp');
    if (waBtn) waBtn.setAttribute('href', (result.whatsapp && result.whatsapp.admin) || waLink(buildLeadMessage(payload, result.ref)));
    if (!keepScroll) scrollToEl(panel, 'center');
  }

  function renderContactError(err, payload, keepScroll) {
    var box = $('#contact-error');
    if (!box) return;
    box.hidden = false;
    var title = $('#ce-title');
    if (title) title.textContent = t('contactUi.errorTitle');
    var msg = $('#ce-message');
    if (msg) msg.textContent = t('contactUi.errors.' + errorKeyFor(err));
    var link = $('#ce-whatsapp');
    if (link) link.setAttribute('href', waLink(buildLeadMessage(payload, null)));
    if (!keepScroll) scrollToEl(box, 'nearest');
  }

  function initContactForm() {
    var form = $('#contact-form');
    if (!form) return;
    populateServiceSelect();
    preselectContactTopic();

    // Clear a field error as soon as the visitor edits it.
    form.addEventListener('input', function (event) {
      var field = event.target;
      if (field && field.name) setFieldError(form, field.name, '');
    });
    form.addEventListener('change', function (event) {
      var field = event.target;
      if (field && field.name) setFieldError(form, field.name, '');
    });

    form.addEventListener('submit', function (event) {
      event.preventDefault();
      if (form.dataset.submitting === '1') return;
      clearFormErrors(form);
      var errorBox = $('#contact-error');
      if (errorBox) errorBox.hidden = true;

      var name = form.elements.name.value;
      var phone = form.elements.phone.value;
      var email = form.elements.email.value;
      var topic = form.elements.topic.value;
      var message = form.elements.message.value;
      var consent = form.elements.consent.checked;
      var valid = true;

      if (!validName(name)) { setFieldError(form, 'name', t('contactUi.errors.name')); valid = false; }
      if (!validPhone(phone)) { setFieldError(form, 'phone', t('contactUi.errors.phone')); valid = false; }
      if (!validEmail(email)) { setFieldError(form, 'email', t('contactUi.errors.email')); valid = false; }
      if (!topic || topicKeys().indexOf(topic) === -1) { setFieldError(form, 'topic', t('contactUi.errors.topic')); valid = false; }
      if (!consent) { setFieldError(form, 'consent', t('contactUi.errors.consent')); valid = false; }

      if (!valid) {
        var firstInvalid = form.querySelector('[aria-invalid="true"]');
        if (firstInvalid) {
          firstInvalid.focus({ preventScroll: true });
          scrollToEl(firstInvalid.closest('.field') || firstInvalid, 'center');
        }
        return;
      }

      var payload = buildPayload({
        requestType: topic.indexOf('package-') === 0 ? 'package' : (topic === 'demo-request' ? 'demo' : 'contact'),
        programKey: topic,
        program: t('topics.' + topic),
        name: name,
        phone: phone,
        email: email,
        notes: message,
        source: 'contact-form',
        website: form.elements.hp_field ? form.elements.hp_field.value : ''
      });

      setContactSubmitting(form, true);
      lastContactError = null;
      submitLead(payload).then(function (result) {
        lastContact = { result: result, payload: payload };
        renderContactSuccess(result, payload, false);
      }).catch(function (err) {
        lastContactError = { error: err, payload: payload };
        renderContactError(err, payload, false);
      }).finally(function () {
        setContactSubmitting(form, false);
      });
    });

    var newBtn = $('#cs-new');
    if (newBtn) {
      newBtn.addEventListener('click', function () {
        lastContact = null;
        form.reset();
        clearFormErrors(form);
        var panel = $('#contact-success');
        if (panel) panel.hidden = true;
        form.hidden = false;
        var formHead = form.closest('.form-card') ? form.closest('.form-card').querySelector('.form-card-head') : null;
        if (formHead) formHead.hidden = false;
        populateServiceSelect();
        var first = form.querySelector('input, select, textarea');
        if (first) first.focus();
      });
    }
  }

  /* ---------- Reveal on scroll ---------- */
  var revealObserver = null;

  function initReveal() {
    var els = $$('.reveal:not(.is-visible)');
    if (!els.length) return;
    if (!('IntersectionObserver' in window) || prefersReducedMotion()) {
      els.forEach(function (el) { el.classList.add('is-visible'); });
      return;
    }
    if (!revealObserver) {
      revealObserver = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            revealObserver.unobserve(entry.target);
          }
        });
      }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    }
    els.forEach(function (el) { revealObserver.observe(el); });
  }

  /* ---------- Floating WhatsApp button ---------- */
  function renderWhatsAppFloat() {
    if ($('.wa-float')) return;
    var a = document.createElement('a');
    a.className = 'wa-float';
    a.target = '_blank';
    a.rel = 'noopener';
    a.setAttribute('data-wa-generic', '');
    a.innerHTML = icon('whatsapp', 'icon--wa') + '<span class="wa-float-label" data-i18n="wa.float"></span>';
    document.body.appendChild(a);
  }

  /* ---------- Init ---------- */
  function init() {
    injectSprite();
    applyI18n();
    renderHeader();
    renderFooter();
    renderGlobalCta();
    refreshContactBindings();
    refreshStaticWaLinks();
    renderPricing();
    renderOffer();
    initContactForm();
    initChromeEvents();
    initReveal();
    renderWhatsAppFloat();
    refreshStaticWaLinks();
    applyI18n();
  }

  // Public API shared with agent.js and inline page scripts
  window.Masar = {
    t: t,
    pick: pick,
    icon: icon,
    waLink: waLink,
    escapeHTML: escapeHTML,
    digitsOnly: digitsOnly,
    validName: validName,
    validPhone: validPhone,
    validEmail: validEmail,
    buildPayload: buildPayload,
    buildLeadMessage: buildLeadMessage,
    submitLead: submitLead,
    errorKeyFor: errorKeyFor,
    getLang: function () { return currentLang; },
    getConfig: function () { return CFG; },
    prefersReducedMotion: prefersReducedMotion,
    scrollToEl: scrollToEl,
    logoMark: logoMark,
    getDemoPreset: getDemoPreset,
    getDemoBusiness: getDemoBusiness,
    getTrafficSource: getTrafficSource
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
