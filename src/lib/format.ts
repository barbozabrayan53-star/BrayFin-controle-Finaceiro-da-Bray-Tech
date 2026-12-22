import type { CurrencyCode } from '../types';

export function getCurrencySymbol(currency: CurrencyCode = 'BRL'): string {
  switch (currency) {
    case 'USD':
      return '$';
    case 'EUR':
      return '€';
    case 'GBP':
      return '£';
    default:
      return 'R$';
  }
}

export function formatCurrency(value: number, currency: CurrencyCode = 'BRL', hidden = false): string {
  if (hidden) return '•••••';
  const locale =
    currency === 'USD'
      ? 'en-US'
      : currency === 'EUR'
        ? 'pt-PT'
        : currency === 'GBP'
          ? 'en-GB'
          : 'pt-BR';
  try {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(Number.isFinite(value) ? value : 0);
  } catch {
    return `${getCurrencySymbol(currency)} ${value.toFixed(2).replace('.', ',')}`;
  }
}

export function formatWholeCurrency(value: number, currency: CurrencyCode = 'BRL', hidden = false): string {
  if (hidden) return '•••••';
  const locale =
    currency === 'USD'
      ? 'en-US'
      : currency === 'EUR'
        ? 'pt-PT'
        : currency === 'GBP'
          ? 'en-GB'
          : 'pt-BR';
  try {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency,
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(Number.isFinite(value) ? Math.round(value) : 0);
  } catch {
    return `${getCurrencySymbol(currency)} ${Math.round(value)}`;
  }
}

export function formatCompactCurrency(value: number, currency: CurrencyCode = 'BRL'): string {
  const symbol = getCurrencySymbol(currency);
  const abs = Math.abs(value);
  const sign = value < 0 ? '-' : '';
  if (abs >= 1_000_000) return `${sign}${symbol} ${(abs / 1_000_000).toFixed(1)}M`;
  if (abs >= 1_000) return `${sign}${symbol} ${(abs / 1_000).toFixed(1)}k`;
  return `${sign}${symbol} ${abs.toFixed(0)}`;
}

export function formatDateBR(isoDate: string): string {
  if (!isoDate || isoDate.length < 10) return '—';
  const [y, m, d] = isoDate.slice(0, 10).split('-');
  return `${d}/${m}/${y}`;
}

export function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getCurrentMonthKey(): string {
  return getTodayISO().slice(0, 7);
}

export function shiftMonthKey(monthKey: string, delta: number): string {
  const [yStr, mStr] = monthKey.split('-');
  const dt = new Date(Number(yStr), Number(mStr) - 1 + delta, 1);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
}

const MONTH_NAMES = [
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
];

const MONTH_SHORT = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];

export function formatMonthLabel(monthKey: string, short = false): string {
  const [yStr, mStr] = monthKey.split('-');
  const idx = Math.max(0, Math.min(11, Number(mStr) - 1));
  return short ? `${MONTH_SHORT[idx]}/${yStr.slice(2)}` : `${MONTH_NAMES[idx]} de ${yStr}`;
}

/**
 * Sanitizes raw user typing into canonical PT-BR numeric draft string:
 * digits only + at most ONE comma + at most 2 decimal digits.
 * Handles both "." (treated as decimal if trailing or 1-2 trailing digits when not backspacing a formatted integer) and ",".
 */
export function sanitizeMoneyDraft(raw: string, prevDraft?: string): string {
  const stripped = raw.replace(/[^\d.,]/g, '');
  if (!stripped) return '0';

  // If user typed a comma, keep only the first comma and strip all dots
  if (stripped.includes(',')) {
    const firstComma = stripped.indexOf(',');
    const intRaw = stripped.slice(0, firstComma).replace(/\D/g, '');
    const decRaw = stripped.slice(firstComma + 1).replace(/\D/g, '').slice(0, 2);
    const intClean = (intRaw.replace(/^0+(?=\d)/, '') || '0').slice(0, 10);
    return `${intClean},${decRaw}`;
  }

  if (stripped.includes('.')) {
    // Explicit trailing dot acts like pressing the decimal comma key
    if (stripped.endsWith('.')) {
      const intClean = (stripped.replace(/\D/g, '').replace(/^0+(?=\d)/, '') || '0').slice(0, 10);
      return `${intClean},`;
    }

    const dotParts = stripped.split('.');
    const prevDisplay = prevDraft !== undefined ? formatMoneyDraftDisplay(prevDraft) : '';
    const prevDots = (prevDisplay.match(/\./g) || []).length;
    const curDots = (stripped.match(/\./g) || []).length;
    const isDeletingFromThousands =
      prevDraft !== undefined &&
      !prevDraft.includes(',') &&
      curDots <= prevDots &&
      stripped.length < prevDisplay.length;

    // Treat single dot as decimal only when not backspacing inside a thousands-formatted integer
    if (!isDeletingFromThousands && dotParts.length === 2 && dotParts[1].length <= 2) {
      const intClean = (dotParts[0].replace(/\D/g, '').replace(/^0+(?=\d)/, '') || '0').slice(0, 10);
      const decClean = dotParts[1].replace(/\D/g, '').slice(0, 2);
      return `${intClean},${decClean}`;
    }
  }

  // Pure integer digits (strip thousands dots)
  const digits = stripped.replace(/\D/g, '').replace(/^0+(?=\d)/, '');
  return (digits || '0').slice(0, 10);
}

/**
 * Formats a sanitized PT-BR draft string (e.g. "1621,5") with thousands dots ("1.621,5")
 * without disturbing trailing comma or partial decimals while the user is typing!
 */
export function formatMoneyDraftDisplay(draft: string): string {
  if (!draft) return '0';
  const hasComma = draft.includes(',');
  const [intPart = '0', decPart = ''] = draft.split(',');
  const intDigits = intPart.replace(/\D/g, '').replace(/^0+(?=\d)/, '') || '0';
  const intFormatted = intDigits.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return hasComma ? `${intFormatted},${decPart}` : intFormatted;
}

/**
 * Flexible parser supporting:
 * - PT-BR thousands: "1.621" -> 1621, "1.250,50" -> 1250.5, "12.000" -> 12000
 * - PT-BR decimals: "44,90" -> 44.9, "44," -> 44
 * - US decimals: "44.90" -> 44.9, "1,250.50" -> 1250.5
 * - Negative values when allowNegative = true
 */
export function parseFlexibleMoney(raw: string, allowNegative = false): number {
  let s = raw.trim().replace(/[R$€£\s]/g, '');
  if (!s) return NaN;

  let isNeg = false;
  if (s.startsWith('-')) {
    if (!allowNegative) return NaN;
    isNeg = true;
    s = s.slice(1);
  }

  let normalized = s;
  if (s.includes(',') && s.includes('.')) {
    normalized =
      s.lastIndexOf(',') > s.lastIndexOf('.')
        ? s.replace(/\./g, '').replace(',', '.')
        : s.replace(/,/g, '');
  } else if (s.includes(',')) {
    normalized = s.replace(/,/g, (m, offset, str) =>
      offset === str.indexOf(',') ? '.' : ''
    );
  } else if (s.includes('.')) {
    // Check PT-BR thousands pattern (e.g. 1.621 or 12.500.000)
    if (/^\d{1,3}(\.\d{3})+$/.test(s)) {
      normalized = s.replace(/\./g, '');
    } else if (s.split('.').length > 2) {
      normalized = s.replace(/\./g, '');
    }
  }

  if (normalized.endsWith('.')) {
    normalized = normalized.slice(0, -1);
  }

  const num = Number(normalized);
  if (!Number.isFinite(num)) return NaN;
  const rounded = Math.round(num * 100) / 100;
  return isNeg ? -rounded : rounded;
}

export function exportToCSV(filename: string, headers: string[], rows: (string | number)[][]): void {
  const escape = (cell: string | number) => {
    const str = String(cell ?? '');
    if (str.includes(';') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csvContent =
    '\uFEFF' + [headers.map(escape).join(';'), ...rows.map((r) => r.map(escape).join(';'))].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function generateSafeId(prefix = 'id'): string {
  const rand = Math.random().toString(36).slice(2, 10);
  const ts = Date.now().toString(36);
  return `${prefix}-${ts}-${rand}`;
}
