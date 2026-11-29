import type { DecimalString } from '@/types';

import {
  decimalOfUnits,
  decimalPlacesOf,
  isNonzeroDecimal,
  unitsOf
} from './decimal';

const PERCENT_DECIMALS = 2;

const SHARE_DECIMALS = PERCENT_DECIMALS + 2;

export const WHOLE_PERCENT_UNITS = 100n * 10n ** BigInt(PERCENT_DECIMALS);

const TRAILING_FRACTION_ZEROS = /\.?0+$/;

const UNSIGNED_DECIMAL = /^\d+(\.\d+)?$/;

const withoutTrailingZeros = (value: DecimalString) =>
  (value.includes('.')
    ? value.replace(TRAILING_FRACTION_ZEROS, '')
    : value) as DecimalString;

export const percentUnitsOf = (percent: DecimalString) =>
  unitsOf(percent, PERCENT_DECIMALS);

export const shareOfPercentUnits = (units: bigint) =>
  withoutTrailingZeros(decimalOfUnits(units, SHARE_DECIMALS));

export const shareOfPercent = (percent: DecimalString) =>
  shareOfPercentUnits(percentUnitsOf(percent));

export const percentOfShare = (share: DecimalString) =>
  withoutTrailingZeros(
    decimalOfUnits(unitsOf(share, SHARE_DECIMALS), PERCENT_DECIMALS)
  );

export const isTargetPercent = (percent: string) =>
  UNSIGNED_DECIMAL.test(percent) &&
  decimalPlacesOf(percent) <= PERCENT_DECIMALS &&
  isNonzeroDecimal(percent) &&
  unitsOf(percent, PERCENT_DECIMALS) <= WHOLE_PERCENT_UNITS;
