import { blocOf, campOf, monthIndex, type Bloc, type Camp } from './blocs.ts';

export interface LaunchSite {
  id: string;
  name: string;
  lat: number;
  lon: number;
  /** État qui exploite le site. */
  state: string;
  /** Tous les codes GCAT regroupés sur ce point. */
  codes: string[];
  ghost?: 1;
}

export interface LaunchFile {
  generated: string | null;
  source: string;
  /** [mois depuis 1957-01, index de site, index d’État lanceur, index d’État propriétaire, drapeaux]. */
  rows: number[][];
  states: string[];
  sites: LaunchSite[];
  upcoming?: UpcomingLaunch[];
}

export interface UpcomingLaunch {
  name: string;
  net: string;
  lat: number;
  lon: number;
  state: string;
  confidence: 'high' | 'med' | 'low';
  pad: string;
}

export const EMPTY_LAUNCHES: LaunchFile = {
  generated: null,
  source: 'GCAT',
  rows: [],
  states: [],
  sites: [],
};

export type LaunchReading = 'site' | 'state' | 'owner';

export interface LaunchQuery {
  start: number;
  end: number;
  reading: LaunchReading;
  military: boolean;
  failures: boolean;
  entrants: boolean;
  camps: Camp[];
}

export interface ColumnSegment {
  state: string;
  bloc: Bloc;
  count: number;
}

export interface SiteColumn {
  site: LaunchSite;
  total: number;
  segments: ColumnSegment[];
}

const FAIL = 1;
const MILITARY = 2;
const ENTRANT = 4;

export function aggregate(file: LaunchFile, query: LaunchQuery): { columns: SiteColumn[]; byBloc: Record<Bloc, number>; timeline: { label: string; byBloc: Record<Bloc, number> }[] } {
  const empty = (): Record<Bloc, number> => ({ usa: 0, china: 0, russia: 0, europe: 0, india: 0, japan: 0, other: 0 });
  const bySite = new Map<number, Map<string, number>>();
  const byBloc = empty();
  const span = Math.max(1, query.end - query.start);
  const buckets = Math.min(12, Math.max(4, Math.ceil(span / 12)));
  const timeline = Array.from({ length: buckets }, (_, index) => {
    const at = query.start + Math.floor((index * span) / buckets);
    const year = 1957 + Math.floor(at / 12);
    return { label: String(year), byBloc: empty() };
  });
  for (const row of file.rows) {
    const time = row[0] ?? 0;
    if (time < query.start || time > query.end) continue;
    const flags = row[4] ?? 0;
    if (query.military && (flags & MILITARY) === 0) continue;
    if (query.failures && (flags & FAIL) === 0) continue;
    if (query.entrants && (flags & ENTRANT) === 0) continue;
    const siteIndex = row[1] ?? 0;
    const state = stateFor(file, row, query.reading);
    if (query.camps.length && !query.camps.includes(campOf(state))) continue;
    const bloc = blocOf(state);
    byBloc[bloc] += 1;
    const bucket = Math.min(buckets - 1, Math.floor(((time - query.start) / span) * buckets));
    timeline[bucket].byBloc[bloc] += 1;
    let counts = bySite.get(siteIndex);
    if (!counts) {
      counts = new Map();
      bySite.set(siteIndex, counts);
    }
    counts.set(state, (counts.get(state) ?? 0) + 1);
  }
  const columns: SiteColumn[] = [];
  for (const [siteIndex, counts] of bySite) {
    const site = file.sites[siteIndex];
    if (!site) continue;
    const segments: ColumnSegment[] = [...counts.entries()]
      .map(([state, count]) => ({ state, bloc: blocOf(state), count }))
      .sort((a, b) => b.count - a.count);
    const total = segments.reduce((sum, segment) => sum + segment.count, 0);
    if (total > 0) columns.push({ site, total, segments });
  }
  columns.sort((a, b) => b.total - a.total);
  return { columns, byBloc, timeline };
}

function stateFor(file: LaunchFile, row: number[], reading: LaunchReading): string {
  if (reading === 'site') return file.sites[row[1] ?? 0]?.state ?? '';
  if (reading === 'owner') return file.states[row[3] ?? 0] ?? '';
  return file.states[row[2] ?? 0] ?? '';
}

export function presetRange(preset: 'cold' | 'post' | 'new' | 'year', now = new Date()): { start: number; end: number } {
  if (preset === 'cold') return { start: monthIndex(1957, 1), end: monthIndex(1991, 12) };
  if (preset === 'post') return { start: monthIndex(1992, 1), end: monthIndex(2009, 12) };
  if (preset === 'new') return { start: monthIndex(2010, 1), end: monthIndex(now.getUTCFullYear(), now.getUTCMonth() + 1) };
  const end = monthIndex(now.getUTCFullYear(), now.getUTCMonth() + 1);
  return { start: Math.max(0, end - 11), end };
}

export { FAIL, MILITARY, ENTRANT };
