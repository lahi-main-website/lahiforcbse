// Composite Skill Lab page: equipment tabs, FAQ accordion, self-check checklist, interest form.
(function () {
  'use strict';

  // ── Equipment & safety tabs ───────────────────────────────
  var tabs = Array.prototype.slice.call(document.querySelectorAll('.csl-tab[role="tab"]'));
  function selectTab(tab, focus) {
    tabs.forEach(function (t) {
      var on = t === tab;
      t.setAttribute('aria-selected', on ? 'true' : 'false');
      t.tabIndex = on ? 0 : -1;
      var panel = document.getElementById(t.getAttribute('aria-controls'));
      if (panel) panel.hidden = !on;
    });
    if (focus) tab.focus();
  }
  tabs.forEach(function (tab, i) {
    tab.addEventListener('click', function () { selectTab(tab, false); });
    tab.addEventListener('keydown', function (e) {
      var next = null;
      if (e.key === 'ArrowRight') next = tabs[(i + 1) % tabs.length];
      else if (e.key === 'ArrowLeft') next = tabs[(i - 1 + tabs.length) % tabs.length];
      else if (e.key === 'Home') next = tabs[0];
      else if (e.key === 'End') next = tabs[tabs.length - 1];
      if (next) { e.preventDefault(); selectTab(next, true); }
    });
  });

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

  // "Email me when CBSE updates the CSL rules" → tick the box on the form below
  document.querySelectorAll('[data-wants-updates]').forEach(function (link) {
    link.addEventListener('click', function () {
      var cb = document.getElementById('csl-updates');
      if (cb) cb.checked = true;
    });
  });

  // ── Interest form → same Google Form as the homepage "Register Interest" ──
  var form = document.getElementById('csl-form');
  if (!form) return;
  var FORM_ACTION = 'https://docs.google.com/forms/u/0/d/1IJOLYOuNVDQh9KapRbA--t02vHXOp6-6NmfW8ajwb7w/formResponse';
  var errorEl = document.getElementById('csl-form-error');
  var F = form.elements; // read fields by name via the elements collection (form.name is the form's own attribute)

  function digits(v) { return String(v || '').replace(/\D/g, ''); }

  F.namedItem('mobile').addEventListener('input', function () {
    var d = digits(F.namedItem('mobile').value);
    if (d.length > 10) d = d.slice(0, 10);
    if (F.namedItem('mobile').value !== d) F.namedItem('mobile').value = d;
  });

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var v = {
      name: F.namedItem('name').value.trim(), school: F.namedItem('school').value.trim(), mobile: digits(F.namedItem('mobile').value),
      email: F.namedItem('email').value.trim(), city: F.namedItem('city').value.trim(), interest: F.namedItem('interest').value,
      updates: F.namedItem('updates').checked
    };
    var problem = '';
    if (!v.name || !v.school || !v.mobile || !v.email || !v.city) problem = 'Please fill in all the fields marked *.';
    else if (!/^[6-9]\d{9}$/.test(v.mobile)) problem = 'Please enter a valid 10-digit mobile number.';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.email)) problem = 'Please enter a valid email address.';
    if (problem) {
      errorEl.textContent = problem;
      errorEl.hidden = false;
      return;
    }
    errorEl.hidden = true;

    var message = 'Submitted from the Composite Skill Lab page.' + (v.updates ? ' Please email me when CBSE updates the CSL rules.' : '');
    var data = {
      'entry.1636702703': v.name,
      'entry.1668516713': v.school,
      'entry.1389543012': v.city,
      'entry.981096840': v.mobile,
      'entry.330010300': v.email,
      'entry.1586340247': v.interest,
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

    if (window.lahiTrack) window.lahiTrack('generate_lead', { form_name: 'csl_page_interest', interest: v.interest });
    form.hidden = true;
    var ok = document.getElementById('csl-form-success');
    ok.hidden = false;
    ok.focus();
  });
})();
