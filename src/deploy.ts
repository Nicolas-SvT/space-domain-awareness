/** Chemin public Vite. `./` reste relatif, donc le même build sert un sous-dossier ou un sous-domaine. */
export function normalizeBase(raw: string | undefined): string {
  const value = raw?.trim();
  if (!value || value === '.' || value === './') return './';
  const prefixed = value.startsWith('/') ? value : `/${value}`;
  return prefixed.endsWith('/') ? prefixed : `${prefixed}/`;
}

/** Projet GitHub Pages : https://nicolas-svt.github.io/space-domain-awareness/ */
export const PAGES_BASE_PATH = '/space-domain-awareness/';

export type DataSource = 'api' | 'static';

/**
 * `static` : JSON générés au build (GitHub Pages, sans fonctions).
 * Toute autre valeur, y compris l’absence de variable : `/api/orbits` et `/api/launches`.
 */
export function dataSourceFrom(raw: string | undefined): DataSource {
  return raw?.trim() === 'static' ? 'static' : 'api';
}

/**
 * 4 h. Au-dessus du délai d’environ 2 h de CelesTrak, et du même ordre que le cache CDN.
 * Launch Library 2 reste très en dessous de son quota gratuit (15 appels par heure).
 */
export const PAGES_REFRESH_MIN_MS = 4 * 60 * 60 * 1000;

export function snapshotIsFresh(fetchedAt: string | undefined, nowMs: number, minMs = PAGES_REFRESH_MIN_MS): boolean {
  if (!fetchedAt) return false;
  const stamp = Date.parse(fetchedAt);
  if (Number.isNaN(stamp)) return false;
  return nowMs - stamp >= 0 && nowMs - stamp < minMs;
}

/** `?embed`, `?embed=1` ou `?embed=true`. `?embed=0` laisse la page autonome. */
export function isEmbedSearch(search: string): boolean {
  const value = new URLSearchParams(search).get('embed');
  return value === '' || value === '1' || value === 'true';
}
