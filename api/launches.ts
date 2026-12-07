/**
 * Lancements annoncés Launch Library 2, une copie CDN pour tous les visiteurs.
 * Le quota gratuit est de 15 appels par heure : le cache dure 6 heures.
 *
 *   GET /api/launches
 */
import { LL2_UPCOMING_URL, LL2_USER_AGENT, parseUpcoming } from '../src/upcoming.ts';

export const maxDuration = 20;

const SHARED = 'public, s-maxage=21600, stale-while-revalidate=21600';

interface ApiRequest {
  url?: string;
  query?: Record<string, unknown>;
}

interface ApiResponse {
  setHeader(name: string, value: string): void;
  status(code: number): { json(body: unknown): void };
}

function hasExtraQuery(req: ApiRequest): boolean {
  if (req.query && Object.keys(req.query).length > 0) return true;
  const raw = req.url ?? '';
  return raw.includes('?');
}

export default async function handler(req: ApiRequest, res: ApiResponse): Promise<void> {
  if (hasExtraQuery(req)) {
    res.setHeader('Cache-Control', 'no-store');
    res.status(400).json({ error: 'aucun paramètre' });
    return;
  }
  try {
    const upstream = await fetch(LL2_UPCOMING_URL, { headers: { 'User-Agent': LL2_USER_AGENT, Accept: 'application/json' } });
    if (!upstream.ok) {
      res.setHeader('Cache-Control', 'no-store');
      res.status(502).json({ error: 'Launch Library indisponible' });
      return;
    }
    const upcoming = parseUpcoming(await upstream.json());
    res.setHeader('Cache-Control', `public, max-age=0, s-maxage=21600, stale-while-revalidate=21600`);
    res.setHeader('CDN-Cache-Control', SHARED);
    res.setHeader('Vercel-CDN-Cache-Control', SHARED);
    res.status(200).json({
      source: 'Launch Library 2, The Space Devs',
      fetched: new Date().toISOString(),
      upcoming,
    });
  } catch {
    res.setHeader('Cache-Control', 'no-store');
    res.status(502).json({ error: 'Launch Library indisponible' });
  }
}
