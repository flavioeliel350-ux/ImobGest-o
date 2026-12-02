export function formatBRL(value: number): string {
  return value.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function formatBRLNumber(value: number): string {
  return value.toLocaleString('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function parseCurrencyInput(raw: string): number {
  const cleaned = raw.replace(/[^\d,]/g, '').replace(/\./g, '').replace(',', '.');
  const parsed = parseFloat(cleaned);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function getCurrentTimeHHMM(): string {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

export function getCurrentTimestampBR(): string {
  const now = new Date();
  const d = String(now.getDate()).padStart(2, '0');
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const y = now.getFullYear();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const ss = String(now.getSeconds()).padStart(2, '0');
  return `${d}/${m}/${y} ${hh}:${mm}:${ss}`;
}

export function getCurrentYear(): number {
  return new Date().getFullYear();
}

export function getCurrentISODate(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addMonthsISODate(base: Date, months: number): string {
  const next = new Date(base.getTime());
  next.setMonth(next.getMonth() + months);
  return getCurrentISODate(next);
}

export function addDaysISODate(base: Date, days: number): string {
  const next = new Date(base.getTime());
  next.setDate(next.getDate() + days);
  return getCurrentISODate(next);
}

const MONTH_NAMES_BR = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
] as const;

export function getMonthNameBR(month1to12: number): string {
  return MONTH_NAMES_BR[(Math.max(1, Math.min(12, month1to12)) - 1)] || 'Janeiro';
}

export function formatShortMonthYear(date: Date = new Date()): string {
  const shortMonth = getMonthNameBR(date.getMonth() + 1).slice(0, 3);
  return `${shortMonth}/${date.getFullYear()}`;
}

export function formatISODateToBR(isoDate: string): string {
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export function formatISODateLabelBR(isoDate: string, time: string): string {
  const parts = isoDate.split('-');
  if (parts.length !== 3) return `${isoDate}, ${time}`;
  const y = parts[0];
  const m = Number(parts[1]);
  const d = parts[2];
  const shortMonth = getMonthNameBR(m).slice(0, 3);
  return `${d} ${shortMonth} ${y}, ${time}`;
}
