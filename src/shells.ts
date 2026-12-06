import * as THREE from 'three';
import { RE_KM } from './coords.ts';

/** Anneaux de densité LEO / MEO / GEO, visibles seulement lorsqu’on s’éloigne. */
export class DensityShells {
  readonly group = new THREE.Group();
  private readonly materials: THREE.MeshBasicMaterial[];

  constructor() {
    const specs = [
      { altitude: 700, color: 0x00b4d8 },
      { altitude: 20000, color: 0xc9a961 },
      { altitude: 35786, color: 0xe4d5a8 },
    ];
    this.materials = specs.map((spec) => {
      const material = new THREE.MeshBasicMaterial({
        color: spec.color,
        transparent: true,
        opacity: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
        toneMapped: false,
      });
      const ring = new THREE.Mesh(new THREE.TorusGeometry(RE_KM + spec.altitude, spec.altitude > 5000 ? 180 : 80, 8, 96), material);
      ring.rotation.x = Math.PI / 2;
      ring.frustumCulled = false;
      ring.renderOrder = 4;
      this.group.add(ring);
      return material;
    });
  }

  /** 0 près de la Terre, 1 en vue d’ensemble. */
  setAmount(amount: number): void {
    const visible = amount > 0.04;
    this.group.visible = visible;
    this.materials.forEach((material, index) => {
      material.opacity = amount * (index === 0 ? 0.45 : 0.28);
    });
  }
}
