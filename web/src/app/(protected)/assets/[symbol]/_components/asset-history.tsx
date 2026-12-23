import type { FC, ReactNode } from 'react';

import { FileUp, Pencil, Plus, Trash2, Undo2 } from 'lucide-react';
import { useTranslations } from 'use-intl';

import type { Portfolio } from '@/app/api/v1/portfolios';
import type {
  TransactionChanges,
  TransactionEvent,
  TransactionEventType,
  TransactionSnapshot
} from '@/app/api/v1/transaction-events';
import { LIST_SEPARATOR, TRANSACTION_TYPE_TONES } from '@/common/constants';
import { EmptyState, LoadingState } from '@/components/data-state';
import { Money, Price, Quantity } from '@/components/financial';
import {
  HistoryChanges,
  HistoryEntry,
  type HistoryChange,
  type HistoryMarker
} from '@/components/history-timeline';
import { PageNavigation } from '@/components/page-navigation';
import { QuerySection } from '@/components/query-section';
import { transactionTypeLabelOf } from '@/components/transaction-details-dialog';
import { usePageParam } from '@/hooks/use-page-param';
import { useTransactionEvents } from '@/hooks/use-transactions';
import { useFormat, type Format } from '@/i18n/format';
import type { Translator } from '@/i18n/translator';
import { isNonzeroDecimal } from '@/lib/decimal';
import { FIRST_PAGE } from '@/lib/pagination';
import { cn } from '@/lib/utils';
import { PRIVATE_MASK, usePrivacy } from '@/providers/privacy-provider';

type AssetHistoryProps = Record<'portfolio', Portfolio> &
  Record<'symbol', string>;

type SnapshotField = keyof TransactionSnapshot;

type ChangeText = Record<'none', string> & Record<'isPrivate', boolean>;

type SnapshotFact = Record<'field', SnapshotField> &
  Record<'label', string> &
  Record<'value', ReactNode>;

const HISTORY_PAGE_SIZE = 10;
const HISTORY_PAGE_PARAM = 'historyPage';

const CHANGE_ORDER = [
  'type',
  'executedAt',
  'quantity',
  'unitPrice',
  'fees',
  'taxes',
  'currency',
  'broker',
  'notes'
] as const satisfies ReadonlyArray<SnapshotField>;

const EVENT_MARKERS: Record<TransactionEventType, HistoryMarker> = {
  CREATED: { icon: Plus, tone: 'text-foreground' },
  UPDATED: { icon: Pencil, tone: 'text-foreground' },
  DELETED: { icon: Trash2, tone: 'text-negative' },
  IMPORTED: { icon: FileUp, tone: 'text-info' },
  IMPORT_UNDONE: { icon: Undo2, tone: 'text-muted-foreground' }
};

const changeLabelOf = (
  field: SnapshotField,
  before: TransactionSnapshot,
  after: TransactionSnapshot,
  t: Translator<'transactions'>
) => {
  const isSameType = before.type === after.type;

  switch (field) {
    case 'executedAt':
      return t('fields.date');
    case 'quantity':
      return isSameType && after.type === 'SPLIT'
        ? t('fields.splitFactor')
        : t('fields.quantity');
    case 'unitPrice':
      return isSameType ? t(`unitPrice.${after.type}`) : t('fields.unitPrice');
    default:
      return t(`fields.${field}`);
  }
};

const changeTextOf = (
  field: SnapshotField,
  side: TransactionSnapshot,
  t: Translator<'transactions'>,
  format: Format,
  { none, isPrivate }: ChangeText
) => {
  switch (field) {
    case 'type':
      return transactionTypeLabelOf(side, t, format.formatQuantity);
    case 'executedAt':
      return format.formatExecutionDay(side.executedAt);
    case 'quantity':
      return format.formatQuantity(side.quantity);
    case 'unitPrice':
      return isPrivate
        ? PRIVATE_MASK
        : format.formatPrice(side.unitPrice, side.currency);
    case 'fees':
    case 'taxes':
      return format.formatMoney(side[field], side.currency);
    case 'currency':
      return side.currency;
    case 'broker':
    case 'notes':
      return side[field] ?? none;
  }
};

export const transactionChangesOf = (
  snapshot: TransactionSnapshot,
  changes: TransactionChanges,
  t: Translator<'transactions'>,
  format: Format,
  text: ChangeText
): Array<HistoryChange> => {
  const before: TransactionSnapshot = {
    ...snapshot,
    ...Object.fromEntries(
      CHANGE_ORDER.flatMap((field) => {
        const change = changes[field];

        return change === undefined ? [] : [[field, change.from]];
      })
    )
  };

  return CHANGE_ORDER.filter((field) => changes[field] !== undefined).map(
    (field) => ({
      field,
      label: changeLabelOf(field, before, snapshot, t),
      from: changeTextOf(field, before, t, format, text),
      to: changeTextOf(field, snapshot, t, format, text)
    })
  );
};

const SnapshotSummary: FC<Record<'snapshot', TransactionSnapshot>> = ({
  snapshot
}) => {
  const t = useTranslations('investments.asset.history');
  const tTransactions = useTranslations('transactions');
  const { formatExecutionDay, formatQuantity } = useFormat();

  return (
    <p className="text-sm text-muted-foreground">
      {t.rich('snapshot', {
        type: () => (
          <span
            className={cn('font-medium', TRANSACTION_TYPE_TONES[snapshot.type])}
          >
            {transactionTypeLabelOf(snapshot, tTransactions, formatQuantity)}
          </span>
        ),
        day: () => (
          <time dateTime={snapshot.executedAt} className="whitespace-nowrap">
            {formatExecutionDay(snapshot.executedAt)}
          </time>
        )
      })}

      {snapshot.type !== 'SPLIT' && (
        <>
          {LIST_SEPARATOR}

          <span className="whitespace-nowrap text-foreground">
            <Quantity value={snapshot.quantity} />

            {' × '}

            <Price
              exact
              sensitive
              value={snapshot.unitPrice}
              currency={snapshot.currency}
            />
          </span>
        </>
      )}
    </p>
  );
};

const SnapshotFacts: FC<Record<'snapshot', TransactionSnapshot>> = ({
  snapshot
}) => {
  const t = useTranslations('transactions');
  const { type, unitPrice, fees, taxes, currency, broker, notes } = snapshot;
  const facts: Array<SnapshotFact> = [];

  if (type === 'SPLIT' && isNonzeroDecimal(unitPrice))
    facts.push({
      field: 'unitPrice',
      label: t('unitPrice.SPLIT'),
      value: <Price exact sensitive value={unitPrice} currency={currency} />
    });

  if (isNonzeroDecimal(fees))
    facts.push({
      field: 'fees',
      label: t('fields.fees'),
      value: <Money value={fees} currency={currency} />
    });

  if (isNonzeroDecimal(taxes))
    facts.push({
      field: 'taxes',
      label: t('fields.taxes'),
      value: <Money value={taxes} currency={currency} />
    });

  if (broker !== null)
    facts.push({ field: 'broker', label: t('fields.broker'), value: broker });

  if (facts.length === 0 && notes === null) return null;

  return (
    <dl className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
      {facts.map(({ field, label, value }) => (
        <div key={field} className="flex min-w-0 gap-x-1">
          <dt>{label}</dt>

          <dd className="min-w-0 text-foreground tabular-nums wrap-anywhere">
            {value}
          </dd>
        </div>
      ))}

      {notes !== null && (
        <div className="min-w-0 basis-full">
          <dt className="sr-only">{t('fields.notes')}</dt>

          <dd className="whitespace-pre-line wrap-anywhere">{notes}</dd>
        </div>
      )}
    </dl>
  );
};

const ImportSummary: FC<
  Record<'event', Extract<TransactionEvent, Record<'import', unknown>>>
> = ({ event }) => {
  const t = useTranslations('investments.asset.history');

  return (
    <p className="text-sm text-muted-foreground wrap-anywhere">
      {t.rich(event.type === 'IMPORTED' ? 'imported' : 'importUndone', {
        count: event.transactionCount,
        file: () => (
          <span className="font-medium text-foreground">
            {event.import.fileName}
          </span>
        )
      })}
    </p>
  );
};

const AssetHistoryEntry: FC<Record<'event', TransactionEvent>> = ({
  event
}) => {
  const t = useTranslations('investments.asset.history');
  const tTransactions = useTranslations('transactions');
  const format = useFormat();
  const { isPrivate } = usePrivacy();

  return (
    <HistoryEntry
      marker={EVENT_MARKERS[event.type]}
      title={t(`events.${event.type}`)}
      recordedAt={event.createdAt}
    >
      {'import' in event ? (
        <ImportSummary event={event} />
      ) : (
        <>
          <SnapshotSummary snapshot={event.snapshot} />

          {event.type === 'UPDATED' ? (
            <HistoryChanges
              changes={transactionChangesOf(
                event.snapshot,
                event.changes,
                tTransactions,
                format,
                { none: t('none'), isPrivate }
              )}
            />
          ) : (
            <SnapshotFacts snapshot={event.snapshot} />
          )}
        </>
      )}
    </HistoryEntry>
  );
};

export const AssetHistory: FC<AssetHistoryProps> = ({ portfolio, symbol }) => {
  const t = useTranslations('investments.asset.history');
  const [requestedPage, goToPage] = usePageParam(HISTORY_PAGE_PARAM);

  const eventsQuery = useTransactionEvents(portfolio, {
    symbol,
    page: requestedPage,
    pageSize: HISTORY_PAGE_SIZE
  });

  return (
    <QuerySection
      title={t('title')}
      query={eventsQuery}
      errorMessage={t('loadFailed')}
      loading={<LoadingState label={t('loading')} />}
      isEmpty={({ total }) => total === 0}
      empty={<EmptyState message={t('empty')} />}
    >
      {({ items, page, totalPages }) =>
        items.length === 0 ? (
          <EmptyState
            message={t('emptyPage', { page })}
            action={{
              label: t('goToPage', { page: totalPages }),
              onSelect: () => goToPage(totalPages)
            }}
          />
        ) : (
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">{t('description')}</p>

            <ol>
              {items.map((event) => (
                <AssetHistoryEntry key={event.id} event={event} />
              ))}
            </ol>

            {totalPages > FIRST_PAGE && (
              <PageNavigation
                label={t('pages')}
                page={page}
                totalPages={totalPages}
                onPageChange={goToPage}
              />
            )}
          </div>
        )
      }
    </QuerySection>
  );
};
