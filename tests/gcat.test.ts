import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cleanGcatDate, gcatView, noradNumber, parseTsv, type GcatFile } from '../src/gcat.ts';

const sample = `#JCAT\tSatcat\tName
# Updated yesterday
S00001\t25544\tISS
# commentaire
S00002\tNNA\tAucun
`;

test('le TSV GCAT ignore les commentaires et garde l’en-tête', () => {
  const table = parseTsv(sample, 'JCAT');
  assert.deepEqual(table.columns, ['JCAT', 'Satcat', 'Name']);
  assert.equal(table.rows.length, 2);
  assert.equal(table.rows[0]?.[1], '25544');
});

test('le numéro NORAD et la date sont normalisés', () => {
  assert.equal(noradNumber('025544'), 25544);
  assert.equal(noradNumber('NNA'), null);
  assert.equal(cleanGcatDate('1998 Nov  20 0640?'), '1998 Nov 20');
  assert.equal(cleanGcatDate('-'), null);
});

test('la fiche résout l’opérateur, le pays et n’affiche le fabricant que s’il diffère', () => {
  const file: GcatFile = {
    generated: '2026-12-06T00:00:00.000Z',
    source: 'GCAT',
    count: 1,
    orgs: {
      NASA: ['National Aeronautics and Space Administration', 'United States'],
      US: ['United States', ''],
      BOEING: ['Boeing', 'United States'],
    },
    sites: { TYR: 'Baikonur Cosmodrome' },
    objects: {
      '25544': ['NASA', 'BOEING', 'P', 'O', '1998 Nov 20', 'TYR'],
    },
  };
  const view = gcatView(file, 25544);
  assert.equal(view?.operator, 'National Aeronautics and Space Administration');
  assert.equal(view?.country, 'United States');
  assert.equal(view?.manufacturer, 'Boeing');
  assert.equal(view?.typeCode, 'P');
  assert.equal(view?.statusCode, 'O');
  assert.equal(view?.launchDate, '1998 Nov 20');
  assert.equal(view?.launchSite, 'Baikonur Cosmodrome');
  assert.equal(gcatView(file, 99999), null);
});
