/**
 * Instantané des lancements orbitaux GCAT et, si possible, des lancements annoncés LL2.
 *   npm run fetch-launches
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { launchingState, monthIndex, siteOperator } from '../src/blocs.ts';
import { columnIndex, parseTsv } from '../src/gcat.ts';
import type { LaunchFile, LaunchSite, UpcomingLaunch } from '../src/launches.ts';
import { parseUpcoming } from '../src/upcoming.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const outPath = join(root, 'public', 'data', 'launches.json');
const ORIGIN = 'https://planet4589.org/space/gcat/';
const UA = 'sda-visualizer/1.0 (JNS public non-commercial visualizer; GCAT CC-BY snapshot)';

const NAV = /\b(GPS|NAVSTAR|GLONASS|GALILEO|BEIDOU|BEIJDOU|NAVIC|QZSS)\b/i;

async function download(url: string): Promise<string> {
  const response = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'text/plain,application/json' } });
  if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
  return response.text();
}

function cell(row: string[], index: number): string {
  return row[index]?.trim() ?? '';
}

function usable(value: string): string {
  const trimmed = value.trim();
  return trimmed && trimmed !== '-' ? trimmed : '';
}

function yearOf(date: string): number | null {
  const year = Number(date.slice(0, 4));
  return year >= 1942 && year < 2100 ? year : null;
}

function monthOf(date: string): number {
  const names = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const found = names.findIndex((name) => date.includes(name));
  return found >= 0 ? found + 1 : 1;
}

async function main(): Promise<void> {
  console.log('téléchargement GCAT…');
  const [launchText, orgText, siteText, satText] = await Promise.all([
    download(ORIGIN + 'tsv/launch/launch.tsv'),
    download(ORIGIN + 'tsv/tables/orgs.tsv'),
    download(ORIGIN + 'tsv/tables/sites.tsv'),
    download(ORIGIN + 'tsv/cat/satcat.tsv'),
  ]);

  const orgs = parseTsv(orgText, 'Code');
  const orgState = new Map<string, string>();
  const orgClass = new Map<string, string>();
  const iCode = columnIndex(orgs.columns, 'Code');
  const iState = columnIndex(orgs.columns, 'StateCode');
  const iClass = columnIndex(orgs.columns, 'Class');
  for (const row of orgs.rows) {
    const code = cell(row, iCode);
    if (!code) continue;
    orgState.set(code, cell(row, iState));
    orgClass.set(code, cell(row, iClass));
  }

  const sitesTable = parseTsv(siteText, 'Site');
  const s = (name: string) => columnIndex(sitesTable.columns, name);
  const siteInfo = new Map<string, { name: string; lat: number; lon: number; state: string; start: number }>();
  for (const row of sitesTable.rows) {
    const id = cell(row, s('Site'));
    const lat = Number(cell(row, s('Latitude')));
    const lon = Number(cell(row, s('Longitude')));
    if (!id || !Number.isFinite(lat) || !Number.isFinite(lon)) continue;
    if (Math.abs(lat) > 90 || Math.abs(lon) > 180) continue;
    const start = yearOf(cell(row, s('TStart'))) ?? 0;
    siteInfo.set(id, {
      name: usable(cell(row, s('ShortName'))) || usable(cell(row, s('Name'))) || id,
      lat,
      lon,
      state: siteOperator(id, cell(row, s('StateCode')), cell(row, s('Parent'))),
      start,
    });
  }
  if (!siteInfo.has('SAXA')) {
    siteInfo.set('SAXA', { name: 'SaxaVord', lat: 60.818, lon: -0.825, state: 'UK', start: 2024 });
  }

  const sat = parseTsv(satText, 'JCAT');
  const p = (name: string) => columnIndex(sat.columns, name);
  const ownerByTag = new Map<string, { state: string; defense: boolean }>();
  for (const row of sat.rows) {
    if (!cell(row, p('Type')).startsWith('P')) continue;
    const tag = cell(row, p('Launch_Tag'));
    if (!tag || ownerByTag.has(tag)) continue;
    const owner = cell(row, p('Owner')).split('/')[0]?.trim() ?? '';
    const state = siteOperator('', cell(row, p('State')), '') || (owner ? siteOperator('', orgState.get(owner) ?? '', '') : '');
    ownerByTag.set(tag, { state, defense: orgClass.get(owner) === 'D' });
  }

  const launches = parseTsv(launchText, 'Launch_Tag');
  const c = (name: string) => columnIndex(launches.columns, name);
  type Draft = { t: number; site: string; launcher: string; owner: string; fail: boolean; military: boolean; success: boolean };
  const drafts: Draft[] = [];
  for (const row of launches.rows) {
    const category = cell(row, c('Category'));
    if (!category.startsWith('Sat')) continue;
    const year = yearOf(cell(row, c('Launch_Date')));
    if (!year) continue;
    const site = cell(row, c('Launch_Site'));
    if (!siteInfo.has(site)) continue;
    const agency = cell(row, c('Agency')).split('/')[0]?.trim() ?? '';
    const agencyState = siteOperator('', orgState.get(agency) ?? '', '');
    const vehicle = cell(row, c('LV_Type'));
    const launcher = launchingState(agencyState, vehicle, year);
    const payload = ownerByTag.get(cell(row, c('Launch_Tag')));
    const owner = payload?.state || launcher;
    const failCode = cell(row, c('FailCode'));
    const fail = failCode !== '' && failCode !== '-';
    const mission = cell(row, c('Mission'));
    const military = Boolean(payload?.defense) || NAV.test(mission) || orgClass.get(agency) === 'D';
    drafts.push({
      t: monthIndex(year, monthOf(cell(row, c('Launch_Date')))),
      site,
      launcher,
      owner,
      fail,
      military,
      success: !fail,
    });
  }
  drafts.sort((a, b) => a.t - b.t);
  const seen = new Set<string>();
  for (const draft of drafts) {
    if (!draft.success || !draft.launcher || seen.has(draft.launcher)) continue;
    seen.add(draft.launcher);
    (draft as Draft & { first?: boolean }).first = true;
  }

  const used = new Map<string, number>();
  for (const draft of drafts) used.set(draft.site, (used.get(draft.site) ?? 0) + 1);
  const clusters = new Map<string, LaunchSite>();
  const codeToCluster = new Map<string, string>();
  const ranked = [...used.entries()].sort((a, b) => b[1] - a[1]);
  for (const [code] of ranked) {
    const info = siteInfo.get(code);
    if (!info) continue;
    let host: LaunchSite | undefined;
    for (const site of clusters.values()) {
      if (Math.abs(site.lat - info.lat) < 0.35 && Math.abs(site.lon - info.lon) < 0.35) {
        host = site;
        break;
      }
    }
    if (host) {
      host.codes.push(code);
      codeToCluster.set(code, host.id);
    } else {
      const site: LaunchSite = { id: code, name: info.name, lat: info.lat, lon: info.lon, state: info.state, codes: [code] };
      clusters.set(code, site);
      codeToCluster.set(code, code);
    }
  }
  for (const [code, info] of siteInfo) {
    if (used.has(code) || info.start < 2022) continue;
    if ([...clusters.values()].some((site) => Math.abs(site.lat - info.lat) < 0.5 && Math.abs(site.lon - info.lon) < 0.5)) continue;
    clusters.set(code, { id: code, name: info.name, lat: info.lat, lon: info.lon, state: info.state, codes: [code], ghost: 1 });
  }

  const sites = [...clusters.values()];
  const siteIndex = new Map(sites.map((site, index) => [site.id, index]));
  const states: string[] = [];
  const stateIndex = new Map<string, number>();
  const remember = (code: string) => {
    const key = code || 'XX';
    let index = stateIndex.get(key);
    if (index === undefined) {
      index = states.length;
      states.push(key);
      stateIndex.set(key, index);
    }
    return index;
  };
  const rows: number[][] = [];
  for (const draft of drafts) {
    const cluster = codeToCluster.get(draft.site);
    if (!cluster) continue;
    const index = siteIndex.get(cluster);
    if (index === undefined) continue;
    let flags = 0;
    if (draft.fail) flags += 1;
    if (draft.military) flags += 2;
    if ((draft as Draft & { first?: boolean }).first) flags += 4;
    rows.push([draft.t, index, remember(draft.launcher), remember(draft.owner), flags]);
  }

  let upcoming: UpcomingLaunch[] = [];
  try {
    const live = await download('https://ll.thespacedevs.com/2.2.0/launch/upcoming/?mode=detailed&limit=15');
    upcoming = parseUpcoming(JSON.parse(live));
    console.log(`LL2 : ${upcoming.length} lancements annoncés`);
  } catch (error) {
    console.log(`LL2 ignoré (${error instanceof Error ? error.message : error})`);
  }

  const file: LaunchFile & { upcoming: UpcomingLaunch[] } = {
    generated: new Date().toISOString(),
    source: 'Jonathan McDowell, GCAT (CC-BY); upcoming: Launch Library 2, The Space Devs',
    rows,
    states,
    sites,
    upcoming,
  };
  if (rows.length < 1000) throw new Error(`trop peu de lancements orbitaux (${rows.length})`);
  await mkdir(dirname(outPath), { recursive: true });
  const json = JSON.stringify(file);
  await writeFile(outPath, json);
  console.log(`Écrit ${rows.length} lancements, ${sites.length} sites (${(json.length / 1024).toFixed(0)} Kio)`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
