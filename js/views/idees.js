import { donnees, ORDRE_REPAS, nomRepas, emojiRepas, recettesVisibles } from '../data.js';
import { store } from '../store.js';
import { h, rendre, definirTitre, hasard } from '../ui.js';
import { carteRecette } from './composants.js';

/** Tire une recette pour ce repas, en évitant celles déjà prévues dans la journée (et l'actuelle). */
function tirer(repas, jour) {
  const dejaPrises = new Set(Object.entries(jour).filter(([r]) => r !== repas).map(([, id]) => id));
  const candidates = recettesVisibles().filter((r) => r.repas.includes(repas));
  const neuves = candidates.filter((r) => !dejaPrises.has(r.id) && r.id !== jour[repas]);
  const pool = neuves.length ? neuves : candidates.filter((r) => !dejaPrises.has(r.id));
  return (pool.length ? hasard(pool) : hasard(candidates))?.id ?? null;
}

function completerJournee({ forcer = false, seulement = null } = {}) {
  store.modifier((s) => {
    for (const repas of ORDRE_REPAS) {
      if (seulement && repas !== seulement) continue;
      const r = donnees.parId.get(s.jour[repas]);
      const valide = r?.repas.includes(repas) && recettesVisibles().includes(r);
      const verrouille = s.verrous[repas];
      if (!valide || (forcer && !verrouille)) s.jour[repas] = tirer(repas, s.jour);
    }
  });
}

export function afficher(el) {
  definirTitre('Idées du jour');
  completerJournee();

  function dessiner() {
    const { jour, verrous } = store.get();
    rendre(el, h`
      <p class="intro">Une journée complète qui respecte ton programme. Ça ne te dit rien ? Relance !</p>
      <button type="button" class="bouton large" id="relancer">🔀 Une autre journée</button>
      <p class="petit" style="text-align:center">Touche 🔒 pour garder un repas quand tu relances.</p>

      ${ORDRE_REPAS.map((repas) => {
        const r = donnees.parId.get(jour[repas]);
        const rappels = donnees.prog.repas[repas].rappels || [];
        return h`
          <section class="carte repas-jour" aria-label="${nomRepas(repas)}">
            <div class="repas-nom">
              <span>${emojiRepas(repas)} ${nomRepas(repas)}</span>
              <span>
                <button type="button" class="icone-bouton" data-verrou="${repas}" aria-pressed="${String(!!verrous[repas])}"
                  aria-label="${verrous[repas] ? 'Déverrouiller' : 'Garder'} ce repas">${verrous[repas] ? '🔒' : '🔓'}</button>
                <button type="button" class="icone-bouton" data-relance="${repas}" aria-label="Autre idée pour ce repas"
                  ${verrous[repas] ? 'disabled' : ''}>🔀</button>
              </span>
            </div>
            ${r ? carteRecette(r, { repas }) : h`<p class="vide">Pas encore de recette pour ce repas.</p>`}
            ${rappels.map((t) => h`<p class="rappel">${t}</p>`)}
          </section>`;
      })}
    `);

    el.querySelector('#relancer').addEventListener('click', () => {
      completerJournee({ forcer: true });
      dessiner();
    });
    el.querySelectorAll('[data-verrou]').forEach((b) => b.addEventListener('click', () => {
      store.modifier((s) => { s.verrous[b.dataset.verrou] = !s.verrous[b.dataset.verrou]; });
      dessiner();
    }));
    el.querySelectorAll('[data-relance]').forEach((b) => b.addEventListener('click', () => {
      completerJournee({ forcer: true, seulement: b.dataset.relance });
      dessiner();
    }));
  }

  dessiner();
}
