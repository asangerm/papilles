// Petits outils d'affichage.

const ECHAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ECHAP[c]);

/** Gabarit HTML qui échappe les valeurs ; utilise raw() pour du HTML déjà sûr. */
export function html(chaines, ...valeurs) {
  return chaines.reduce((acc, ch, i) => {
    if (i === 0) return ch;
    const v = valeurs[i - 1];
    return acc + versHtml(v) + ch;
  }, '');
}
const BRUT = Symbol('brut');
export const raw = (s) => ({ [BRUT]: true, s: String(s) });
function versHtml(v) {
  if (v == null || v === false) return '';
  if (Array.isArray(v)) return v.map(versHtml).join(''); // tableaux imbriqués compris
  if (v[BRUT]) return v.s;
  return esc(v);
}
// Les fragments produits par html`` sont déjà sûrs : on les marque comme bruts lors de l'imbrication.
export const h = (...a) => raw(html(...a));

export function definirTitre(t) {
  document.getElementById('titre').textContent = t;
  document.title = t === 'Papilles' ? 'Papilles' : `${t} · Papilles`;
}

/** Sélecteur qui permet de retrouver un élément après un nouveau rendu (id ou premier attribut data-*). */
function selecteurDe(elt) {
  if (elt.id) return `#${CSS.escape(elt.id)}`;
  const d = [...elt.attributes].find((a) => a.name.startsWith('data-'));
  return d ? `${elt.tagName.toLowerCase()}[${d.name}="${CSS.escape(d.value)}"]` : null;
}

/** Affiche un fragment h`` dans un élément, en gardant le focus clavier / VoiceOver sur le même bouton. */
export function rendre(el, fragment) {
  const actif = document.activeElement;
  const sel = actif && actif !== el && el.contains(actif) ? selecteurDe(actif) : null;
  el.innerHTML = typeof fragment === 'string' ? fragment : fragment.s;
  if (sel) el.querySelector(sel)?.focus({ preventScroll: true });
}

let minuteur;
export function toast(message) {
  const el = document.getElementById('toast');
  el.textContent = message;
  el.classList.add('visible');
  clearTimeout(minuteur);
  minuteur = setTimeout(() => el.classList.remove('visible'), 2200);
}

export function difficulte(n) {
  return ['', 'Facile', 'Moyen', 'Un peu technique'][n] || '';
}

export function hasard(tableau) {
  return tableau[Math.floor(Math.random() * tableau.length)];
}

export function normaliser(s) {
  return String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
}
