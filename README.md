# TESTWEB – tests théoriques de certification (version web de Testwin03)

Version web du logiciel WinDev **Testwin03** (exécutable `TestwinV29I`) : mêmes écrans, mêmes 373 questions, mêmes règles,
dans une page HTML/CSS/JavaScript sans serveur ni installation. Même fonctionnement que **R408WEB** (identification,
codes d'accès, bilan élève, récapitulatif formateur, envoi automatique vers Google Sheets), adapté à un **test**
et non à un entraînement.

## Ce que fait l'application

| Écran | Reprend |
|---|---|
| Accueil « TEST THÉORIQUE DE CERTIFICATION » → **ENTRER** | `FEN_DEM` |
| Code d'accès (si le formateur en a publié) | ajout, comme R408WEB |
| **Identification** : nom, prénom, classe, établissement + **choix des tests** à passer | `FEN_CHOIX` |
| **Choix du test** : Annexe 3, Annexe 4, Annexe 5 (R408), R457, NT24, avec nombre d'essais et note | `FEN_CHOIX1` |
| Accueil du test (diapositive d'origine) → gros bouton | `FEN_AM`, `FEN_AV`, `FEN_AU`, `FEN_AR`, `FEN_NT` |
| **Question** : image + boutons A / B / C, puis bouton « + » | `FEN_AM1` … `FEN_NT28` |
| **Fin** : « Félicitations, le test est terminé » + **note sur 20** | `FEN_AM101`, `FEN_AV100`, … |

## Règles (identiques au logiciel)

- **Une seule réponse par question, définitive.** Aucune correction n'est affichée : les trois boutons se grisent, celui de
  l'élève reste repérable (bleu), et le bouton « + » apparaît. Pas d'aide, pas de point vert/jaune.
- **Note /20 = bonnes réponses ÷ nombre de questions × 20** (une décimale), comme l'écran de fin d'origine.
- Tests : Annexe 3 (100 questions), Annexe 4 (100), Annexe 5 (70), R457 (75), NT24 (28) = **373 questions**.
- **L'ordre des questions est tiré au hasard** à chaque essai : deux élèves, ou deux essais du même élève, n'ont pas le même
  ordre. Les numéros dessinés dans les images (porte-documents, « 6 /100 ») sont recouverts par le vrai rang de la question.
  (Le logiciel d'origine suivait l'ordre fixe : si vous le préférez, remplacer `melange(...)` par l'ordre naturel dans `js/app.js`.)
- À la fin, le résultat est rangé **au nom de l'élève** : dernier essai, meilleure note, nombre d'essais, date.
- Au clavier : **A**, **B** ou **C** pour répondre, **Entrée** pour continuer.
- Quitter un test en cours (« ✕ Abandonner ») n'enregistre rien.

## Contenu du dossier

| | |
|---|---|
| `index.html` | la page unique (tous les écrans) |
| `css/style.css` | la mise en forme (scène 1280 × 800 mise à l'échelle de l'écran) |
| `js/app.js` | le moteur : identification, test, note, codes d'accès, bilans, espace formateur, envoi Google |
| `js/data.js` | **les données** : 5 tests, 373 questions (image, positions des boutons, bonne réponse) |
| `js/acces.js` | les codes d'accès des élèves (empreintes), produit par l'espace formateur. Vide = accès libre |
| `js/sync.js` | adresse du script Google. Vide = pas d'envoi automatique |
| `img/` | 373 images de questions (`q/`), 5 accueils, l'écran de fin et les décors (≈ 27 Mo) |
| `outils/` | `build_data.py` (régénère `data.js` + images), `google_sheet.gs`, `publier.ps1` |
| `Lancer TESTWEB.bat` | ouvre le site en local (http://localhost:8768) |
| `Publier sur GitHub.bat` | publie le site (voir « Mise en ligne ») |

## Le travail du formateur

**Espace formateur** (bouton en bas à gauche de l'accueil) : seule l'empreinte SHA-256 du code est dans
`EMPREINTE_CODE`, au début de `js/app.js`. **Au départ c'est le même code que R408WEB** ; pour donner à TESTWEB son propre
code, double-cliquez sur **`Changer le code formateur.bat`** (le code est saisi masqué, jamais écrit dans le site), puis sur
`Publier sur GitHub.bat`.

**Ce qui est séparé de R408WEB** : le dépôt GitHub et l'adresse du site, la feuille et le script Google, la liste des codes
d'accès élèves (`js/acces.js`, sel de calcul `TESTWIN-ACCES` : un code d'accès R408WEB n'ouvre pas TESTWEB et inversement),
et toutes les données mémorisées dans le navigateur (clés `testweb.*` contre `r408.*`). Un code élève de l'un ne donne
donc aucun accès à l'autre ; seul le code formateur est partagé tant que vous n'avez pas lancé le `.bat` ci-dessus.

- **Récapitulatif** : une ligne par élève, une colonne par test, la **note /20** au dernier essai. Couleurs :
  vert ≥ 14, jaune de 10 à 14, rouge < 10 (seuils `SEUIL_BON` et `SEUIL_MOYEN` en tête de `app.js` : le logiciel
  d'origine n'affiche que la note, ces seuils sont une aide de lecture, à ajuster).
- **Importer des bilans (.csv)** / **Exporter tout (Excel)** : colonnes `Nom ; Prénom ; Classe ; Test ; Code ; Questionnaire ;
  Questions ; Justes ; Erreurs ; Note /20 ; Meilleure note /20 ; Essais ; Date ; Établissement`. Les notes décimales sont écrites
  avec une virgule (lisible par Excel en français).
- **Codes d'accès** : le formateur crée un code par classe ou par session (durée facultative), le publie, le donne aux élèves.
  Même mécanisme que R408WEB : le site ne contient que des empreintes. **Aucun code en ligne = accès libre** (état de départ).
- **Envoi automatique vers Google Sheets** (facultatif) : voir `GUIDE_GOOGLE_SHEETS.md`.

**Côté élève** : après ENTRER (et le code d'accès, une fois par appareil), il s'identifie, coche les tests qui le concernent
(modifiable plus tard avec « ☑ Modifier mes tests »), choisit un test, répond, voit sa note. **📋 Mon bilan** affiche ses
résultats et permet de télécharger son bilan (CSV) pour le remettre au formateur.

## Mise en ligne (à faire une fois, elle n'est pas faite)

Rien n'a été publié : TESTWEB n'existe pour l'instant que dans ce dossier.

1. Créer un dépôt GitHub public, par exemple `testweb` (un dépôt **distinct** de `r408`).
2. Dans le dossier TESTWEB : `git init`, `git add -A`, `git commit -m "TESTWEB"`, puis `git remote add origin …` et `git push -u origin main`.
3. Dépôt > **Settings > Pages** > *Deploy from a branch* > `main` / `/ (root)`.
4. Le site sera sur `https://<compte>.github.io/testweb/`. Si le nom du dépôt ou du compte est différent, adapter
   `$SITE` et `$DEPOT_GH` dans `outils/publier.ps1` (et `URL_ACCES` dans `outils/google_sheet.gs` si vous branchez Google).
5. Ensuite, comme pour R408WEB : codes d'accès créés dans l'espace formateur, **📋 Copier le contenu**, puis double-clic sur
   `Publier sur GitHub.bat` (liste, **O**, contrôle « EN LIGNE ET VÉRIFIÉ »).

Les images pèsent ≈ 27 Mo : bien en dessous de la limite de GitHub. Après une modification de `app.js` ou `style.css`,
augmenter le numéro `?v=N` dans `index.html`.

## D'où viennent les données

`outils/build_data.py` lit `..\Testwin03_restructure\questions.txt` (373 lignes : questionnaire, ordre, nombre de choix,
bonne réponse, positions des boutons, image) et copie les images. Ces données viennent de `TESTTH03.apk` (la version tablette
des mêmes fenêtres). Les positions des boutons A/B/C (x = 1100, y = 200 / 282 / 365) et le cadre de l'image
(20, 50, 1220 × 680) sont ceux de `FEN_AM1`. Pour corriger une réponse : modifier la colonne `BonneRep` de `questions.txt`,
puis `python outils\build_data.py` (aucune installation, hors Pillow).

## À vérifier par le formateur

- **Les bonnes réponses viennent de l'APK, pas de l'exécutable `TestwinV29I.exe`** (ce n'est pas le même programme). Faire
  5 à 10 questions de chaque test et comparer avec `Testwin03_restructure\controle.html`. Le contrôle automatique de ce
  site a seulement vérifié que « toutes bonnes » donne 20/20 et « toutes fausses » 0/20 sur les 5 tests.
- **Données de l'écran d'identification d'origine non reprises** : nom du formateur, durée, titre, diplôme, date de naissance
  (données personnelles inutiles pour la note). Établissement et classe, oui. À ajouter si vous les utilisez.
- **Écrans de fin** : les 5 écrans d'origine affichent « Félicitations, le test est terminé » ; la note /20 est ajoutée ici
  à droite. Un seul visuel de fin sert aux 5 tests.
- **Pas de seuil de réussite** dans le logiciel d'origine : l'application n'affiche ni « reçu » ni « refusé ».
- Les données restent dans le navigateur de l'appareil (`localStorage`) tant que l'envoi Google n'est pas branché.
