import { donnees, repereDe } from '../data.js';
import { lignesRecette, fmtQuantite } from '../programme.js';
import { store } from '../store.js';
import { h, rendre, definirTitre, toast, normaliser } from '../ui.js';

// Rayons du supermarché, dans l'ordre d'un parcours habituel.
const RAYONS = [
  { id: 'fruits-legumes', nom: 'Fruits et légumes', emoji: '🥕' },
  { id: 'aromates', nom: 'Herbes et aromates', emoji: '🌿' },
  { id: 'boucherie', nom: 'Viandes, poissons et charcuterie', emoji: '🐟' },
  { id: 'cremerie', nom: 'Crèmerie et œufs', emoji: '🧀' },
  { id: 'boulangerie', nom: 'Boulangerie', emoji: '🥖' },
  { id: 'epicerie', nom: 'Épicerie', emoji: '🥫' },
  { id: 'autres', nom: 'Autres', emoji: '🛒' },
  { id: 'placard', nom: 'À vérifier dans le placard', emoji: '🔎', aide: 'Tu en as sûrement déjà : coche ce que tu as.' },
];

// Ce qu'on a en général à la maison : rangé dans « À vérifier » plutôt que dans les courses.
const PLACARD = new Set([
  'huile-olive', 'huile-lin', 'huile-noix', 'huile-noisette', 'huile-sesame', 'huile-avocat',
  'vinaigre-cidre', 'vinaigre-balsamique', 'vinaigre-vin', 'sauce-soja', 'moutarde', 'epices', 'cannelle',
  'capres', 'cornichons', 'olives', 'miel', 'confiture', 'sirop-erable', 'sucre-coco',
  'puree-amandes', 'puree-noisettes', 'beurre-cacahuete',
]);
// Aromates secs (les herbes fraîches, l'ail, le citron… restent dans les courses).
const AROMATES_PLACARD = /poivre|vanille|cannelle|muscade|origan|laurier|levure|cumin|badiane|\bsel\b|en poudre|paprika|bouillon|extrait|girofle|cardamome|fleur d'oranger|vinaigre|herbes de provence/;
// …sauf s'ils accompagnent un produit frais (« 1 oignon piqué d'un clou de girofle »).
const FRAIS_AROMATES = /oignon|\bail\b|citron|echalote/;
// Pas besoin d'acheter de l'eau ou des glaçons.
const PAS_A_ACHETER = /(^|[\s'])eau( froide)?$|glacons/;

const CREMERIE = new Set([
  'oeufs', 'skyr', 'fromage-blanc', 'petits-suisses', 'petits-suisses-0', 'faisselle', 'yaourt-nature',
  'beurre', 'fromage', 'cottage-cheese', 'carre-frais', 'cancoillotte', 'creme-legere', 'creme-soja',
  'feta', 'mozzarella', 'burrata', 'gruyere', 'parmesan', 'kefir', 'yaourt-brebis', 'yaourt-chevre',
  'chevre-frais', 'ricotta', 'tofu', 'tempeh',
]);
const BOULANGERIE = new Set(['pain-complet', 'pain-nordique', 'pain-seigle', 'muffin-anglais', 'crepe', 'galette-sarrasin']);
const FRAIS = new Set(['avocat', 'soupe-legumes', 'legume', 'fruit', 'pomme-de-terre', 'patate-douce']);

export function rayonDe(alimentId, catId) {
  const al = donnees.progEtendu.aliments[alimentId] || {};
  if (al.famille === 'legume' || al.famille === 'fruit' || FRAIS.has(alimentId)) return 'fruits-legumes';
  if (CREMERIE.has(alimentId)) return 'cremerie';
  if (BOULANGERIE.has(alimentId)) return 'boulangerie';
  if (catId === 'proteine') return 'boucherie';
  return 'epicerie';
}

/** Ajoute (en les additionnant) les ingrédients d'une recette à la liste. */
export function ajouterRecetteAuxCourses(r, repas, mult) {
  const groupes = lignesRecette(donnees.progEtendu, r, repas);
  store.modifier((s) => {
    const ajouter = (nouvel) => {
      const ex = s.courses.find((c) => c.cle === nouvel.cle);
      if (!ex) { s.courses.push({ ...nouvel, coche: false, sources: [r.titre] }); return; }
      if (nouvel.g != null) ex.g = (ex.g || 0) + nouvel.g;
      if (nouvel.pieces != null && ex.piece?.[0] === nouvel.piece?.[0]) ex.pieces = (ex.pieces || 0) + nouvel.pieces;
      ex.coche = false;
      if (!ex.sources.includes(r.titre)) ex.sources.push(r.titre);
    };
    for (const { cat, items } of groupes) {
      for (const i of items) {
        ajouter({
          cle: i.aliment, nom: i.nom, emoji: i.emoji, rayon: rayonDe(i.aliment, cat.id),
          g: i.g != null ? (i.gMax ?? i.g) * mult : null,
          pieces: i.pieces != null ? i.pieces * mult : null,
          piece: i.piece,
        });
      }
    }
    for (const a of r.aromates_libres || []) {
      if (PAS_A_ACHETER.test(normaliser(a))) continue;
      ajouter({ cle: `aro:${normaliser(a)}`, nom: a, emoji: '🌿', rayon: 'aromates', g: null, pieces: null, piece: null });
    }
  });
}

/** Remplit la liste avec tous les plats de la semaine. mode : 'remplacer' ou 'ajouter'. Renvoie le nombre de plats. */
export function remplirCoursesDepuisSemaine(mode) {
  const { semaine } = store.get();
  if (mode === 'remplacer') store.modifier((s) => { s.courses = []; });
  let n = 0;
  for (const jour of semaine.jours) {
    for (const repas of semaine.repas) {
      const r = donnees.parId.get(jour[repas]);
      if (!r) continue;
      ajouterRecetteAuxCourses(r, repas, semaine.mult);
      n++;
    }
  }
  return n;
}

/** « 1,5 kg » au-delà d'un kilo, sinon comme dans les recettes. */
function quantiteArticle(c) {
  if (c.g >= 1000 && !c.pieces) return `${String(Math.round(c.g / 100) / 10).replace('.', ',')} kg`;
  return fmtQuantite({ g: c.g, gMax: null, pieces: c.pieces, piece: c.piece });
}
/** Repère pour faire ses courses : « ≈ 15 carottes moyennes ». */
const repereArticle = (c) => (c.cle.includes(':') ? null : repereDe({ aliment: c.cle, g: c.g, gMax: null, pieces: c.pieces }));
const texteArticle = (c) => [quantiteArticle(c), c.nom].filter(Boolean).join(' ');
function rayonArticle(c) {
  if (PLACARD.has(c.cle)) return 'placard';
  if (c.cle.startsWith('aro:')) return AROMATES_PLACARD.test(c.cle) && !FRAIS_AROMATES.test(c.cle) ? 'placard' : 'aromates';
  return c.rayon || (c.cle.startsWith('libre:') ? 'autres' : rayonDe(c.cle));
}

/** Liste à cocher en texte, pour l'envoyer par SMS ou messagerie. */
function enTexte(liste) {
  const lignes = ['🛒 Liste de courses (Papilles)'];
  for (const rayon of RAYONS) {
    const articles = liste.filter((c) => !c.coche && rayonArticle(c) === rayon.id);
    if (!articles.length) continue;
    lignes.push('', `${rayon.emoji} ${rayon.nom}`, ...articles.map((c) => `☐ ${texteArticle(c)}${repereArticle(c) ? ` (${repereArticle(c)})` : ''}`));
  }
  return lignes.join('\n');
}

async function partager(liste) {
  const texte = enTexte(liste);
  try {
    if (navigator.share) { await navigator.share({ title: 'Liste de courses', text: texte }); return; }
    await navigator.clipboard.writeText(texte);
    toast('📋 Liste copiée : tu peux la coller dans un message');
  } catch (e) {
    if (e?.name !== 'AbortError') toast('Impossible de partager la liste');
  }
}

export function afficher(el) {
  definirTitre('Liste de courses');

  function dessiner() {
    const liste = store.get().courses;
    const aAcheter = liste.filter((c) => !c.coche);
    const panier = liste.filter((c) => c.coche);
    const recettes = [...new Set(liste.flatMap((c) => c.sources || []))];

    const ligne = (c) => h`
      <li class="course ${c.coche ? 'coche' : ''}">
        <label>
          <input type="checkbox" data-cle="${c.cle}" ${c.coche ? 'checked' : ''}>
          <span class="texte"><span aria-hidden="true">${c.emoji || '•'}</span> ${texteArticle(c)}${repereArticle(c) ? h`<span class="repere">${repereArticle(c)}</span>` : ''}</span>
        </label>
        <button type="button" class="icone-bouton" data-suppr="${c.cle}" aria-label="Retirer ${c.nom} de la liste">✕</button>
      </li>`;

    rendre(el, h`
      <form id="ajout" class="rangee" style="flex-wrap:nowrap">
        <label for="nouvel" class="sr-only">Ajouter un article</label>
        <input id="nouvel" class="champ" placeholder="Ajouter un article…" autocomplete="off" enterkeyhint="done">
        <button class="bouton" type="submit" aria-label="Ajouter l'article">＋</button>
      </form>

      ${liste.length === 0 ? h`
        <p class="vide">Ta liste est vide.<br>Ouvre une recette et touche « 🛒 Ajouter les ingrédients à ma liste ».</p>` : ''}

      ${recettes.length > 4 ? h`<details class="petit"><summary>Pour ${recettes.length} recettes</summary>${recettes.join(' · ')}</details>`
        : recettes.length ? h`<p class="petit">Pour : ${recettes.join(' · ')}</p>` : ''}

      ${aAcheter.length ? h`
        <h2>À acheter (${aAcheter.length})</h2>
        ${RAYONS.map((rayon) => {
          const articles = aAcheter.filter((c) => rayonArticle(c) === rayon.id);
          return articles.length ? h`
            <h3 class="rayon"><span aria-hidden="true">${rayon.emoji}</span> ${rayon.nom}</h3>
            ${rayon.aide ? h`<p class="petit" style="margin:0 0 .3rem">${rayon.aide}</p>` : ''}
            <ul class="liste carte">${articles.map(ligne)}</ul>` : '';
        })}` : ''}

      ${panier.length ? h`<h2>Dans le panier ✔ (${panier.length})</h2><ul class="liste carte">${panier.map(ligne)}</ul>` : ''}

      ${liste.length ? h`
        <div class="rangee">
          ${aAcheter.length ? h`<button type="button" class="bouton large" id="partager">📤 Envoyer la liste</button>` : ''}
          ${panier.length ? h`<button type="button" class="bouton discret" id="decocher">↺ Tout décocher</button>` : ''}
          <button type="button" class="bouton discret" id="vider">🗑 Vider la liste</button>
        </div>` : ''}
    `);

    el.querySelectorAll('input[type="checkbox"]').forEach((cb) => cb.addEventListener('change', () => {
      store.modifier((s) => {
        const c = s.courses.find((x) => x.cle === cb.dataset.cle);
        if (c) c.coche = cb.checked;
      });
      dessiner();
    }));
    el.querySelectorAll('[data-suppr]').forEach((b) => b.addEventListener('click', () => {
      store.modifier((s) => { s.courses = s.courses.filter((c) => c.cle !== b.dataset.suppr); });
      dessiner();
    }));
    el.querySelector('#ajout').addEventListener('submit', (e) => {
      e.preventDefault();
      const nom = el.querySelector('#nouvel').value.trim();
      if (!nom) return;
      store.modifier((s) => {
        s.courses.push({ cle: `libre:${Date.now()}`, nom, emoji: '•', rayon: 'autres', g: null, pieces: null, piece: null, coche: false, sources: [] });
      });
      dessiner();
      el.querySelector('#nouvel').focus();
    });
    el.querySelector('#partager')?.addEventListener('click', () => partager(liste));
    el.querySelector('#decocher')?.addEventListener('click', () => {
      store.modifier((s) => s.courses.forEach((c) => { c.coche = false; }));
      dessiner();
    });
    el.querySelector('#vider')?.addEventListener('click', () => {
      if (!confirm('Vider toute la liste de courses ?')) return;
      store.modifier((s) => { s.courses = []; });
      toast('Liste vidée');
      dessiner();
    });
  }

  dessiner();
}
