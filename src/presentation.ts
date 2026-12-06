import type { ColorMode, GroupId, Regime, SatObject } from './types.ts';

const teal = [0 / 255, 180 / 255, 216 / 255] as [number, number, number];
const tealSoft = [94 / 255, 200 / 255, 222 / 255] as [number, number, number];
const gold = [201 / 255, 169 / 255, 97 / 255] as [number, number, number];
const goldSoft = [228 / 255, 213 / 255, 168 / 255] as [number, number, number];
const graphite = [142 / 255, 151 / 255, 166 / 255] as [number, number, number];

export const REGIME_COLOR: Record<Regime, [number, number, number]> = {
  LEO: teal,
  MEO: gold,
  GEO: goldSoft,
  HEO: graphite,
};

export const GROUP_COLOR: Record<GroupId, [number, number, number]> = {
  actifs: teal,
  stations: gold,
  gnss: tealSoft,
  geo: goldSoft,
  debris: graphite,
};

export const REGIME_HINT: Record<Regime, string> = {
  LEO: 'orbite basse',
  MEO: 'orbite moyenne',
  GEO: 'géosynchrone',
  HEO: 'haute excentrique',
};

export const GROUP_LABEL: Record<GroupId, string> = {
  actifs: 'Actifs',
  stations: 'Stations',
  gnss: 'GNSS',
  geo: 'Ceinture GEO',
  debris: 'Débris',
};

const GROUP_PRIORITY: GroupId[] = ['stations', 'debris', 'gnss', 'geo', 'actifs'];

export function primaryGroup(groups: GroupId[]): GroupId {
  for (const id of GROUP_PRIORITY) {
    if (groups.includes(id)) return id;
  }
  return 'actifs';
}

export function colorOf(sat: SatObject, mode: ColorMode): [number, number, number] {
  if (mode === 'categorie') return GROUP_COLOR[primaryGroup(sat.g)];
  return REGIME_COLOR[sat.regime];
}

export function regimeLabel(sat: Pick<SatObject, 'regime' | 'inclinationDeg'>): string {
  if (sat.regime === 'GEO' && sat.inclinationDeg >= 5) return 'GEO inclinée';
  if (sat.regime === 'LEO') return 'LEO — orbite basse';
  if (sat.regime === 'MEO') return 'MEO — orbite moyenne';
  if (sat.regime === 'GEO') return 'GEO — géosynchrone';
  return 'HEO — orbite haute excentrique';
}

export function cssColor(rgb: [number, number, number]): string {
  const hex = (c: number) => Math.round(c * 255).toString(16).padStart(2, '0');
  return `#${hex(rgb[0])}${hex(rgb[1])}${hex(rgb[2])}`;
}
