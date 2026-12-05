import { donnees, ORDRE_REPAS, nomRepas, emojiRepas, alimentsDe, progActif, recettesVisibles, repereDe } from '../data.js';
import { lignesRecette, fmtQuantite } from '../programme.js';
import { h, rendre, definirTitre, hasard } from '../ui.js';
import { carteRecette, badgeIdee } from './composants.js';

const coches = new Set();
let repasAssemblage = new Date().getHours() < 15 ? 'dejeuner' : 'diner';

const GROUPES = [
  { titre: '🥩 Protéines', cats: ['proteine'] },
  { titre: '🍝 Féculents', cats: ['feculent'] },
  { titre: '🥦 Légumes', familles: ['legume'] },
  { titre: '🍎 Fruits', familles: ['fruit'], plus: ['compote'] },
  { titre: '🥛 Laitages', cats: ['laitage'] },
  { titre: '🧀 Fromages et matières grasses', cats: ['lipides'] },
  { titre: '🍋 Condiments', cats: ['condiment'] },
  { titre: '🌰 Fruits secs', cats: ['oleagineux'] },
];

/** Remplace un aliment générique (viande-blanche) par ses membres (poulet, dinde). */
function deplier(id) {
  const membres = Object.entries(progActif().aliments).filter(([, a]) => a.famille === id).map(([k]) => k);
  return membres.length ? membres : [id];
}

function construireGroupes() {
  const prog = progActif();
  const vus = new Set(['legume', 'fruit', 'soupe-legumes']);
  return GROUPES.map((g) => {
    let ids = [];
    if (g.cats) {
      for (const repas of ORDRE_REPAS) {
        for (const cat of prog.repas[repas].categories) {
          if (g.cats.includes(cat.id)) ids.push(...cat.options.flatMap((o) => deplier(o.aliment)));
        }
      }
    }
    if (g.familles) ids.push(...g.familles.flatMap(deplier));
    if (g.plus) ids.push(...g.plus);
    ids = ids.filter((id) => !vus.has(id) && vus.add(id));
    return { ...g, ids };
  }).filter((g) => g.ids.length);
}

/** L'aliment coché correspond-il à cet aliment de recette ? (poulet ↔ viande-blanche) */
function correspond(coche, idRecette) {
  const al = progActif().aliments;
  return coche === idRecette || al[idRecette]?.famille === coche || al[coche]?.famille === idRecette;
}

function chercherRecettes() {
  const liste = [...coches];
  return recettesVisibles()
    .map((r) => {
      const al = alimentsDe(r);
      const n = liste.filter((c) => al.some((a) => correspond(c, a))).length;
      return { r, n };
    })
    .filter((x) => x.n > 0)
    .sort((a, b) => b.n - a.n || a.r.temps - b.r.temps);
}

/** Compose un repas conforme en partant de ce qui est coché, et complète avec le programme. */
function assembler(repas) {
  const prog = progActif();
  const composants = {};
  const utilises = new Set();
  for (const cat of prog.repas[repas].categories) {
    const options = cat.options.filter((o) => !o.a_confirmer);
    const choisis = [];
    for (const c of coches) {
      if (options.some((o) => correspond(c, o.aliment)) && !utilises.has(c)) choisis.push(c);
    }
    const max = cat.nombre ?? 2;
    const pris = choisis.slice(0, max);
    pris.forEach((c) => utilises.add(c));
    // Complète avec le programme : 1 portion pour chaque catégorie obligatoire, tous les lipides prévus.
    const voulu = cat.id === 'lipides' ? cat.nombre : (cat.obligatoire ? 1 : 0);
    const simples = options.filter((o) => !o.frequence && !pris.some((p) => correspond(p, o.aliment)));
    while (pris.length < voulu && simples.length) {
      const o = simples.splice(Math.floor(Math.random() * simples.length), 1)[0];
      pris.push(hasard(deplier(o.aliment)));
    }
    if (pris.length) composants[cat.id] = pris;
  }
  const inutilises = [...coches].filter((c) => !utilises.has(c));
  return { composants, inutilises };
}

export function afficher(el) {
  definirTitre('Mon frigo');
  const groupes = construireGroupes();
  const al = progActif().aliments;

  function dessinerResultats() {
    const zone = el.querySelector('#resultats');
    if (!coches.size) {
      rendre(zone, h`<p class="vide">Coche 2 ou 3 ingrédients que tu as sous la main 👆</p>`);
      return;
    }
    const trouvees = chercherRecettes();
    const completes = trouvees.filter((x) => x.n === coches.size);
    const partielles = trouvees.filter((x) => x.n < coches.size);

    const { composants, inutilises } = assembler(repasAssemblage);
    const pseudo = { composants };
    const lignes = lignesRecette(progActif(), pseudo, repasAssemblage).flatMap((g) => g.items);
    const astuces = donnees.astuces.filter((a) => a.theme !== 'patisserie');
    const astuce = hasard(astuces.length ? astuces : donnees.astuces);

    rendre(zone, h`
      ${completes.length ? h`
        <h2>Recettes avec tout ça</h2>
        ${completes.map(({ r }) => carteRecette(r))}` : ''}

      ${partielles.length ? h`
        <h2>${completes.length ? 'Et aussi' : 'Recettes qui en utilisent une partie'}</h2>
        ${partielles.map(({ r, n }) => carteRecette(r, { extra: h`<span class="badge">${n} sur ${coches.size}</span>` }))}` : ''}

      <h2>🧩 Mon assiette maison</h2>
      <p class="intro">${completes.length ? 'Envie d’improviser ?' : 'Pas de recette avec tout ça ?'} Voici un repas qui respecte ton programme :</p>
      <div class="puces" role="group" aria-label="Pour quel repas ?">
        ${ORDRE_REPAS.map((r) => h`<button type="button" class="puce" data-assemblage="${r}" aria-pressed="${String(r === repasAssemblage)}">${emojiRepas(r)} ${nomRepas(r)}</button>`)}
      </div>
      <ul class="ingredients carte">
        ${lignes.map((i) => h`
          <li><span class="em" aria-hidden="true">${i.emoji}</span>
            <span><span class="qte">${fmtQuantite(i, 1)}</span> ${i.nom}
              ${repereDe(i) ? h`<span class="repere">${repereDe(i)}</span>` : ''}
              ${coches.has(i.aliment) ? h` <span class="badge">de ton frigo</span>` : ''}
              ${i.frequence ? h`<span class="frequence">⚠️ ${i.frequence}</span>` : ''}
              ${i.idee ? badgeIdee() : ''}
            </span></li>`)}
        <li><span class="em" aria-hidden="true">🌿</span><span><span class="qte">À volonté :</span> herbes, ail, oignon, citron, poivre…</span></li>
      </ul>
      ${inutilises.length ? h`<p class="petit">Pas prévu dans ton programme au ${nomRepas(repasAssemblage).toLowerCase()} : ${inutilises.map((c) => al[c]?.nom).join(', ')}.</p>` : ''}
      ${astuce ? h`<div class="astuce-gout"><strong>💡 ${astuce.emoji} ${astuce.titre}</strong>${astuce.texte}</div>` : ''}
      <button type="button" class="bouton secondaire large" id="autre">🔀 Une autre assiette</button>
    `);

    zone.querySelectorAll('[data-assemblage]').forEach((b) => b.addEventListener('click', () => {
      repasAssemblage = b.dataset.assemblage;
      dessinerResultats();
    }));
    zone.querySelector('#autre').addEventListener('click', dessinerResultats);
  }

  rendre(el, h`
    <p class="intro">Qu'est-ce que tu as dans ton frigo ou tes placards ?</p>
    ${groupes.map((g, i) => h`
      <details class="carte" ${i < 3 || g.ids.some((id) => coches.has(id)) ? 'open' : ''}>
        <summary><strong>${g.titre}</strong></summary>
        <div class="grille-cases" style="margin-top:.75rem">
          ${g.ids.map((id) => h`<button type="button" class="case" data-aliment="${id}" aria-pressed="${String(coches.has(id))}">${al[id].emoji} ${al[id].nom}</button>`)}
        </div>
      </details>`)}
    <div class="rangee"><button type="button" class="bouton discret" id="effacer" ${coches.size ? '' : 'hidden'}>✕ Tout décocher</button></div>
    <div id="resultats"></div>
  `);

  const effacer = el.querySelector('#effacer');
  el.querySelectorAll('[data-aliment]').forEach((b) => b.addEventListener('click', () => {
    const id = b.dataset.aliment;
    if (coches.has(id)) coches.delete(id); else coches.add(id);
    b.setAttribute('aria-pressed', String(coches.has(id)));
    effacer.hidden = !coches.size;
    dessinerResultats();
  }));
  effacer.addEventListener('click', () => {
    coches.clear();
    el.querySelectorAll('[data-aliment]').forEach((b) => b.setAttribute('aria-pressed', 'false'));
    effacer.hidden = true;
    dessinerResultats();
  });

  dessinerResultats();
}
