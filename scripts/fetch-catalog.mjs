/**
 * Télécharge les TLE publics CelesTrak et écrit public/data/catalog.json.
 * Usage : node scripts/fetch-catalog.mjs
 */
import { writeFile, mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const outPath = join(root, 'public', 'data', 'catalog.json');

const SOURCES = [
  { id: 'actifs', group: 'active' },
  { id: 'stations', group: 'stations' },
  { id: 'gnss', group: 'gnss' },
  { id: 'geo', group: 'geo' },
  { id: 'debris', group: 'iridium-33-debris' },
  { id: 'debris', group: 'cosmos-2251-debris' },
  { id: 'debris', group: 'fengyun-1c-debris' },
];

function parseTle(text) {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);
  const out = [];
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

async function fetchGroup(group) {
  const url = `https://celestrak.org/NORAD/elements/gp.php?GROUP=${encodeURIComponent(group)}&FORMAT=tle`;
  const res = await fetch(url, {
    headers: {
      'User-Agent': 'sda-visualizer/1.0 (demonstration; public TLE snapshot)',
      Accept: 'text/plain',
    },
  });
  if (!res.ok) throw new Error(`${group}: HTTP ${res.status}`);
  const text = await res.text();
  if (!text.includes('\n2 ') && !text.includes('\n2')) {
    throw new Error(`${group}: réponse inattendue`);
  }
  return parseTle(text);
}

async function main() {
  const byId = new Map();
  for (const source of SOURCES) {
    process.stdout.write(`→ ${source.group} … `);
    try {
      const objects = await fetchGroup(source.group);
      let added = 0;
      for (const obj of objects) {
        if (!Number.isFinite(obj.id) || obj.id <= 0) continue;
        const existing = byId.get(obj.id);
        if (existing) {
          if (!existing.g.includes(source.id)) existing.g.push(source.id);
          if (source.id !== 'actifs' && existing.n.startsWith('NORAD ')) existing.n = obj.n;
          if (obj.n && !obj.n.startsWith('NORAD ')) existing.n = obj.n;
        } else {
          byId.set(obj.id, { n: obj.n, id: obj.id, g: [source.id], l1: obj.l1, l2: obj.l2 });
          added += 1;
        }
      }
      console.log(`${objects.length} lignes, ${added} nouveaux`);
    } catch (error) {
      console.log(`échec (${error instanceof Error ? error.message : error})`);
    }
  }

  const objects = [...byId.values()].sort((a, b) => a.id - b.id);
  if (objects.length < 1000) {
    throw new Error(`Catalogue trop petit (${objects.length}). Abandon pour ne pas écraser un jeu valide.`);
  }
  const catalog = {
    generated: new Date().toISOString(),
    source: 'CelesTrak GP (NORAD)',
    objects,
  };
  await mkdir(dirname(outPath), { recursive: true });
  await writeFile(outPath, JSON.stringify(catalog));
  const kb = Buffer.byteLength(JSON.stringify(catalog)) / 1024;
  console.log(`Écrit ${objects.length} objets (${kb.toFixed(0)} Kio) → ${outPath}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
