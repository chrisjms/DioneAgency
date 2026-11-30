/* Dione Agency · bandeau cookies, pixel Meta et événement Lead.
 * Rien n'est chargé depuis Meta tant que la visiteuse n'a pas accepté.
 * Choix mémorisé 6 mois dans localStorage (clé dione_consent).
 */
(function () {
  'use strict';

  var KEY = 'dione_consent';
  var LEAD_FLAG = 'dione_lead';
  var MAX_AGE_MS = 182 * 24 * 60 * 60 * 1000; // 6 mois
  var meta = document.querySelector('meta[name="dione-pixel"]');
  var PIXEL_ID = meta ? meta.getAttribute('content') : '';
  var isMerci = document.body && document.body.getAttribute('data-page') === 'merci';
  var pixelLoaded = false;

  // Stockage protégé : navigation privée, stockage bloqué, aperçus…
  function lsGet(k) { try { return window.localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { window.localStorage.setItem(k, v); } catch (e) { /* ignoré */ } }
  function ssGet(k) { try { return window.sessionStorage.getItem(k); } catch (e) { return null; } }
  function ssDel(k) { try { window.sessionStorage.removeItem(k); } catch (e) { /* ignoré */ } }

  function readConsent() {
    var raw = lsGet(KEY);
    if (!raw) return null;
    try {
      var c = JSON.parse(raw);
      if (!c || (c.valeur !== 'accepte' && c.valeur !== 'refuse')) return null;
      if (!c.date || Date.now() - new Date(c.date).getTime() > MAX_AGE_MS) return null;
      return c.valeur;
    } catch (e) { return null; }
  }
  function writeConsent(valeur) {
    lsSet(KEY, JSON.stringify({ valeur: valeur, date: new Date().toISOString() }));
  }

  // Pixel Meta -----------------------------------------------------------------
  function loadPixel() {
    if (pixelLoaded || !PIXEL_ID) return;
    pixelLoaded = true;
    var n = window.fbq = function () {
      if (n.callMethod) n.callMethod.apply(n, arguments); else n.queue.push(arguments);
    };
    if (!window._fbq) window._fbq = n;
    n.push = n; n.loaded = true; n.version = '2.0'; n.queue = [];
    var s = document.createElement('script');
    s.async = true;
    var locale = { en: 'en_US', es: 'es_LA' }[(document.documentElement.getAttribute('lang') || 'fr').slice(0, 2)] || 'fr_FR';
    s.src = 'https://connect.facebook.net/' + locale + '/fbevents.js';
    document.head.appendChild(s);
    // Pas de configuration automatique ni de correspondance avancée : aucune donnée du formulaire.
    window.fbq('set', 'autoConfig', false, PIXEL_ID);
    window.fbq('init', PIXEL_ID);
    window.fbq('track', 'PageView');
  }

  function maybeLead() {
    if (!isMerci || ssGet(LEAD_FLAG) !== '1') return;
    if (readConsent() !== 'accepte' || !PIXEL_ID) return;
    loadPixel();
    window.fbq('track', 'Lead');
    ssDel(LEAD_FLAG);
  }

  function clearMetaCookies() {
    var host = window.location.hostname;
    var parts = host.split('.');
    var domains = ['', host, '.' + host];
    if (parts.length > 2) domains.push('.' + parts.slice(-2).join('.'));
    ['_fbp', '_fbc'].forEach(function (name) {
      domains.forEach(function (d) {
        document.cookie = name + '=; Max-Age=0; path=/' + (d ? '; domain=' + d : '');
      });
    });
  }

  function apply(valeur) {
    writeConsent(valeur);
    if (valeur === 'accepte') {
      if (pixelLoaded && window.fbq) window.fbq('consent', 'grant');
      loadPixel();
      maybeLead();
    } else {
      if (pixelLoaded && window.fbq) window.fbq('consent', 'revoke');
      clearMetaCookies();
      if (isMerci) ssDel(LEAD_FLAG);
    }
  }

  // Bandeau ------------------------------------------------------------------------
  var banner = document.getElementById('cookie-banner');
  var panel = document.getElementById('cookie-panel');
  var moreBtn = banner && banner.querySelector('[data-cookie-more]');
  var toggle = document.getElementById('consent-meta');
  var lastFocus = null;

  function setOpen(open, opts) {
    if (!banner) return;
    banner.hidden = !open;
    document.documentElement.classList.toggle('cookie-open', open);
    document.dispatchEvent(new CustomEvent('dione:cookie', { detail: { open: open } }));
    if (open && opts && opts.focus) {
      var title = document.getElementById('cookie-title');
      if (title) title.focus();
    }
    if (!open && lastFocus && document.contains(lastFocus)) { lastFocus.focus(); lastFocus = null; }
  }
  function setPanel(open) {
    if (!panel || !moreBtn) return;
    panel.hidden = !open;
    moreBtn.setAttribute('aria-expanded', String(open));
    if (open && toggle) toggle.checked = readConsent() === 'accepte';
  }

  if (banner) {
    banner.addEventListener('click', function (e) {
      var t = e.target.closest('button');
      if (!t) return;
      if (t.hasAttribute('data-consent')) { apply(t.getAttribute('data-consent')); setOpen(false); }
      else if (t.hasAttribute('data-cookie-more')) setPanel(panel.hidden);
      else if (t.hasAttribute('data-consent-save')) { apply(toggle && toggle.checked ? 'accepte' : 'refuse'); setOpen(false); }
    });
    banner.addEventListener('keydown', function (e) {
      // Échap ferme le bandeau rouvert, sans changer le choix déjà enregistré.
      if (e.key === 'Escape' && readConsent()) setOpen(false);
    });
  }

  document.addEventListener('click', function (e) {
    var t = e.target.closest('[data-cookie-open]');
    if (!t) return;
    e.preventDefault();
    lastFocus = t;
    setPanel(true);
    setOpen(true, { focus: true });
  });

  // Démarrage ----------------------------------------------------------------------
  var current = readConsent();
  if (current === 'accepte') { loadPixel(); maybeLead(); }
  else if (current === 'refuse') { if (isMerci) ssDel(LEAD_FLAG); }
  else setOpen(true);
})();
