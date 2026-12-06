/** Chemin public Vite. `./` reste relatif, donc le même build sert un sous-dossier ou un sous-domaine. */
export function normalizeBase(raw: string | undefined): string {
  const value = raw?.trim();
  if (!value || value === '.' || value === './') return './';
  const prefixed = value.startsWith('/') ? value : `/${value}`;
  return prefixed.endsWith('/') ? prefixed : `${prefixed}/`;
}

/** `?embed`, `?embed=1` ou `?embed=true`. `?embed=0` laisse la page autonome. */
export function isEmbedSearch(search: string): boolean {
  const value = new URLSearchParams(search).get('embed');
  return value === '' || value === '1' || value === 'true';
}
