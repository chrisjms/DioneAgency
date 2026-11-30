/* Dione Agency · page /merci : prénom et canal transmis par sessionStorage, jamais par l'URL.
 * Insertion en texte brut (textContent) ; clés effacées après lecture.
 * L'événement Lead est géré par consent.js (drapeau dione_lead).
 */
(function () {
  'use strict';

  function take(k) {
    try {
      var v = window.sessionStorage.getItem(k);
      window.sessionStorage.removeItem(k);
      return v;
    } catch (e) { return null; }
  }

  var prenom = (take('dione_prenom') || '').trim().slice(0, 40);
  var canal = take('dione_canal');
  if (canal !== 'instagram' && canal !== 'whatsapp') canal = null;

  var p = document.querySelector('[data-prenom]');
  if (p && prenom) p.textContent = ' ' + prenom;

  var suffix = document.querySelector('[data-canal-suffix]');
  var sur = { fr: ' sur ', en: ' on ', es: ' por ' }[(document.documentElement.getAttribute('lang') || 'fr').slice(0, 2)] || ' sur ';
  if (suffix && canal) suffix.textContent = sur + (canal === 'whatsapp' ? 'WhatsApp' : 'Instagram');

  Array.prototype.forEach.call(document.querySelectorAll('[data-canal-variant]'), function (el) {
    el.hidden = el.getAttribute('data-canal-variant') !== (canal || 'aucun');
  });
})();
