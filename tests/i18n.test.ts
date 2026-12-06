import assert from 'node:assert/strict';
import { test } from 'node:test';
import { resolveLang, searchWithLang, t, applyLang } from '../src/i18n.ts';

test('la langue vient de l’URL, puis de la mémoire, sinon l’anglais', () => {
  assert.equal(resolveLang('', null), 'en');
  assert.equal(resolveLang('?embed=1', null), 'en');
  assert.equal(resolveLang('?embed=1', 'fr'), 'fr');
  assert.equal(resolveLang('?lang=fr', 'en'), 'fr');
  assert.equal(resolveLang('?embed=1&lang=en', 'fr'), 'en');
  assert.equal(resolveLang('?lang=EN', null), 'en');
  assert.equal(resolveLang('?lang=de', 'fr'), 'fr');
  assert.equal(resolveLang('?lang=de', null), 'en');
});

test('le paramètre lang se pose sans effacer embed', () => {
  const next = searchWithLang('?embed=1', 'fr');
  const params = new URLSearchParams(next.slice(1));
  assert.equal(params.get('embed'), '1');
  assert.equal(params.get('lang'), 'fr');
});

test('le dictionnaire couvre les deux langues', () => {
  applyLang('en');
  assert.equal(t('now'), 'Now');
  assert.equal(t('objects.all', { n: '12' }), '12 objects');
  applyLang('fr');
  assert.equal(t('now'), 'Maintenant');
  assert.equal(t('objects.all', { n: '12' }), '12 objets');
  applyLang('en');
});