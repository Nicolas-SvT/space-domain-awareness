import type { UpcomingLaunch } from './launches.ts';
import { normalizeState } from './blocs.ts';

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
