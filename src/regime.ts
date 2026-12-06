import type { SatRec } from 'satellite.js';
import { MU_KM3_S2, RE_KM } from './coords.ts';
import type { OrbitalElements, Regime } from './types.ts';

/**
 * Classe un objet par son orbite moyenne (éléments TLE).
 * GEO inclut la ceinture géosynchrone inclinée ; HEO couvre Molniya, Tundra et GTO.
 */
export function classify(perigeeKm: number, apogeeKm: number, periodMin: number, ecc: number): Regime {
  const meanAlt = (perigeeKm + apogeeKm) / 2;
  if (ecc >= 0.25 && apogeeKm - perigeeKm > 8000) return 'HEO';
  if (periodMin >= 1380 && periodMin <= 1520 && ecc < 0.18) return 'GEO';
  if (meanAlt < 2000) return 'LEO';
  if (meanAlt < 35000) return 'MEO';
  if (ecc < 0.18 && meanAlt < 42000) return 'GEO';
  return 'HEO';
}

export function elementsFromSatrec(satrec: SatRec): OrbitalElements {
  const nRadPerSec = satrec.no / 60;
  const a = Math.cbrt(MU_KM3_S2 / (nRadPerSec * nRadPerSec));
  const eccentricity = satrec.ecco;
  const apogeeKm = a * (1 + eccentricity) - RE_KM;
  const perigeeKm = a * (1 - eccentricity) - RE_KM;
  const periodMin = (2 * Math.PI) / satrec.no;
  const inclinationDeg = (satrec.inclo * 180) / Math.PI;
  const epochMs = (satrec.jdsatepoch - 2440587.5) * 86400000;
  return {
    regime: classify(perigeeKm, apogeeKm, periodMin, eccentricity),
    inclinationDeg,
    eccentricity,
    periodMin,
    apogeeKm,
    perigeeKm,
    semiMajorKm: a,
    epochMs,
  };
}

export function cosparId(line1: string): string {
  return line1.slice(9, 17).trim();
}
