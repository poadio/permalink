// node .github/scripts/check-changelog.mjs : contrôle des Nouveautés (changelog/), lues par poad.io toutes les 5 min.
// Mêmes règles que le site (apps/web/src/core/changelog.ts de poad-site) : un fichier faux serait ignoré par
// poad.io (dernière copie valide gardée), autant le refuser ici. Plus : rien d'interne dans un texte client.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

const DIR = path.join(process.cwd(), 'changelog');
const TYPES = ['new', 'improved', 'fixed', 'security', 'deprecated'];
const AREAS = ['designer', 'database', 'data', 'auth', 'storage', 'functions', 'flows', 'api', 'realtime', 'ai', 'mcp', 'console', 'logs', 'hosting', 'cli'];
const VER = /^\d+\.\d+\.\d+$/;
// Noms de services de l'engine, outils d'infrastructure, fichiers de code, numéros de migration, projets clients
const INTERNAL = /\b(meta|murex|bdtheque|apisix|workerd|namespace|kubectl|configmap|\w+\.(ts|tsx|mjs|sh|sql)\b|migration \d{5,})\b/i;
const errors = [];
const fail = (f, m) => errors.push(`${f}: ${m}`);
const cmp = (a, b) => { const x = a.split('.').map(Number), y = b.split('.').map(Number); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] - y[i]; return 0; };
const text = (f, v, at) => { if (!v || typeof v !== 'object' || !['fr', 'en'].every((l) => typeof v[l] === 'string' && v[l].trim())) fail(f, `${at} doit être { "fr": "…", "en": "…" }`); };

function walk(f, v, at) {
  if (typeof v === 'string') { const m = v.match(INTERNAL); if (m) fail(f, `${at} : mot interne « ${m[0]} »`); }
  else if (Array.isArray(v)) v.forEach((x, i) => walk(f, x, `${at}[${i}]`));
  else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) walk(f, x, `${at}.${k}`);
}

function release(f, o, kind) {
  if (kind === 'engine' && !VER.test(o.version ?? '')) fail(f, 'version x.y.z obligatoire');
  if (o.since !== undefined && (!VER.test(o.since) || cmp(o.since, o.version) > 0)) fail(f, 'since invalide ou après version');
  if (kind !== 'upcoming' && !/^\d{4}-\d{2}-\d{2}$/.test(o.date ?? '')) fail(f, 'date AAAA-MM-JJ obligatoire');
  text(f, o.title, 'title');
  if (o.intro !== undefined) text(f, o.intro, 'intro');
  if (!Array.isArray(o.entries) || !o.entries.length) return fail(f, 'entries vide');
  o.entries.forEach((e, i) => {
    const at = `entries[${i}]`;
    if (!TYPES.includes(e.type)) fail(f, `${at}.type : ${TYPES.join(', ')}`);
    if (!Array.isArray(e.areas) || !e.areas.length || !e.areas.every((a) => AREAS.includes(a))) fail(f, `${at}.areas : ${AREAS.join(', ')}`);
    text(f, e.title, `${at}.title`); text(f, e.text, `${at}.text`);
    if (e.action !== undefined) text(f, e.action, `${at}.action`);
    if (e.breaking !== undefined && e.breaking !== true) fail(f, `${at}.breaking : true ou absent`);
    if (e.breaking && !e.action) fail(f, `${at} : une Rupture dit l'action à faire`);
    if (e.maturity !== undefined && !['preview', 'beta'].includes(e.maturity)) fail(f, `${at}.maturity : preview ou beta`);
    if (e.scope !== undefined && !['cloud', 'local', 'both'].includes(e.scope)) fail(f, `${at}.scope : cloud, local ou both`);
    if ((e.slug === undefined) !== (e.page === undefined)) fail(f, `${at} : slug et page vont ensemble`);
    if (e.slug !== undefined && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(e.slug)) fail(f, `${at}.slug : mots en minuscules reliés par -`);
    if (e.page) {
      text(f, e.page.what, `${at}.page.what`); text(f, e.page.why, `${at}.page.why`);
      if (e.page.example !== undefined) text(f, e.page.example, `${at}.page.example`);
      for (const l of ['fr', 'en']) if (!Array.isArray(e.page.how?.[l]) || !e.page.how[l].length) fail(f, `${at}.page.how.${l} : liste d'étapes`);
      if (e.page.doc !== undefined && !/^[a-z0-9-]+(\/[a-z0-9-]+)*$/.test(e.page.doc)) fail(f, `${at}.page.doc : identifiant de page de docs.poad.io`);
    }
  });
}

const read = (rel) => { try { return JSON.parse(readFileSync(path.join(DIR, rel), 'utf8')); } catch (e) { fail(rel, `JSON illisible (${e.message})`); return null; } };
const list = (sub) => (existsSync(path.join(DIR, sub)) ? readdirSync(path.join(DIR, sub)).filter((f) => f.endsWith('.json')) : []);
const engines = [], slugs = new Map();
for (const [sub, kind] of [['engine', 'engine'], ['cloud', 'cloud']])
  for (const f of list(sub)) {
    const o = read(`${sub}/${f}`); if (!o) continue;
    release(`${sub}/${f}`, o, kind); walk(`${sub}/${f}`, o, '');
    if (kind === 'engine') { if (o.version !== f.replace(/\.json$/, '')) fail(`${sub}/${f}`, 'le nom du fichier est la version'); engines.push(o); }
    if (kind === 'cloud' && o.date !== f.replace(/\.json$/, '')) fail(`${sub}/${f}`, 'le nom du fichier est la date');
    for (const e of o.entries ?? []) if (e.slug) { if (slugs.has(e.slug)) fail(`${sub}/${f}`, `slug ${e.slug} déjà dans ${slugs.get(e.slug)}`); slugs.set(e.slug, `${sub}/${f}`); }
  }
if (existsSync(path.join(DIR, 'upcoming.json'))) { const o = read('upcoming.json'); if (o) { release('upcoming.json', o, 'upcoming'); walk('upcoming.json', o, ''); } }
for (const f of list('months')) {
  const o = read(`months/${f}`); if (!o) continue;
  if (o.month !== f.replace(/\.json$/, '')) fail(`months/${f}`, 'le nom du fichier est le mois');
  text(`months/${f}`, o.title, 'title'); text(`months/${f}`, o.text, 'text');
  (o.highlights ?? []).forEach((h, i) => text(`months/${f}`, h, `highlights[${i}]`)); walk(`months/${f}`, o, '');
}
engines.sort((a, b) => cmp(a.version, b.version));
for (let i = 1; i < engines.length; i++) if (cmp(engines[i].since ?? engines[i].version, engines[i - 1].version) <= 0) fail(`engine/${engines[i].version}.json`, `chevauche engine/${engines[i - 1].version}.json`);
// Publier un engine = poad.json et son fichier client dans le même commit
const pj = JSON.parse(readFileSync('poad.json', 'utf8'));
for (const ch of ['stable', 'cloud']) { const v = pj.engine?.[ch]; if (v && !engines.some((e) => cmp(e.version, v) >= 0 && cmp(e.since ?? e.version, v) <= 0)) fail('poad.json', `engine.${ch} = ${v} sans changelog/engine/<version>.json qui la couvre`); }

if (errors.length) { console.error(errors.map((e) => `✖ ${e}`).join('\n')); process.exit(1); }
console.log(`✓ changelog : ${engines.length} fichiers d'engine, ${list('cloud').length} poad.io, ${list('months').length} mois, ${slugs.size} pages`);
