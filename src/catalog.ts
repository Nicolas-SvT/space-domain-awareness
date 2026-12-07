import * as satellite from 'satellite.js';
import type { SatRec } from 'satellite.js';
import {
  CELESTRAK_MIN_INTERVAL_MS,
  CELESTRAK_USER_AGENT,
  ORBIT_MANIFEST_PATH,
  ORBIT_SOURCES,
  celestrakGroupUrl,
  mergeTleGroups,
  orbitStaticPath,
  readOrbitManifest,
  readOrbitPayload,
} from './orbits.ts';
import { elementsFromSatrec } from './regime.ts';
import type { CatalogFile, GroupId, SatObject } from './types.ts';
import { GROUPS } from './types.ts';

export function asset(path: string): string {
  return `${import.meta.env.BASE_URL}${path.replace(/^\//, '')}`;
}

function isGroupId(value: string): value is GroupId {
  return (GROUPS as string[]).includes(value);
}

export async function loadFallback(): Promise<CatalogFile> {
  const response = await fetch(asset('data/catalog.json'));
  if (!response.ok) throw new Error(`catalogue embarqué (${response.status})`);
  const data = (await response.json()) as CatalogFile;
  if (!data.objects?.length) throw new Error('catalogue embarqué vide');
  return data;
}

const directCache = new Map<string, { at: number; tle: string }>();

function rememberDirect(group: string, tle: string, at: number): void {
  directCache.set(group, { at, tle });
  try {
    sessionStorage.setItem(`sda-tle:${group}`, JSON.stringify({ at, tle }));
  } catch {
    // sessionStorage peut être indisponible ou plein.
  }
}

function recallDirect(group: string, now: number): { at: number; tle: string } | null {
  const memory = directCache.get(group);
  if (memory && now - memory.at < CELESTRAK_MIN_INTERVAL_MS) return memory;
  try {
    const raw = sessionStorage.getItem(`sda-tle:${group}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { at?: unknown; tle?: unknown };
    if (typeof parsed.at !== 'number' || typeof parsed.tle !== 'string') return null;
    if (now - parsed.at >= CELESTRAK_MIN_INTERVAL_MS) return null;
    const hit = { at: parsed.at, tle: parsed.tle };
    directCache.set(group, hit);
    return hit;
  } catch {
    return null;
  }
}

async function fetchDirectGroup(group: string, timeoutMs: number): Promise<{ text: string; fetched: string }> {
  const now = Date.now();
  const cached = recallDirect(group, now);
  if (cached) return { text: cached.tle, fetched: new Date(cached.at).toISOString() };
  const response = await fetch(celestrakGroupUrl(group), {
    signal: AbortSignal.timeout(timeoutMs),
    headers: { 'User-Agent': CELESTRAK_USER_AGENT, Accept: 'text/plain' },
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const text = await response.text();
  if (!text.includes('1 ') || !text.includes('2 ')) throw new Error('format inattendu');
  rememberDirect(group, text, now);
  return { text, fetched: new Date(now).toISOString() };
}

async function loadGroups(
  load: (source: (typeof ORBIT_SOURCES)[number]) => Promise<{ text: string; fetched: string }>,
  sourceLabel: { full: string; partial: string },
): Promise<CatalogFile> {
  const parts: { id: GroupId; text: string; fetched: string }[] = [];
  const failures: string[] = [];
  await Promise.all(
    ORBIT_SOURCES.map(async (source) => {
      try {
        const result = await load(source);
        parts.push({ id: source.id, text: result.text, fetched: result.fetched });
      } catch (error) {
        failures.push(`${source.group}: ${error instanceof Error ? error.message : 'échec'}`);
      }
    }),
  );
  const objects = mergeTleGroups(parts);
  if (objects.length < 1000) throw new Error(failures[0] ?? 'catalogue trop petit');
  const stamps = parts.map((part) => Date.parse(part.fetched)).filter((stamp) => !Number.isNaN(stamp));
  return {
    generated: new Date(stamps.length ? Math.min(...stamps) : Date.now()).toISOString(),
    source: failures.length ? sourceLabel.partial : sourceLabel.full,
    objects,
  };
}

/** Groupes écrits au build. Échoue si le manifeste manque, pour laisser l’instantané s’afficher. */
export async function loadFromStatic(timeoutMs = 20000): Promise<CatalogFile> {
  const manifestResponse = await fetch(asset(ORBIT_MANIFEST_PATH), { signal: AbortSignal.timeout(timeoutMs) });
  if (!manifestResponse.ok) throw new Error(`manifeste orbital (${manifestResponse.status})`);
  const manifest = readOrbitManifest(await manifestResponse.json());
  if (!manifest) throw new Error('manifeste orbital inattendu');
  const wanted = new Set(manifest.groups);
  return loadGroups(async (source) => {
    if (!wanted.has(source.group)) throw new Error('groupe absent');
    const response = await fetch(asset(orbitStaticPath(source.group)), { signal: AbortSignal.timeout(timeoutMs) });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const payload = readOrbitPayload(await response.json());
    if (!payload || payload.group !== source.group) throw new Error('réponse inattendue');
    return { text: payload.tle, fetched: payload.fetched };
  }, { full: 'CelesTrak GP (fichier)', partial: 'CelesTrak GP (fichier partiel)' });
}

/** Copie CDN partagée. Échoue si le point d’accès est absent, pour laisser le repli s’appliquer. */
export async function loadFromApi(timeoutMs = 20000): Promise<CatalogFile> {
  return loadGroups(async (source) => {
    const url = new URL('/api/orbits', window.location.origin);
    url.searchParams.set('group', source.group);
    const response = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const payload = readOrbitPayload(await response.json());
    if (!payload || payload.group !== source.group) throw new Error('réponse inattendue');
    return { text: payload.tle, fetched: payload.fetched };
  }, { full: 'CelesTrak GP (cache)', partial: 'CelesTrak GP (cache partiel)' });
}

/** CelesTrak direct. Réservé au serveur de développement, avec un souvenir de 2 heures par groupe. */
export async function loadLive(timeoutMs = 20000): Promise<CatalogFile> {
  return loadGroups(
    (source) => fetchDirectGroup(source.group, timeoutMs),
    { full: 'CelesTrak GP (direct)', partial: 'CelesTrak GP (partiel)' },
  );
}

/**
 * Pages (`VITE_DATA_SOURCE=static`) : fichiers générés au build.
 * Autres hôtes : le point d’accès, puis l’instantané déjà affiché.
 * Développement sans Pages : le point d’accès, sinon CelesTrak direct.
 */
export async function loadPublished(timeoutMs = 20000): Promise<CatalogFile> {
  if (import.meta.env.VITE_DATA_SOURCE === 'static') return loadFromStatic(timeoutMs);
  try {
    return await loadFromApi(timeoutMs);
  } catch (error) {
    if (import.meta.env.DEV) return loadLive(timeoutMs);
    throw error instanceof Error ? error : new Error('cache indisponible');
  }
}

export interface BuiltCatalog {
  objects: SatObject[];
  satrecs: SatRec[];
  generated: string;
  source: string;
}

export function buildCatalog(file: CatalogFile): BuiltCatalog {
  const objects: SatObject[] = [];
  const satrecs: SatRec[] = [];
  for (const raw of file.objects) {
    const groups = raw.g.filter(isGroupId);
    if (!groups.length || !raw.l1 || !raw.l2) continue;
    let satrec: SatRec;
    try {
      satrec = satellite.twoline2satrec(raw.l1, raw.l2);
    } catch {
      continue;
    }
    if (!satrec.no || satrec.no <= 0 || !Number.isFinite(satrec.no)) continue;
    let elements;
    try {
      elements = elementsFromSatrec(satrec);
    } catch {
      continue;
    }
    if (!Number.isFinite(elements.periodMin) || !Number.isFinite(elements.apogeeKm)) continue;
    objects.push({
      n: raw.n.replace(/\s+/g, ' ').trim(),
      id: raw.id,
      g: groups,
      l1: raw.l1,
      l2: raw.l2,
      index: objects.length,
      ...elements,
    });
    satrecs.push(satrec);
  }
  return { objects, satrecs, generated: file.generated, source: file.source };
}
