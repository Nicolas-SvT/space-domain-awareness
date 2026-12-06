/** Fiche ESA DISCOSweb, appariée par numéro NORAD (satno). Aucun jeton n’est stocké ici. */
export interface DiscosRecord {
  satno: number;
  name: string | null;
  cosparId: string | null;
  objectClass: string | null;
  mission: string | null;
  massKg: number | null;
  shape: string | null;
  lengthM: number | null;
  widthM: number | null;
  heightM: number | null;
  depthM: number | null;
  diameterM: number | null;
  spanM: number | null;
  xSectMinM2: number | null;
  xSectAvgM2: number | null;
  xSectMaxM2: number | null;
  operators: string[];
  countries: string[];
  launchDate: string | null;
  launchSite: string | null;
  launchVehicle: string | null;
  reentryEpoch: string | null;
}

export interface DiscosFile {
  generated: string | null;
  source: string;
  count: number;
  objects: Record<string, DiscosRecord>;
}

export const EMPTY_DISCOS: DiscosFile = {
  generated: null,
  source: 'ESA DISCOSweb',
  count: 0,
  objects: {},
};

export const DISCOS_API = 'https://discosweb.esoc.esa.int/api/objects';
export const DISCOS_INCLUDE = 'launch,launch.site,operators,reentry';
const TOKEN_KEY = 'sda-discos-token';

export class DiscosAuthError extends Error {
  constructor() {
    super('Jeton DISCOS refusé');
    this.name = 'DiscosAuthError';
  }
}

export class DiscosCorsError extends Error {
  constructor() {
    super('Requête DISCOS bloquée');
    this.name = 'DiscosCorsError';
  }
}

interface JsonApiResource {
  type?: string;
  id?: string;
  attributes?: Record<string, unknown>;
  relationships?: Record<string, { data?: JsonApiRef | JsonApiRef[] | null }>;
}

interface JsonApiRef {
  type?: string;
  id?: string;
}

interface JsonApiDocument {
  data?: JsonApiResource[] | JsonApiResource;
  included?: JsonApiResource[];
}

export function readDiscosToken(): string | null {
  try {
    const value = localStorage.getItem(TOKEN_KEY)?.trim();
    return value ? value : null;
  } catch {
    return null;
  }
}

export function writeDiscosToken(token: string): void {
  localStorage.setItem(TOKEN_KEY, token.trim());
}

export function clearDiscosToken(): void {
  try {
    localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* navigation privée */
  }
}

export function recordsFromPayload(payload: unknown): DiscosRecord[] {
  if (!payload || typeof payload !== 'object') return [];
  const doc = payload as JsonApiDocument;
  const data = Array.isArray(doc.data) ? doc.data : doc.data ? [doc.data] : [];
  const index = new Map<string, JsonApiResource>();
  for (const item of doc.included ?? []) {
    if (item.type && item.id) index.set(`${item.type}:${item.id}`, item);
  }
  const records: DiscosRecord[] = [];
  for (const resource of data) {
    const record = resourceToRecord(resource, index);
    if (record) records.push(record);
  }
  return records;
}

export async function fetchDiscosObject(token: string, satno: number): Promise<DiscosRecord | null> {
  const url = new URL(DISCOS_API);
  url.searchParams.set('filter', `eq(satno,${satno})`);
  url.searchParams.set('include', DISCOS_INCLUDE);
  url.searchParams.set('page[size]', '1');
  let response: Response;
  try {
    response = await fetch(url, { headers: discosHeaders(token) });
  } catch {
    throw new DiscosCorsError();
  }
  if (response.status === 400) {
    url.searchParams.delete('include');
    try {
      response = await fetch(url, { headers: discosHeaders(token) });
    } catch {
      throw new DiscosCorsError();
    }
  }
  if (response.status === 401 || response.status === 403) throw new DiscosAuthError();
  if (!response.ok) throw new Error(`DISCOS HTTP ${response.status}`);
  const records = recordsFromPayload(await response.json());
  return records[0] ?? null;
}

export function discosHeaders(token: string): HeadersInit {
  return {
    Authorization: `Bearer ${token}`,
    Accept: 'application/vnd.api+json',
    'DiscosWeb-Api-Version': '2',
  };
}

function resourceToRecord(resource: JsonApiResource, index: Map<string, JsonApiResource>): DiscosRecord | null {
  const attrs = resource.attributes;
  if (!attrs) return null;
  const satno = asNumber(attrs.satno);
  if (satno === null) return null;
  const launch = resolveOne(resource, 'launch', index);
  const launchAttrs = launch?.attributes ?? {};
  const site = launch ? resolveOne(launch, 'site', index) : null;
  const vehicle = launch ? resolveOne(launch, 'vehicle', index) ?? resolveOne(launch, 'launcher', index) : null;
  const operators = resolveMany(resource, 'operators', index);
  const reentry = resolveOne(resource, 'reentry', index);
  const countries = unique([
    ...operators.flatMap((op) => countryOf(op, index)),
    asText(attrs.country),
  ]);
  return {
    satno,
    name: asText(attrs.name),
    cosparId: asText(attrs.cosparId),
    objectClass: asText(attrs.objectClass),
    mission: asText(attrs.mission),
    massKg: asNumber(attrs.mass),
    shape: asText(attrs.shape),
    lengthM: asNumber(attrs.length),
    widthM: asNumber(attrs.width),
    heightM: asNumber(attrs.height),
    depthM: asNumber(attrs.depth),
    diameterM: asNumber(attrs.diameter),
    spanM: asNumber(attrs.span),
    xSectMinM2: asNumber(attrs.xSectMin),
    xSectAvgM2: asNumber(attrs.xSectAvg),
    xSectMaxM2: asNumber(attrs.xSectMax),
    operators: unique(operators.map((op) => asText(op.attributes?.name))),
    countries,
    launchDate: asText(launchAttrs.epoch) ?? asText(launchAttrs.date) ?? asText(attrs.launchDate),
    launchSite: asText(site?.attributes?.name),
    launchVehicle: asText(vehicle?.attributes?.name) ?? asText(launchAttrs.vehicle),
    reentryEpoch: asText(reentry?.attributes?.epoch) ?? asText(attrs.reentryEpoch),
  };
}

function countryOf(operator: JsonApiResource, index: Map<string, JsonApiResource>): Array<string | null> {
  const direct = asText(operator.attributes?.country) ?? asText(operator.attributes?.countryName);
  const related = resolveOne(operator, 'country', index) ?? resolveOne(operator, 'state', index);
  return [direct, asText(related?.attributes?.name)];
}

function resolveOne(resource: JsonApiResource, name: string, index: Map<string, JsonApiResource>): JsonApiResource | null {
  const data = resource.relationships?.[name]?.data;
  if (!data || Array.isArray(data) || !data.type || !data.id) return null;
  return index.get(`${data.type}:${data.id}`) ?? null;
}

function resolveMany(resource: JsonApiResource, name: string, index: Map<string, JsonApiResource>): JsonApiResource[] {
  const data = resource.relationships?.[name]?.data;
  if (!Array.isArray(data)) return [];
  return data.flatMap((ref) => {
    if (!ref.type || !ref.id) return [];
    const found = index.get(`${ref.type}:${ref.id}`);
    return found ? [found] : [];
  });
}

function asText(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value.trim() : null;
}

function asNumber(value: unknown): number | null {
  if (typeof value === 'boolean' || value === null || value === undefined || value === '') return null;
  const number = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(number) ? number : null;
}

function unique(values: Array<string | null>): string[] {
  return [...new Set(values.filter((value): value is string => Boolean(value)))];
}
