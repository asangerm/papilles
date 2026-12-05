// Logique « programme » partagée entre l'app (navigateur) et scripts/valider.js (Node).
// Aucune dépendance au DOM ici.

export const ORDRE_REPAS = ['petit-dej', 'dejeuner', 'gouter', 'diner'];

/**
 * Programme + « idées en plus » (data/aliments.json) : chaque idée devient une option
 * de sa catégorie, marquée `idee: true`. Le programme d'origine n'est pas modifié.
 */
export function etendreProgramme(prog, ideesDoc) {
  const etendu = structuredClone(prog);
  for (const idee of ideesDoc?.aliments || []) {
    etendu.aliments[idee.id] = { nom: idee.nom, emoji: idee.emoji, note: idee.note, idee: true };
    for (const [repas, p] of Object.entries(idee.repas)) {
      const cat = etendu.repas[repas]?.categories.find((c) => c.id === idee.categorie);
      if (cat) cat.options.push({ aliment: idee.id, quantite: p.quantite, idee: true });
    }
  }
  return etendu;
}

export function normaliserItem(item) {
  return typeof item === 'string' ? { aliment: item } : item;
}

export function categorie(prog, repas, catId) {
  return prog.repas[repas]?.categories.find((c) => c.id === catId) || null;
}

/** Option du programme qui couvre cet aliment (directement, ou via sa famille : poulet → viande-blanche). */
export function trouverOption(prog, repas, catId, alimentId) {
  const cat = categorie(prog, repas, catId);
  if (!cat) return null;
  const direct = cat.options.find((o) => o.aliment === alimentId);
  if (direct) return direct;
  const famille = prog.aliments[alimentId]?.famille;
  return famille ? cat.options.find((o) => o.aliment === famille) || null : null;
}

/** true si l'aliment est couvert par une option « générique » (légumes, fruit, viande blanche…). */
export function estGenerique(option, alimentId) {
  return option.aliment !== alimentId;
}

/** Portions consommées dans une catégorie : chaque aliment précis compte 1, un groupe générique (ex. plusieurs légumes) compte 1. */
export function compterPortions(prog, repas, catId, items) {
  const precis = new Set();
  const generiques = new Set();
  for (const brut of items) {
    const { aliment } = normaliserItem(brut);
    const opt = trouverOption(prog, repas, catId, aliment);
    if (opt && estGenerique(opt, aliment)) generiques.add(opt.aliment);
    else precis.add(aliment);
  }
  return precis.size + generiques.size;
}

/**
 * Quantités d'une recette pour un repas donné.
 * Renvoie [{ cat, items: [{ aliment, nom, emoji, note, frequence, g, gMax, pieces, piece }] }]
 * g/gMax : grammes pour 1 personne (gMax si fourchette) ; pieces/piece : mesure en unités.
 */
export function lignesRecette(prog, recette, repas) {
  const resultat = [];
  for (const cat of prog.repas[repas].categories) {
    const items = (recette.composants[cat.id] || []).map(normaliserItem);
    if (!items.length) continue;

    // Nombre d'items sans quantité par groupe générique : la portion est partagée entre eux.
    const partage = {};
    for (const it of items) {
      const opt = trouverOption(prog, repas, cat.id, it.aliment);
      if (opt && estGenerique(opt, it.aliment) && it.quantite == null) {
        partage[opt.aliment] = (partage[opt.aliment] || 0) + 1;
      }
    }

    const lignes = items.map((it) => {
      const al = prog.aliments[it.aliment] || { nom: it.aliment, emoji: '•' };
      const opt = trouverOption(prog, repas, cat.id, it.aliment) || {};
      const ligne = {
        aliment: it.aliment,
        nom: al.nom,
        emoji: al.emoji,
        note: [al.note, opt.note && !estGenerique(opt, it.aliment) ? opt.note : null].filter(Boolean).join(' · ') || null,
        frequence: opt.frequence || null,
        idee: !!al.idee,
        g: null, gMax: null, pieces: null, piece: null,
      };
      if (it.quantite != null) {
        ligne.g = it.quantite;
      } else if (estGenerique(opt, it.aliment) && (opt.defaut != null || partage[opt.aliment] > 1)) {
        // Portion partagée entre plusieurs légumes ou fruits : on la répartit.
        const base = opt.defaut ?? (Array.isArray(opt.quantite) ? opt.quantite[1] : opt.quantite);
        ligne.g = base != null ? Math.round(base / partage[opt.aliment]) : null;
      } else {
        if (Array.isArray(opt.quantite)) [ligne.g, ligne.gMax] = opt.quantite;
        else ligne.g = opt.quantite ?? null;
        if (opt.pieces) { ligne.pieces = opt.pieces; ligne.piece = opt.piece; }
      }
      return ligne;
    });
    resultat.push({ cat, items: lignes });
  }
  return resultat;
}

/** Récap « Ce que ça compte dans ton programme ». */
export function compteProgramme(prog, recette, repas) {
  return prog.repas[repas].categories.map((cat) => {
    const items = recette.composants[cat.id] || [];
    const n = items.length ? compterPortions(prog, repas, cat.id, items) : 0;
    const restant = cat.nombre && n < cat.nombre ? cat.nombre - n : 0;
    return { cat, n, restant, present: n > 0 };
  });
}

// ---------- Mise en forme ----------

export function fmtNombre(n) {
  const r = Math.round(n * 10) / 10;
  const ent = Math.floor(r);
  const dec = Math.round((r - ent) * 10) / 10;
  if (dec === 0) return String(ent);
  if (dec === 0.5) return ent ? `${ent} ½` : '½';
  return String(r).replace('.', ',');
}

function arrondirG(g) {
  return Math.round(g); // quantités exactes du programme (ex. 112 g de thon)
}

/** « 2 tranches (80 g) », « 100 à 120 g », « 2 œufs »… multiplié par `mult`. */
export function fmtQuantite(ligne, mult = 1) {
  const parts = [];
  if (ligne.pieces) {
    const n = ligne.pieces * mult;
    const [sing, plur] = ligne.piece;
    parts.push(`${fmtNombre(n)} ${n > 1 ? plur : sing}`);
  }
  if (ligne.g != null) {
    const g = ligne.gMax != null
      ? `${arrondirG(ligne.g * mult)} à ${arrondirG(ligne.gMax * mult)} g`
      : `${arrondirG(ligne.g * mult)} g`;
    parts.push(parts.length ? `(${g})` : g);
  }
  return parts.join(' ');
}
