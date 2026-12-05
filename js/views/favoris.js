import { donnees } from '../data.js';
import { store } from '../store.js';
import { h, rendre, definirTitre } from '../ui.js';
import { carteRecette } from './composants.js';

let onglet = 'favoris';

export function afficher(el) {
  definirTitre('Mes favoris');

  function dessiner() {
    const s = store.get();
    const ids = onglet === 'favoris' ? s.favoris : onglet === 'faits' ? s.faits : Object.keys(s.notes);
    const liste = ids.map((id) => donnees.parId.get(id)).filter(Boolean);
    const vides = {
      favoris: 'Touche 🤍 sur une recette pour la retrouver ici.',
      faits: 'Quand tu as cuisiné une recette, touche « Je l’ai fait » : elle apparaîtra ici.',
      notes: 'Tes notes personnelles sur les recettes apparaîtront ici.',
    };
    rendre(el, h`
      <div class="puces" role="group" aria-label="Afficher">
        <button type="button" class="puce" data-onglet="favoris" aria-pressed="${String(onglet === 'favoris')}">❤️ Favoris (${s.favoris.length})</button>
        <button type="button" class="puce" data-onglet="faits" aria-pressed="${String(onglet === 'faits')}">✔ Déjà faites (${s.faits.length})</button>
        <button type="button" class="puce" data-onglet="notes" aria-pressed="${String(onglet === 'notes')}">📝 Mes notes (${Object.keys(s.notes).length})</button>
      </div>
      ${liste.length
        ? liste.map((r) => carteRecette(r, { extra: onglet === 'notes' ? `📝 « ${s.notes[r.id].slice(0, 60)}${s.notes[r.id].length > 60 ? '…' : ''} »` : '' }))
        : h`<p class="vide">${vides[onglet]}</p>`}
    `);
    el.querySelectorAll('[data-onglet]').forEach((b) => b.addEventListener('click', () => {
      onglet = b.dataset.onglet;
      dessiner();
    }));
  }
  dessiner();
}
