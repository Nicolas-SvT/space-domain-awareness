import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import * as satellite from 'satellite.js';
import { RE_KM, ecefToThree, eciToThree, latLonToThree, rotateEarth } from '../src/coords.ts';
import { geodeticExtremes, geodeticFix } from '../src/live.ts';
import { classify, elementsFromSatrec } from '../src/regime.ts';
import { sunEci } from '../src/sun.ts';

const catalog = JSON.parse(readFileSync(new URL('../public/data/catalog.json', import.meta.url), 'utf8')) as {
  objects: { n: string; id: number; g: string[]; l1: string; l2: string }[];
};

test('le catalogue embarqué contient des milliers d’objets réels', () => {
  assert.ok(catalog.objects.length > 10000);
  assert.ok(catalog.objects.some((object) => object.id === 25544));
  assert.ok(catalog.objects.some((object) => object.g.includes('debris')));
  assert.ok(catalog.objects.some((object) => object.g.includes('gnss')));
});

test('classification des régimes orbitaux', () => {
  assert.equal(classify(400, 450, 93, 0.001), 'LEO');
  assert.equal(classify(20000, 20200, 720, 0.001), 'MEO');
  assert.equal(classify(35780, 35790, 1436, 0.0002), 'GEO');
  assert.equal(classify(500, 40000, 720, 0.74), 'HEO');
});

test('ISS est en orbite basse, un GPS en MEO, un objet GEO en ceinture', () => {
  const iss = catalog.objects.find((object) => object.id === 25544);
  assert.ok(iss);
  const issEl = elementsFromSatrec(satellite.twoline2satrec(iss.l1, iss.l2));
  assert.equal(issEl.regime, 'LEO');
  assert.ok(issEl.inclinationDeg > 50 && issEl.inclinationDeg < 53);
  assert.ok(issEl.perigeeKm > 300 && issEl.perigeeKm < 500);

  const gps = catalog.objects.find((object) => object.g.includes('gnss') && /GPS|NAVSTAR/i.test(object.n));
  assert.ok(gps);
  assert.equal(elementsFromSatrec(satellite.twoline2satrec(gps.l1, gps.l2)).regime, 'MEO');

  const geo = catalog.objects.find((object) => object.g.includes('geo'));
  assert.ok(geo);
  assert.equal(elementsFromSatrec(satellite.twoline2satrec(geo.l1, geo.l2)).regime, 'GEO');
});

test('la rotation sidérale aligne l’ECEF sur l’ECI', () => {
  const iss = catalog.objects.find((object) => object.id === 25544);
  assert.ok(iss);
  const satrec = satellite.twoline2satrec(iss.l1, iss.l2);
  const date = new Date('2026-12-06T12:00:00Z');
  const pv = satellite.propagate(satrec, date);
  assert.ok(pv.position && typeof pv.position !== 'boolean');
  const gmst = satellite.gstime(date);
  const ecf = satellite.eciToEcf(pv.position, gmst);
  const local = ecefToThree(ecf.x, ecf.y, ecf.z);
  const world = rotateEarth(local.x, local.y, local.z, gmst);
  const eci = eciToThree(pv.position.x, pv.position.y, pv.position.z);
  const error = Math.hypot(world[0] - eci.x, world[1] - eci.y, world[2] - eci.z);
  assert.ok(error < 1e-6, `écart ${error} km`);
});

test('latitude et longitude zéro tombent sur l’axe ECEF X', () => {
  const point = latLonToThree(0, 0, RE_KM);
  assert.ok(Math.abs(point.x - RE_KM) < 1e-6);
  assert.ok(Math.abs(point.y) < 1e-6);
  assert.ok(Math.abs(point.z) < 1e-6);
  const north = latLonToThree(90, 0, RE_KM);
  assert.ok(Math.abs(north.y - RE_KM) < 1e-6);
});

test('l’altitude de l’ISS reste entre le périgée et l’apogée propagés', () => {
  const iss = catalog.objects.find((object) => object.id === 25544);
  assert.ok(iss);
  const satrec = satellite.twoline2satrec(iss.l1, iss.l2);
  const elements = elementsFromSatrec(satrec);
  const start = Date.parse('2026-12-06T00:00:00Z');
  for (let hour = 0; hour < 8; hour += 1) {
    const time = start + hour * 3600 * 1000;
    const fix = geodeticFix(satrec, time);
    const range = geodeticExtremes(satrec, elements.periodMin, time);
    assert.ok(fix && range);
    assert.ok(fix.altitudeKm >= range.perigeeKm - 0.05, `alt ${fix.altitudeKm} < périgée ${range.perigeeKm}`);
    assert.ok(fix.altitudeKm <= range.apogeeKm + 0.05, `alt ${fix.altitudeKm} > apogée ${range.apogeeKm}`);
  }
});

test('le Soleil est sous l’équateur début décembre', () => {
  const sun = sunEci(new Date('2026-12-06T12:00:00Z'));
  const declination = (Math.asin(sun.z) * 180) / Math.PI;
  assert.ok(declination < -15 && declination > -25, `déclinaison ${declination}`);
  assert.ok(Math.abs(Math.hypot(sun.x, sun.y, sun.z) - 1) < 1e-9);
});
