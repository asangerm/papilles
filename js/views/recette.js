import { donnees, nomRepas, emojiRepas, repereDe } from '../data.js';
import { lignesRecette, compteProgramme, fmtQuantite } from '../programme.js';
import { store } from '../store.js';
import { h, rendre, definirTitre, difficulte, toast } from '../ui.js';
import { ajouterRecetteAuxCourses } from './courses.js';
import { badgeIdee } from './composants.js';
import { ouvrirCuisine } from './cuisine.js';
import { JOURS, placerDansSemaine } from './semaine.js';

const MULTS = [1, 2, 4];

/** Exemple concret pour « + 1 lipide au choix ». */
const EXEMPLES_COMPLEMENT = {
  lipides: "par exemple 1 c. à soupe d'huile d'olive dans l'assiette, ou 20 g de parmesan râpé",
};

export function afficher(el, route) {
  const r = donnees.parId.get(route.args[0]);
  if (!r) {
    definirTitre('Recette');
    rendre(el, h`<p class="vide">Cette recette n'existe plus.<br><a href="#/recettes">Voir toutes les recettes</a></p>`);
    return;
  }
  definirTitre(r.titre);

  let repas = r.repas.includes(route.params.get('repas')) ? route.params.get('repas') : r.repas[0];
  let choixJour = false;
  let mult = MULTS.includes(Number(route.params.get('x'))) ? Number(route.params.get('x')) : 1;

  function dessiner() {
    const prog = donnees.progEtendu;
    const lignes = lignesRecette(prog, r, repas);
    const compte = compteProgramme(prog, r, repas);
    const rappels = prog.repas[repas].rappels || [];
    const fav = store.contient('favoris', r.id);
    const fait = store.contient('faits', r.id);
    const kcal = r.kcal_estime?.[repas];
    const frequences = lignes.flatMap((g) => g.items).filter((i) => i.frequence);

    rendre(el, h`
      <div class="recette-tete">
        <div class="grand-emoji" aria-hidden="true">${r.emoji}</div>
        <h2>${r.titre}</h2>
        <div class="recette-meta">
          <span>⏱ ${r.temps} min</span>
          <span>👩‍🍳 ${difficulte(r.difficulte)}</span>
        </div>
        ${kcal ? h`<div class="kcal">environ ${kcal} kcal par personne</div>` : ''}
      </div>

      ${r.repas.length > 1 ? h`
        <p class="petit">Les quantités changent un peu selon le repas :</p>
        <div class="puces" role="group" aria-label="Pour quel repas ?">
          ${r.repas.map((x) => h`<button type="button" class="puce" data-repas="${x}" aria-pressed="${String(x === repas)}">${emojiRepas(x)} ${nomRepas(x)}</button>`)}
        </div>` : h`<p class="petit" style="text-align:center">${emojiRepas(repas)} ${nomRepas(repas)}</p>`}

      ${r.idee_en_plus ? h`<p class="rappels">🆕 Cette recette utilise une <strong>idée en plus</strong>, un aliment qui n'est pas dans ton programme. À valider avec ta diététicienne.</p>` : ''}

      ${frequences.map((i) => h`<p class="rappels">⚠️ <strong>${i.nom}</strong> : ${i.frequence}</p>`)}

      <section class="compte" aria-labelledby="t-compte">
        <h3 id="t-compte">Ce que ça compte dans ton programme</h3>
        <ul>
          ${compte.map(({ cat, n, restant, present }) => {
            if (!present) return cat.obligatoire
              ? h`<li class="manque">${cat.emoji} ${cat.label.toLowerCase()} ✘</li>`
              : h`<li class="petit">${cat.emoji} ${cat.label.toLowerCase()} : facultatif</li>`;
            const nb = cat.nombre > 1 ? `${n} ` : '';
            const label = cat.nombre > 1 && n === 1 ? cat.label.toLowerCase().replace(/s$/, '') : cat.label.toLowerCase();
            return h`<li>${cat.emoji} ${nb}${label} ✔${restant ? h` <span class="badge terre">+ ${restant} au choix</span>` : ''}</li>`;
          })}
        </ul>
      </section>

      <div style="display:flex;align-items:center;justify-content:space-between;gap:1rem;flex-wrap:wrap">
        <h3 style="margin:0">Ingrédients</h3>
        <div class="segmente" role="group" aria-label="Pour combien de personnes ?">
          ${MULTS.map((m) => h`<button type="button" data-mult="${m}" aria-pressed="${String(m === mult)}">${m === 1 ? '1 pers.' : `×${m}`}</button>`)}
        </div>
      </div>
      <ul class="ingredients carte">
        ${lignes.map(({ items }) => items.map((i) => h`
          <li>
            <span class="em" aria-hidden="true">${i.emoji}</span>
            <span>
              <span class="qte">${fmtQuantite(i, mult)}</span> ${i.nom}
              ${repereDe(i, mult) ? h`<span class="repere">${repereDe(i, mult)}</span>` : ''}
              ${i.note ? h`<span class="note">${i.note}</span>` : ''}
              ${i.idee ? badgeIdee() : ''}
            </span>
          </li>`))}
        ${compte.filter((c) => c.present && c.restant).map(({ cat, restant }) => h`
          <li>
            <span class="em" aria-hidden="true">➕</span>
            <span><span class="qte">${restant} ${cat.label.toLowerCase().replace(/s$/, '')} au choix</span> en plus
              <span class="note">${EXEMPLES_COMPLEMENT[cat.id] || 'à choisir dans ton programme'}</span></span>
          </li>`)}
        ${r.aromates_libres?.length ? h`
          <li>
            <span class="em" aria-hidden="true">🌿</span>
            <span><span class="qte">Pour le goût, à volonté :</span> ${r.aromates_libres.join(', ')}
              <span class="note">ça ne compte pas dans ton programme</span></span>
          </li>` : ''}
      </ul>
      <p class="petit">≈ : repère à l'œil, pour cuisiner sans balance.</p>
      ${mult > 1 ? h`<p class="petit">Quantités pour ${mult} personnes : chacun prend une part égale.</p>` : ''}

      ${rappels.length ? h`<div class="rappels">${rappels.map((t) => h`<p>${t}</p>`)}</div>` : ''}

      <button type="button" class="bouton large" id="cuisiner" style="margin-top:1rem">👩‍🍳 Je cuisine ! (mode pas à pas)</button>

      <h3>Étapes</h3>
      <ol class="etapes">${r.etapes.map((e) => h`<li>${e}</li>`)}</ol>

      <div class="astuce-gout"><strong>💡 L'astuce goût</strong>${r.astuce_gout}</div>

      <div class="rangee">
        <button type="button" class="bouton secondaire ${fav ? 'actif' : ''}" id="fav" aria-pressed="${String(fav)}">${fav ? '❤️ Dans mes favoris' : '🤍 Favori'}</button>
        <button type="button" class="bouton secondaire ${fait ? 'actif' : ''}" id="fait" aria-pressed="${String(fait)}">${fait ? '✔ Déjà faite' : '☐ Je l’ai fait'}</button>
      </div>
      <button type="button" class="bouton discret large" id="courses">🛒 Ajouter les ingrédients à ma liste</button>
      <button type="button" class="bouton discret large" id="semaine" aria-expanded="${String(choixJour)}" style="margin-top:.6rem">📅 Ajouter à ma semaine</button>
      ${choixJour ? h`
        <div class="carte">
          <p style="margin-top:0">Quel jour, pour le ${nomRepas(repas).toLowerCase()} ?</p>
          <div class="jours-choix">
            ${JOURS.map((j, k) => {
              const deja = donnees.parId.get(store.get().semaine.jours[k][repas]);
              return h`<button type="button" class="bouton secondaire" data-jour="${k}">${j}${deja && deja.id !== r.id ? h`<span class="petit"> (remplace ${deja.titre})</span>` : deja ? ' ✔' : ''}</button>`;
            })}
          </div>
        </div>` : ''}

      <h3><label for="note">📝 Ma note</label></h3>
      <textarea id="note" class="champ" placeholder="Ex. : un peu plus de citron la prochaine fois…">${store.get().notes[r.id] || ''}</textarea>
      <p class="petit">Ta note reste sur ton téléphone.</p>
    `);

    el.querySelectorAll('[data-repas]').forEach((b) => b.addEventListener('click', () => {
      repas = b.dataset.repas;
      history.replaceState(null, '', `#/recette/${r.id}?repas=${repas}${mult > 1 ? `&x=${mult}` : ''}`);
      dessiner();
    }));
    el.querySelectorAll('[data-mult]').forEach((b) => b.addEventListener('click', () => {
      mult = Number(b.dataset.mult);
      dessiner();
    }));
    el.querySelector('#fav').addEventListener('click', () => {
      toast(store.basculer('favoris', r.id) ? '❤️ Ajoutée à tes favoris' : 'Retirée de tes favoris');
      dessiner();
    });
    el.querySelector('#fait').addEventListener('click', () => {
      toast(store.basculer('faits', r.id) ? '✔ Bravo !' : 'C’est noté');
      dessiner();
    });
    el.querySelector('#courses').addEventListener('click', () => {
      ajouterRecetteAuxCourses(r, repas, mult);
      toast('🛒 Ajouté à ta liste de courses');
    });
    el.querySelector('#semaine').addEventListener('click', () => { choixJour = !choixJour; dessiner(); });
    el.querySelectorAll('[data-jour]').forEach((b) => b.addEventListener('click', () => {
      placerDansSemaine(Number(b.dataset.jour), repas, r.id);
      choixJour = false;
      toast(`📅 Prévu ${JOURS[b.dataset.jour].toLowerCase()} (${nomRepas(repas).toLowerCase()})`);
      dessiner();
    }));
    el.querySelector('#cuisiner').addEventListener('click', () => ouvrirCuisine(r, repas, mult, dessiner));
    el.querySelector('#note').addEventListener('input', (e) => {
      store.modifier((s) => {
        const t = e.target.value;
        if (t.trim()) s.notes[r.id] = t; else delete s.notes[r.id];
      });
    });
  }

  dessiner();
}
