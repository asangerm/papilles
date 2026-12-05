import { donnees } from '../data.js';
import { h, rendre, definirTitre } from '../ui.js';
import { lienRecette } from './composants.js';

let theme = null;

export function afficher(el) {
  definirTitre('Astuces goût');

  function dessiner() {
    const themes = Object.entries(donnees.themes).filter(([id]) => donnees.astuces.some((a) => a.theme === id));
    const liste = donnees.astuces.filter((a) => !theme || a.theme === theme);
    rendre(el, h`
      <p class="intro">Des petits trucs pour que ce soit bon, sans sortir de ton programme.</p>
      <div class="puces" role="group" aria-label="Thèmes">
        <button type="button" class="puce" data-theme="" aria-pressed="${String(!theme)}">Tout</button>
        ${themes.map(([id, t]) => h`<button type="button" class="puce" data-theme="${id}" aria-pressed="${String(theme === id)}">${t.emoji} ${t.nom}</button>`)}
      </div>
      ${liste.map((a) => h`
        <article class="carte">
          <h3 style="margin-top:0">${a.emoji} ${a.titre}</h3>
          <p>${a.texte}</p>
          ${a.recettes?.length ? h`<p class="petit">À essayer dans :
            ${a.recettes.map((id) => donnees.parId.get(id)).filter(Boolean)
              .map((r, i) => h`${i ? ', ' : ''}<a href="${lienRecette(r)}">${r.titre}</a>`)}</p>` : ''}
        </article>`)}
    `);
    el.querySelectorAll('[data-theme]').forEach((b) => b.addEventListener('click', () => {
      theme = b.dataset.theme || null;
      dessiner();
    }));
  }
  dessiner();
}
