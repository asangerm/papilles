import { donnees } from '../data.js';
import { lignesRecette, fmtQuantite } from '../programme.js';
import { store } from '../store.js';
import { h, rendre, toast } from '../ui.js';
import { garderEcranAllume, libererEcran } from '../wakelock.js';

/** Mode cuisine : un écran pour les ingrédients, puis une étape par écran, puis l'astuce. */
export function ouvrirCuisine(r, repas, mult, apresFin) {
  const zone = document.getElementById('cuisine');
  const ingredients = lignesRecette(donnees.progEtendu, r, repas).flatMap((g) => g.items);

  const ecrans = [
    { titre: 'Prépare tes ingrédients', corps: h`<ul>
      ${ingredients.map((i) => h`<li>${i.emoji} <strong>${fmtQuantite(i, mult)}</strong> ${i.nom}</li>`)}
      ${r.aromates_libres?.length ? h`<li>🌿 ${r.aromates_libres.join(', ')}</li>` : ''}
    </ul>` },
    ...r.etapes.map((e, i) => ({ titre: `Étape ${i + 1} sur ${r.etapes.length}`, corps: h`${e}` })),
    { titre: 'C’est prêt !', corps: h`<p>Bon appétit ! 😋</p><p style="font-size:.7em;font-weight:500">💡 ${r.astuce_gout}</p>`, fin: true },
  ];
  let i = 0;

  function dessiner() {
    const e = ecrans[i];
    rendre(zone, h`
      <div class="cuisine-haut">
        <span class="cuisine-progression">${e.titre}</span>
        <button type="button" class="bouton discret" id="c-fermer" aria-label="Quitter le mode cuisine">✕ Quitter</button>
      </div>
      <div class="cuisine-barre" aria-hidden="true"><div style="width:${Math.round((i / (ecrans.length - 1)) * 100)}%"></div></div>
      <div class="cuisine-texte" aria-live="polite">${e.corps}</div>
      <div class="cuisine-nav">
        <button type="button" class="bouton secondaire" id="c-prec" ${i === 0 ? 'disabled' : ''}>‹ Retour</button>
        ${e.fin
          ? h`<button type="button" class="bouton" id="c-fin">✔ J'ai fini</button>`
          : h`<button type="button" class="bouton" id="c-suiv">Suivant ›</button>`}
      </div>
    `);
    zone.querySelector('#c-fermer').onclick = fermer;
    zone.querySelector('#c-prec').onclick = () => aller(-1);
    zone.querySelector('#c-suiv')?.addEventListener('click', () => aller(1));
    zone.querySelector('#c-fin')?.addEventListener('click', () => {
      if (!store.contient('faits', r.id)) store.basculer('faits', r.id);
      fermer();
      toast('✔ Recette notée comme faite. Bravo !');
      apresFin?.();
    });
  }

  function aller(d) {
    i = Math.max(0, Math.min(ecrans.length - 1, i + d));
    dessiner();
  }

  // Balayage gauche/droite
  let x0 = null;
  const debut = (e) => { x0 = e.touches[0].clientX; };
  const finTouche = (e) => {
    if (x0 == null) return;
    const dx = e.changedTouches[0].clientX - x0;
    if (Math.abs(dx) > 60) aller(dx < 0 ? 1 : -1);
    x0 = null;
  };

  function fermer() {
    zone.hidden = true;
    zone.innerHTML = '';
    zone.removeEventListener('touchstart', debut);
    zone.removeEventListener('touchend', finTouche);
    document.body.style.overflow = '';
    libererEcran();
  }

  zone.addEventListener('touchstart', debut, { passive: true });
  zone.addEventListener('touchend', finTouche);
  document.body.style.overflow = 'hidden';
  zone.hidden = false;
  garderEcranAllume();
  dessiner();
}
