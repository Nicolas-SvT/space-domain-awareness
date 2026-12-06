import * as THREE from 'three';

function wrap360(deg: number): number {
  const m = deg % 360;
  return m < 0 ? m + 360 : m;
}

/** Direction unitaire du Soleil dans un repère équatorial moyen, suffisante pour le terminateur. */
export function sunEci(date: Date): { x: number; y: number; z: number } {
  const jd = date.getTime() / 86400000 + 2440587.5;
  const n = jd - 2451545.0;
  const L = wrap360(280.46 + 0.9856474 * n) * (Math.PI / 180);
  const g = wrap360(357.528 + 0.9856003 * n) * (Math.PI / 180);
  const lambda = L + (1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * (Math.PI / 180);
  const eps = (23.439 - 0.0000004 * n) * (Math.PI / 180);
  const x = Math.cos(lambda);
  const y = Math.cos(eps) * Math.sin(lambda);
  const z = Math.sin(eps) * Math.sin(lambda);
  const len = Math.hypot(x, y, z) || 1;
  return { x: x / len, y: y / len, z: z / len };
}

export function sunDirectionThree(date: Date, target = new THREE.Vector3()): THREE.Vector3 {
  const s = sunEci(date);
  return target.set(s.x, s.z, -s.y);
}
