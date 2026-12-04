import type { Prisma } from '@prisma/client';

import { addDays } from './CalendarDay';
import { ValuationDecimal } from './PositionValuation';
import { startOfDayInUtc } from './PriceHistory';

const ONE = new ValuationDecimal(1);
const HUNDRED = new ValuationDecimal(100);
const CONSCIENCIA_NEGRA_FIRST_YEAR = 2024;

const BRAZIL_DATE_FORMATTER = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Sao_Paulo',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit'
});

export const brazilianToday = (now: Date = new Date()): Date => {
  let year = 0;
  let month = 0;
  let day = 0;

  for (const part of BRAZIL_DATE_FORMATTER.formatToParts(now)) {
    if (part.type === 'year') year = Number(part.value);
    else if (part.type === 'month') month = Number(part.value);
    else if (part.type === 'day') day = Number(part.value);
  }

  return new Date(Date.UTC(year, month - 1, day));
};

const FIXED_HOLIDAYS: ReadonlyArray<
  readonly [monthIndex: number, day: number]
> = [
  [0, 1],
  [3, 21],
  [4, 1],
  [8, 7],
  [9, 12],
  [10, 2],
  [10, 15],
  [11, 25]
];

const holidaysCache = new Map<number, ReadonlySet<number>>();
const businessDaysPerMonthCache = new Map<string, number>();

// Meeus-Jones-Butcher Gregorian Computus for Easter Sunday in UTC.
const easterSundayOf = (year: number): Date => {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;

  return new Date(Date.UTC(year, month - 1, day));
};

const holidaysForYear = (year: number): ReadonlySet<number> => {
  const cached = holidaysCache.get(year);

  if (cached !== undefined) return cached;

  const holidays = new Set<number>();

  for (const [monthIndex, day] of FIXED_HOLIDAYS)
    holidays.add(Date.UTC(year, monthIndex, day));

  if (year >= CONSCIENCIA_NEGRA_FIRST_YEAR)
    holidays.add(Date.UTC(year, 10, 20));

  const easter = easterSundayOf(year);

  holidays.add(addDays(easter, -48).getTime());
  holidays.add(addDays(easter, -47).getTime());
  holidays.add(addDays(easter, -2).getTime());
  holidays.add(addDays(easter, 60).getTime());

  holidaysCache.set(year, holidays);

  return holidays;
};

export const isBrazilianBusinessDay = (day: Date): boolean => {
  const normalized = startOfDayInUtc(day);
  const weekday = normalized.getUTCDay();

  if (weekday === 0 || weekday === 6) return false;

  return !holidaysForYear(normalized.getUTCFullYear()).has(
    normalized.getTime()
  );
};

export const businessDaysInMonth = (
  year: number,
  monthIndex: number
): number => {
  const key = `${year}-${monthIndex}`;
  const cached = businessDaysPerMonthCache.get(key);

  if (cached !== undefined) return cached;

  let count = 0;
  const cursor = new Date(Date.UTC(year, monthIndex, 1));

  while (cursor.getUTCMonth() === monthIndex) {
    if (isBrazilianBusinessDay(cursor)) count += 1;

    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }

  const result = Math.max(count, 1);

  businessDaysPerMonthCache.set(key, result);

  return result;
};

export const previousBrazilianBusinessDay = (day: Date): Date => {
  let cursor = addDays(startOfDayInUtc(day), -1);

  while (!isBrazilianBusinessDay(cursor)) cursor = addDays(cursor, -1);

  return cursor;
};

export const countBrazilianBusinessDaysBetween = (
  startExclusive: Date,
  endInclusive: Date
): number => {
  const start = startOfDayInUtc(startExclusive);
  const end = startOfDayInUtc(endInclusive);

  if (end.getTime() <= start.getTime()) return 0;

  let count = 0;
  let cursor = addDays(start, 1);

  while (cursor.getTime() <= end.getTime()) {
    if (isBrazilianBusinessDay(cursor)) count += 1;

    cursor = addDays(cursor, 1);
  }

  return count;
};

export const ipcaDailyBusinessDayFactor = (
  monthlyRatePercent: Prisma.Decimal,
  year: number,
  monthIndex: number
): Prisma.Decimal => {
  const days = businessDaysInMonth(year, monthIndex);

  return ONE.add(monthlyRatePercent.div(HUNDRED)).pow(
    ONE.div(new ValuationDecimal(days))
  );
};
