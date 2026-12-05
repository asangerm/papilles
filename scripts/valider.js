#!/usr/bin/env node
// Vérifie que toutes les recettes respectent data/programme.json.
// Usage : node scripts/valider.js   (code de sortie 1 s'il y a une erreur)

import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import {
  ORDRE_REPAS, normaliserItem, trouverOption, estGenerique, compterPortions, etendreProgramme, fmtUnite, repere,
} from '../js/programme.js';

const racine = join(dirname(fileURLToPath(import.meta.url)), '..');
const lire = (f) => JSON.parse(readFileSync(join(racine, 'data', f), 'utf8'));

const prog = lire('programme.json');
const recettes = lire('recettes.json');
const { themes, astuces } = lire('astuces.json');
const ideesDoc = lire('aliments.json');
const idees = ideesDoc.aliments;
const progEtendu = etendreProgramme(prog, ideesDoc);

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

// ---------- Idées en plus : recalcul des portions à partir des valeurs Ciqual ----------
const portionProgramme = (repas, catId, aliment) => {
  const o = prog.repas[repas]?.categories.find((c) => c.id === catId)?.options.find((x) => x.aliment === aliment);
  if (!o) return null;
  return Array.isArray(o.quantite) ? (o.quantite[0] + o.quantite[1]) / 2 : o.quantite;
};
const idsIdees = new Set();
for (const idee of idees) {
  const ou = `idée ${idee.id}`;
  if (idsIdees.has(idee.id)) err(ou, 'id en double');
  idsIdees.add(idee.id);
  if (prog.aliments[idee.id]) err(ou, 'cet id existe déjà dans le programme');
  for (const champ of ['nom', 'emoji', 'categorie', 'base']) if (!idee[champ]) err(ou, `champ « ${champ} » manquant`);
  for (const [repas, p] of Object.entries(idee.repas || {})) {
    const ouR = `${ou} [${repas}]`;
    if (!prog.repas[repas]?.categories.some((c) => c.id === idee.categorie)) { err(ouR, `pas de catégorie « ${idee.categorie} » à ce repas`); continue; }
    const qref = portionProgramme(p.repas_reference || repas, idee.categorie, p.reference);
    if (qref == null) { err(ouR, `référence « ${p.reference} » absente du programme`); continue; }
    if (qref !== p.quantite_reference) err(ouR, `la portion de référence a changé dans le programme (${p.quantite_reference} → ${qref} g) : régénère aliments.json`);
    if (idee.base === 'aucune') continue;
    const v = idee.ciqual;
    const r = idee.ciqual_reference?.[p.reference];
    if (!v || !r) { err(ouR, 'valeurs Ciqual manquantes'); continue; }
    const attendu = Math.min(qref * r[idee.base] / v[idee.base], qref * r.kcal * 1.1 / v.kcal);
    if (Math.abs(p.quantite - attendu) > attendu * TOLERANCE) err(ouR, `portion ${p.quantite} g, le calcul Ciqual donne ${Math.round(attendu)} g`);
  }
}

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

  const P = rec.idee_en_plus ? progEtendu : prog;
  let utiliseIdee = false;
  for (const repas of rec.repas) {
    const r = P.repas[repas];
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
      const n = compterPortions(P, repas, cat.id, items);
      if (cat.nombre && n > cat.nombre) err(ouR, `${n} portions de ${cat.label.toLowerCase()} (maximum ${cat.nombre})`);

      const groupes = {}; // somme des quantités explicites par option générique
      for (const it of items) {
        const ouA = `${ouR} ${cat.id}/${it.aliment}`;
        if (!P.aliments[it.aliment]) {
          err(ouA, idsIdees.has(it.aliment) ? '« idée en plus » utilisée sans "idee_en_plus": true' : 'aliment inconnu');
          continue;
        }
        if (idsIdees.has(it.aliment)) utiliseIdee = true;
        const opt = trouverOption(P, repas, cat.id, it.aliment);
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
  if (rec.idee_en_plus && !utiliseIdee) err(ou, '"idee_en_plus": true mais aucune idée en plus utilisée');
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

// ---------- Repères à l'œil ----------
{
  const { reperes } = lire('reperes.json');
  for (const [id, liste] of Object.entries(reperes)) {
    const ou = `repère ${id}`;
    if (!prog.aliments[id] && !progEtendu.aliments[id]) err(ou, 'aliment inconnu');
    if (!Array.isArray(liste) || !liste.length) { err(ou, 'liste de repères vide'); continue; }
    for (const u of liste) {
      if (u.cru != null) { if (!(u.cru > 1)) err(ou, `rapport cuit/cru invalide (${u.cru})`); continue; }
      if (!(u.g > 0)) err(ou, `poids d'une unité invalide (${u.g})`);
      if (!Array.isArray(u.unite) || u.unite.length !== 2 || !u.unite.every(Boolean)) err(ou, 'unite doit être [singulier, pluriel]');
    }
  }
  // Mise en forme : quelques cas connus.
  const essais = [
    [fmtUnite(8.3, { unite: ['amande', 'amandes'], entier: true }), '8 amandes'],
    [fmtUnite(2 / 3, { unite: ['pomme', 'pommes'], f: true }), "⅔ d'une pomme"],
    [fmtUnite(0.5, { unite: ['poivron', 'poivrons'] }), '½ poivron'],
    [fmtUnite(1.4, { unite: ['tranche', 'tranches'], f: true }), '1 ½ tranche'],
    [fmtUnite(2.1, { unite: ['tranche', 'tranches'], f: true }), '2 tranches'],
    [repere(reperes, prog, { aliment: 'poulet', g: 100, gMax: 120 }, 2), '≈ 2 morceaux grands et épais comme la paume de ta main'],
    [repere(reperes, prog, { aliment: 'riz-basmati', g: 100 }), '≈ 5 c. à soupe bombées · ≈ 35 g avant cuisson'],
    [repere(reperes, prog, { aliment: 'salade', g: 12.5 }), '≈ ½ grosse poignée'],
    [repere(reperes, prog, { aliment: 'epinards', g: 30 }), null],
  ];
  for (const [obtenu, attendu] of essais) if (obtenu !== attendu) err('repères', `« ${obtenu} » au lieu de « ${attendu} »`);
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
console.log(`Astuces : ${astuces.length} · Idées en plus : ${idees.length} aliments, ${recettes.filter((r) => r.idee_en_plus).length} recettes`);
if (avertissements.length) console.log(`\n${avertissements.join('\n')}`);
if (erreurs.length) {
  console.error(`\n${erreurs.join('\n')}\n\n✘ ${erreurs.length} erreur(s).`);
  process.exit(1);
}
console.log('\n✔ Tout est conforme au programme.');
