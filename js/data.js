// Chargement des données JSON (mises en cache par le service worker pour le hors-ligne).

import { ORDRE_REPAS, etendreProgramme, repere } from './programme.js';
import { store } from './store.js';

export const donnees = {
  prog: null,        // programme de la diététicienne, tel quel
  progEtendu: null,  // programme + « idées en plus » (pour afficher n'importe quelle recette)
  recettes: [],
  parId: new Map(),
  astuces: [],
  themes: {},
  idees: null,       // contenu de data/aliments.json
  reperes: {},       // repères à l'œil (data/reperes.json)
  aideReperes: '',
};

async function lireJson(chemin) {
  const rep = await fetch(chemin);
  if (!rep.ok) throw new Error(`${chemin} : ${rep.status}`);
  return rep.json();
}

export async function chargerDonnees() {
  const [prog, recettes, astuces, idees, reperes] = await Promise.all([
    lireJson('data/programme.json'),
    lireJson('data/recettes.json'),
    lireJson('data/astuces.json'),
    lireJson('data/aliments.json'),
    lireJson('data/reperes.json'),
  ]);
  donnees.prog = prog;
  donnees.progEtendu = etendreProgramme(prog, idees);
  donnees.recettes = recettes;
  donnees.parId = new Map(recettes.map((r) => [r.id, r]));
  donnees.astuces = astuces.astuces;
  donnees.themes = astuces.themes;
  donnees.idees = idees;
  donnees.reperes = reperes.reperes;
  donnees.aideReperes = reperes.avertissement;
}

export const ideesActives = () => !!store.get().reglages.ideesEnPlus;

/** Programme à proposer (équivalences, frigo) selon le réglage « idées en plus ». */
export const progActif = () => (ideesActives() ? donnees.progEtendu : donnees.prog);

/** Recettes à proposer : celles qui utilisent une idée en plus sont masquées par défaut. */
export const recettesVisibles = () => donnees.recettes.filter((r) => !r.idee_en_plus || ideesActives());

export function basculerIdees() {
  store.modifier((s) => { s.reglages.ideesEnPlus = !s.reglages.ideesEnPlus; });
}

/** « ≈ 8 amandes » : repère sans balance pour une ligne d'ingrédient, ou null. */
export const repereDe = (ligne, mult = 1) => repere(donnees.reperes, donnees.progEtendu, ligne, mult);

export const nomRepas = (r) => donnees.prog.repas[r]?.nom ?? r;
export const emojiRepas = (r) => donnees.prog.repas[r]?.emoji ?? '';
export { ORDRE_REPAS };

/** Tous les aliments utilisés par une recette (ids), toutes catégories confondues. */
export function alimentsDe(recette) {
  return Object.values(recette.composants).flat().map((x) => (typeof x === 'string' ? x : x.aliment));
}
