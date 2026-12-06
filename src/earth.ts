import * as THREE from 'three';
import { asset } from './catalog.ts';
import { RE_KM, latLonToThree } from './coords.ts';

const earthVertex = /* glsl */ `
attribute vec4 tangent;
varying vec2 vUv;
varying vec3 vNormal;
varying vec3 vTangent;
varying vec3 vBitangent;
varying vec3 vWorld;
#include <common>
#include <logdepthbuf_pars_vertex>
void main() {
  vUv = uv;
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorld = world.xyz;
  vNormal = normalize(mat3(modelMatrix) * normal);
  vec3 t = normalize(mat3(modelMatrix) * tangent.xyz);
  vTangent = t;
  vBitangent = normalize(cross(vNormal, t) * tangent.w);
  gl_Position = projectionMatrix * viewMatrix * world;
  #include <logdepthbuf_vertex>
}
`;

const earthFragment = /* glsl */ `
uniform sampler2D dayMap;
uniform sampler2D nightMap;
uniform sampler2D specMap;
uniform sampler2D normalMap;
uniform vec3 sunDirection;
varying vec2 vUv;
varying vec3 vNormal;
varying vec3 vTangent;
varying vec3 vBitangent;
varying vec3 vWorld;
#include <common>
#include <logdepthbuf_pars_fragment>
void main() {
  float specMask = texture2D(specMap, vUv).r;
  float land = 1.0 - smoothstep(0.25, 0.72, specMask);
  vec3 tn = texture2D(normalMap, vUv).xyz * 2.0 - 1.0;
  tn.xy *= 0.42 * land;
  vec3 n = normalize(vTangent * tn.x + vBitangent * tn.y + vNormal * tn.z);
  vec3 sun = normalize(sunDirection);
  float ndotl = dot(n, sun);
  float terminator = smoothstep(-0.06, 0.2, ndotl);
  vec3 day = sRGBTransferEOTF(texture2D(dayMap, vUv)).rgb;
  vec3 nightTex = sRGBTransferEOTF(texture2D(nightMap, vUv)).rgb;
  float city = smoothstep(0.015, 0.45, max(nightTex.r, max(nightTex.g, nightTex.b)));
  vec3 cities = nightTex * vec3(1.08, 0.9, 0.68) * (1.35 + city * 1.7);
  vec3 viewDir = normalize(cameraPosition - vWorld);
  vec3 halfDir = normalize(sun + viewDir);
  float spec = smoothstep(0.82, 0.98, pow(max(dot(n, halfDir), 0.0), 36.0)) * specMask * terminator;
  float lambert = clamp(ndotl, 0.0, 1.0);
  vec3 dayLit = day * (0.055 + 0.945 * lambert);
  vec3 nightLit = cities + day * 0.01;
  vec3 color = mix(nightLit, dayLit, terminator);
  color += vec3(0.95, 0.97, 1.0) * spec * 0.75;
  gl_FragColor = vec4(color, 1.0);
  #include <colorspace_fragment>
  #include <logdepthbuf_fragment>
}
`;

const cloudVertex = /* glsl */ `
varying vec2 vUv;
varying vec3 vNormal;
varying vec3 vWorld;
#include <common>
#include <logdepthbuf_pars_vertex>
void main() {
  vUv = uv;
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorld = world.xyz;
  vNormal = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * world;
  #include <logdepthbuf_vertex>
}
`;

const cloudFragment = /* glsl */ `
uniform sampler2D cloudMap;
uniform vec3 sunDirection;
varying vec2 vUv;
varying vec3 vNormal;
#include <common>
#include <logdepthbuf_pars_fragment>
void main() {
  vec4 tex = texture2D(cloudMap, vUv);
  float alpha = tex.a;
  if (alpha < 0.03) discard;
  float light = smoothstep(-0.25, 0.55, dot(normalize(vNormal), normalize(sunDirection)));
  vec3 color = vec3(0.82, 0.88, 0.95) * (0.18 + 0.82 * light);
  gl_FragColor = vec4(color, alpha * 0.72);
  #include <colorspace_fragment>
  #include <logdepthbuf_fragment>
}
`;

const atmosphereVertex = /* glsl */ `
varying vec3 vNormal;
varying vec3 vWorld;
#include <common>
#include <logdepthbuf_pars_vertex>
void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vWorld = world.xyz;
  vNormal = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * world;
  #include <logdepthbuf_vertex>
}
`;

const atmosphereFragment = /* glsl */ `
uniform vec3 sunDirection;
varying vec3 vNormal;
varying vec3 vWorld;
#include <common>
#include <logdepthbuf_pars_fragment>
void main() {
  vec3 n = normalize(vNormal);
  vec3 viewDir = normalize(cameraPosition - vWorld);
  float fresnel = pow(1.0 - clamp(dot(n, viewDir), 0.0, 1.0), 3.6);
  float sun = dot(n, normalize(sunDirection));
  float day = smoothstep(-0.15, 0.45, sun);
  float altitude = length(cameraPosition) / 6378.137 - 1.0;
  float proximity = smoothstep(0.04, 0.42, altitude);
  vec3 color = mix(vec3(0.05, 0.12, 0.28), vec3(0.45, 0.72, 1.0), day);
  float alpha = fresnel * (0.16 + 0.8 * day) * proximity;
  if (alpha < 0.01) discard;
  gl_FragColor = vec4(color, alpha);
  #include <colorspace_fragment>
  #include <logdepthbuf_fragment>
}
`;

function parallelLines(step: number, radius: number, major: boolean): Float32Array {
  const positions: number[] = [];
  const segments = major ? 96 : 64;
  const lats: number[] = [];
  const lons: number[] = [];
  for (let lat = -90 + step; lat < 90; lat += step) {
    if (major ? lat % 90 === 0 : lat % 90 !== 0) lats.push(lat);
  }
  if (major) lats.push(0);
  for (let lon = -180; lon < 180; lon += step) {
    if (major ? lon % 90 === 0 : lon % 90 !== 0) lons.push(lon);
  }
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  for (const lat of lats) {
    for (let i = 0; i < segments; i += 1) {
      const lon1 = -180 + (360 * i) / segments;
      const lon2 = -180 + (360 * (i + 1)) / segments;
      latLonToThree(lat, lon1, radius, a);
      latLonToThree(lat, lon2, radius, b);
      positions.push(a.x, a.y, a.z, b.x, b.y, b.z);
    }
  }
  for (const lon of lons) {
    for (let i = 0; i < segments; i += 1) {
      const lat1 = -90 + (180 * i) / segments;
      const lat2 = -90 + (180 * (i + 1)) / segments;
      latLonToThree(lat1, lon, radius, a);
      latLonToThree(lat2, lon, radius, b);
      positions.push(a.x, a.y, a.z, b.x, b.y, b.z);
    }
  }
  return new Float32Array(positions);
}

function lineMesh(positions: Float32Array, color: number, opacity: number): THREE.LineSegments {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const material = new THREE.LineBasicMaterial({
    color,
    transparent: true,
    opacity,
    depthWrite: false,
  });
  return new THREE.LineSegments(geometry, material);
}

function pickTextureTier(renderer: THREE.WebGLRenderer): 2048 | 4096 | 8192 {
  const max = renderer.capabilities.maxTextureSize;
  const coarse = window.matchMedia('(pointer: coarse)').matches;
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 8;
  if (max < 4096 || memory <= 2) return 2048;
  if (coarse || max < 8192 || memory < 4) return 4096;
  return 8192;
}

function flatNormal(): THREE.DataTexture {
  const data = new Uint8Array([128, 128, 255, 255]);
  const texture = new THREE.DataTexture(data, 1, 1);
  texture.colorSpace = THREE.LinearSRGBColorSpace;
  texture.needsUpdate = true;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearFilter;
  texture.generateMipmaps = false;
  return texture;
}

function prepareTexture(texture: THREE.Texture, anisotropy: number): THREE.Texture {
  texture.colorSpace = THREE.LinearSRGBColorSpace;
  texture.anisotropy = anisotropy;
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.needsUpdate = true;
  return texture;
}

async function loadTexture(url: string, anisotropy: number): Promise<THREE.Texture> {
  const texture = await new THREE.TextureLoader().loadAsync(url);
  return prepareTexture(texture, anisotropy);
}

function swapTexture(slot: { value: THREE.Texture }, next: THREE.Texture): void {
  const previous = slot.value;
  slot.value = next;
  previous.dispose();
}

async function upgradeEarth(
  uniforms: {
    dayMap: { value: THREE.Texture };
    nightMap: { value: THREE.Texture };
    specMap: { value: THREE.Texture };
    normalMap: { value: THREE.Texture };
  },
  tier: 4096 | 8192,
  anisotropy: number,
): Promise<void> {
  try {
    const [day, night, spec, normal] = await Promise.all([
      loadTexture(asset('textures/earth_day_4k.jpg'), anisotropy),
      loadTexture(asset('textures/earth_night_4k.jpg'), anisotropy),
      loadTexture(asset('textures/earth_spec_4k.jpg'), anisotropy),
      loadTexture(asset('textures/earth_normal_4k.jpg'), anisotropy),
    ]);
    swapTexture(uniforms.dayMap, day);
    swapTexture(uniforms.nightMap, night);
    swapTexture(uniforms.specMap, spec);
    swapTexture(uniforms.normalMap, normal);
    document.documentElement.dataset.earth = '4096';
    if (tier >= 8192) {
      const [day8, night8] = await Promise.all([
        loadTexture(asset('textures/earth_day_8k.jpg'), anisotropy),
        loadTexture(asset('textures/earth_night_8k.jpg'), anisotropy),
      ]);
      swapTexture(uniforms.dayMap, day8);
      swapTexture(uniforms.nightMap, night8);
      document.documentElement.dataset.earth = '8192';
    }
  } catch (error) {
    console.warn('Textures haute résolution indisponibles', error);
  } finally {
    document.documentElement.dataset.earthDetail = 'ready';
  }
}

interface BorderFeature {
  geometry: { type: string; coordinates: number[][] | number[][][] };
}

export interface EarthView {
  group: THREE.Group;
  setSun: (direction: THREE.Vector3) => void;
  setGridVisible: (visible: boolean) => void;
  setBordersVisible: (visible: boolean) => void;
  setCloudsVisible: (visible: boolean) => void;
  setCloudPhase: (radians: number) => void;
}

export async function createEarth(renderer: THREE.WebGLRenderer): Promise<EarthView> {
  const anisotropy = renderer.capabilities.getMaxAnisotropy();
  const tier = pickTextureTier(renderer);
  const [dayMap, nightMap, specMap, cloudMap] = await Promise.all([
    loadTexture(asset('textures/earth_day.jpg'), anisotropy),
    loadTexture(asset('textures/earth_night.png'), anisotropy),
    loadTexture(asset('textures/earth_spec.jpg'), anisotropy),
    loadTexture(asset('textures/earth_clouds.png'), anisotropy),
  ]);
  const normalMap = prepareTexture(flatNormal(), 1);

  const sun = new THREE.Vector3(1, 0, 0);
  const group = new THREE.Group();
  group.name = 'earth';

  const geometry = new THREE.SphereGeometry(RE_KM, 256, 160);
  geometry.computeTangents();
  const uniforms = {
    dayMap: { value: dayMap },
    nightMap: { value: nightMap },
    specMap: { value: specMap },
    normalMap: { value: normalMap },
    sunDirection: { value: sun },
  };
  const earth = new THREE.Mesh(
    geometry,
    new THREE.ShaderMaterial({
      uniforms,
      vertexShader: earthVertex,
      fragmentShader: earthFragment,
      toneMapped: false,
    }),
  );
  earth.renderOrder = 0;
  group.add(earth);

  const radius = RE_KM * 1.0022;
  const grid = new THREE.Group();
  grid.add(lineMesh(parallelLines(30, radius, false), 0x9aafc4, 0.16));
  grid.add(lineMesh(parallelLines(90, radius, true), 0xd5e4f2, 0.38));
  grid.visible = false;
  grid.renderOrder = 1;
  group.add(grid);

  const borders = await loadBorders(RE_KM * 1.0028);
  if (borders) {
    borders.visible = false;
    borders.renderOrder = 2;
    group.add(borders);
  }

  const clouds = new THREE.Mesh(
    new THREE.SphereGeometry(RE_KM * 1.012, 96, 64),
    new THREE.ShaderMaterial({
      uniforms: {
        cloudMap: { value: cloudMap },
        sunDirection: { value: sun },
      },
      vertexShader: cloudVertex,
      fragmentShader: cloudFragment,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
    }),
  );
  clouds.renderOrder = 3;
  group.add(clouds);

  const atmosphere = new THREE.Mesh(
    new THREE.SphereGeometry(RE_KM * 1.028, 128, 96),
    new THREE.ShaderMaterial({
      uniforms: { sunDirection: { value: sun } },
      vertexShader: atmosphereVertex,
      fragmentShader: atmosphereFragment,
      transparent: true,
      depthWrite: false,
      side: THREE.FrontSide,
      blending: THREE.NormalBlending,
      toneMapped: false,
    }),
  );
  atmosphere.renderOrder = 4;
  group.add(atmosphere);

  document.documentElement.dataset.earth = '2048';
  document.documentElement.dataset.earthDetail = tier === 2048 ? 'ready' : 'loading';
  if (tier !== 2048) {
    void upgradeEarth(uniforms, tier, anisotropy);
  }

  return {
    group,
    setSun(direction: THREE.Vector3) {
      sun.copy(direction);
    },
    setGridVisible(visible: boolean) {
      grid.visible = visible;
    },
    setBordersVisible(visible: boolean) {
      if (borders) borders.visible = visible;
    },
    setCloudsVisible(visible: boolean) {
      clouds.visible = visible;
    },
    setCloudPhase(radians: number) {
      clouds.rotation.y = radians;
    },
  };
}

async function loadBorders(radius: number): Promise<THREE.LineSegments | null> {
  try {
    const response = await fetch(asset('data/borders.geojson'));
    if (!response.ok) return null;
    const data = (await response.json()) as { features: BorderFeature[] };
    const positions: number[] = [];
    const a = new THREE.Vector3();
    const b = new THREE.Vector3();
    const pushLine = (line: number[][]) => {
      for (let i = 0; i < line.length - 1; i += 1) {
        const p = line[i];
        const q = line[i + 1];
        if (!p || !q || p.length < 2 || q.length < 2) continue;
        latLonToThree(p[1], p[0], radius, a);
        latLonToThree(q[1], q[0], radius, b);
        if (a.distanceTo(b) > radius * 0.35) continue;
        positions.push(a.x, a.y, a.z, b.x, b.y, b.z);
      }
    };
    for (const feature of data.features) {
      const geometry = feature.geometry;
      if (!geometry) continue;
      if (geometry.type === 'LineString') pushLine(geometry.coordinates as number[][]);
      else if (geometry.type === 'MultiLineString') {
        for (const line of geometry.coordinates as number[][][]) pushLine(line);
      }
    }
    if (!positions.length) return null;
    return lineMesh(new Float32Array(positions), 0xe7eef6, 0.55);
  } catch {
    return null;
  }
}

export function createStars(): THREE.Points {
  const count = 1600;
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i += 1) {
    const r = RE_KM * (55 + Math.random() * 70);
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    positions[i * 3 + 1] = r * Math.cos(phi);
    positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    const shade = 0.62 + Math.random() * 0.38;
    colors[i * 3] = shade;
    colors[i * 3 + 1] = shade;
    colors[i * 3 + 2] = Math.min(1, shade * 1.05);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const material = new THREE.PointsMaterial({
    size: 1.35,
    sizeAttenuation: false,
    vertexColors: true,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
  });
  const stars = new THREE.Points(geometry, material);
  stars.renderOrder = -1;
  stars.frustumCulled = false;
  return stars;
}
