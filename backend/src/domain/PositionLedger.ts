import { Prisma } from '@prisma/client';

import {
  DecimalColumn,
  IncomeTransactionTypes,
  TransactionTypes
} from '@/config/Constants';

import type { Position, Transaction } from './models';

export type LedgerEntry = Pick<
  Transaction,
  'type' | 'currency' | 'executedAt'
> &
  Record<'quantity' | 'unitPrice' | 'fees' | 'taxes', Prisma.Decimal | string> &
  Partial<Record<'sequence', bigint>>;

export type RebuiltPosition = Pick<
  Position,
  'quantity' | 'averageCost' | 'investedValue'
>;

export type LedgerRefusal =
  | { outcome: 'negative-amount' }
  | { outcome: 'currency-mismatch' }
  | { outcome: 'out-of-range' };

export type PositionRebuild =
  { outcome: 'rebuilt'; position: RebuiltPosition } | LedgerRefusal;

export type ProfitLossRealization =
  { outcome: 'realized'; realizedProfitLoss: string } | LedgerRefusal;

export type LocatedLedgerRefusal<Entry extends LedgerEntry = LedgerEntry> =
  LedgerRefusal & Record<'entry', Entry | null>;

type LedgerReplay<Entry extends LedgerEntry> =
  | {
      outcome: 'replayed';
      quantity: Prisma.Decimal;
      averageCost: Prisma.Decimal;
      realizedProfitLoss: Prisma.Decimal;
    }
  | LocatedLedgerRefusal<Entry>;

const LEDGER_ARITHMETIC_PRECISION = 2 * DecimalColumn.PRECISION + 1;

const LedgerDecimal = Prisma.Decimal.clone({
  precision: LEDGER_ARITHMETIC_PRECISION
});

const ZERO = new LedgerDecimal(0);
const ONE = new LedgerDecimal(1);
const GUARD_SCALE = 2 * DecimalColumn.SCALE;
const COLUMN_MAGNITUDE_BOUND = new LedgerDecimal(10).pow(
  DecimalColumn.PRECISION - DecimalColumn.SCALE
);

const byRecordingOrder = (a?: bigint, b?: bigint) =>
  a === undefined || b === undefined
    ? Number(a === undefined) - Number(b === undefined)
    : Number(a > b) - Number(a < b);

const byLedgerOrder = (a: LedgerEntry, b: LedgerEntry) =>
  a.executedAt.getTime() - b.executedAt.getTime() ||
  byRecordingOrder(a.sequence, b.sequence);

const exceedsColumn = (value: Prisma.Decimal) =>
  value.gte(COLUMN_MAGNITUDE_BOUND);

const truncateToColumnScale = (value: Prisma.Decimal) =>
  value.toDecimalPlaces(DecimalColumn.SCALE, LedgerDecimal.ROUND_DOWN);

// The average cost is carried at working precision and only cut to the column
// on the way out, so truncation never compounds from one entry to the next.
// Rounding at a guard scale first absorbs the last-digit error of a division,
// which would otherwise turn an exact 11.15 into 11.149999999999999999.
const toColumnScale = (value: Prisma.Decimal) =>
  truncateToColumnScale(
    value.toDecimalPlaces(GUARD_SCALE, LedgerDecimal.ROUND_HALF_UP)
  );

const replayLedger = <Entry extends LedgerEntry>(
  ledger: ReadonlyArray<Entry>
): LedgerReplay<Entry> => {
  if (new Set(ledger.map(({ currency }) => currency)).size > 1)
    return { outcome: 'currency-mismatch', entry: null };

  let quantity = ZERO;
  let averageCost = ZERO;
  let realizedProfitLoss = ZERO;

  for (const entry of ledger.toSorted(byLedgerOrder)) {
    const entryQuantity = new LedgerDecimal(entry.quantity);

    if (
      entry.type === TransactionTypes.BUY ||
      entry.type === TransactionTypes.BONUS ||
      entry.type === TransactionTypes.TRANSFER_IN
    ) {
      const heldQuantity = quantity.add(entryQuantity);
      const totalCost = quantity
        .mul(averageCost)
        .add(entryQuantity.mul(entry.unitPrice))
        .add(entry.fees)
        .add(entry.taxes);

      averageCost = totalCost.div(heldQuantity);
      quantity = heldQuantity;
    } else if (entry.type === TransactionTypes.SELL) {
      if (entryQuantity.gt(quantity))
        return { outcome: 'negative-amount', entry };

      realizedProfitLoss = realizedProfitLoss.add(
        truncateToColumnScale(
          entryQuantity
            .mul(entry.unitPrice)
            .sub(entry.fees)
            .sub(entry.taxes)
            .sub(entryQuantity.mul(toColumnScale(averageCost)))
        )
      );
      quantity = quantity.sub(entryQuantity);
      averageCost = quantity.isZero() ? ZERO : averageCost;
    } else if (entry.type === TransactionTypes.TRANSFER_OUT) {
      if (entryQuantity.gt(quantity))
        return { outcome: 'negative-amount', entry };

      quantity = quantity.sub(entryQuantity);
      averageCost = quantity.isZero() ? ZERO : averageCost;
    } else if (entry.type === TransactionTypes.SPLIT) {
      if (!quantity.isZero()) {
        const totalCost = quantity
          .mul(averageCost)
          .add(entry.fees)
          .add(entry.taxes);

        if (entryQuantity.lt(ONE)) {
          const rawQuantity = quantity.mul(entryQuantity);

          if (rawQuantity.isZero()) return { outcome: 'out-of-range', entry };

          const wholeQuantity = rawQuantity.toDecimalPlaces(
            0,
            LedgerDecimal.ROUND_DOWN
          );
          const fractionalUnits = rawQuantity.sub(wholeQuantity);
          const proceeds = new LedgerDecimal(entry.unitPrice);

          if (wholeQuantity.isZero()) {
            realizedProfitLoss = realizedProfitLoss.add(
              toColumnScale(proceeds.sub(totalCost))
            );
            quantity = ZERO;
            averageCost = ZERO;
          } else if (fractionalUnits.gt(ZERO) && proceeds.gt(ZERO)) {
            const retainedCost = totalCost.mul(wholeQuantity).div(rawQuantity);
            const fractionCost = totalCost.sub(retainedCost);

            realizedProfitLoss = realizedProfitLoss.add(
              toColumnScale(proceeds.sub(fractionCost))
            );
            averageCost = retainedCost.div(wholeQuantity);
            quantity = wholeQuantity;
          } else {
            averageCost = totalCost.div(wholeQuantity);
            quantity = wholeQuantity;
          }
        } else {
          const nextQuantity = truncateToColumnScale(
            quantity.mul(entryQuantity)
          );

          if (nextQuantity.isZero()) return { outcome: 'out-of-range', entry };

          averageCost = totalCost.div(nextQuantity);
          quantity = nextQuantity;
        }
      }
    } else if (!Object.hasOwn(IncomeTransactionTypes, entry.type)) {
      throw new Error(`The ledger replay does not implement ${entry.type}`);
    }

    const columnAverage = toColumnScale(averageCost);

    if (
      [quantity, columnAverage, quantity.mul(columnAverage)].some(exceedsColumn)
    )
      return { outcome: 'out-of-range', entry };
  }

  return {
    outcome: 'replayed',
    quantity,
    averageCost: toColumnScale(averageCost),
    realizedProfitLoss
  };
};

export const rebuildPosition = (
  ledger: ReadonlyArray<LedgerEntry>
): PositionRebuild => {
  const replay = replayLedger(ledger);

  if (replay.outcome !== 'replayed') return { outcome: replay.outcome };

  const { quantity, averageCost } = replay;

  return {
    outcome: 'rebuilt',
    position: {
      quantity: quantity.toFixed(),
      averageCost: averageCost.toFixed(),
      investedValue: truncateToColumnScale(quantity.mul(averageCost)).toFixed()
    }
  };
};

export const realizeProfitLoss = (
  ledger: ReadonlyArray<LedgerEntry>
): ProfitLossRealization => {
  const replay = replayLedger(ledger);

  return replay.outcome === 'replayed'
    ? {
        outcome: 'realized',
        realizedProfitLoss: replay.realizedProfitLoss.toFixed()
      }
    : { outcome: replay.outcome };
};

export const locateLedgerRefusal = <Entry extends LedgerEntry>(
  ledger: ReadonlyArray<Entry>
): LocatedLedgerRefusal<Entry> | null => {
  const replay = replayLedger(ledger);

  return replay.outcome === 'replayed' ? null : replay;
};
