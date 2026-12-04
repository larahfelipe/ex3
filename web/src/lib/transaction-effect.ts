import type { TransactionType } from '@/app/api/v1/transactions';
import type { DecimalString } from '@/types';

import {
  compareDecimals,
  decimalOfUnits,
  decimalPlacesOf,
  isNonzeroDecimal,
  isStorableDecimal,
  unitsOf
} from './decimal';

export type TransactionEffect = Record<
  'quantity' | 'unitPrice' | 'gross' | 'charges' | 'net',
  DecimalString
>;

export type SplitRatio = Record<'from' | 'to', number>;

export type SplitDescription = {
  kind: 'split' | 'reverse-split';
  ratio: SplitRatio | null;
  factor: DecimalString;
};

const MAX_RATIO_SMALL_SIDE = 5;
const MAX_RATIO_LARGE_SIDE = 1000;
const RATIO_TOLERANCE = 1e-5;

const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));

export const isCostOf = (type: TransactionType) =>
  type === 'BUY' || type === 'BONUS' || type === 'TRANSFER_IN';

export const isReverseSplitFactor = (factor: string) =>
  isStorableDecimal(factor) &&
  isNonzeroDecimal(factor) &&
  compareDecimals(factor, '1') < 0;

export const splitRatioOf = (factor: DecimalString): SplitDescription => {
  const numeric = Number(factor);

  if (!Number.isFinite(numeric) || numeric <= 0)
    return { kind: 'split', ratio: null, factor };

  if (compareDecimals(factor, '1') >= 0) {
    for (let from = 1; from <= MAX_RATIO_SMALL_SIDE; from += 1) {
      const to = Math.round(numeric * from);

      if (
        to >= from &&
        to <= MAX_RATIO_LARGE_SIDE &&
        Math.abs(to / from - numeric) <= RATIO_TOLERANCE
      ) {
        const divisor = gcd(from, to);

        return {
          kind: 'split',
          ratio: { from: from / divisor, to: to / divisor },
          factor
        };
      }
    }

    return { kind: 'split', ratio: null, factor };
  }

  for (let to = 1; to <= MAX_RATIO_SMALL_SIDE; to += 1) {
    const from = Math.round(to / numeric);

    if (
      from > to &&
      from <= MAX_RATIO_LARGE_SIDE &&
      Math.abs(to / from - numeric) <= RATIO_TOLERANCE
    ) {
      const divisor = gcd(from, to);

      return {
        kind: 'reverse-split',
        ratio: { from: from / divisor, to: to / divisor },
        factor
      };
    }
  }

  return { kind: 'reverse-split', ratio: null, factor };
};

const signedDecimalOf = (units: bigint, scale: number): DecimalString =>
  units < 0n
    ? (`-${decimalOfUnits(-units, scale)}` as DecimalString)
    : decimalOfUnits(units, scale);

export const transactionEffectOf = (
  type: TransactionType,
  {
    quantity,
    unitPrice,
    fees,
    taxes,
    fractionProceeds
  }: Record<'quantity' | 'unitPrice' | 'fees' | 'taxes', string> &
    Partial<Record<'fractionProceeds', string>>
): TransactionEffect | null => {
  const feesAmount = fees === '' ? '0' : fees;
  const taxesAmount = taxes === '' ? '0' : taxes;

  if (type === 'SPLIT') {
    const proceeds =
      fractionProceeds !== undefined && fractionProceeds !== ''
        ? fractionProceeds
        : unitPrice;

    if (
      !isReverseSplitFactor(quantity) ||
      !isStorableDecimal(proceeds) ||
      !isNonzeroDecimal(proceeds) ||
      !isStorableDecimal(feesAmount) ||
      !isStorableDecimal(taxesAmount)
    )
      return null;

    const scale = Math.max(
      decimalPlacesOf(proceeds),
      decimalPlacesOf(feesAmount),
      decimalPlacesOf(taxesAmount)
    );
    const gross = unitsOf(proceeds, scale);
    const charges = unitsOf(feesAmount, scale) + unitsOf(taxesAmount, scale);

    return {
      quantity: '1',
      unitPrice: proceeds,
      gross: decimalOfUnits(gross, scale),
      charges: decimalOfUnits(charges, scale),
      net: signedDecimalOf(gross - charges, scale)
    };
  }

  if (
    !isStorableDecimal(quantity) ||
    !isStorableDecimal(unitPrice) ||
    !isStorableDecimal(feesAmount) ||
    !isStorableDecimal(taxesAmount)
  )
    return null;

  const quantityPlaces = decimalPlacesOf(quantity);
  const unitPricePlaces = decimalPlacesOf(unitPrice);
  const grossPlaces = quantityPlaces + unitPricePlaces;
  const scale = Math.max(
    grossPlaces,
    decimalPlacesOf(feesAmount),
    decimalPlacesOf(taxesAmount)
  );

  const gross =
    unitsOf(quantity, quantityPlaces) *
    unitsOf(unitPrice, unitPricePlaces) *
    10n ** BigInt(scale - grossPlaces);
  const charges = unitsOf(feesAmount, scale) + unitsOf(taxesAmount, scale);

  return {
    quantity,
    unitPrice,
    gross: decimalOfUnits(gross, scale),
    charges: decimalOfUnits(charges, scale),
    net: signedDecimalOf(
      isCostOf(type) ? gross + charges : gross - charges,
      scale
    )
  };
};
