import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isEmbedSearch, normalizeBase } from '../src/deploy.ts';

test('le chemin de base est normalisé pour Vite', () => {
  assert.equal(normalizeBase(undefined), './');
  assert.equal(normalizeBase(''), './');
  assert.equal(normalizeBase('./'), './');
  assert.equal(normalizeBase('/visualiseur'), '/visualiseur/');
  assert.equal(normalizeBase('visualiseur/'), '/visualiseur/');
  assert.equal(normalizeBase('/'), '/');
});

test('le mode embed se lit dans l’URL', () => {
  assert.equal(isEmbedSearch(''), false);
  assert.equal(isEmbedSearch('?embed'), true);
  assert.equal(isEmbedSearch('?embed=1'), true);
  assert.equal(isEmbedSearch('?embed=true'), true);
  assert.equal(isEmbedSearch('?embed=0'), false);
  assert.equal(isEmbedSearch('?foo=1'), false);
});
