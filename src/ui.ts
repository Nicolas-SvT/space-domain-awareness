import { formatClock, formatCount, formatDeg, formatEcc, formatEpoch, formatKm, formatLat, formatLon, formatPeriod, formatSpeed, orbitDataLabel } from './format.ts';
import { GROUP_LABEL, regimeLabel } from './presentation.ts';
import { cosparId } from './regime.ts';
import type { DiscosRecord } from './discos.ts';
import type { ColorMode, FilterState, GroupId, LiveFix, Regime, SatObject, ViewPreset } from './types.ts';
import { GROUPS, REGIMES, defaultFilters } from './types.ts';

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
}

export class Ui {
  readonly filters: FilterState = defaultFilters();
  private scrubbing = false;
  private activeResult = -1;
  private hits: SearchHit[] = [];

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
    byId('discos-save').addEventListener('click', () => {
      const input = byId<HTMLInputElement>('discos-token');
      const value = input.value.trim();
      if (!value) {
        byId('discos-settings-status').textContent = 'Collez un jeton avant d’enregistrer.';
        return;
      }
      input.value = '';
      byId('discos-settings-status').textContent = 'Jeton enregistré dans ce navigateur uniquement.';
      this.handlers.onDiscosSave(value);
    });
    byId('discos-clear').addEventListener('click', () => {
      byId<HTMLInputElement>('discos-token').value = '';
      byId('discos-settings-status').textContent = 'Jeton effacé de ce navigateur.';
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

  setLoader(text: string | null): void {
    const loader = byId('loader');
    if (text === null) {
      loader.classList.add('is-done');
      window.setTimeout(() => loader.setAttribute('hidden', ''), 450);
      return;
    }
    loader.hidden = false;
    loader.classList.remove('is-done');
    byId('loader-text').textContent = text;
  }

  setPlaying(playing: boolean): void {
    const button = byId('btn-play');
    button.textContent = playing ? 'Pause' : 'Lecture';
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
    this.shownLabel = shown === total
      ? `${formatCount(total)} objets`
      : `${formatCount(shown)} / ${formatCount(total)}`;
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

  setSource(label: string, title: string, generated: string): void {
    this.sourceLabel = label;
    this.sourceTitle = title;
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
    node.textContent = parts.join(' · ');
    node.title = [this.sourceTitle, 'TLE publiques. Ne remplace pas un catalogue opérationnel.'].filter(Boolean).join(' ');
    byId('btn-filters').title = parts.length ? `Filtres · ${parts.join(' · ')}` : 'Filtres';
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
      empty.textContent = 'Aucun objet';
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
      note.textContent = 'Éléments de plus de 21 jours : la position SGP4 est indicative.';
    } else {
      note.hidden = true;
      note.textContent = '';
    }
    const meta = [regimeLabel(sat), ...sat.g.map((group) => GROUP_LABEL[group])];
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
    const status = byId('discos-settings-status');
    if (!status.textContent) status.textContent = stored ? 'Jeton enregistré dans ce navigateur.' : '';
  }

  setDiscos(record: DiscosRecord | null, mode: 'direct' | 'embarqué' | 'absent' | 'pending', message: string | null): void {
    const source = byId('panel-sources');
    const titles: Record<typeof mode, string> = {
      direct: 'Caractéristiques ESA DISCOS, requête directe.',
      embarqué: 'Caractéristiques ESA DISCOS, fichier embarqué.',
      pending: 'Interrogation ESA DISCOS…',
      absent: 'Orbite propagée depuis les TLE CelesTrak.',
    };
    source.textContent = record ? 'CelesTrak · DISCOS' : 'CelesTrak';
    source.title = titles[mode];
    const note = byId('discos-note');
    note.hidden = !message;
    note.textContent = message ?? '';
    const block = byId('discos-block');
    text('d-class', record ? classLabel(record.objectClass) : null);
    text('d-mass', record?.massKg != null ? massLabel(record.massKg) : null);
    text('d-shape', record?.shape ?? null);
    text('d-dim', record ? dimensionsLabel(record) : null);
    text('d-xsec', record ? crossSectionLabel(record) : null);
    text('d-mission', record?.mission ?? null);
    text('d-ops', record && record.operators.length ? record.operators.join(', ') : null);
    text('d-country', record && record.countries.length ? record.countries.join(', ') : null);
    text('d-launch', record ? launchLabel(record) : null);
    text('d-reentry', record?.reentryEpoch ?? null);
    const filled = Boolean(block.querySelector('.facts div:not(.is-empty)'));
    block.hidden = !filled;
  }

  closePanel(): void {
    byId('panel').hidden = true;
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

const CLASS_FR: Record<string, string> = {
  Payload: 'Charge utile',
  'Rocket Body': 'Corps de lanceur',
  'Rocket Debris': 'Débris de lanceur',
  Debris: 'Débris',
  'Mission Related Object': 'Objet lié à la mission',
  Unknown: 'Inconnu',
};

function massLabel(kg: number): string {
  const fmt = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: kg >= 100 ? 0 : 2 });
  return `${fmt.format(kg)} kg`;
}

function classLabel(value: string | null): string | null {
  if (!value) return null;
  return CLASS_FR[value] ?? value;
}

function dimensionsLabel(record: DiscosRecord): string | null {
  const metres = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 });
  const parts: string[] = [];
  if (record.diameterM != null) parts.push(`Ø ${metres.format(record.diameterM)} m`);
  const box = [record.lengthM, record.widthM, record.heightM, record.depthM].filter(
    (value): value is number => value != null,
  );
  if (box.length) parts.push(`${box.map((value) => metres.format(value)).join(' × ')} m`);
  if (record.spanM != null) parts.push(`envergure ${metres.format(record.spanM)} m`);
  return parts.length ? parts.join(' · ') : null;
}

function crossSectionLabel(record: DiscosRecord): string | null {
  const area = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 });
  if (record.xSectAvgM2 == null && record.xSectMinM2 == null && record.xSectMaxM2 == null) return null;
  const average = record.xSectAvgM2 != null ? `${area.format(record.xSectAvgM2)} m²` : '—';
  const min = record.xSectMinM2 != null ? area.format(record.xSectMinM2) : '—';
  const max = record.xSectMaxM2 != null ? area.format(record.xSectMaxM2) : '—';
  return `${average} (min ${min} · max ${max})`;
}

function launchLabel(record: DiscosRecord): string | null {
  const parts = [record.launchDate, record.launchVehicle, record.launchSite].filter((value): value is string => Boolean(value));
  return parts.length ? parts.join(' · ') : null;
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
