/** Blocs de puissance pour la lecture des lancements. L’Europe est un seul bloc, nuancé par pays. */

export type Bloc = 'usa' | 'china' | 'russia' | 'europe' | 'india' | 'japan' | 'other';
export type Camp = 'west' | 'east' | 'rest';

const EUROPE = new Set([
  'F', 'D', 'UK', 'I', 'N', 'S', 'NL', 'B', 'E', 'CH', 'A', 'DK', 'SF', 'FI', 'PL', 'P',
  'ELDO', 'ESA', 'AE', 'I-ESA', 'ESRO', 'EU', 'CZ', 'H', 'GR', 'IRL', 'L', 'RO', 'UA-EU',
]);

const ALIAS: Record<string, string> = {
  USA: 'US',
  GUF: 'F',
  FR: 'F',
  GB: 'UK',
  GBR: 'UK',
  DE: 'D',
  GER: 'D',
  IT: 'I',
  NO: 'N',
  SE: 'S',
  SU: 'SU',
  USSR: 'SU',
  RF: 'RU',
  PRC: 'CN',
  CHN: 'CN',
  JP: 'J',
  IND: 'IN',
  BRA: 'BR',
  AUS: 'AU',
  NZL: 'NZ',
  PRK: 'KP',
  KOR: 'KR',
  ROK: 'KR',
  ISR: 'IL',
  IRN: 'IR',
};

const WEST_OTHER = new Set(['KR', 'AU', 'NZ', 'CA', 'IL']);

const RUSSIAN_VEHICLE = /soyuz|soyouz|\br-7\b|proton|angara|zenit|rokot|dnepr|kosmos|molniya|vostok|voskhod|tsyklon|sputnik|voshod|11a511/i;

export const BLOC_COLOR: Record<Bloc, [number, number, number]> = {
  usa: [0.24, 0.62, 0.56],
  china: [0.77, 0.36, 0.29],
  russia: [0.79, 0.66, 0.38],
  europe: [0.43, 0.50, 0.84],
  india: [0.82, 0.54, 0.23],
  japan: [0.84, 0.78, 0.69],
  other: [0.56, 0.59, 0.65],
};

export function normalizeState(code: string): string {
  const clean = code.trim().toUpperCase();
  if (!clean || clean === '-') return '';
  return ALIAS[clean] ?? clean;
}

/** L’État qui exploite le pas de tir, pas le pays où il se trouve. */
export function siteOperator(siteId: string, stateCode: string, parent: string): string {
  if (siteId === 'CSG' || siteId === 'HMG') return 'F';
  const parentState = normalizeState(parent);
  if (parentState === 'F') return 'F';
  return normalizeState(stateCode);
}

/** Pays du lanceur. Un Soyouz parti de Kourou reste russe. */
export function launchingState(agencyState: string, vehicle: string, year: number): string {
  if (RUSSIAN_VEHICLE.test(vehicle)) return year < 1992 ? 'SU' : 'RU';
  return normalizeState(agencyState);
}

export function blocOf(state: string): Bloc {
  const code = normalizeState(state);
  if (code === 'US') return 'usa';
  if (code === 'CN') return 'china';
  if (code === 'SU' || code === 'RU') return 'russia';
  if (code === 'IN') return 'india';
  if (code === 'J') return 'japan';
  if (EUROPE.has(code) || code.startsWith('I-ESA') || code.startsWith('I-ELDO') || code.startsWith('I-ESRO') || code.startsWith('I-EU')) return 'europe';
  return 'other';
}

export function campOf(state: string): Camp {
  const bloc = blocOf(state);
  if (bloc === 'usa' || bloc === 'europe' || bloc === 'japan' || WEST_OTHER.has(normalizeState(state))) return 'west';
  if (bloc === 'china' || bloc === 'russia') return 'east';
  return 'rest';
}

/** Nuance stable autour du violet européen, une par pays. */
export function stateColor(state: string): [number, number, number] {
  const bloc = blocOf(state);
  const base = BLOC_COLOR[bloc];
  if (bloc !== 'europe') return base;
  let hash = 0;
  for (const char of normalizeState(state)) hash = (hash * 33 + char.charCodeAt(0)) % 7;
  const shift = (hash - 3) * 0.045;
  return [
    Math.min(1, Math.max(0, base[0] + shift)),
    Math.min(1, Math.max(0, base[1] + shift * 0.4)),
    Math.min(1, Math.max(0, base[2] - shift * 0.25)),
  ];
}

export const LAUNCH_EPOCH_YEAR = 1957;

export function monthIndex(year: number, month: number): number {
  return (year - LAUNCH_EPOCH_YEAR) * 12 + (month - 1);
}

export function indexToParts(index: number): { year: number; month: number } {
  const year = LAUNCH_EPOCH_YEAR + Math.floor(index / 12);
  const month = (index % 12) + 1;
  return { year, month };
}
