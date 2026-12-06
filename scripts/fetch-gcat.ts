/**
 * Écrit public/data/gcat.json à partir des TSV GCAT (CC-BY, Jonathan McDowell).
 * Ne garde que les objets du catalogue orbital, et seulement les champs de la fiche.
 *
 *   npm run fetch-gcat
 */
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cleanGcatDate, columnIndex, noradNumber, parseTsv, type GcatFile } from '../src/gcat.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const catalogPath = join(root, 'public', 'data', 'catalog.json');
const outPath = join(root, 'public', 'data', 'gcat.json');
const ORIGIN = 'https://planet4589.org/space/gcat/';
const UA = 'sda-visualizer/1.0 (GCAT static snapshot; CC-BY; educational)';

const FILES = {
  satcat: 'tsv/cat/satcat.tsv',
  orgs: 'tsv/tables/orgs.tsv',
  launch: 'tsv/launch/launch.tsv',
  sites: 'tsv/tables/sites.tsv',
} as const;

async function download(path: string): Promise<string> {
  const response = await fetch(ORIGIN + path, { headers: { 'User-Agent': UA, Accept: 'text/plain' } });
  if (!response.ok) throw new Error(`${path}: HTTP ${response.status}`);
  return response.text();
}

function cell(row: string[], index: number): string {
  return row[index]?.trim() ?? '';
}

function textOrEmpty(value: string): string {
  const trimmed = value.trim();
  return trimmed && trimmed !== '-' ? trimmed : '';
}

async function main(): Promise<void> {
  const catalog = JSON.parse(await readFile(catalogPath, 'utf8')) as { objects?: { id: number }[] };
  const wanted = new Set((catalog.objects ?? []).map((object) => object.id));
  if (wanted.size < 1000) throw new Error('catalogue orbital trop petit pour filtrer GCAT');

  console.log('téléchargement des TSV GCAT…');
  const [satcatText, orgsText, launchText, sitesText] = await Promise.all([
    download(FILES.satcat),
    download(FILES.orgs),
    download(FILES.launch),
    download(FILES.sites),
  ]);

  const orgsTable = parseTsv(orgsText, 'Code');
  const code = columnIndex(orgsTable.columns, 'Code');
  const state = columnIndex(orgsTable.columns, 'StateCode');
  const name = columnIndex(orgsTable.columns, 'Name');
  const ename = columnIndex(orgsTable.columns, 'EName');
  const short = columnIndex(orgsTable.columns, 'ShortName');
  const orgByCode = new Map<string, { name: string; state: string }>();
  for (const row of orgsTable.rows) {
    const id = cell(row, code);
    if (!id || id === '-') continue;
    const label = textOrEmpty(cell(row, ename)) || textOrEmpty(cell(row, name)) || textOrEmpty(cell(row, short)) || id;
    orgByCode.set(id, { name: label, state: cell(row, state) });
  }

  const sitesTable = parseTsv(sitesText, 'Site');
  const siteId = columnIndex(sitesTable.columns, 'Site');
  const siteName = columnIndex(sitesTable.columns, 'Name');
  const siteShort = columnIndex(sitesTable.columns, 'ShortName');
  const siteByCode = new Map<string, string>();
  for (const row of sitesTable.rows) {
    const id = cell(row, siteId);
    if (!id || id === '-') continue;
    const full = cell(row, siteName);
    const brief = cell(row, siteShort);
    siteByCode.set(id, full && full.length <= 48 ? full : brief || full || id);
  }

  const launchTable = parseTsv(launchText, 'Launch_Tag');
  const tagCol = columnIndex(launchTable.columns, 'Launch_Tag');
  const siteCol = columnIndex(launchTable.columns, 'Launch_Site');
  const siteByTag = new Map<string, string>();
  for (const row of launchTable.rows) {
    const tag = cell(row, tagCol);
    const site = cell(row, siteCol);
    if (tag && site && site !== '-' && !siteByTag.has(tag)) siteByTag.set(tag, site);
  }

  const satcat = parseTsv(satcatText, 'JCAT');
  const col = (label: string) => columnIndex(satcat.columns, label);
  const iSat = col('Satcat');
  const iTag = col('Launch_Tag');
  const iType = col('Type');
  const iDate = col('LDate');
  const iStatus = col('Status');
  const iOwner = col('Owner');
  const iMfr = col('Manufacturer');

  const objects: GcatFile['objects'] = {};
  const usedOrgs = new Set<string>();
  const usedSites = new Set<string>();
  for (const row of satcat.rows) {
    const satno = noradNumber(cell(row, iSat));
    if (satno === null || !wanted.has(satno) || objects[String(satno)]) continue;
    const owner = cell(row, iOwner);
    const maker = cell(row, iMfr);
    const type = cell(row, iType).replace(/\s+/g, ' ').trim().charAt(0).toUpperCase();
    const status = cell(row, iStatus).replace(/\s+/g, '');
    const date = cleanGcatDate(cell(row, iDate)) ?? '';
    const site = siteByTag.get(cell(row, iTag)) ?? '';
    for (const part of `${owner}/${maker}`.split('/')) {
      const id = part.trim();
      if (id && id !== '-') usedOrgs.add(id);
    }
    if (site && site !== '-') usedSites.add(site);
    const packed = [owner === '-' ? '' : owner, maker === '-' ? '' : maker, type, status, date, site];
    while (packed.length && !packed[packed.length - 1]) packed.pop();
    objects[String(satno)] = packed;
  }

  const orgs: GcatFile['orgs'] = {};
  const pending = [...usedOrgs];
  for (const id of pending) {
    const org = orgByCode.get(id);
    if (!org) continue;
    if (org.state && org.state !== '-' && !usedOrgs.has(org.state)) {
      usedOrgs.add(org.state);
      pending.push(org.state);
    }
  }
  for (const id of usedOrgs) {
    const org = orgByCode.get(id);
    if (!org) continue;
    const countryOrg = org.state ? orgByCode.get(org.state) : undefined;
    const country = countryOrg?.name && countryOrg.name !== org.name ? countryOrg.name : '';
    orgs[id] = [org.name, country];
  }

  const sites: GcatFile['sites'] = {};
  for (const id of usedSites) {
    const label = siteByCode.get(id);
    if (label) sites[id] = label;
  }

  const file: GcatFile = {
    generated: new Date().toISOString(),
    source: 'Jonathan McDowell, General Catalog of Artificial Space Objects (CC-BY)',
    count: Object.keys(objects).length,
    orgs,
    sites,
    objects,
  };
  if (file.count < 1000) throw new Error(`GCAT trop petit (${file.count}). Le fichier existant n’est pas modifié.`);
  await mkdir(dirname(outPath), { recursive: true });
  const json = JSON.stringify(file);
  await writeFile(outPath, json);
  console.log(`Écrit ${file.count} objets, ${Object.keys(orgs).length} orgs, ${Object.keys(sites).length} sites (${(json.length / 1024).toFixed(0)} Kio) → ${outPath}`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
