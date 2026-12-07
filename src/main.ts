import './style.css';

import * as satellite from 'satellite.js';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { asset, buildCatalog, loadFallback, loadPublished, type BuiltCatalog } from './catalog.ts';
import { BLOC_COLOR, monthIndex } from './blocs.ts';
import { LaunchColumns } from './columns.ts';
import { EMPTY_GCAT, type GcatFile } from './gcat.ts';
import { EMPTY_LAUNCHES, aggregate, type LaunchFile, type UpcomingLaunch } from './launches.ts';
import { UPCOMING_STATIC_PATH, readUpcomingPayload } from './upcoming.ts';
import { DensityShells } from './shells.ts';
import { isEmbedSearch } from './deploy.ts';
import { RE_KM, SIDEREAL_DAY_S, eciToThree } from './coords.ts';
import {
  DiscosAuthError,
  DiscosCorsError,
  EMPTY_DISCOS,
  clearDiscosToken,
  fetchDiscosObject,
  readDiscosToken,
  writeDiscosToken,
  type DiscosFile,
} from './discos.ts';
import { createEarth, createStars, type EarthView } from './earth.ts';
import { matchesQuery, objectVisible, searchRank } from './filters.ts';
import { applyDom, initLang } from './i18n.ts';
import { geodeticExtremes, geodeticFix } from './live.ts';
import { colorOf } from './presentation.ts';
import { Propagator } from './propagator.ts';
import { SatelliteLayer } from './satellites.ts';
import { sunDirectionThree } from './sun.ts';
import { OrbitTracks } from './tracks.ts';
import type { GroupId, Regime, SatObject, ViewPreset } from './types.ts';
import { Ui } from './ui.ts';

const PRESET_DISTANCE: Record<ViewPreset, number> = {
  leo: 2.55,
  meo: 4.8,
  geo: 10.5,
  ensemble: 18,
};

const canvas = document.querySelector<HTMLCanvasElement>('#view');
if (!canvas) throw new Error('Canevas introuvable');

initLang();
applyDom();
applySocialMeta();
if (isEmbedSearch(window.location.search)) document.documentElement.classList.add('is-embed');

if (!supportsWebGL()) {
  revealWebglFallback();
} else {
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  logarithmicDepthBuffer: true,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
renderer.setClearColor(0x0b0f1a, 1);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NoToneMapping;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(42, 1, 8, RE_KM * 500);
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.085;
controls.zoomSpeed = 0.55;
controls.rotateSpeed = 0.42;
controls.panSpeed = 0.55;
controls.zoomToCursor = true;
controls.enablePan = true;
controls.touches = {
  ONE: THREE.TOUCH.ROTATE,
  TWO: THREE.TOUCH.DOLLY_PAN,
};
controls.minDistance = RE_KM * 1.05;
controls.maxDistance = RE_KM * 80;
controls.target.set(0, 0, 0);

const sun = new THREE.Vector3(1, 0, 0);
const satPos = new THREE.Vector3();
const pickPos = new THREE.Vector3();
const ndc = new THREE.Vector4();
const rayOrigin = new THREE.Vector3();
const rayDir = new THREE.Vector3();

let earth: EarthView | null = null;
let tracks: OrbitTracks | null = null;
let catalog: BuiltCatalog | null = null;
let layer: SatelliteLayer | null = null;
let propagator: Propagator | null = null;
let installGeneration = 0;
let selected: number | null = null;
let simTime = Date.now();
let playing = true;
let speed = 3600;
let lastFrame = performance.now();
let lastPropagated = Number.NaN;
let lastTrackTime = Number.NaN;
let extremes: { perigeeKm: number; apogeeKm: number } | null = null;
let discosBundle: DiscosFile = EMPTY_DISCOS;
let discosToken = readDiscosToken();
let discosGeneration = 0;
const anchor = Date.now();
let hoverX = 0;
let hoverY = 0;
let hoverDirty = false;
let dragged = false;
let downX = 0;
let downY = 0;

interface Tween {
  start: number;
  duration: number;
  fromCam: THREE.Vector3;
  toCam: THREE.Vector3;
  fromTarget: THREE.Vector3;
  toTarget: THREE.Vector3;
}
let tween: Tween | null = null;

const ui = new Ui({
  onFilters: () => {
    applyFilters();
    updateSearch();
  },
  onPlayToggle: () => {
    playing = !playing;
    ui.setPlaying(playing);
  },
  onSpeed: (value) => {
    speed = value;
    ui.setSpeed(speed);
  },
  onNow: () => {
    simTime = Date.now();
  },
  onJump: (delta) => {
    simTime += delta;
  },
  onScrub: (time) => {
    simTime = time;
  },
  onSelect: (id) => {
    const index = catalog?.objects.findIndex((sat) => sat.id === id) ?? -1;
    if (index >= 0) selectIndex(index, true);
  },
  onQuick: (which) => selectQuick(which),
  onClose: () => selectIndex(null, false),
  onFrame: () => {
    if (selected !== null && positionSelected(simTime)) framePosition(satPos);
  },
  onPreset: (preset) => setPreset(preset),
  onDiscosSave: (token) => {
    writeDiscosToken(token);
    discosToken = token;
    const satno = selected !== null ? catalog?.objects[selected]?.id : undefined;
    if (satno) void showDiscos(satno);
  },
  onDiscosClear: () => {
    clearDiscosToken();
    discosToken = null;
    const satno = selected !== null ? catalog?.objects[selected]?.id : undefined;
    if (satno) void showDiscos(satno);
  },
  onMode: (mode) => {
    columns.group.visible = mode === 'launches';
    if (mode === 'orbits') tracks?.hide();
    applyFilters();
    redrawLaunches();
  },
  onLaunch: () => redrawLaunches(),
});

ui.setPlaying(playing);
ui.setSpeed(speed);
ui.setDiscosStored(discosToken !== null);
ui.paintWindow();

const columns = new LaunchColumns();
const shells = new DensityShells();
let launches: LaunchFile = EMPTY_LAUNCHES;
let upcoming: UpcomingLaunch[] = [];
let gcatFile: GcatFile = EMPTY_GCAT;
let launchClock = 0;
let hoverOrbit: number | null = null;

function resize(): void {
  const width = window.innerWidth;
  const height = window.innerHeight;
  camera.aspect = width / Math.max(height, 1);
  camera.updateProjectionMatrix();
  renderer.setSize(width, height, false);
}

function placeOverview(): void {
  sunDirectionThree(new Date(simTime), sun);
  const up = new THREE.Vector3(0, 1, 0);
  const side = new THREE.Vector3().crossVectors(sun, up);
  if (side.lengthSq() < 1e-4) side.set(1, 0, 0);
  side.normalize();
  camera.position.copy(side.multiplyScalar(RE_KM * 2.7).add(new THREE.Vector3(0, RE_KM * 0.7, 0)));
  controls.target.set(0, 0, 0);
  controls.update();
}

function cancelTween(): void {
  tween = null;
  controls.enabled = true;
}

function animateCamera(toCam: THREE.Vector3, toTarget: THREE.Vector3): void {
  tween = {
    start: performance.now(),
    duration: 850,
    fromCam: camera.position.clone(),
    toCam,
    fromTarget: controls.target.clone(),
    toTarget,
  };
  controls.enabled = false;
}

function ease(t: number): number {
  return t < 0.5 ? 2 * t * t : 1 - ((-2 * t + 2) ** 2) / 2;
}

function setPreset(preset: ViewPreset): void {
  const fromEarth = camera.position.clone();
  if (fromEarth.lengthSq() < 1) fromEarth.set(1, 0.4, 1);
  fromEarth.normalize().multiplyScalar(RE_KM * PRESET_DISTANCE[preset]);
  animateCamera(fromEarth, new THREE.Vector3(0, 0, 0));
}

function framePosition(position: THREE.Vector3): void {
  const radial = position.clone().normalize();
  const side = new THREE.Vector3().crossVectors(radial, new THREE.Vector3(0, 1, 0));
  if (side.lengthSq() < 1e-4) side.set(1, 0, 0);
  side.normalize();
  const distance = Math.max(RE_KM * 1.05, Math.min(position.length() * 0.62, RE_KM * 4.2));
  const dest = position.clone()
    .addScaledVector(radial, distance * 0.45)
    .addScaledVector(side, distance * 0.82)
    .add(new THREE.Vector3(0, distance * 0.28, 0));
  if (dest.length() < RE_KM * 1.25) dest.copy(radial).multiplyScalar(RE_KM * 2.6);
  animateCamera(dest, position.clone());
}

function updateMinDistance(): void {
  const targetRadius = controls.target.length();
  controls.minDistance = targetRadius < RE_KM * 1.02 ? RE_KM * 1.06 - targetRadius : 60;
}

function isVector(value: unknown): value is { x: number; y: number; z: number } {
  return typeof value === 'object' && value !== null && 'x' in value;
}

function positionSelected(timeMs: number): boolean {
  if (!catalog || selected === null) return false;
  const satrec = catalog.satrecs[selected];
  if (!satrec) return false;
  const pv = satellite.propagate(satrec, new Date(timeMs));
  if (!isVector(pv.position)) return false;
  eciToThree(pv.position.x, pv.position.y, pv.position.z, satPos);
  return true;
}

function occulted(position: THREE.Vector3): boolean {
  rayOrigin.copy(camera.position);
  rayDir.copy(position).sub(rayOrigin);
  const distance = rayDir.length();
  if (distance < 1) return false;
  rayDir.multiplyScalar(1 / distance);
  const b = rayOrigin.dot(rayDir);
  const c = rayOrigin.lengthSq() - RE_KM * RE_KM;
  const disc = b * b - c;
  if (disc < 0) return false;
  const t = -b - Math.sqrt(disc);
  return t > 1 && t < distance - 1;
}

function pick(clientX: number, clientY: number): number | null {
  if (!catalog || !layer) return null;
  const rect = canvas!.getBoundingClientRect();
  const x = clientX - rect.left;
  const y = clientY - rect.top;
  let best = -1;
  let bestDist = 12;
  const objects = catalog.objects;
  for (let i = 0; i < objects.length; i += 1) {
    if (!objectVisible(objects[i], ui.filters, layer.isValid(i))) continue;
    ndc.set(layer.positions[i * 3], layer.positions[i * 3 + 1], layer.positions[i * 3 + 2], 1);
    ndc.applyMatrix4(camera.matrixWorldInverse).applyMatrix4(camera.projectionMatrix);
    if (ndc.w <= 0) continue;
    const sx = (ndc.x / ndc.w * 0.5 + 0.5) * rect.width;
    const sy = (-ndc.y / ndc.w * 0.5 + 0.5) * rect.height;
    const dist = Math.hypot(sx - x, sy - y);
    if (dist >= bestDist) continue;
    pickPos.set(layer.positions[i * 3], layer.positions[i * 3 + 1], layer.positions[i * 3 + 2]);
    if (occulted(pickPos)) continue;
    bestDist = dist;
    best = i;
  }
  return best >= 0 ? best : null;
}

function applyFilters(): void {
  if (!catalog || !layer || !earth || !tracks) return;
  const filters = ui.filters;
  earth.setGridVisible(filters.showGrid);
  earth.setBordersVisible(filters.showBorders);
  earth.setCloudsVisible(filters.showClouds);
  const shown = layer.apply(catalog.objects, filters, selected);
  ui.setShown(shown, catalog.objects.length);
  if (selected !== null && !layer.isValid(selected)) tracks.hide();
  lastTrackTime = Number.NaN;
}

function updateSearch(): void {
  if (!catalog) return;
  const query = ui.filters.query;
  if (!query.trim()) {
    ui.setResults([]);
    return;
  }
  const hits = catalog.objects.filter((sat) => matchesQuery(sat, query));
  hits.sort((a, b) => searchRank(a, query) - searchRank(b, query) || a.n.localeCompare(b.n, 'fr'));
  ui.setResults(hits.slice(0, 8).map((sat) => ({
    id: sat.id,
    name: sat.n,
    meta: `${sat.regime} · ${sat.id}`,
  })));
}

function inventory(objects: SatObject[]): { regimes: Record<Regime, number>; groups: Record<GroupId, number> } {
  const regimes = { LEO: 0, MEO: 0, GEO: 0, HEO: 0 };
  const groups = { actifs: 0, stations: 0, gnss: 0, geo: 0, debris: 0 };
  for (const sat of objects) {
    regimes[sat.regime] += 1;
    for (const group of sat.g) groups[group] += 1;
  }
  return { regimes, groups };
}

function selectIndex(index: number | null, frameIt: boolean): void {
  selected = index;
  if (!catalog || !layer || index === null) {
    selected = null;
    extremes = null;
    discosGeneration += 1;
    ui.closePanel();
    ui.setTag(null, 0, 0);
    tracks?.hide();
    if (layer) layer.setMarker(null, [1, 1, 1]);
    applyFilters();
    return;
  }
  const sat = catalog.objects[index];
  if (!ui.filters.regimes[sat.regime]) ui.filters.regimes[sat.regime] = true;
  if (!sat.g.some((group) => ui.filters.groups[group])) ui.filters.groups[sat.g[0]] = true;
  for (const input of document.querySelectorAll<HTMLInputElement>('[data-regime]')) {
    input.checked = ui.filters.regimes[input.dataset.regime as Regime];
  }
  for (const input of document.querySelectorAll<HTMLInputElement>('[data-group]')) {
    input.checked = ui.filters.groups[input.dataset.group as GroupId];
  }
  ui.openPanel(sat);
  void showDiscos(sat.id);
  applyFilters();
  lastTrackTime = Number.NaN;
  if (frameIt && positionSelected(simTime)) framePosition(satPos);
}

function selectQuick(which: 'iss' | 'gps'): void {
  if (!catalog) return;
  if (which === 'iss') {
    const iss = catalog.objects.find((sat) => sat.id === 25544);
    if (iss) selectIndex(iss.index, true);
    return;
  }
  const gps = catalog.objects.find((sat) => sat.g.includes('gnss') && /GPS|NAVSTAR/i.test(sat.n));
  if (gps) selectIndex(gps.index, true);
}

function showOrbitFor(index: number | null): void {
  if (!tracks || !catalog || index === null || !catalog.objects[index] || !catalog.satrecs[index] || ui.mode === 'launches') {
    tracks?.hide();
    return;
  }
  const sat = catalog.objects[index];
  const rgb = colorOf(sat, ui.filters.colorMode);
  tracks.setColor(new THREE.Color(rgb[0], rgb[1], rgb[2]).getHex());
  tracks.update(catalog.satrecs[index], sat, simTime, true, false);
}

function refreshTracks(force: boolean): void {
  if (!tracks || !catalog || selected === null || !catalog.objects[selected] || !catalog.satrecs[selected]) {
    if (selected === null && hoverOrbit === null) tracks?.hide();
    return;
  }
  if (!force && Math.abs(simTime - lastTrackTime) < 1000) return;
  const sat = catalog.objects[selected];
  extremes = geodeticExtremes(catalog.satrecs[selected], sat.periodMin, simTime);
  const rgb = colorOf(sat, ui.filters.colorMode);
  tracks.setColor(new THREE.Color(rgb[0], rgb[1], rgb[2]).getHex());
  tracks.update(catalog.satrecs[selected], sat, simTime, ui.filters.showOrbit, ui.filters.showGround);
  lastTrackTime = simTime;
}

async function install(built: BuiltCatalog): Promise<void> {
  const generation = ++installGeneration;
  const previousId = selected !== null && catalog ? catalog.objects[selected]?.id ?? null : null;
  selected = null;
  propagator?.destroy();
  propagator = null;
  if (layer) {
    scene.remove(layer.points);
    scene.remove(layer.marker);
    layer.points.geometry.dispose();
    (layer.points.material as THREE.Material).dispose();
    layer.marker.geometry.dispose();
    (layer.marker.material as THREE.Material).dispose();
    layer = null;
  }
  catalog = built;
  const nextLayer = new SatelliteLayer(built.objects.length);
  nextLayer.setStationScales(built.objects);
  const next = new Propagator(built.objects);
  let resolveFirst: () => void = () => {};
  const firstPositions = new Promise<void>((resolve) => {
    resolveFirst = resolve;
  });
  next.onPositions = (positions, valid) => {
    if (generation !== installGeneration) return;
    nextLayer.setPositions(positions, valid);
    const shown = nextLayer.apply(built.objects, ui.filters, selected);
    ui.setShown(shown, built.objects.length);
    resolveFirst();
  };
  await next.whenReady();
  if (generation !== installGeneration) {
    next.destroy();
    return;
  }
  layer = nextLayer;
  propagator = next;
  scene.add(layer.points);
  scene.add(layer.marker);
  const counts = inventory(built.objects);
  ui.setInventory(counts.regimes, counts.groups);
  ui.setSource(built.source, built.generated);
  if (previousId !== null) {
    const match = built.objects.findIndex((sat) => sat.id === previousId);
    selected = match >= 0 ? match : null;
    if (selected === null) {
      ui.closePanel();
      tracks?.hide();
    } else {
      ui.openPanel(built.objects[selected]);
      void showDiscos(built.objects[selected].id);
    }
  }
  ui.setShown(0, built.objects.length);
  lastTrackTime = Number.NaN;
  next.request(simTime);
  lastPropagated = simTime;
  await Promise.race([
    firstPositions,
    new Promise<void>((resolve) => {
      window.setTimeout(resolve, 20000);
    }),
  ]);
}

function sliderBounds(): { min: number; max: number } {
  const past = 12 * 3600 * 1000;
  const future = 72 * 3600 * 1000;
  return {
    min: Math.min(anchor - past, simTime),
    max: Math.max(anchor + future, simTime),
  };
}

function updateSelectionVisual(): void {
  if (!catalog || !layer || selected === null) {
    layer?.setMarker(null, [1, 1, 1]);
    ui.setTag(null, 0, 0);
    return;
  }
  const sat = catalog.objects[selected];
  const satrec = catalog.satrecs[selected];
  if (!sat || !satrec) {
    selected = null;
    layer.setMarker(null, [1, 1, 1]);
    ui.setTag(null, 0, 0);
    return;
  }
  const fix = geodeticFix(satrec, simTime);
  ui.updateDynamics(fix, extremes);
  const ok = positionSelected(simTime);
  if (!ok) {
    layer.setMarker(null, [1, 1, 1]);
    ui.setTag(null, 0, 0);
    return;
  }
  const rgb = colorOf(sat, ui.filters.colorMode);
  layer.setMarker(satPos, rgb);
  const rect = canvas!.getBoundingClientRect();
  ndc.set(satPos.x, satPos.y, satPos.z, 1);
  ndc.applyMatrix4(camera.matrixWorldInverse).applyMatrix4(camera.projectionMatrix);
  if (ndc.w <= 0 || occulted(satPos)) {
    ui.setTag(null, 0, 0);
    return;
  }
  const x = (ndc.x / ndc.w * 0.5 + 0.5) * rect.width;
  const y = (-ndc.y / ndc.w * 0.5 + 0.5) * rect.height;
  ui.setTag(`${sat.n} · ${sat.id}`, x, y);
}

function frame(now: number): void {
  const dt = Math.min(0.05, (now - lastFrame) / 1000);
  lastFrame = now;
  if (playing) simTime += dt * speed * 1000;

  if (tween) {
    const t = Math.min(1, (now - tween.start) / tween.duration);
    const k = ease(t);
    camera.position.lerpVectors(tween.fromCam, tween.toCam, k);
    controls.target.lerpVectors(tween.fromTarget, tween.toTarget, k);
    if (t >= 1) cancelTween();
  }

  updateMinDistance();
  controls.update();
  if (!earth || !tracks) {
    renderer.render(scene, camera);
    requestAnimationFrame(frame);
    return;
  }
  sunDirectionThree(new Date(simTime), sun);
  earth.setSun(sun);
  earth.group.rotation.y = satellite.gstime(new Date(simTime));
  earth.setCloudPhase(((simTime / 1000) * (Math.PI * 2)) / (SIDEREAL_DAY_S * 12));
  const distance = camera.position.length();
  const shell = THREE.MathUtils.smoothstep(distance, RE_KM * 3.3, RE_KM * 8);
  if (ui.mode === 'launches') {
    shells.setAmount(0);
    layer?.setPointAlpha(0.16);
    if (ui.launch.playing) {
      launchClock += dt;
      if (launchClock > 0.75) {
        launchClock = 0;
        const limit = monthIndex(new Date().getUTCFullYear(), 12);
        if (ui.launch.end >= limit) ui.launch.playing = false;
        else {
          ui.launch.start += 12;
          ui.launch.end += 12;
          redrawLaunches();
        }
      }
    }
  } else {
    shells.setAmount(shell);
    layer?.setPointAlpha(1 - shell * 0.92);
  }

  if (propagator && simTime !== lastPropagated) {
    propagator.request(simTime);
    lastPropagated = simTime;
  }
  if (selected !== null) refreshTracks(false);
  updateSelectionVisual();

  const bounds = sliderBounds();
  ui.setClock(new Date(simTime));
  ui.setScrub(simTime, bounds.min, bounds.max);

  if (hoverDirty) {
    hoverDirty = false;
    const hit = ui.mode === 'orbits' ? pick(hoverX, hoverY) : null;
    canvas!.style.cursor = hit === null ? 'grab' : 'pointer';
    if (ui.mode === 'orbits' && selected === null && hit !== hoverOrbit) {
      hoverOrbit = hit;
      showOrbitFor(hit);
    }
  }

  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

canvas.addEventListener('pointerdown', (event) => {
  downX = event.clientX;
  downY = event.clientY;
  dragged = false;
  cancelTween();
});
canvas.addEventListener('pointermove', (event) => {
  if (Math.hypot(event.clientX - downX, event.clientY - downY) > 4) dragged = true;
  hoverX = event.clientX;
  hoverY = event.clientY;
  hoverDirty = true;
});
canvas.addEventListener('pointerup', (event) => {
  if (dragged || event.button !== 0 || !canvas) return;
  if (ui.mode === 'launches') {
    const rect = canvas.getBoundingClientRect();
    const hit = columns.nearest(event.clientX, event.clientY, camera, rect, earth?.group.matrixWorld ?? new THREE.Matrix4());
    if (hit?.siteId) {
      focusSite(hit.siteId, hit.name);
      ui.setTag(hit.note === 'construction' ? `${hit.name}` : `${hit.name} · ${hit.total}`, event.clientX - rect.left, event.clientY - rect.top);
      return;
    }
    if (hit) ui.setTag(`${hit.name} · ${hit.note}`, event.clientX - rect.left, event.clientY - rect.top);
    return;
  }
  hoverOrbit = null;
  selectIndex(pick(event.clientX, event.clientY), false);
});
canvas.addEventListener('contextmenu', (event) => event.preventDefault());

window.addEventListener('keydown', (event) => {
  const target = event.target;
  const typing = target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement;
  if (event.code === 'Space' && !typing) {
    event.preventDefault();
    playing = !playing;
    ui.setPlaying(playing);
  } else if (event.key === 'Escape') {
    selectIndex(null, false);
  }
});
window.addEventListener('resize', resize);
const appRoot = document.getElementById('app');
if (appRoot) new ResizeObserver(() => resize()).observe(appRoot);
canvas.addEventListener('webglcontextlost', (event) => {
  event.preventDefault();
  revealWebglFallback();
});

async function showDiscos(satno: number): Promise<void> {
  const generation = ++discosGeneration;
  const bundled = discosBundle.objects[String(satno)] ?? null;
  const hasBundle = Boolean(bundled);
  if (!discosToken) {
    ui.setDiscos(bundled, hasBundle ? 'embarqué' : 'absent', null, hasBundle);
    return;
  }
  ui.setDiscos(bundled, 'pending', null, hasBundle);
  try {
    const live = await fetchDiscosObject(discosToken, satno);
    if (generation !== discosGeneration) return;
    if (live) {
      ui.setDiscos(live, 'direct', null, true);
      return;
    }
    ui.setDiscos(bundled, hasBundle ? 'embarqué' : 'absent', 'none', hasBundle);
  } catch (error) {
    if (generation !== discosGeneration) return;
    const note = error instanceof DiscosCorsError ? 'cors' : error instanceof DiscosAuthError ? 'auth' : 'down';
    ui.setDiscos(bundled, hasBundle ? 'embarqué' : 'absent', note, hasBundle);
  }
}

async function loadGcatBundle(): Promise<void> {
  try {
    const response = await fetch(asset('data/gcat.json'));
    if (!response.ok) return;
    const file = (await response.json()) as GcatFile;
    if (file && file.objects && typeof file.objects === 'object') {
      gcatFile = file;
      ui.setGcat(file);
    }
  } catch {
    // La fiche reste limitée aux TLE et à DISCOS si l’instantané GCAT est absent.
  }
}

async function loadLaunches(): Promise<void> {
  try {
    const response = await fetch(asset('data/launches.json'));
    if (response.ok) {
      const file = (await response.json()) as LaunchFile;
      if (file?.rows?.length) {
        launches = file;
        upcoming = file.upcoming ?? [];
      }
    }
  } catch {
    launches = EMPTY_LAUNCHES;
  }
  try {
    const live = import.meta.env.VITE_DATA_SOURCE === 'static'
      ? await fetch(asset(UPCOMING_STATIC_PATH), { signal: AbortSignal.timeout(8000) })
      : await fetch(new URL('/api/launches', window.location.origin), { signal: AbortSignal.timeout(8000) });
    if (live.ok) {
      const payload = readUpcomingPayload(await live.json());
      if (payload?.upcoming.length) upcoming = payload.upcoming;
    }
  } catch {
    // L’instantané embarqué couvre les lancements annoncés.
  }
  redrawLaunches();
}

function redrawLaunches(): void {
  const result = aggregate(launches, ui.launch);
  const ghosts = launches.sites.filter((site) => site.ghost);
  columns.setColumns(result.columns, ui.mode === 'launches' ? upcoming : [], ghosts);
  ui.paintWindow();
  ui.paintBalance(result.byBloc, result.timeline, (bloc) => {
    const rgb = BLOC_COLOR[bloc as keyof typeof BLOC_COLOR] ?? BLOC_COLOR.other;
    return `rgb(${Math.round(rgb[0] * 255)} ${Math.round(rgb[1] * 255)} ${Math.round(rgb[2] * 255)})`;
  });
}

function focusSite(siteId: string, name: string): void {
  const site = launches.sites.find((item) => item.id === siteId);
  const codes = new Set(site?.codes ?? [siteId]);
  const ids = new Set<number>();
  for (const [norad, row] of Object.entries(gcatFile.objects)) {
    const code = row[5];
    if (code && codes.has(code)) ids.add(Number(norad));
  }
  ui.filters.siteNorads = ids.size ? ids : null;
  ui.setSiteChip(name);
  ui.setMode('orbits');
  columns.group.visible = false;
  applyFilters();
}

async function loadDiscosBundle(): Promise<void> {
  try {
    const response = await fetch(asset('data/discos.json'));
    if (!response.ok) return;
    const file = (await response.json()) as DiscosFile;
    if (file && file.objects && typeof file.objects === 'object') discosBundle = file;
  } catch {
    discosBundle = EMPTY_DISCOS;
  }
}

async function boot(): Promise<void> {
  resize();
  scene.add(createStars());
  earth = await createEarth(renderer);
  scene.add(earth.group);
  earth.group.add(columns.group);
  scene.add(shells.group);
  columns.group.visible = false;
  tracks = new OrbitTracks(earth.group);
  scene.add(tracks.orbit);
  await Promise.all([loadDiscosBundle(), loadGcatBundle(), loadLaunches()]);
  placeOverview();
  requestAnimationFrame(frame);

  ui.setLoader('loader.catalog');
  const fallback = buildCatalog(await loadFallback());
  await install(fallback);
  ui.setLoader(null);

  try {
    const live = buildCatalog(await loadPublished());
    const actifs = live.objects.filter((sat) => sat.g.includes('actifs')).length;
    if (actifs > 5000) await install(live);
  } catch {
    // Le point d’accès ou, en développement, CelesTrak est injoignable : l’instantané reste affiché.
  }
}

boot().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : 'Erreur inattendue';
  ui.setLoader('loader.fail', { message });
});
}

function supportsWebGL(): boolean {
  try {
    const probe = document.createElement('canvas');
    return Boolean(probe.getContext('webgl2') || probe.getContext('webgl'));
  } catch {
    return false;
  }
}

function revealWebglFallback(): void {
  document.getElementById('loader')?.setAttribute('hidden', '');
  const node = document.getElementById('webgl-fallback');
  if (node) node.hidden = false;
}

function applySocialMeta(): void {
  const image = new URL(`${import.meta.env.BASE_URL}brand/logo-jns.svg`, window.location.href).href;
  const page = new URL(window.location.href);
  page.search = '';
  page.hash = '';
  setMeta('property', 'og:image', image);
  setMeta('property', 'og:url', page.href);
}

function setMeta(attribute: 'property' | 'name', key: string, content: string): void {
  let element = document.head.querySelector(`meta[${attribute}="${key}"]`);
  if (!element) {
    element = document.createElement('meta');
    element.setAttribute(attribute, key);
    document.head.append(element);
  }
  element.setAttribute('content', content);
}
