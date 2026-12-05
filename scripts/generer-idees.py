"""Génère data/aliments.json (« idées en plus ») à partir de la table Ciqual 2025 de l'ANSES.

Règle : autant du nutriment de base que la portion de référence du programme,
sans dépasser ses calories de plus de 10 %.

Usage :
  1. Télécharger la table Ciqual 2025 au format XML (https://ciqual.anses.fr/) et en extraire
     un JSON [{code, nom, kcal, proteines, glucides, lipides}] (constantes 328, 25000, 31000, 40000).
  2. python scripts/generer-idees.py ciqual.json data/programme.json data/aliments.json
  3. node scripts/valider.js   (recalcule chaque portion à partir des valeurs enregistrées)
"""
import json, sys

ciqual_path, prog_path, sortie = sys.argv[1:4]
C = {a['code']: a for a in json.load(open(ciqual_path, encoding='utf-8'))}
prog = json.load(open(prog_path, encoding='utf-8'))

def num(v):
    return v if isinstance(v, (int, float)) else 0.0

def valeurs(code):
    a = C[code]
    kcal = a.get('kcal')
    calc = False
    if not isinstance(kcal, (int, float)):
        kcal = round(4 * num(a.get('proteines')) + 4 * num(a.get('glucides')) + 9 * num(a.get('lipides')), 1)
        calc = True
    d = {'code': code, 'nom': a['nom'], 'kcal': kcal,
         'proteines': num(a.get('proteines')), 'glucides': num(a.get('glucides')), 'lipides': num(a.get('lipides'))}
    if calc: d['kcal_calcule'] = True
    return d

# Référence Ciqual de chaque aliment du programme utilisé comme point de comparaison
REF_CIQUAL = {
    'viande-blanche': 36018, 'poisson-blanc': 25997, 'crustaces': 10007, 'crevettes': 10007,
    'yaourt-nature': 19593, 'huile-olive': 17270, 'pesto': 11179, 'pates-completes': 9871,
    'flocons-avoine': 32140, 'pain-complet': 7110,
}

def portion_programme(repas, cat, aliment):
    for c in prog['repas'][repas]['categories']:
        if c['id'] == cat:
            for o in c['options']:
                if o['aliment'] == aliment:
                    q = o['quantite']
                    return sum(q) / 2 if isinstance(q, list) else q
    raise SystemExit(f'référence introuvable : {repas}/{cat}/{aliment}')

def arrondi(g):
    return round(g) if g < 50 else int(5 * round(g / 5))

PD = ['dejeuner', 'diner']
IDEES = [
    # id, nom, emoji, catégorie, base, code Ciqual, {repas: aliment de référence}, note
    ('cabillaud', 'cabillaud', '🐟', 'proteine', 'proteines', 25997, dict.fromkeys(PD, 'poisson-blanc'), 'poids cuit'),
    ('lieu-noir', 'lieu noir', '🐟', 'proteine', 'proteines', 26015, dict.fromkeys(PD, 'poisson-blanc'), 'poids cuit'),
    ('colin', 'colin (lieu jaune)', '🐟', 'proteine', 'proteines', 26192, dict.fromkeys(PD, 'poisson-blanc'), 'poids cuit'),
    ('merlu', 'merlu', '🐟', 'proteine', 'proteines', 26120, dict.fromkeys(PD, 'poisson-blanc'), 'poids cuit'),
    ('sole', 'sole', '🐟', 'proteine', 'proteines', 26059, dict.fromkeys(PD, 'poisson-blanc'), 'poids cuit'),
    ('truite', 'truite', '🐟', 'proteine', 'proteines', 27007, dict.fromkeys(PD, 'poisson-blanc'), 'poids cuit, à la vapeur'),
    ('haddock', 'haddock (églefin fumé)', '🐟', 'proteine', 'proteines', 26090, dict.fromkeys(PD, 'poisson-blanc'), 'fumé donc déjà salé : ne sale pas le plat'),
    ('moules', 'moules', '🦪', 'proteine', 'proteines', 10013, {'dejeuner': 'crustaces', 'diner': 'crevettes'}, 'poids cuit, sans les coquilles'),
    ('calmar', 'calamars', '🦑', 'proteine', 'proteines', 10037, {'dejeuner': 'crustaces', 'diner': 'crevettes'}, 'poids cuit'),
    ('lapin', 'lapin', '🐇', 'proteine', 'proteines', 34002, dict.fromkeys(PD, 'viande-blanche'), 'poids cuit'),
    ('tofu', 'tofu ferme', '🧊', 'proteine', 'proteines', 20904, dict.fromkeys(PD, 'viande-blanche'), None),
    ('tempeh', 'tempeh', '🟫', 'proteine', 'proteines', 20917, dict.fromkeys(PD, 'viande-blanche'), None),

    ('galette-sarrasin', 'galette de sarrasin', '🥞', 'feculent', 'glucides', 23801, dict.fromkeys(PD, 'pates-completes'), 'galette souple toute prête'),
    ('sarrasin', 'sarrasin en grains', '🌾', 'feculent', 'glucides', 9380, dict.fromkeys(PD, 'pates-completes'), 'poids CRU'),
    ('epeautre', 'épeautre ou petit épeautre', '🌾', 'feculent', 'glucides', 9001, dict.fromkeys(PD, 'pates-completes'), 'poids CRU'),
    ('orge-perle', 'orge perlé', '🌾', 'feculent', 'glucides', 9322, dict.fromkeys(PD, 'pates-completes'), 'poids cuit'),
    ('millet', 'millet', '🌾', 'feculent', 'glucides', 9331, dict.fromkeys(PD, 'pates-completes'), 'poids cuit'),
    ('semoule-complete', 'semoule complète', '🌾', 'feculent', 'glucides', 9685, dict.fromkeys(PD, 'pates-completes'), 'poids cuit'),
    ('polenta', 'polenta', '🌽', 'feculent', 'glucides', 9615, dict.fromkeys(PD, 'pates-completes'), 'poids cuit'),
    ('pates-lentilles-corail', 'pâtes de lentilles corail', '🍝', 'feculent', 'glucides', 9876, dict.fromkeys(PD, 'pates-completes'), 'poids cuit'),
    ('chataignes', 'châtaignes', '🌰', 'feculent', 'glucides', 15020, dict.fromkeys(PD, 'pates-completes'), 'cuites (ou en bocal)'),
    ('feves', 'fèves', '🫛', 'feculent', 'glucides', 20500, dict.fromkeys(PD, 'pates-completes'), 'poids cuit'),
    ('son-avoine', "son d'avoine", '🥣', 'feculent', 'glucides', 9640, {'petit-dej': 'flocons-avoine'}, None),
    ('galettes-riz', 'galettes de riz complet soufflé', '🍘', 'feculent', 'glucides', 7352, {'petit-dej': 'pain-complet'}, 'environ 3 galettes'),

    ('tahini', 'tahini (purée de sésame)', '🥄', 'lipides', 'lipides', 15203, dict.fromkeys(PD, 'huile-olive'), None),
    ('graines-courge', 'graines de courge', '🎃', 'lipides', 'lipides', 15064, dict.fromkeys(PD, 'huile-olive'), None),
    ('graines-chia', 'graines de chia', '🌱', 'lipides', 'lipides', 15047, dict.fromkeys(PD, 'huile-olive'), None),
    ('graines-lin', 'graines de lin moulues', '🌱', 'lipides', 'lipides', 15034, dict.fromkeys(PD, 'huile-olive'), 'moulues, sinon elles ne sont pas digérées'),
    ('chevre-frais', 'chèvre frais', '🐐', 'lipides', 'lipides', 12805, dict.fromkeys(PD, 'huile-olive'), None),
    ('ricotta', 'ricotta', '🧀', 'lipides', 'lipides', 19585, dict.fromkeys(PD, 'huile-olive'), None),
    ('tapenade', 'tapenade', '🫒', 'lipides', 'lipides', 11043, dict.fromkeys(PD, 'huile-olive'), "c'est surtout de l'huile d'olive : elle compte comme un lipide"),
    ('pesto-rosso', 'pesto rosso', '🍅', 'lipides', 'lipides', 11210, dict.fromkeys(PD, 'pesto'), None),

    ('kefir', 'kéfir de lait nature', '🥛', 'laitage', 'proteines', 19865, {'gouter': 'yaourt-nature'}, None),
    ('yaourt-brebis', 'yaourt de brebis nature', '🐑', 'laitage', 'proteines', 19554, {'gouter': 'yaourt-nature'}, None),
    ('yaourt-chevre', 'yaourt de chèvre nature', '🐐', 'laitage', 'proteines', 19556, {'gouter': 'yaourt-nature'}, None),
]

# Équivalences sans calcul (condiments : même rôle et même quantité que leur cousin du programme)
SANS_CALCUL = [
    ('vinaigre-xeres', 'vinaigre de Xérès', '🍶', 'condiment', 11018, dict.fromkeys(PD, ('vinaigre-cidre', None)), None),
    ('vinaigre-riz', 'vinaigre de riz', '🍶', 'condiment', 11018, dict.fromkeys(PD, ('vinaigre-cidre', None)), None),
    ('vinaigre-framboise', 'vinaigre de framboise', '🍶', 'condiment', 11018, dict.fromkeys(PD, ('vinaigre-cidre', None)), None),
    ('miso', 'miso', '🥣', 'condiment', 20916, dict.fromkeys(PD, ('sauce-soja', None)), 'très salé : pas de sel en plus'),
    ('sumac', 'sumac', '🧂', 'condiment', None, dict.fromkeys(PD, ('epices', None)), 'épice acidulée, jamais piquante'),
    ('haricots-rouges-midi', 'haricots rouges (au déjeuner)', '🫘', 'feculent', 20503, {'dejeuner': ('haricots-rouges', 'diner')}, 'même portion que celle du dîner'),
]

sortie_json = []
for id_, nom, emoji, cat, base, code, refs, note in IDEES:
    v = valeurs(code)
    repas = {}
    for r, ref in refs.items():
        rv = valeurs(REF_CIQUAL[ref])
        qref = portion_programme(r, cat, ref)
        par_nutriment = qref * rv[base] / v[base]
        plafond_kcal = qref * rv['kcal'] * 1.1 / v['kcal']
        q = min(par_nutriment, plafond_kcal)
        repas[r] = {'reference': ref, 'quantite_reference': qref, 'quantite': arrondi(q),
                    'limite_par': 'calories' if plafond_kcal < par_nutriment else base}
    e = {'id': id_, 'nom': nom, 'emoji': emoji, 'categorie': cat, 'base': base, 'repas': repas,
         'ciqual': v, 'ciqual_reference': {ref: valeurs(REF_CIQUAL[ref]) for ref in set(refs.values())}}
    if note: e['note'] = note
    sortie_json.append(e)

for id_, nom, emoji, cat, code, refs, note in SANS_CALCUL:
    repas = {}
    for r, (ref, repas_ref) in refs.items():
        q = portion_programme(repas_ref or r, cat, ref)
        repas[r] = {'reference': ref, 'repas_reference': repas_ref, 'quantite_reference': q, 'quantite': q}
        if not repas_ref: del repas[r]['repas_reference']
    e = {'id': id_, 'nom': nom, 'emoji': emoji, 'categorie': cat, 'base': 'aucune', 'repas': repas,
         'ciqual': valeurs(code) if code else None}
    if note: e['note'] = note
    sortie_json.append(e)

doc = {
    'source': 'Table de composition nutritionnelle Ciqual 2025 (ANSES), version du 03/11/2025 — valeurs pour 100 g',
    'methode': "La portion apporte autant du nutriment de base (protéines, glucides ou lipides) que la portion de référence du programme, sans dépasser ses calories de plus de 10 %. Les condiments reprennent la quantité de leur équivalent du programme.",
    'avertissement': '🆕 Idée en plus — à valider avec ta diététicienne',
    'aliments': sortie_json,
}
json.dump(doc, open(sortie, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
for e in sortie_json:
    print(e['id'], {r: (x['quantite'], x.get('limite_par')) for r, x in e['repas'].items()})
