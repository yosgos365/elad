import { gematriya, HDate, months } from '@hebcal/core';

export interface HebrewMonthOption {
  month: number;
  label: string;
}

const BASE_MONTH_NAMES: Record<number, string> = {
  [months.TISHREI]: 'תשרי',
  [months.CHESHVAN]: 'חשון',
  [months.KISLEV]: 'כסלו',
  [months.TEVET]: 'טבת',
  [months.SHVAT]: 'שבט',
  [months.ADAR_I]: 'אדר',
  [months.NISAN]: 'ניסן',
  [months.IYYAR]: 'אייר',
  [months.SIVAN]: 'סיון',
  [months.TAMUZ]: 'תמוז',
  [months.AV]: 'אב',
  [months.ELUL]: 'אלול',
};

export function getHebrewMonthsForYear(year: number): HebrewMonthOption[] {
  const isLeap = HDate.isLeapYear(year);
  const order = isLeap
    ? [
        months.TISHREI,
        months.CHESHVAN,
        months.KISLEV,
        months.TEVET,
        months.SHVAT,
        months.ADAR_I,
        months.ADAR_II,
        months.NISAN,
        months.IYYAR,
        months.SIVAN,
        months.TAMUZ,
        months.AV,
        months.ELUL,
      ]
    : [
        months.TISHREI,
        months.CHESHVAN,
        months.KISLEV,
        months.TEVET,
        months.SHVAT,
        months.ADAR_I,
        months.NISAN,
        months.IYYAR,
        months.SIVAN,
        months.TAMUZ,
        months.AV,
        months.ELUL,
      ];

  return order.map((m) => {
    if (isLeap && m === months.ADAR_I) return { month: m, label: 'אדר א׳' };
    if (isLeap && m === months.ADAR_II) return { month: m, label: 'אדר ב׳' };
    return { month: m, label: BASE_MONTH_NAMES[m] ?? '' };
  });
}

export function getHebrewMonthLabel(month: number, year: number): string {
  const isLeap = HDate.isLeapYear(year);
  if (isLeap && month === months.ADAR_I) return 'אדר א׳';
  if (isLeap && month === months.ADAR_II) return 'אדר ב׳';
  return BASE_MONTH_NAMES[month] ?? '';
}

export function getDaysInHebrewMonth(month: number, year: number): number {
  const safeMonth = !HDate.isLeapYear(year) && month === months.ADAR_II ? months.ADAR_I : month;
  return HDate.daysInMonth(safeMonth, year);
}

export function isHebrewLeapYear(year: number): boolean {
  return HDate.isLeapYear(year);
}

export function formatHebrewDay(day: number): string {
  return gematriya(day);
}

export function formatHebrewYear(year: number): string {
  return gematriya(year);
}

export function todayIsoDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function isoToHebrewParts(isoDate: string): {
  day: number;
  month: number;
  year: number;
} {
  const fallback = todayIsoDate();
  const target = /^\d{4}-\d{2}-\d{2}$/.test(isoDate) ? isoDate : fallback;
  const [y, m, d] = target.split('-').map(Number);
  const hd = new HDate(new Date(y, m - 1, d));
  return {
    day: hd.getDate(),
    month: hd.getMonth(),
    year: hd.getFullYear(),
  };
}

export function hebrewPartsToIso(day: number, month: number, year: number): string {
  const isLeap = HDate.isLeapYear(year);
  const safeMonth = !isLeap && month === months.ADAR_II ? months.ADAR_I : month;
  const maxDay = HDate.daysInMonth(safeMonth, year);
  const safeDay = Math.max(1, Math.min(day, maxDay));
  const greg = new HDate(safeDay, safeMonth, year).greg();
  const gy = greg.getFullYear();
  const gm = String(greg.getMonth() + 1).padStart(2, '0');
  const gd = String(greg.getDate()).padStart(2, '0');
  return `${gy}-${gm}-${gd}`;
}

export function formatHebrewDate(
  day: number,
  month: number,
  year: number,
  includeYear = true
): string {
  const d = formatHebrewDay(day);
  const m = getHebrewMonthLabel(month, year);
  if (!includeYear) return `${d} ב${m}`;
  return `${d} ב${m} ${formatHebrewYear(year)}`;
}

export function formatDisplayDate(isoDate: string, compactCurrentYear = false): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return isoDate;
  const parts = isoToHebrewParts(isoDate);
  if (compactCurrentYear) {
    const currentYear = isoToHebrewParts(todayIsoDate()).year;
    return formatHebrewDate(parts.day, parts.month, parts.year, parts.year !== currentYear);
  }
  return formatHebrewDate(parts.day, parts.month, parts.year, true);
}

export function daysSince(isoDate: string): number {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return Infinity;
  const [y, m, d] = isoDate.split('-').map(Number);
  const target = new Date(y, m - 1, d);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.floor((today.getTime() - target.getTime()) / (1000 * 60 * 60 * 24));
}

export function isOverdue(dueDate: string): boolean {
  return dueDate < todayIsoDate();
}

export function isDueToday(dueDate: string): boolean {
  return dueDate === todayIsoDate();
}

export function getIsraelDateTimeParts(date = new Date()): {
  dateStr: string;
  hour: number;
  minute: number;
} {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Jerusalem',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(date);

    const get = (type: string) =>
      parts.find((p) => p.type === type)?.value || '';
    const year = get('year');
    const month = get('month');
    const day = get('day');
    const hourRaw = Number(get('hour'));
    const hour = hourRaw === 24 ? 0 : hourRaw;
    const minute = Number(get('minute'));

    if (year && month && day) {
      return {
        dateStr: `${year}-${month}-${day}`,
        hour: Number.isNaN(hour) ? date.getHours() : hour,
        minute: Number.isNaN(minute) ? date.getMinutes() : minute,
      };
    }
  } catch {
    // Fallback to local clock
  }

  return {
    dateStr: todayIsoDate(),
    hour: date.getHours(),
    minute: date.getMinutes(),
  };
}

export function formatBackupTimestamp(
  createdAt: unknown,
  createdAtMs?: number,
  fallbackIsoDate?: string
): string {
  let ms: number | null =
    typeof createdAtMs === 'number' && Number.isFinite(createdAtMs)
      ? createdAtMs
      : null;

  if (ms === null && createdAt && typeof createdAt === 'object') {
    const maybeTs = createdAt as { toMillis?: () => number; seconds?: number };
    if (typeof maybeTs.toMillis === 'function') {
      ms = maybeTs.toMillis();
    } else if (typeof maybeTs.seconds === 'number') {
      ms = maybeTs.seconds * 1000;
    }
  }

  if (ms !== null) {
    const dt = new Date(ms);
    const { dateStr, hour, minute } = getIsraelDateTimeParts(dt);
    const hebrewDate = formatDisplayDate(dateStr);
    const hh = String(hour).padStart(2, '0');
    const mm = String(minute).padStart(2, '0');
    return `${hebrewDate} · ${hh}:${mm}`;
  }

  if (fallbackIsoDate && /^\d{4}-\d{2}-\d{2}$/.test(fallbackIsoDate)) {
    return formatDisplayDate(fallbackIsoDate);
  }

  return '';
}

