// Tout ce que l'app retient, dans le localStorage du téléphone (rien ne part sur Internet).

const CLE = 'papilles:v1';

const DEFAUT = {
  favoris: [],        // ids de recettes
  faits: [],          // ids de recettes « Je l'ai fait »
  notes: {},          // id → texte
  courses: [],        // [{ cle, nom, emoji, g, pieces, piece, coche, sources: [] }]
  jour: {},           // repas → id de recette (idées du jour)
  verrous: {},        // repas → true
  reglages: { ideesEnPlus: false },
  semaine: {          // menu de la semaine : jours[0 = lundi][repas] → id de recette
    jours: [{}, {}, {}, {}, {}, {}, {}],
    repas: ['petit-dej', 'dejeuner', 'gouter', 'diner'],
    mult: 1,
  },
};

let etat = charger();
const abonnes = new Set();

function charger() {
  try {
    const brut = JSON.parse(localStorage.getItem(CLE));
    return { ...structuredClone(DEFAUT), ...(brut || {}) };
  } catch {
    return structuredClone(DEFAUT);
  }
}

function sauver() {
  try { localStorage.setItem(CLE, JSON.stringify(etat)); } catch { /* stockage plein ou privé : on continue en mémoire */ }
  abonnes.forEach((f) => f(etat));
}

export const store = {
  get: () => etat,
  ecouter(f) { abonnes.add(f); return () => abonnes.delete(f); },
  modifier(f) { f(etat); sauver(); },

  basculer(liste, id) {
    this.modifier((e) => {
      const i = e[liste].indexOf(id);
      if (i >= 0) e[liste].splice(i, 1); else e[liste].unshift(id);
    });
    return etat[liste].includes(id);
  },
  contient: (liste, id) => etat[liste].includes(id),
};
