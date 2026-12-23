export type TransactionType =
  | 'BUY'
  | 'SELL'
  | 'DIVIDEND'
  | 'JCP'
  | 'INTEREST'
  | 'DEPOSIT'
  | 'WITHDRAWAL'
  | 'SPLIT'
  | 'BONUS'
  | 'TRANSFER_IN'
  | 'TRANSFER_OUT'
  | 'ADJUSTMENT';

export type Transaction = {
  id: string;
  type: TransactionType;
  quantity: string;
  unitPrice: string;
  fees: string;
  taxes: string;
  currency: string;
  executedAt: Date;
  broker: string | null;
  notes: string | null;
  createdAt: Date;
  updatedAt: Date;
  portfolioId: string;
  instrumentId: string;
};

export type TransactionEntry = Pick<
  Transaction,
  | 'type'
  | 'quantity'
  | 'unitPrice'
  | 'fees'
  | 'taxes'
  | 'currency'
  | 'executedAt'
  | 'broker'
  | 'notes'
>;

export type TransactionSnapshot = Pick<
  TransactionEntry,
  'type' | 'currency' | 'broker' | 'notes'
> &
  Record<'quantity' | 'unitPrice' | 'fees' | 'taxes' | 'executedAt', string>;

export type TransactionChanges = Partial<{
  [Field in keyof TransactionSnapshot]: Record<
    'from' | 'to',
    TransactionSnapshot[Field]
  >;
}>;

export type TransactionEventType =
  'CREATED' | 'UPDATED' | 'DELETED' | 'IMPORTED' | 'IMPORT_UNDONE';

export type TransactionEventEntry =
  | (Record<'type', 'CREATED' | 'DELETED'> &
      Record<'transactionId', string> &
      Record<'snapshot', TransactionSnapshot>)
  | (Record<'type', 'UPDATED'> &
      Record<'transactionId', string> &
      Record<'snapshot', TransactionSnapshot> &
      Record<'changes', TransactionChanges>)
  | (Record<'type', 'IMPORTED' | 'IMPORT_UNDONE'> &
      Record<'import', Record<'id' | 'fileName', string>> &
      Record<'transactionCount', number>);

export type TransactionEvent = TransactionEventEntry &
  Record<'id', string> &
  Record<'createdAt', Date>;
