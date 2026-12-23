/* Shows which nav item is active.
   - Other pages: marks the item for the current page (Blogs, Composite Skill Lab Set Up).
   - Homepage: follows the section being read as the user scrolls. */
(function () {
  'use strict';

  var ACTIVE = 'is-active-nav';
  var links = [].slice.call(document.querySelectorAll(
    '.nav-links a:not(.nav-cta), .mobile-nav-overlay a.mobile-nav-link:not(.mobile-cta), .mobile-nav-overlay a.mobile-sub-nav-link'
  ));
  if (!links.length) return;

  function clean(path) {
    return path.replace(/index\.html$/, '').replace(/\/+$/, '/') || '/';
  }
  var here = clean(location.pathname);
  var root = clean(new URL('.', document.querySelector('.nav-logo') ? document.querySelector('.nav-logo').href : location.href).pathname);
  // Homepage = nav links point at sections on this same page.
  var isHome = links.some(function (a) {
    var url = new URL(a.href, location.href);
    return url.hash.length > 1 && url.pathname === location.pathname && document.getElementById(url.hash.slice(1));
  });

  // The dropdown toggle (desktop or mobile) that holds a link, if any.
  function parentToggle(a) {
    var dd = a.closest('.dropdown, .mobile-nav-dropdown');
    return dd ? dd.querySelector('.dropdown-toggle, .mobile-dropdown-toggle') : null;
  }

  function mark(el, current) {
    el.classList.add(ACTIVE);
    if (current) el.setAttribute('aria-current', current);
  }

  // ── Page-level: links to another page (no #hash) that match this page ──
  if (!isHome) {
    links.forEach(function (a) {
      var url = new URL(a.href, location.href);
      if (url.hash || url.origin !== location.origin) return;
      var target = clean(url.pathname);
      if (target === root) return;
      if (here.indexOf(target) === 0) {
        mark(a, 'page');
        var t = parentToggle(a);
        if (t) mark(t);
      }
    });
    return;
  }

  // ── Homepage scroll spy ──
  // Section id → nav hash it belongs to. 'resources' is resolved from its open tab.
  var MAP = [
    ['about', '#about'],
    ['policy', '#about'],
    ['programmes', '#programmes'],
    ['testimonials', '#programmes'],
    ['comparison', '#programmes'],
    ['partners', '#partners'],
    ['timetable-gen', '#timetable-gen'],
    ['visit', '#visit'],
    ['register', null],
    ['faq', '#faq'],
    ['resources', 'resources'],
    ['gallery-mosaic', '#gallery-mosaic']
  ];
  var sections = MAP.map(function (m) {
    return { el: document.getElementById(m[0]), hash: m[1] };
  }).filter(function (s) {
    return s.el && s.el.offsetParent !== null;
  });

  function linksFor(hash) {
    return links.filter(function (a) {
      return new URL(a.href, location.href).hash === hash;
    });
  }

  function resourcesHash() {
    var web = document.getElementById('res-panel-webinars');
    var bro = document.getElementById('res-panel-brochures');
    if (web && web.style.display !== 'none') return '#resources-webinars';
    if (bro && bro.style.display !== 'none') return '#resources-brochures';
    return null; // Guides & Tools tab: highlight "Resources" only
  }

  var currentKey;
  function setActive(hash) {
    var key = String(hash);
    if (key === currentKey) return;
    currentKey = key;
    document.querySelectorAll('.' + ACTIVE).forEach(function (el) {
      el.classList.remove(ACTIVE);
      if (el.getAttribute('aria-current') === 'location') el.removeAttribute('aria-current');
    });
    if (!hash) return;
    if (hash === 'resources') {
      var sub = resourcesHash();
      if (sub) return setActive(sub);
      linksFor('#resources-webinars').forEach(function (a) {
        var t = parentToggle(a);
        if (t) mark(t);
      });
      return;
    }
    linksFor(hash).forEach(function (a) {
      mark(a, 'location');
      var t = parentToggle(a);
      if (t) mark(t);
    });
  }

  function update() {
    var line = window.innerHeight * 0.35;
    var hash = null;
    for (var i = 0; i < sections.length; i++) {
      if (sections[i].el.getBoundingClientRect().top <= line) hash = sections[i].hash;
      else break;
    }
    // At the very bottom, the last section wins even if it is short.
    if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4 && sections.length) {
      hash = sections[sections.length - 1].hash;
    }
    if (hash === 'resources') currentKey = null; // tab may have changed
    setActive(hash);
  }

  var ticking = false;
  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(function () {
      ticking = false;
      update();
    });
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll);
  document.addEventListener('click', function (e) {
    if (e.target.closest('[role="tab"], .res-tab, .resource-tab')) setTimeout(update, 50);
  });
  update();
})();
