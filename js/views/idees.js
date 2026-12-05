import { donnees, ORDRE_REPAS, nomRepas, emojiRepas, recettesVisibles } from '../data.js';
import { store } from '../store.js';
import { h, raw, rendre, definirTitre, hasard } from '../ui.js';

// Icône « Partager » de Safari (carré avec une flèche vers le haut).
const ICONE_PARTAGER = raw('<svg class="icone-partager" viewBox="0 0 24 24" width="22" height="22" aria-label="Partager" role="img"><path d="M12 3v12M7.5 7.5 12 3l4.5 4.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M8 10H6a1 1 0 0 0-1 1v9a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-9a1 1 0 0 0-1-1h-2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>');

/** Sur iPhone/iPad dans Safari (app pas encore installée), on explique comment l'installer. */
function proposerInstallation() {
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const installee = navigator.standalone || matchMedia('(display-mode: standalone)').matches;
  return ios && !installee && !store.get().reglages.aideInstallationVue;
}
import { carteRecette } from './composants.js';
import { choixVueIdees } from './semaine.js';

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
      ${choixVueIdees('jour')}
      ${proposerInstallation() ? h`
        <section class="carte installer" aria-labelledby="t-installer">
          <h2 id="t-installer" style="margin-top:0">📲 Installe Papilles</h2>
          <ol>
            <li>Touche ${ICONE_PARTAGER} <strong>Partager</strong>, en bas de Safari.</li>
            <li>Choisis <strong>« Sur l'écran d'accueil »</strong>.</li>
            <li>Touche <strong>Ajouter</strong>.</li>
          </ol>
          <p class="petit">Papilles s'ouvrira alors comme une vraie application, même sans Internet.</p>
          <button type="button" class="bouton discret" id="installer-ok">C'est fait, merci !</button>
        </section>` : ''}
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

    el.querySelector('#installer-ok')?.addEventListener('click', () => {
      store.modifier((s) => { s.reglages.aideInstallationVue = true; });
      dessiner();
    });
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
