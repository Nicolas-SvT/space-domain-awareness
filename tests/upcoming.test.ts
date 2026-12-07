import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LL2_UPCOMING_URL, UPCOMING_STATIC_PATH, parseUpcoming, readUpcomingPayload } from '../src/upcoming.ts';

test('un lancement annoncé se relit depuis le fichier statique', () => {
  const payload = readUpcomingPayload({
    source: 'Launch Library 2, The Space Devs',
    fetched: '2026-12-07T12:00:00.000Z',
    upcoming: [
      { name: 'Demo', net: '2026-12-08T00:00:00Z', lat: 28.5, lon: -80.5, state: 'US', confidence: 'high', pad: 'LC-39A' },
      { name: 'Incomplet', net: '2026-12-08T00:00:00Z', lat: 0, lon: 0, state: 'US', confidence: 'maybe', pad: '' },
    ],
  });
  assert.equal(payload?.upcoming.length, 1);
  assert.equal(payload?.upcoming[0]?.name, 'Demo');
  assert.equal(readUpcomingPayload({ fetched: 'hier', upcoming: [] }), null);
  assert.equal(readUpcomingPayload(null), null);
});

test('Launch Library n’est contacté qu’une fois, sur l’endpoint annoncé', () => {
  assert.equal(UPCOMING_STATIC_PATH, 'data/upcoming.json');
  assert.match(LL2_UPCOMING_URL, /\/launch\/upcoming\/\?/);
  assert.equal(parseUpcoming({ results: [] }).length, 0);
  const parsed = parseUpcoming({
    results: [{ name: 'Demo', net: '2026-12-08T00:00:00Z', pad: { latitude: '5.2', longitude: '-52.8', name: 'ELA-3', country_code: 'GUF' }, launch_service_provider: { country_code: 'FR' }, status: { abbrev: 'Go' } }],
  });
  assert.equal(parsed[0]?.confidence, 'high');
  assert.equal(parsed[0]?.state, 'F');
});
