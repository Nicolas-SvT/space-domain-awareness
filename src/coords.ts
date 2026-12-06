import * as THREE from 'three';

/** Rayon équatorial WGS84, km. Unité du monde 3D. */
export const RE_KM = 6378.137;

/** Paramètre gravitationnel terrestre, km³/s². */
export const MU_KM3_S2 = 398600.4418;

/** Jour sidéral, secondes. */
export const SIDEREAL_DAY_S = 86164.0905;

export function eciToThree(x: number, y: number, z: number, target?: THREE.Vector3): THREE.Vector3 {
  const v = target ?? new THREE.Vector3();
  return v.set(x, z, -y);
}

export function ecefToThree(x: number, y: number, z: number, target?: THREE.Vector3): THREE.Vector3 {
  const v = target ?? new THREE.Vector3();
  return v.set(x, z, -y);
}

/** Latitude / longitude géodésiques vers le repère local Terre (ECEF, Y-up). */
export function latLonToThree(
  latDeg: number,
  lonDeg: number,
  radiusKm: number,
  target?: THREE.Vector3,
): THREE.Vector3 {
  const lat = (latDeg * Math.PI) / 180;
  const lon = (lonDeg * Math.PI) / 180;
  const cosLat = Math.cos(lat);
  const ecefX = radiusKm * cosLat * Math.cos(lon);
  const ecefY = radiusKm * cosLat * Math.sin(lon);
  const ecefZ = radiusKm * Math.sin(lat);
  return ecefToThree(ecefX, ecefY, ecefZ, target);
}

/**
 * Rotation Three.js autour de Y (axe nord) d'un point ECEF déjà converti.
 * L'angle est le temps sidéral de Greenwich, le même que `satellite.gstime`.
 */
export function rotateEarth(x: number, y: number, z: number, gmst: number): [number, number, number] {
  const c = Math.cos(gmst);
  const s = Math.sin(gmst);
  return [x * c + z * s, y, -x * s + z * c];
}
