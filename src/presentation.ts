import { t } from './i18n.ts';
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

export function groupLabel(id: GroupId): string {
  if (id === 'actifs') return t('group.actifs');
  if (id === 'stations') return t('group.stations');
  if (id === 'gnss') return t('group.gnss');
  if (id === 'geo') return t('group.geo');
  return t('group.debris');
}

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
  if (sat.regime === 'GEO' && sat.inclinationDeg >= 5) return t('regime.geoInclined');
  if (sat.regime === 'LEO') return t('regime.leo');
  if (sat.regime === 'MEO') return t('regime.meo');
  if (sat.regime === 'GEO') return t('regime.geo');
  return t('regime.heo');
}

export function cssColor(rgb: [number, number, number]): string {
  const hex = (c: number) => Math.round(c * 255).toString(16).padStart(2, '0');
  return `#${hex(rgb[0])}${hex(rgb[1])}${hex(rgb[2])}`;
}
