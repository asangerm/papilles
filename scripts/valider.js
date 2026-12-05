#!/usr/bin/env node
// Vérifie que toutes les recettes respectent data/programme.json.
// Usage : node scripts/valider.js   (code de sortie 1 s'il y a une erreur)

import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import {
  ORDRE_REPAS, normaliserItem, trouverOption, estGenerique, compterPortions,
} from '../js/programme.js';

const racine = join(dirname(fileURLToPath(import.meta.url)), '..');
const lire = (f) => JSON.parse(readFileSync(join(racine, 'data', f), 'utf8'));

const prog = lire('programme.json');
const recettes = lire('recettes.json');
const { themes, astuces } = lire('astuces.json');
const idees = lire('aliments.json');

const erreurs = [];
const avertissements = [];
const err = (ou, msg) => erreurs.push(`✘ ${ou} : ${msg}`);
const avert = (ou, msg) => avertissements.push(`⚠ ${ou} : ${msg}`);

const TOLERANCE = 0.1;

// ---------- Programme ----------
for (const repas of ORDRE_REPAS) {
  const r = prog.repas[repas];
  if (!r) { err('programme', `repas « ${repas} » absent`); continue; }
  for (const cat of r.categories) {
    for (const opt of cat.options) {
      if (!prog.aliments[opt.aliment]) err(`programme/${repas}/${cat.id}`, `aliment inconnu « ${opt.aliment} »`);
      if (opt.a_confirmer) avert(`programme/${repas}/${cat.id}/${opt.aliment}`, `à confirmer : ${opt.a_confirmer}`);
    }
  }
}
for (const [id, al] of Object.entries(prog.aliments)) {
  if (al.famille && !prog.aliments[al.famille]) err(`programme/aliments/${id}`, `famille inconnue « ${al.famille} »`);
}

// ---------- Idées en plus ----------
const ideesParId = new Map(idees.map((a) => [a.id, a]));

// ---------- Recettes ----------
const ids = new Set();
for (const rec of recettes) {
  const ou = rec.id || rec.titre || '(recette sans id)';

  if (!rec.id || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(rec.id)) err(ou, 'id manquant ou mal formé (minuscules et tirets)');
  if (ids.has(rec.id)) err(ou, 'id en double');
  ids.add(rec.id);

  for (const champ of ['titre', 'emoji', 'astuce_gout']) if (!rec[champ]) err(ou, `champ « ${champ} » manquant`);
  if (!Number.isFinite(rec.temps) || rec.temps <= 0) err(ou, 'temps invalide');
  if (![1, 2, 3].includes(rec.difficulte)) err(ou, 'difficulte doit valoir 1, 2 ou 3');
  if (!Array.isArray(rec.etapes) || rec.etapes.length < 2) err(ou, 'au moins 2 étapes');
  if (!Array.isArray(rec.repas) || !rec.repas.length) { err(ou, 'aucun repas'); continue; }
  if (!rec.composants) { err(ou, 'aucun composant'); continue; }

  for (const repas of rec.repas) {
    const r = prog.repas[repas];
    const ouR = `${ou} [${repas}]`;
    if (!r) { err(ou, `repas inconnu « ${repas} »`); continue; }
    if (!rec.kcal_estime || !Number.isFinite(rec.kcal_estime[repas])) err(ouR, 'kcal_estime manquant pour ce repas');

    // Catégories inconnues pour ce repas
    for (const catId of Object.keys(rec.composants)) {
      if (!r.categories.some((c) => c.id === catId)) err(ouR, `la catégorie « ${catId} » n'existe pas à ce repas`);
    }

    for (const cat of r.categories) {
      const items = (rec.composants[cat.id] || []).map(normaliserItem);
      if (!items.length) {
        if (cat.obligatoire) err(ouR, `il manque : ${cat.label.toLowerCase()}`);
        continue;
      }
      const n = compterPortions(prog, repas, cat.id, items);
      if (cat.nombre && n > cat.nombre) err(ouR, `${n} portions de ${cat.label.toLowerCase()} (maximum ${cat.nombre})`);

      const groupes = {}; // somme des quantités explicites par option générique
      for (const it of items) {
        const ouA = `${ouR} ${cat.id}/${it.aliment}`;
        const idee = ideesParId.get(it.aliment);
        if (!prog.aliments[it.aliment] && !idee) { err(ouA, 'aliment inconnu'); continue; }
        if (idee) {
          if (!rec.idee_en_plus) err(ouA, '« idée en plus » utilisée sans "idee_en_plus": true');
          continue;
        }
        const opt = trouverOption(prog, repas, cat.id, it.aliment);
        if (!opt) { err(ouA, "n'est pas au programme pour ce repas et cette catégorie"); continue; }
        if (opt.frequence) avert(ouA, `à signaler : ${opt.frequence}`);

        if (estGenerique(opt, it.aliment)) {
          const g = (groupes[opt.aliment] ||= { opt, total: 0, explicite: false });
          if (it.quantite != null) { g.total += it.quantite; g.explicite = true; }
        } else if (it.quantite != null) {
          const [lo, hi] = Array.isArray(opt.quantite) ? opt.quantite : [opt.quantite, opt.quantite];
          if (lo == null) err(ouA, 'quantité imposée alors que la portion se compte en unités');
          else if (it.quantite < lo * (1 - TOLERANCE) || it.quantite > hi * (1 + TOLERANCE)) {
            err(ouA, `${it.quantite} g hors de la portion (${lo === hi ? lo : `${lo}–${hi}`} g ±10 %)`);
          }
        }
      }

      for (const { opt, total, explicite } of Object.values(groupes)) {
        if (!explicite) continue;
        const ouG = `${ouR} ${cat.id}`;
        if (opt.min != null) {
          if (total < opt.min * (1 - TOLERANCE)) err(ouG, `${total} g de ${opt.aliment}, minimum ${opt.min} g`);
        } else if (opt.quantite != null) {
          const q = Array.isArray(opt.quantite) ? opt.quantite : [opt.quantite, opt.quantite];
          if (total < q[0] * (1 - TOLERANCE) || total > q[1] * (1 + TOLERANCE)) {
            err(ouG, `${total} g de ${opt.aliment}, portion ${q[0]} g ±10 %`);
          }
        }
      }
    }
  }
}

// ---------- Astuces ----------
const idsAstuces = new Set();
for (const a of astuces) {
  const ou = `astuce ${a.id}`;
  if (idsAstuces.has(a.id)) err(ou, 'id en double');
  idsAstuces.add(a.id);
  if (!themes[a.theme]) err(ou, `thème inconnu « ${a.theme} »`);
  for (const champ of ['emoji', 'titre', 'texte']) if (!a[champ]) err(ou, `champ « ${champ} » manquant`);
  for (const r of a.recettes || []) if (!ids.has(r)) err(ou, `recette inconnue « ${r} »`);
}

// ---------- Service worker : tous les fichiers de l'app doivent être en cache (hors-ligne) ----------
{
  const sw = readFileSync(join(racine, 'sw.js'), 'utf8');
  const enCache = new Set([...sw.matchAll(/^\s*'([^']+)',?\s*$/gm)].map((m) => m[1]));
  const lister = (dossier, ext) => readdirSync(join(racine, dossier), { recursive: true })
    .map((f) => `${dossier}/${String(f).replaceAll('\\', '/')}`)
    .filter((f) => ext.some((e) => f.endsWith(e)));
  const attendus = [
    'index.html', 'manifest.webmanifest',
    ...lister('js', ['.js']), ...lister('css', ['.css']), ...lister('data', ['.json']), ...lister('icons', ['.png', '.svg']),
  ];
  for (const f of attendus) if (!enCache.has(f)) err('sw.js', `« ${f} » n'est pas dans FICHIERS (il manquera hors ligne)`);
  for (const f of enCache) if (f !== './' && !existsSync(join(racine, f))) err('sw.js', `« ${f} » n'existe pas`);
}

// ---------- Bilan ----------
const parRepas = Object.fromEntries(ORDRE_REPAS.map((r) => [r, recettes.filter((x) => x.repas?.includes(r)).length]));
console.log(`Recettes : ${recettes.length} (${ORDRE_REPAS.map((r) => `${r} ${parRepas[r]}`).join(', ')})`);
console.log(`Astuces : ${astuces.length} · Idées en plus : ${idees.length}`);
if (avertissements.length) console.log(`\n${avertissements.join('\n')}`);
if (erreurs.length) {
  console.error(`\n${erreurs.join('\n')}\n\n✘ ${erreurs.length} erreur(s).`);
  process.exit(1);
}
console.log('\n✔ Tout est conforme au programme.');
