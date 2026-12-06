import { formatClock, formatCount, formatDeg, formatEcc, formatEpoch, formatKm, formatLat, formatLon, formatPeriod, formatSpeed, orbitDataLabel, sourceStatus } from './format.ts';
import { intlLocale, onLang, setLang, t, type MessageKey } from './i18n.ts';
import { groupLabel, regimeLabel } from './presentation.ts';
import { cosparId } from './regime.ts';
import type { DiscosRecord } from './discos.ts';
import { EMPTY_GCAT, gcatView, type GcatFile } from './gcat.ts';
import { monthIndex, type Camp } from './blocs.ts';
import { presetRange, type LaunchReading } from './launches.ts';
import type { ColorMode, FilterState, GroupId, LiveFix, Regime, SatObject, ViewPreset } from './types.ts';
import { GROUPS, REGIMES, defaultFilters } from './types.ts';

export type DiscosMode = 'direct' | 'embarqué' | 'absent' | 'pending';
export type DiscosNote = 'none' | 'cors' | 'auth' | 'down' | null;

export interface SearchHit {
  id: number;
  name: string;
  meta: string;
}

export interface UiHandlers {
  onFilters: () => void;
  onPlayToggle: () => void;
  onSpeed: (speed: number) => void;
  onNow: () => void;
  onJump: (deltaMs: number) => void;
  onScrub: (timeMs: number) => void;
  onSelect: (id: number) => void;
  onQuick: (which: 'iss' | 'gps') => void;
  onClose: () => void;
  onFrame: () => void;
  onPreset: (preset: ViewPreset) => void;
  onDiscosSave: (token: string) => void;
  onDiscosClear: () => void;
  onMode: (mode: 'orbits' | 'launches') => void;
  onLaunch: () => void;
}

export class Ui {
  readonly filters: FilterState = defaultFilters();
  private scrubbing = false;
  private activeResult = -1;
  private hits: SearchHit[] = [];
  private playing = true;
  private shown = 0;
  private total = 0;
  private rawSource = '';
  private generated = '';
  private panelSat: SatObject | null = null;
  private discosRecord: DiscosRecord | null = null;
  private discosMode: DiscosMode = 'absent';
  private discosNote: DiscosNote = null;
  private discosBundled = false;
  private discosOpen = false;
  private discosStatus: MessageKey | '' = '';
  private loaderKey: MessageKey | null = null;
  private loaderVars: Record<string, string | number> | undefined;
  private gcat: GcatFile = EMPTY_GCAT;
  mode: 'orbits' | 'launches' = 'orbits';
  readonly launch = {
    reading: 'site' as LaunchReading,
    military: false,
    failures: false,
    entrants: false,
    camps: [] as Camp[],
    start: monthIndex(2010, 1),
    end: monthIndex(2026, 12),
    playing: false,
  };

  constructor(private readonly handlers: UiHandlers) {
    this.bind();
  }

  private bind(): void {
    for (const input of document.querySelectorAll<HTMLInputElement>('[data-regime]')) {
      input.addEventListener('change', () => {
        const regime = input.dataset.regime as Regime;
        this.filters.regimes[regime] = input.checked;
        this.handlers.onFilters();
      });
    }
    for (const input of document.querySelectorAll<HTMLInputElement>('[data-group]')) {
      input.addEventListener('change', () => {
        const group = input.dataset.group as GroupId;
        this.filters.groups[group] = input.checked;
        this.handlers.onFilters();
      });
    }
    byId('opt-grid').addEventListener('change', () => {
      this.filters.showGrid = byId<HTMLInputElement>('opt-grid').checked;
      this.handlers.onFilters();
    });
    byId('opt-borders').addEventListener('change', () => {
      this.filters.showBorders = byId<HTMLInputElement>('opt-borders').checked;
      this.handlers.onFilters();
    });
    byId('opt-clouds').addEventListener('change', () => {
      this.filters.showClouds = byId<HTMLInputElement>('opt-clouds').checked;
      this.handlers.onFilters();
    });
    byId('opt-orbit').addEventListener('change', () => {
      this.filters.showOrbit = byId<HTMLInputElement>('opt-orbit').checked;
      this.handlers.onFilters();
    });
    byId('opt-ground').addEventListener('change', () => {
      this.filters.showGround = byId<HTMLInputElement>('opt-ground').checked;
      this.handlers.onFilters();
    });
    for (const button of document.querySelectorAll<HTMLButtonElement>('[data-color]')) {
      button.addEventListener('click', () => {
        this.filters.colorMode = button.dataset.color as ColorMode;
        this.syncColorMode();
        this.handlers.onFilters();
      });
    }
    for (const button of document.querySelectorAll<HTMLButtonElement>('[data-preset]')) {
      button.addEventListener('click', () => this.handlers.onPreset(button.dataset.preset as ViewPreset));
    }
    byId('btn-reset').addEventListener('click', () => {
      this.filters.regimes = { LEO: true, MEO: true, GEO: true, HEO: true };
      this.filters.groups = { actifs: true, stations: true, gnss: true, geo: true, debris: true };
      this.filters.query = '';
      byId<HTMLInputElement>('search').value = '';
      this.syncChecks();
      this.setResults([]);
      this.handlers.onFilters();
    });
    byId('btn-play').addEventListener('click', () => this.handlers.onPlayToggle());
    byId('btn-now').addEventListener('click', () => this.handlers.onNow());
    byId('btn-frame').addEventListener('click', () => this.handlers.onFrame());
    byId('panel-close').addEventListener('click', () => this.handlers.onClose());
    for (const button of document.querySelectorAll<HTMLButtonElement>('[data-speed]')) {
      button.addEventListener('click', () => this.handlers.onSpeed(Number(button.dataset.speed)));
    }
    for (const button of document.querySelectorAll<HTMLButtonElement>('[data-jump]')) {
      button.addEventListener('click', () => this.handlers.onJump(Number(button.dataset.jump)));
    }
    for (const button of document.querySelectorAll<HTMLButtonElement>('[data-quick]')) {
      button.addEventListener('click', () => this.handlers.onQuick(button.dataset.quick as 'iss' | 'gps'));
    }
    for (const button of document.querySelectorAll<HTMLButtonElement>('[data-app-mode]')) {
      button.addEventListener('click', () => {
        const mode = button.dataset.appMode === 'launches' ? 'launches' : 'orbits';
        this.setMode(mode);
        this.handlers.onMode(mode);
      });
    }
    for (const button of document.querySelectorAll<HTMLButtonElement>('[data-reading]')) {
      button.addEventListener('click', () => {
        this.launch.reading = (button.dataset.reading as LaunchReading) || 'site';
        for (const item of document.querySelectorAll<HTMLButtonElement>('[data-reading]')) {
          item.setAttribute('aria-pressed', item === button ? 'true' : 'false');
        }
        this.handlers.onLaunch();
      });
    }
    for (const button of document.querySelectorAll<HTMLButtonElement>('[data-window]')) {
      button.addEventListener('click', () => {
        const preset = button.dataset.window;
        if (preset !== 'cold' && preset !== 'post' && preset !== 'new' && preset !== 'year') return;
        const range = presetRange(preset);
        this.launch.start = range.start;
        this.launch.end = range.end;
        this.launch.playing = false;
        byId<HTMLInputElement>('win-start').value = String(range.start);
        byId<HTMLInputElement>('win-end').value = String(range.end);
        byId('launch-play').textContent = t('launch.play');
        this.paintWindow();
        this.handlers.onLaunch();
      });
    }
    for (const button of document.querySelectorAll<HTMLButtonElement>('[data-camp]')) {
      button.addEventListener('click', () => {
        const camp = button.dataset.camp as Camp;
        const index = this.launch.camps.indexOf(camp);
        if (index >= 0) this.launch.camps.splice(index, 1);
        else this.launch.camps.push(camp);
        button.setAttribute('aria-pressed', this.launch.camps.includes(camp) ? 'true' : 'false');
        this.handlers.onLaunch();
      });
    }
    for (const id of ['opt-military', 'opt-failures', 'opt-entrants'] as const) {
      byId(id).addEventListener('change', () => {
        this.launch.military = byId<HTMLInputElement>('opt-military').checked;
        this.launch.failures = byId<HTMLInputElement>('opt-failures').checked;
        this.launch.entrants = byId<HTMLInputElement>('opt-entrants').checked;
        this.handlers.onLaunch();
      });
    }
    for (const id of ['win-start', 'win-end']) {
      byId(id).addEventListener('input', () => {
        const start = Number(byId<HTMLInputElement>('win-start').value);
        const end = Number(byId<HTMLInputElement>('win-end').value);
        this.launch.start = Math.min(start, end);
        this.launch.end = Math.max(start, end);
        this.paintWindow();
        this.handlers.onLaunch();
      });
    }
    byId('launch-play').addEventListener('click', () => {
      this.launch.playing = !this.launch.playing;
      byId('launch-play').textContent = t(this.launch.playing ? 'launch.pause' : 'launch.play');
    });
    byId('site-clear').addEventListener('click', () => {
      this.filters.siteNorads = null;
      byId('site-clear').hidden = true;
      this.handlers.onFilters();
    });
    for (const button of document.querySelectorAll<HTMLButtonElement>('[data-set-lang]')) {
      button.addEventListener('click', () => {
        const next = button.dataset.setLang;
        if (next === 'en' || next === 'fr') setLang(next);
      });
    }
    onLang(() => this.refreshLocale());
    this.setPlaying(true);
    byId('discos-save').addEventListener('click', () => {
      const input = byId<HTMLInputElement>('discos-token');
      const value = input.value.trim();
      if (!value) {
        this.paintDiscosStatus('token.missing');
        return;
      }
      input.value = '';
      this.paintDiscosStatus('token.savedOnly');
      this.handlers.onDiscosSave(value);
    });
    byId('discos-clear').addEventListener('click', () => {
      byId<HTMLInputElement>('discos-token').value = '';
      this.paintDiscosStatus('token.cleared');
      this.handlers.onDiscosClear();
    });

    const search = byId<HTMLInputElement>('search');
    search.addEventListener('input', () => {
      this.filters.query = search.value;
      this.activeResult = -1;
      this.handlers.onFilters();
    });
    search.addEventListener('keydown', (event) => {
      if (event.key === 'ArrowDown') {
        event.preventDefault();
        this.moveResult(1);
      } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        this.moveResult(-1);
      } else if (event.key === 'Enter') {
        event.preventDefault();
        const hit = this.hits[this.activeResult] ?? this.hits[0];
        if (hit) this.handlers.onSelect(hit.id);
      } else if (event.key === 'Escape') {
        this.setResults([]);
      }
    });

    const scrubber = byId<HTMLInputElement>('scrubber');
    scrubber.addEventListener('pointerdown', () => {
      this.scrubbing = true;
    });
    scrubber.addEventListener('input', () => {
      this.handlers.onScrub(Number(scrubber.value));
    });
    const endScrub = () => {
      this.scrubbing = false;
    };
    scrubber.addEventListener('pointerup', endScrub);
    scrubber.addEventListener('change', endScrub);
    scrubber.addEventListener('blur', endScrub);
    const filters = byId('filters');
    const toggle = byId('btn-filters');
    toggle.addEventListener('click', () => {
      filters.hidden = !filters.hidden;
      toggle.setAttribute('aria-expanded', filters.hidden ? 'false' : 'true');
    });
  }

  setLoader(key: MessageKey | null, vars?: Record<string, string | number>): void {
    const loader = byId('loader');
    this.loaderKey = key;
    this.loaderVars = vars;
    if (key === null) {
      loader.classList.add('is-done');
      window.setTimeout(() => loader.setAttribute('hidden', ''), 450);
      return;
    }
    loader.hidden = false;
    loader.classList.remove('is-done');
    byId('loader-text').textContent = t(key, vars);
  }

  setMode(mode: 'orbits' | 'launches'): void {
    this.mode = mode;
    document.documentElement.classList.toggle('is-launches', mode === 'launches');
    for (const button of document.querySelectorAll<HTMLButtonElement>('[data-app-mode]')) {
      button.setAttribute('aria-pressed', button.dataset.appMode === mode ? 'true' : 'false');
    }
  }

  setSiteChip(name: string | null): void {
    const button = byId('site-clear');
    button.hidden = !name;
    button.textContent = name ? t('launch.from', { name }) : '';
  }

  paintWindow(): void {
    const start = indexLabel(this.launch.start);
    const end = indexLabel(this.launch.end);
    byId('window-label').textContent = `${start} – ${end}`;
  }

  paintBalance(share: Record<string, number>, timeline: { label: string; byBloc: Record<string, number> }[], color: (bloc: string) => string): void {
    const total = Object.values(share).reduce((sum, value) => sum + value, 0) || 1;
    const bar = byId('launch-share');
    bar.replaceChildren();
    for (const [bloc, count] of Object.entries(share)) {
      if (!count) continue;
      const block = document.createElement('b');
      block.style.width = `${(count / total) * 100}%`;
      block.style.background = color(bloc);
      block.title = `${bloc} ${count}`;
      bar.append(block);
    }
    const chart = byId('launch-chart');
    chart.replaceChildren();
    const peak = Math.max(1, ...timeline.map((bucket) => Object.values(bucket.byBloc).reduce((sum, value) => sum + value, 0)));
    for (const bucket of timeline) {
      const column = document.createElement('i');
      column.title = bucket.label;
      for (const [bloc, count] of Object.entries(bucket.byBloc)) {
        if (!count) continue;
        const block = document.createElement('b');
        block.style.height = `${(count / peak) * 100}%`;
        block.style.background = color(bloc);
        column.append(block);
      }
      chart.append(column);
    }
  }

  setPlaying(playing: boolean): void {
    this.playing = playing;
    const button = byId('btn-play');
    button.textContent = t(playing ? 'play.pause' : 'play.play');
    button.setAttribute('aria-pressed', playing ? 'true' : 'false');
  }

  setSpeed(speed: number): void {
    for (const button of document.querySelectorAll<HTMLButtonElement>('[data-speed]')) {
      button.setAttribute('aria-pressed', Number(button.dataset.speed) === speed ? 'true' : 'false');
    }
  }

  setClock(date: Date): void {
    byId('clock').textContent = formatClock(date);
  }

  setScrub(timeMs: number, min: number, max: number): void {
    if (this.scrubbing) return;
    const input = byId<HTMLInputElement>('scrubber');
    input.min = String(min);
    input.max = String(max);
    input.value = String(timeMs);
  }

  private shownLabel = '';
  private sourceLabel = '';
  private sourceTitle = '';

  setShown(shown: number, total: number): void {
    this.shown = shown;
    this.total = total;
    this.shownLabel = shown === total
      ? t('objects.all', { n: formatCount(total) })
      : t('objects.some', { shown: formatCount(shown), total: formatCount(total) });
    this.renderCredits();
  }

  setInventory(regimes: Record<Regime, number>, groups: Record<GroupId, number>): void {
    for (const regime of REGIMES) {
      const node = document.getElementById(`count-${regime}`);
      if (node) node.textContent = formatCount(regimes[regime]);
    }
    for (const group of GROUPS) {
      const node = document.getElementById(`count-${group}`);
      if (node) node.textContent = formatCount(groups[group]);
    }
  }

  setSource(source: string, generated: string): void {
    this.rawSource = source;
    this.generated = generated;
    const status = sourceStatus(source, generated);
    this.sourceLabel = status.label;
    this.sourceTitle = status.title;
    this.renderCredits();
    const freshness = orbitDataLabel(generated);
    const node = byId('data-freshness');
    node.hidden = false;
    node.textContent = freshness.text;
    node.title = freshness.title;
    node.classList.toggle('is-stale', freshness.stale);
  }

  private renderCredits(): void {
    const node = byId('credits');
    const parts = [this.shownLabel, this.sourceLabel].filter(Boolean);
    const detail = parts.join(' · ');
    node.textContent = detail;
    node.title = [this.sourceTitle, t('source.disclaimer')].filter(Boolean).join(' ');
    byId('btn-filters').title = detail ? t('filters.with', { detail }) : t('filters.button');
  }

  setResults(hits: SearchHit[]): void {
    this.hits = hits;
    const list = byId('results');
    list.replaceChildren();
    if (!this.filters.query.trim()) {
      list.hidden = true;
      return;
    }
    if (hits.length === 0) {
      list.hidden = false;
      const empty = document.createElement('p');
      empty.className = 'empty';
      empty.textContent = t('results.empty');
      list.append(empty);
      return;
    }
    list.hidden = false;
    hits.forEach((hit, index) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.setAttribute('aria-selected', index === this.activeResult ? 'true' : 'false');
      const name = document.createElement('span');
      name.className = 'name';
      name.textContent = hit.name;
      const meta = document.createElement('span');
      meta.className = 'meta';
      meta.textContent = hit.meta;
      button.append(name, meta);
      button.addEventListener('click', () => this.handlers.onSelect(hit.id));
      list.append(button);
    });
  }

  openPanel(sat: SatObject): void {
    this.panelSat = sat;
    const panel = byId('panel');
    panel.hidden = false;
    byId('panel-name').textContent = sat.n;
    byId('panel-norad').textContent = `NORAD ${sat.id}`;
    byId('v-apo').textContent = formatKm(sat.apogeeKm);
    byId('v-per').textContent = formatKm(sat.perigeeKm);
    byId('v-inc').textContent = formatDeg(sat.inclinationDeg);
    byId('v-period').textContent = formatPeriod(sat.periodMin);
    byId('v-ecc').textContent = formatEcc(sat.eccentricity);
    byId('v-epoch').textContent = formatEpoch(sat.epochMs);
    byId('v-cospar').textContent = cosparId(sat.l1) || '—';
    const note = byId('epoch-note');
    const ageDays = (Date.now() - sat.epochMs) / 86400000;
    if (ageDays > 21) {
      note.hidden = false;
      note.textContent = t('epoch.old');
    } else {
      note.hidden = true;
      note.textContent = '';
    }
    const meta = [regimeLabel(sat), ...sat.g.map((group) => groupLabel(group))];
    byId('panel-meta').textContent = meta.join(' · ');
  }

  updateDynamics(fix: LiveFix | null, range?: { perigeeKm: number; apogeeKm: number } | null): void {
    byId('v-alt').textContent = fix ? formatKm(fix.altitudeKm) : '—';
    byId('v-lat').textContent = fix ? formatLat(fix.latitudeDeg) : '—';
    byId('v-lon').textContent = fix ? formatLon(fix.longitudeDeg) : '—';
    byId('v-speed').textContent = fix ? formatSpeed(fix.speedKms) : '—';
    if (!fix || !range) return;
    const perigee = Math.min(range.perigeeKm, fix.altitudeKm);
    const apogee = Math.max(range.apogeeKm, fix.altitudeKm);
    byId('v-per').textContent = formatKm(perigee);
    byId('v-apo').textContent = formatKm(apogee);
  }

  setDiscosStored(stored: boolean): void {
    if (!this.discosStatus) this.paintDiscosStatus(stored ? 'token.stored' : '');
  }

  setGcat(file: GcatFile): void {
    this.gcat = file;
    if (this.discosOpen) this.setDiscos(this.discosRecord, this.discosMode, this.discosNote, this.discosBundled);
  }

  setDiscos(record: DiscosRecord | null, mode: DiscosMode, note: DiscosNote, bundled = false): void {
    this.discosOpen = true;
    this.discosRecord = record;
    this.discosMode = mode;
    this.discosNote = note;
    this.discosBundled = bundled;
    const source = byId('panel-sources');
    const titles: Record<DiscosMode, MessageKey> = {
      direct: 'discos.mode.direct',
      embarqué: 'discos.mode.bundled',
      pending: 'discos.mode.pending',
      absent: 'discos.mode.absent',
    };
    const catalog = this.panelSat ? gcatView(this.gcat, this.panelSat.id) : null;
    const gcatBlock = byId('gcat-block');
    text('g-op', catalog ? joinParts(catalog.operator, catalog.country) : null);
    text('g-mfr', catalog?.manufacturer ?? null);
    text('g-mission', catalog?.typeCode ? gcatType(catalog.typeCode) : null);
    text('g-status', catalog?.statusCode ? gcatStatus(catalog.statusCode) : null);
    text('g-launch', catalog ? joinParts(catalog.launchDate, catalog.launchSite) : null);
    const gcatFilled = Boolean(gcatBlock.querySelector('#gcat-facts div:not(.is-empty)'));
    gcatBlock.hidden = !gcatFilled;
    const message = discosMessage(note, bundled);
    const noteNode = byId('discos-note');
    noteNode.hidden = !message;
    noteNode.textContent = message ?? '';
    const block = byId('discos-block');
    const gcatMission = Boolean(catalog?.typeCode);
    const gcatOperator = Boolean(catalog?.operator);
    const gcatCountry = Boolean(catalog?.country);
    const gcatLaunch = Boolean(catalog?.launchDate || catalog?.launchSite);
    text('d-class', gcatMission ? null : record ? classLabel(record.objectClass) : null);
    text('d-mass', record?.massKg != null ? massLabel(record.massKg) : null);
    text('d-shape', record?.shape ?? null);
    text('d-dim', record ? dimensionsLabel(record) : null);
    text('d-xsec', record ? crossSectionLabel(record) : null);
    text('d-mission', gcatMission ? null : record?.mission ?? null);
    text('d-ops', gcatOperator ? null : record && record.operators.length ? record.operators.join(', ') : null);
    text('d-country', gcatCountry ? null : record && record.countries.length ? record.countries.join(', ') : null);
    text('d-launch', gcatLaunch ? null : record ? launchLabel(record) : null);
    text('d-reentry', record?.reentryEpoch ?? null);
    const discosFilled = Boolean(block.querySelector('.facts div:not(.is-empty)'));
    block.hidden = !discosFilled;
    source.textContent = gcatFilled && discosFilled
      ? t('source.gcatDiscos')
      : gcatFilled
        ? t('source.gcat')
        : discosFilled
          ? t('discos.with')
          : t('source.celestrak');
    source.title = t(titles[mode]);
  }

  closePanel(): void {
    this.panelSat = null;
    this.discosOpen = false;
    byId('panel').hidden = true;
  }

  private paintDiscosStatus(key: MessageKey | ''): void {
    this.discosStatus = key;
    byId('discos-settings-status').textContent = key ? t(key) : '';
  }

  private refreshLocale(): void {
    this.setPlaying(this.playing);
    if (this.total) this.setShown(this.shown, this.total);
    if (this.generated) this.setSource(this.rawSource, this.generated);
    if (this.panelSat) this.openPanel(this.panelSat);
    if (this.discosOpen) this.setDiscos(this.discosRecord, this.discosMode, this.discosNote, this.discosBundled);
    if (this.discosStatus) this.paintDiscosStatus(this.discosStatus);
    if (this.loaderKey) byId('loader-text').textContent = t(this.loaderKey, this.loaderVars);
    this.setResults(this.hits);
  }

  setTag(text: string | null, x: number, y: number): void {
    const tag = byId('tag');
    if (!text) {
      tag.hidden = true;
      return;
    }
    tag.hidden = false;
    tag.textContent = text;
    tag.style.left = `${x}px`;
    tag.style.top = `${y}px`;
  }

  private syncChecks(): void {
    for (const input of document.querySelectorAll<HTMLInputElement>('[data-regime]')) {
      input.checked = this.filters.regimes[input.dataset.regime as Regime];
    }
    for (const input of document.querySelectorAll<HTMLInputElement>('[data-group]')) {
      input.checked = this.filters.groups[input.dataset.group as GroupId];
    }
  }

  private syncColorMode(): void {
    for (const button of document.querySelectorAll<HTMLButtonElement>('[data-color]')) {
      button.setAttribute('aria-pressed', button.dataset.color === this.filters.colorMode ? 'true' : 'false');
    }
  }

  private moveResult(delta: number): void {
    if (!this.hits.length) return;
    const next = this.activeResult < 0 ? 0 : (this.activeResult + delta + this.hits.length) % this.hits.length;
    this.activeResult = next;
    this.setResults(this.hits);
  }
}

const CLASS_KEY: Record<string, MessageKey> = {
  Payload: 'class.payload',
  'Rocket Body': 'class.rocket',
  'Rocket Debris': 'class.rocketDebris',
  Debris: 'class.debris',
  'Mission Related Object': 'class.mission',
  Unknown: 'class.unknown',
};

function metresFormat(): Intl.NumberFormat {
  return new Intl.NumberFormat(intlLocale(), { maximumFractionDigits: 2 });
}

function massLabel(kg: number): string {
  const fmt = new Intl.NumberFormat(intlLocale(), { maximumFractionDigits: kg >= 100 ? 0 : 2 });
  return `${fmt.format(kg)} kg`;
}

function classLabel(value: string | null): string | null {
  if (!value) return null;
  const key = CLASS_KEY[value];
  return key ? t(key) : value;
}

function dimensionsLabel(record: DiscosRecord): string | null {
  const metres = metresFormat();
  const parts: string[] = [];
  if (record.diameterM != null) parts.push(`Ø ${metres.format(record.diameterM)} m`);
  const box = [record.lengthM, record.widthM, record.heightM, record.depthM].filter(
    (value): value is number => value != null,
  );
  if (box.length) parts.push(`${box.map((value) => metres.format(value)).join(' × ')} m`);
  if (record.spanM != null) parts.push(t('dim.span', { n: metres.format(record.spanM) }));
  return parts.length ? parts.join(' · ') : null;
}

function crossSectionLabel(record: DiscosRecord): string | null {
  const area = metresFormat();
  if (record.xSectAvgM2 == null && record.xSectMinM2 == null && record.xSectMaxM2 == null) return null;
  const avg = record.xSectAvgM2 != null ? `${area.format(record.xSectAvgM2)} m²` : '—';
  const min = record.xSectMinM2 != null ? area.format(record.xSectMinM2) : '—';
  const max = record.xSectMaxM2 != null ? area.format(record.xSectMaxM2) : '—';
  return t('xsec.value', { avg, min, max });
}

function discosMessage(note: DiscosNote, bundled: boolean): string | null {
  if (!note) return null;
  if (note === 'none') return t('discos.none');
  const fallback = t(bundled ? 'discos.fallback.yes' : 'discos.fallback.no');
  const lead = note === 'cors' ? t('discos.cors') : note === 'auth' ? t('discos.auth') : t('discos.down');
  return `${lead} ${fallback}`;
}

function launchLabel(record: DiscosRecord): string | null {
  const parts = [record.launchDate, record.launchVehicle, record.launchSite].filter((value): value is string => Boolean(value));
  return parts.length ? parts.join(' · ') : null;
}

const GCAT_TYPE: Record<string, MessageKey> = {
  P: 'gcat.type.P',
  R: 'gcat.type.R',
  D: 'gcat.type.D',
  C: 'gcat.type.C',
};

const GCAT_STATUS: Record<string, MessageKey> = {
  O: 'gcat.status.O',
  OX: 'gcat.status.OX',
  R: 'gcat.status.R',
  D: 'gcat.status.D',
  L: 'gcat.status.L',
  A: 'gcat.status.A',
  AO: 'gcat.status.A',
  ATT: 'gcat.status.A',
  GRP: 'gcat.status.GRP',
  N: 'gcat.status.N',
  DK: 'gcat.status.DK',
  DSO: 'gcat.status.DSO',
};

function gcatType(code: string): string {
  const key = GCAT_TYPE[code];
  return key ? t(key) : code;
}

function gcatStatus(code: string): string {
  const key = GCAT_STATUS[code];
  return key ? t(key) : code;
}

function joinParts(...parts: Array<string | null>): string | null {
  const values = parts.filter((part): part is string => Boolean(part && part.trim()));
  return values.length ? values.join(' · ') : null;
}

function indexLabel(index: number): string {
  return String(1957 + Math.floor(index / 12));
}

function text(id: string, value: string | null): void {
  const node = byId(id);
  const empty = !value || !value.trim();
  node.textContent = empty ? '—' : value;
  node.closest('div')?.classList.toggle('is-empty', empty);
}

function byId<T extends HTMLElement = HTMLElement>(id: string): T {
  const node = document.getElementById(id);
  if (!node) throw new Error(`Élément manquant : ${id}`);
  return node as T;
}
