import { donnees, ORDRE_REPAS, nomRepas, emojiRepas, recettesVisibles, basculerIdees } from '../data.js';
import { normaliserItem } from '../programme.js';
import { h, rendre, definirTitre, normaliser } from '../ui.js';
import { carteRecette, interrupteurIdees } from './composants.js';

// Les filtres restent en mémoire tant que l'app est ouverte.
const filtres = { repas: null, rapide: false, douceurs: false, proteine: null, texte: '' };

/** « Famille » de protéine d'une recette : poulet → viande-blanche, sinon l'aliment lui-même. */
function proteinesDe(r) {
  return (r.composants.proteine || []).map((x) => {
    const id = normaliserItem(x).aliment;
    return donnees.progEtendu.aliments[id]?.famille || id;
  });
}

function texteRecherche(r) {
  const al = Object.values(r.composants).flat().map((x) => donnees.progEtendu.aliments[normaliserItem(x).aliment]?.nom || '');
  return normaliser([r.titre, ...al, ...(r.aromates_libres || []), ...(r.tags || [])].join(' '));
}

export function afficher(el) {
  definirTitre('Recettes');

  const proteines = [...new Set(recettesVisibles().flatMap(proteinesDe))]
    .map((id) => ({ id, ...donnees.progEtendu.aliments[id] }))
    .sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));

  const puce = (cle, valeur, libelle) => h`
    <button type="button" class="puce" data-cle="${cle}" data-valeur="${valeur}"
      aria-pressed="${String(filtres[cle] === valeur || (valeur === 'oui' && filtres[cle] === true))}">${libelle}</button>`;

  rendre(el, h`
    <label class="petit" for="recherche">Chercher une recette ou un ingrédient</label>
    <input id="recherche" class="champ" type="search" placeholder="Ex. : courgette, poulet, gâteau…"
      value="${filtres.texte}" autocomplete="off" enterkeyhint="search">
    <div class="puces" role="group" aria-label="Repas">
      ${ORDRE_REPAS.map((r) => puce('repas', r, `${emojiRepas(r)} ${nomRepas(r)}`))}
    </div>
    <div class="puces" role="group" aria-label="Autres filtres">
      ${puce('douceurs', 'oui', '🧁 Douceurs')}
      ${puce('rapide', 'oui', '⏱ 20 min max')}
      ${proteines.map((p) => puce('proteine', p.id, `${p.emoji} ${p.nom}`))}
    </div>
    <div class="puces">${interrupteurIdees()}</div>
    <p class="petit" id="nb-resultats"></p>
    <div id="resultats"></div>
  `);

  const zone = el.querySelector('#resultats');
  const compteur = el.querySelector('#nb-resultats');

  function majListe() {
    const q = normaliser(filtres.texte.trim());
    const liste = recettesVisibles().filter((r) =>
      (!filtres.repas || r.repas.includes(filtres.repas)) &&
      (!filtres.rapide || r.temps <= 20) &&
      (!filtres.douceurs || r.tags?.includes('douceur')) &&
      (!filtres.proteine || proteinesDe(r).includes(filtres.proteine)) &&
      (!q || q.split(/\s+/).every((mot) => texteRecherche(r).includes(mot))));
    compteur.textContent = `${liste.length} recette${liste.length > 1 ? 's' : ''}`;
    rendre(zone, liste.length
      ? h`${liste.map((r) => carteRecette(r, { repas: filtres.repas }))}`
      : h`<p class="vide">Aucune recette ne correspond.<br>Essaie d'enlever un filtre 🙂</p>`);
  }

  el.querySelectorAll('.puce').forEach((b) => b.addEventListener('click', () => {
    const { cle, valeur } = b.dataset;
    const booleen = valeur === 'oui';
    const actif = booleen ? filtres[cle] : filtres[cle] === valeur;
    filtres[cle] = actif ? (booleen ? false : null) : (booleen ? true : valeur);
    el.querySelectorAll(`.puce[data-cle="${cle}"]`).forEach((x) => {
      x.setAttribute('aria-pressed', String(!actif && x === b));
    });
    majListe();
  }));

  el.querySelector('#interrupteur-idees').addEventListener('click', () => {
    basculerIdees();
    if (filtres.proteine && !recettesVisibles().some((r) => proteinesDe(r).includes(filtres.proteine))) filtres.proteine = null;
    afficher(el);
  });

  el.querySelector('#recherche').addEventListener('input', (e) => {
    filtres.texte = e.target.value;
    majListe();
  });

  majListe();
}
