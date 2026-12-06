const kmFmt = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 0 });
const degFmt = new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const speedFmt = new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const eccFmt = new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 4, maximumFractionDigits: 5 });
const countFmt = new Intl.NumberFormat('fr-FR');

const clockFmt = new Intl.DateTimeFormat('fr-FR', {
  timeZone: 'UTC',
  weekday: 'short',
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
});

const epochFmt = new Intl.DateTimeFormat('fr-FR', {
  timeZone: 'UTC',
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

export function formatKm(value: number): string {
  return `${kmFmt.format(value)} km`;
}

export function formatDeg(value: number): string {
  return `${degFmt.format(value)}°`;
}

export function formatLat(value: number): string {
  return `${degFmt.format(Math.abs(value))}° ${value >= 0 ? 'N' : 'S'}`;
}

export function formatLon(value: number): string {
  return `${degFmt.format(Math.abs(value))}° ${value >= 0 ? 'E' : 'O'}`;
}

export function formatSpeed(value: number): string {
  return `${speedFmt.format(value)} km/s`;
}

export function formatEcc(value: number): string {
  return eccFmt.format(value);
}

export function formatCount(value: number): string {
  return countFmt.format(value);
}

export function formatPeriod(minutes: number): string {
  const total = Math.max(0, Math.round(minutes));
  const hours = Math.floor(total / 60);
  const mins = total % 60;
  if (hours <= 0) return `${mins} min`;
  return `${hours} h ${String(mins).padStart(2, '0')} min`;
}

export function formatClock(date: Date): string {
  return `${clockFmt.format(date)} UTC`;
}

export function formatEpoch(ms: number): string {
  return `${epochFmt.format(new Date(ms))} UTC`;
}

export function sourceStatus(source: string, generated: string): { label: string; title: string } {
  const date = new Date(generated);
  const when = Number.isNaN(date.getTime()) ? '' : formatEpoch(date.getTime());
  const lower = source.toLowerCase();
  let label = 'Catalogue embarqué';
  if (lower.includes('direct')) label = 'CelesTrak · direct';
  else if (lower.includes('partiel')) label = 'CelesTrak · partiel';
  return {
    label,
    title: when ? `${source} — publié ${when}` : source,
  };
}
