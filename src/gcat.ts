/** Instantané GCAT, joint par numéro NORAD. Aucun appel vers planet4589.org au runtime. */

export interface GcatFile {
  generated: string | null;
  source: string;
  count: number;
  /** Code d’organisation → [nom, pays]. */
  orgs: Record<string, [string, string]>;
  /** Code de site → nom. */
  sites: Record<string, string>;
  /** NORAD → [propriétaire, fabricant, type, statut, date, site]. Cases vides omises en fin de tableau. */
  objects: Record<string, string[]>;
}

export const EMPTY_GCAT: GcatFile = {
  generated: null,
  source: 'Jonathan McDowell, GCAT (CC-BY)',
  count: 0,
  orgs: {},
  sites: {},
  objects: {},
};

export const GCAT_HOME = 'https://planet4589.org/space/gcat/';
export const GCAT_LICENSE = 'https://creativecommons.org/licenses/by/4.0/';

export interface GcatView {
  operator: string | null;
  country: string | null;
  manufacturer: string | null;
  typeCode: string | null;
  statusCode: string | null;
  launchDate: string | null;
  launchSite: string | null;
}

export function gcatView(file: GcatFile, satno: number): GcatView | null {
  const row = file.objects[String(satno)];
  if (!row) return null;
  const owner = resolvedOrg(row[0] ?? '', file.orgs);
  const maker = resolvedOrg(row[1] ?? '', file.orgs);
  const siteCode = row[5] ?? '';
  const view: GcatView = {
    operator: owner.names,
    country: owner.countries,
    manufacturer: maker.names && maker.names !== owner.names ? maker.names : null,
    typeCode: row[2] ? row[2].trim().charAt(0).toUpperCase() : null,
    statusCode: row[3]?.trim() || null,
    launchDate: row[4]?.trim() || null,
    launchSite: (siteCode && file.sites[siteCode]) || null,
  };
  if (!view.operator && !view.manufacturer && !view.typeCode && !view.statusCode && !view.launchDate && !view.launchSite) {
    return null;
  }
  return view;
}

function resolvedOrg(raw: string, orgs: GcatFile['orgs']): { names: string | null; countries: string | null } {
  const codes = raw.split('/').map((part) => part.trim()).filter((part) => part && part !== '-');
  const names: string[] = [];
  const countries: string[] = [];
  for (const code of codes) {
    const entry = orgs[code];
    names.push(entry?.[0] || code);
    const country = entry?.[1]?.trim();
    if (country && !countries.includes(country)) countries.push(country);
  }
  return {
    names: names.length ? names.join(' · ') : null,
    countries: countries.length ? countries.join(' · ') : null,
  };
}

/** Première ligne d’en-tête `#Col\t...` et les lignes de données. */
export function parseTsv(text: string, headerCell: string): { columns: string[]; rows: string[][] } {
  const columns: string[] = [];
  const rows: string[][] = [];
  let ready = false;
  for (const line of text.split(/\r?\n/)) {
    if (!line.trim()) continue;
    if (line.startsWith('#')) {
      if (ready) continue;
      const cells = line.slice(1).split('\t').map((cell) => cell.trim());
      if (cells[0] === headerCell) {
        columns.push(...cells);
        ready = true;
      }
      continue;
    }
    if (!ready) continue;
    rows.push(line.split('\t').map((cell) => cell.trim()));
  }
  return { columns, rows };
}

export function columnIndex(columns: string[], name: string): number {
  const index = columns.indexOf(name);
  if (index < 0) throw new Error(`colonne GCAT manquante : ${name}`);
  return index;
}

export function cleanGcatDate(raw: string): string | null {
  const cleaned = raw.replace(/\?/g, '').replace(/\s+/g, ' ').trim();
  if (!cleaned || cleaned === '-') return null;
  const match = cleaned.match(/^(\d{4}\s+[A-Za-z]+\s+\d{1,2})/);
  return (match ? match[1] : cleaned).replace(/\s+/g, ' ');
}

export function noradNumber(raw: string): number | null {
  if (!raw || raw === '-' || /[A-Za-z]/.test(raw)) return null;
  const value = Number(raw);
  return Number.isInteger(value) && value > 0 ? value : null;
}
