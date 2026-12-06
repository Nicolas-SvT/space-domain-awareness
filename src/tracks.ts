import * as satellite from 'satellite.js';
import type { SatRec } from 'satellite.js';
import * as THREE from 'three';
import { RE_KM, ecefToThree, eciToThree } from './coords.ts';
import type { SatObject } from './types.ts';

const STEPS = 256;

function isVector(value: unknown): value is { x: number; y: number; z: number } {
  return typeof value === 'object' && value !== null && 'x' in value;
}

export class OrbitTracks {
  readonly orbit: THREE.Line;
  readonly ground: THREE.Line;
  private readonly orbitPositions = new Float32Array(STEPS * 3);
  private readonly groundPositions = new Float32Array(STEPS * 3);
  private readonly orbitAttr: THREE.BufferAttribute;
  private readonly groundAttr: THREE.BufferAttribute;
  private readonly scratch = new THREE.Vector3();

  constructor(earthGroup: THREE.Group) {
    const orbitGeometry = new THREE.BufferGeometry();
    this.orbitAttr = new THREE.BufferAttribute(this.orbitPositions, 3);
    this.orbitAttr.setUsage(THREE.DynamicDrawUsage);
    orbitGeometry.setAttribute('position', this.orbitAttr);
    this.orbit = new THREE.Line(
      orbitGeometry,
      new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, depthWrite: false }),
    );
    this.orbit.frustumCulled = false;
    this.orbit.renderOrder = 5;
    this.orbit.visible = false;

    const groundGeometry = new THREE.BufferGeometry();
    this.groundAttr = new THREE.BufferAttribute(this.groundPositions, 3);
    this.groundAttr.setUsage(THREE.DynamicDrawUsage);
    groundGeometry.setAttribute('position', this.groundAttr);
    this.ground = new THREE.Line(
      groundGeometry,
      new THREE.LineBasicMaterial({ color: 0xffe2b0, transparent: true, opacity: 0.85, depthWrite: false }),
    );
    this.ground.frustumCulled = false;
    this.ground.renderOrder = 2;
    this.ground.visible = false;
    earthGroup.add(this.ground);
  }

  update(satrec: SatRec, sat: SatObject, timeMs: number, showOrbit: boolean, showGround: boolean): void {
    const periodMs = Math.max(sat.periodMin, 1) * 60 * 1000;
    const span = Math.min(periodMs, 36 * 3600 * 1000);
    let hasOrbit = false;
    let hasGround = false;
    let ox = 0;
    let oy = 0;
    let oz = 0;
    let gx = 0;
    let gy = 0;
    let gz = 0;
    for (let i = 0; i < STEPS; i += 1) {
      const date = new Date(timeMs + (span * i) / (STEPS - 1));
      const pv = satellite.propagate(satrec, date);
      if (!isVector(pv.position)) {
        this.orbitPositions[i * 3] = ox;
        this.orbitPositions[i * 3 + 1] = oy;
        this.orbitPositions[i * 3 + 2] = oz;
        this.groundPositions[i * 3] = gx;
        this.groundPositions[i * 3 + 1] = gy;
        this.groundPositions[i * 3 + 2] = gz;
        continue;
      }
      eciToThree(pv.position.x, pv.position.y, pv.position.z, this.scratch);
      const odx = this.scratch.x - ox;
      const ody = this.scratch.y - oy;
      const odz = this.scratch.z - oz;
      if (hasOrbit && odx * odx + ody * ody + odz * odz > (RE_KM * 2.5) ** 2) {
        this.scratch.set(ox, oy, oz);
      }
      ox = this.scratch.x;
      oy = this.scratch.y;
      oz = this.scratch.z;
      hasOrbit = true;
      this.orbitPositions[i * 3] = ox;
      this.orbitPositions[i * 3 + 1] = oy;
      this.orbitPositions[i * 3 + 2] = oz;

      const gmst = satellite.gstime(date);
      const ecf = satellite.eciToEcf(pv.position, gmst);
      ecefToThree(ecf.x, ecf.y, ecf.z, this.scratch);
      this.scratch.normalize().multiplyScalar(RE_KM * 1.004);
      const gdx = this.scratch.x - gx;
      const gdy = this.scratch.y - gy;
      const gdz = this.scratch.z - gz;
      if (hasGround && gdx * gdx + gdy * gdy + gdz * gdz > (RE_KM * 0.45) ** 2) {
        this.scratch.set(gx, gy, gz);
      }
      gx = this.scratch.x;
      gy = this.scratch.y;
      gz = this.scratch.z;
      hasGround = true;
      this.groundPositions[i * 3] = gx;
      this.groundPositions[i * 3 + 1] = gy;
      this.groundPositions[i * 3 + 2] = gz;
    }
    this.orbitAttr.needsUpdate = true;
    this.groundAttr.needsUpdate = true;
    this.orbit.visible = showOrbit;
    this.ground.visible = showGround;
  }

  hide(): void {
    this.orbit.visible = false;
    this.ground.visible = false;
  }

  setColor(hex: number): void {
    (this.orbit.material as THREE.LineBasicMaterial).color.setHex(hex);
    (this.ground.material as THREE.LineBasicMaterial).color.setHex(hex);
  }
}
