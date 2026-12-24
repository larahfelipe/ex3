import type { Page, PageParams, WithId } from '@/types';

import type { PortfolioScopeParams } from '../portfolio';
import type { TransactionProperties } from '../transactions';

export type TransactionSnapshot = Pick<
  TransactionProperties,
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

export type TransactionChanges = Partial<{
  [Field in keyof TransactionSnapshot]: Record<
    'from' | 'to',
    TransactionSnapshot[Field]
  >;
}>;

export type TransactionEventType =
  'CREATED' | 'UPDATED' | 'DELETED' | 'IMPORTED' | 'IMPORT_UNDONE';

type RecordedEvent = WithId & Record<'createdAt', string>;

type RecordedTransactionChange = RecordedEvent &
  Record<'transactionId', string> &
  Record<'snapshot', TransactionSnapshot>;

export type TransactionEvent =
  | (Record<'type', 'CREATED' | 'DELETED'> & RecordedTransactionChange)
  | (Record<'type', 'UPDATED'> &
      RecordedTransactionChange &
      Record<'changes', TransactionChanges>)
  | (Record<'type', 'IMPORTED' | 'IMPORT_UNDONE'> &
      RecordedEvent &
      Record<'import', Record<'id' | 'fileName', string>> &
      Record<'transactionCount', number>);

export type TransactionEventFilters = PageParams & Record<'symbol', string>;

export type GetTransactionEventsRequestParams = PortfolioScopeParams &
  TransactionEventFilters;

export type GetTransactionEventsResponseData = Page<TransactionEvent>;
