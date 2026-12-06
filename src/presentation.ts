import type { ColorMode, GroupId, Regime, SatObject } from './types.ts';

export const REGIME_COLOR: Record<Regime, [number, number, number]> = {
  LEO: [94 / 255, 177 / 255, 232 / 255],
  MEO: [224 / 255, 161 / 255, 90 / 255],
  GEO: [111 / 255, 191 / 255, 155 / 255],
  HEO: [197 / 255, 139 / 255, 208 / 255],
};

export const GROUP_COLOR: Record<GroupId, [number, number, number]> = {
  actifs: [143 / 255, 180 / 255, 214 / 255],
  stations: [224 / 255, 122 / 255, 106 / 255],
  gnss: [224 / 255, 161 / 255, 90 / 255],
  geo: [111 / 255, 191 / 255, 155 / 255],
  debris: [196 / 255, 122 / 255, 114 / 255],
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
