import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { PAGES_BASE_PATH, PAGES_REFRESH_MIN_MS, dataSourceFrom, isEmbedSearch, normalizeBase, snapshotIsFresh } from '../src/deploy.ts';

test('le chemin de base est normalisé pour Vite', () => {
  assert.equal(normalizeBase(undefined), './');
  assert.equal(normalizeBase(''), './');
  assert.equal(normalizeBase('./'), './');
  assert.equal(normalizeBase('/visualiseur'), '/visualiseur/');
  assert.equal(normalizeBase('visualiseur/'), '/visualiseur/');
  assert.equal(normalizeBase('/'), '/');
});

test('Pages utilise le sous-chemin du dépôt et le mode statique', async () => {
  assert.equal(normalizeBase(PAGES_BASE_PATH), '/space-domain-awareness/');
  assert.equal(dataSourceFrom(undefined), 'api');
  assert.equal(dataSourceFrom(''), 'api');
  assert.equal(dataSourceFrom('api'), 'api');
  assert.equal(dataSourceFrom(' static '), 'static');
  const pkg = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8')) as { scripts: Record<string, string> };
  assert.ok(pkg.scripts['build:pages'].includes(`BASE_PATH=${PAGES_BASE_PATH}`));
  assert.ok(pkg.scripts['build:pages'].includes('VITE_DATA_SOURCE=static'));
  assert.equal(pkg.scripts.build.includes('VITE_DATA_SOURCE'), false);
  const workflow = await readFile(new URL('../.github/workflows/pages.yml', import.meta.url), 'utf8');
  assert.match(workflow, /cron: '17 \*\/6 \* \* \*'/);
  assert.match(workflow, /DISCOS_TOKEN/);
  assert.match(workflow, /build:pages/);
  assert.match(workflow, /fetch-pages-data/);
});

test('un instantané de moins de 4 heures n’est pas redemandé', () => {
  const now = Date.parse('2026-12-07T12:00:00.000Z');
  assert.equal(snapshotIsFresh(undefined, now), false);
  assert.equal(snapshotIsFresh('hier', now), false);
  assert.equal(snapshotIsFresh('2026-12-07T08:01:00.000Z', now), true);
  assert.equal(snapshotIsFresh('2026-12-07T08:00:00.000Z', now), false);
  assert.equal(snapshotIsFresh('2026-12-07T13:00:00.000Z', now), false);
  assert.equal(PAGES_REFRESH_MIN_MS, 4 * 60 * 60 * 1000);
});

test('le mode embed se lit dans l’URL', () => {
  assert.equal(isEmbedSearch(''), false);
  assert.equal(isEmbedSearch('?embed'), true);
  assert.equal(isEmbedSearch('?embed=1'), true);
  assert.equal(isEmbedSearch('?embed=true'), true);
  assert.equal(isEmbedSearch('?embed=0'), false);
  assert.equal(isEmbedSearch('?foo=1'), false);
});
