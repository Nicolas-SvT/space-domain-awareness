/**
 * Instantané statique pour GitHub Pages.
 * Un groupe CelesTrak, puis un appel Launch Library 2.
 * Rien n’est redemandé si l’instantané a moins de 4 heures.
 * Un échec conserve le fichier déjà présent.
 *
 *   npm run fetch-pages-data
 */
import { access, copyFile, cp, mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PAGES_REFRESH_MIN_MS, snapshotIsFresh } from '../src/deploy.ts';
import {
  CELESTRAK_USER_AGENT,
  ORBIT_SOURCES,
  celestrakGroupUrl,
  mergeTleGroups,
  orbitProxyResult,
  readOrbitPayload,
  type OrbitManifest,
  type OrbitPayload,
} from '../src/orbits.ts';
import { LL2_UPCOMING_URL, LL2_USER_AGENT, parseUpcoming } from '../src/upcoming.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dataDir = join(root, 'public', 'data');
const cacheDir = join(root, 'data-cache');
const stampPath = join(cacheDir, '.refresh.json');
const groups = ORBIT_SOURCES.map((source) => source.group);

interface RefreshStamp {
  orbits?: string;
  upcoming?: string;
}

async function exists(path: string): Promise<boolean> {
  try {
    await access(path);
    return true;
  } catch {
    return false;
  }
}

async function readStamp(): Promise<RefreshStamp> {
  try {
    return JSON.parse(await readFile(stampPath, 'utf8')) as RefreshStamp;
  } catch {
    return {};
  }
}

async function orbitsCached(): Promise<boolean> {
  if (!(await exists(join(cacheDir, 'catalog.json')))) return false;
  if (!(await exists(join(cacheDir, 'orbits.json')))) return false;
  for (const group of groups) {
    if (!(await exists(join(cacheDir, 'orbits', `${group}.json`)))) return false;
  }
  return true;
}

async function restoreOrbits(): Promise<void> {
  await copyFile(join(cacheDir, 'catalog.json'), join(dataDir, 'catalog.json'));
  await copyFile(join(cacheDir, 'orbits.json'), join(dataDir, 'orbits.json'));
  await mkdir(join(dataDir, 'orbits'), { recursive: true });
  await cp(join(cacheDir, 'orbits'), join(dataDir, 'orbits'), { recursive: true });
}

async function mirrorOrbits(): Promise<void> {
  await mkdir(join(cacheDir, 'orbits'), { recursive: true });
  await copyFile(join(dataDir, 'catalog.json'), join(cacheDir, 'catalog.json'));
  await copyFile(join(dataDir, 'orbits.json'), join(cacheDir, 'orbits.json'));
  await cp(join(dataDir, 'orbits'), join(cacheDir, 'orbits'), { recursive: true });
}

async function fetchOrbits(now: Date): Promise<void> {
  const parts: { id: (typeof ORBIT_SOURCES)[number]['id']; text: string }[] = [];
  const payloads: OrbitPayload[] = [];
  for (const source of ORBIT_SOURCES) {
    process.stdout.write(`→ ${source.group} … `);
    const response = await fetch(celestrakGroupUrl(source.group), {
      headers: { 'User-Agent': CELESTRAK_USER_AGENT, Accept: 'text/plain' },
      signal: AbortSignal.timeout(60_000),
    });
    const body = await response.text();
    const result = orbitProxyResult({
      group: source.group,
      extraParams: false,
      upstreamStatus: response.status,
      body,
      now,
    });
    const payload = readOrbitPayload(result.body);
    if (result.status !== 200 || !payload) throw new Error(`${source.group}: refus (${result.status})`);
    payloads.push(payload);
    parts.push({ id: source.id, text: payload.tle });
    console.log('ok');
  }
  const objects = mergeTleGroups(parts);
  if (objects.length < 1000) throw new Error(`catalogue trop petit (${objects.length})`);
  await mkdir(join(dataDir, 'orbits'), { recursive: true });
  for (const payload of payloads) {
    await writeFile(join(dataDir, 'orbits', `${payload.group}.json`), JSON.stringify(payload));
  }
  const fetched = new Date(Math.min(...payloads.map((payload) => Date.parse(payload.fetched)))).toISOString();
  const manifest: OrbitManifest = { mode: 'groups', groups: payloads.map((payload) => payload.group), fetched };
  await writeFile(join(dataDir, 'orbits.json'), JSON.stringify(manifest));
  await writeFile(
    join(dataDir, 'catalog.json'),
    JSON.stringify({ generated: fetched, source: 'CelesTrak GP (instantané)', objects }),
  );
  await mirrorOrbits();
  console.log(`Écrit ${objects.length} objets, ${payloads.length} groupes`);
}

async function fetchUpcoming(now: Date): Promise<void> {
  const response = await fetch(LL2_UPCOMING_URL, {
    headers: { 'User-Agent': LL2_USER_AGENT, Accept: 'application/json' },
    signal: AbortSignal.timeout(30_000),
  });
  if (!response.ok) throw new Error(`LL2 HTTP ${response.status}`);
  const file = {
    source: 'Launch Library 2, The Space Devs',
    fetched: now.toISOString(),
    upcoming: parseUpcoming(await response.json()),
  };
  await mkdir(cacheDir, { recursive: true });
  await writeFile(join(dataDir, 'upcoming.json'), JSON.stringify(file));
  await copyFile(join(dataDir, 'upcoming.json'), join(cacheDir, 'upcoming.json'));
  console.log(`LL2 : ${file.upcoming.length} lancements annoncés`);
}

async function main(): Promise<void> {
  const now = new Date();
  const stamp = await readStamp();
  const orbitsFresh = snapshotIsFresh(stamp.orbits, now.getTime(), PAGES_REFRESH_MIN_MS) && (await orbitsCached());
  const upcomingFresh = snapshotIsFresh(stamp.upcoming, now.getTime(), PAGES_REFRESH_MIN_MS)
    && (await exists(join(cacheDir, 'upcoming.json')));

  if (orbitsFresh) {
    console.log('Orbites encore fraîches : aucun appel CelesTrak.');
    await restoreOrbits();
  } else {
    try {
      await fetchOrbits(now);
      stamp.orbits = now.toISOString();
    } catch (error) {
      console.error(`CelesTrak non rafraîchi (${error instanceof Error ? error.message : error}).`);
      if (await orbitsCached()) {
        console.log('Reprise du dernier instantané orbital.');
        await restoreOrbits();
      } else {
        console.log('L’instantané du dépôt est conservé.');
      }
    }
  }

  if (upcomingFresh) {
    console.log('Lancements encore frais : aucun appel Launch Library.');
    await copyFile(join(cacheDir, 'upcoming.json'), join(dataDir, 'upcoming.json'));
  } else {
    try {
      await fetchUpcoming(now);
      stamp.upcoming = now.toISOString();
    } catch (error) {
      console.error(`Launch Library non rafraîchi (${error instanceof Error ? error.message : error}).`);
      if (await exists(join(cacheDir, 'upcoming.json'))) {
        console.log('Reprise du dernier instantané de lancements.');
        await copyFile(join(cacheDir, 'upcoming.json'), join(dataDir, 'upcoming.json'));
      } else {
        console.log('Les lancements annoncés du fichier embarqué sont conservés.');
      }
    }
  }

  await mkdir(cacheDir, { recursive: true });
  await writeFile(stampPath, `${JSON.stringify(stamp)}\n`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
