import assert from 'node:assert/strict';
import { test } from 'node:test';
import { blocOf, launchingState, monthIndex, siteOperator } from '../src/blocs.ts';
import { aggregate, type LaunchFile } from '../src/launches.ts';

test('Kourou est européen, Hammaguir français, et un Soyouz reste russe', () => {
  assert.equal(siteOperator('CSG', 'GUF', 'CNES'), 'F');
  assert.equal(siteOperator('HMG', 'DZ', 'F'), 'F');
  assert.equal(siteOperator('AND', 'N', 'ARR'), 'N');
  assert.equal(siteOperator('ESR', 'S', 'ESRO'), 'S');
  assert.equal(blocOf('F'), 'europe');
  assert.equal(blocOf('N'), 'europe');
  assert.equal(blocOf('UK'), 'europe');
  assert.equal(launchingState('F', 'Soyuz-ST-B', 2014), 'RU');
  assert.equal(launchingState('F', 'Soyuz', 1980), 'SU');
  assert.equal(blocOf('RU'), blocOf('SU'));
  assert.equal(blocOf('I-ELDO'), 'europe');
  assert.equal(blocOf('I-ESA'), 'europe');
});

test('la lecture change la couleur d’un Soyouz lancé depuis Kourou', () => {
  const file: LaunchFile = {
    generated: null,
    source: 'test',
    states: ['RU', 'US', 'F'],
    sites: [{ id: 'CSG', name: 'Kourou', lat: 5.2, lon: -52.8, state: 'F', codes: ['CSG'] }],
    rows: [[monthIndex(2014, 6), 0, 0, 1, 0]],
  };
  const window = { start: monthIndex(2010, 1), end: monthIndex(2020, 1), military: false, failures: false, entrants: false, camps: [] as const };
  assert.equal(aggregate(file, { ...window, reading: 'site' }).columns[0]?.segments[0]?.bloc, 'europe');
  assert.equal(aggregate(file, { ...window, reading: 'state' }).columns[0]?.segments[0]?.bloc, 'russia');
  assert.equal(aggregate(file, { ...window, reading: 'owner' }).columns[0]?.segments[0]?.bloc, 'usa');
});
