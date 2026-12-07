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

Sans `VITE_DATA_SOURCE`, ce build interroge `/api/orbits` et `/api/launches`. C’est le mode des hébergements avec fonctions (Vercel, Scaleway).

## GitHub Pages

Le site de revue est [https://nicolas-svt.github.io/space-domain-awareness/](https://nicolas-svt.github.io/space-domain-awareness/). Pages ne sert pas de fonctions. Le build dédié fixe le sous-chemin et le mode statique :

```bash
npm run build:pages
```

Cela vaut `BASE_PATH=/space-domain-awareness/` et `VITE_DATA_SOURCE=static`. Le navigateur lit alors `data/orbits/<groupe>.json` et `data/upcoming.json`, produits au moment du build. Il n’appelle pas `/api/*`. Si ces fichiers manquent, l’instantané `catalog.json` et les lancements embarqués restent affichés.

Le workflow `.github/workflows/pages.yml` construit et publie à chaque push sur `main`, et toutes les 6 heures. Le passage horaire ne contacte CelesTrak qu’une fois par groupe, et Launch Library 2 qu’une fois, et seulement lorsque l’instantané a plus de 4 heures. Un cache d’actions évite qu’un second push rapproché recommence ces appels.

Le lundi, le même workflow met à jour les instantanés GCAT. DISCOS n’est téléchargé que si le secret d’actions `DISCOS_TOKEN` est défini. Sans ce secret, l’étape ne modifie pas `discos.json` et le déploiement continue.

## Sous-domaine orbites.jns.capital

Cible : `https://orbites.jns.capital`, projet Vercel, puis une page du site Lovable qui embarque le visualiseur.

Le site [www.jns.capital](https://www.jns.capital) est servi derrière Cloudflare. Le sous-domaine se déclare dans le DNS Cloudflare de `jns.capital`, pas en changeant les serveurs de noms.

1. Dans Vercel, importer le dépôt. Réglages de build : installation `npm install`, build `npm run build`, sortie `dist`. Ne pas définir `BASE_PATH` : le visualiseur est à la racine du sous-domaine.
2. Settings → Domains → ajouter `orbites.jns.capital`. Vercel indique la cible DNS. Pour un sous-domaine, c’est en général `cname.vercel-dns.com`. Utiliser la valeur affichée par Vercel si elle diffère.
3. Dans Cloudflare, zone `jns.capital`, DNS, créer l’enregistrement :

| Type | Nom | Cible | Proxy |
| --- | --- | --- | --- |
| CNAME | `orbites` | `cname.vercel-dns.com` | DNS uniquement (nuage gris) |

4. Attendre que Vercel marque le domaine comme valide et émette le certificat. Le nuage gris évite que le proxy Cloudflare bloque le défi TLS.
5. Lien direct, une fois le certificat actif : [https://orbites.jns.capital](https://orbites.jns.capital).
6. Si le proxy orange est ensuite activé : SSL/TLS Cloudflare en **Full (strict)**. Ne pas ajouter d’en-tête `X-Frame-Options` ni `Content-Security-Policy: frame-ancestors 'none'`, sinon l’iframe du site Lovable échoue. Le `vercel.json` du visualiseur envoie déjà `frame-ancestors *`.

### Iframe dans le site Lovable

Coller dans la page (par exemple une route `/orbites`) :

```html
<iframe
  src="https://orbites.jns.capital/?embed=1&lang=fr"
  title="Connaissance du domaine spatial — JNS"
  style="width: 100%; height: min(80vh, 820px); border: 0; display: block; background: #0B0F1A;"
  loading="lazy"
></iframe>
<p>
  <a href="https://orbites.jns.capital/?lang=fr">Ouvrir le visualiseur</a>
</p>
```

Composant React, même feuille de polices que le site :

```tsx
export function OrbitVisualizer() {
  return (
    <section>
      <iframe
        src="https://orbites.jns.capital/?embed=1&lang=fr"
        title="Connaissance du domaine spatial — JNS"
        style={{
          width: "100%",
          height: "min(80vh, 820px)",
          border: 0,
          display: "block",
          background: "#0B0F1A",
        }}
        loading="lazy"
        referrerPolicy="strict-origin-when-cross-origin"
      />
      <p>
        <a href="https://orbites.jns.capital/?lang=fr">Ouvrir le visualiseur</a>
      </p>
    </section>
  );
}
```

`?embed=1` retire le logo JNS pour ne pas le doubler avec l’en-tête du site. Le lien direct garde la page autonome. `lang=fr` affiche l’interface en français ; sans paramètre, elle est en anglais. Voir [Langue](#langue).

## Autre montage : sous-chemin

Le montage retenu est le sous-domaine ci-dessus. Un sous-chemin reste possible : `BASE_PATH` préfixe tous les assets.

```bash
BASE_PATH=/visualiseur npm run build
```

Sans `BASE_PATH`, les URLs du build sont relatives (`./`). Sur mobile, un doigt orbite et deux doigts zooment. Sans WebGL, un message remplace la scène.

## Lancements

Deux lectures de la même scène, basculées par le texte discret **Orbits · Launches** (Orbites · Lancements). En mode lancements, les satellites ne sont plus qu’une poussière. En mode orbites, les trajectoires n’apparaissent qu’au survol ou à la sélection. Lorsqu’on s’éloigne, les points laissent place à trois anneaux de densité (LEO, MEO, GEO) ; ils reviennent quand on s’approche.

Les colonnes posées sur les pas de tir ont une hauteur égale au nombre de lancements orbitaux de la fenêtre. La couleur suit le bloc : États-Unis, Chine, Russie/URSS, Europe (une teinte par pays), Inde, Japon, autres. Le site est attribué à l’État qui l’exploite : Kourou et Hammaguir à la France, Andøya à la Norvège, Esrange à la Suède, SaxaVord au Royaume-Uni. Un Soyouz parti de Kourou reste européen si l’on lit par site, et russe si l’on lit par État lanceur. La troisième lecture colore selon le pays du propriétaire de la charge utile.

La fenêtre de temps est un curseur à deux poignées, avec les préréglages Guerre froide (1957-1991), 1992-2009, New Space (2010 à aujourd’hui) et 12 mois. Le bouton Années fait défiler la fenêtre d’année en année. Les filtres stratégiques (militaire / double usage, OTAN et alliés, Chine/Russie, autres, premiers lancements nationaux, échecs) sont derrière l’icône de filtres. Le rapport repliable montre la part de chaque bloc et une petite évolution.

Un clic sur une colonne revient aux orbites et ne garde que les objets encore catalogués partis de ce site. Les lancements annoncés (Launch Library 2) et les pas en construction sont des colonnes en fil de fer, avec un indice de confiance.

```bash
npm run fetch-launches
```

Cette commande réécrit `public/data/launches.json` à partir des TSV GCAT. Le navigateur ne contacte pas planet4589.org. Les lancements à venir passent par `/api/launches`, mis en cache six heures sur le CDN (le quota gratuit de Launch Library 2 est de 15 appels par heure). Si le point d’accès manque, l’instantané embarqué sert de repli.

### Conditions d’usage

ESA DISCOS demande une attribution lorsqu’on réutilise ses données. Le texte exigé est dans le panneau Sources : ces informations viennent d’ESA DISCOS, et l’on reconnaît le travail de l’ESA pour maintenir la base et ses API. Le fichier embarqué ne sert pas à l’évitement de collision. Il ne contient pas d’éphémérides de surveillance.

Launch Library 2 (The Space Devs) autorise l’usage et le partage, y compris pour un site public non commercial, et demande de ne pas rediffuser les données sans y ajouter quelque chose. L’attribution n’est pas obligatoire ; elle est affichée. Le quota anonyme est de 15 requêtes par heure, d’où le cache CDN. Aucune clé n’est embarquée.

GCAT (Jonathan McDowell) est sous licence CC-BY : le nom de l’auteur, le lien vers le catalogue et la licence sont indiqués dans la fiche et dans les sources.

## Langue

L’interface est bilingue, anglais par défaut. Toutes les chaînes visibles (panneaux, infobulles, régimes, date des données, écran de chargement, balises) passent par un dictionnaire.

Le sélecteur est le texte discret `EN · FR` en bas à droite, sans drapeau ni menu. Le choix est mémorisé dans le `localStorage` (`sda-lang`).

Pour une iframe, le paramètre d’URL l’emporte sur cette mémoire :

| URL | Langue |
| --- | --- |
| `https://orbites.jns.capital/?embed=1` | anglais, sauf si ce navigateur a déjà choisi le français |
| `https://orbites.jns.capital/?embed=1&lang=fr` | français |
| `https://orbites.jns.capital/?embed=1&lang=en` | anglais |

Le site JNS étant en français, les extraits ci-dessus utilisent `lang=fr`. Une page anglaise omet le paramètre, ou passe `lang=en`.

## Mise à jour des données

Les visiteurs ne téléchargent pas [CelesTrak](https://celestrak.org) eux-mêmes. Au démarrage, le navigateur interroge `/api/orbits?group=…`. Cette fonction Vercel récupère les éléments GP (TLE) du groupe demandé. La réponse est mise en cache sur le CDN, donc tout le monde reçoit la même copie :

```
Cache-Control: public, max-age=0, s-maxage=14400, stale-while-revalidate=7200
```

`max-age=0` évite qu’un navigateur garde sa propre copie. Le CDN la sert pendant 4 heures, puis peut encore la resservir 2 heures le temps d’un seul rafraîchissement. Un même groupe n’est donc pas redemandé à CelesTrak avant environ 4 heures, au-dessus du délai d’environ 2 heures de sa politique d’usage. Une erreur CelesTrak n’est pas mise en cache.

Seuls les groupes du visualiseur sont acceptés : `active`, `stations`, `gnss`, `geo`, `iridium-33-debris`, `cosmos-2251-debris`, `fengyun-1c-debris`. Tout autre paramètre est refusé, pour qu’une URL différente ne force pas un nouveau téléchargement.

Si le point d’accès ne répond pas, le visualiseur garde l’instantané `public/data/catalog.json`. L’appel direct du navigateur vers CelesTrak n’existe qu’avec `npm run dev`. Chaque groupe y est mémorisé dans le `sessionStorage` pendant 2 heures.

Sous la barre de temps, la ligne « Orbital data from … » (anglais) ou « Données orbitales du … » (français) donne l’instant de récupération le plus ancien parmi les groupes chargés. Passé 3 jours, elle passe en or et indique que les éléments ont plus de 3 jours. Le détail (cache, direct ou fichier) reste dans « Sources », au bas des filtres.

### Instantané de secours

```bash
npm run refresh-catalog
```

La commande réécrit `public/data/catalog.json`. Elle contacte chaque groupe une fois, dans l’ordre, et ne remplace le fichier que si tous les groupes ont répondu. Ne pas la relancer dans les 2 heures. La lancer avant une publication, ou chaque semaine, pour que le repli reste récent si le point d’accès est indisponible. `npm run fetch-data` exécute le même script.

### ESA DISCOS et GCAT

Ces deux enrichissements restent des fichiers construits à l’avance. Aucune requête du navigateur ne part vers DISCOSweb ni vers planet4589.org. Les rafraîchir ensemble environ une fois par semaine, puis reconstruire :

```bash
npm run fetch-gcat
DISCOS_TOKEN="votre-jeton" npm run fetch-discos
npm run build
```

`npm run fetch-gcat` lit les TSV publics du [General Catalog of Artificial Space Objects](https://planet4589.org/space/gcat/) (Jonathan McDowell, licence [CC-BY](https://creativecommons.org/licenses/by/4.0/)) : `satcat.tsv`, `orgs.tsv`, et, pour le lieu de lancement, `launch.tsv` et `sites.tsv`. Il ne conserve que les objets déjà présents dans `catalog.json`, et seulement les champs de la fiche : opérateur (colonne Owner, nom et pays résolus dans `orgs.tsv`), fabricant, type, statut, date et site de lancement. Le résultat est `public/data/gcat.json` (de l’ordre d’un mégaoctet, sans mise en forme).

Sans `DISCOS_TOKEN`, le script DISCOS ne télécharge rien et ne modifie pas son fichier. Le jeton n’est jamais écrit dans le dépôt.

Dans la fiche, l’orbite vient des TLE. L’opérateur, le type de mission, le statut et le lancement viennent de GCAT lorsqu’ils existent, sinon de DISCOS. La masse, la forme, les dimensions et la section restent celles de DISCOS. Le crédit CC-BY « Jonathan McDowell, GCAT » est sous ces champs, et le nom figure aussi dans la ligne de sources en bas de l’écran.

## ESA DISCOS

Les fiches objet peuvent être enrichies avec [DISCOSweb](https://discosweb.esoc.esa.int) (masse, forme, dimensions, section, et à défaut de GCAT l’opérateur ou le lancement) et avec le catalogue GCAT de Jonathan McDowell. L’appariement se fait par le numéro NORAD. Le jeton DISCOS n’est jamais écrit dans le dépôt. Le détail du fichier GCAT est dans [Mise à jour des données](#mise-à-jour-des-données).

Deux modes coexistent.

### Fichier préchargé

Le rafraîchissement hebdomadaire est décrit dans [Mise à jour des données](#mise-à-jour-des-données). Un jeton personnel gratuit se crée dans DISCOSweb (compte Space Debris, page d’accès API). Il sert uniquement à la commande ci-dessous, via la variable d’environnement `DISCOS_TOKEN` :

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

L’interface suit la charte JNS Capital pour les couleurs et le logo. La typographie reprend la feuille Google Fonts du site [jns.capital](https://www.jns.capital) : Fraunces (titres, axe optique 9–144, graisses 300 à 500) et Manrope (texte, graisses 300 à 700).

Le site en ligne n’utilise pas exactement les couleurs de la charte : son `theme-color` est `#0b0b0b`, son fond CSS `#070e15`, et ses ors `#d69f58` / `#e8aa4e`. En cas d’écart, la charte prime : le fond du visualiseur reste le navy `#0B0F1A`, l’accent l’or `#C9A961`, le logo le fichier de la charte.

| Jeton | Valeur | Rôle |
| --- | --- | --- |
| Navy stratégique | `#0B0F1A` | Fond, panneaux |
| Graphite défense | `#3F4756` | Filets, structure |
| Or tactique | `#C9A961` | Accent, bouton principal, MEO |
| Or clair | `#E4D5A8` | Texte de titre, GEO |
| Teal quantique | `#00B4D8` | Accent secondaire, LEO |
| Teal clair | `#5EC8DE` | GNSS |
| Graphite clair | `#8E97A6` | Texte secondaire, HEO, débris |

Fraunces et Manrope sont les polices nommées par la charte et par le site. Elles sont libres (SIL Open Font License) et chargées par la même URL Google Fonts que www.jns.capital.

Les contrôles secondaires (filtres, jeton DISCOS, date et provenance des données) sont derrière l’icône de filtres. Le seul contrôle de langue est le basculeur `EN · FR`, décrit dans [Langue](#langue).

## Crédits

- TLE : [CelesTrak](https://celestrak.org), données NORAD publiques
- Fiches : [GCAT](https://planet4589.org/space/gcat/), Jonathan McDowell, licence CC-BY ; [ESA DISCOS](https://discosweb.esoc.esa.int)
- Propagation : [satellite.js](https://github.com/shashwatak/satellite-js) (SGP4)
- Rendu : [Three.js](https://threejs.org)
- Jour : [NASA Blue Marble Next Generation](https://earthobservatory.nasa.gov/features/BlueMarble), mosaïque [GIBS](https://nasa-gibs.github.io/gibs-api-docs/) (EPSG:4326, 500 m, niveau 4, 8192×4096). Domaine public NASA.
- Nuit : NASA VIIRS Night Lights 2016 (Black Marble), même grille GIBS.
- Relief : normales dérivées de Blue Marble Shaded Relief and Bathymetry (GIBS).
- Océans : masque spéculaire dérivé de Blue Marble. Nuages : NASA, via les exemples Three.js.
- La Terre s’affiche d’abord en 2K, puis passe en 4K ou 8K selon `maxTextureSize`, la mémoire et un pointeur tactile. Three.js n’est pas un moteur de tuiles : les tuiles GIBS sont assemblées à l’avance. Pas de jeton Cesium Ion.
- Frontières : [Natural Earth](https://www.naturalearthdata.com), domaine public
