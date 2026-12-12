# Les petits plats de Mamie

Le carnet de recettes personnel de Clery : une application installable sur Android
(PWA), qui fonctionne sans connexion Internet et garde toutes les recettes et photos
sur le téléphone.

## Ce que fait l'application

- **Accueil** : grandes vignettes des catégories (Apéritifs, Entrées, Plats, Desserts, Sauces au départ).
  Chaque vignette garde sa propre photo (photo par défaut, ou celle choisie dans « Mes catégories ») ;
  les photos des recettes ne la remplacent jamais.
- **Recettes** : nom, une photo du plat terminé (facultative, remplaçable, supprimable),
  ingrédients et étapes (ajout, modification, suppression, glisser-déposer), catégories
  multiples, « Mes notes », aperçu de la fiche avant de terminer.
- **Enregistrement automatique** pendant la saisie (« Enregistrement en cours… » / « Enregistré »).
  Si l'application est fermée en pleine saisie, la recette est proposée à la reprise sur l'accueil.
- **Affichage** en grille ou en liste (le dernier choix est mémorisé), tri A→Z, plus récent,
  plus ancien, favoris en premier. Sans photo, la carte affiche « Petite Clery, pense à mettre la photo ! ».
- **Favoris** : petite fourchette, rouge quand la recette est en favori.
- **Recherche** par nom et par ingrédients, plusieurs mots possibles, sans se soucier des accents ni des pluriels.
- **Catégories** : créer, renommer, changer la photo, supprimer (les recettes ne sont jamais
  supprimées), réorganiser au doigt avec la poignée ⠿.
- **Corbeille** : 30 jours ; restauration ; suppression définitive uniquement après confirmation.
  Passé 30 jours, la recette est signalée, jamais effacée en silence.
- **Export PDF** : fiche A4 portrait d'une seule page, deux colonnes (photo + ingrédients / étapes),
  notes si la place le permet. Le texte s'adapte (un peu plus grand pour les recettes courtes,
  réduit sans descendre sous 8,3 pt pour les longues) ; si la recette ne tient vraiment pas,
  l'application prévient. Partage du vrai fichier via le menu Android (WhatsApp, e-mail…)
  ou enregistrement sur le téléphone.

Trois recettes d'**exemple** (marquées « exemple ») sont créées au premier lancement ; on peut les supprimer.

## Installer sur le téléphone Android

L'application doit être en ligne en **HTTPS** (par exemple GitHub Pages, gratuit), puis :

1. Ouvrir l'adresse dans **Chrome** sur le téléphone.
2. Menu ⋮ → **Ajouter à l'écran d'accueil** (ou **Installer l'application**).
3. L'icône « Petits plats » apparaît : l'application s'ouvre en plein écran, même sans Internet.

### Publier avec GitHub Pages
1. Créer un dépôt **public** sur GitHub et y déposer le contenu de ce dossier.
2. Settings → Pages → Source : « Deploy from a branch », branche `main`, dossier `/ (root)`.
3. L'adresse est du type `https://<compte>.github.io/<depot>/`.

Seul le code est public : les recettes et photos restent uniquement sur le téléphone.

## Lancer et tester sur un ordinateur

Aucune installation ni compilation n'est nécessaire. Depuis ce dossier :

```
python -m http.server 8080
```

puis ouvrir http://localhost:8080 dans Chrome (outils de développement → mode appareil mobile).
Le partage Android n'est disponible que sur le téléphone ; sur ordinateur, le bouton
« Enregistrer sur le téléphone » télécharge le PDF.

Pour tester sur le téléphone sans publier : même réseau Wi-Fi, mais Chrome exige HTTPS
pour installer l'application. Le plus simple reste GitHub Pages.

## Où modifier quoi

| Élément | Fichier |
|---|---|
| Couleurs, polices, arrondis | `css/theme.css` |
| Logo | remplacer `assets/logo/logo.svg` (ou changer `LOGO_URL` dans `js/config.js`) |
| Icône de l'application | `assets/icons/` (PNG 192 et 512 px) |
| Illustrations (ornements, brin d'herbe, fouet…) | `assets/illustrations/` |
| Images par défaut des catégories | `assets/categories/<clé>.jpg` (photos) et `.svg` (illustrations) ; Clery peut aussi choisir sa photo dans l'appli |
| Message des recettes sans photo | `NO_PHOTO_MESSAGE` dans `js/config.js` |
| Modèle du PDF (marges, tailles, couleurs, colonnes) | `js/pdf/template.js` |
| Fiche « carnet » à l'écran | `css/carnet.css` et `carnetSheet()` dans `js/ui/components.js` |

Après une modification publiée, augmenter `VERSION` dans `sw.js` : l'application proposera
« Mettre à jour » au prochain lancement.

## Organisation du code

```
index.html            coquille de l'application + barre de navigation
sw.js                 fonctionnement hors connexion
css/                  theme.css (charte), app.css (écrans), carnet.css (fiche recette)
js/app.js             démarrage et liste des écrans
js/router.js          navigation (#/…) et bouton retour Android
js/db.js              stockage IndexedDB + exportAll()/importAll() pour la future sauvegarde
js/store.js           règles : recettes, catégories, favoris, corbeille, tri, recherche
js/photos.js          réduction des photos (1600 px) et vignettes
js/seed.js            catégories initiales et recettes d'exemple
js/ui/                icônes, panneaux/dialogues, glisser-déposer, composants
js/views/             un fichier par écran
js/pdf/               modèle, générateur (jsPDF) et écran de partage
vendor/jspdf.umd.min.js   bibliothèque PDF (MIT), incluse pour fonctionner hors connexion
assets/fonts/         Dancing Script, Lora, Nunito Sans (licence OFL)
```

### Données
Quatre magasins IndexedDB : `recipes`, `photos` (séparées des recettes, en Blob),
`categories`, `settings`. Chaque recette porte des identifiants stables et des dates
(`createdAt`, `updatedAt`, `deletedAt`), ce qui permettra d'ajouter la **sauvegarde**
(phase 2, Google Drive ou fichier) sans toucher au reste : `exportAll()` et `importAll()`
dans `js/db.js` produisent / relisent déjà une copie complète, mais **aucune sauvegarde
distante n'est active aujourd'hui**.

L'application demande au navigateur un stockage « persistant ». Attention tout de même :
désinstaller l'application ou effacer les données de Chrome efface les recettes, tant
que la sauvegarde n'est pas en place.

## Crédits photos

Photos par défaut des catégories, sous [licence Unsplash](https://unsplash.com/license)
(utilisation libre et gratuite, attribution appréciée), recadrées en 1200 × 615 :

| Catégorie | Photo | Auteur |
|---|---|---|
| Apéritifs | https://unsplash.com/photos/ikJVpxUK4ZA | Maddi Bazzocco |
| Entrées | https://unsplash.com/photos/T_sZySymcnA | Farhad Ibrahimzade |
| Plats | https://unsplash.com/photos/sxdkUGB7cdc | Holly Spangler |
| Desserts | https://unsplash.com/photos/zQ4jrYelvLs | Kavya P K |
| Sauces | https://unsplash.com/photos/PQ5_b0Bzpd8 | David Todd McCarty |

Ces photos illustrent les catégories ; ce ne sont pas des recettes de Clery.
