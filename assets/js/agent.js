/* ============================================================
   مسار الأعمال الذكي — وكيل الاستقبال والتسجيل التفاعلي
   Masar Business Systems — smart intake agent (demo.html only)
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
    hp: document.getElementById('agent-hp')
  };
  if (!els.log || !els.composer || !els.ticket) return;

  var STEPS = ['intent', 'program', 'name', 'phone', 'email', 'notes', 'consent'];
  var INTENTS = ['training', 'service', 'other'];
  var PROGRAMS = {
    training: ['short-course', 'professional-program', 'student-track', 'education-consult'],
    service: ['landing', 'agent', 'data', 'mvp', 'integrated'],
    other: ['pricing', 'partnership', 'general']
  };
  var INTENT_ICONS = { training: 'grad', service: 'layout', other: 'message' };

  var state = createState();
  var busy = false;
  var sending = false;
  var flowToken = 0;
  var typingRow = null;

  function createState() {
    flowToken += 1;
    return {
      token: flowToken,
      step: 'intent',
      intent: null,
      programKey: null,
      name: '',
      phone: '',
      email: '',
      notes: '',
      consent: false,
      done: false,
      ref: '',
      mode: null,
      result: null,
      waAdmin: '',
      error: null
    };
  }

  function agentName() {
    var cfg = M.getConfig();
    var demo = cfg.demo || {};
    if (M.getLang() === 'ar') return demo.agentNameAr || t('agent.nameFallback');
    return demo.agentNameEn || t('agent.nameFallback');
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
    if (step === 'intent') return t('agent.greeting');
    return t('agent.q.' + step);
  }

  function nextStep(step) {
    var i = STEPS.indexOf(step);
    return i >= 0 && i < STEPS.length - 1 ? STEPS[i + 1] : null;
  }

  /* ---------- Progress + live ticket ---------- */
  function statusKey() {
    if (state.done) return state.mode === 'demo' ? 'statusDemo' : 'statusSubmitted';
    if (sending) return 'statusSending';
    if (state.error) return 'statusError';
    return 'statusFilling';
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
      var i = STEPS.indexOf(state.step);
      pct = i > 0 ? Math.round((i / STEPS.length) * 100) : 4;
    }
    if (els.progressBar) els.progressBar.style.width = pct + '%';
    if (els.progress) els.progress.setAttribute('aria-valuenow', String(pct));
  }

  function alertStates() {
    if (state.done) {
      if (state.mode === 'demo') return ['demo', 'demo', 'demo'];
      var a = (state.result && state.result.alerts) || {};
      return ['sent', a.email || 'skipped', a.telegram || 'skipped'];
    }
    return ['waiting', 'waiting', 'waiting'];
  }

  function updateTicket() {
    var ref = state.done && state.ref ? state.ref : '—';
    var intentLabel = state.intent ? t('agent.intents.' + state.intent) : '';
    var programLabel = state.programKey ? t('agent.programs.' + state.programKey) : '';
    var langLabel = M.getLang() === 'ar' ? t('agent.langAr') : t('agent.langEn');
    var notesShort = state.notes ? (state.notes.length > 150 ? state.notes.slice(0, 150) + '…' : state.notes) : '';

    var rows = [
      { key: 'requestType', value: intentLabel, ltr: false },
      { key: 'program', value: programLabel, ltr: false },
      { key: 'name', value: state.name, ltr: false },
      { key: 'phone', value: state.phone, ltr: true },
      { key: 'email', value: state.email, ltr: true },
      { key: 'notes', value: notesShort, ltr: false },
      { key: 'language', value: langLabel, ltr: false }
    ];

    var rowsHTML = rows.map(function (row) {
      var valueHTML = row.value
        ? '<dd' + (row.ltr ? ' dir="ltr"' : '') + '>' + esc(row.value) + '</dd>'
        : '<dd class="ticket-empty">' + esc(t('agent.ticket.empty')) + '</dd>';
      return '<div class="ticket-row"><dt>' + esc(t('agent.ticket.' + row.key)) + '</dt>' + valueHTML + '</div>';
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

    els.ticket.innerHTML =
      '<div class="ticket-top">' +
        '<div><p class="ticket-eyebrow">' + icon('file') + '<span>' + esc(t('agent.ticket.live')) + '</span></p>' +
        '<h2>' + esc(t('agent.ticket.title')) + '</h2></div>' +
        '<span class="ticket-status ticket-status--' + statusClass() + '">' + esc(t('agent.ticket.' + statusKey())) + '</span>' +
      '</div>' +
      '<div class="ticket-ref"><span>' + esc(t('agent.ticket.ref')) + '</span><strong dir="ltr">' + esc(ref) + '</strong></div>' +
      '<dl class="ticket-list">' + rowsHTML + '</dl>' +
      '<div class="ticket-alerts"><p>' + esc(t('agent.ticket.alertsTitle')) + '</p><div class="alert-grid">' + alertsHTML + '</div></div>' +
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

  function chooseIntent(key) {
    if (busy || sending || state.done) return;
    advance('intent', key, t('agent.intents.' + key));
  }

  function chooseProgram(key) {
    if (busy || sending || state.done) return;
    advance('programKey', key, t('agent.programs.' + key));
  }

  function advance(field, value, displayText) {
    if (busy || sending || state.done) return;
    var token = state.token;
    busy = true;
    state[field] = value;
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
    var html = '';
    if (state.step === 'intent') {
      html = '<div class="choice-list">' + INTENTS.map(function (key) {
        return '<button type="button" class="choice-btn" data-choice-intent="' + key + '">' +
          '<span class="choice-icon">' + icon(INTENT_ICONS[key]) + '</span>' +
          '<span class="choice-copy"><strong>' + esc(t('agent.intents.' + key)) + '</strong><small>' + esc(t('agent.intentHints.' + key)) + '</small></span>' +
          icon('arrow', 'flip-rtl') + '</button>';
      }).join('') + '</div>';
    } else if (state.step === 'program') {
      var keys = PROGRAMS[state.intent] || [];
      html = '<div class="chips chips--program">' + keys.map(function (key) {
        return '<button type="button" class="chip" data-choice-program="' + key + '">' + esc(t('agent.programs.' + key)) + '</button>';
      }).join('') + '</div>';
    }
    els.composer.innerHTML = html;
    Array.prototype.forEach.call(els.composer.querySelectorAll('[data-choice-intent]'), function (btn) {
      btn.addEventListener('click', function () { chooseIntent(btn.getAttribute('data-choice-intent')); });
    });
    Array.prototype.forEach.call(els.composer.querySelectorAll('[data-choice-program]'), function (btn) {
      btn.addEventListener('click', function () { chooseProgram(btn.getAttribute('data-choice-program')); });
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
    var maxlength = isNotes ? 800 : (step === 'name' ? 80 : (step === 'phone' ? 24 : 120));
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
      if (isNotes && value.length > 800) {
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

  function renderConsentStep() {
    var errorText = state.error ? t('agent.errors.' + state.error) : '';
    els.composer.innerHTML =
      '<form class="consent-step" novalidate>' +
        '<label class="check consent-check">' +
          '<input type="checkbox" name="consent"' + (state.consent ? ' checked' : '') + '>' +
          '<span class="check-box" aria-hidden="true">' + icon('check') + '</span>' +
          '<span class="consent-text">' + esc(t('agent.consentBefore')) + ' <a href="legal.html#privacy" target="_blank" rel="noopener">' + esc(t('agent.consentLink')) + '</a> ' + esc(t('agent.consentAfter')) + '</span>' +
        '</label>' +
        '<p class="agent-error" role="alert"' + (errorText ? '' : ' hidden') + '>' + esc(errorText) + '</p>' +
        '<button type="submit" class="btn btn-primary btn-block">' + icon('send') + '<span>' + esc(t('agent.submit')) + '</span></button>' +
      '</form>';

    var form = els.composer.querySelector('form');
    var checkbox = form.querySelector('input[name="consent"]');
    checkbox.addEventListener('change', function () {
      state.consent = checkbox.checked;
      var errEl = form.querySelector('.agent-error');
      if (checkbox.checked && errEl) errEl.hidden = true;
    });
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
    var newBtn = els.composer.querySelector('[data-agent-new]');
    if (newBtn) newBtn.addEventListener('click', function () { startFlow(true); });
  }

  function renderComposer() {
    if (state.done) { renderDoneComposer(); return; }
    if (state.step === 'intent' || state.step === 'program') { renderChoices(); return; }
    if (state.step === 'consent') { renderConsentStep(); return; }
    renderTextStep();
  }

  /* ---------- Submission ---------- */
  function agentPayload() {
    return M.buildPayload({
      requestType: state.intent || 'other',
      programKey: state.programKey || '',
      program: state.programKey ? t('agent.programs.' + state.programKey) : '',
      name: state.name,
      phone: state.phone,
      email: state.email,
      notes: state.notes,
      source: 'agent',
      website: els.hp ? els.hp.value : ''
    });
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
    addMessage('agent', promptFor('intent'));
    updateTicket();
    renderComposer();
    if (focus) focusFirstChoice();
  }

  document.addEventListener('masar:langchange', function () {
    // Restart the conversation in the new language so every prompt and chip is consistent.
    startFlow(false);
  });

  startFlow(false);
})();
