# Connaissance du domaine spatial

Visualiseur 3D de la situation orbitale, destiné à une démonstration client. La Terre est éclairée par le Soleil (terminateur jour/nuit, lumières nocturnes, atmosphère) et tourne au temps sidéral. Les objets sont propagés avec SGP4 à partir de TLE publiques.

L’application est entièrement statique : aucun jeton ni service payant.

## Prérequis

- Node.js 20 ou plus récent

## Lancer en développement

```bash
npm install
npm run dev
```

Ouvrir [http://127.0.0.1:5173](http://127.0.0.1:5173).

## Version de production

```bash
npm run build
npm run preview
```

Le dossier `dist/` peut être déposé sur n’importe quel hébergement de fichiers statiques.

## Déployer sur Vercel (dépôt Origin)

Le dépôt Origin est privé. Dans Vercel, importez-le via la connexion Git à Origin, puis réglez le projet ainsi :

| Réglage | Valeur |
| --- | --- |
| Commande d’installation | `npm install` |
| Commande de build | `npm run build` |
| Répertoire de sortie | `dist` |

Aucune variable d’environnement n’est nécessaire. Le framework attendu est Vite. Un push sur la branche par défaut redéploie le site.

## Données

Au démarrage, l’application charge le catalogue embarqué (`public/data/catalog.json`), puis tente de le remplacer par un téléchargement direct depuis [CelesTrak](https://celestrak.org) (groupes active, stations, gnss, geo, et débris Iridium 33, Cosmos 2251, Fengyun 1C). Si CelesTrak est injoignable ou bloqué, le catalogue embarqué reste affiché.

Pour rafraîchir le jeu embarqué :

```bash
npm run fetch-data
```

## ESA DISCOS

Les fiches objet peuvent être enrichies avec [DISCOSweb](https://discosweb.esoc.esa.int), la base de l’ESA (type d’objet, masse, forme, dimensions, section, mission, opérateur, pays, lancement, rentrée). L’appariement se fait par le numéro NORAD (`satno`). Le jeton n’est jamais écrit dans le dépôt.

Deux modes coexistent.

### Catalogue embarqué

Un jeton personnel gratuit se crée dans DISCOSweb (compte Space Debris, page d’accès API). Il sert uniquement à la commande ci-dessous, via la variable d’environnement `DISCOS_TOKEN` :

```bash
DISCOS_TOKEN="votre-jeton" npm run fetch-discos
```

Le script interroge `https://discosweb.esoc.esa.int/api/objects` et écrit `public/data/discos.json`. Sans variable, il ne télécharge rien et ne modifie pas le fichier. Reconstruire ensuite l’application pour embarquer le résultat.

### Jeton dans l’interface

Dans le panneau Filtres, section ESA DISCOS, collez le même jeton puis enregistrez. Il est conservé dans le `localStorage` de ce navigateur et n’est envoyé qu’à DISCOSweb. Si le navigateur bloque la requête (CORS), la fiche revient au catalogue embarqué et l’indique clairement. Un jeton refusé produit le même repli.

La ligne de sources de la fiche distingue l’orbite (CelesTrak, propagation SGP4) et les caractéristiques (ESA DISCOS, direct ou embarqué). Citez ESA DISCOS lorsque vous redistribuez ces caractéristiques.

## Prise en main

- **Glisser** pour orbiter, **défilement** (ou pincement) pour zoomer, **clic droit** pour panoramiquer.
- **Clic** sur un point pour ouvrir la fiche : nom, NORAD, altitude, inclinaison, période, apogée, périgée, régime, latitude et longitude.
- **Recherche** par nom ou identifiant NORAD. Les raccourcis ISS et GPS cadrent un objet connu.
- **Filtres** par régime (LEO, MEO, GEO, HEO) et par catégorie. La couleur des points suit le régime ou la catégorie.
- **Temps** : lecture / pause, vitesse (de ×1 à environ un jour par seconde), retour à maintenant, sauts de 6 h et curseur. L’horloge est en UTC simulé. La barre d’espace met en pause lorsque le curseur n’est pas dans la recherche.
- **Orbite inertielle** de l’objet sélectionné, et **trace au sol** en option.
- **Grille**, **frontières** (Natural Earth) et **nuages** s’activent dans le panneau Filtres. Les cadrages LEO, MEO, GEO et Ensemble règlent la distance de la caméra.

## Limites

Les TLE publiques et le modèle SGP4 donnent une situation **démonstrative**, pas un catalogue opérationnel. Les éléments vieux de plusieurs semaines, en particulier pour certains débris, dégradent la position. L’altitude, l’apogée et le périgée affichés sont des hauteurs géodésiques issues de la propagation SGP4.

## Crédits

- TLE : [CelesTrak](https://celestrak.org), données NORAD publiques
- Propagation : [satellite.js](https://github.com/shashwatak/satellite-js) (SGP4)
- Rendu : [Three.js](https://threejs.org)
- Textures terrestres : NASA Visible Earth, via les exemples Three.js
- Frontières : [Natural Earth](https://www.naturalearthdata.com), domaine public
