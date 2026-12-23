// LAHI blog pages: scroll reveal, mobile nav, dropdowns, pagination.
(function () {
  // ---- scroll reveal (same pattern as the homepage) ----
  var reveals = document.querySelectorAll('.reveal');
  if (reveals.length) {
    if ('IntersectionObserver' in window) {
      var revObserver = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry, i) {
          if (entry.isIntersecting) {
            setTimeout(function () { entry.target.classList.add('visible'); }, i * 60);
            revObserver.unobserve(entry.target);
          }
        });
      }, { threshold: 0.08 });
      reveals.forEach(function (el) { revObserver.observe(el); });
    } else {
      reveals.forEach(function (el) { el.classList.add('visible'); });
    }
  }

  // ---- mobile nav ----
  var hamburger = document.getElementById('hamburger');
  var mobileNav = document.getElementById('mobile-nav');
  if (hamburger && mobileNav) {
    hamburger.addEventListener('click', function () {
      hamburger.classList.toggle('open');
      mobileNav.classList.toggle('open');
      hamburger.setAttribute('aria-expanded', mobileNav.classList.contains('open') ? 'true' : 'false');
    });
    mobileNav.querySelectorAll('a').forEach(function (a) {
      a.addEventListener('click', function () {
        hamburger.classList.remove('open');
        mobileNav.classList.remove('open');
        hamburger.setAttribute('aria-expanded', 'false');
      });
    });
  }
  // ---- mobile nav dropdowns (What We Offer, Resources) ----
  document.querySelectorAll('.mobile-nav-dropdown').forEach(function (mRes) {
    var mTog = mRes.querySelector('.mobile-dropdown-toggle');
    if (!mTog) return;
    mTog.addEventListener('click', function () {
      var open = mRes.classList.toggle('is-open');
      mTog.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
  });
  // ---- desktop nav dropdowns ----
  document.querySelectorAll('.nav-links .dropdown').forEach(function (dd) {
    var ddTog = dd.querySelector('.dropdown-toggle');
    if (!ddTog) return;
    ddTog.addEventListener('click', function (e) {
      e.stopPropagation();
      document.querySelectorAll('.nav-links .dropdown.is-open').forEach(function (other) {
        if (other === dd) return;
        other.classList.remove('is-open');
        var t = other.querySelector('.dropdown-toggle');
        if (t) t.setAttribute('aria-expanded', 'false');
      });
      var open = dd.classList.toggle('is-open');
      ddTog.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    document.addEventListener('click', function (e) {
      if (dd.contains(e.target)) return;
      dd.classList.remove('is-open');
      ddTog.setAttribute('aria-expanded', 'false');
    });
  });
  // ---- article: reading progress bar ----
  var progressBar = document.getElementById('reading-progress-bar');
  var articleBody = document.querySelector('.article-body');
  if (progressBar && articleBody) {
    var pTick = false;
    function updateProgress() {
      pTick = false;
      var rect = articleBody.getBoundingClientRect();
      var total = rect.height - window.innerHeight;
      var pct;
      if (total <= 0) { pct = rect.top <= 0 ? 1 : 0; }
      else { pct = Math.min(1, Math.max(0, -rect.top / total)); }
      progressBar.style.width = (pct * 100).toFixed(2) + '%';
    }
    window.addEventListener('scroll', function () {
      if (!pTick) { pTick = true; requestAnimationFrame(updateProgress); }
    }, { passive: true });
    window.addEventListener('resize', updateProgress, { passive: true });
    updateProgress();
  }

  // ---- article: sticky "up next" nudge ----
  var nudge = document.getElementById('next-nudge');
  if (nudge) {
    var dismissed = false;
    try { dismissed = sessionStorage.getItem('lahi-next-nudge') === 'off'; } catch (e) {}
    nudge.hidden = false; // JS present: visibility controlled via class
    var relSection = document.getElementById(nudge.getAttribute('data-related') || '');
    var relVisible = false;
    function pastThreshold() {
      var h = document.documentElement.scrollHeight - window.innerHeight;
      return h > 0 && (window.scrollY / h) > 0.55;
    }
    function syncNudge() {
      nudge.classList.toggle('is-visible', !dismissed && !relVisible && pastThreshold());
    }
    if (relSection && 'IntersectionObserver' in window) {
      new IntersectionObserver(function (entries) {
        relVisible = entries[0].isIntersecting;
        syncNudge();
      }, { rootMargin: '0px 0px -10% 0px' }).observe(relSection);
    }
    var closeBtn = nudge.querySelector('.next-nudge-close');
    if (closeBtn) {
      closeBtn.addEventListener('click', function (e) {
        e.preventDefault();
        dismissed = true;
        try { sessionStorage.setItem('lahi-next-nudge', 'off'); } catch (e2) {}
        syncNudge();
      });
    }
    var nTick = false;
    window.addEventListener('scroll', function () {
      if (!nTick) { nTick = true; requestAnimationFrame(function () { nTick = false; syncNudge(); }); }
    }, { passive: true });
    syncNudge();
  }

  // ---- blog link previews: hovering (or focusing) a link to another post shows its card by the pointer ----
  (function () {
    if (!window.matchMedia || !window.matchMedia('(hover: hover) and (pointer: fine)').matches || !window.fetch || !window.DOMParser) return;
    var POST = /\/blog\/([a-z0-9-]+)\/(?:index\.html)?$/;
    var SKIP = 'nav, header, footer, .blog-card, .related-card, .article-back, .next-nudge, .btn-primary, .btn-secondary, [data-no-preview]';
    var here = (location.pathname.match(POST) || [])[1];
    var cards = null, loading = null, card = null, timer = 0, hideTimer = 0, current = null, mouse = { x: 0, y: 0 };

    function slugOf(a) {
      if (!a.href || a.target === '_blank' || a.closest(SKIP) || a.querySelector('img')) return null;
      var u; try { u = new URL(a.href, location.href); } catch (e) { return null; }
      if (u.origin !== location.origin || u.hash) return null;
      var m = u.pathname.match(POST);
      return m && m[1] !== here ? { slug: m[1], listing: u.href.replace(POST, '/blog/') } : null;
    }

    // Read every card from the blog listing once.
    function load(listing) {
      if (loading) return loading;
      loading = fetch(listing, { credentials: 'same-origin' }).then(function (r) { return r.text(); }).then(function (html) {
        var doc = new DOMParser().parseFromString(html, 'text/html');
        cards = {};
        doc.querySelectorAll('a.blog-card').forEach(function (c) {
          var href = new URL(c.getAttribute('href'), listing).pathname.match(POST);
          var img = c.querySelector('.blog-card-media img');
          var top = c.querySelectorAll('.blog-card-top span:not(.blog-card-sep)');
          if (!href) return;
          cards[href[1]] = {
            img: img ? new URL(img.getAttribute('src'), listing).href : '',
            title: (c.querySelector('.blog-card-title') || {}).textContent || '',
            excerpt: (c.querySelector('.blog-card-excerpt') || {}).textContent || '',
            meta: Array.prototype.map.call(top, function (t) { return t.textContent.trim(); }).filter(Boolean).join(' · ')
          };
        });
        return cards;
      }).catch(function () { cards = {}; return cards; });
      return loading;
    }

    function build() {
      card = document.createElement('div');
      card.className = 'link-preview';
      card.setAttribute('aria-hidden', 'true');
      card.innerHTML = '<div class="link-preview-media"><img alt="" width="1600" height="900" decoding="async"></div>' +
        '<div class="link-preview-body"><p class="link-preview-meta"></p><p class="link-preview-title"></p><p class="link-preview-excerpt"></p>' +
        '<span class="link-preview-cta">Read article →</span></div>';
      document.body.appendChild(card);
    }

    function place(x, y) {
      var w = card.offsetWidth, h = card.offsetHeight, gap = 18, vw = document.documentElement.clientWidth, vh = window.innerHeight;
      var left = Math.min(Math.max(12, x + gap), vw - w - 12);
      var top = y + gap + h > vh - 12 ? y - gap - h : y + gap;
      card.style.left = left + 'px';
      card.style.top = Math.max(12, top) + 'px';
    }

    function show(a, info, viaFocus) {
      var d = cards && cards[info.slug];
      if (!d || current !== a) return;
      if (!card) build();
      card.querySelector('img').src = d.img;
      card.querySelector('.link-preview-meta').textContent = d.meta;
      card.querySelector('.link-preview-title').textContent = d.title;
      card.querySelector('.link-preview-excerpt').textContent = d.excerpt;
      card.classList.add('is-visible');
      if (viaFocus) { var r = a.getBoundingClientRect(); place(r.left, r.bottom); } else place(mouse.x, mouse.y);
    }

    function hide() {
      clearTimeout(timer); current = null;
      if (card) card.classList.remove('is-visible');
    }

    function start(a, viaFocus) {
      var info = slugOf(a);
      if (!info) return;
      clearTimeout(hideTimer); clearTimeout(timer);
      current = a;
      load(info.listing);
      loading.then(function (all) { var d = all && all[info.slug]; if (d && d.img) new Image().src = d.img; }); // warm the photo during the delay
      timer = setTimeout(function () { loading.then(function () { show(a, info, viaFocus); }); }, 280);
    }

    document.addEventListener('mouseover', function (e) {
      var a = e.target.closest && e.target.closest('a[href]');
      if (a && a !== current) start(a, false);
    });
    document.addEventListener('mouseout', function (e) {
      var a = e.target.closest && e.target.closest('a[href]');
      if (a && a === current && !a.contains(e.relatedTarget)) hideTimer = setTimeout(hide, 80);
    });
    document.addEventListener('mousemove', function (e) {
      mouse.x = e.clientX; mouse.y = e.clientY;
      if (card && card.classList.contains('is-visible') && current) place(mouse.x, mouse.y);
    }, { passive: true });
    document.addEventListener('focusin', function (e) { var a = e.target.closest && e.target.closest('a[href]'); if (a) start(a, true); });
    document.addEventListener('focusout', hide);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') hide(); });
    window.addEventListener('scroll', hide, { passive: true });
  })();

  // ---- listing: tag filter + pagination ----
  var PAGE_SIZE = 15;
  var grid = document.getElementById('blog-grid');
  var pager = document.getElementById('blog-pagination');
  var filterBar = document.getElementById('blog-filters');
  if (!grid) return;
  var cards = Array.prototype.slice.call(grid.querySelectorAll('.blog-card'));
  var filter = 'all';
  var current = 1;

  function matches(card) {
    return filter === 'all' ||
      (card.getAttribute('data-tags') || '').indexOf('|' + filter + '|') !== -1;
  }
  function setPage(page) { current = page; apply(true); }
  function btn(label, page, opts) {
    opts = opts || {};
    var b = document.createElement('button');
    b.className = 'blog-page-btn' + (opts.active ? ' is-active' : '');
    b.textContent = label;
    b.disabled = !!opts.disabled;
    if (opts.active) b.setAttribute('aria-current', 'page');
    if (!opts.disabled && !opts.active) b.addEventListener('click', function () { setPage(page); });
    return b;
  }
  function renderPager(pages) {
    if (!pager) return;
    if (pages <= 1) { pager.hidden = true; pager.innerHTML = ''; return; }
    pager.hidden = false;
    pager.innerHTML = '';
    pager.appendChild(btn('‹ Prev', current - 1, { disabled: current === 1 }));
    for (var p = 1; p <= pages; p++) pager.appendChild(btn(String(p), p, { active: p === current }));
    pager.appendChild(btn('Next ›', current + 1, { disabled: current === pages }));
  }
  function apply(doScroll) {
    var visible = cards.filter(matches);
    var pages = Math.max(1, Math.ceil(visible.length / PAGE_SIZE));
    if (current > pages) current = pages;
    var vi = 0;
    cards.forEach(function (c) {
      if (!matches(c)) { c.style.display = 'none'; return; }
      var page = Math.floor(vi / PAGE_SIZE) + 1; vi++;
      c.style.display = (page === current) ? '' : 'none';
    });
    renderPager(pages);
    if (doScroll) window.scrollTo({ top: grid.offsetTop - 90, behavior: 'smooth' });
  }
  if (filterBar) {
    filterBar.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('.blog-filter') : null;
      if (!b) return;
      filterBar.querySelectorAll('.blog-filter').forEach(function (x) {
        x.classList.remove('is-active');
        x.setAttribute('aria-pressed', 'false');
      });
      b.classList.add('is-active');
      b.setAttribute('aria-pressed', 'true');
      filter = b.getAttribute('data-filter');
      current = 1;
      apply(false);
    });
  }
  apply(false);
})();
