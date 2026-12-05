import { donnees, repereDe } from '../data.js';
import { lignesRecette, compteProgramme, fmtQuantite } from '../programme.js';
import { store } from '../store.js';
import { h, rendre, toast } from '../ui.js';
import { garderEcranAllume, libererEcran } from '../wakelock.js';
import { dureeDans, fmtDuree, libelleDuree, preparerSon, sonner, creerMinuteur } from '../minuteur.js';

/** Mode cuisine : un écran pour les ingrédients, une étape par écran, puis l'astuce. */
export function ouvrirCuisine(r, repas, mult, apresFin) {
  const zone = document.getElementById('cuisine');
  const declencheur = document.activeElement;
  const prog = donnees.progEtendu;
  const ingredients = lignesRecette(prog, r, repas).flatMap((g) => g.items);
  const complements = compteProgramme(prog, r, repas).filter((c) => c.present && c.restant);

  const ecrans = [
    { titre: 'Prépare tes ingrédients', corps: h`<ul>
      ${ingredients.map((i) => h`<li>${i.emoji} <strong>${fmtQuantite(i, mult)}</strong> ${i.nom}${repereDe(i, mult) ? h`<span class="repere">${repereDe(i, mult)}</span>` : ''}</li>`)}
      ${complements.map((c) => h`<li>➕ <strong>${c.restant} ${c.cat.label.toLowerCase().replace(/s$/, '')} au choix</strong> en plus</li>`)}
      ${r.aromates_libres?.length ? h`<li>🌿 ${r.aromates_libres.join(', ')}</li>` : ''}
    </ul>` },
    ...r.etapes.map((e, i) => ({ titre: `Étape ${i + 1} sur ${r.etapes.length}`, corps: h`${e}`, duree: dureeDans(e) })),
    { titre: 'C’est prêt !', corps: h`<p>Bon appétit ! 😋</p><p style="font-size:.7em;font-weight:500">💡 ${r.astuce_gout}</p>`, fin: true },
  ];
  let i = 0;
  let ecranAllume = false;

  const minuteur = creerMinuteur({
    surTic: (restant) => majMinuteur(restant),
    surFin: () => {
      sonner();
      zone.classList.add('alerte');
      majMinuteur(0, true);
      toast('⏰ Le minuteur a sonné !');
    },
  });

  function majMinuteur(restant, sonne = false) {
    const el = zone.querySelector('#c-minuteur');
    if (!el) return;
    if (!minuteur.actif && !sonne) { el.hidden = true; return; }
    el.hidden = false;
    el.querySelector('.temps').textContent = sonne ? '⏰ C’est l’heure !' : `⏲ ${fmtDuree(restant)}`;
    el.querySelector('#c-pause').hidden = sonne;
    el.querySelector('#c-pause').textContent = minuteur.enPause ? '▶ Reprendre' : '⏸ Pause';
    el.querySelector('#c-stop').textContent = sonne ? 'OK' : '✕ Arrêter';
  }

  function dessiner() {
    const e = ecrans[i];
    rendre(zone, h`
      <div class="cuisine-haut">
        <span class="cuisine-progression" id="c-titre" tabindex="-1">${e.titre}</span>
        <button type="button" class="bouton discret" id="c-fermer">✕ Quitter</button>
      </div>
      <div class="cuisine-barre" aria-hidden="true"><div style="width:${Math.round((i / (ecrans.length - 1)) * 100)}%"></div></div>
      <p class="cuisine-ecran petit" id="c-ecran" ${ecranAllume ? '' : 'hidden'}>🔆 L'écran reste allumé</p>
      <div class="cuisine-minuteur" id="c-minuteur" role="timer" aria-live="off" hidden>
        <span class="temps"></span>
        <button type="button" class="bouton discret" id="c-pause">⏸ Pause</button>
        <button type="button" class="bouton discret" id="c-stop">✕ Arrêter</button>
      </div>
      <div class="cuisine-texte" aria-live="polite">${e.corps}</div>
      ${e.duree ? h`<button type="button" class="bouton secondaire large" id="c-lancer" style="margin-bottom:12px">⏲ Lancer un minuteur de ${libelleDuree(e.duree)}</button>` : ''}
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
    zone.querySelector('#c-lancer')?.addEventListener('click', () => {
      preparerSon();
      zone.classList.remove('alerte');
      minuteur.demarrer(e.duree);
      toast(`⏲ Minuteur lancé : ${libelleDuree(e.duree)}`);
    });
    zone.querySelector('#c-pause').onclick = () => {
      if (minuteur.enPause) minuteur.reprendre(); else minuteur.pause();
      majMinuteur(minuteur.restant);
    };
    zone.querySelector('#c-stop').onclick = () => {
      minuteur.arreter();
      zone.classList.remove('alerte');
      majMinuteur(0);
    };
    zone.querySelector('#c-fin')?.addEventListener('click', () => {
      if (!store.contient('faits', r.id)) store.basculer('faits', r.id);
      fermer();
      toast('✔ Recette notée comme faite. Bravo !');
      apresFin?.();
    });
    if (minuteur.actif) majMinuteur(minuteur.restant);
  }

  function aller(d) {
    const avant = i;
    i = Math.max(0, Math.min(ecrans.length - 1, i + d));
    if (i !== avant) {
      dessiner();
      zone.querySelector('#c-titre').focus();
    }
  }

  // Balayage gauche/droite et flèches du clavier
  let x0 = null;
  const debut = (e) => { x0 = e.touches[0].clientX; };
  const finTouche = (e) => {
    if (x0 == null) return;
    const dx = e.changedTouches[0].clientX - x0;
    if (Math.abs(dx) > 60) aller(dx < 0 ? 1 : -1);
    x0 = null;
  };
  const clavier = (e) => {
    if (e.key === 'ArrowRight') aller(1);
    else if (e.key === 'ArrowLeft') aller(-1);
    else if (e.key === 'Escape') fermer();
  };

  function fermer() {
    minuteur.arreter();
    zone.hidden = true;
    zone.innerHTML = '';
    zone.classList.remove('alerte');
    zone.removeEventListener('touchstart', debut);
    zone.removeEventListener('touchend', finTouche);
    document.removeEventListener('keydown', clavier);
    document.body.style.overflow = '';
    for (const id of ['vue', 'onglets', 'entete']) document.getElementById(id).inert = false;
    libererEcran();
    declencheur?.focus?.();
  }

  zone.setAttribute('role', 'dialog');
  zone.setAttribute('aria-modal', 'true');
  zone.setAttribute('aria-label', `Mode cuisine : ${r.titre}`);
  zone.addEventListener('touchstart', debut, { passive: true });
  zone.addEventListener('touchend', finTouche);
  document.addEventListener('keydown', clavier);
  document.body.style.overflow = 'hidden';
  for (const id of ['vue', 'onglets', 'entete']) document.getElementById(id).inert = true;
  zone.hidden = false;
  garderEcranAllume((actif) => {
    ecranAllume = actif;
    const el = zone.querySelector('#c-ecran');
    if (el) el.hidden = !actif;
  });
  dessiner();
  zone.querySelector('#c-fermer').focus();
}
