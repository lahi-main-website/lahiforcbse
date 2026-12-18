// Composite Skill Lab page: FAQ accordion, self-check checklist, interest form, gated downloads.
(function () {
  'use strict';

  // ── FAQ accordion (one open at a time) ────────────────────
  document.querySelectorAll('.csl-faq-list .faq-q-btn').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var item = btn.closest('.faq-item');
      var willOpen = !item.classList.contains('open');
      document.querySelectorAll('.csl-faq-list .faq-item.open').forEach(function (other) {
        other.classList.remove('open');
        other.querySelector('.faq-q-btn').setAttribute('aria-expanded', 'false');
      });
      if (willOpen) {
        item.classList.add('open');
        btn.setAttribute('aria-expanded', 'true');
      }
    });
  });

  // ── Self-check checklist (saved on this device) ───────────
  var CHECK_KEY = 'lahi-csl-checklist-v1';
  var boxes = Array.prototype.slice.call(document.querySelectorAll('#csl-checklist input[data-check]'));
  var progress = document.getElementById('csl-check-progress');
  var saved = {};
  try { saved = JSON.parse(localStorage.getItem(CHECK_KEY) || '{}') || {}; } catch (e) { saved = {}; }
  function updateProgress() {
    var done = boxes.filter(function (b) { return b.checked; }).length;
    if (progress) progress.textContent = done + ' of ' + boxes.length + ' in place';
  }
  boxes.forEach(function (box) {
    box.checked = !!saved[box.getAttribute('data-check')];
    box.addEventListener('change', function () {
      saved[box.getAttribute('data-check')] = box.checked;
      try { localStorage.setItem(CHECK_KEY, JSON.stringify(saved)); } catch (e) { /* storage blocked */ }
      updateProgress();
    });
  });
  updateProgress();

  // ── Shared form helpers ───────────────────────────────────
  // Same Google Form as the homepage "Register Interest".
  var FORM_ACTION = 'https://docs.google.com/forms/u/0/d/1IJOLYOuNVDQh9KapRbA--t02vHXOp6-6NmfW8ajwb7w/formResponse';
  // Set once someone has shared their details (here or on the homepage), so downloads skip the form.
  var UNLOCK_KEY = 'lahi-csl-guide-unlocked-v1';

  function digits(v) { return String(v || '').replace(/\D/g, ''); }
  function isUnlocked() { try { return localStorage.getItem(UNLOCK_KEY) === '1'; } catch (e) { return false; } }
  function unlock() {
    try { localStorage.setItem(UNLOCK_KEY, '1'); } catch (e) { /* storage blocked */ }
    showUnlocked();
  }
  // Returning visitors: tell them downloads now start straight away.
  function showUnlocked() {
    var box = document.getElementById('csl-guide');
    var micro = document.getElementById('csl-guide-micro');
    if (box) box.classList.add('is-unlocked');
    if (micro) micro.textContent = '✓ You\'re all set: downloads start straight away';
  }
  if (isUnlocked()) showUnlocked();

  function limitMobile(input) {
    input.addEventListener('input', function () {
      var d = digits(input.value);
      if (d.length > 10 && d.indexOf('91') === 0) d = d.slice(2); // pasted with +91
      else if (d.length > 10 && d.charAt(0) === '0') d = d.slice(1); // pasted with a leading 0
      if (d.length > 10) d = d.slice(0, 10);
      if (input.value !== d) input.value = d;
    });
  }

  // Reads the named fields; returns {values, problem}.
  function readForm(form, names) {
    var F = form.elements; // form.name is the form's own attribute, so read fields via elements
    var v = {};
    names.forEach(function (n) {
      var el = F.namedItem(n);
      v[n] = n === 'mobile' ? digits(el.value) : String(el.value || '').trim();
    });
    var problem = '';
    if (names.some(function (n) { return !v[n]; })) problem = 'Please fill in all the fields marked *.';
    else if (!/^[6-9]\d{9}$/.test(v.mobile)) problem = 'Please enter a valid 10-digit mobile number.';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.email)) problem = 'Please enter a valid email address.';
    return { values: v, problem: problem };
  }

  function postToGoogleForm(v, interest, message) {
    var data = {
      'entry.1636702703': v.name || '',
      'entry.627595311': v.designation || '',
      'entry.1668516713': v.school,
      'entry.1389543012': v.city || '',
      'entry.981096840': v.mobile,
      'entry.330010300': v.email,
      'entry.1586340247': interest,
      'entry.1715431669': message,
      'fvv': '1',
      'fbzx': '5975148213623573533'
    };
    var iframe = document.getElementById('csl-gform-iframe');
    if (!iframe) {
      iframe = document.createElement('iframe');
      iframe.id = iframe.name = 'csl-gform-iframe';
      iframe.hidden = true;
      document.body.appendChild(iframe);
    }
    var post = document.createElement('form');
    post.method = 'POST';
    post.action = FORM_ACTION;
    post.target = 'csl-gform-iframe';
    post.hidden = true;
    Object.keys(data).forEach(function (k) {
      var input = document.createElement('input');
      input.type = 'hidden';
      input.name = k;
      input.value = data[k];
      post.appendChild(input);
    });
    document.body.appendChild(post);
    post.submit();
    document.body.removeChild(post);
  }

  function showError(el, problem) {
    el.textContent = problem;
    el.hidden = !problem;
  }

  // ── Interest form (bottom of the page) ────────────────────
  var form = document.getElementById('csl-form');
  if (form) {
    var errorEl = document.getElementById('csl-form-error');
    limitMobile(form.elements.namedItem('mobile'));
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var r = readForm(form, ['name', 'school', 'mobile', 'email', 'city']);
      showError(errorEl, r.problem);
      if (r.problem) return;
      var interest = form.elements.namedItem('interest').value;
      postToGoogleForm(r.values, interest, 'Submitted from the Composite Skill Lab page.');
      unlock();
      if (window.lahiTrack) window.lahiTrack('generate_lead', { form_name: 'csl_page_interest', interest: interest });
      form.hidden = true;
      var ok = document.getElementById('csl-form-success');
      ok.hidden = false;
      ok.focus();
    });
  }

  // ── Gated downloads: equipment guide PDF + CBSE guidelines ─
  var RESOURCES = {
    guide: {
      message: 'Downloaded the Equipment, Signage & Safety guide (Composite Skill Lab page).',
      done: 'Your guide is downloading. If it doesn\'t start, use the button below.',
      again: 'Download the guide'
    },
    cbse: {
      message: 'Opened the CBSE Composite Skill Lab guidelines (Composite Skill Lab page).',
      done: 'The CBSE guidelines have opened in a new tab. If they didn\'t, use the button below.',
      again: 'Open the CBSE guidelines'
    }
  };

  function deliver(link) {
    var kind = link.getAttribute('data-gate');
    if (kind === 'guide') {
      if (window.lahiTrack) window.lahiTrack('pdf_download', { file_name: link.getAttribute('href').split('/').pop(), link_text: 'Equipment, Signage & Safety guide' });
      var a = document.createElement('a');
      a.href = link.href;
      a.setAttribute('download', link.getAttribute('download') || '');
      a.setAttribute('data-no-auto-track', '');
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    } else {
      if (window.lahiTrack) window.lahiTrack('ui_click', { link_text: 'CBSE CSL guidelines', link_url: link.href });
      window.open(link.href, '_blank', 'noopener');
    }
  }

  var dialog = document.getElementById('csl-gate');
  var gateForm = document.getElementById('csl-gate-form');
  var pending = null;

  document.querySelectorAll('[data-gate]').forEach(function (link) {
    link.addEventListener('click', function (e) {
      if (isUnlocked() || !dialog || typeof dialog.showModal !== 'function') {
        // Already shared details (or no dialog support): go straight to the file.
        e.preventDefault();
        deliver(link);
        return;
      }
      e.preventDefault();
      pending = link;
      var title = document.getElementById('csl-gate-title');
      title.textContent = link.getAttribute('data-gate') === 'guide' ? 'Get the Equipment, Signage & Safety guide' : 'Open the CBSE guidelines';
      document.getElementById('csl-gate-form-step').hidden = false;
      document.getElementById('csl-gate-done').hidden = true;
      showError(document.getElementById('csl-gate-error'), '');
      dialog.showModal();
      var first = gateForm.elements.namedItem('school');
      if (first) first.focus();
    });
  });

  if (dialog && gateForm) {
    limitMobile(gateForm.elements.namedItem('mobile'));
    dialog.querySelectorAll('[data-gate-close]').forEach(function (b) {
      b.addEventListener('click', function () { dialog.close(); });
    });
    dialog.addEventListener('click', function (e) {
      if (e.target === dialog) dialog.close(); // click on the backdrop
    });

    gateForm.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!pending) return;
      var r = readForm(gateForm, ['school', 'mobile', 'email']);
      showError(document.getElementById('csl-gate-error'), r.problem);
      if (r.problem) return;
      var kind = pending.getAttribute('data-gate');
      var res = RESOURCES[kind];
      postToGoogleForm(r.values, 'Composite Skill Lab Free consultation', res.message);
      unlock();
      if (window.lahiTrack) window.lahiTrack('generate_lead', { form_name: 'csl_guide_gate', resource: kind });
      deliver(pending); // still inside the submit gesture, so the download/new tab isn't blocked

      document.getElementById('csl-gate-form-step').hidden = true;
      var done = document.getElementById('csl-gate-done');
      document.getElementById('csl-gate-done-text').textContent = res.done;
      var again = document.getElementById('csl-gate-done-link');
      again.textContent = res.again;
      again.href = pending.href;
      if (kind === 'guide') { again.setAttribute('download', pending.getAttribute('download') || ''); again.removeAttribute('target'); }
      else { again.removeAttribute('download'); again.target = '_blank'; again.rel = 'noopener'; }
      done.hidden = false;
      done.focus();
    });
  }
})();
