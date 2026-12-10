// CSL Readiness Assessment — multi-step form.
// Submissions go to the Google Apps Script web app (see google-apps-script.js → doPost),
// which saves the row to the "Readiness Assessment" sheet and emails the confirmation.
(function () {
  'use strict';

  // Same deployment as the site's CMS API (CMS_API_URL in script.js).
  // After adding doPost to google-apps-script.js, publish a NEW VERSION of that
  // deployment so this URL starts accepting submissions.
  var SUBMIT_URL = 'https://script.google.com/macros/s/AKfycbwdHXBfLPtdxupQVBr6NtZtQQHdt9cMkIX2xi1bqyoaWQdaMSPxZ1P82k8EcgJAiQQy/exec';
  var DRAFT_KEY = 'lahi-csl-readiness-draft-v2'; // v2: questionnaire of Dec 2026 (Q1–Q8)
  var MULTI_KEYS = ['spaceFeatures', 'initiatives', 'skillAreas'];
  var STEP_NAMES = [
    'Understanding your school',
    'Student and infrastructure readiness',
    'Existing initiatives',
    'Financial readiness',
    'Your details'
  ];

  var form = document.getElementById('ra-form');
  if (!form) return;

  var steps = Array.prototype.slice.call(form.querySelectorAll('.ra-step'));
  var total = steps.length;
  var backBtn = document.getElementById('ra-back');
  var nextBtn = document.getElementById('ra-next');
  var nextLabel = document.getElementById('ra-next-label');
  var progressLabel = document.getElementById('ra-progress-label');
  var progressPct = document.getElementById('ra-progress-pct');
  var progressBar = document.getElementById('ra-progress-bar');
  var progressSegs = progressBar ? progressBar.querySelectorAll('span') : [];
  var asideSteps = document.querySelectorAll('[data-step-link]');
  var submitError = document.getElementById('ra-submit-error');
  var card = document.querySelector('.ra-card');
  var current = 1;
  var furthest = 1;
  var submitting = false;
  var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ── helpers ──────────────────────────────────────────────
  function stepEl(n) { return steps[n - 1]; }

  function setError(container, message) {
    var err = container.querySelector('.ra-error');
    if (err) err.textContent = message || '';
    container.classList.toggle('has-error', !!message);
    var input = container.querySelector('.ra-input');
    if (input && container.classList.contains('ra-field')) {
      input.setAttribute('aria-invalid', message ? 'true' : 'false');
    }
  }

  function cleanPhone(v) { return String(v || '').replace(/\D/g, ''); }

  function validPhone(v) {
    // exactly 10 digits, Indian mobile numbers start with 6–9
    return /^[6-9]\d{9}$/.test(cleanPhone(v));
  }

  function validEmail(v) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(v || '').trim());
  }

  // ── validation per step ──────────────────────────────────
  function validateStep(n) {
    var el = stepEl(n);
    var firstInvalid = null;

    el.querySelectorAll('.ra-q[data-required]').forEach(function (q) {
      var name = q.getAttribute('data-name');
      var checked = q.querySelectorAll('input[name="' + name + '"]:checked');
      var msg = '';
      if (!checked.length) {
        msg = q.getAttribute('data-required') === 'checkbox'
          ? 'Please select at least one option' + (q.getAttribute('data-none-label') ? ' (or “' + q.getAttribute('data-none-label') + '”).' : '.')
          : 'Please choose an option to continue.';
      } else {
        // "Other" needs a value when its reveal field is shown
        var reveal = q.querySelector('.ra-reveal:not([hidden]) .ra-input');
        if (reveal && !reveal.value.trim()) msg = 'Please tell us which board your school follows.';
      }
      setError(q, msg);
      if (msg && !firstInvalid) firstInvalid = q.querySelector('input');
    });

    el.querySelectorAll('[data-required-check]').forEach(function (field) {
      var box = field.querySelector('input[type="checkbox"]');
      var msg = box && !box.checked ? 'Please tick this box to continue.' : '';
      setError(field, msg);
      if (msg && !firstInvalid) firstInvalid = box;
    });

    el.querySelectorAll('.ra-field').forEach(function (field) {
      var input = field.querySelector('.ra-input[required]');
      if (!input) return;
      var v = input.value.trim();
      var msg = '';
      if (field.hasAttribute('data-combo')) {
        // searchable list: the value must be one of the listed states / UTs
        var hidden = field.querySelector('input[type="hidden"]');
        if (!v) msg = 'This field is required.';
        else if (!hidden || !hidden.value) msg = 'Please choose a state or UT from the list.';
      } else if (!v) msg = 'This field is required.';
      else if (input.type === 'email' && !validEmail(v)) msg = 'Please enter a valid email address.';
      else if (input.type === 'tel' && !validPhone(v)) msg = 'Please enter a valid 10-digit mobile number.';
      setError(field, msg);
      if (msg && !firstInvalid) firstInvalid = input;
    });

    if (firstInvalid) {
      firstInvalid.focus({ preventScroll: true });
      var target = firstInvalid.closest('.ra-q, .ra-field') || firstInvalid;
      target.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'center' });
      return false;
    }
    return true;
  }

  // ── navigation ───────────────────────────────────────────
  function render(focusHeading) {
    steps.forEach(function (s, i) { s.hidden = i + 1 !== current; });
    backBtn.hidden = current === 1;
    var last = current === total;
    nextLabel.textContent = last ? 'Submit assessment' : 'Continue';
    nextBtn.classList.toggle('is-submit', last);

    var done = current - 1;
    var pct = Math.round((done / total) * 100);
    if (progressLabel) progressLabel.textContent = 'Section ' + current + ' of ' + total + ' · ' + STEP_NAMES[current - 1];
    if (progressPct) progressPct.textContent = pct + '% complete';
    if (progressBar) {
      progressBar.setAttribute('aria-valuenow', String(current));
      progressBar.setAttribute('aria-valuetext', 'Section ' + current + ' of ' + total + ': ' + STEP_NAMES[current - 1]);
    }
    Array.prototype.forEach.call(progressSegs, function (seg, i) {
      seg.className = i + 1 < current ? 'is-done' : (i + 1 === current ? 'is-current' : '');
    });
    Array.prototype.forEach.call(asideSteps, function (li) {
      var n = Number(li.getAttribute('data-step-link'));
      li.classList.toggle('is-done', n < current);
      li.classList.toggle('is-current', n === current);
      if (n === current) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current');
    });

    if (focusHeading) {
      var heading = stepEl(current).querySelector('.ra-step-title');
      var top = card.getBoundingClientRect().top;
      if (top < 0 || top > window.innerHeight * 0.4) {
        card.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
      }
      if (heading) heading.focus({ preventScroll: true });
    }
  }

  function go(n) {
    current = Math.max(1, Math.min(total, n));
    furthest = Math.max(furthest, current);
    render(true);
    saveDraft();
  }

  backBtn.addEventListener('click', function () { go(current - 1); });

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (submitting) return;
    if (!validateStep(current)) return;
    if (current < total) go(current + 1);
    else submit();
  });

  // ── option behaviour ─────────────────────────────────────
  form.addEventListener('change', function (e) {
    var t = e.target;
    var q = t.closest('.ra-q');

    // "Other" → reveal a specify field (radio groups)
    if (t.type === 'radio' && q) {
      q.querySelectorAll('input[data-reveals]').forEach(function (opt) {
        var wrap = document.getElementById(opt.getAttribute('data-reveals'));
        if (!wrap) return;
        wrap.hidden = !opt.checked;
        if (opt.checked && t === opt) {
          var inp = wrap.querySelector('input');
          if (inp) setTimeout(function () { inp.focus(); }, 0);
        }
      });
    }

    // "None of the above" is exclusive
    if (t.type === 'checkbox' && q && t.checked) {
      var boxes = q.querySelectorAll('input[type="checkbox"]');
      if (t.hasAttribute('data-exclusive')) {
        boxes.forEach(function (b) { if (b !== t) b.checked = false; });
      } else {
        boxes.forEach(function (b) { if (b.hasAttribute('data-exclusive')) b.checked = false; });
      }
    }

    if (t.id === 'ra-heard') {
      var wrapH = document.getElementById('ra-heard-other-wrap');
      if (wrapH) wrapH.hidden = t.value !== 'Other';
    }

    if (q && q.classList.contains('has-error')) setError(q, '');
    var requiredCheck = t.closest('[data-required-check]');
    if (requiredCheck && t.checked) setError(requiredCheck, '');
    saveDraft();
  });

  form.addEventListener('input', function (e) {
    if (e.target.id === 'ra-phone') {
      // digits only, max 10. A pasted country/trunk prefix (+91, 91, 0) is dropped;
      // otherwise extra digits are simply not accepted.
      var raw = e.target.value;
      var digits = cleanPhone(raw);
      if (digits.length > 10) {
        if (/^\s*\+?91/.test(raw) && digits.indexOf('91') === 0) digits = digits.slice(2);
        else if (digits.charAt(0) === '0') digits = digits.slice(1);
        digits = digits.slice(0, 10);
      }
      if (e.target.value !== digits) e.target.value = digits;
    }
    var field = e.target.closest('.ra-field');
    if (field && field.classList.contains('has-error')) setError(field, '');
    var q = e.target.closest('.ra-q');
    if (q && q.classList.contains('has-error') && e.target.value.trim()) setError(q, '');
    saveDraft();
  });

  // ── draft (per-browser convenience; never required) ──────
  function collect() {
    var fd = new FormData(form);
    var data = {};
    fd.forEach(function (value, key) {
      if (MULTI_KEYS.indexOf(key) !== -1) {
        (data[key] = data[key] || []).push(value);
      } else {
        data[key] = typeof value === 'string' ? value.trim() : value;
      }
    });
    MULTI_KEYS.forEach(function (k) { data[k] = data[k] || []; });
    data.whatsappConsent = data.whatsappConsent === 'Yes' ? 'Yes' : 'No';
    data.dataConsent = data.dataConsent === 'Yes' ? 'Yes' : 'No';
    return data;
  }

  var saveTimer = null;
  function saveDraft() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () {
      try {
        var d = collect();
        delete d.website;
        d._step = current;
        localStorage.setItem(DRAFT_KEY, JSON.stringify(d));
      } catch (err) { /* storage unavailable — nothing to do */ }
    }, 250);
  }

  function restoreDraft() {
    var d;
    try { d = JSON.parse(localStorage.getItem(DRAFT_KEY) || 'null'); } catch (err) { d = null; }
    if (!d) return;
    Object.keys(d).forEach(function (key) {
      if (key.charAt(0) === '_' || key === 'website') return;
      var val = d[key];
      var inputs = form.querySelectorAll('[name="' + key + '"]');
      inputs.forEach(function (inp) {
        if (inp.type === 'radio') inp.checked = inp.value === val;
        else if (inp.type === 'checkbox') inp.checked = Array.isArray(val) ? val.indexOf(inp.value) !== -1 : inp.value === val;
        else inp.value = val;
      });
    });
    // re-sync reveal fields
    form.querySelectorAll('input[data-reveals]').forEach(function (opt) {
      var wrap = document.getElementById(opt.getAttribute('data-reveals'));
      if (wrap) wrap.hidden = !opt.checked;
    });
    if (stateCombo) stateCombo.sync();
    var heard = document.getElementById('ra-heard');
    var wrapH = document.getElementById('ra-heard-other-wrap');
    if (heard && wrapH) wrapH.hidden = heard.value !== 'Other';
    // resume at the first unanswered section, never beyond the saved one
    var resume = 1;
    for (var n = 1; n < Math.min(Number(d._step) || 1, total); n++) {
      if (!stepComplete(n)) break;
      resume = n + 1;
    }
    current = resume;
    furthest = resume;
  }

  function stepComplete(n) {
    var ok = true;
    stepEl(n).querySelectorAll('.ra-q[data-required]').forEach(function (q) {
      var name = q.getAttribute('data-name');
      if (!q.querySelector('input[name="' + name + '"]:checked')) ok = false;
    });
    return ok;
  }

  // ── submit ───────────────────────────────────────────────
  function submit() {
    var data = collect();
    if (data.website) { showSuccess(data); return; } // bot filled the hidden field

    var payload = {
      type: 'readiness-assessment',
      board: data.board === 'Other' && data.boardOther ? 'Other: ' + data.boardOther : data.board,
      strength: data.strength,
      batchSize: data.batchSize,
      space: data.space,
      spaceFeatures: data.spaceFeatures,
      initiatives: data.initiatives,
      skillAreas: data.skillAreas,
      budgetStage: data.budgetStage,
      fullName: data.fullName,
      school: data.school,
      state: data.state,
      city: data.city,
      phone: cleanPhone(data.phone),
      designation: data.designation,
      email: data.email,
      heardFrom: data.heardFrom === 'Other' && data.heardFromOther ? 'Other: ' + data.heardFromOther : (data.heardFrom || ''),
      whatsappConsent: data.whatsappConsent,
      dataConsent: data.dataConsent,
      page: window.location.href,
      submittedAt: new Date().toISOString()
    };

    submitting = true;
    nextBtn.disabled = true;
    backBtn.disabled = true;
    nextBtn.classList.add('is-loading');
    nextLabel.textContent = 'Submitting…';
    if (submitError) submitError.hidden = true;

    // text/plain keeps this a "simple" request (no CORS preflight), which Apps Script requires.
    fetch(SUBMIT_URL, {
      method: 'POST',
      mode: 'no-cors',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload)
    }).then(function () {
      try { localStorage.removeItem(DRAFT_KEY); localStorage.setItem('lahi-csl-guide-unlocked-v1', '1'); } catch (err) { /* ignore */ }
      if (window.lahiTrack) window.lahiTrack('generate_lead', { form_name: 'csl_readiness_assessment', budget_stage: payload.budgetStage || '' });
      showSuccess(payload);
    }).catch(function () {
      submitting = false;
      nextBtn.disabled = false;
      backBtn.disabled = false;
      nextBtn.classList.remove('is-loading');
      nextLabel.textContent = 'Submit assessment';
      if (submitError) {
        submitError.innerHTML = 'We couldn’t submit your assessment — please check your connection and try again. ' +
          'If it keeps failing, email us at <a href="mailto:schools@lendahandindia.org">schools@lendahandindia.org</a>.';
        submitError.hidden = false;
      }
    });
  }

  function showSuccess(data) {
    var success = document.getElementById('ra-success');
    var nameEl = document.getElementById('ra-success-name');
    var emailEl = document.getElementById('ra-success-email');
    var first = String(data.fullName || '').split(/\s+/)[0];
    if (nameEl) nameEl.textContent = first ? ', ' + first : '';
    if (emailEl) emailEl.textContent = data.email || 'your email';
    form.hidden = true;
    var progress = document.getElementById('ra-progress');
    if (progress) progress.hidden = true;
    Array.prototype.forEach.call(asideSteps, function (li) {
      li.classList.add('is-done');
      li.classList.remove('is-current');
      li.removeAttribute('aria-current');
    });
    success.hidden = false;
    card.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
    var title = document.getElementById('ra-success-title');
    if (title) title.focus({ preventScroll: true });
  }

  // ── State / UT: searchable list (combobox) ───────────────
  // A custom list instead of a native <select> so it can be searched and always
  // stays inside the visible window (flips upward, shrinks for the phone keyboard).
  var STATES = [
    'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar', 'Chhattisgarh', 'Goa', 'Gujarat',
    'Haryana', 'Himachal Pradesh', 'Jharkhand', 'Karnataka', 'Kerala', 'Madhya Pradesh',
    'Maharashtra', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Odisha', 'Punjab', 'Rajasthan',
    'Sikkim', 'Tamil Nadu', 'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal',
    'Andaman and Nicobar Islands', 'Chandigarh', 'Dadra and Nagar Haveli and Daman and Diu',
    'Delhi', 'Jammu and Kashmir', 'Ladakh', 'Lakshadweep', 'Puducherry'
  ];
  var UTS = ['Andaman and Nicobar Islands', 'Chandigarh', 'Dadra and Nagar Haveli and Daman and Diu',
    'Delhi', 'Jammu and Kashmir', 'Ladakh', 'Lakshadweep', 'Puducherry'];

  function createCombo(field, items) {
    var input = field.querySelector('.ra-combo-input');
    var hidden = field.querySelector('input[type="hidden"]');
    var list = field.querySelector('.ra-combo-list');
    var toggle = field.querySelector('.ra-combo-toggle');
    if (!input || !hidden || !list) return null;
    var shown = [];
    var active = -1;

    function norm(t) { return String(t || '').toLowerCase().replace(/&/g, 'and').replace(/\s+/g, ' ').trim(); }
    function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

    function matchesFor(q) {
      q = norm(q);
      if (!q) return items.slice();
      var starts = [], words = [], contains = [];
      items.forEach(function (it) {
        var n = norm(it);
        if (n.indexOf(q) === 0) starts.push(it);
        else if (n.split(' ').some(function (w) { return w.indexOf(q) === 0; })) words.push(it);
        else if (n.indexOf(q) !== -1) contains.push(it);
      });
      return starts.concat(words, contains);
    }

    function label(it, q) {
      var text = esc(it);
      q = String(q || '').trim();
      if (!q) return text;
      var i = it.toLowerCase().indexOf(q.toLowerCase());
      if (i === -1) return text;
      return esc(it.slice(0, i)) + '<mark>' + esc(it.slice(i, i + q.length)) + '</mark>' + esc(it.slice(i + q.length));
    }

    function build() {
      var q = input.value;
      // show the whole list when the box holds the already-chosen value
      shown = hidden.value && norm(q) === norm(hidden.value) ? items.slice() : matchesFor(q);
      if (!shown.length) {
        list.innerHTML = '<li class="ra-combo-empty" role="option" aria-disabled="true">No state or UT matches “' + esc(q.trim()) + '”</li>';
        active = -1;
        input.removeAttribute('aria-activedescendant');
        return;
      }
      var highlight = hidden.value && norm(q) === norm(hidden.value) ? '' : q;
      var html = '';
      var utStarted = false;
      shown.forEach(function (it, i) {
        if (!highlight && !utStarted && UTS.indexOf(it) !== -1) {
          utStarted = true;
          html += '<li class="ra-combo-group" role="presentation">Union Territories</li>';
        }
        var sel = it === hidden.value;
        html += '<li class="ra-combo-option' + (sel ? ' is-selected' : '') + '" role="option" id="ra-state-opt-' + i +
          '" data-index="' + i + '" aria-selected="' + (sel ? 'true' : 'false') + '">' + label(it, highlight) + '</li>';
      });
      list.innerHTML = html;
      var selIndex = shown.indexOf(hidden.value);
      setActive(selIndex !== -1 ? selIndex : (highlight ? 0 : -1), true);
    }

    function setActive(i, center) {
      var prev = list.querySelector('.is-active');
      if (prev) prev.classList.remove('is-active');
      active = i;
      if (i < 0) { input.removeAttribute('aria-activedescendant'); return; }
      var el = document.getElementById('ra-state-opt-' + i);
      if (!el) return;
      el.classList.add('is-active');
      input.setAttribute('aria-activedescendant', el.id);
      // keep the active option visible inside the list
      var top = el.offsetTop, bottom = top + el.offsetHeight;
      if (center) list.scrollTop = Math.max(0, top - list.clientHeight / 2 + el.offsetHeight / 2);
      else if (top < list.scrollTop) list.scrollTop = top;
      else if (bottom > list.scrollTop + list.clientHeight) list.scrollTop = bottom - list.clientHeight;
    }

    // Fit the list inside the visible window: open below, or above when there's more room there.
    function place() {
      if (list.hidden) return;
      var vv = window.visualViewport;
      var viewTop = vv ? vv.offsetTop : 0;
      var viewH = vv ? vv.height : window.innerHeight;
      var r = input.getBoundingClientRect();
      var headerH = 68 + (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--topbar-h')) || 0);
      var below = viewTop + viewH - r.bottom - 12;
      var above = r.top - Math.max(viewTop, headerH) - 12;
      var up = below < 180 && above > below;
      var room = up ? above : below;
      list.classList.toggle('is-up', up);
      // never taller than the room available (min 96px on extremely short screens)
      list.style.maxHeight = Math.min(300, Math.max(96, room)) + 'px';
    }

    function open() {
      if (!list.hidden) { place(); return; }
      build();
      list.hidden = false;
      input.setAttribute('aria-expanded', 'true');
      field.classList.add('is-open');
      place();
      track();
      var selIndex = shown.indexOf(hidden.value);
      if (selIndex !== -1) setActive(selIndex, true);
    }

    // While open, follow the field if anything moves it (font swap, keyboard, layout shifts).
    var lastTop = null, rafId = 0;
    function track() {
      cancelAnimationFrame(rafId);
      (function loop() {
        if (list.hidden) return;
        var top = Math.round(input.getBoundingClientRect().top);
        var vv = window.visualViewport;
        var key = top + ':' + (vv ? Math.round(vv.height) + ':' + Math.round(vv.offsetTop) : window.innerHeight);
        if (key !== lastTop) { lastTop = key; place(); }
        rafId = requestAnimationFrame(loop);
      })();
    }

    function close() {
      if (list.hidden) return;
      cancelAnimationFrame(rafId);
      lastTop = null;
      list.hidden = true;
      input.setAttribute('aria-expanded', 'false');
      input.removeAttribute('aria-activedescendant');
      field.classList.remove('is-open');
      active = -1;
    }

    function choose(value) {
      hidden.value = value;
      input.value = value;
      close();
      if (field.classList.contains('has-error')) setError(field, '');
      saveDraft();
    }

    // exact (case-insensitive) typed or autofilled match counts as chosen
    function commitTyped() {
      var q = norm(input.value);
      var exact = null;
      items.forEach(function (it) { if (norm(it) === q) exact = it; });
      if (exact) { hidden.value = exact; input.value = exact; }
      else if (hidden.value && q !== norm(hidden.value)) hidden.value = '';
      if (!q) hidden.value = '';
    }

    input.addEventListener('focus', function () {
      // on phones, lift the field near the top so the list has room above the keyboard
      if (window.matchMedia('(max-width: 600px)').matches) {
        setTimeout(function () {
          field.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
          setTimeout(place, 350);
        }, 50);
      }
      open();
    });
    input.addEventListener('click', open);
    input.addEventListener('input', function () {
      if (hidden.value && norm(input.value) !== norm(hidden.value)) hidden.value = '';
      if (list.hidden) open(); else { build(); place(); }
    });
    input.addEventListener('keydown', function (e) {
      var k = e.key;
      if (k === 'ArrowDown' || k === 'ArrowUp') {
        e.preventDefault();
        if (list.hidden) { open(); return; }
        if (!shown.length) return;
        var n = k === 'ArrowDown' ? active + 1 : active - 1;
        if (n < 0) n = shown.length - 1;
        if (n >= shown.length) n = 0;
        setActive(n, false);
      } else if (k === 'Enter') {
        if (!list.hidden) {
          e.preventDefault(); // don't submit / advance the form while choosing
          if (active >= 0 && shown[active]) choose(shown[active]);
          else if (shown.length === 1) choose(shown[0]);
        }
      } else if (k === 'Escape') {
        if (!list.hidden) { e.preventDefault(); close(); }
      } else if (k === 'Tab') {
        if (!list.hidden && active >= 0 && shown[active] && norm(input.value) !== norm(hidden.value)) choose(shown[active]);
        else close();
      }
    });
    input.addEventListener('blur', function () {
      setTimeout(function () {
        if (field.contains(document.activeElement)) return;
        commitTyped();
        close();
        saveDraft();
      }, 120);
    });
    // mousedown (not click) so the input keeps focus while picking
    list.addEventListener('mousedown', function (e) { e.preventDefault(); });
    list.addEventListener('click', function (e) {
      var li = e.target.closest('.ra-combo-option');
      if (li) choose(shown[Number(li.getAttribute('data-index'))]);
    });
    list.addEventListener('mousemove', function (e) {
      var li = e.target.closest('.ra-combo-option');
      if (li && Number(li.getAttribute('data-index')) !== active) setActive(Number(li.getAttribute('data-index')), false);
    });
    if (toggle) {
      toggle.addEventListener('mousedown', function (e) { e.preventDefault(); });
      toggle.addEventListener('click', function () {
        if (list.hidden) { input.focus(); open(); } else close();
      });
    }
    document.addEventListener('pointerdown', function (e) { if (!field.contains(e.target)) close(); });
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, { passive: true });
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', place);
      window.visualViewport.addEventListener('scroll', place);
    }

    return {
      // after restoring a draft: show the saved value in the visible box
      sync: function () { input.value = hidden.value || ''; }
    };
  }

  var stateCombo = (function () {
    var field = form.querySelector('[data-combo]');
    return field ? createCombo(field, STATES) : null;
  })();

  // ── init ─────────────────────────────────────────────────
  restoreDraft();
  render(false);
})();
