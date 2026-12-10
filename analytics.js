// LAHI for Schools — analytics events + cookie consent.
// Loaded on every page after the GA4 snippet in <head> (which sets Consent Mode defaults).
//
// Events (GA4):
//   book_call_click  – any link to the booking calendar          { placement, link_text, link_url }
//   pdf_download     – PDF / brochure download links              { file_name, link_text, link_url }
//   generate_lead    – successful form submit (called by forms)   { form_name }
//   ui_click         – any element with data-gtag-label           { label }
(function () {
  'use strict';

  var CONSENT_KEY = 'lahi-analytics-consent'; // 'granted' | 'denied'
  var inFrame = window.self !== window.top;   // e.g. timetable generator inside the homepage modal

  function gtagSafe() {
    if (typeof window.gtag === 'function') window.gtag.apply(null, arguments);
  }

  function getConsent() {
    try { return localStorage.getItem(CONSENT_KEY); } catch (e) { return null; }
  }

  function setConsent(value) {
    try { localStorage.setItem(CONSENT_KEY, value); } catch (e) { /* storage blocked — choice lasts this page only */ }
    gtagSafe('consent', 'update', { analytics_storage: value === 'granted' ? 'granted' : 'denied' });
  }

  // Public helper for forms and other scripts.
  window.lahiTrack = function (eventName, params) {
    gtagSafe('event', eventName, params || {});
  };

  // ── Click tracking (one delegated listener) ───────────────
  var CALENDAR_RE = /calendar\.app\.google|calendar\.google\.com\/calendar\/appointments/i;

  function text(el) {
    return (el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 100);
  }

  function placementOf(a) {
    if (a.getAttribute('data-gtag-label')) return a.getAttribute('data-gtag-label');
    if (a.closest('.mobile-nav-overlay')) return 'mobile_menu';
    if (a.closest('nav')) return 'nav';
    if (a.closest('.article-inline-cta, .article-body')) return 'blog_article';
    if (a.closest('.ra-success')) return 'readiness_success';
    if (a.closest('footer')) return 'footer';
    var section = a.closest('section[id]');
    return section ? 'section_' + section.id : 'other';
  }

  function fileNameOf(a) {
    var label = text(a);
    try {
      var path = new URL(a.href, location.href).pathname;
      var last = decodeURIComponent(path.split('/').pop() || '');
      if (/\.pdf$/i.test(last)) return last;
    } catch (e) { /* ignore */ }
    var card = a.closest('.brochure-card, .resource-card');
    var title = card && card.querySelector('h3, h4');
    return title ? text(title) : label;
  }

  document.addEventListener('click', function (e) {
    var el = e.target.closest && e.target.closest('a, button, [data-gtag-label]');
    if (!el) return;
    // Gated downloads (Composite Skill Lab page) report their own events once the details are in.
    if (el.hasAttribute('data-gate') || el.hasAttribute('data-no-auto-track')) return;
    var href = el.tagName === 'A' ? (el.getAttribute('href') || '') : '';

    if (href && CALENDAR_RE.test(href)) {
      window.lahiTrack('book_call_click', { placement: placementOf(el), link_text: text(el), link_url: el.href });
      return;
    }
    if (href && (/\.pdf(\?|#|$)/i.test(href) || el.matches('.brochure-dl-btn, .resource-dl-btn'))) {
      window.lahiTrack('pdf_download', { file_name: fileNameOf(el), link_text: text(el), link_url: el.href });
      return;
    }
    var label = el.getAttribute('data-gtag-label');
    if (label) window.lahiTrack('ui_click', { label: label });
  }, true);

  // ── Cookie notice ─────────────────────────────────────────
  var banner = null;

  function closeBanner() {
    if (!banner) return;
    banner.classList.remove('is-visible');
    var b = banner;
    setTimeout(function () { if (b.parentNode) b.parentNode.removeChild(b); }, 250);
    banner = null;
  }

  function openBanner() {
    if (inFrame || banner) return;
    banner = document.createElement('div');
    banner.className = 'cookie-notice';
    banner.setAttribute('role', 'dialog');
    banner.setAttribute('aria-live', 'polite');
    banner.setAttribute('aria-label', 'Cookie preferences');
    banner.innerHTML =
      '<p class="cookie-notice-text"><strong>We value your privacy.</strong> ' +
      'With your permission, we use analytics cookies (Google Analytics) to understand how visitors use this site so we can improve it. ' +
      'We don’t use advertising cookies. You can change your choice anytime from “Cookie settings” in the footer.</p>' +
      '<div class="cookie-notice-actions">' +
      '<button type="button" class="cookie-btn cookie-btn--ghost" data-consent="denied">Decline</button>' +
      '<button type="button" class="cookie-btn cookie-btn--primary" data-consent="granted">Accept</button>' +
      '</div>';
    banner.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-consent]');
      if (!btn) return;
      setConsent(btn.getAttribute('data-consent'));
      closeBanner();
    });
    document.body.appendChild(banner);
    requestAnimationFrame(function () { if (banner) banner.classList.add('is-visible'); });
  }

  // "Cookie settings" links in footers reopen the notice.
  document.addEventListener('click', function (e) {
    var link = e.target.closest && e.target.closest('[data-cookie-settings]');
    if (!link) return;
    e.preventDefault();
    openBanner();
    var first = banner && banner.querySelector('.cookie-btn--primary');
    if (first) first.focus();
  });

  function init() {
    if (!getConsent()) openBanner();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
