/* Dione Agency · formulaire en 2 étapes, bouton collant mobile, fenêtre « Politique de confidentialité ».
 * Règles : contenu/formulaire.md du dossier de handoff.
 */
(function () {
  'use strict';

  // Textes selon la langue de la page (<html lang>) : fr, en ou es.
  var LANG = (document.documentElement.getAttribute('lang') || 'fr').slice(0, 2);
  var TEXTES = {
    fr: {
      prenom: 'Indique ton prénom ou un pseudo (2 caractères minimum).',
      instagramVide: 'Indique ton @ Instagram pour que je puisse te répondre.',
      instagramFormat: 'Ton identifiant Instagram ne semble pas complet. Exemple : @tonpseudo',
      whatsappVide: 'Indique ton numéro WhatsApp pour que je puisse te répondre.',
      whatsappFormat: 'Vérifie ton numéro. Exemple : 06 12 34 56 78, ou +32 470 12 34 56 hors de France.',
      pays: 'Choisis ton pays dans la liste.',
      ageVide: 'Indique ton âge.',
      ageNombre: 'Indique ton âge en chiffres, par exemple 24.',
      ageMineur: 'Dione Agency s\'adresse uniquement aux personnes majeures. Nous ne pouvons pas donner suite à ta candidature.',
      situation: 'Choisis la réponse qui te correspond.',
      message: 'Ton message est un peu long : 1000 caractères maximum.',
      consentement: 'Ton accord est nécessaire pour que je puisse te recontacter.',
      etape1: 'Étape 1 sur 2', etape2: 'Étape 2 sur 2', nom1: 'Tes coordonnées', nom2: 'Ton profil',
      envoyer: 'Envoyer ma candidature', envoi: 'Envoi…'
    },
    en: {
      prenom: 'Enter your first name or a nickname (at least 2 characters).',
      instagramVide: 'Enter your Instagram @ so I can reply to you.',
      instagramFormat: 'Your Instagram username looks incomplete. Example: @yourusername',
      whatsappVide: 'Enter your WhatsApp number so I can reply to you.',
      whatsappFormat: 'Check your number and include your country code. Example: +44 7911 123456.',
      pays: 'Choose your country from the list.',
      ageVide: 'Enter your age.',
      ageNombre: 'Enter your age in numbers, for example 24.',
      ageMineur: 'Dione Agency is for adults only. We can\'t take your application any further.',
      situation: 'Choose the answer that fits you.',
      message: 'Your message is a little long: 1,000 characters maximum.',
      consentement: 'I need your consent to be able to contact you.',
      etape1: 'Step 1 of 2', etape2: 'Step 2 of 2', nom1: 'Your contact details', nom2: 'Your profile',
      envoyer: 'Send my application', envoi: 'Sending…'
    },
    es: {
      prenom: 'Escribí tu nombre o un apodo (mínimo 2 caracteres).',
      instagramVide: 'Escribí tu @ de Instagram para que pueda responderte.',
      instagramFormat: 'Tu usuario de Instagram parece incompleto. Ejemplo: @tuusuario',
      whatsappVide: 'Escribí tu número de WhatsApp para que pueda responderte.',
      whatsappFormat: 'Revisá tu número e incluí el código de país. Ejemplo: +54 9 11 1234 5678.',
      pays: 'Elegí tu país de la lista.',
      ageVide: 'Escribí tu edad.',
      ageNombre: 'Escribí tu edad en números, por ejemplo 24.',
      ageMineur: 'Dione Agency es solo para mayores de edad. No podemos avanzar con tu postulación.',
      situation: 'Elegí la respuesta que te corresponde.',
      message: 'Tu mensaje es un poco largo: máximo 1000 caracteres.',
      consentement: 'Necesito tu acuerdo para poder contactarte.',
      etape1: 'Paso 1 de 2', etape2: 'Paso 2 de 2', nom1: 'Tus datos de contacto', nom2: 'Tu perfil',
      envoyer: 'Enviar mi postulación', envoi: 'Enviando…'
    }
  };
  if (!TEXTES[LANG]) LANG = 'fr';
  var MSG = TEXTES[LANG];
  var ALERT_ICON = '<svg class="icon" aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16.5v.01"/></svg>';
  var UTM_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content'];
  var TIMEOUT_MS = 15000;

  function ssGet(k) { try { return window.sessionStorage.getItem(k); } catch (e) { return null; } }
  function ssSet(k, v) { try { window.sessionStorage.setItem(k, v); } catch (e) { /* ignoré */ } }

  // UTM : repris de l'URL d'arrivée, gardés pour la session (jamais fbclid).
  (function captureUtm() {
    var params = new URLSearchParams(window.location.search);
    var found = {};
    var any = false;
    UTM_KEYS.forEach(function (k) {
      var v = params.get(k);
      if (v) { found[k] = v.slice(0, 100); any = true; }
    });
    if (any) ssSet('dione_utm', JSON.stringify(found));
  })();
  function readUtm() {
    try { return JSON.parse(ssGet('dione_utm') || '{}') || {}; } catch (e) { return {}; }
  }

  // Suivi anonyme du parcours ----------------------------------------------------------
  // Mesure où les visiteurs décrochent. Chaque événement part au plus une fois par session (onglet),
  // vers le même script Google que le formulaire, qui l'écrit dans l'onglet « events ».
  // Envoyé : nom, horodatage, identifiant de session aléatoire (sessionStorage, pas de cookie),
  // utm_source, utm_content, langue. Jamais le contenu des champs ; le script ne voit pas l'IP.
  var EVENT_ENDPOINT = (function () {
    var f = document.getElementById('candidature-form');
    return f ? f.getAttribute('data-endpoint') || '' : null; // null : page sans formulaire, aucun suivi
  })();
  var eventsSent = {};
  try { eventsSent = JSON.parse(ssGet('dione_ev') || '{}') || {}; } catch (e) { eventsSent = {}; }
  function sessionId() {
    var id = ssGet('dione_sid');
    if (id && /^[a-f0-9]{32}$/.test(id)) return id;
    var b = new Uint8Array(16);
    if (window.crypto && window.crypto.getRandomValues) window.crypto.getRandomValues(b);
    else for (var i = 0; i < 16; i++) b[i] = Math.floor(Math.random() * 256);
    id = Array.prototype.map.call(b, function (x) { return (x < 16 ? '0' : '') + x.toString(16); }).join('');
    ssSet('dione_sid', id);
    return id;
  }
  function track(name, detail) {
    // Tout est protégé : une erreur ou un échec d'envoi ne remonte jamais au formulaire ni à l'écran.
    try {
      if (EVENT_ENDPOINT === null || eventsSent[name]) return;
      eventsSent[name] = 1;
      ssSet('dione_ev', JSON.stringify(eventsSent));
      var utm = readUtm();
      var data = {
        type: 'event',
        evenement: name,
        detail: detail || '',
        horodatage: new Date().toISOString(),
        session: sessionId(),
        langue: LANG,
        utm_source: utm.utm_source || '',
        utm_content: utm.utm_content || ''
      };
      if (!EVENT_ENDPOINT) {
        if (window.console) console.info('[Dione] Mode démonstration, événement non envoyé :', data);
        return;
      }
      // Envoi « à l'aveugle » (no-cors), jamais attendu : la réponse n'est pas lue.
      // keepalive : l'envoi aboutit même si la page change juste après (form_submit, clic vers le formulaire).
      fetch(EVENT_ENDPOINT, { method: 'POST', body: new URLSearchParams(data), mode: 'no-cors', credentials: 'omit', keepalive: true })
        .catch(function () { /* mesure seulement : un échec ne gêne jamais la visite */ });
    } catch (e) { /* idem */ }
  }


  if (EVENT_ENDPOINT !== null) {
    track('page_loaded');

    // Défilement : 25, 50, 75 et 100 % de la page vus.
    var scrollTick = false;
    var checkScroll = function () {
      scrollTick = false;
      var doc = document.documentElement;
      var max = doc.scrollHeight;
      if (!max) return;
      var vu = (window.scrollY + window.innerHeight) / max;
      [25, 50, 75, 100].forEach(function (pct) {
        if (vu >= (pct === 100 ? 0.98 : pct / 100)) track('scroll_' + pct);
      });
    };
    window.addEventListener('scroll', function () {
      if (!scrollTick) { scrollTick = true; window.requestAnimationFrame(checkScroll); }
    }, { passive: true });
    window.addEventListener('load', checkScroll);

    // Clic sur un bouton « Postuler » : hero, barre fixe mobile ou en-tête (ordinateur).
    document.addEventListener('click', function (e) {
      var a = e.target.closest && e.target.closest('#hero-cta, #sticky-cta a, .header-cta');
      if (!a) return;
      track('cta_click', a.id === 'hero-cta' ? 'hero' : a.classList.contains('header-cta') ? 'entete' : 'barre');
    });

    // Le formulaire apparaît à l'écran (au moins un quart visible).
    var carte = document.getElementById('formulaire');
    if (carte && 'IntersectionObserver' in window) {
      var vuForm = new IntersectionObserver(function (entries) {
        if (entries.some(function (en) { return en.isIntersecting; })) { track('form_in_view'); vuForm.disconnect(); }
      }, { threshold: 0.25 });
      vuForm.observe(carte);
    }
  }

  // Validation -----------------------------------------------------------------------
  function normalizeWhatsapp(raw) {
    var t = String(raw || '').trim();
    if (!t) return { empty: true };
    if (!/^\+?[0-9\s.\-()]+$/.test(t)) return { ok: false };
    var d = t.replace(/\D/g, '');
    if (t.charAt(0) !== '+') {
      if (d.indexOf('00') === 0) d = d.slice(2);                        // 0033… → +33…
      else if (LANG !== 'fr') return { ok: false };                     // en, es : indicatif du pays obligatoire
      else if (/^0[1-9][0-9]{8}$/.test(d)) d = '33' + d.slice(1);      // 06 12 34 56 78 → +33 6 12 34 56 78
      else if (d.charAt(0) === '0') return { ok: false };              // autre numéro national : indicatif requis
    }
    if (d.charAt(0) === '0' || d.length < 8 || d.length > 15) return { ok: false };
    return { ok: true, value: '+' + d };
  }

  var form = document.getElementById('candidature-form');
  if (form) initForm(form);

  function initForm(form) {
    var el = form.elements;
    var card = form.closest('.form-card') || form;
    var fs1 = document.getElementById('etape-1');
    var fs2 = document.getElementById('etape-2');
    var title = document.getElementById('form-step-title');
    var stepLabel = form.querySelector('[data-step-label]');
    var stepName = form.querySelector('[data-step-name]');
    var stepSeg = form.querySelector('[data-step-seg]');
    var champInsta = document.getElementById('champ-instagram');
    var champWa = document.getElementById('champ-whatsapp');
    var alertBox = document.getElementById('form-alert');
    var submitBtn = form.querySelector('[data-submit]');
    var submitLabel = form.querySelector('[data-submit-label]');
    var endpoint = form.getAttribute('data-endpoint') || '';
    var merciUrl = form.getAttribute('data-merci') || '/merci';
    var step = 1;
    var busy = false;

    function controls(name) {
      var c = el[name];
      if (!c) return [];
      return c.tagName ? [c] : Array.prototype.slice.call(c);
    }
    function checkedValues(name) {
      return controls(name).filter(function (c) { return c.checked; }).map(function (c) { return c.value; });
    }
    function canal() { return el.canal.value === 'whatsapp' ? 'whatsapp' : 'instagram'; }

    // État visuel des choix (repli sans :has())
    function syncChoices() {
      Array.prototype.forEach.call(form.querySelectorAll('.choice'), function (l) {
        var i = l.querySelector('input');
        l.classList.toggle('is-checked', !!(i && i.checked));
      });
    }
    form.addEventListener('focusin', function (e) {
      var l = e.target.closest && e.target.closest('.choice');
      if (l && e.target.matches(':focus-visible')) l.classList.add('is-focus');
    });
    form.addEventListener('focusout', function (e) {
      var l = e.target.closest && e.target.closest('.choice');
      if (l) l.classList.remove('is-focus');
    });
    form.addEventListener('keyup', function (e) {
      // Flèches dans un groupe radio : le focus change sans focusin « clavier » détectable partout.
      var l = e.target.closest && e.target.closest('.choice');
      if (l && e.target.matches(':focus-visible')) l.classList.add('is-focus');
    });

    function syncCanal() {
      var c = canal();
      champInsta.hidden = c !== 'instagram';
      champWa.hidden = c !== 'whatsapp';
    }

    // Erreurs ---------------------------------------------------------------------
    function wrapOf(name) { return form.querySelector('[data-field~="' + name + '"]'); }
    function addDesc(c, id) {
      var ids = (c.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean);
      if (ids.indexOf(id) < 0) ids.push(id);
      c.setAttribute('aria-describedby', ids.join(' '));
    }
    function removeDesc(c, id) {
      var ids = (c.getAttribute('aria-describedby') || '').split(/\s+/).filter(function (x) { return x && x !== id; });
      if (ids.length) c.setAttribute('aria-describedby', ids.join(' ')); else c.removeAttribute('aria-describedby');
    }
    function clearError(name) {
      var id = 'erreur-' + name;
      var p = document.getElementById(id);
      if (!p) return;
      p.parentNode.removeChild(p);
      var w = wrapOf(name);
      if (w) w.classList.remove('has-error');
      controls(name).forEach(function (c) { c.removeAttribute('aria-invalid'); removeDesc(c, id); });
    }
    function setError(name, msg) {
      clearError(name);
      var w = wrapOf(name);
      if (!w) return;
      var id = 'erreur-' + name;
      var p = document.createElement('p');
      p.className = 'error';
      p.id = id;
      p.setAttribute('role', 'alert');
      p.innerHTML = ALERT_ICON;
      p.appendChild(document.createTextNode(msg));
      w.appendChild(p);
      w.classList.add('has-error');
      controls(name).forEach(function (c) { c.setAttribute('aria-invalid', 'true'); addDesc(c, id); });
    }
    function showErrors(errs) {
      errs.forEach(function (e) { setError(e[0], e[1]); });
      if (!errs.length) return;
      var first = controls(errs[0][0]);
      var target = first.filter(function (c) { return c.checked; })[0] || first[0];
      if (target) target.focus();
    }
    function clearAll(names) { names.forEach(clearError); }

    var STEP1 = ['prenom', 'instagram', 'whatsapp'];
    var STEP2 = ['pays', 'age', 'situation', 'message', 'consentement_rgpd'];

    function validate1() {
      var errs = [];
      if (el.prenom.value.trim().length < 2) errs.push(['prenom', MSG.prenom]);
      if (canal() === 'whatsapp') {
        var w = normalizeWhatsapp(el.whatsapp.value);
        if (w.empty) errs.push(['whatsapp', MSG.whatsappVide]);
        else if (!w.ok) errs.push(['whatsapp', MSG.whatsappFormat]);
      } else {
        var h = el.instagram.value.trim();
        if (!h) errs.push(['instagram', MSG.instagramVide]);
        else if (!/^@?[A-Za-z0-9._]{1,30}$/.test(h)) errs.push(['instagram', MSG.instagramFormat]);
      }
      return errs;
    }
    function validate2() {
      var errs = [];
      if (!el.pays.value) errs.push(['pays', MSG.pays]);
      var a = el.age.value.trim();
      if (!a) errs.push(['age', MSG.ageVide]);
      else if (!/^[0-9]{1,2}$/.test(a)) errs.push(['age', MSG.ageNombre]);
      else if (parseInt(a, 10) < 18) errs.push(['age', MSG.ageMineur]);
      if (!checkedValues('situation').length) errs.push(['situation', MSG.situation]);
      if (el.message.value.length > 1000) errs.push(['message', MSG.message]);
      if (!el.consentement_rgpd.checked) errs.push(['consentement_rgpd', MSG.consentement]);
      return errs;
    }

    // Étapes ------------------------------------------------------------------------
    function goTo(n) {
      step = n;
      fs1.hidden = n !== 1;
      fs2.hidden = n !== 2;
      stepLabel.textContent = n === 2 ? MSG.etape2 : MSG.etape1;
      stepName.textContent = n === 2 ? MSG.nom2 : MSG.nom1;
      stepSeg.classList.toggle('is-on', n === 2);
      card.scrollIntoView({ block: 'start' });
      title.focus({ preventScroll: true });
    }

    function setBusy(on) {
      busy = on;
      submitBtn.disabled = on;
      if (on) submitBtn.setAttribute('aria-busy', 'true'); else submitBtn.removeAttribute('aria-busy');
      submitLabel.textContent = on ? MSG.envoi : MSG.envoyer;
    }

    function payload() {
      var c = canal();
      var utm = readUtm();
      var data = {
        soumis_le: new Date().toISOString(),
        prenom: el.prenom.value.trim(),
        langue: LANG,
        canal: c,
        instagram: c === 'instagram' ? el.instagram.value.trim().replace(/^@/, '') : '',
        whatsapp: c === 'whatsapp' ? normalizeWhatsapp(el.whatsapp.value).value : '',
        majeure: 'true', // plus de case à cocher : la majorité découle de l'âge (18 ans minimum, vérifié ci-dessus et par le script)
        pays: el.pays.value,
        ville: el.ville.value.trim(),
        age: String(parseInt(el.age.value.trim(), 10)),
        situation: el.situation.value,
        message: el.message.value.trim(),
        consentement_rgpd: 'true',
        version_consentement: form.getAttribute('data-consent-version') || '',
        site_web: el.site_web.value
      };
      UTM_KEYS.forEach(function (k) { data[k] = utm[k] || ''; });
      return data;
    }

    function post(data) {
      if (!endpoint) {
        // Mode démonstration (aperçu sans FORM_ENDPOINT) : aucun envoi.
        if (window.console) console.info('[Dione] Mode démonstration, données non envoyées :', data);
        return new Promise(function (resolve) { setTimeout(function () { resolve(true); }, 700); });
      }
      var ctrl = typeof AbortController === 'function' ? new AbortController() : null;
      var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, TIMEOUT_MS);
      return fetch(endpoint, {
        method: 'POST',
        body: new URLSearchParams(data),
        credentials: 'omit',
        redirect: 'follow',
        signal: ctrl ? ctrl.signal : undefined
      }).then(function (res) {
        if (!res.ok) return false;
        return res.json().then(function (j) { return !!(j && j.ok === true); });
      }).catch(function () { return false; }).then(function (ok) {
        clearTimeout(timer);
        return ok;
      });
    }

    function next() {
      clearAll(STEP1);
      var errs = validate1();
      if (errs.length) { showErrors(errs); return; }
      track('step1_start'); // déjà parti dans presque tous les cas ; garantit l'ordre du parcours
      track('step1_done');
      goTo(2);
    }

    function send() {
      clearAll(STEP2);
      var errs1 = validate1();
      if (errs1.length) { goTo(1); showErrors(errs1); return; }
      var errs = validate2();
      if (errs.length) { showErrors(errs); return; }
      alertBox.hidden = true;

      // Piège à robots rempli : succès affiché, rien n'est enregistré, pas d'événement Lead.
      if (el.site_web.value) { window.location.assign(merciUrl); return; }

      var data = payload();
      track('form_submit');
      setBusy(true);
      post(data).then(function (ok) {
        if (!ok) {
          setBusy(false);
          alertBox.hidden = false;
          return;
        }
        ssSet('dione_prenom', data.prenom);
        ssSet('dione_canal', data.canal);
        ssSet('dione_lead', '1');
        window.location.assign(merciUrl);
      });
    }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (busy) return;
      if (step === 1) next(); else send();
    });
    form.querySelector('[data-back]').addEventListener('click', function () {
      clearAll(STEP2);
      alertBox.hidden = true;
      goTo(1);
    });

    function onEdit(e) {
      var name = e.target.name;
      if (!name) return;
      syncChoices();
      if (name === 'canal') { syncCanal(); clearError('instagram'); clearError('whatsapp'); return; }
      clearError(name);
    }
    form.addEventListener('input', onEdit);
    form.addEventListener('change', onEdit);

    // Premier champ touché à l'étape 1 (toucher, focus, saisie ou choix du canal).
    ['pointerdown', 'focusin', 'input', 'change'].forEach(function (type) {
      fs1.addEventListener(type, function () { track('step1_start'); });
    });

    syncChoices();
    syncCanal();
  }

  // Fenêtre « Politique de confidentialité » ---------------------------------------------
  var dialog = document.getElementById('politique-dialog');
  if (dialog && typeof dialog.showModal === 'function') {
    document.addEventListener('click', function (e) {
      var a = e.target.closest('[data-policy-open]');
      if (!a) return;
      e.preventDefault(); // le lien reste un vrai lien si la fenêtre n'est pas prise en charge
      dialog.showModal();
      dialog.scrollTop = 0;
    });
    dialog.querySelector('[data-dialog-close]').addEventListener('click', function () { dialog.close(); });
    dialog.addEventListener('click', function (e) { if (e.target === dialog) dialog.close(); });
  }

  // Bouton collant mobile --------------------------------------------------------------
  // Affiché en permanence, du haut au bas de la page. Il s'efface seulement quand il recouvrirait
  // le formulaire (champs, bouton d'envoi), clavier ouvert ou bandeau cookies affiché.
  var sticky = document.getElementById('sticky-cta');
  var formCard = document.getElementById('formulaire');
  if (sticky) {
    var state = { form: false, keyboard: false };
    var update = function () {
      var cookieOpen = document.documentElement.classList.contains('cookie-open');
      sticky.classList.toggle('is-visible', !state.form && !state.keyboard && !cookieOpen);
    };
    if (formCard) {
      // Le formulaire passe-t-il dans la bande du bas de l'écran, là où se place le bouton ?
      var ticking = false;
      var checkForm = function () {
        ticking = false;
        var r = formCard.getBoundingClientRect();
        var h = window.innerHeight;
        var covers = r.top < h && r.bottom > h - (sticky.offsetHeight || 80);
        if (covers !== state.form) { state.form = covers; update(); }
      };
      var onScroll = function () { if (!ticking) { ticking = true; window.requestAnimationFrame(checkForm); } };
      window.addEventListener('scroll', onScroll, { passive: true });
      window.addEventListener('resize', onScroll);
      checkForm();
    }
    // Clavier affiché : un champ de saisie a le focus.
    var isTyping = function (t) { return t && t.matches && t.matches('input:not([type=checkbox]):not([type=radio]), select, textarea'); };
    document.addEventListener('focusin', function (e) { state.keyboard = isTyping(e.target); update(); });
    document.addEventListener('focusout', function () { state.keyboard = false; setTimeout(update, 50); });
    document.addEventListener('dione:cookie', update);
    update();
  }

  // Garanties et conditions : accordéons sur mobile -------------------------------------------
  // Chaque titre devient un bouton qui déplie son détail. Sans JS ou au-dessus de 768px, tout reste affiché.
  if (window.matchMedia) {
    var petitEcran = window.matchMedia('(max-width: 767.98px)');
    var chevron = document.querySelector('.faq summary .icon');
    var accordeon = function (liste, selItem, selTitre, selDetail, prefixe) {
      if (!liste) return;
      var items = Array.prototype.map.call(liste.querySelectorAll(selItem), function (item, i) {
        var h = item.querySelector(selTitre);
        var p = item.querySelector(selDetail);
        p.id = p.id || prefixe + '-' + (i + 1);
        var btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'acc-toggle';
        btn.setAttribute('aria-controls', p.id);
        btn.addEventListener('click', function () {
          var ouvert = btn.getAttribute('aria-expanded') !== 'true';
          btn.setAttribute('aria-expanded', String(ouvert));
          p.hidden = !ouvert;
          item.classList.toggle('is-open', ouvert);
        });
        return { item: item, h: h, p: p, btn: btn, titre: h.textContent };
      });
      var appliquer = function () {
        liste.classList.toggle('is-accordion', petitEcran.matches);
        items.forEach(function (it) {
          if (petitEcran.matches && !it.btn.parentNode) {
            it.btn.textContent = it.titre;
            if (chevron) it.btn.appendChild(chevron.cloneNode(true));
            it.h.textContent = '';
            it.h.appendChild(it.btn);
            it.btn.setAttribute('aria-expanded', 'false');
            it.p.hidden = true;
            it.item.classList.remove('is-open');
          } else if (!petitEcran.matches && it.btn.parentNode) {
            it.h.textContent = it.titre;
            it.p.hidden = false;
            it.item.classList.remove('is-open');
          }
        });
      };
      appliquer();
      if (petitEcran.addEventListener) petitEcran.addEventListener('change', appliquer);
      else if (petitEcran.addListener) petitEcran.addListener(appliquer);
    };
    accordeon(document.querySelector('.guarantees'), '.guarantee', 'h4', 'p', 'garantie');
    accordeon(document.querySelector('.conds'), '.cond', 'dt', 'dd', 'condition');
  }

  // Apparition des sections au défilement ------------------------------------------------
  // Seules les sections encore sous l'écran au chargement sont masquées : rien ne clignote.
  var calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!calm && 'IntersectionObserver' in window) {
    var revealer = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        en.target.classList.add('is-revealed');
        revealer.unobserve(en.target);
      });
    }, { rootMargin: '0px 0px -8% 0px' });
    Array.prototype.forEach.call(document.querySelectorAll('main .section'), function (s) {
      if (s.getBoundingClientRect().top < window.innerHeight) return;
      s.classList.add('reveal');
      revealer.observe(s);
    });
  }
})();
