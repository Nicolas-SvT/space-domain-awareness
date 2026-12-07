import type { CatalogObject, GroupId } from './types.ts';

/** Groupes GP CelesTrak utilisés par le visualiseur. L’ordre est celui du rafraîchissement. */
export const ORBIT_SOURCES: { id: GroupId; group: string }[] = [
  { id: 'actifs', group: 'active' },
  { id: 'stations', group: 'stations' },
  { id: 'gnss', group: 'gnss' },
  { id: 'geo', group: 'geo' },
  { id: 'debris', group: 'iridium-33-debris' },
  { id: 'debris', group: 'cosmos-2251-debris' },
  { id: 'debris', group: 'fengyun-1c-debris' },
];

/** Ne pas recontacter CelesTrak pour le même groupe avant ce délai. */
export const CELESTRAK_MIN_INTERVAL_MS = 2 * 60 * 60 * 1000;

/** Au-delà, l’interface signale des données orbitales anciennes. */
export const ORBIT_STALE_MS = 3 * 24 * 60 * 60 * 1000;

/** Durée de cache CDN (4 h) et fenêtre stale-while-revalidate (2 h). */
export const ORBIT_S_MAXAGE_SEC = 4 * 60 * 60;
export const ORBIT_SWR_SEC = 2 * 60 * 60;

export const CELESTRAK_USER_AGENT = 'sda-visualizer/1.0 (JNS public demo; cached orbit proxy)';

export interface OrbitPayload {
  group: string;
  fetched: string;
  format: 'tle';
  tle: string;
}

export interface OrbitProxyResult {
  status: number;
  cache: 'public' | 'none';
  body: OrbitPayload | { error: string };
}

const ALLOWED = new Set(ORBIT_SOURCES.map((source) => source.group));

export function isOrbitGroup(group: string): boolean {
  return ALLOWED.has(group);
}

export function celestrakGroupUrl(group: string): string {
  return `https://celestrak.org/NORAD/elements/gp.php?GROUP=${encodeURIComponent(group)}&FORMAT=tle`;
}

/** Fichier statique d’un groupe, servi à la place de `/api/orbits?group=`. */
export function orbitStaticPath(group: string): string {
  return `data/orbits/${group}.json`;
}

export const ORBIT_MANIFEST_PATH = 'data/orbits.json';

export interface OrbitManifest {
  mode: 'groups';
  groups: string[];
  fetched: string;
}

export function readOrbitManifest(value: unknown): OrbitManifest | null {
  if (!value || typeof value !== 'object') return null;
  const record = value as Record<string, unknown>;
  if (record.mode !== 'groups' || !Array.isArray(record.groups) || record.groups.length === 0) return null;
  const groups = record.groups.filter((group): group is string => typeof group === 'string' && isOrbitGroup(group));
  if (groups.length !== record.groups.length) return null;
  if (typeof record.fetched !== 'string' || Number.isNaN(Date.parse(record.fetched))) return null;
  return { mode: 'groups', groups, fetched: record.fetched };
}

export function orbitCacheHeaders(cache: 'public' | 'none'): Record<string, string> {
  if (cache === 'none') return { 'Cache-Control': 'no-store' };
  const shared = `public, s-maxage=${ORBIT_S_MAXAGE_SEC}, stale-while-revalidate=${ORBIT_SWR_SEC}`;
  return {
    'Cache-Control': `public, max-age=0, s-maxage=${ORBIT_S_MAXAGE_SEC}, stale-while-revalidate=${ORBIT_SWR_SEC}`,
    'CDN-Cache-Control': shared,
    'Vercel-CDN-Cache-Control': shared,
  };
}

export function looksLikeTle(text: string): boolean {
  return text.includes('\n1 ') || text.startsWith('1 ') || text.includes('1 ')
    ? text.includes('2 ')
    : false;
}

/** Réponse du point d’accès. Seul un TLE valide est mis en cache. */
export function orbitProxyResult(input: {
  group: string;
  extraParams: boolean;
  upstreamStatus: number;
  body: string;
  now?: Date;
}): OrbitProxyResult {
  if (input.extraParams || !isOrbitGroup(input.group)) {
    return { status: 400, cache: 'none', body: { error: 'groupe inconnu' } };
  }
  if (input.upstreamStatus !== 200 || !looksLikeTle(input.body)) {
    return { status: 502, cache: 'none', body: { error: 'CelesTrak indisponible' } };
  }
  const now = input.now ?? new Date();
  return {
    status: 200,
    cache: 'public',
    body: {
      group: input.group,
      fetched: now.toISOString(),
      format: 'tle',
      tle: input.body,
    },
  };
}

export function readOrbitPayload(value: unknown): OrbitPayload | null {
  if (!value || typeof value !== 'object') return null;
  const record = value as Record<string, unknown>;
  if (typeof record.group !== 'string' || !isOrbitGroup(record.group)) return null;
  if (typeof record.fetched !== 'string' || Number.isNaN(Date.parse(record.fetched))) return null;
  if (record.format !== 'tle' || typeof record.tle !== 'string' || !looksLikeTle(record.tle)) return null;
  return { group: record.group, fetched: record.fetched, format: 'tle', tle: record.tle };
}

export function parseTle(text: string): { n: string; id: number; l1: string; l2: string }[] {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
  const out: { n: string; id: number; l1: string; l2: string }[] = [];
  let i = 0;
  while (i < lines.length) {
    if (lines[i].startsWith('1 ') && lines[i + 1]?.startsWith('2 ')) {
      const l1 = lines[i];
      const l2 = lines[i + 1];
      const id = Number(l1.slice(2, 7));
      out.push({ n: `NORAD ${id}`, id, l1, l2 });
      i += 2;
      continue;
    }
    if (lines[i + 1]?.startsWith('1 ') && lines[i + 2]?.startsWith('2 ')) {
      const l1 = lines[i + 1];
      const l2 = lines[i + 2];
      const id = Number(l1.slice(2, 7));
      out.push({ n: lines[i].replace(/\s+/g, ' ').trim(), id, l1, l2 });
      i += 3;
      continue;
    }
    i += 1;
  }
  return out;
}

/** Fusionne des groupes TLE. Un nom réel remplace un libellé « NORAD n ». */
export function mergeTleGroups(parts: { id: GroupId; text: string }[]): CatalogObject[] {
  const byId = new Map<number, CatalogObject>();
  for (const part of parts) {
    for (const obj of parseTle(part.text)) {
      if (!Number.isFinite(obj.id) || obj.id <= 0) continue;
      const existing = byId.get(obj.id);
      if (existing) {
        if (!existing.g.includes(part.id)) existing.g.push(part.id);
        if (obj.n && !obj.n.startsWith('NORAD ')) existing.n = obj.n;
      } else {
        byId.set(obj.id, { n: obj.n, id: obj.id, g: [part.id], l1: obj.l1, l2: obj.l2 });
      }
    }
  }
  return [...byId.values()].sort((a, b) => a.id - b.id);
}
