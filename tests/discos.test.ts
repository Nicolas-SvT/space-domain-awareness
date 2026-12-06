import assert from 'node:assert/strict';
import { test } from 'node:test';
import { recordsFromPayload } from '../src/discos.ts';

test('une réponse DISCOS est aplatie par satno, avec lancement, opérateur et rentrée', () => {
  const records = recordsFromPayload({
    data: [
      {
        type: 'object',
        id: '1',
        attributes: {
          satno: 25544,
          name: 'ISS',
          cosparId: '1998-067A',
          objectClass: 'Payload',
          mission: 'Space science',
          mass: 420000,
          shape: 'Box',
          length: 73,
          width: 109,
          height: 20,
          xSectAvg: 1600.5,
          xSectMin: 400,
          xSectMax: 2500,
        },
        relationships: {
          launch: { data: { type: 'launch', id: '9' } },
          operators: { data: [{ type: 'organisation', id: '3' }] },
          reentry: { data: null },
        },
      },
    ],
    included: [
      {
        type: 'launch',
        id: '9',
        attributes: { epoch: '1998-11-20' },
        relationships: {
          site: { data: { type: 'site', id: '4' } },
          vehicle: { data: { type: 'vehicle', id: '7' } },
        },
      },
      { type: 'site', id: '4', attributes: { name: 'Baikonur' } },
      { type: 'vehicle', id: '7', attributes: { name: 'Proton-K' } },
      {
        type: 'organisation',
        id: '3',
        attributes: { name: 'Roscosmos', country: 'Russie' },
      },
    ],
  });
  assert.equal(records.length, 1);
  const iss = records[0];
  assert.equal(iss.satno, 25544);
  assert.equal(iss.objectClass, 'Payload');
  assert.equal(iss.mission, 'Space science');
  assert.equal(iss.massKg, 420000);
  assert.equal(iss.launchDate, '1998-11-20');
  assert.equal(iss.launchSite, 'Baikonur');
  assert.equal(iss.launchVehicle, 'Proton-K');
  assert.deepEqual(iss.operators, ['Roscosmos']);
  assert.deepEqual(iss.countries, ['Russie']);
  assert.equal(iss.reentryEpoch, null);
  assert.equal(iss.xSectAvgM2, 1600.5);
});

test('un filtre sans résultat ne produit aucune fiche', () => {
  assert.deepEqual(recordsFromPayload({ data: [] }), []);
});
