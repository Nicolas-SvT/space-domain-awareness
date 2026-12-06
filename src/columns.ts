import * as THREE from 'three';
import { stateColor } from './blocs.ts';
import { latLonToThree, RE_KM } from './coords.ts';
import type { SiteColumn, UpcomingLaunch } from './launches.ts';

const radial = new THREE.Vector3();
const up = new THREE.Vector3(0, 1, 0);
const quaternion = new THREE.Quaternion();

export interface ColumnHit {
  siteId: string;
  name: string;
  total: number;
  note: string;
  lat: number;
  lon: number;
}

interface Piece {
  color: [number, number, number];
  height: number;
  rise: number;
  lat: number;
  lon: number;
  ghost: boolean;
}

export class LaunchColumns {
  readonly group = new THREE.Group();
  private solid: THREE.InstancedMesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 6), new THREE.MeshBasicMaterial(), 1);
  private ghost: THREE.InstancedMesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 6), new THREE.MeshBasicMaterial(), 1);
  private hits: ColumnHit[] = [];

  constructor() {
    this.solid.count = 0;
    this.ghost.count = 0;
    this.group.add(this.solid, this.ghost);
  }

  setColumns(columns: SiteColumn[], upcoming: UpcomingLaunch[], ghosts: SiteColumn['site'][]): void {
    const max = Math.max(1, ...columns.map((column) => column.total));
    const pieces: Piece[] = [];
    const hits: ColumnHit[] = [];
    for (const column of columns) {
      let rise = 0;
      for (const segment of column.segments) {
        const height = (segment.count / max) * 820;
        pieces.push({
          color: stateColor(segment.state),
          height,
          rise,
          lat: column.site.lat,
          lon: column.site.lon,
          ghost: false,
        });
        rise += height;
      }
      hits.push({ siteId: column.site.id, name: column.site.name, total: column.total, note: '', lat: column.site.lat, lon: column.site.lon });
    }
    for (const site of ghosts) {
      pieces.push({ color: stateColor(site.state), height: 160, rise: 0, lat: site.lat, lon: site.lon, ghost: true });
      hits.push({ siteId: site.id, name: site.name, total: 0, note: 'construction', lat: site.lat, lon: site.lon });
    }
    for (const launch of upcoming) {
      pieces.push({ color: stateColor(launch.state), height: 200, rise: 0, lat: launch.lat, lon: launch.lon, ghost: true });
      hits.push({ siteId: '', name: launch.name, total: 0, note: launch.confidence, lat: launch.lat, lon: launch.lon });
    }
    this.hits = hits;
    this.solid = this.swap(this.solid, pieces.filter((piece) => !piece.ghost), false);
    this.ghost = this.swap(this.ghost, pieces.filter((piece) => piece.ghost), true);
  }

  private swap(previous: THREE.InstancedMesh, pieces: Piece[], ghost: boolean): THREE.InstancedMesh {
    previous.removeFromParent();
    previous.geometry.dispose();
    (previous.material as THREE.Material).dispose();
    const geometry = new THREE.CylinderGeometry(16, 22, 1, 10, 1, false);
    geometry.translate(0, 0.5, 0);
    const material = new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: ghost ? 0.38 : 0.9,
      wireframe: ghost,
      toneMapped: false,
      depthWrite: false,
    });
    const mesh = new THREE.InstancedMesh(geometry, material, Math.max(1, pieces.length));
    mesh.count = pieces.length;
    mesh.frustumCulled = false;
    mesh.renderOrder = 5;
    const matrix = new THREE.Matrix4();
    const position = new THREE.Vector3();
    const scale = new THREE.Vector3();
    const color = new THREE.Color();
    pieces.forEach((piece, index) => {
      latLonToThree(piece.lat, piece.lon, RE_KM + piece.rise, position);
      radial.copy(position).normalize();
      quaternion.setFromUnitVectors(up, radial);
      scale.set(1, Math.max(36, piece.height), 1);
      matrix.compose(position, quaternion, scale);
      mesh.setMatrixAt(index, matrix);
      color.setRGB(piece.color[0], piece.color[1], piece.color[2]);
      mesh.setColorAt(index, color);
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    this.group.add(mesh);
    return mesh;
  }

  nearest(clientX: number, clientY: number, camera: THREE.Camera, rect: DOMRect, world: THREE.Matrix4): ColumnHit | null {
    let best: ColumnHit | null = null;
    let bestDist = 24;
    const ndc = new THREE.Vector4();
    const point = new THREE.Vector3();
    for (const hit of this.hits) {
      latLonToThree(hit.lat, hit.lon, RE_KM + 80, point);
      point.applyMatrix4(world);
      ndc.set(point.x, point.y, point.z, 1);
      ndc.applyMatrix4(camera.matrixWorldInverse).applyMatrix4(camera.projectionMatrix);
      if (ndc.w <= 0) continue;
      const sx = (ndc.x / ndc.w * 0.5 + 0.5) * rect.width;
      const sy = (-ndc.y / ndc.w * 0.5 + 0.5) * rect.height;
      const dist = Math.hypot(sx - (clientX - rect.left), sy - (clientY - rect.top));
      if (dist < bestDist) {
        bestDist = dist;
        best = hit;
      }
    }
    return best;
  }
}
