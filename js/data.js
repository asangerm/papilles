// Chargement des données JSON (mises en cache par le service worker pour le hors-ligne).

import { ORDRE_REPAS } from './programme.js';

export const donnees = {
  prog: null,
  recettes: [],
  parId: new Map(),
  astuces: [],
  themes: {},
  idees: [],
};

async function lireJson(chemin) {
  const rep = await fetch(chemin);
  if (!rep.ok) throw new Error(`${chemin} : ${rep.status}`);
  return rep.json();
}

export async function chargerDonnees() {
  const [prog, recettes, astuces, idees] = await Promise.all([
    lireJson('data/programme.json'),
    lireJson('data/recettes.json'),
    lireJson('data/astuces.json'),
    lireJson('data/aliments.json'),
  ]);
  donnees.prog = prog;
  donnees.recettes = recettes;
  donnees.parId = new Map(recettes.map((r) => [r.id, r]));
  donnees.astuces = astuces.astuces;
  donnees.themes = astuces.themes;
  donnees.idees = idees;
}

export const nomRepas = (r) => donnees.prog.repas[r]?.nom ?? r;
export const emojiRepas = (r) => donnees.prog.repas[r]?.emoji ?? '';
export { ORDRE_REPAS };

/** Tous les aliments utilisés par une recette (ids), toutes catégories confondues. */
export function alimentsDe(recette) {
  return Object.values(recette.composants).flat().map((x) => (typeof x === 'string' ? x : x.aliment));
}
