/**
 * Dione Agency · réception des candidatures dans Google Sheets.
 *
 * Installation (une seule fois) :
 *  1. Crée un Google Sheet vide, puis Extensions > Apps Script. Remplace le contenu par ce fichier.
 *  2. Exécute la fonction « installer » (menu Exécuter) et accepte les autorisations.
 *     Elle crée les onglets « Candidatures » et « events », les en-têtes et la purge automatique hebdomadaire.
 *  3. Déployer > Nouveau déploiement > Application Web.
 *     Exécuter en tant que : moi. Qui a accès : Tout le monde.
 *  4. Copie l'URL qui se termine par /exec dans la variable Netlify FORM_ENDPOINT.
 *  Après toute modification de ce fichier : Déployer > Gérer les déploiements > Modifier > Nouvelle version.
 */

var VERSION_SCRIPT = '2026-12-07.1'; // visible en ouvrant l'URL /exec dans un navigateur
var ONGLET = 'Candidatures';
var COLONNES = [
  'soumis_le', 'prenom', 'langue', 'canal', 'instagram', 'whatsapp', 'majeure', 'pays', 'ville', 'age',
  'situation', 'interets', 'disponibilites', 'message', 'consentement_rgpd', 'version_consentement',
  'utm_source', 'utm_medium', 'utm_campaign', 'utm_content'
];
// Colonne ajoutée à la main par Christopher : cocher « retenue » exclut la ligne de la purge.
var COLONNE_RETENUE = 'retenue';

var CONSERVATION_JOURS = 183;  // 6 mois pour les candidatures non retenues et les événements
var LIMITE_PAR_HEURE = 30;     // au-delà, les envois sont refusés jusqu'à l'heure suivante

// Suivi anonyme du parcours (onglet « events ») : aucune donnée personnelle, une ligne par événement.
var ONGLET_EVENEMENTS = 'events';
var COLONNES_EVENEMENTS = ['recu_le', 'horodatage', 'evenement', 'detail', 'session', 'langue', 'utm_source', 'utm_content'];
var EVENEMENTS = [
  'page_loaded', 'scroll_25', 'scroll_50', 'scroll_75', 'scroll_100',
  'cta_click', 'form_in_view', 'step1_start', 'step1_done', 'form_submit'
];
var DETAILS = ['', 'hero', 'barre', 'entete'];
var LIMITE_EVENEMENTS_PAR_HEURE = 3000;

// Noms en français dans la feuille, quelle que soit la langue du site (l'affichage est traduit, pas la valeur).
var PAYS = [
  'France', 'Belgique', 'Suisse', 'Canada', 'Luxembourg', 'Maroc', 'Algérie', 'Tunisie',
  'Royaume-Uni', 'Irlande', 'États-Unis', 'Australie',
  'Argentine', 'Uruguay', 'Chili', 'Paraguay', 'Bolivie', 'Pérou', 'Équateur', 'Colombie', 'Venezuela', 'Mexique', 'Espagne',
  'Autre'
];
var LANGUES = ['fr', 'en', 'es'];
var SITUATIONS = ['debutante', 'creatrice', 'plateforme'];
var INTERETS = ['messages', 'strategie', 'demarrage', 'autre'];
var DISPONIBILITES = ['matin', 'apres_midi', 'soir'];
var LONGUEUR_MAX = {
  prenom: 40, langue: 2, instagram: 30, whatsapp: 16, pays: 20, ville: 60, age: 2, situation: 20,
  interets: 60, disponibilites: 40, message: 1000, version_consentement: 20,
  utm_source: 100, utm_medium: 100, utm_campaign: 100, utm_content: 100
};

// Ouvrir l'URL /exec dans un navigateur affiche la version déployée (aucune donnée exposée).
function doGet() {
  return repondre({ ok: true, version: VERSION_SCRIPT });
}

function doPost(e) {
  try {
    var p = (e && e.parameter) || {};

    // Piège à robots : on répond « ok » sans rien enregistrer.
    if (p.site_web) return repondre({ ok: true });

    // Événement de suivi (onglet « events »), traité à part des candidatures.
    if (p.type === 'event') return enregistrerEvenement(p);

    var d = nettoyer(p);
    var erreur = valider(d);
    if (erreur) return repondre({ ok: false, erreur: erreur });

    var verrou = LockService.getScriptLock();
    verrou.waitLock(10000);
    try {
      if (!quotaDisponible('envois', LIMITE_PAR_HEURE)) return repondre({ ok: false, erreur: 'limite' });
      var feuille = feuilleCandidatures();
      var ligne = COLONNES.map(function (k) {
        if (k === 'soumis_le') return new Date(); // heure du serveur, preuve du consentement
        return neutraliser(d[k]);
      });
      ligne.push(false); // retenue
      var n = prochaineLigne(feuille);
      if (n > feuille.getMaxRows()) feuille.insertRowsAfter(feuille.getMaxRows(), n - feuille.getMaxRows());
      feuille.getRange(n, 1, 1, ligne.length).setValues([ligne]);
      feuille.getRange(n, COLONNES.length + 1).insertCheckboxes();
    } finally {
      verrou.releaseLock();
    }
    return repondre({ ok: true });
  } catch (err) {
    console.error(err);
    return repondre({ ok: false, erreur: 'serveur' });
  }
}

function nettoyer(p) {
  var d = {};
  COLONNES.forEach(function (k) {
    var v = p[k] == null ? '' : String(p[k]).trim();
    if (LONGUEUR_MAX[k]) v = v.slice(0, LONGUEUR_MAX[k]);
    d[k] = v;
  });
  d.instagram = d.instagram.replace(/^@/, '');
  if (LANGUES.indexOf(d.langue) < 0) d.langue = ''; // ancienne version du site : langue non transmise
  return d;
}

function valider(d) {
  if (d.prenom.length < 2) return 'prenom';
  if (d.canal === 'instagram') {
    if (!/^[A-Za-z0-9._]{1,30}$/.test(d.instagram)) return 'instagram';
    d.whatsapp = '';
  } else if (d.canal === 'whatsapp') {
    if (!/^\+[1-9][0-9]{7,14}$/.test(d.whatsapp)) return 'whatsapp';
    d.instagram = '';
  } else {
    return 'canal';
  }
  if (d.majeure !== 'true') return 'majeure'; // envoyé par le site quand l'âge saisi est de 18 ans ou plus
  if (PAYS.indexOf(d.pays) < 0) return 'pays';
  if (!/^[0-9]{1,2}$/.test(d.age) || parseInt(d.age, 10) < 18) return 'age';
  if (SITUATIONS.indexOf(d.situation) < 0) return 'situation';
  if (!listeValide(d.interets, INTERETS, true)) return 'interets';
  if (!listeValide(d.disponibilites, DISPONIBILITES, true)) return 'disponibilites'; // question retirée du formulaire le 2026-12-06
  if (d.consentement_rgpd !== 'true') return 'consentement_rgpd';
  return null;
}

function listeValide(valeur, autorises, videAccepte) {
  if (!valeur) return videAccepte;
  return valeur.split(',').every(function (v) { return autorises.indexOf(v) >= 0; });
}

// Sheets interprète ce qu'on lui écrit comme une saisie au clavier : « =… » devient une formule,
// « 2026-11 » une date, « +33… » un nombre, « true » un booléen. L'apostrophe initiale (invisible
// dans la cellule) force le texte tel quel.
function neutraliser(v) {
  v = v == null ? '' : String(v);
  return v === '' ? '' : "'" + v;
}

function quotaDisponible(prefixe, limite) {
  var cache = CacheService.getScriptCache();
  var cle = prefixe + '-' + Utilities.formatDate(new Date(), 'Etc/UTC', 'yyyyMMddHH');
  var n = parseInt(cache.get(cle) || '0', 10);
  if (n >= limite) return false;
  cache.put(cle, String(n + 1), 3600);
  return true;
}

// Première ligne après la dernière candidature, repérée par la date en colonne A.
// On n'utilise pas appendRow : des cases « retenue » vides compteraient comme du contenu
// et pousseraient les candidatures après la ligne 1000.
function prochaineLigne(feuille) {
  var derniere = feuille.getLastRow();
  if (derniere < 2) return 2;
  var dates = feuille.getRange(2, 1, derniere - 1, 1).getValues();
  for (var i = dates.length - 1; i >= 0; i--) {
    if (dates[i][0] !== '' && dates[i][0] !== null) return i + 3;
  }
  return 2;
}

/** À exécuter une fois à la main si besoin : retire les cases « retenue » des lignes sans candidature. */
function nettoyerCasesVides() {
  var feuille = feuilleCandidatures();
  var derniere = feuille.getLastRow();
  if (derniere < 2) return;
  var dates = feuille.getRange(2, 1, derniere - 1, 1).getValues();
  var colonne = COLONNES.length + 1;
  var debut = -1;
  for (var i = 0; i <= dates.length; i++) {
    var vide = i < dates.length && (dates[i][0] === '' || dates[i][0] === null);
    if (vide && debut < 0) debut = i;
    if (!vide && debut >= 0) {
      feuille.getRange(debut + 2, colonne, i - debut, 1).clearDataValidations().clearContent();
      debut = -1;
    }
  }
  console.log('Cases vides retirées.');
}

// Événements de suivi : valeurs contrôlées une à une, tout le reste est ignoré.
function enregistrerEvenement(p) {
  var court = function (k, max) { return p[k] == null ? '' : String(p[k]).trim().slice(0, max); };
  var e = {
    horodatage: court('horodatage', 30),
    evenement: court('evenement', 30),
    detail: court('detail', 10),
    session: court('session', 40),
    langue: court('langue', 2),
    utm_source: court('utm_source', 100),
    utm_content: court('utm_content', 100)
  };
  if (EVENEMENTS.indexOf(e.evenement) < 0) return repondre({ ok: false, erreur: 'evenement' });
  if (!/^[a-f0-9]{32}$/.test(e.session)) return repondre({ ok: false, erreur: 'session' });
  if (DETAILS.indexOf(e.detail) < 0) e.detail = '';
  if (LANGUES.indexOf(e.langue) < 0) e.langue = '';
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,3})?Z$/.test(e.horodatage)) e.horodatage = '';

  var verrou = LockService.getScriptLock();
  verrou.waitLock(10000);
  try {
    if (!quotaDisponible('evenements', LIMITE_EVENEMENTS_PAR_HEURE)) return repondre({ ok: false, erreur: 'limite' });
    var ligne = COLONNES_EVENEMENTS.map(function (k) {
      if (k === 'recu_le') return new Date(); // heure du serveur, à l'heure de Paris
      return neutraliser(e[k]);
    });
    feuilleEvenements().appendRow(ligne);
  } finally {
    verrou.releaseLock();
  }
  return repondre({ ok: true });
}

function feuilleEvenements() {
  var classeur = SpreadsheetApp.getActiveSpreadsheet();
  var feuille = classeur.getSheetByName(ONGLET_EVENEMENTS);
  if (!feuille) {
    feuille = classeur.insertSheet(ONGLET_EVENEMENTS);
    feuille.appendRow(COLONNES_EVENEMENTS);
    feuille.setFrozenRows(1);
    feuille.getRange('A:A').setNumberFormat('dd/mm/yyyy hh:mm:ss');
    feuille.getRange(1, 1, 1, COLONNES_EVENEMENTS.length).setFontWeight('bold');
  }
  return feuille;
}

/** Supprime les événements de plus de 6 mois (lignes ajoutées dans l'ordre : on retire le début). */
function purgerEvenements() {
  var feuille = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(ONGLET_EVENEMENTS);
  if (!feuille || feuille.getLastRow() < 2) return;
  var dates = feuille.getRange(2, 1, feuille.getLastRow() - 1, 1).getValues();
  var limite = Date.now() - CONSERVATION_JOURS * 24 * 60 * 60 * 1000;
  var n = 0;
  while (n < dates.length && dates[n][0] instanceof Date && dates[n][0].getTime() < limite) n++;
  if (n > 0) feuille.deleteRows(2, n);
  console.log(n + ' événement(s) supprimé(s).');
}

function repondre(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function feuilleCandidatures() {
  var classeur = SpreadsheetApp.getActiveSpreadsheet();
  var feuille = classeur.getSheetByName(ONGLET);
  if (!feuille) {
    feuille = classeur.insertSheet(ONGLET);
    feuille.appendRow(COLONNES.concat([COLONNE_RETENUE]));
    feuille.setFrozenRows(1);
    feuille.getRange('A:A').setNumberFormat('dd/mm/yyyy hh:mm:ss');
    feuille.getRange(1, 1, 1, COLONNES.length + 1).setFontWeight('bold');
  }
  ajouterColonnesManquantes(feuille);
  return feuille;
}

// Feuille créée par une version précédente : insère les colonnes ajoutées depuis (ex. « langue ») à leur place,
// en décalant les données existantes. Sans cela, la purge lirait la case « retenue » dans la mauvaise colonne.
function ajouterColonnesManquantes(feuille) {
  var nb = Math.max(feuille.getLastColumn(), 1);
  var entetes = feuille.getRange(1, 1, 1, nb).getValues()[0];
  for (var i = 0; i < COLONNES.length; i++) {
    if (entetes[i] === COLONNES[i] || entetes.indexOf(COLONNES[i]) >= 0) continue;
    feuille.insertColumnBefore(i + 1);
    feuille.getRange(1, i + 1).setValue(COLONNES[i]).setFontWeight('bold');
    entetes.splice(i, 0, COLONNES[i]);
  }
}

/** Supprime les candidatures non retenues de plus de 6 mois. Lancée chaque semaine par « installer ». */
function purgerAnciennes() {
  var feuille = feuilleCandidatures();
  var valeurs = feuille.getDataRange().getValues();
  var limite = Date.now() - CONSERVATION_JOURS * 24 * 60 * 60 * 1000;
  var iRetenue = COLONNES.length;
  var supprimees = 0;
  for (var i = valeurs.length - 1; i >= 1; i--) {
    var date = valeurs[i][0];
    var retenue = valeurs[i][iRetenue] === true;
    if (date instanceof Date && date.getTime() < limite && !retenue) {
      feuille.deleteRow(i + 1);
      supprimees++;
    }
  }
  console.log(supprimees + ' candidature(s) supprimée(s).');
  purgerEvenements();
}

/** À exécuter une fois à la main. */
function installer() {
  SpreadsheetApp.getActiveSpreadsheet().setSpreadsheetTimeZone('Europe/Paris'); // horodatage à l'heure française
  feuilleCandidatures();
  feuilleEvenements();
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'purgerAnciennes') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('purgerAnciennes').timeBased().everyWeeks(1).onWeekDay(ScriptApp.WeekDay.MONDAY).atHour(4).create();
  console.log('Installation terminée.');
}
