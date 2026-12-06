export type Regime = 'LEO' | 'MEO' | 'GEO' | 'HEO';

export type GroupId = 'actifs' | 'stations' | 'gnss' | 'geo' | 'debris';

export type ColorMode = 'regime' | 'categorie';

export type ViewPreset = 'leo' | 'meo' | 'geo' | 'ensemble';

export interface CatalogFile {
  generated: string;
  source: string;
  objects: CatalogObject[];
}

export interface CatalogObject {
  n: string;
  id: number;
  g: GroupId[];
  l1: string;
  l2: string;
}

export interface OrbitalElements {
  regime: Regime;
  inclinationDeg: number;
  eccentricity: number;
  periodMin: number;
  apogeeKm: number;
  perigeeKm: number;
  semiMajorKm: number;
  epochMs: number;
}

export interface SatObject extends CatalogObject, OrbitalElements {
  index: number;
}

export interface FilterState {
  regimes: Record<Regime, boolean>;
  groups: Record<GroupId, boolean>;
  query: string;
  colorMode: ColorMode;
  showGrid: boolean;
  showBorders: boolean;
  showClouds: boolean;
  showOrbit: boolean;
  showGround: boolean;
  siteNorads: ReadonlySet<number> | null;
}

export interface LiveFix {
  altitudeKm: number;
  latitudeDeg: number;
  longitudeDeg: number;
  speedKms: number;
}

export const REGIMES: Regime[] = ['LEO', 'MEO', 'GEO', 'HEO'];
export const GROUPS: GroupId[] = ['actifs', 'stations', 'gnss', 'geo', 'debris'];

export function defaultFilters(): FilterState {
  return {
    regimes: { LEO: true, MEO: true, GEO: true, HEO: true },
    groups: { actifs: true, stations: true, gnss: true, geo: true, debris: true },
    query: '',
    colorMode: 'regime',
    showGrid: false,
    showBorders: false,
    showClouds: true,
    showOrbit: true,
    showGround: false,
    siteNorads: null,
  };
}
