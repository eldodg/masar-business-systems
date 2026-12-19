/* ============================================================
   مسار الأعمال الذكي — وكيل الاستقبال والتسجيل التفاعلي
   Masar Business Systems — smart intake agent (demo.html only)
   Supports ?preset=education | fitness | branches | general
   Depends on window.Masar (app.js), config.js, i18n.js
   ============================================================ */
(function () {
  'use strict';

  var M = window.Masar;
  var root = document.getElementById('agent-app');
  if (!M || !root) return;

  var t = M.t;
  var icon = M.icon;
  var esc = M.escapeHTML;

  var els = {
    log: document.getElementById('agent-log'),
    composer: document.getElementById('agent-composer'),
    ticket: document.getElementById('agent-ticket'),
    progress: document.getElementById('agent-progress'),
    progressBar: document.getElementById('agent-progress-bar'),
    hp: document.getElementById('agent-hp'),
    tabs: document.getElementById('preset-tabs')
  };
  if (!els.log || !els.composer || !els.ticket) return;

  /* ---------- Flow definitions ---------- */
  var TAIL = ['name', 'phone', 'email', 'notes', 'consent'];
  var PRESET_ORDER = ['education', 'fitness', 'branches', 'general'];

  var INTENTS = ['training', 'service', 'other'];
  var PROGRAMS = {
    training: ['short-course', 'professional-program', 'student-track', 'education-consult'],
    service: ['landing', 'agent', 'data', 'mvp', 'integrated'],
    other: ['pricing', 'partnership', 'general']
  };
  var INTENT_ICONS = { training: 'grad', service: 'layout', other: 'message' };

  var BRANCHES = {
    eg: ['eg-cairo', 'eg-alex'],
    sa: ['sa-riyadh', 'sa-jeddah'],
    ae: ['ae-dubai', 'ae-abudhabi']
  };
  var BRANCH_TABS = {
    'eg-cairo': 'EG-Cairo', 'eg-alex': 'EG-Alexandria',
    'sa-riyadh': 'SA-Riyadh', 'sa-jeddah': 'SA-Jeddah',
    'ae-dubai': 'AE-Dubai', 'ae-abudhabi': 'AE-AbuDhabi'
  };

  function isFranchise(s) { return s.answers.audience === 'franchise'; }

  var FLOWS = {
    general: {
      sandbox: false,
      steps: ['intent', 'program'].concat(TAIL),
      choices: {
        intent: INTENTS,
        program: function (s) { return PROGRAMS[s.answers.intent] || []; }
      },
      icons: INTENT_ICONS
    },
    education: {
      sandbox: true,
      steps: ['audience', 'level', 'slot'].concat(TAIL),
      choices: {
        audience: ['parent', 'student', 'franchise'],
        level: function (s) { return isFranchise(s) ? ['f-open', 'f-info'] : ['primary', 'prep', 'secondary', 'courses']; },
        slot: function (s) { return isFranchise(s) ? ['call-am', 'call-pm'] : ['weekday', 'weekend', 'online']; }
      },
      icons: { parent: 'users', student: 'grad', franchise: 'layers' },
      alt: isFranchise
    },
    fitness: {
      sandbox: true,
      steps: ['goal', 'branch', 'time'].concat(TAIL),
      choices: {
        goal: ['transformation', 'challenge', 'membership'],
        branch: ['downtown', 'north', 'west'],
        time: ['morning', 'afternoon', 'evening']
      },
      icons: { transformation: 'target', challenge: 'zap', membership: 'star' }
    },
    branches: {
      sandbox: true,
      steps: ['country', 'branch', 'kind'].concat(TAIL),
      choices: {
        country: ['eg', 'sa', 'ae'],
        branch: function (s) { return BRANCHES[s.answers.country] || []; },
        kind: ['register', 'info', 'support']
      },
      icons: { eg: 'globe', sa: 'globe', ae: 'globe' }
    }
  };

  var presetId = M.getDemoPreset();
  if (!FLOWS[presetId]) presetId = 'general';

  var state = null;
  var busy = false;
  var sending = false;
  var flowToken = 0;
  var typingRow = null;

  function flow() { return FLOWS[presetId]; }
  function steps() { return flow().steps; }

  function createState() {
    flowToken += 1;
    return {
      token: flowToken,
      step: steps()[0],
      answers: {},
      name: '',
      phone: '',
      email: '',
      notes: '',
      consent: false,
      done: false,
      ref: '',
      mode: null,   // 'live' | 'demo' (real submit) | 'sim' (browser-only simulation)
      result: null,
      waAdmin: '',
      error: null
    };
  }
  state = createState();

  /* ---------- Small helpers ---------- */
  function tx(path, vars) {
    var v = t(path, vars);
    return v === path ? '' : v;
  }

  function agentName() {
    var cfg = M.getConfig();
    var demo = cfg.demo || {};
    if (M.getLang() === 'ar') return demo.agentNameAr || t('agent.nameFallback');
    return demo.agentNameEn || t('agent.nameFallback');
  }

  function bizName() {
    return M.getDemoBusiness() || tx('presets.' + presetId + '.persona');
  }

  function trafficLabel() {
    var s = M.getTrafficSource();
    return s ? [s.source, s.medium, s.campaign].filter(Boolean).join(' / ') : '';
  }

  function choiceKeys(step) {
    var c = flow().choices && flow().choices[step];
    if (c === undefined) return null;
    return typeof c === 'function' ? c(state) : c;
  }

  function isChoiceStep(step) {
    return !!(flow().choices && flow().choices[step] !== undefined);
  }

  function optLabel(step, key) {
    if (presetId === 'general') return t((step === 'intent' ? 'agent.intents.' : 'agent.programs.') + key);
    return t('presets.' + presetId + '.options.' + step + '.' + key);
  }

  function optHint(step, key) {
    if (presetId === 'general') return step === 'intent' ? tx('agent.intentHints.' + key) : '';
    return tx('presets.' + presetId + '.hints.' + step + '.' + key);
  }

  function routing() {
    var a = state.answers;
    var base = 'presets.' + presetId;
    if (presetId === 'education' && a.audience) {
      return { route: t(base + '.routes.' + (a.audience === 'franchise' ? 'partnerships' : 'admissions')), tab: '' };
    }
    if (presetId === 'fitness' && a.branch) {
      return { route: t(base + '.routes.manager', { branch: optLabel('branch', a.branch) }), tab: '' };
    }
    if (presetId === 'branches' && a.branch) {
      return { route: t(base + '.routes.desk', { branch: optLabel('branch', a.branch) }), tab: BRANCH_TABS[a.branch] || '' };
    }
    return null;
  }

  function simRef(tab) {
    var d = new Date();
    var pad = function (n) { return String(n).padStart(2, '0'); };
    var stamp = String(d.getFullYear()).slice(2) + pad(d.getMonth() + 1) + pad(d.getDate());
    return (tab ? tab.toUpperCase() : 'SBX') + '-' + stamp + '-' + String(Math.floor(1000 + Math.random() * 9000));
  }

  /* ---------- Chat transcript ---------- */
  function scrollLog() {
    window.requestAnimationFrame(function () {
      if (!els.log) return;
      els.log.scrollTop = els.log.scrollHeight;
    });
  }

  function addMessage(role, text) {
    var row = document.createElement('div');
    row.className = 'msg msg--' + role;
    if (role === 'agent') {
      var avatar = document.createElement('span');
      avatar.className = 'msg-avatar';
      avatar.innerHTML = icon('spark');
      row.appendChild(avatar);
    }
    var bubble = document.createElement('div');
    bubble.className = 'msg-bubble';
    bubble.textContent = text;
    row.appendChild(bubble);
    els.log.appendChild(row);
    scrollLog();
    return row;
  }

  function hideTyping() {
    if (typingRow && typingRow.parentNode) typingRow.parentNode.removeChild(typingRow);
    typingRow = null;
  }

  function showTyping(text) {
    hideTyping();
    var row = document.createElement('div');
    row.className = 'msg msg--agent msg--typing';
    row.innerHTML = '<span class="msg-avatar">' + icon('spark') + '</span>' +
      '<div class="msg-bubble"><span class="typing-dots" aria-hidden="true"><i></i><i></i><i></i></span><span class="typing-text"></span></div>';
    row.querySelector('.typing-text').textContent = text || t('agent.typing');
    els.log.appendChild(row);
    typingRow = row;
    scrollLog();
  }

  /* ---------- Step prompts ---------- */
  function promptFor(step) {
    var idx = steps().indexOf(step);
    if (presetId === 'general') {
      return step === 'intent' ? t('agent.greeting') : t('agent.q.' + step);
    }
    var base = 'presets.' + presetId;
    if (idx === 0) return t(base + '.greeting', { biz: bizName() });
    if (step === 'consent') return t('demoUi.qReview');
    if (idx < 3) {
      var alt = flow().alt && flow().alt(state) ? tx(base + '.steps.' + step + '.qAlt') : '';
      return alt || t(base + '.steps.' + step + '.q');
    }
    return t('agent.q.' + step);
  }

  function nextStep(step) {
    var list = steps();
    var i = list.indexOf(step);
    return i >= 0 && i < list.length - 1 ? list[i + 1] : null;
  }

  /* ---------- Progress + live ticket ---------- */
  function statusText() {
    if (state.done) {
      if (state.mode === 'sim') return t('demoUi.statusSim');
      return t('agent.ticket.' + (state.mode === 'demo' ? 'statusDemo' : 'statusSubmitted'));
    }
    if (sending) return t('agent.ticket.statusSending');
    if (state.error) return t('agent.ticket.statusError');
    return t('agent.ticket.statusFilling');
  }

  function statusClass() {
    if (state.done) return 'is-success';
    if (sending) return 'is-sending';
    if (state.error) return 'is-error';
    return 'is-filling';
  }

  function updateProgress() {
    var pct;
    if (state.done) pct = 100;
    else if (sending) pct = 92;
    else {
      var i = steps().indexOf(state.step);
      pct = i > 0 ? Math.round((i / steps().length) * 100) : 4;
    }
    if (els.progressBar) els.progressBar.style.width = pct + '%';
    if (els.progress) els.progress.setAttribute('aria-valuenow', String(pct));
  }

  function alertStates() {
    if (state.done) {
      if (state.mode === 'sim' || state.mode === 'demo') return ['demo', 'demo', 'demo'];
      var a = (state.result && state.result.alerts) || {};
      return ['sent', a.email || 'skipped', a.telegram || 'skipped'];
    }
    return ['waiting', 'waiting', 'waiting'];
  }

  function ticketRows() {
    var langLabel = M.getLang() === 'ar' ? t('agent.langAr') : t('agent.langEn');
    var notesShort = state.notes ? (state.notes.length > 150 ? state.notes.slice(0, 150) + '…' : state.notes) : '';
    var rows = [];

    if (presetId === 'general') {
      var a = state.answers;
      rows.push({ label: t('agent.ticket.requestType'), value: a.intent ? t('agent.intents.' + a.intent) : '' });
      rows.push({ label: t('agent.ticket.program'), value: a.program ? t('agent.programs.' + a.program) : '' });
    } else {
      steps().slice(0, 3).forEach(function (step) {
        var key = state.answers[step];
        rows.push({ label: t('presets.' + presetId + '.steps.' + step + '.label'), value: key ? optLabel(step, key) : '' });
      });
      var r = routing();
      rows.push({ label: t('demoUi.routedTo'), value: r ? r.route : '' });
      if (r && r.tab) rows.push({ label: t('demoUi.sheetTab'), value: r.tab, ltr: true });
    }

    rows.push({ label: t('agent.ticket.name'), value: state.name });
    rows.push({ label: t('agent.ticket.phone'), value: state.phone, ltr: true });
    rows.push({ label: t('agent.ticket.email'), value: state.email, ltr: true });
    rows.push({ label: t('agent.ticket.notes'), value: notesShort });
    rows.push({ label: t('agent.ticket.language'), value: langLabel });
    if (presetId !== 'general') {
      rows.push({ label: t('demoUi.source'), value: trafficLabel() || t('demoUi.sourceDirect'), ltr: !!trafficLabel() });
    }
    return rows;
  }

  function updateTicket() {
    var ref = state.done && state.ref ? state.ref : '—';
    var rowsHTML = ticketRows().map(function (row) {
      var valueHTML = row.value
        ? '<dd' + (row.ltr ? ' dir="ltr"' : '') + '>' + esc(row.value) + '</dd>'
        : '<dd class="ticket-empty">' + esc(t('agent.ticket.empty')) + '</dd>';
      return '<div class="ticket-row"><dt>' + esc(row.label) + '</dt>' + valueHTML + '</div>';
    }).join('');

    var alerts = alertStates();
    var alertKeys = ['sheets', 'email', 'telegram'];
    var alertIcons = ['database', 'mail', 'send'];
    var alertsHTML = alerts.map(function (status, i) {
      var cls = 'alert-state alert-state--' + status;
      return '<div class="alert-item ' + cls + '"><span class="alert-icon">' + icon(alertIcons[i]) + '</span>' +
        '<span class="alert-name">' + esc(t('agent.ticket.' + alertKeys[i])) + '</span>' +
        '<span class="alert-value">' + esc(t('agent.ticket.' + status)) + '</span></div>';
    }).join('');

    var alertsTitle = (presetId !== 'general' && tx('presets.' + presetId + '.alertsTitle')) || t('agent.ticket.alertsTitle');

    els.ticket.innerHTML =
      '<div class="ticket-top">' +
        '<div><p class="ticket-eyebrow">' + icon('file') + '<span>' + esc(t('agent.ticket.live')) + '</span></p>' +
        '<h2>' + esc(t('agent.ticket.title')) + '</h2></div>' +
        '<span class="ticket-status ticket-status--' + statusClass() + '">' + esc(statusText()) + '</span>' +
      '</div>' +
      '<div class="ticket-ref"><span>' + esc(t('agent.ticket.ref')) + '</span><strong dir="ltr">' + esc(ref) + '</strong></div>' +
      '<dl class="ticket-list">' + rowsHTML + '</dl>' +
      '<div class="ticket-alerts"><p>' + esc(alertsTitle) + '</p><div class="alert-grid">' + alertsHTML + '</div></div>' +
      '<p class="ticket-secure">' + icon('lock') + '<span>' + esc(t('agent.ticket.secure')) + '</span></p>';

    updateProgress();
  }

  /* ---------- Composer (input area) ---------- */
  function focusFirstChoice() {
    var first = els.composer.querySelector('button, input, textarea');
    if (first) {
      try { first.focus({ preventScroll: true }); } catch (e) { first.focus(); }
    }
  }

  function disableComposer() {
    Array.prototype.forEach.call(els.composer.querySelectorAll('button, input, textarea'), function (el) {
      el.disabled = true;
    });
  }

  function chooseOption(step, key) {
    if (busy || sending || state.done) return;
    advance(step, key, optLabel(step, key));
  }

  function advance(field, value, displayText) {
    if (busy || sending || state.done) return;
    var token = state.token;
    busy = true;
    if (isChoiceStep(field)) state.answers[field] = value;
    else state[field] = value;
    state.error = null;
    addMessage('user', displayText);
    disableComposer();
    showTyping(t('agent.typing'));
    updateTicket();

    var delay = M.prefersReducedMotion() ? 140 : 380;
    window.setTimeout(function () {
      if (token !== state.token) return;
      hideTyping();
      busy = false;
      var next = nextStep(state.step);
      if (!next) return;
      state.step = next;
      addMessage('agent', promptFor(next));
      renderComposer();
      updateTicket();
    }, delay);
  }

  function renderChoices() {
    var step = state.step;
    var keys = choiceKeys(step) || [];
    var icons = flow().icons || {};
    var html;
    if (step === steps()[0]) {
      html = '<div class="choice-list">' + keys.map(function (key) {
        var hint = optHint(step, key);
        return '<button type="button" class="choice-btn" data-choice="' + esc(key) + '">' +
          (icons[key] ? '<span class="choice-icon">' + icon(icons[key]) + '</span>' : '') +
          '<span class="choice-copy"><strong>' + esc(optLabel(step, key)) + '</strong>' + (hint ? '<small>' + esc(hint) + '</small>' : '') + '</span>' +
          icon('arrow', 'flip-rtl') + '</button>';
      }).join('') + '</div>';
    } else {
      html = '<div class="chips chips--program">' + keys.map(function (key) {
        return '<button type="button" class="chip" data-choice="' + esc(key) + '">' + esc(optLabel(step, key)) + '</button>';
      }).join('') + '</div>';
    }
    els.composer.innerHTML = html;
    Array.prototype.forEach.call(els.composer.querySelectorAll('[data-choice]'), function (btn) {
      btn.addEventListener('click', function () { chooseOption(step, btn.getAttribute('data-choice')); });
    });
  }

  function showComposerError(message, focusSelector) {
    var errEl = els.composer.querySelector('.agent-error');
    if (errEl) {
      errEl.textContent = message;
      errEl.hidden = false;
    }
    if (focusSelector) {
      var field = els.composer.querySelector(focusSelector);
      if (field) field.focus();
    }
  }

  function renderTextStep() {
    var step = state.step;
    var isNotes = step === 'notes';
    var type = step === 'phone' ? 'tel' : (step === 'email' ? 'email' : 'text');
    var autocomplete = step === 'name' ? 'name' : (step === 'phone' ? 'tel' : (step === 'email' ? 'email' : 'off'));
    var inputmode = step === 'phone' ? 'tel' : (step === 'email' ? 'email' : 'text');
    var notesMax = flow().sandbox ? 500 : 800;
    var maxlength = isNotes ? notesMax : (step === 'name' ? 80 : (step === 'phone' ? 24 : 120));
    var labelKey = step === 'name' ? 'contactUi.nameLabel' : (step === 'phone' ? 'contactUi.phoneLabel' : (step === 'email' ? 'contactUi.emailLabel' : 'contactUi.messageLabel'));
    var placeholder = t('agent.placeholders.' + step);
    var value = state[step] || '';

    var fieldHTML = isNotes
      ? '<textarea name="value" rows="2" maxlength="' + maxlength + '" placeholder="' + esc(placeholder) + '" aria-label="' + esc(t(labelKey)) + '">' + esc(value) + '</textarea>'
      : '<input name="value" type="' + type + '" inputmode="' + inputmode + '" autocomplete="' + autocomplete + '" maxlength="' + maxlength + '" value="' + esc(value) + '" placeholder="' + esc(placeholder) + '" aria-label="' + esc(t(labelKey)) + '">';

    els.composer.innerHTML =
      (isNotes ? '<div class="chips chips--skip"><button type="button" class="chip chip--ghost" data-skip-notes>' + icon('check') + '<span>' + esc(t('agent.skipNotes')) + '</span></button></div>' : '') +
      '<form class="composer-form" novalidate autocomplete="on">' +
        '<div class="composer-row">' + fieldHTML +
          '<button type="submit" class="send-btn" aria-label="' + esc(t('common.send')) + '">' + icon('arrow-up') + '</button>' +
        '</div>' +
        '<p class="agent-error" role="alert" hidden></p>' +
      '</form>';

    var form = els.composer.querySelector('form');
    var field = form.querySelector('[name="value"]');
    var skipBtn = els.composer.querySelector('[data-skip-notes]');
    if (skipBtn) {
      skipBtn.addEventListener('click', function () {
        if (busy || sending) return;
        advance('notes', '', t('agent.skipNotes'));
      });
    }
    if (isNotes) {
      field.addEventListener('keydown', function (event) {
        if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
          event.preventDefault();
          form.requestSubmit ? form.requestSubmit() : form.dispatchEvent(new Event('submit', { cancelable: true }));
        }
      });
    }
    form.addEventListener('submit', function (event) {
      event.preventDefault();
      if (busy || sending) return;
      var value = String(field.value || '').trim();
      if (step === 'name' && !M.validName(value)) {
        showComposerError(t('agent.errors.name'), '[name="value"]');
        return;
      }
      if (step === 'phone' && !M.validPhone(value)) {
        showComposerError(t('agent.errors.phone'), '[name="value"]');
        return;
      }
      if (step === 'email' && !M.validEmail(value)) {
        showComposerError(t('agent.errors.email'), '[name="value"]');
        return;
      }
      if (isNotes && value.length > notesMax) {
        showComposerError(t('agent.errors.notes'), '[name="value"]');
        return;
      }
      if (isNotes && value === '') {
        advance('notes', '', t('agent.skipNotes'));
        return;
      }
      advance(step, value, value);
    });
  }

  function consentLabelHTML(textKey) {
    return '<span class="consent-text">' + esc(t(textKey)) + ' <a href="legal.html#privacy" target="_blank" rel="noopener">' + esc(t('agent.consentLink')) + '</a></span>';
  }

  function renderConsentStep() {
    var errorText = state.error ? t('agent.errors.' + state.error) : '';
    var sandbox = !!flow().sandbox;
    var labelHTML = sandbox
      ? consentLabelHTML('demoUi.sandboxConsent')
      : '<span class="consent-text">' + esc(t('agent.consentBefore')) + ' <a href="legal.html#privacy" target="_blank" rel="noopener">' + esc(t('agent.consentLink')) + '</a> ' + esc(t('agent.consentAfter')) + '</span>';

    els.composer.innerHTML =
      '<form class="consent-step" novalidate>' +
        '<label class="check consent-check">' +
          '<input type="checkbox" name="consent"' + (state.consent ? ' checked' : '') + '>' +
          '<span class="check-box" aria-hidden="true">' + icon('check') + '</span>' +
          labelHTML +
        '</label>' +
        '<p class="agent-error" role="alert"' + (errorText ? '' : ' hidden') + '>' + esc(errorText) + '</p>' +
        '<div class="agent-actions">' +
          '<button type="submit" class="btn btn-primary btn-block">' + icon('send') + '<span>' + esc(t(sandbox ? 'demoUi.sandboxSubmit' : 'agent.submit')) + '</span></button>' +
          (sandbox ? '<button type="button" class="btn btn-secondary btn-block" data-simulate>' + icon('spark') + '<span>' + esc(t('demoUi.simulateBtn')) + '</span></button>' : '') +
        '</div>' +
      '</form>';

    var form = els.composer.querySelector('form');
    var checkbox = form.querySelector('input[name="consent"]');
    checkbox.addEventListener('change', function () {
      state.consent = checkbox.checked;
      var errEl = form.querySelector('.agent-error');
      if (checkbox.checked && errEl) errEl.hidden = true;
    });
    var simBtn = form.querySelector('[data-simulate]');
    if (simBtn) simBtn.addEventListener('click', simulate);
    form.addEventListener('submit', function (event) {
      event.preventDefault();
      if (sending) return;
      state.consent = checkbox.checked;
      if (!checkbox.checked) {
        var errEl = form.querySelector('.agent-error');
        if (errEl) { errEl.textContent = t('agent.errors.consent'); errEl.hidden = false; }
        checkbox.focus();
        return;
      }
      submitFromAgent();
    });
  }

  function renderDoneComposer() {
    if (state.mode === 'sim') {
      els.composer.innerHTML =
        '<div class="agent-done">' +
          '<div class="agent-done-head"><span class="done-check">' + icon('check') + '</span><strong>' + esc(t('demoUi.simDoneTitle')) + '</strong></div>' +
          '<div class="agent-done-actions">' +
            '<a class="btn btn-primary" href="contact.html?topic=demo">' + icon('calendar') + '<span>' + esc(t('demoUi.wantThis')) + '</span></a>' +
            '<button type="button" class="btn btn-secondary" data-agent-new>' + icon('refresh') + '<span>' + esc(t('demoUi.tryAnother')) + '</span></button>' +
          '</div>' +
          '<a class="agent-done-link" href="pricing.html"><span>' + esc(t('agent.viewPricing')) + '</span>' + icon('arrow', 'flip-rtl') + '</a>' +
        '</div>';
    } else {
      var href = state.waAdmin || M.waLink(M.buildLeadMessage(agentPayload(), state.ref));
      els.composer.innerHTML =
        '<div class="agent-done">' +
          '<div class="agent-done-head"><span class="done-check">' + icon('check') + '</span><strong>' + esc(t('agent.doneTitle')) + '</strong></div>' +
          '<div class="agent-done-actions">' +
            '<a class="btn btn-wa" href="' + esc(href) + '" target="_blank" rel="noopener">' + icon('whatsapp', 'icon--wa') + '<span>' + esc(t('agent.openWhatsApp')) + '</span></a>' +
            '<button type="button" class="btn btn-secondary" data-agent-new>' + icon('refresh') + '<span>' + esc(t('agent.newRequest')) + '</span></button>' +
          '</div>' +
          '<a class="agent-done-link" href="pricing.html"><span>' + esc(t('agent.viewPricing')) + '</span>' + icon('arrow', 'flip-rtl') + '</a>' +
        '</div>';
    }
    var newBtn = els.composer.querySelector('[data-agent-new]');
    if (newBtn) newBtn.addEventListener('click', function () { startFlow(true); });
  }

  function renderComposer() {
    if (state.done) { renderDoneComposer(); return; }
    if (isChoiceStep(state.step)) { renderChoices(); return; }
    if (state.step === 'consent') { renderConsentStep(); return; }
    renderTextStep();
  }

  /* ---------- Submission ---------- */
  function sandboxNotes() {
    var parts = ['[Sandbox:' + presetId + ']'];
    steps().slice(0, 3).forEach(function (step) {
      var key = state.answers[step];
      if (key) parts.push(optLabel(step, key));
    });
    var r = routing();
    if (r && r.tab) parts.push('tab=' + r.tab);
    var biz = M.getDemoBusiness();
    if (biz) parts.push('biz=' + biz);
    var src = trafficLabel();
    if (src) parts.push('utm=' + src);
    var note = state.notes ? ' | ' + state.notes : '';
    return (parts.join(' · ') + note).slice(0, 800);
  }

  function agentPayload() {
    var common = {
      name: state.name,
      phone: state.phone,
      email: state.email,
      source: 'agent',
      website: els.hp ? els.hp.value : '',
      preset: presetId
    };
    if (presetId === 'general') {
      var a = state.answers;
      return M.buildPayload(Object.assign(common, {
        requestType: a.intent || 'other',
        programKey: a.program || '',
        program: a.program ? t('agent.programs.' + a.program) : '',
        notes: state.notes
      }));
    }
    return M.buildPayload(Object.assign(common, {
      requestType: 'demo',
      programKey: 'sandbox-' + presetId,
      program: t('demoUi.sandboxProgram', { name: t('presets.' + presetId + '.tab') }),
      notes: sandboxNotes()
    }));
  }

  function submitFromAgent() {
    if (sending || state.done) return;
    var token = state.token;
    sending = true;
    state.error = null;
    disableComposer();
    showTyping(t('agent.sending'));
    updateTicket();

    M.submitLead(agentPayload()).then(function (result) {
      if (token !== state.token) return;
      sending = false;
      busy = false;
      state.done = true;
      state.ref = result.ref || '';
      state.mode = result.mode || 'live';
      state.result = result;
      state.waAdmin = (result.whatsapp && result.whatsapp.admin) || '';
      hideTyping();
      addMessage('agent', t('agent.success') + ' ' + t('agent.successRef', { ref: state.ref }) + ' ' + t('agent.successNext'));
      if (state.mode === 'demo') addMessage('agent', t('agent.successDemo'));
      updateTicket();
      renderComposer();
    }).catch(function (err) {
      if (token !== state.token) return;
      sending = false;
      busy = false;
      state.error = M.errorKeyFor(err);
      hideTyping();
      updateTicket();
      renderComposer();
      var submitBtn = els.composer.querySelector('button[type="submit"]');
      if (submitBtn) submitBtn.focus();
    });
  }

  // Browser-only run: nothing is sent anywhere.
  function simulate() {
    if (sending || busy || state.done) return;
    var token = state.token;
    sending = true;
    state.error = null;
    disableComposer();
    showTyping(t('demoUi.simulating'));
    updateTicket();
    window.setTimeout(function () {
      if (token !== state.token) return;
      var r = routing();
      sending = false;
      busy = false;
      state.done = true;
      state.mode = 'sim';
      state.ref = simRef(r && r.tab);
      state.result = null;
      state.waAdmin = '';
      hideTyping();
      addMessage('agent', t('demoUi.simulateDone', { ref: state.ref }));
      updateTicket();
      renderComposer();
    }, M.prefersReducedMotion() ? 200 : 700);
  }

  /* ---------- Page chrome (tabs, hero copy, badge) ---------- */
  function presetHref(id) {
    var params;
    try { params = new URLSearchParams(window.location.search); } catch (e) { params = null; }
    if (!params) return '?preset=' + id;
    params.set('preset', id);
    return '?' + params.toString();
  }

  function setText(selector, text) {
    Array.prototype.forEach.call(document.querySelectorAll(selector), function (el) { el.textContent = text; });
  }

  function renderTabs() {
    if (!els.tabs) return;
    els.tabs.innerHTML = PRESET_ORDER.map(function (id) {
      var active = id === presetId;
      var label = id === 'general' ? t('demoUi.general.tab') : t('presets.' + id + '.tab');
      return '<a class="preset-tab' + (active ? ' is-active' : '') + '" href="' + esc(presetHref(id)) + '" data-preset="' + id + '"' + (active ? ' aria-current="page"' : '') + '>' + esc(label) + '</a>';
    }).join('');
  }

  function renderChrome() {
    var sandbox = !!flow().sandbox;
    var titleKey = presetId === 'general' ? 'demoUi.general.title' : 'presets.' + presetId + '.title';
    var leadKey = presetId === 'general' ? 'demoUi.general.lead' : 'presets.' + presetId + '.lead';
    setText('[data-demo-title]', t(titleKey));
    setText('[data-demo-lead]', t(leadKey));
    setText('[data-demo-notice]', t(sandbox ? 'demoUi.noticeSandbox' : 'demoUi.noticeLive'));
    Array.prototype.forEach.call(document.querySelectorAll('[data-demo-badge]'), function (el) {
      el.textContent = t(sandbox ? 'demoUi.badge' : 'demoUi.badgeLive');
      el.classList.toggle('demo-badge--live', !sandbox);
    });
    var biz = M.getDemoBusiness();
    Array.prototype.forEach.call(document.querySelectorAll('[data-demo-biz]'), function (el) {
      el.hidden = !(biz && sandbox);
      el.textContent = biz && sandbox ? t('demoUi.bizLabel', { biz: biz }) : '';
    });
    updateAgentNameEls();
    renderTabs();
  }

  function setPreset(id) {
    if (!FLOWS[id] || id === presetId) return;
    presetId = id;
    try { window.history.replaceState(null, '', presetHref(id) + window.location.hash); } catch (e) { /* ignore */ }
    renderChrome();
    startFlow(false);
  }

  if (els.tabs) {
    els.tabs.addEventListener('click', function (event) {
      var link = event.target.closest('[data-preset]');
      if (!link) return;
      event.preventDefault();
      setPreset(link.getAttribute('data-preset'));
    });
  }

  /* ---------- Flow control ---------- */
  function updateAgentNameEls() {
    Array.prototype.forEach.call(document.querySelectorAll('[data-agent-name]'), function (el) {
      el.textContent = agentName();
    });
  }

  function startFlow(focus) {
    updateAgentNameEls();
    state = createState();
    busy = false;
    sending = false;
    typingRow = null;
    els.log.innerHTML = '';
    els.composer.innerHTML = '';
    addMessage('agent', promptFor(steps()[0]));
    updateTicket();
    renderComposer();
    if (focus) focusFirstChoice();
  }

  document.addEventListener('masar:langchange', function () {
    // Restart the conversation in the new language so every prompt and chip is consistent.
    renderChrome();
    startFlow(false);
  });

  renderChrome();
  startFlow(false);
})();
