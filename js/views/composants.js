import { h, difficulte } from '../ui.js';
import { nomRepas, ideesActives } from '../data.js';
import { store } from '../store.js';

export function lienRecette(r, repas) {
  const rep = repas && r.repas.includes(repas) ? `?repas=${repas}` : '';
  return `#/recette/${encodeURIComponent(r.id)}${rep}`;
}

export function badgeIdee() {
  return h`<span class="badge idee">🆕 Idée en plus, à valider avec ta diététicienne</span>`;
}

export function interrupteurIdees() {
  const actif = ideesActives();
  return h`
    <button type="button" class="puce" id="interrupteur-idees" aria-pressed="${String(actif)}">🆕 Inclure les idées en plus</button>`;
}

export function carteRecette(r, { repas, extra } = {}) {
  const fav = store.contient('favoris', r.id);
  const fait = store.contient('faits', r.id);
  return h`
    <a class="carte-recette" href="${lienRecette(r, repas)}">
      <div class="vignette" aria-hidden="true">${r.emoji}</div>
      <div>
        <div class="titre">${r.titre}</div>
        <div class="meta">⏱ ${r.temps} min · ${difficulte(r.difficulte)} · ${r.repas.map(nomRepas).join(', ')}</div>
        ${fav || fait || extra || r.idee_en_plus ? h`<div class="meta">${r.idee_en_plus ? '🆕 ' : ''}${fav ? '❤️ ' : ''}${fait ? '✔ déjà faite ' : ''}${extra || ''}</div>` : ''}
      </div>
    </a>`;
}
