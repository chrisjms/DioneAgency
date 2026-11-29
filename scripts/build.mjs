// Construit le site statique dans dist/.
//   node scripts/build.mjs            aperçu : les repères [À COMPLÉTER …] sont masqués sur le site et listés ici
//   node scripts/build.mjs --strict   mise en ligne : échoue s'il reste un repère ou si FORM_ENDPOINT manque (META_PIXEL_ID est facultatif)
// Aucune dépendance : Node 20 ou plus.

import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SRC = path.join(ROOT, 'src');
const DIST = path.join(ROOT, 'dist');
const STRICT = process.argv.includes('--strict');
const SITE_URL = 'https://dioneagency.fr';

// ---------------------------------------------------------------------------
// Variables d'environnement (Netlify, ou fichier .env local, jamais commité)
// ---------------------------------------------------------------------------
function loadDotEnv() {
  const file = path.join(ROOT, '.env');
  if (!existsSync(file)) return;
  for (const line of readFileSync(file, 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z_][A-Z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}
loadDotEnv();
const ENV = {
  pixel: (process.env.META_PIXEL_ID || '').trim(),
  endpoint: (process.env.FORM_ENDPOINT || '').trim(),
  // Tant que INDEXATION n'est pas à true, toutes les pages sont en noindex, nofollow.
  indexation: /^(1|true|oui|yes)$/i.test((process.env.INDEXATION || '').trim()),
};

const problems = [];
if (ENV.pixel && !/^\d{10,20}$/.test(ENV.pixel)) problems.push(`META_PIXEL_ID invalide : « ${ENV.pixel} » (chiffres uniquement).`);
if (ENV.endpoint && !/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(ENV.endpoint)) {
  problems.push(`FORM_ENDPOINT invalide : « ${ENV.endpoint} » (attendu : https://script.google.com/macros/s/…/exec).`);
}
if (STRICT && !ENV.endpoint) problems.push('FORM_ENDPOINT manquant.');

// ---------------------------------------------------------------------------
// Données du site (src/infos.json) et valeurs calculées
// ---------------------------------------------------------------------------
const infos = JSON.parse(await fs.readFile(path.join(SRC, 'infos.json'), 'utf8'));
const isTodo = (v) => typeof v === 'string' && /^\[(?:À |DÉLAI|NOM)/.test(v.trim());
const TODO_RE = /\[(?:À |DÉLAI|NOM)[^\]]*\]/g;
// Texte public : les repères [À COMPLÉTER …] sont retirés (ils ne s'affichent jamais sur le site).
function publicText(v) {
  if (typeof v !== 'string') return v;
  return v.replace(TODO_RE, '').replace(/\s*,\s*(?=,)/g, '').replace(/^[\s,]+|[\s,]+$/g, '').replace(/\s{2,}/g, ' ');
}
const filled = (v) => (typeof v === 'string' ? publicText(v) !== '' : Boolean(v));

// Ce qu'il reste à compléter : listé dans le terminal, bloque la mise en ligne (--strict).
const todoReport = [];
(function collect(obj, prefix) {
  for (const [k, v] of Object.entries(obj)) {
    if (k.startsWith('_')) continue;
    if (v && typeof v === 'object') collect(v, prefix + k + '.');
    else if (typeof v === 'string' && v.match(TODO_RE)) todoReport.push(`infos.json · ${prefix}${k} : ${v.match(TODO_RE).join(' ')}`);
  }
})(infos, '');
if (!infos.note_merci_validee) todoReport.push('infos.json · note_merci_validee : texte de la page merci à valider, puis passer à true');
if (!infos.politique_validee) todoReport.push("infos.json · politique_validee : politique à faire relire par ton avocat, puis passer à true");
const esc = (v) => String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const FALLBACK_CONDITION = 'Précisée lors de notre échange, avant tout engagement, puis écrite dans le contrat.';
function conditionHtml(value) {
  // Repère non rempli ou chaîne vide : texte par défaut. Sinon : la valeur.
  if (!filled(value)) return `<dd>${esc(FALLBACK_CONDITION)}</dd>`;
  return `<dd>${esc(value)}</dd>`;
}

const computed = {
  fondateur: ['Christopher', String(infos.fondateur_nom || '').trim()].filter(Boolean).join(' '),
  conditions_repartition_html: conditionHtml(infos.repartition_revenus),
  // Durée et conditions de sortie réunies dans une seule carte (section Garanties et conditions)
  conditions_duree_html: `<dd>${esc([
    filled(infos.duree_contrat) ? infos.duree_contrat : FALLBACK_CONDITION,
    filled(infos.conditions_sortie) ? infos.conditions_sortie : '',
  ].filter(Boolean).join(' '))}</dd>`,
  temps_minimum_html: infos.temps_minimum ? ` ${esc(infos.temps_minimum)}` : '',
};

// ---------------------------------------------------------------------------
// Images : <picture> si les fichiers existent dans src/images, sinon emplacement provisoire
// ---------------------------------------------------------------------------
const IMG_DIR = path.join(SRC, 'images');
const has = (f) => existsSync(path.join(IMG_DIR, f));
const PLACEHOLDER_GIF = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';

const FILM_SIZES = [400, 720];
const FILM_COUNT = 12;
const FILM_FILES = Array.from({ length: FILM_COUNT }, (_, i) => i + 1).flatMap((n) =>
  FILM_SIZES.flatMap((w) => [`film/film-${n}-${w}.avif`, `film/film-${n}-${w}.webp`]));

// Fond du hero : 3 colonnes de 4 photos (1-4-7-10, 2-5-8-11, 3-6-9-12). Chaque série est répétée
// 2 fois pour que la boucle (translation de la moitié) soit continue. Les photos 1 à 3 sont
// chargées tout de suite, les autres en différé. La 3e colonne, masquée sur mobile,
// pointe vers un GIF vide en dessous de 768 px : rien n'est téléchargé.
function filmHtml() {
  const srcset = (n, ext) => FILM_SIZES.map((w) => `/images/film/film-${n}-${w}.${ext} ${w}w`).join(', ');
  const photo = (n, col, rep) => `<div class="film__item"><picture>
${col === 3 ? `<source media="(max-width: 767.98px)" srcset="${PLACEHOLDER_GIF}">\n` : ''}<source type="image/avif" srcset="${srcset(n, 'avif')}" sizes="(min-width: 768px) 34vw, 50vw">
<img src="/images/film/film-${n}-400.webp" srcset="${srcset(n, 'webp')}" sizes="(min-width: 768px) 34vw, 50vw" width="400" height="500" alt=""${n <= 3 && rep === 0 ? '' : ' loading="lazy"'} decoding="async">
</picture></div>`;
  const cols = [1, 2, 3].map((c) => {
    const set = (rep) => [c, c + 3, c + 6, c + 9].map((n) => photo(n, c, rep)).join('\n');
    return `<div class="film__col film__col--${c}">\n${[0, 1].map(set).join('\n')}\n</div>`;
  });
  return `<div class="film" aria-hidden="true">\n${cols.join('\n')}\n</div>`;
}

const IMAGES = {
  film: {
    needs: FILM_FILES,
    html: filmHtml,
    placeholder: false, // sans photos : fond uni, sans emplacement provisoire
  },
  portrait: {
    needs: ['christopher.avif', 'christopher.webp'],
    html: () => `<picture>
<source type="image/avif" srcset="/images/christopher.avif">
<img src="/images/christopher.webp" width="880" height="1080" alt="${esc(computed.fondateur)}, fondateur de Dione Agency" loading="lazy" decoding="async">
</picture>`,
    placeholder: { label: 'Portrait de Christopher', todo: '[À COMPLÉTER : portrait christopher.avif et christopher.webp]', icon: 'personne' },
  },
  ambiance: {
    needs: ['candidature/candidature.webp'],
    // Photo Unsplash (Gabrielle Henderson). Sur mobile (encart masqué), l'<img> pointe vers un GIF vide : rien n'est téléchargé.
    html: () => `<picture>
<source media="(min-width: 1024px)" type="image/webp" srcset="/images/candidature/candidature.webp">
<img src="${PLACEHOLDER_GIF}" width="960" height="600" alt="Un ordinateur portable, un téléphone et un carnet posés sur un lit, avec un plaid rose et une tasse de thé." loading="lazy" decoding="async">
</picture>`,
    placeholder: { label: "Photo d'ambiance · candidature", todo: '[À COMPLÉTER : photo candidature/candidature.webp]', icon: 'image' },
  },
};

const icons = {};
for (const f of await fs.readdir(path.join(SRC, 'icons'))) {
  if (f.endsWith('.svg')) icons[f.slice(0, -4)] = (await fs.readFile(path.join(SRC, 'icons', f), 'utf8')).trim();
}
function icon(name, cls = '') {
  const svg = icons[name];
  if (!svg) throw new Error(`Icône inconnue : ${name}`);
  return svg
    .replace(/ width="24" height="24"/, '')
    .replace('<svg ', `<svg class="icon${cls ? ' ' + cls : ''}" aria-hidden="true" focusable="false" `);
}

function image(key) {
  const def = IMAGES[key];
  if (!def) throw new Error(`Image inconnue : ${key}`);
  if (def.needs.every(has)) return def.html();
  todoReport.push(`src/images · ${def.needs.filter((f) => !has(f)).join(', ')} manquant(s) (${key})`);
  if (def.placeholder === false) return '';
  const p = def.placeholder;
  return `<div class="ph">${icon(p.icon, 'ph__icon')}<p class="ph__label">${esc(p.label)}</p></div>`;
}

// ---------------------------------------------------------------------------
// Gabarits : {{clé}}, {{> partiel}}, {{icon:nom}}, {{img:clé}}, {{asset:/chemin}}, {{raw:clé}}
// ---------------------------------------------------------------------------
const partials = {};
for (const f of await fs.readdir(path.join(SRC, 'partials'))) {
  if (f.endsWith('.html')) partials[f.slice(0, -5)] = await fs.readFile(path.join(SRC, 'partials', f), 'utf8');
}

const assetMap = {};
function lookup(ctx, key) {
  const v = key.split('.').reduce((o, k) => (o == null ? undefined : o[k]), ctx);
  if (v === undefined) throw new Error(`Variable inconnue dans un gabarit : {{${key}}}`);
  return v;
}
// Blocs conditionnels : {{#clé}}…{{/clé}} si la valeur est remplie, {{^clé}}…{{/clé}} sinon.
function blocks(tpl, ctx) {
  return tpl.replace(/\{\{([#^])\s*([\w.]+)\s*\}\}([\s\S]*?)\{\{\/\s*\2\s*\}\}/g, (_, kind, key, inner) =>
    (filled(lookup(ctx, key)) === (kind === '#') ? blocks(inner, ctx) : ''));
}
function render(tpl, ctx, depth = 0) {
  if (depth > 10) throw new Error('Inclusion de partiels trop profonde');
  return blocks(tpl, ctx).replace(/\{\{\s*([^{}]+?)\s*\}\}/g, (_, expr) => {
    if (/^[#^/]/.test(expr)) throw new Error(`Bloc conditionnel mal fermé : {{${expr}}}`);
    if (expr.startsWith('>')) {
      const name = expr.slice(1).trim();
      if (!(name in partials)) throw new Error(`Partiel inconnu : ${name}`);
      return render(partials[name], ctx, depth + 1);
    }
    if (expr.startsWith('icon:')) { const [, name, cls] = expr.split(':'); return icon(name, cls); }
    if (expr.startsWith('img:')) return image(expr.slice(4));
    if (expr.startsWith('asset:')) {
      const p = expr.slice(6);
      if (!assetMap[p]) throw new Error(`Ressource inconnue : ${p}`);
      return assetMap[p];
    }
    if (expr.startsWith('raw:')) return String(lookup(ctx, expr.slice(4)));
    return esc(publicText(lookup(ctx, expr)));
  });
}

// Typographie française : espace insécable avant ? ! : ; » et après «, entre un nombre et « h » ou « % ».
function frenchSpaces(text) {
  return text
    .replace(/ ([?!:;»])/g, ' $1')
    .replace(/« /g, '« ')
    .replace(/(\d) (h|%)(?=[\s.,)]|$)/g, '$1 $2');
}

// Dans le texte seulement (jamais dans les balises ni les attributs) : typographie, puis repères entourés d'un <mark> (sauf dans <title>).
function postProcess(html) {
  let inTitle = false;
  return html.split(/(<[^>]*>)/).map((part, i) => {
    if (i % 2) { if (/^<title/i.test(part)) inTitle = true; if (/^<\/title/i.test(part)) inTitle = false; return part; }
    const text = frenchSpaces(part);
    if (inTitle) return text;
    return text.replace(/\[(?:À |DÉLAI|NOM)[^\]]*\]/g, (m) => `<mark class="todo">${m}</mark>`);
  }).join('');
}

// ---------------------------------------------------------------------------
// Construction
// ---------------------------------------------------------------------------
async function copyDir(from, to) {
  if (!existsSync(from)) return;
  await fs.mkdir(to, { recursive: true });
  for (const e of await fs.readdir(from, { withFileTypes: true })) {
    if (e.name.startsWith('.')) continue;
    const a = path.join(from, e.name), b = path.join(to, e.name);
    if (e.isDirectory()) await copyDir(a, b); else await fs.copyFile(a, b);
  }
}

async function hashed(rel) {
  const src = path.join(SRC, rel);
  const buf = await fs.readFile(src);
  const h = createHash('sha256').update(buf).digest('hex').slice(0, 8);
  const ext = path.extname(rel);
  const out = rel.slice(0, -ext.length) + '.' + h + ext;
  await fs.mkdir(path.dirname(path.join(DIST, out)), { recursive: true });
  await fs.writeFile(path.join(DIST, out), buf);
  assetMap['/' + rel] = '/' + out;
}

await fs.rm(DIST, { recursive: true, force: true });
await fs.mkdir(DIST, { recursive: true });
await copyDir(path.join(SRC, 'static'), DIST);
await copyDir(path.join(SRC, 'assets', 'fonts'), path.join(DIST, 'assets', 'fonts'));
await copyDir(IMG_DIR, path.join(DIST, 'images'));
for (const rel of ['assets/css/main.css', 'assets/js/consent.js', 'assets/js/landing.js', 'assets/js/merci.js']) await hashed(rel);

const baseCtx = {
  ...infos, ...computed,
  site_url: SITE_URL,
  pixel: ENV.pixel,
  endpoint: ENV.endpoint,
};

const SCRIPTS = { landing: 'landing.js', merci: 'merci.js' };
const pageFiles = (await fs.readdir(path.join(SRC, 'pages'))).filter((f) => f.endsWith('.html'));
for (const f of pageFiles) {
  const raw = await fs.readFile(path.join(SRC, 'pages', f), 'utf8');
  const m = raw.match(/^<!--page\s+(\{[\s\S]*?\})\s*-->\s*/);
  if (!m) throw new Error(`${f} : bloc <!--page {…}--> manquant en tête de fichier`);
  const meta = JSON.parse(m[1]);
  const ctx = {
    ...baseCtx,
    ...meta,
    robots: ENV.indexation ? meta.robots : 'noindex, nofollow',
    base: meta.route === '/' ? '' : '/',
    scripts_html: (meta.scripts || []).map((s) => `<script src="${assetMap['/assets/js/' + SCRIPTS[s]]}" defer></script>`).join('\n'),
  };
  const html = postProcess(render(raw.slice(m[0].length), ctx));
  const out = meta.route === '/' ? 'index.html' : meta.route === '/404' ? '404.html' : path.join(meta.route.slice(1), 'index.html');
  await fs.mkdir(path.dirname(path.join(DIST, out)), { recursive: true });
  await fs.writeFile(path.join(DIST, out), html);
}

// En-tête X-Robots-Tag (fichier _headers lu par Netlify), aligné sur la balise robots.
await fs.writeFile(path.join(DIST, '_headers'), ENV.indexation
  ? '/merci\n  X-Robots-Tag: noindex\n/merci/*\n  X-Robots-Tag: noindex\n/404.html\n  X-Robots-Tag: noindex\n'
  : '/*\n  X-Robots-Tag: noindex, nofollow\n');

// ---------------------------------------------------------------------------
// Contrôle avant mise en ligne
// ---------------------------------------------------------------------------
const PATTERNS = [/\[À /g, /\[DÉLAI\]/g, /\[NOM/g, /<mark/g, /\{prenom\}/g, /\{canal\}/g];
async function htmlFiles(dir) {
  const out = [];
  for (const e of await fs.readdir(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...await htmlFiles(p)); else if (e.name.endsWith('.html')) out.push(p);
  }
  return out;
}
const todos = [...todoReport];
for (const file of await htmlFiles(DIST)) {
  const text = await fs.readFile(file, 'utf8');
  const seen = new Set();
  for (const re of PATTERNS.slice(0, 3).concat(PATTERNS.slice(4))) {
    for (const hit of text.matchAll(re)) {
      const start = hit.index;
      const end = text.indexOf(']', start);
      const snippet = text.slice(start, end > start && end - start < 160 ? end + 1 : start + 60).replace(/\s+/g, ' ');
      if (!seen.has(snippet)) { seen.add(snippet); todos.push(`${path.relative(DIST, file)} : ${snippet}`); }
    }
  }
}

const rel = path.relative(process.cwd(), DIST) || 'dist';
if (problems.length) console.error('\n' + problems.map((p) => '✗ ' + p).join('\n'));
if (todos.length) {
  const log = STRICT ? console.error : console.warn;
  log(`\n${STRICT ? '✗' : '!'} ${todos.length} repère(s) à remplacer avant la mise en ligne :`);
  for (const t of todos) log('  - ' + t);
}
if (!ENV.endpoint && !STRICT) console.warn('\n! FORM_ENDPOINT absent : le formulaire fonctionne en mode démonstration (aucun envoi).');
if (!ENV.indexation) console.warn('\n! INDEXATION absente : toutes les pages en noindex, nofollow (balise et en-tête). Mettre INDEXATION=true au lancement.');
if (!ENV.pixel) console.warn('\n! META_PIXEL_ID absent : pixel Meta, bandeau cookies et liens « Gérer mes cookies » désactivés.');
if (STRICT && (problems.length || todos.length)) {
  console.error('\nMise en ligne bloquée. Corrige les points ci-dessus (src/infos.json, src/images/, variables Netlify).\n');
  process.exit(1);
}
if (problems.length) process.exit(1);
console.log(`\n✓ Site construit dans ${rel}/ (${STRICT ? 'mode strict' : 'aperçu'}).`);
