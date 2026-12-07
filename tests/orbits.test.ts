import assert from 'node:assert/strict';
import { test } from 'node:test';
import { orbitDataLabel } from '../src/format.ts';
import { applyLang } from '../src/i18n.ts';
import {
  ORBIT_S_MAXAGE_SEC,
  ORBIT_SWR_SEC,
  isOrbitGroup,
  mergeTleGroups,
  orbitCacheHeaders,
  orbitProxyResult,
  orbitStaticPath,
  readOrbitManifest,
  readOrbitPayload,
} from '../src/orbits.ts';

const SAMPLE = ['ISS (ZARYA)', '1 25544U 98067A   24340.50000000  .00016717  00000-0  10270-3 0  9993', '2 25544  51.6400 200.0000 0005000  50.0000 310.0000 15.50000000000000'].join('\n');

test('seuls les groupes du visualiseur sont acceptés', () => {
  assert.equal(isOrbitGroup('active'), true);
  assert.equal(isOrbitGroup('stations'), true);
  assert.equal(isOrbitGroup('fengyun-1c-debris'), true);
  assert.equal(isOrbitGroup('starlink'), false);
  assert.equal(isOrbitGroup(''), false);
});

test('un TLE valide est mis en cache CDN, une erreur ne l’est pas', () => {
  const now = new Date('2026-12-06T18:00:00.000Z');
  const ok = orbitProxyResult({ group: 'active', extraParams: false, upstreamStatus: 200, body: SAMPLE, now });
  assert.equal(ok.status, 200);
  assert.equal(ok.cache, 'public');
  assert.equal((ok.body as { fetched: string }).fetched, '2026-12-06T18:00:00.000Z');
  const headers = orbitCacheHeaders(ok.cache);
  assert.match(headers['Cache-Control'], new RegExp(`s-maxage=${ORBIT_S_MAXAGE_SEC}`));
  assert.match(headers['Cache-Control'], /max-age=0/);
  assert.match(headers['Vercel-CDN-Cache-Control'], new RegExp(`stale-while-revalidate=${ORBIT_SWR_SEC}`));

  const denied = orbitProxyResult({ group: 'starlink', extraParams: false, upstreamStatus: 200, body: SAMPLE, now });
  assert.equal(denied.status, 400);
  assert.equal(orbitCacheHeaders(denied.cache)['Cache-Control'], 'no-store');

  const busted = orbitProxyResult({ group: 'active', extraParams: true, upstreamStatus: 200, body: SAMPLE, now });
  assert.equal(busted.status, 400);

  const down = orbitProxyResult({ group: 'active', extraParams: false, upstreamStatus: 503, body: SAMPLE, now });
  assert.equal(down.status, 502);
  assert.equal(down.cache, 'none');
});

test('le manifeste statique ne liste que les groupes du visualiseur', () => {
  assert.equal(orbitStaticPath('active'), 'data/orbits/active.json');
  const manifest = readOrbitManifest({
    mode: 'groups',
    groups: ['active', 'stations'],
    fetched: '2026-12-07T12:00:00.000Z',
  });
  assert.deepEqual(manifest?.groups, ['active', 'stations']);
  assert.equal(readOrbitManifest({ mode: 'groups', groups: ['starlink'], fetched: '2026-12-07T12:00:00.000Z' }), null);
  assert.equal(readOrbitManifest({ mode: 'snapshot', groups: ['active'], fetched: '2026-12-07T12:00:00.000Z' }), null);
});

test('la charge utile du cache se relit', () => {
  const payload = readOrbitPayload({ group: 'geo', fetched: '2026-12-06T18:00:00.000Z', format: 'tle', tle: SAMPLE });
  assert.equal(payload?.group, 'geo');
  assert.equal(readOrbitPayload({ group: 'geo', fetched: 'hier', format: 'tle', tle: SAMPLE }), null);
  assert.equal(readOrbitPayload({ group: 'other', fetched: '2026-12-06T18:00:00.000Z', format: 'tle', tle: SAMPLE }), null);
});

test('deux groupes fusionnent le même NORAD', () => {
  const objects = mergeTleGroups([
    { id: 'actifs', text: SAMPLE },
    { id: 'stations', text: `STATION\n${SAMPLE.split('\n').slice(1).join('\n')}` },
  ]);
  assert.equal(objects.length, 1);
  assert.deepEqual(objects[0]?.g, ['actifs', 'stations']);
  assert.equal(objects[0]?.n, 'STATION');
});

test('la date affichée et l’alerte des 3 jours', () => {
  const now = Date.parse('2026-12-06T12:00:00.000Z');
  applyLang('en');
  const fresh = orbitDataLabel('2026-12-06T09:30:00.000Z', now);
  assert.equal(fresh.stale, false);
  assert.match(fresh.text, /^Orbital data from /);
  assert.doesNotMatch(fresh.text, /3 days/);

  const edge = orbitDataLabel('2026-12-03T12:00:00.000Z', now);
  assert.equal(edge.stale, false);

  const old = orbitDataLabel('2026-12-03T11:59:00.000Z', now);
  assert.equal(old.stale, true);
  assert.match(old.text, /older than 3 days/);

  applyLang('fr');
  const frOld = orbitDataLabel('2026-12-03T11:59:00.000Z', now);
  assert.match(frOld.text, /^Données orbitales du /);
  assert.match(frOld.text, /plus de 3 jours/);
  applyLang('en');
});
