/**
 * Réécrit l’instantané embarqué public/data/catalog.json.
 * Un groupe CelesTrak n’est téléchargé qu’une fois par exécution.
 *
 *   npm run refresh-catalog
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CELESTRAK_USER_AGENT, ORBIT_SOURCES, celestrakGroupUrl, mergeTleGroups } from '../src/orbits.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const outPath = join(root, 'public', 'data', 'catalog.json');

async function fetchGroup(group: string): Promise<string> {
  const response = await fetch(celestrakGroupUrl(group), {
    headers: { 'User-Agent': CELESTRAK_USER_AGENT, Accept: 'text/plain' },
  });
  if (!response.ok) throw new Error(`${group}: HTTP ${response.status}`);
  const text = await response.text();
  if (!text.includes('1 ') || !text.includes('2 ')) throw new Error(`${group}: réponse inattendue`);
  return text;
}

async function main(): Promise<void> {
  const parts: { id: (typeof ORBIT_SOURCES)[number]['id']; text: string }[] = [];
  for (const source of ORBIT_SOURCES) {
    process.stdout.write(`→ ${source.group} … `);
    const text = await fetchGroup(source.group);
    parts.push({ id: source.id, text });
    console.log('ok');
  }
  const objects = mergeTleGroups(parts);
  if (objects.length < 1000) {
    throw new Error(`Catalogue trop petit (${objects.length}). Le fichier existant n’est pas modifié.`);
  }
  const catalog = {
    generated: new Date().toISOString(),
    source: 'CelesTrak GP (instantané)',
    objects,
  };
  await mkdir(dirname(outPath), { recursive: true });
  await writeFile(outPath, JSON.stringify(catalog));
  const kb = Buffer.byteLength(JSON.stringify(catalog)) / 1024;
  console.log(`Écrit ${objects.length} objets (${kb.toFixed(0)} Kio) → ${outPath}`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
