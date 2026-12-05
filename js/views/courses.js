import { donnees } from '../data.js';
import { lignesRecette, fmtQuantite } from '../programme.js';
import { store } from '../store.js';
import { h, rendre, definirTitre, toast, normaliser } from '../ui.js';

/** Ajoute (en les additionnant) les ingrédients d'une recette à la liste. */
export function ajouterRecetteAuxCourses(r, repas, mult) {
  const items = lignesRecette(donnees.progEtendu, r, repas).flatMap((g) => g.items);
  store.modifier((s) => {
    const ajouter = (nouvel) => {
      const ex = s.courses.find((c) => c.cle === nouvel.cle);
      if (!ex) { s.courses.push({ ...nouvel, coche: false, sources: [r.titre] }); return; }
      if (nouvel.g != null) ex.g = (ex.g || 0) + nouvel.g;
      if (nouvel.pieces != null && ex.piece?.[0] === nouvel.piece?.[0]) ex.pieces = (ex.pieces || 0) + nouvel.pieces;
      ex.coche = false;
      if (!ex.sources.includes(r.titre)) ex.sources.push(r.titre);
    };
    for (const i of items) {
      ajouter({
        cle: i.aliment, nom: i.nom, emoji: i.emoji,
        g: i.g != null ? (i.gMax ?? i.g) * mult : null,
        pieces: i.pieces != null ? i.pieces * mult : null,
        piece: i.piece,
      });
    }
    for (const a of r.aromates_libres || []) {
      ajouter({ cle: `aro:${normaliser(a)}`, nom: a, emoji: '🌿', g: null, pieces: null, piece: null });
    }
  });
}

export function afficher(el) {
  definirTitre('Liste de courses');

  function dessiner() {
    const liste = store.get().courses;
    const aAcheter = liste.filter((c) => !c.coche);
    const panier = liste.filter((c) => c.coche);

    const ligne = (c) => h`
      <li class="course ${c.coche ? 'coche' : ''}">
        <label>
          <input type="checkbox" data-cle="${c.cle}" ${c.coche ? 'checked' : ''}>
          <span class="texte">${c.emoji || '•'} ${fmtQuantite({ g: c.g, gMax: null, pieces: c.pieces, piece: c.piece })} ${c.nom}
            ${c.sources?.length ? h`<span class="sources">${c.sources.join(' · ')}</span>` : ''}</span>
        </label>
      </li>`;

    rendre(el, h`
      <form id="ajout" class="rangee" style="flex-wrap:nowrap">
        <label for="nouvel" class="petit" hidden>Ajouter un article</label>
        <input id="nouvel" class="champ" placeholder="Ajouter un article…" autocomplete="off" enterkeyhint="done">
        <button class="bouton" type="submit" aria-label="Ajouter">＋</button>
      </form>

      ${liste.length === 0 ? h`
        <p class="vide">Ta liste est vide.<br>Ouvre une recette et touche « 🛒 Ajouter les ingrédients à ma liste ».</p>` : ''}

      ${aAcheter.length ? h`<h2>À acheter (${aAcheter.length})</h2><ul class="liste carte">${aAcheter.map(ligne)}</ul>` : ''}
      ${panier.length ? h`<h2>Dans le panier ✔</h2><ul class="liste carte">${panier.map(ligne)}</ul>` : ''}

      ${liste.length ? h`
        <div class="rangee">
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
    el.querySelector('#ajout').addEventListener('submit', (e) => {
      e.preventDefault();
      const champ = el.querySelector('#nouvel');
      const nom = champ.value.trim();
      if (!nom) return;
      store.modifier((s) => {
        s.courses.push({ cle: `libre:${Date.now()}`, nom, emoji: '•', g: null, pieces: null, piece: null, coche: false, sources: [] });
      });
      dessiner();
      el.querySelector('#nouvel').focus();
    });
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
