import * as satellite from 'satellite.js';
import type { SatRec } from 'satellite.js';
import { elementsFromSatrec } from './regime.ts';
import type { CatalogFile, CatalogObject, GroupId, SatObject } from './types.ts';
import { GROUPS } from './types.ts';

const LIVE_SOURCES: { id: GroupId; group: string }[] = [
  { id: 'actifs', group: 'active' },
  { id: 'stations', group: 'stations' },
  { id: 'gnss', group: 'gnss' },
  { id: 'geo', group: 'geo' },
  { id: 'debris', group: 'iridium-33-debris' },
  { id: 'debris', group: 'cosmos-2251-debris' },
  { id: 'debris', group: 'fengyun-1c-debris' },
];

export function asset(path: string): string {
  return `${import.meta.env.BASE_URL}${path.replace(/^\//, '')}`;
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

export async function loadLive(timeoutMs = 20000): Promise<CatalogFile> {
  const byId = new Map<number, CatalogObject>();
  const failures: string[] = [];
  await Promise.all(
    LIVE_SOURCES.map(async (source) => {
      const url = `https://celestrak.org/NORAD/elements/gp.php?GROUP=${encodeURIComponent(source.group)}&FORMAT=tle`;
      try {
        const response = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const text = await response.text();
        if (!text.includes('1 ') || !text.includes('2 ')) throw new Error('format inattendu');
        for (const obj of parseTle(text)) {
          if (!Number.isFinite(obj.id) || obj.id <= 0) continue;
          const existing = byId.get(obj.id);
          if (existing) {
            if (!existing.g.includes(source.id)) existing.g.push(source.id);
            if (!obj.n.startsWith('NORAD ')) existing.n = obj.n;
          } else {
            byId.set(obj.id, { n: obj.n, id: obj.id, g: [source.id], l1: obj.l1, l2: obj.l2 });
          }
        }
      } catch (error) {
        failures.push(`${source.group}: ${error instanceof Error ? error.message : 'échec'}`);
      }
    }),
  );
  const objects = [...byId.values()].sort((a, b) => a.id - b.id);
  if (objects.length < 1000) {
    throw new Error(failures[0] ?? 'catalogue direct trop petit');
  }
  return {
    generated: new Date().toISOString(),
    source: failures.length ? 'CelesTrak GP (partiel)' : 'CelesTrak GP (direct)',
    objects,
  };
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
