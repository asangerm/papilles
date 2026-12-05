# Papilles 🍋

Des idées de recettes gourmandes qui respectent le programme alimentaire d'une diététicienne : recettes, astuces pour donner du goût, équivalences et liste de courses. L'app ne modifie pas le programme et ne donne aucun conseil médical.

**👉 https://asangerm.github.io/papilles/**

## L'installer sur iPhone

1. Ouvre le lien ci-dessus dans **Safari**.
2. Touche le bouton **Partager** (le carré avec une flèche vers le haut).
3. Choisis **« Sur l'écran d'accueil »**, puis **Ajouter**.
4. Ouvre Papilles depuis son icône 🍋 : elle marche même sans Internet.

## Pour développer

Aucune étape de build : HTML, CSS et JavaScript simples, servis tels quels par GitHub Pages depuis `main`.

```sh
npm run valider   # vérifie que chaque recette respecte data/programme.json (à lancer avant chaque commit)
npm run icones    # régénère les icônes
python -m http.server 8000   # puis ouvrir http://localhost:8000
```

- `data/programme.json` : le programme, source de vérité (catégories → aliments → portion, par repas)
- `data/recettes.json` : les recettes. Les quantités ne sont pas écrites dans les recettes : elles sont lues dans le programme selon le repas.
- `data/astuces.json` : astuces goût
- `data/aliments.json` : « idées en plus », des aliments hors programme dont la portion est calculée avec la table Ciqual 2025 de l'ANSES (`scripts/generer-idees.py`). Masquées par défaut dans l'app.
- `sw.js` : cache hors ligne. **Incrémente `VERSION` à chaque déploiement** pour que les téléphones se mettent à jour.
