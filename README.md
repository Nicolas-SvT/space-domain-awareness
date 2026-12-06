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

Aucune variable d’environnement n’est nécessaire pour un site à la racine. Le framework attendu est Vite. Un push sur la branche par défaut redéploie le site. Pour un sous-chemin, voir ci-dessous.

## Intégration au site JNS

Le build reste statique (`dist/`). Trois montages possibles.

### 1. Sous-chemin du site

Les assets suivent `BASE_PATH` (Vite `base`). Sans variable, ils sont relatifs (`./`), ce qui convient aussi si le dossier est simplement copié.

```bash
BASE_PATH=/visualiseur npm run build
```

Servir `dist/` de sorte que `https://www.jns.capital/visualiseur/` pointe vers `index.html`. Les images, scripts et données sont préfixés par `/visualiseur/`.

### 2. Sous-domaine

Même build, à la racine du sous-domaine (`https://orbite.jns.capital/`). Laisser `BASE_PATH` vide, ou le fixer à `/`.

```bash
npm run build
```

### 3. Iframe

Ajouter `?embed=1` (ou `?embed`). Le logo et l’écran de chargement de marque disparaissent ; la scène remplit le cadre et suit sa taille. Le fichier `vercel.json` envoie `Content-Security-Policy: frame-ancestors *` et n’envoie pas `X-Frame-Options`. L’hébergeur ne doit pas ajouter `X-Frame-Options: DENY` ni `frame-ancestors 'none'`.

```html
<iframe
  src="https://www.jns.capital/visualiseur/?embed=1"
  title="Connaissance du domaine spatial — JNS"
  style="width: 100%; height: 640px; border: 0;"
  loading="lazy"
></iframe>
```

Sur mobile, un doigt orbite et deux doigts zooment. Sans WebGL, un message remplace la scène.

## Données

Au démarrage, l’application charge le catalogue embarqué (`public/data/catalog.json`), puis tente de le remplacer par un téléchargement direct depuis [CelesTrak](https://celestrak.org) (groupes active, stations, gnss, geo, et débris Iridium 33, Cosmos 2251, Fengyun 1C). Si CelesTrak est injoignable ou bloqué, le catalogue embarqué reste affiché.

Pour rafraîchir le jeu embarqué :

```bash
npm run fetch-data
```

## ESA DISCOS

Les fiches objet peuvent être enrichies avec [DISCOSweb](https://discosweb.esoc.esa.int), la base de l’ESA (type d’objet, masse, forme, dimensions, section, mission, opérateur, pays, lancement, rentrée). L’appariement se fait par le numéro NORAD (`satno`). Le jeton n’est jamais écrit dans le dépôt.

Deux modes coexistent.

### Fichier préchargé

Un jeton personnel gratuit se crée dans DISCOSweb (compte Space Debris, page d’accès API). Il sert uniquement à la commande ci-dessous, via la variable d’environnement `DISCOS_TOKEN` :

```bash
DISCOS_TOKEN="votre-jeton" npm run fetch-discos
```

Le script interroge `https://discosweb.esoc.esa.int/api/objects` et écrit `public/data/discos.json`. Sans variable, il ne télécharge rien et ne modifie pas le fichier. Reconstruire ensuite l’application pour embarquer le résultat.

### Jeton dans l’interface

Le champ est replié dans les filtres (icône en haut à gauche, puis « ESA DISCOS »). Le jeton reste dans le `localStorage` de ce navigateur et n’est envoyé qu’à DISCOSweb. Si le navigateur bloque la requête (CORS), la fiche revient au fichier embarqué et l’indique. Un jeton refusé produit le même repli.

La source n’apparaît pas comme un badge. Elle est dans la fiche de l’objet sélectionné, et le détail (date des éléments, mode direct ou fichier) est dans « Sources », au bas des filtres. Citez ESA DISCOS lorsque vous redistribuez ces caractéristiques.

## Prise en main

- **Glisser** pour orbiter, **défilement** (ou pincement) pour zoomer, **clic droit** pour panoramiquer.
- **Clic** sur un point pour ouvrir la fiche : nom, NORAD, altitude, inclinaison, période, apogée, périgée, régime, latitude et longitude.
- **Recherche** par nom ou identifiant NORAD. ISS et GPS sont dans les filtres.
- **Filtres** : l’icône en haut à gauche. Régime, catégorie, grille, frontières, nuages, cadrage. La fiche ne s’ouvre que lorsqu’un objet est sélectionné.
- **Temps** : lecture / pause, vitesse (de ×1 à environ un jour par seconde), retour à maintenant, sauts de 6 h et curseur. L’horloge est en UTC simulé. La barre d’espace met en pause lorsque le curseur n’est pas dans la recherche.
- **Orbite inertielle** de l’objet sélectionné, et **trace au sol** en option.
- **Grille**, **frontières** (Natural Earth) et **nuages** s’activent dans le panneau Filtres. Les cadrages LEO, MEO, GEO et Ensemble règlent la distance de la caméra.

## Limites

Les TLE publiques et le modèle SGP4 donnent une situation **démonstrative**, pas un catalogue opérationnel. Les éléments vieux de plusieurs semaines, en particulier pour certains débris, dégradent la position. L’altitude, l’apogée et le périgée affichés sont des hauteurs géodésiques issues de la propagation SGP4.

## Charte JNS

L’interface suit la charte JNS Capital (navy, or, teal, graphite ; Fraunces et Manrope), adaptée à un fond spatial sombre. Le logo, discret, est en haut à droite et sur l’écran de chargement. Il n’y a pas d’autre marque.

| Jeton | Valeur | Rôle |
| --- | --- | --- |
| Navy stratégique | `#0B0F1A` | Fond, panneaux |
| Graphite défense | `#3F4756` | Filets, structure |
| Or tactique | `#C9A961` | Accent, bouton principal, MEO |
| Or clair | `#E4D5A8` | Texte de titre, GEO |
| Teal quantique | `#00B4D8` | Accent secondaire, LEO |
| Teal clair | `#5EC8DE` | GNSS |
| Graphite clair | `#8E97A6` | Texte secondaire, HEO, débris |

Les polices de la charte, Fraunces (titres) et Manrope (texte), sont libres (SIL Open Font License). Ce ne sont pas des substituts.

Les contrôles secondaires (filtres, jeton DISCOS, date et provenance des données) sont derrière l’icône de filtres. L’interface reste en français, sans sélecteur de langue.

## Crédits

- TLE : [CelesTrak](https://celestrak.org), données NORAD publiques
- Propagation : [satellite.js](https://github.com/shashwatak/satellite-js) (SGP4)
- Rendu : [Three.js](https://threejs.org)
- Textures terrestres : NASA Visible Earth, via les exemples Three.js
- Frontières : [Natural Earth](https://www.naturalearthdata.com), domaine public
