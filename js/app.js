import { chargerDonnees } from './data.js';
import { store } from './store.js';
import { esc } from './ui.js';
import * as idees from './views/idees.js';
import * as recettes from './views/recettes.js';
import * as recette from './views/recette.js';
import * as frigo from './views/frigo.js';
import * as astuces from './views/astuces.js';
import * as favoris from './views/favoris.js';
import * as courses from './views/courses.js';
import * as equivalences from './views/equivalences.js';
import * as semaine from './views/semaine.js';

const ROUTES = { idees, recettes, recette, frigo, astuces, favoris, courses, equivalences, semaine };
const SOUS_PAGES = new Set(['recette', 'courses', 'equivalences']);
const ONGLET_PARENT = { recette: 'recettes', semaine: 'idees' };

const vue = document.getElementById('vue');
const retour = document.getElementById('retour');
const defilements = new Map();
let routeCourante = null;
let nettoyer = null;
let profondeur = 0; // nombre de navigations internes, pour savoir si « Retour » peut reculer

function lireHash() {
  const brut = location.hash.replace(/^#\/?/, '');
  const [chemin, requete = ''] = brut.split('?');
  const [nom, ...reste] = chemin.split('/');
  return { nom: nom || 'idees', args: reste.map(decodeURIComponent), params: new URLSearchParams(requete), cle: brut || 'idees' };
}

function afficher() {
  const route = lireHash();
  const module = ROUTES[route.nom];
  if (!module) { location.replace('#/idees'); return; }

  if (routeCourante) defilements.set(routeCourante.cle, window.scrollY);
  if (nettoyer) { nettoyer(); nettoyer = null; }

  const onglet = ONGLET_PARENT[route.nom] || route.nom;
  document.querySelectorAll('.onglets a').forEach((a) => {
    if (a.dataset.onglet === onglet) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
  retour.hidden = !(SOUS_PAGES.has(route.nom) || (route.nom === 'semaine' && route.args.length));

  try {
    nettoyer = module.afficher(vue, route) || null;
  } catch (e) {
    console.error(e);
    vue.innerHTML = `<p class="vide">Oups, cette page n'a pas pu s'afficher.<br><small>${esc(e.message)}</small></p>`;
  }
  const premiere = !routeCourante;
  routeCourante = route;
  window.scrollTo(0, defilements.get(route.cle) || 0);
  if (!premiere) vue.focus({ preventScroll: true });
}

retour.addEventListener('click', () => {
  if (profondeur > 0) history.back();
  else location.hash = '#/recettes';
});

window.addEventListener('hashchange', () => { profondeur++; afficher(); });

function majPastille() {
  const n = store.get().courses.filter((c) => !c.coche).length;
  const el = document.getElementById('pastille-courses');
  el.hidden = n === 0;
  el.textContent = n;
}
store.ecouter(majPastille);

// ---------- Service worker : hors-ligne + mise à jour ----------
function enregistrerSW() {
  if (!('serviceWorker' in navigator)) return;
  navigator.serviceWorker.register('sw.js').then((reg) => {
    const proposer = (sw) => {
      const bandeau = document.getElementById('maj');
      bandeau.hidden = false;
      document.getElementById('maj-ok').onclick = () => sw.postMessage('activer');
    };
    if (reg.waiting && navigator.serviceWorker.controller) proposer(reg.waiting);
    reg.addEventListener('updatefound', () => {
      const sw = reg.installing;
      sw?.addEventListener('statechange', () => {
        if (sw.state === 'installed' && navigator.serviceWorker.controller) proposer(sw);
      });
    });
    // Vérifie les mises à jour à chaque retour dans l'app.
    document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}); });
  }).catch(() => {});

  let recharge = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (recharge) return;
    recharge = true;
    location.reload();
  });
}

async function demarrer() {
  try {
    await chargerDonnees();
  } catch (e) {
    vue.innerHTML = `<p class="vide">Impossible de charger les recettes.<br>Vérifie ta connexion, puis rouvre l'app.<br><small>${esc(e.message)}</small></p>`;
    return;
  }
  if (!location.hash) history.replaceState(null, '', '#/idees');
  majPastille();
  afficher();
  enregistrerSW();
}

demarrer();
