/**
 * Précharge les fiches ESA DISCOSweb et écrit public/data/discos.json.
 * Le jeton est lu dans DISCOS_TOKEN et n’est jamais écrit sur disque.
 *
 *   DISCOS_TOKEN=... npm run fetch-discos
 */
import { readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DISCOS_API, DISCOS_INCLUDE, discosHeaders, recordsFromPayload, type DiscosRecord } from '../src/discos.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const catalogPath = join(root, 'public', 'data', 'catalog.json');
const outPath = join(root, 'public', 'data', 'discos.json');
const BATCH = 40;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

async function discosFetch(url: URL, token: string): Promise<Response> {
  const response = await fetch(url, { headers: discosHeaders(token) });
  if (response.status === 429) {
    const wait = Number(response.headers.get('retry-after') || 60);
    console.log(`quota atteint, pause ${wait}s`);
    await sleep((wait + 1) * 1000);
    return discosFetch(url, token);
  }
  return response;
}

async function fetchBatch(ids: number[], token: string): Promise<DiscosRecord[]> {
  const filter = `in(satno,(${ids.join(',')}))`;
  const found: DiscosRecord[] = [];
  let page = 1;
  let include = true;
  while (page < 20) {
    const url = new URL(DISCOS_API);
    url.searchParams.set('filter', filter);
    if (include) url.searchParams.set('include', DISCOS_INCLUDE);
    url.searchParams.set('page[size]', '100');
    url.searchParams.set('page[number]', String(page));
    const response = await discosFetch(url, token);
    if (response.status === 401 || response.status === 403) {
      throw new Error('Jeton DISCOS refusé (HTTP ' + response.status + ').');
    }
    if (response.status === 400 && include) {
      include = false;
      page = 1;
      continue;
    }
    if (!response.ok) throw new Error(`DISCOS HTTP ${response.status}`);
    const payload = (await response.json()) as { links?: { next?: string | null } };
    found.push(...recordsFromPayload(payload));
    if (!payload.links?.next) break;
    page += 1;
  }
  return found;
}

async function main(): Promise<void> {
  const token = process.env.DISCOS_TOKEN?.trim();
  if (!token) {
    console.log('DISCOS_TOKEN est absent : rien n’est téléchargé et le fichier embarqué n’est pas modifié.');
    return;
  }
  const catalog = JSON.parse(await readFile(catalogPath, 'utf8')) as { objects: { id: number }[] };
  const ids = [...new Set(catalog.objects.map((object) => object.id).filter((id) => Number.isFinite(id) && id > 0))].sort(
    (a, b) => a - b,
  );
  const bySatno = new Map<number, DiscosRecord>();
  for (let offset = 0; offset < ids.length; offset += BATCH) {
    const slice = ids.slice(offset, offset + BATCH);
    const records = await fetchBatch(slice, token);
    for (const record of records) bySatno.set(record.satno, record);
    process.stdout.write(`\r${Math.min(offset + slice.length, ids.length)}/${ids.length} NORAD, ${bySatno.size} fiches`);
    await sleep(800);
  }
  process.stdout.write('\n');
  const objects: Record<string, DiscosRecord> = {};
  for (const [satno, record] of bySatno) objects[String(satno)] = record;
  const file = {
    generated: new Date().toISOString(),
    source: 'ESA DISCOSweb',
    count: bySatno.size,
    objects,
  };
  await writeFile(outPath, JSON.stringify(file));
  console.log(`Écrit ${bySatno.size} fiches → ${outPath}`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
