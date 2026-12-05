# Papilles — notes de développement

Aucune étape de build : HTML, CSS et JavaScript (modules ES) servis tels quels par GitHub Pages depuis la racine de `main`.

```sh
npm run valider   # vérifie que chaque recette respecte data/programme.json (à lancer avant chaque commit)
npm run icones    # régénère les icônes
python -m http.server 8000   # puis ouvrir http://localhost:8000
```

## Données

- `data/programme.json` : le programme de la diététicienne, source de vérité (catégories → aliments → portion, par repas).
- `data/recettes.json` : les recettes. Les quantités ne sont pas écrites dans les recettes : elles sont lues dans le programme selon le repas (sauf légumes, fruits et cas particuliers).
- `data/astuces.json` : astuces goût, classées par thème.
- `data/aliments.json` : « idées en plus », des aliments hors programme dont la portion est calculée avec la table Ciqual 2025 de l'ANSES (`scripts/generer-idees.py`). Masquées par défaut dans l'app.

## Code

- `js/app.js` : routeur (hash), service worker, bandeau de mise à jour.
- `js/programme.js` : calcul des quantités et de « Ce que ça compte dans ton programme ».
- `js/views/` : un fichier par écran ; `cuisine.js` = mode cuisine (Wake Lock + minuteurs).
- `js/store.js` : favoris, « déjà fait », notes, liste de courses (localStorage, clé `papilles:v1`).

## Déployer une nouvelle version

1. `npm run valider` doit afficher « ✔ Tout est conforme ».
2. **Incrémente `VERSION` dans `sw.js`** : sinon les téléphones gardent l'ancienne version en cache.
3. Commit, push sur `main`. GitHub Pages publie en une minute environ ; l'app affiche alors « Une nouvelle version est prête » au prochain lancement.

Les captures du README sont dans `docs/captures/` (390 × 844, ×2).
