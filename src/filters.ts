import type { FilterState, SatObject } from './types.ts';

export function matchesQuery(sat: SatObject, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  if (sat.n.toLowerCase().includes(q)) return true;
  const digits = q.replace(/\s+/g, '');
  return String(sat.id).includes(digits);
}

export function objectVisible(sat: SatObject, filters: FilterState, propagated: boolean): boolean {
  if (!propagated) return false;
  if (!filters.regimes[sat.regime]) return false;
  if (!sat.g.some((group) => filters.groups[group])) return false;
  if (filters.siteNorads && !filters.siteNorads.has(sat.id)) return false;
  return matchesQuery(sat, filters.query);
}

export function searchRank(sat: SatObject, query: string): number {
  const q = query.trim().toLowerCase();
  const id = String(sat.id);
  const digits = q.replace(/\s+/g, '');
  if (id === digits) return 0;
  if (digits && id.startsWith(digits)) return 1;
  const name = sat.n.toLowerCase();
  if (name.startsWith(q)) return 2;
  if (name.includes(q)) return 3;
  return 4;
}
