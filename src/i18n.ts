export type Lang = 'en' | 'fr';

export const LANG_STORAGE_KEY = 'sda-lang';

const en = {
  'meta.title': 'JNS — Space domain awareness',
  'meta.description': 'JNS orbital view: a lit Earth, satellites and debris propagated with SGP4.',
  'meta.ogDescription': 'Lit Earth, satellites and debris in orbit. CelesTrak and ESA DISCOS data.',
  'search.label': 'Search for an object',
  'search.placeholder': 'Name or NORAD',
  'clock.title': 'Simulated time, UTC',
  'filters.button': 'Filters',
  'filters.with': 'Filters · {detail}',
  'filters.aria': 'Filters',
  'filters.heading': 'Filters',
  'filters.all': 'All',
  'regime.section': 'Regime',
  'regime.leoHtml': 'LEO <em>low Earth orbit</em>',
  'regime.meoHtml': 'MEO <em>medium Earth orbit</em>',
  'regime.geoHtml': 'GEO <em>geosynchronous</em>',
  'regime.heoHtml': 'HEO <em>highly eccentric</em>',
  'regime.leo': 'LEO — low Earth orbit',
  'regime.meo': 'MEO — medium Earth orbit',
  'regime.geo': 'GEO — geosynchronous',
  'regime.geoInclined': 'Inclined GEO',
  'regime.heo': 'HEO — highly eccentric orbit',
  'group.section': 'Category',
  'group.actifs': 'Active',
  'group.stations': 'Stations',
  'group.gnss': 'GNSS',
  'group.geo': 'GEO belt',
  'group.debris': 'Debris',
  'color.aria': 'Point colour',
  'color.regime': 'Regime',
  'color.group': 'Category',
  'opt.grid': 'Grid',
  'opt.borders': 'Borders',
  'opt.clouds': 'Clouds',
  'preset.full': 'Overview',
  'discos.summary': 'ESA DISCOS',
  'discos.help': 'Personal token, kept in this browser.',
  'discos.tokenLabel': 'DISCOS token',
  'discos.placeholder': 'Access token',
  'discos.save': 'Save',
  'discos.clear': 'Clear',
  'discos.section': 'ESA DISCOS',
  'sources.summary': 'Sources',
  'panel.aria': 'Object',
  'panel.close': 'Close',
  'fact.altitude': 'Altitude',
  'fact.apogee': 'Apogee',
  'fact.perigee': 'Perigee',
  'fact.inclination': 'Inclination',
  'fact.period': 'Period',
  'fact.eccentricity': 'Eccentricity',
  'fact.latitude': 'Latitude',
  'fact.longitude': 'Longitude',
  'fact.speed': 'Speed',
  'fact.epoch': 'TLE epoch',
  'fact.cospar': 'COSPAR',
  'fact.type': 'Type',
  'fact.mass': 'Mass',
  'fact.shape': 'Shape',
  'fact.dim': 'Dimensions',
  'fact.xsec': 'Cross-section',
  'fact.mission': 'Mission',
  'fact.operator': 'Operator',
  'fact.owner': 'Owner',
  'fact.manufacturer': 'Manufacturer',
  'fact.status': 'Status',
  'fact.country': 'Country',
  'fact.launch': 'Launch',
  'fact.reentry': 'Re-entry',
  'opt.orbit': 'Orbit',
  'opt.ground': 'Ground track',
  'frame': 'Frame',
  'play.pause': 'Pause',
  'play.play': 'Play',
  'now': 'Now',
  'speed.realtime': 'Real time',
  'speed.minute': '1 second = 1 minute',
  'speed.ten': '1 second = 10 minutes',
  'speed.hour': '1 second = 1 hour',
  'speed.hourShort': '×1 h/s',
  'speed.six': '1 second = 6 hours',
  'speed.sixShort': '×6 h/s',
  'speed.day': '1 second ≈ 1 day',
  'speed.dayShort': '×1 d/s',
  'jump.back': 'Back 6 hours',
  'jump.backShort': '−6 h',
  'jump.forward': 'Forward 6 hours',
  'jump.forwardShort': '+6 h',
  'scrubber': 'Simulation time',
  'attribution': 'CelesTrak · ESA DISCOS · J. McDowell, GCAT · NASA Blue Marble · VIIRS',
  'loader.boot': 'Loading…',
  'loader.catalog': 'Loading the bundled catalogue…',
  'loader.fail': 'Could not start: {message}',
  'webgl': 'WebGL is unavailable on this device. Open the page in a recent browser with graphics acceleration enabled.',
  'lang.group': 'Language',
  'mode.group': 'Mode',
  'mode.orbits': 'Orbits',
  'mode.launches': 'Launches',
  'launch.strategy': 'Strategy',
  'launch.military': 'Military / dual-use',
  'launch.failures': 'Failures',
  'launch.entrants': 'First launches',
  'launch.camps': 'Blocs',
  'launch.west': 'NATO & allies',
  'launch.east': 'China / Russia',
  'launch.rest': 'Others',
  'launch.cold': 'Cold War',
  'launch.post': '1992–2009',
  'launch.new': 'New Space',
  'launch.year': '12 months',
  'launch.play': 'Years',
  'launch.pause': 'Pause',
  'launch.site': 'Site',
  'launch.state': 'State',
  'launch.owner': 'Owner',
  'launch.balance': 'Balance',
  'launch.from': 'From {name}',
  'launch.construction': 'Under construction',
  'launch.confidence.high': 'High confidence',
  'launch.confidence.med': 'Medium confidence',
  'launch.confidence.low': 'Low confidence',
  'discos.legal': 'For this public non-commercial view we use information from ESA DISCOS (Database and Information System Characterising Objects in Space). We acknowledge ESA’s efforts to maintain and operate this database with its APIs.',
  'll2.credit': 'Upcoming launches: Launch Library 2, The Space Devs. The data may be reused; do not republish it unchanged.',
  'gcat.legal': 'Launch history: Jonathan McDowell, GCAT, CC-BY.',
  'objects.all': '{n} objects',
  'objects.some': '{shown} / {total}',
  'results.empty': 'No object',
  'epoch.old': 'Elements older than 21 days: the SGP4 position is indicative.',
  'source.disclaimer': 'Public TLEs. Not an operational catalogue.',
  'source.celestrak': 'CelesTrak',
  'source.gcat': 'CelesTrak · GCAT',
  'source.gcatDiscos': 'CelesTrak · GCAT · DISCOS',
  'gcat.credit': 'Jonathan McDowell, GCAT',
  'gcat.type.P': 'Payload',
  'gcat.type.R': 'Rocket body',
  'gcat.type.D': 'Debris',
  'gcat.type.C': 'Component',
  'gcat.status.O': 'In orbit',
  'gcat.status.OX': 'In orbit',
  'gcat.status.R': 'Reentered',
  'gcat.status.D': 'Departed',
  'gcat.status.L': 'Landed',
  'gcat.status.A': 'Attached',
  'gcat.status.GRP': 'Group',
  'gcat.status.N': 'No current orbit',
  'gcat.status.DK': 'Docked',
  'gcat.status.DSO': 'Deep space',
  'source.direct': 'CelesTrak · live',
  'source.partial': 'CelesTrak · partial',
  'source.fetched': '{source} — fetched {when}',
  'orbit.undated': 'Orbital data undated',
  'orbit.undatedTitle': 'The time these elements were fetched is unknown.',
  'orbit.fresh': 'Orbital data from {when}',
  'orbit.freshTitle': 'When the CelesTrak elements were fetched.',
  'orbit.stale': 'Orbital data from {when} — older than 3 days',
  'orbit.staleTitle': 'These elements are more than three days old. Positions are indicative.',
  'token.missing': 'Paste a token before saving.',
  'token.savedOnly': 'Token saved in this browser only.',
  'token.cleared': 'Token removed from this browser.',
  'token.stored': 'Token saved in this browser.',
  'discos.mode.direct': 'ESA DISCOS characteristics, live request.',
  'discos.mode.bundled': 'ESA DISCOS characteristics, bundled file.',
  'discos.mode.pending': 'Querying ESA DISCOS…',
  'discos.mode.absent': 'Orbit propagated from CelesTrak TLEs.',
  'discos.with': 'CelesTrak · DISCOS',
  'discos.none': 'No DISCOS record for this NORAD.',
  'discos.fallback.yes': 'The bundled record is used.',
  'discos.fallback.no': 'No bundled record for this NORAD.',
  'discos.cors': 'The browser blocked the direct request (CORS).',
  'discos.auth': 'ESA DISCOS refused the token.',
  'discos.down': 'ESA DISCOS is unreachable.',
  'class.payload': 'Payload',
  'class.rocket': 'Rocket body',
  'class.rocketDebris': 'Rocket debris',
  'class.debris': 'Debris',
  'class.mission': 'Mission-related object',
  'class.unknown': 'Unknown',
  'dim.span': 'span {n} m',
  'xsec.value': '{avg} (min {min} · max {max})',
  'period.min': '{mins} min',
  'period.hm': '{hours} h {mins} min',
  'hemi.n': 'N',
  'hemi.s': 'S',
  'hemi.e': 'E',
  'hemi.w': 'W',
};

const fr: { [K in keyof typeof en]: string } = {
  'meta.title': 'JNS — Connaissance du domaine spatial',
  'meta.description': 'Visualiseur JNS de la situation orbitale : Terre éclairée, satellites et débris propagés par SGP4.',
  'meta.ogDescription': 'Terre éclairée, satellites et débris en orbite. Données CelesTrak et ESA DISCOS.',
  'search.label': 'Rechercher un objet',
  'search.placeholder': 'Nom ou NORAD',
  'clock.title': 'Temps simulé, UTC',
  'filters.button': 'Filtres',
  'filters.with': 'Filtres · {detail}',
  'filters.aria': 'Filtres',
  'filters.heading': 'Filtres',
  'filters.all': 'Tout',
  'regime.section': 'Régime',
  'regime.leoHtml': 'LEO <em>orbite basse</em>',
  'regime.meoHtml': 'MEO <em>orbite moyenne</em>',
  'regime.geoHtml': 'GEO <em>géosynchrone</em>',
  'regime.heoHtml': 'HEO <em>excentrique</em>',
  'regime.leo': 'LEO — orbite basse',
  'regime.meo': 'MEO — orbite moyenne',
  'regime.geo': 'GEO — géosynchrone',
  'regime.geoInclined': 'GEO inclinée',
  'regime.heo': 'HEO — orbite haute excentrique',
  'group.section': 'Catégorie',
  'group.actifs': 'Actifs',
  'group.stations': 'Stations',
  'group.gnss': 'GNSS',
  'group.geo': 'Ceinture GEO',
  'group.debris': 'Débris',
  'color.aria': 'Couleur des points',
  'color.regime': 'Régime',
  'color.group': 'Catégorie',
  'opt.grid': 'Grille',
  'opt.borders': 'Frontières',
  'opt.clouds': 'Nuages',
  'preset.full': 'Ensemble',
  'discos.summary': 'ESA DISCOS',
  'discos.help': 'Jeton personnel, conservé dans ce navigateur.',
  'discos.tokenLabel': 'Jeton DISCOS',
  'discos.placeholder': 'Jeton d’accès',
  'discos.save': 'Enregistrer',
  'discos.clear': 'Effacer',
  'discos.section': 'ESA DISCOS',
  'sources.summary': 'Sources',
  'panel.aria': 'Fiche objet',
  'panel.close': 'Fermer la fiche',
  'fact.altitude': 'Altitude',
  'fact.apogee': 'Apogée',
  'fact.perigee': 'Périgée',
  'fact.inclination': 'Inclinaison',
  'fact.period': 'Période',
  'fact.eccentricity': 'Excentricité',
  'fact.latitude': 'Latitude',
  'fact.longitude': 'Longitude',
  'fact.speed': 'Vitesse',
  'fact.epoch': 'Époque TLE',
  'fact.cospar': 'COSPAR',
  'fact.type': 'Type',
  'fact.mass': 'Masse',
  'fact.shape': 'Forme',
  'fact.dim': 'Dimensions',
  'fact.xsec': 'Section',
  'fact.mission': 'Mission',
  'fact.operator': 'Opérateur',
  'fact.owner': 'Propriétaire',
  'fact.manufacturer': 'Fabricant',
  'fact.status': 'Statut',
  'fact.country': 'Pays',
  'fact.launch': 'Lancement',
  'fact.reentry': 'Rentrée',
  'opt.orbit': 'Orbite',
  'opt.ground': 'Trace au sol',
  'frame': 'Cadrer',
  'play.pause': 'Pause',
  'play.play': 'Lecture',
  'now': 'Maintenant',
  'speed.realtime': 'Temps réel',
  'speed.minute': '1 seconde = 1 minute',
  'speed.ten': '1 seconde = 10 minutes',
  'speed.hour': '1 seconde = 1 heure',
  'speed.hourShort': '×1 h/s',
  'speed.six': '1 seconde = 6 heures',
  'speed.sixShort': '×6 h/s',
  'speed.day': '1 seconde ≈ 1 jour',
  'speed.dayShort': '×1 j/s',
  'jump.back': 'Reculer de 6 heures',
  'jump.backShort': '−6 h',
  'jump.forward': 'Avancer de 6 heures',
  'jump.forwardShort': '+6 h',
  'scrubber': 'Heure de simulation',
  'attribution': 'CelesTrak · ESA DISCOS · J. McDowell, GCAT · NASA Blue Marble · VIIRS',
  'loader.boot': 'Chargement…',
  'loader.catalog': 'Chargement du catalogue embarqué…',
  'loader.fail': 'Impossible de démarrer : {message}',
  'webgl': 'WebGL est indisponible sur cet appareil. Ouvrez la page dans un navigateur récent, avec l’accélération graphique activée.',
  'lang.group': 'Langue',
  'mode.group': 'Mode',
  'mode.orbits': 'Orbites',
  'mode.launches': 'Lancements',
  'launch.strategy': 'Stratégie',
  'launch.military': 'Militaire / double usage',
  'launch.failures': 'Échecs',
  'launch.entrants': 'Premiers lancements',
  'launch.camps': 'Blocs',
  'launch.west': 'OTAN et alliés',
  'launch.east': 'Chine / Russie',
  'launch.rest': 'Autres',
  'launch.cold': 'Guerre froide',
  'launch.post': '1992–2009',
  'launch.new': 'New Space',
  'launch.year': '12 mois',
  'launch.play': 'Années',
  'launch.pause': 'Pause',
  'launch.site': 'Site',
  'launch.state': 'État',
  'launch.owner': 'Propriétaire',
  'launch.balance': 'Rapport',
  'launch.from': 'Depuis {name}',
  'launch.construction': 'En construction',
  'launch.confidence.high': 'Confiance élevée',
  'launch.confidence.med': 'Confiance moyenne',
  'launch.confidence.low': 'Confiance faible',
  'discos.legal': 'Pour cette visualisation publique et non commerciale, nous utilisons des informations d’ESA DISCOS (Database and Information System Characterising Objects in Space). Nous reconnaissons les efforts de l’ESA pour maintenir cette base et ses API.',
  'll2.credit': 'Lancements annoncés : Launch Library 2, The Space Devs. Les données peuvent être réutilisées ; ne pas les rediffuser telles quelles.',
  'gcat.legal': 'Historique des lancements : Jonathan McDowell, GCAT, CC-BY.',
  'objects.all': '{n} objets',
  'objects.some': '{shown} / {total}',
  'results.empty': 'Aucun objet',
  'epoch.old': 'Éléments de plus de 21 jours : la position SGP4 est indicative.',
  'source.disclaimer': 'TLE publiques. Ne remplace pas un catalogue opérationnel.',
  'source.celestrak': 'CelesTrak',
  'source.gcat': 'CelesTrak · GCAT',
  'source.gcatDiscos': 'CelesTrak · GCAT · DISCOS',
  'gcat.credit': 'Jonathan McDowell, GCAT',
  'gcat.type.P': 'Charge utile',
  'gcat.type.R': 'Corps de lanceur',
  'gcat.type.D': 'Débris',
  'gcat.type.C': 'Composant',
  'gcat.status.O': 'En orbite',
  'gcat.status.OX': 'En orbite',
  'gcat.status.R': 'Rentrée',
  'gcat.status.D': 'Parti',
  'gcat.status.L': 'Au sol',
  'gcat.status.A': 'Attaché',
  'gcat.status.GRP': 'Groupe',
  'gcat.status.N': 'Sans orbite courante',
  'gcat.status.DK': 'Amarré',
  'gcat.status.DSO': 'Espace lointain',
  'source.direct': 'CelesTrak · direct',
  'source.partial': 'CelesTrak · partiel',
  'source.fetched': '{source} — récupéré {when}',
  'orbit.undated': 'Données orbitales non datées',
  'orbit.undatedTitle': 'La date de récupération des éléments est inconnue.',
  'orbit.fresh': 'Données orbitales du {when}',
  'orbit.freshTitle': 'Date de récupération des éléments CelesTrak.',
  'orbit.stale': 'Données orbitales du {when} — plus de 3 jours',
  'orbit.staleTitle': 'Ces éléments ont plus de trois jours. La position reste indicative.',
  'token.missing': 'Collez un jeton avant d’enregistrer.',
  'token.savedOnly': 'Jeton enregistré dans ce navigateur uniquement.',
  'token.cleared': 'Jeton effacé de ce navigateur.',
  'token.stored': 'Jeton enregistré dans ce navigateur.',
  'discos.mode.direct': 'Caractéristiques ESA DISCOS, requête directe.',
  'discos.mode.bundled': 'Caractéristiques ESA DISCOS, fichier embarqué.',
  'discos.mode.pending': 'Interrogation ESA DISCOS…',
  'discos.mode.absent': 'Orbite propagée depuis les TLE CelesTrak.',
  'discos.with': 'CelesTrak · DISCOS',
  'discos.none': 'Aucun enregistrement DISCOS pour ce NORAD.',
  'discos.fallback.yes': 'Les données embarquées sont utilisées.',
  'discos.fallback.no': 'Aucune fiche embarquée pour ce NORAD.',
  'discos.cors': 'Requête directe bloquée par le navigateur (CORS).',
  'discos.auth': 'Jeton refusé par ESA DISCOS.',
  'discos.down': 'ESA DISCOS est injoignable.',
  'class.payload': 'Charge utile',
  'class.rocket': 'Corps de lanceur',
  'class.rocketDebris': 'Débris de lanceur',
  'class.debris': 'Débris',
  'class.mission': 'Objet lié à la mission',
  'class.unknown': 'Inconnu',
  'dim.span': 'envergure {n} m',
  'xsec.value': '{avg} (min {min} · max {max})',
  'period.min': '{mins} min',
  'period.hm': '{hours} h {mins} min',
  'hemi.n': 'N',
  'hemi.s': 'S',
  'hemi.e': 'E',
  'hemi.w': 'O',
};

export type MessageKey = keyof typeof en;

const STRINGS: Record<Lang, { [K in MessageKey]: string }> = { en, fr };

let lang: Lang = 'en';
const listeners = new Set<() => void>();

export function currentLang(): Lang {
  return lang;
}

export function intlLocale(): string {
  return lang === 'fr' ? 'fr-FR' : 'en-GB';
}

export function parseLang(value: string | null | undefined): Lang | null {
  const normal = value?.trim().toLowerCase();
  if (normal === 'en' || normal === 'fr') return normal;
  return null;
}

/** L’URL l’emporte, puis le choix mémorisé, sinon l’anglais. */
export function resolveLang(search: string, stored: string | null): Lang {
  const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  return parseLang(params.get('lang')) ?? parseLang(stored) ?? 'en';
}

export function searchWithLang(search: string, next: Lang): string {
  const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  params.set('lang', next);
  const query = params.toString();
  return query ? `?${query}` : '';
}

export function t(key: MessageKey, vars?: Record<string, string | number>): string {
  let text = STRINGS[lang][key];
  if (!vars) return text;
  for (const [name, value] of Object.entries(vars)) {
    text = text.replaceAll(`{${name}}`, String(value));
  }
  return text;
}

/** Change la langue active sans toucher au navigateur. Utilisé par les tests. */
export function applyLang(next: Lang): void {
  lang = next;
}

export function onLang(listener: () => void): void {
  listeners.add(listener);
}

export function initLang(): Lang {
  let stored: string | null = null;
  try {
    stored = localStorage.getItem(LANG_STORAGE_KEY);
  } catch {
    stored = null;
  }
  lang = resolveLang(window.location.search, stored);
  try {
    localStorage.setItem(LANG_STORAGE_KEY, lang);
  } catch {
    // Navigateur privé : le choix vaut pour cet onglet.
  }
  return lang;
}

export function setLang(next: Lang): void {
  if (next === lang) return;
  lang = next;
  try {
    localStorage.setItem(LANG_STORAGE_KEY, next);
  } catch {
    // Ignorer.
  }
  try {
    const url = new URL(window.location.href);
    const nextSearch = searchWithLang(url.search, next);
    if (url.search !== nextSearch) {
      url.search = nextSearch;
      history.replaceState(null, '', url);
    }
  } catch {
    // Pas d’historique disponible.
  }
  applyDom();
  for (const listener of listeners) listener();
}

export function applyDom(root: ParentNode = document): void {
  document.documentElement.lang = lang === 'fr' ? 'fr' : 'en';
  document.title = t('meta.title');
  setMeta('name', 'description', t('meta.description'));
  setMeta('property', 'og:title', t('meta.title'));
  setMeta('property', 'og:description', t('meta.ogDescription'));
  setMeta('property', 'og:locale', lang === 'fr' ? 'fr_FR' : 'en_GB');
  for (const node of root.querySelectorAll<HTMLElement>('[data-i18n]')) {
    const key = node.dataset.i18n as MessageKey | undefined;
    if (key && key in STRINGS.en) node.textContent = t(key);
  }
  for (const node of root.querySelectorAll<HTMLElement>('[data-i18n-html]')) {
    const key = node.dataset.i18nHtml as MessageKey | undefined;
    if (key && key in STRINGS.en) node.innerHTML = t(key);
  }
  for (const node of root.querySelectorAll<HTMLElement>('[data-i18n-title]')) {
    const key = node.dataset.i18nTitle as MessageKey | undefined;
    if (key && key in STRINGS.en) node.title = t(key);
  }
  for (const node of root.querySelectorAll<HTMLElement>('[data-i18n-placeholder]')) {
    const key = node.dataset.i18nPlaceholder as MessageKey | undefined;
    if (key && key in STRINGS.en && 'placeholder' in node) (node as HTMLInputElement).placeholder = t(key);
  }
  for (const node of root.querySelectorAll<HTMLElement>('[data-i18n-aria]')) {
    const key = node.dataset.i18nAria as MessageKey | undefined;
    if (key && key in STRINGS.en) node.setAttribute('aria-label', t(key));
  }
  for (const button of root.querySelectorAll<HTMLButtonElement>('[data-set-lang]')) {
    button.setAttribute('aria-pressed', button.dataset.setLang === lang ? 'true' : 'false');
  }
}

function setMeta(attribute: 'property' | 'name', key: string, content: string): void {
  let element = document.head.querySelector(`meta[${attribute}="${key}"]`);
  if (!element) {
    element = document.createElement('meta');
    element.setAttribute(attribute, key);
    document.head.append(element);
  }
  element.setAttribute('content', content);
}
