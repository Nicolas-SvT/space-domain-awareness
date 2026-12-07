import type { UpcomingLaunch } from './launches.ts';
import { normalizeState } from './blocs.ts';

/** Un seul appel par exécution. Le quota anonyme est de 15 requêtes par heure. */
export const LL2_UPCOMING_URL = 'https://ll.thespacedevs.com/2.2.0/launch/upcoming/?mode=detailed&limit=15';
export const LL2_USER_AGENT = 'sda-visualizer/1.0 (JNS public non-commercial visualizer)';

/** Fichier statique servi à la place de `/api/launches`. */
export const UPCOMING_STATIC_PATH = 'data/upcoming.json';

export interface UpcomingPayload {
  source: string;
  fetched: string;
  upcoming: UpcomingLaunch[];
}

interface Ll2Launch {
  name?: string;
  net?: string;
  probability?: number | null;
  status?: { abbrev?: string; name?: string };
  pad?: {
    name?: string;
    latitude?: number | string | null;
    longitude?: number | string | null;
    country_code?: string;
  };
  launch_service_provider?: { country_code?: string; name?: string };
}

export function parseUpcoming(payload: unknown): UpcomingLaunch[] {
  const results = (payload as { results?: Ll2Launch[] } | null)?.results;
  if (!Array.isArray(results)) return [];
  const launches: UpcomingLaunch[] = [];
  for (const item of results) {
    const lat = Number(item.pad?.latitude);
    const lon = Number(item.pad?.longitude);
    if (!item.name || !item.net || !Number.isFinite(lat) || !Number.isFinite(lon)) continue;
    launches.push({
      name: item.name,
      net: item.net,
      lat,
      lon,
      state: normalizeState(item.launch_service_provider?.country_code || item.pad?.country_code || ''),
      confidence: confidenceOf(item),
      pad: item.pad?.name || '',
    });
  }
  return launches;
}

export function readUpcomingPayload(value: unknown): UpcomingPayload | null {
  if (!value || typeof value !== 'object') return null;
  const record = value as Record<string, unknown>;
  if (typeof record.fetched !== 'string' || Number.isNaN(Date.parse(record.fetched))) return null;
  if (!Array.isArray(record.upcoming)) return null;
  const upcoming: UpcomingLaunch[] = [];
  for (const item of record.upcoming) {
    if (!item || typeof item !== 'object') continue;
    const row = item as Partial<UpcomingLaunch>;
    if (typeof row.name !== 'string' || typeof row.net !== 'string') continue;
    if (typeof row.lat !== 'number' || typeof row.lon !== 'number') continue;
    if (!Number.isFinite(row.lat) || !Number.isFinite(row.lon)) continue;
    if (row.confidence !== 'high' && row.confidence !== 'med' && row.confidence !== 'low') continue;
    upcoming.push({
      name: row.name,
      net: row.net,
      lat: row.lat,
      lon: row.lon,
      state: typeof row.state === 'string' ? row.state : '',
      confidence: row.confidence,
      pad: typeof row.pad === 'string' ? row.pad : '',
    });
  }
  return {
    source: typeof record.source === 'string' ? record.source : 'Launch Library 2, The Space Devs',
    fetched: record.fetched,
    upcoming,
  };
}

function confidenceOf(item: Ll2Launch): UpcomingLaunch['confidence'] {
  if (typeof item.probability === 'number') {
    if (item.probability >= 70) return 'high';
    if (item.probability >= 35) return 'med';
    return 'low';
  }
  const abbrev = (item.status?.abbrev || '').toLowerCase();
  if (abbrev === 'go' || abbrev === 'success') return 'high';
  if (abbrev === 'tbd' || abbrev === 'hold') return 'med';
  return 'low';
}
