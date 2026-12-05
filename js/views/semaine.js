import { donnees, ORDRE_REPAS, nomRepas, emojiRepas, recettesVisibles } from '../data.js';
import { store } from '../store.js';
import { h, rendre, definirTitre, toast, hasard, normaliser } from '../ui.js';
import { lienRecette } from './composants.js';
import { remplirCoursesDepuisSemaine } from './courses.js';

export const JOURS = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];
const MULTS = [1, 2, 4];

/** Index (0 = lundi) du jour d'aujourd'hui. */
const aujourdhui = () => (new Date().getDay() + 6) % 7;

/** Onglets « Aujourd'hui / Ma semaine » en haut de l'onglet Idées. */
export function choixVueIdees(actif) {
  return h`
    <nav class="bascule" aria-label="Idées">
      <a href="#/idees" aria-current="${actif === 'jour' ? 'page' : 'false'}">💡 Aujourd'hui</a>
      <a href="#/semaine" aria-current="${actif === 'semaine' ? 'page' : 'false'}">📅 Ma semaine</a>
    </nav>`;
}

/** Place une recette dans la semaine. */
export function placerDansSemaine(jour, repas, id) {
  store.modifier((s) => { s.semaine.jours[jour][repas] = id; });
}

/** Tire une recette pour ce repas en évitant celles déjà prévues dans la semaine. */
function tirer(repas, jours, sauf) {
  const prises = new Set(jours.map((j) => j[repas]).filter(Boolean));
  const candidates = recettesVisibles().filter((r) => r.repas.includes(repas));
  const neuves = candidates.filter((r) => !prises.has(r.id) && r.id !== sauf);
  return (neuves.length ? hasard(neuves) : hasard(candidates))?.id ?? null;
}

const nbPlats = (sem) => sem.jours.reduce((n, j) => n + sem.repas.filter((r) => j[r]).length, 0);

let depuisSemaine = false; // le choix d'une recette a été ouvert depuis la semaine : « retour » au lieu d'une nouvelle page

export function afficher(el, route) {
  if (route.args[0] === 'choisir') return afficherChoix(el, Number(route.args[1]), route.args[2]);
  definirTitre('Ma semaine');
  let confirmerCourses = false;

  function dessiner() {
    const sem = store.get().semaine;
    const n = nbPlats(sem);
    const nbCourses = store.get().courses.length;
    const auj = aujourdhui();

    rendre(el, h`
      ${choixVueIdees('semaine')}
      <p class="intro">Choisis tes plats de la semaine, puis fais ta liste de courses en un seul geste.</p>

      <h2 class="sous-titre">Repas à prévoir</h2>
      <div class="puces enroule" role="group" aria-label="Repas à prévoir">
        ${ORDRE_REPAS.map((r) => h`<button type="button" class="puce" data-montrer="${r}" aria-pressed="${String(sem.repas.includes(r))}">${emojiRepas(r)} ${nomRepas(r)}</button>`)}
      </div>

      <div class="ligne-mult">
        <h2 class="sous-titre" id="t-mult">Pour combien ?</h2>
        <div class="segmente" role="group" aria-labelledby="t-mult">
          ${MULTS.map((m) => h`<button type="button" data-mult="${m}" aria-pressed="${String(m === sem.mult)}">${m === 1 ? '1 pers.' : `×${m}`}</button>`)}
        </div>
      </div>

      <button type="button" class="bouton secondaire large" id="hasard">🎲 Compléter les cases vides au hasard</button>

      ${JOURS.map((nom, j) => h`
        <section class="carte jour-semaine" aria-labelledby="t-jour-${j}">
          <h2 id="t-jour-${j}">${nom} ${j === auj ? h`<span class="badge">aujourd'hui</span>` : ''}</h2>
          ${sem.repas.length ? '' : h`<p class="petit">Choisis au moins un repas à prévoir.</p>`}
          ${ORDRE_REPAS.filter((r) => sem.repas.includes(r)).map((repas) => {
            const r = donnees.parId.get(sem.jours[j][repas]);
            return h`
              <div class="case-repas">
                <span class="case-nom">${emojiRepas(repas)} ${nomRepas(repas)}</span>
                ${r ? h`
                  <div class="case-plat">
                    <a href="${lienRecette(r, repas)}${sem.mult > 1 ? `&x=${sem.mult}` : ''}"><span aria-hidden="true">${r.emoji}</span> ${r.titre}</a>
                    <button type="button" class="icone-bouton" data-tirer="${j}:${repas}" aria-label="Autre idée pour ${nom} (${nomRepas(repas)})">🔀</button>
                    <button type="button" class="icone-bouton" data-retirer="${j}:${repas}" aria-label="Retirer le plat de ${nom} (${nomRepas(repas)})">✕</button>
                  </div>` : h`
                  <a class="bouton discret case-vide" href="#/semaine/choisir/${j}/${repas}" data-choisir>＋ Choisir un plat</a>`}
              </div>`;
          })}
        </section>`)}

      ${confirmerCourses ? h`
        <section class="carte confirmer" aria-labelledby="t-confirmer">
          <h2 id="t-confirmer" style="margin-top:0">Ta liste contient déjà ${nbCourses} article${nbCourses > 1 ? 's' : ''}.</h2>
          <div class="rangee">
            <button type="button" class="bouton" data-courses="remplacer">Remplacer ma liste</button>
            <button type="button" class="bouton secondaire" data-courses="ajouter">Ajouter à ma liste</button>
          </div>
          <button type="button" class="bouton discret large" id="annuler-courses">Annuler</button>
        </section>` : h`
        <button type="button" class="bouton large" id="courses-semaine" ${n ? '' : 'disabled'}>🛒 Faire ma liste de courses${n ? ` (${n} plat${n > 1 ? 's' : ''})` : ''}</button>`}
      ${n ? h`<button type="button" class="bouton discret large" id="vider-semaine" style="margin-top:.6rem">🗑 Vider la semaine</button>` : ''}
    `);

    el.querySelectorAll('[data-montrer]').forEach((b) => b.addEventListener('click', () => {
      store.modifier((s) => {
        const r = b.dataset.montrer;
        s.semaine.repas = s.semaine.repas.includes(r)
          ? s.semaine.repas.filter((x) => x !== r)
          : ORDRE_REPAS.filter((x) => x === r || s.semaine.repas.includes(x));
      });
      dessiner();
    }));
    el.querySelectorAll('[data-mult]').forEach((b) => b.addEventListener('click', () => {
      store.modifier((s) => { s.semaine.mult = Number(b.dataset.mult); });
      dessiner();
    }));
    el.querySelectorAll('[data-choisir]').forEach((a) => a.addEventListener('click', () => { depuisSemaine = true; }));
    el.querySelector('#hasard').addEventListener('click', () => {
      let n = 0;
      store.modifier((s) => {
        for (const jour of s.semaine.jours) {
          for (const repas of s.semaine.repas) {
            if (jour[repas]) continue;
            jour[repas] = tirer(repas, s.semaine.jours);
            n++;
          }
        }
      });
      toast(n ? `🎲 ${n} plat${n > 1 ? 's' : ''} ajouté${n > 1 ? 's' : ''}` : 'Ta semaine est déjà complète');
      dessiner();
    });
    el.querySelectorAll('[data-tirer]').forEach((b) => b.addEventListener('click', () => {
      const [j, repas] = b.dataset.tirer.split(':');
      store.modifier((s) => { s.semaine.jours[j][repas] = tirer(repas, s.semaine.jours, s.semaine.jours[j][repas]); });
      dessiner();
    }));
    el.querySelectorAll('[data-retirer]').forEach((b) => b.addEventListener('click', () => {
      const [j, repas] = b.dataset.retirer.split(':');
      store.modifier((s) => { delete s.semaine.jours[j][repas]; });
      dessiner();
      el.querySelector(`a[href="#/semaine/choisir/${j}/${repas}"]`)?.focus();
    }));

    const faireCourses = (mode) => {
      const nb = remplirCoursesDepuisSemaine(mode);
      toast(`🛒 Liste prête : ${nb} plat${nb > 1 ? 's' : ''}`);
      location.hash = '#/courses';
    };
    el.querySelector('#courses-semaine')?.addEventListener('click', () => {
      if (store.get().courses.length) { confirmerCourses = true; dessiner(); el.querySelector('[data-courses]')?.focus(); }
      else faireCourses('ajouter');
    });
    el.querySelectorAll('[data-courses]').forEach((b) => b.addEventListener('click', () => faireCourses(b.dataset.courses)));
    el.querySelector('#annuler-courses')?.addEventListener('click', () => { confirmerCourses = false; dessiner(); });
    el.querySelector('#vider-semaine')?.addEventListener('click', () => {
      if (!confirm('Vider tous les plats de la semaine ?')) return;
      store.modifier((s) => { s.semaine.jours = JOURS.map(() => ({})); });
      toast('Semaine vidée');
      dessiner();
    });
  }

  dessiner();
}

/** Choix d'une recette pour une case de la semaine. */
function afficherChoix(el, jour, repas) {
  if (!JOURS[jour] || !ORDRE_REPAS.includes(repas)) { location.replace('#/semaine'); return; }
  definirTitre(`${JOURS[jour]} · ${nomRepas(repas)}`);
  let recherche = '';
  let favorisSeuls = false;

  const revenir = () => {
    if (depuisSemaine) { depuisSemaine = false; history.back(); } else location.replace('#/semaine');
  };

  rendre(el, h`
    <p class="intro">Quel plat pour ${JOURS[jour].toLowerCase()} (${emojiRepas(repas)} ${nomRepas(repas).toLowerCase()}) ?</p>
    <label for="cherche-plat" class="sr-only">Chercher une recette</label>
    <input id="cherche-plat" class="champ" type="search" placeholder="🔍 Chercher (poulet, courgette…)" autocomplete="off" enterkeyhint="search">
    <div class="puces" style="margin-top:.6rem">
      <button type="button" class="puce" id="fav-seuls" aria-pressed="false">❤️ Mes favoris</button>
      <button type="button" class="puce" id="au-hasard">🎲 Au hasard</button>
    </div>
    <div id="choix-liste"></div>
  `);
  const liste = el.querySelector('#choix-liste');

  const candidates = () => {
    const { favoris } = store.get();
    const mots = normaliser(recherche).split(/\s+/).filter(Boolean);
    return recettesVisibles()
      .filter((r) => r.repas.includes(repas))
      .filter((r) => !favorisSeuls || favoris.includes(r.id))
      .filter((r) => mots.every((m) => normaliser(`${r.titre} ${r.tags?.join(' ')} ${r.cuisine || ''}`).includes(m)))
      .sort((a, b) => (favoris.includes(b.id) - favoris.includes(a.id)) || a.titre.localeCompare(b.titre, 'fr'));
  };

  const choisir = (id) => {
    placerDansSemaine(jour, repas, id);
    toast(`📅 ${JOURS[jour]} : c'est noté`);
    revenir();
  };

  function dessinerListe() {
    const rs = candidates();
    const { favoris } = store.get();
    rendre(liste, h`
      ${rs.length ? '' : h`<p class="vide">Aucune recette ne correspond.</p>`}
      ${rs.map((r) => h`
        <button type="button" class="carte-recette choix-plat" data-id="${r.id}">
          <span class="vignette" aria-hidden="true">${r.emoji}</span>
          <span>
            <span class="titre">${r.titre}</span>
            <span class="meta">⏱ ${r.temps} min${favoris.includes(r.id) ? ' · ❤️' : ''}</span>
          </span>
        </button>`)}
    `);
    liste.querySelectorAll('[data-id]').forEach((b) => b.addEventListener('click', () => choisir(b.dataset.id)));
  }

  el.querySelector('#cherche-plat').addEventListener('input', (e) => { recherche = e.target.value; dessinerListe(); });
  el.querySelector('#fav-seuls').addEventListener('click', (e) => {
    favorisSeuls = !favorisSeuls;
    e.currentTarget.setAttribute('aria-pressed', String(favorisSeuls));
    dessinerListe();
  });
  el.querySelector('#au-hasard').addEventListener('click', () => {
    const id = tirer(repas, store.get().semaine.jours);
    if (id) choisir(id);
  });
  dessinerListe();
}
