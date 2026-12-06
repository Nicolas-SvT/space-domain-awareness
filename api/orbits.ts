/**
 * Point d’accès Vercel : un groupe GP CelesTrak, mis en cache sur le CDN.
 * Les visiteurs partagent cette copie. Le navigateur ne contacte pas CelesTrak.
 *
 *   GET /api/orbits?group=active
 */
import {
  CELESTRAK_USER_AGENT,
  celestrakGroupUrl,
  isOrbitGroup,
  orbitCacheHeaders,
  orbitProxyResult,
} from '../src/orbits.ts';

export const maxDuration = 30;

interface ApiRequest {
  url?: string;
  query?: Record<string, unknown>;
}

interface ApiResponse {
  setHeader(name: string, value: string): void;
  status(code: number): { json(body: unknown): void };
}

function searchParams(req: ApiRequest): URLSearchParams {
  if (req.query && Object.keys(req.query).length > 0) {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(req.query)) {
      if (typeof value === 'string') params.append(key, value);
      else if (Array.isArray(value)) {
        for (const item of value) {
          if (typeof item === 'string') params.append(key, item);
        }
      }
    }
    return params;
  }
  const raw = req.url ?? '';
  const query = raw.includes('?') ? raw.slice(raw.indexOf('?')) : '';
  return new URLSearchParams(query);
}

export default async function handler(req: ApiRequest, res: ApiResponse): Promise<void> {
  const params = searchParams(req);
  const group = params.get('group') ?? '';
  const extraParams = [...params.keys()].some((key) => key !== 'group');
  if (extraParams || !isOrbitGroup(group)) {
    send(res, orbitProxyResult({ group, extraParams: true, upstreamStatus: 0, body: '' }));
    return;
  }
  try {
    const upstream = await fetch(celestrakGroupUrl(group), {
      headers: { 'User-Agent': CELESTRAK_USER_AGENT, Accept: 'text/plain' },
    });
    const body = await upstream.text();
    send(res, orbitProxyResult({ group, extraParams: false, upstreamStatus: upstream.status, body }));
  } catch {
    send(res, orbitProxyResult({ group, extraParams: false, upstreamStatus: 0, body: '' }));
  }
}

function send(res: ApiResponse, result: ReturnType<typeof orbitProxyResult>): void {
  for (const [name, value] of Object.entries(orbitCacheHeaders(result.cache))) {
    res.setHeader(name, value);
  }
  res.status(result.status).json(result.body);
}
