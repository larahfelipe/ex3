import { Prisma } from '@prisma/client';

import type {
  TransactionChanges,
  TransactionEntry,
  TransactionSnapshot
} from '@/domain/models';

type DecimalField = 'quantity' | 'unitPrice' | 'fees' | 'taxes';

export type StoredEntry = Omit<TransactionEntry, DecimalField> &
  Record<DecimalField, string | Prisma.Decimal>;

export type RecordedTransactionEvent = Record<
  'portfolioId' | 'instrumentId',
  string
> &
  (
    | (Record<'type', 'CREATED' | 'DELETED'> &
        Record<'transactionId', string> &
        Record<'snapshot', TransactionSnapshot>)
    | (Record<'type', 'UPDATED'> &
        Record<'transactionId', string> &
        Record<'snapshot', TransactionSnapshot> &
        Record<'changes', TransactionChanges>)
    | (Record<'type', 'IMPORTED' | 'IMPORT_UNDONE'> &
        Record<'importId', string> &
        Record<'transactionCount', number>)
  );

const SNAPSHOT_FIELDS = [
  'type',
  'quantity',
  'unitPrice',
  'fees',
  'taxes',
  'currency',
  'executedAt',
  'broker',
  'notes'
] as const satisfies ReadonlyArray<keyof TransactionSnapshot>;

const decimalTextOf = (value: string | Prisma.Decimal) =>
  new Prisma.Decimal(value).toFixed();

export const snapshotOf = (entry: StoredEntry): TransactionSnapshot => ({
  type: entry.type,
  quantity: decimalTextOf(entry.quantity),
  unitPrice: decimalTextOf(entry.unitPrice),
  fees: decimalTextOf(entry.fees),
  taxes: decimalTextOf(entry.taxes),
  currency: entry.currency,
  executedAt: entry.executedAt.toISOString(),
  broker: entry.broker,
  notes: entry.notes
});

export const changesBetween = (
  before: TransactionSnapshot,
  after: TransactionSnapshot
) =>
  Object.fromEntries(
    SNAPSHOT_FIELDS.flatMap((field) =>
      before[field] === after[field]
        ? []
        : [[field, { from: before[field], to: after[field] }]]
    )
  ) as TransactionChanges;

export const recordTransactionEvents = async (
  transactionClient: Prisma.TransactionClient,
  events: ReadonlyArray<RecordedTransactionEvent>
) => {
  if (events.length > 0)
    await transactionClient.transactionEvent.createMany({ data: [...events] });
};
