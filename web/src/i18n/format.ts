import { useLocale } from 'use-intl';

import {
  currencyNameOf,
  currencySymbolOf,
  formatCompactMoney,
  formatDecimal,
  formatFileSize,
  formatList,
  formatMoney,
  formatMoneyParts,
  formatPercent,
  formatPercentagePoints,
  formatPrice,
  formatQuantity,
  formatUnitAmount,
  formatUnitChange
} from '@/common/utils';
import {
  formatCalendarDay,
  formatCalendarMonth,
  formatExecutionDay,
  formatLongCalendarMonth,
  formatLongWeekdayCalendarDay,
  formatNarrowCalendarMonth,
  formatQuoteTime,
  formatSeriesDay,
  formatShortCalendarMonth,
  formatShortMonth,
  formatWeekdayCalendarDay,
  weekdayNames
} from '@/lib/dates';
import { decimalInputTextOf, readDecimal } from '@/lib/decimal';
import { PRIVATE_MASK, usePrivacy } from '@/providers/privacy-provider';

import type { Locale } from './config';

const LOCALE_FORMATTERS = {
  currencyNameOf,
  currencySymbolOf,
  formatCompactMoney,
  formatDecimal,
  formatFileSize,
  formatList,
  formatMoney,
  formatMoneyParts,
  formatPublicMoney: formatMoney,
  formatPercent,
  formatPercentagePoints,
  formatPrice,
  formatQuantity,
  formatUnitAmount,
  formatUnitChange,
  formatCalendarDay,
  formatCalendarMonth,
  formatExecutionDay,
  formatLongCalendarMonth,
  formatLongWeekdayCalendarDay,
  formatNarrowCalendarMonth,
  formatQuoteTime,
  formatSeriesDay,
  formatShortCalendarMonth,
  formatShortMonth,
  formatWeekdayCalendarDay,
  weekdayNames,
  decimalInputTextOf,
  readDecimal
};

type LocaleFormatters = typeof LOCALE_FORMATTERS;

type WithoutLocale<Formatter> = Formatter extends (
  locale: Locale,
  ...args: infer Args
) => infer Result
  ? (...args: Args) => Result
  : never;

export type Format = {
  readonly [Name in keyof LocaleFormatters]: WithoutLocale<
    LocaleFormatters[Name]
  >;
};

const formats = new Map<Locale, Format>();
const privateFormats = new Map<Locale, Format>();

export const formatOf = (locale: Locale): Format => {
  const cached = formats.get(locale);

  if (cached !== undefined) return cached;

  const format = Object.fromEntries(
    Object.entries(LOCALE_FORMATTERS).map(([name, formatter]) => [
      name,
      (...args: Array<never>) =>
        (formatter as (locale: Locale, ...rest: Array<never>) => unknown)(
          locale,
          ...args
        )
    ])
  ) as Format;

  formats.set(locale, format);

  return format;
};

const privateFormatOf = (locale: Locale): Format => {
  const cached = privateFormats.get(locale);

  if (cached !== undefined) return cached;

  const base = formatOf(locale);
  const masked: Format = {
    ...base,
    formatMoney: () => PRIVATE_MASK,
    formatMoneyParts: () => [{ role: 'whole', text: PRIVATE_MASK }],
    formatCompactMoney: () => PRIVATE_MASK
  };

  privateFormats.set(locale, masked);

  return masked;
};

export const useFormat = () => {
  const locale = useLocale();
  const { isPrivate } = usePrivacy();

  return isPrivate ? privateFormatOf(locale) : formatOf(locale);
};
