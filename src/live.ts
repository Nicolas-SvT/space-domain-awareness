import * as satellite from 'satellite.js';
import type { SatRec } from 'satellite.js';
import type { LiveFix } from './types.ts';

function isVector(value: unknown): value is { x: number; y: number; z: number } {
  return typeof value === 'object' && value !== null && 'x' in value;
}

export function geodeticFix(satrec: SatRec, timeMs: number): LiveFix | null {
  const date = new Date(timeMs);
  const pv = satellite.propagate(satrec, date);
  if (!isVector(pv.position) || !isVector(pv.velocity)) return null;
  const geo = satellite.eciToGeodetic(pv.position, satellite.gstime(date));
  return {
    altitudeKm: geo.height,
    latitudeDeg: satellite.degreesLat(geo.latitude),
    longitudeDeg: satellite.degreesLong(geo.longitude),
    speedKms: Math.hypot(pv.velocity.x, pv.velocity.y, pv.velocity.z),
  };
}

/** Apogée et périgée géodésiques sur une révolution, compatibles avec l'altitude affichée. */
export function geodeticExtremes(
  satrec: SatRec,
  periodMin: number,
  timeMs: number,
): { perigeeKm: number; apogeeKm: number } | null {
  const steps = 180;
  const span = Math.max(periodMin, 1) * 60 * 1000;
  let perigeeKm = Infinity;
  let apogeeKm = -Infinity;
  for (let i = 0; i < steps; i += 1) {
    const fix = geodeticFix(satrec, timeMs + (span * i) / steps);
    if (!fix) continue;
    if (fix.altitudeKm < perigeeKm) perigeeKm = fix.altitudeKm;
    if (fix.altitudeKm > apogeeKm) apogeeKm = fix.altitudeKm;
  }
  if (!Number.isFinite(perigeeKm) || !Number.isFinite(apogeeKm)) return null;
  return { perigeeKm, apogeeKm };
}
