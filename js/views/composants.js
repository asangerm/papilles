import { h, difficulte } from '../ui.js';
import { nomRepas } from '../data.js';
import { store } from '../store.js';

export function lienRecette(r, repas) {
  const rep = repas && r.repas.includes(repas) ? `?repas=${repas}` : '';
  return `#/recette/${encodeURIComponent(r.id)}${rep}`;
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
        ${fav || fait || extra ? h`<div class="meta">${fav ? '❤️ ' : ''}${fait ? '✔ déjà faite ' : ''}${extra || ''}</div>` : ''}
      </div>
    </a>`;
}
