/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** `static` sur GitHub Pages. Absent : les fonctions `/api/*` (Vercel, Scaleway). */
  readonly VITE_DATA_SOURCE?: string;
}
