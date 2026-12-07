# Dione Agency · site

Landing de recrutement (`/`), page de remerciement (`/merci`), mentions légales, politique de confidentialité, page 404, en français, en anglais (`/en/`) et en espagnol d'Amérique latine (`/es/`, voseo argentin). HTML et CSS statiques, JavaScript limité au formulaire, au bandeau cookies et au bouton collant (« Postuler », affiché en permanence sur mobile sauf quand le formulaire est à l'écran). Aucune dépendance : Node 20 suffit.

Référence fonctionnelle : le dossier `../dione-agency-handoff/` (textes, spec du formulaire, design system).

## Commandes

```sh
npm run dev            # construit dist/ puis sert le site sur http://localhost:8080
npm run build          # aperçu : les repères [À COMPLÉTER …] sont masqués sur le site et listés dans le terminal
npm run build:strict   # mise en ligne : échoue s'il reste un repère ou si une variable manque
```

Sans `FORM_ENDPOINT`, le formulaire tourne en **mode démonstration** : il valide tout, n'envoie rien et redirige vers `/merci`.

## Ce qu'il reste à fournir

1. **`src/infos.json`** : toutes les valeurs `[À COMPLÉTER …]`. Pas de SIRET pour l'instant : une fois l'entreprise créée, ajouter le SIRET et le statut juridique dans `infos.json` et dans les mentions légales, la politique de confidentialité et le pied de page. Pour `temps_minimum` et `repartition_revenus`, mets `""` si tu n'as rien à préciser : le texte par défaut s'affiche alors seul. `duree_contrat` et `conditions_sortie` ne sont plus affichés sur le site (carte « Durée et arrêt » retirée) : ces informations sont dans le contrat. Passe `note_merci_validee` et `politique_validee` à `true` une fois les textes validés (politique relue par ton avocat).
2. **Photos dans `src/images/`** : toutes en place. Le portrait `christopher.avif` + `.webp` (880 × 1080, 80 Ko max) se remplace en gardant les mêmes noms ; conversion possible avec `cwebp -q 78` et `avifenc -q 60`. Le fond du hero utilise les 11 photos de `src/images/film/` (`film-1` à `film-12` sans `film-6`, retirée, en 400 × 500 et 720 × 900, .avif et .webp) : 3 colonnes (1-4-7-10, 2-5-8-11, 3-9-12, liste `FILM_COLS` dans `scripts/build.mjs`), décoratives (`alt` vide). Photos 1 à 5, 7 et 9 générées par IA ; 8, 10, 11 et 12 viennent d'Unsplash : Valentin (`dVUSUGotack`), Benjamin Wedemeyer (`6LKqQQ_4Z78`), Vladimir Yelizarov (`9Y7dd2_5C7g`), Jeremy Bishop (`vS3m3yf_mjw`).
   Photos des cartes « Ce que nous faisons » (`src/images/cartes/`, 640 × 280, WebP) : Unsplash, licence gratuite, usage commercial autorisé, sans attribution obligatoire. Montage : Andri Aeschlimann (`2toXsQuUg3k`). Messages : Chidera Faustina Okeke (`SrgMu4Fvk7E`). Stratégie : visuel composé pour le site avec les logos Instagram, TikTok, Snapchat, Facebook, Reddit, X et YouTube issus de Simple Icons (licence CC0, marques appartenant à leurs propriétaires). Suivi : Debby Hudson (`L29ymwjVvE4`). Démarches : Kelly Sikkema (`0oZpRxG5Hkk`). Les identifiants se retrouvent sur `unsplash.com/photos/<identifiant>`.
3. **Variables Netlify** (Site configuration > Environment variables) : `FORM_ENDPOINT` (obligatoire), `META_PIXEL_ID` (facultatif) et `INDEXATION` (`true` au lancement, voir plus bas). En local : copier `.env.example` en `.env`.

## Mise en ligne sur Netlify

1. Pousser le dossier `site/` dans un dépôt Git (ou utiliser `netlify deploy`). Si le dépôt contient aussi le dossier de handoff, indiquer `site` comme « Base directory ».
2. Netlify lit `netlify.toml` : build strict en production, build tolérant pour les aperçus de branche.
3. Domaine : `dioneagency.fr` en principal, `www` redirigé. HTTPS activé par Netlify.
4. En-têtes de sécurité (CSP comprise) dans `netlify.toml`. La CSP autorise uniquement le site, Google Apps Script et Meta.
5. Indexation pilotée par la variable `INDEXATION`. Vide (par défaut) : toutes les pages en `noindex, nofollow`, balise `robots` et en-tête `X-Robots-Tag` (fichier `dist/_headers` généré par le build). Au lancement : `INDEXATION=true` dans Netlify puis redéployer ; chaque page reprend alors la valeur `robots` de son bloc `<!--page {…}-->` (`/merci` et la 404 restent en `noindex`). `robots.txt` ne bloque rien, pour que les moteurs lisent bien la consigne.

## Langues

- Le français est la référence. Chaque langue a son fichier `src/i18n/<code>.json` (textes d'interface et traduction des valeurs de `infos.json`), ses pages dans `src/pages/<code>/` et ses partiels traduits dans `src/partials/<code>/` (`head`, `logo`, `header-simple` et les badges 18+ sont communs).
- Adresses : `/en/`, `/en/thank-you`, `/en/legal-notice`, `/en/privacy-policy` ; `/es/`, `/es/gracias`, `/es/aviso-legal`, `/es/politica-de-privacidad`. Chaque page déclare une `key` (home, merci, mentions, politique, 404) qui relie ses traductions : sélecteur FR · EN · ES dans l'en-tête et balises `hreflang`.
- Si tu modifies un texte de `infos.json`, le build signale la traduction à mettre à jour (le français d'origine est gardé dans `_fr`). Un texte modifié directement dans une page française doit être reporté à la main dans `src/pages/en/` et `src/pages/es/`.
- Les traductions des mentions légales et de la politique indiquent que la version française prévaut.
- Formulaire : les valeurs envoyées restent en français (pays, situation…) ; seule la colonne `langue` (fr, en, es) indique la version du site. Hors version française, le numéro WhatsApp doit commencer par l'indicatif du pays.
- Images de partage : `og.png`, `og-en.png`, `og-es.png` dans `src/static/`.

## Logo

Monogramme « D » et orbite (fichiers d'origine : `../logos-dione-complet.zip`). Le site utilise la version « petit », aux traits renforcés et sans étoile, conçue pour les petites tailles. Il est inséré en SVG dans la page, donc sans téléchargement en plus : `src/partials/logo-mark.html` pour l'en-tête (fond clair) et `logo-mark-inverse.html` pour le pied de page (fond sombre). À côté du monogramme, « Dione / Agency » est écrit sur deux lignes pour tenir sur mobile dès 320 px avec le sélecteur de langue. Favicon (`favicon.svg`, `favicon-32.png`) : version « petit » sur fond crème. Icône iPhone (`apple-touch-icon.png`) : version complète, avec l'étoile.

## Formulaire → Google Sheets

Script prêt dans `apps-script/Code.gs`, instructions en tête du fichier. Il refait toute la validation, refuse les moins de 18 ans, enregistre chaque valeur en texte brut (pas de formule, de date ni de nombre interprétés par Sheets), limite à 30 envois par heure, ignore le piège à robots, horodate côté serveur à l'heure de Paris et supprime chaque semaine les candidatures **non retenues de plus de 6 mois**. Pour garder une candidature, coche la colonne `retenue`.

Le Google Sheet ne doit être partagé avec personne, et le compte Google doit avoir la validation en deux étapes.

## Suivi anonyme du parcours

`landing.js` envoie au même script, une fois par session d'onglet, les événements `page_loaded`, `scroll_25/50/75/100`, `cta_click` (détail : `hero`, `barre` ou `entete`), `form_in_view`, `step1_start`, `step1_done` et `form_submit`. Chaque ligne de l'onglet `events` contient : heure de réception, horodatage du navigateur, événement, détail, identifiant de session aléatoire (sessionStorage, pas de cookie), langue, `utm_source`, `utm_content`. Aucun contenu de champ, aucune IP ; l'identifiant n'est pas envoyé avec la candidature. Purge après 6 mois avec les candidatures. En local (sans `FORM_ENDPOINT`), les événements s'affichent seulement dans la console du navigateur.

## Pixel Meta

- Facultatif : sans `META_PIXEL_ID`, ni le pixel, ni le bandeau cookies, ni les liens « Gérer mes cookies » ne sont publiés, et la politique de confidentialité indique que le site n'utilise ni cookie ni mesure publicitaire.

- Chargé uniquement après « Tout accepter » ; `PageView` à ce moment-là, `Lead` une seule fois sur `/merci` après un envoi réussi.
- Dans le Gestionnaire d'événements Meta, **désactiver la correspondance avancée automatique et la configuration automatique des événements** pour ce pixel : sinon Meta peut lire les champs du formulaire. Le code appelle déjà `fbq('set', 'autoConfig', false, …)`.

## Contrôle avant mise en ligne

`build:strict` refuse la publication si le HTML contient `[À `, `[DÉLAI]`, `[NOM`, `<mark`, `{prenom}` ou `{canal}`, si `FORM_ENDPOINT` manque, ou si `FORM_ENDPOINT` / `META_PIXEL_ID` sont mal formés.

## Organisation

```
src/infos.json          toutes les informations à compléter
src/pages/              une page par fichier ; bloc <!--page {…}--> en tête (titre, description, route)
src/partials/           en-tête, logo, footer, formulaire, bandeau cookies, texte de la politique
src/assets/css/main.css tokens du design system + composants
src/assets/js/          consent.js (cookies, pixel, Lead), landing.js (formulaire, bouton collant), merci.js
src/icons/              icônes SVG du handoff, insérées en ligne
src/static/             favicon, icône Apple, image de partage (og.png), robots.txt
apps-script/Code.gs     réception des candidatures dans Google Sheets
scripts/build.mjs       gabarits, typographie (espaces insécables), repères, contrôle
```

Gabarits : `{{clé}}` (valeur de `infos.json`, échappée), `{{> partiel}}`, `{{icon:nom}}`, `{{img:clé}}`, `{{asset:/chemin}}` (fichier versionné par empreinte).
