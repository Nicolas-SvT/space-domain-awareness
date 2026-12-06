import * as THREE from 'three';
import { colorOf } from './presentation.ts';
import type { SatObject } from './types.ts';
import { objectVisible } from './filters.ts';
import type { FilterState } from './types.ts';

const pointVertex = /* glsl */ `
attribute float aVisible;
attribute float aScale;
attribute vec3 aColor;
varying vec3 vColor;
varying float vVisible;
#include <common>
#include <logdepthbuf_pars_vertex>
void main() {
  vColor = aColor;
  vVisible = aVisible;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  float dist = max(-mv.z, 1.0);
  gl_PointSize = aVisible > 0.5 ? clamp(aScale * 52000.0 / dist, 1.7, 8.0) : 0.0;
  #include <logdepthbuf_vertex>
}
`;

const pointFragment = /* glsl */ `
varying vec3 vColor;
varying float vVisible;
uniform float uAlpha;
#include <common>
#include <logdepthbuf_pars_fragment>
void main() {
  if (vVisible < 0.5) discard;
  vec2 p = gl_PointCoord - vec2(0.5);
  float d = length(p);
  if (d > 0.5) discard;
  float alpha = smoothstep(0.5, 0.28, d);
  vec3 linear = sRGBTransferEOTF(vec4(vColor, 1.0)).rgb;
  gl_FragColor = vec4(linear, alpha * 0.95 * uAlpha);
  #include <colorspace_fragment>
  #include <logdepthbuf_fragment>
}
`;

const markerVertex = /* glsl */ `
#include <common>
#include <logdepthbuf_pars_vertex>
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  float dist = max(-mv.z, 1.0);
  gl_PointSize = clamp(140000.0 / dist, 12.0, 28.0);
  #include <logdepthbuf_vertex>
}
`;

const markerFragment = /* glsl */ `
uniform vec3 markerColor;
#include <common>
#include <logdepthbuf_pars_fragment>
void main() {
  vec2 p = gl_PointCoord * 2.0 - 1.0;
  float d = length(p);
  float ring = smoothstep(0.92, 0.72, d) * smoothstep(0.42, 0.58, d);
  if (ring < 0.04) discard;
  vec3 linear = sRGBTransferEOTF(vec4(markerColor, 1.0)).rgb;
  gl_FragColor = vec4(linear, ring);
  #include <colorspace_fragment>
  #include <logdepthbuf_fragment>
}
`;

export class SatelliteLayer {
  readonly points: THREE.Points;
  readonly marker: THREE.Points;
  readonly positions: Float32Array;
  private readonly colors: Float32Array;
  private readonly visible: Float32Array;
  private validFlags: Uint8Array;
  private readonly colorAttr: THREE.BufferAttribute;
  private readonly visibleAttr: THREE.BufferAttribute;
  private readonly positionAttr: THREE.BufferAttribute;
  private readonly markerColor: THREE.Vector3;
  private readonly markerPosition: THREE.BufferAttribute;

  constructor(count: number) {
    this.positions = new Float32Array(count * 3);
    this.colors = new Float32Array(count * 3);
    this.visible = new Float32Array(count);
    this.validFlags = new Uint8Array(count);
    const scales = new Float32Array(count);
    scales.fill(1);

    const geometry = new THREE.BufferGeometry();
    this.positionAttr = new THREE.BufferAttribute(this.positions, 3);
    this.positionAttr.setUsage(THREE.DynamicDrawUsage);
    this.colorAttr = new THREE.BufferAttribute(this.colors, 3);
    this.visibleAttr = new THREE.BufferAttribute(this.visible, 1);
    geometry.setAttribute('position', this.positionAttr);
    geometry.setAttribute('aColor', this.colorAttr);
    geometry.setAttribute('aVisible', this.visibleAttr);
    geometry.setAttribute('aScale', new THREE.BufferAttribute(scales, 1));
    geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 80000);

    this.points = new THREE.Points(
      geometry,
      new THREE.ShaderMaterial({
        uniforms: { uAlpha: { value: 1 } },
        vertexShader: pointVertex,
        fragmentShader: pointFragment,
        transparent: true,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    this.points.frustumCulled = false;
    this.points.renderOrder = 6;

    const markerGeometry = new THREE.BufferGeometry();
    this.markerPosition = new THREE.BufferAttribute(new Float32Array(3), 3);
    this.markerPosition.setUsage(THREE.DynamicDrawUsage);
    markerGeometry.setAttribute('position', this.markerPosition);
    this.markerColor = new THREE.Vector3(1, 1, 1);
    this.marker = new THREE.Points(
      markerGeometry,
      new THREE.ShaderMaterial({
        uniforms: { markerColor: { value: this.markerColor } },
        vertexShader: markerVertex,
        fragmentShader: markerFragment,
        transparent: true,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    this.marker.frustumCulled = false;
    this.marker.renderOrder = 7;
    this.marker.visible = false;
  }

  setStationScales(objects: SatObject[]): void {
    const scales = (this.points.geometry.getAttribute('aScale') as THREE.BufferAttribute).array as Float32Array;
    for (const sat of objects) {
      scales[sat.index] = sat.g.includes('stations') ? 1.85 : 1;
    }
  }

  setPositions(positions: Float32Array, valid: Uint8Array): void {
    this.positions.set(positions);
    this.validFlags = valid;
    this.positionAttr.needsUpdate = true;
  }

  apply(objects: SatObject[], filters: FilterState, selected: number | null): number {
    let shown = 0;
    for (let i = 0; i < objects.length; i += 1) {
      const sat = objects[i];
      const on = objectVisible(sat, filters, this.validFlags[i] === 1);
      this.visible[i] = on ? 1 : 0;
      const rgb = colorOf(sat, filters.colorMode);
      const highlight = selected === i && on;
      this.colors[i * 3] = highlight ? 1 : rgb[0];
      this.colors[i * 3 + 1] = highlight ? 0.97 : rgb[1];
      this.colors[i * 3 + 2] = highlight ? 0.92 : rgb[2];
      if (on) shown += 1;
    }
    this.colorAttr.needsUpdate = true;
    this.visibleAttr.needsUpdate = true;
    return shown;
  }

  setPointAlpha(alpha: number): void {
    const material = this.points.material as THREE.ShaderMaterial;
    material.uniforms.uAlpha.value = alpha;
  }

  setMarker(position: THREE.Vector3 | null, color: [number, number, number]): void {
    this.marker.visible = position !== null;
    if (!position) return;
    const array = this.markerPosition.array as Float32Array;
    array[0] = position.x;
    array[1] = position.y;
    array[2] = position.z;
    this.markerPosition.needsUpdate = true;
    this.markerColor.set(color[0], color[1], color[2]);
  }

  isValid(index: number): boolean {
    return this.validFlags[index] === 1;
  }
}
