# Prompt Claude Code — App « recettes » pour ma mère

> Copie tout ce fichier dans Claude Code (ou mets-le à la racine du repo sous le nom `CLAUDE.md`, puis écris « Lis CLAUDE.md et commence par la phase 1 »).

---

## 1. Mission

Construis une **PWA (Progressive Web App)** en français, hébergée sur **GitHub Pages**, que ma mère installera sur son iPhone avec Safari → Partager → « Sur l'écran d'accueil ». Elle doit marcher hors ligne.

**Pour qui ?** Ma mère : 56 ans, à l'aise sur un smartphone sans être technophile. Elle aime cuisiner et essaie en ce moment de faire des gâteaux healthy. Une diététicienne lui a donné un programme alimentaire (section 4) pour perdre du poids. Le programme est bon, mais il prend la forme de longues listes d'équivalences : elle ne sait pas quoi cuisiner avec, et elle a peur de manger fade.

**But de l'app :** lui donner des idées concrètes et appétissantes qui respectent le programme : recettes, plats, astuces pour donner du goût, et aliments de remplacement pour varier.

**Ce que l'app ne fait pas :** elle ne modifie pas le programme et ne donne aucun conseil médical. Elle décline le programme de la diététicienne en idées de cuisine.

---

## 2. Contraintes techniques

- **Pas de backend, pas de compte, pas de clé API.** Tout est statique : HTML/CSS/JS vanilla (ou Vite si c'est vraiment utile, avec un build déployé par GitHub Actions). Je préfère sans étape de build si possible.
- **Les données sont dans des fichiers JSON** du repo (`data/recettes.json`, `data/aliments.json`, `data/astuces.json`, `data/programme.json`).
- **iOS d'abord :**
  - `manifest.webmanifest` avec `display: standalone`, des icônes 180/192/512 et `apple-touch-icon`
  - les balises `apple-mobile-web-app-capable` et `apple-mobile-web-app-status-bar-style`
  - les safe areas (`env(safe-area-inset-*)`) pour l'encoche et la barre du bas
  - un service worker « cache-first » pour tout le shell et les JSON, versionné pour forcer la mise à jour
  - `localStorage` pour les favoris, la liste de courses et les recettes « déjà faites »
- **Wake Lock API** en mode cuisine, pour que l'écran ne s'éteigne pas (supportée depuis iOS 16.4, avec un fallback silencieux).
- **Pas d'images téléchargées depuis le web.** Utilise des emojis, des illustrations SVG simples ou des pastilles de couleur.
- **Déploiement :** GitHub Pages depuis la branche `main` (ou via GitHub Actions). Donne-moi les étapes exactes à la fin.

## 3. UX — très important

- **Grande police** (corps ≥ 18 px), boutons larges (≥ 48 px), contrastes forts, mode clair par défaut.
- **Navigation par onglets en bas** (4 à 5 maximum) : Idées · Recettes · J'ai dans mon frigo · Astuces · Favoris.
- **Français simple, chaleureux, sans jargon nutritionnel.** On ne parle pas de « macros », on dit « ça compte comme ta portion de féculents ».
- **Chaque recette affiche clairement :**
  - le moment (petit-déj / déjeuner / goûter / dîner)
  - les quantités **conformes au programme**, pour 1 personne, avec un bouton ×2 ou ×4 pour cuisiner pour la famille ou en batch
  - une case « Ce que ça compte dans ton programme », par exemple : 🥩 protéine ✔ · 🍝 féculent ✔ · 🥦 légumes ✔ · 🫒 2 lipides ✔ · 🍋 condiment ✔
  - le temps de préparation, la difficulté et une estimation des calories (discrète, en petit)
  - des **étapes numérotées courtes** et un « 💡 L'astuce goût »
- **Mode cuisine :** une étape par écran, texte énorme, écran qui reste allumé.

## 4. Le programme alimentaire (source de vérité)

Encode-le dans `data/programme.json` sous forme de **catégories → aliments → quantité de la portion**. Toutes les recettes doivent s'y conformer.

### Petit-déjeuner
- **Féculent (1 au choix)** : pain complet/intégral T150 au levain 50–60 g · pain nordique 50–60 g · pain de seigle ou d'épeautre 50–60 g · flocons d'avoine 30 g · 1 crêpe (200 g) · 2 pancakes (120 g) · 1 muffin anglais complet (63 g) · *occasionnellement* : flakes d'épeautre sans sucre 30 g, flakes de sarrasin sans sucre 30 g, 3 pains grillés suédois complets (39 g)
- **Lipide (1)** : beurre doux 82 % 8 g · 1 c. à café rase de purée d'amandes complètes ou de noisettes · beurre de cacahuète 15 g (1 c. à soupe rase) · fromage 20 g · ½ petit avocat (45 g) · cottage cheese 60 g · 1 Carré frais 0 % · cancoillotte 40 g
- **Protéine (1)** : 2 œufs (au plat, brouillés, omelette, mollets) · 2 tranches de jambon cuit supérieur sans nitrite (70 g) · 2 tranches de blanc de poulet ou de dinde (60 g) · skyr 150 g · 1 pot de faisselle 6 % (100 g, 1–2×/sem) · saumon fumé 60 g (1–2×/sem) · fromage blanc 0 % 150 g · 3 petits-suisses 0 % (180 g)
- **Fruit** : 100 g (frais ou surgelé)
- **Sucre (1)** : 1 c. à café de miel (8 g) · confiture extra 10 g · sirop d'érable 8 g · sucre de fleur de coco 10 g

### Déjeuner
- **Légumes** : au moins ¼ de l'assiette (150–200 g), idéalement ½. Ou des crudités (100–200 g), ou un mélange (crudités en entrée, légumes cuits en accompagnement).
- **Lipides : en choisir 2** : 10 g (1 c. à soupe) d'huile de lin, de noix, d'olive vierge extra, de noisette, de sésame ou d'avocat · crème fluide légère 12 % 80 g · lait de coco 60 g · ½ petit avocat 45 g (2–3×/sem) · feta AOP 30 g · mozzarella di bufala 35 g · burrata 40 g · pesto 30 g · gruyère 20 g · parmesan 20 g
- **Féculent (1)** — poids **cuits** : pâtes complètes 100 g · riz complet 80 g · lentilles vertes 120 g · pois chiches 120 g · quinoa 80 g · patate douce 200 g · pomme de terre 130 g · pain complet T150 50 g · riz basmati 100 g · boulgour 110 g · petits pois 230 g · pâtes standard 100 g · flageolets 120 g · haricots blancs 120 g
- **Protéine (1)** : viande blanche cuite 100–120 g · viande rouge 125–150 g (2×/sem max) · poisson blanc cuit 120 g · 2 œufs (bio ou Bleu-Blanc-Cœur) · 2 tranches de jambon sans nitrite (80 g) · 2 tranches de blanc de poulet ou de dinde (80 g) · crustacés 100 g · filet mignon de porc 100 g · escalope de veau 110 g · thon au naturel 112 g (**Listao, pas Albacore**) · saumon vapeur 120 g · maquereau au naturel 110 g · sardines à l'huile égouttées 90 g
- **Condiment (1)** : vinaigre de cidre, balsamique ou de vin rouge 20 g · 6 petits cornichons (60 g) · câpres 30 g · sauce soja 1 c. à soupe (16 g) · moutarde 1 c. à soupe (25 g) · épices 5 g (curry, paprika doux, gingembre, cannelle… **pas d'épicé/piquant**) · olives noires ou vertes 20 g
- **Dessert** : 1 fruit

### Goûter (vers 16 h)
- **Laitage (1)** : 2 petits-suisses nature (120 g) · 1 yaourt nature (125 g) · skyr 100 g · fromage blanc 0 % 150 g
- **Cannelle de Ceylan**
- **Oléagineux (1)** : 10 g d'amandes avec la peau, de noisettes, de noix du Brésil, de pistaches, de macadamia, de cajou grillées non salées, de pécan ou de cerneaux de noix
- **Fruit** : 100 g ou 1 compote sans sucres ajoutés (100 g)

### Dîner
- **Protéine (1)** : viande blanche cuite 100–120 g · poisson blanc cuit 140 g · 2 œufs · 2 tranches de jambon sans nitrite (80 g) · crevettes cuites 120 g · thon au naturel 100 g
- **Légumes** : comme au déjeuner, **ou** 1 bol de soupe (400 g)
- **Lipide (1)** : même liste qu'au déjeuner, plus crème de coco (1–2×/sem) et 60 g de crème de soja (la crème fluide passe à 60 g)
- **Féculent (1)** — poids cuits : pâtes complètes 100 g · riz complet 80 g · riz basmati 80 g · lentilles vertes 100 g · pois chiches 100 g · haricots rouges 110 g · maïs doux 80 g · pain complet T150 40 g · pain nordique 40 g · quinoa 80 g · pomme de terre 100 g · patate douce 160 g
- **Condiment (1)** : même liste qu'au déjeuner
- **Dessert** : 1 laitage nature, **de préférence brebis ou chèvre** (fromage blanc 100 g, 2 petits-suisses 120 g, yaourt 125 g ou skyr 100 g) + cannelle + **1 carré de chocolat noir à 70 % minimum (10 g)**

> ⚠️ Remarque : il n'y a qu'un seul lipide au dîner (la note « choisir 2 sources de lipides » apparaît uniquement au déjeuner). Fais-moi confirmer ce point avant de figer `programme.json`.

## 5. Contenu à générer

### 5.1 Recettes — `data/recettes.json`
- **Au moins 80 recettes** : environ 15 petits-déjeuners, 25 déjeuners, 25 dîners et 15 goûters ou desserts.
- **Inclure une section « gâteaux & douceurs healthy »** qui rentre dans les portions du goûter ou du petit-déj. Ma mère adore la pâtisserie : mug cake au skyr, cheesecake au fromage blanc en verrine, pancakes à l'avoine, crumble de fruits aux flocons + purée d'amande, etc.
- **Varier les cuisines** : française familiale, méditerranéenne, orientale douce, asiatique douce, mexicaine douce… **sans jamais de piquant.**
- **Beaucoup de recettes simples** (≤ 20 min) et quelques « plats du dimanche ». Inclure aussi du **batch cooking** et des restes malins.
- **Schéma suggéré :**
```json
{
  "id": "poulet-citron-thym-patate-douce",
  "titre": "Poulet rôti citron-thym, patate douce et haricots verts",
  "repas": ["dejeuner", "diner"],
  "temps": 30, "difficulte": 1,
  "tags": ["four", "familial", "batch"],
  "composants": {
    "proteine":  { "aliment": "poulet", "quantite": 110, "unite": "g" },
    "feculent":  { "aliment": "patate-douce", "quantite": 200, "unite": "g" },
    "legumes":   [{ "aliment": "haricots-verts", "quantite": 200, "unite": "g" }],
    "lipides":   [{ "aliment": "huile-olive", "quantite": 10, "unite": "g" }],
    "condiment": { "aliment": "moutarde", "quantite": 25, "unite": "g" }
  },
  "aromates_libres": ["citron", "thym", "ail", "oignon"],
  "etapes": ["…", "…"],
  "astuce_gout": "…",
  "kcal_estime": 520
}
```
- **Les « aromates libres » ne comptent pas dans le programme** : herbes fraîches, ail, oignon, échalote, jus et zeste de citron, bouillon dégraissé maison, poivre, épices douces en petite quantité. C'est la clé pour que ce ne soit pas fade.

### 5.2 Script de validation — `scripts/valider.js` (Node)
- Pour chaque recette, il vérifie que chaque composant existe dans `programme.json` **pour ce repas**, que la quantité est cohérente (±10 %) et que le nombre de lipides est respecté.
- Il signale aussi la viande rouge (à afficher avec la mention « 2×/sem max ») et tout ce qui est marqué occasionnel.
- **Il doit passer à 100 % avant chaque commit.**

### 5.3 Astuces goût — `data/astuces.json`
Au moins 40 fiches courtes, illustrées par un emoji, classées par thème :
- **Techniques** : rôtir au four plutôt que bouillir, griller, poêler sans tout remuer pour colorer, papillotes, caraméliser les oignons à sec ou avec un fond d'eau
- **Marinades** : yaourt-citron-épices douces, soja-gingembre-ail, moutarde-miel… en restant dans les portions
- **Umami** : champignons, tomates rôties, parmesan râpé finement pour qu'il « s'étale », miso, sauce soja
- **Herbes et agrumes** à profusion
- **Mélanges d'épices maison non piquants** : za'atar, ras-el-hanout doux, herbes de Provence, curry doux
- **Vinaigrettes** qui respectent « 1 lipide + 1 condiment »
- **Comment rendre bon** : le poisson blanc, le blanc de poulet, les légumes vapeur, les lentilles
- **Pâtisserie healthy** : remplacer le sucre par la banane ou la compote, utiliser le skyr, les épices pâtissières (cannelle, vanille, fève tonka)

### 5.4 Aliments équivalents « hors liste » — `data/aliments.json`
Propose des aliments **absents du programme mais aux apports proches**, pour varier. Chacun a une portion équivalente calculée sur les valeurs nutritionnelles (base Ciqual de l'ANSES, avec la source indiquée). **Marque-les visuellement** « 🆕 Idée en plus — à valider avec ta diététicienne » et ne les utilise dans les recettes que si un filtre « inclure les idées en plus » est activé (désactivé par défaut).

Pistes à creuser (vérifie les valeurs, ajoute-en d'autres) :
- **Protéines** : cabillaud, colin, lieu, merlu, sole, truite, haddock, moules, calamars, lapin, tofu ferme, tempeh, edamame
- **Féculents** : sarrasin, petit épeautre, orge perlé, millet, semoule complète, polenta, pâtes de lentilles corail, galette de sarrasin, haricots rouges ou fèves au déjeuner, châtaignes
- **Lipides** : tahini (purée de sésame), graines de courge, de chia ou de lin moulues, chèvre frais, ricotta
- **Condiments** : vinaigre de Xérès, de riz ou de framboise, jus de citron vert, miso, pesto rosso, tapenade (en petite quantité), sumac
- **Laitages** : kéfir nature, yaourt grec 0 %, yaourt de brebis ou de chèvre
- **Petit-déj** : son d'avoine, galettes de riz complet, porridge salé

### 5.5 Fonctionnalités
1. **Idées du jour** : propose une journée complète conforme (4 repas), avec un bouton 🔀 pour en tirer une autre, et un bouton pour verrouiller un repas et relancer les autres.
2. **Recettes** : filtre par repas, par temps, par protéine ou par « douceurs », plus une recherche texte.
3. **J'ai dans mon frigo** : elle coche 2 ou 3 ingrédients et l'app trouve les recettes qui les utilisent. S'il n'y en a pas, elle compose un assemblage conforme (protéine + féculent + légumes + lipides + condiment) avec une suggestion d'astuce goût.
4. **Équivalences** : un tableau lisible par catégorie (« à la place de 100 g de pâtes complètes, tu peux prendre… »).
5. **Favoris ❤️, « Je l'ai fait ✔ »** et une note personnelle sur chaque recette.
6. **Liste de courses** : elle ajoute les ingrédients d'une ou plusieurs recettes, puis coche au supermarché.
7. **Mode cuisine** (voir section 3).

## 6. Méthode de travail

- **Phase 1** : pose-moi tes questions s'il y en a (notamment sur le lipide du dîner), puis propose l'architecture des fichiers et le schéma JSON. Attends mon OK.
- **Phase 2** : construis le shell de la PWA (manifest, service worker, navigation, design) avec 5 recettes d'exemple. Déploie-le sur GitHub Pages et donne-moi l'URL pour que je teste l'installation sur iPhone.
- **Phase 3** : génère tout le contenu (recettes, astuces, aliments) par lots, avec le script de validation qui passe.
- **Phase 4** : fignole (mode cuisine, liste de courses, accessibilité, test hors ligne). Écris un court `README.md` qui explique à ma mère comment installer l'app (avec captures ou étapes illustrées).

**Commits petits et clairs.** Ne mets aucune donnée personnelle de ma mère dans le repo : il est public.
