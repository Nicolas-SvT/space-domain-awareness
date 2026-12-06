import { intlLocale, t } from './i18n.ts';
import { ORBIT_STALE_MS } from './orbits.ts';

const numberFormats = new Map<string, Intl.NumberFormat>();
const dateFormats = new Map<string, Intl.DateTimeFormat>();

function numberFormat(kind: string, options: Intl.NumberFormatOptions): Intl.NumberFormat {
  const key = `${intlLocale()}:${kind}`;
  let format = numberFormats.get(key);
  if (!format) {
    format = new Intl.NumberFormat(intlLocale(), options);
    numberFormats.set(key, format);
  }
  return format;
}

function dateFormat(kind: string, options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  const key = `${intlLocale()}:${kind}`;
  let format = dateFormats.get(key);
  if (!format) {
    format = new Intl.DateTimeFormat(intlLocale(), options);
    dateFormats.set(key, format);
  }
  return format;
}

export function formatKm(value: number): string {
  return `${numberFormat('km', { maximumFractionDigits: 0 }).format(value)} km`;
}

export function formatDeg(value: number): string {
  return `${numberFormat('deg', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value)}°`;
}

export function formatLat(value: number): string {
  const hemi = value >= 0 ? t('hemi.n') : t('hemi.s');
  return `${numberFormat('deg', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Math.abs(value))}° ${hemi}`;
}

export function formatLon(value: number): string {
  const hemi = value >= 0 ? t('hemi.e') : t('hemi.w');
  return `${numberFormat('deg', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Math.abs(value))}° ${hemi}`;
}

export function formatSpeed(value: number): string {
  return `${numberFormat('speed', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value)} km/s`;
}

export function formatEcc(value: number): string {
  return numberFormat('ecc', { minimumFractionDigits: 4, maximumFractionDigits: 5 }).format(value);
}

export function formatCount(value: number): string {
  return numberFormat('count', {}).format(value);
}

export function formatPeriod(minutes: number): string {
  const total = Math.max(0, Math.round(minutes));
  const hours = Math.floor(total / 60);
  const mins = total % 60;
  if (hours <= 0) return t('period.min', { mins });
  return t('period.hm', { hours, mins: String(mins).padStart(2, '0') });
}

export function formatClock(date: Date): string {
  return `${dateFormat('clock', {
    timeZone: 'UTC',
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).format(date)} UTC`;
}

export function formatEpoch(ms: number): string {
  return `${dateFormat('epoch', {
    timeZone: 'UTC',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(new Date(ms))} UTC`;
}

export function orbitDataLabel(generated: string, now = Date.now()): { text: string; stale: boolean; title: string } {
  const date = new Date(generated);
  if (Number.isNaN(date.getTime())) {
    return { text: t('orbit.undated'), stale: true, title: t('orbit.undatedTitle') };
  }
  const when = formatEpoch(date.getTime());
  const stale = now - date.getTime() > ORBIT_STALE_MS;
  return {
    text: t(stale ? 'orbit.stale' : 'orbit.fresh', { when }),
    stale,
    title: t(stale ? 'orbit.staleTitle' : 'orbit.freshTitle'),
  };
}

export function sourceStatus(source: string, generated: string): { label: string; title: string } {
  const date = new Date(generated);
  const when = Number.isNaN(date.getTime()) ? '' : formatEpoch(date.getTime());
  const lower = source.toLowerCase();
  let label = t('source.celestrak');
  if (lower.includes('direct')) label = t('source.direct');
  else if (lower.includes('partiel')) label = t('source.partial');
  return {
    label,
    title: when ? t('source.fetched', { source, when }) : source,
  };
}
