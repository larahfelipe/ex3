import { useEffect, useRef, useState, type FC } from 'react';

import { useTranslations } from 'use-intl';

import type { Portfolio } from '@/app/api/v1/portfolios';
import type { ListedTransaction } from '@/app/api/v1/transactions';
import { TRANSACTION_TYPE_TONES } from '@/common/constants';
import { ConfirmDeletionDialog } from '@/components/confirm-deletion-dialog';
import { Price, Quantity, UnavailableValue } from '@/components/financial';
import { TransactionDetailsDialog } from '@/components/transaction-details-dialog';
import { TransactionFormDialog } from '@/components/transaction-form-dialog';
import {
  Button,
  DialogPresence,
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  TableRowHeader
} from '@/components/ui';
import {
  useDeleteTransaction,
  useUpdateTransaction
} from '@/hooks/use-transactions';
import { useFormat } from '@/i18n/format';
import type { Translator } from '@/i18n/translator';
import { isNonzeroDecimal } from '@/lib/decimal';
import { splitRatioOf } from '@/lib/transaction-effect';
import type { DecimalString } from '@/types';

type TransactionsTableProps = Record<'portfolio', Portfolio> &
  Record<'transactions', ReadonlyArray<ListedTransaction>> &
  Record<'hasAssetColumn', boolean>;

type TransactionSelection = {
  transaction: ListedTransaction;
  action: 'details' | 'edit' | 'delete';
};

const SPLIT_QUANTITY_DASH = '—';

export const transactionTypeLabelOf = (
  transaction: Pick<ListedTransaction, 'type' | 'quantity'>,
  t: Translator<'transactions'>,
  formatQuantity: (value: DecimalString) => string
) => {
  if (transaction.type !== 'SPLIT') return t(`types.${transaction.type}`);

  const split = splitRatioOf(transaction.quantity);

  if (split.kind === 'reverse-split')
    return split.ratio !== null
      ? t('splitKinds.reverseSplitWithRatio', split.ratio)
      : t('splitKinds.reverseSplitWithFactor', {
          factor: formatQuantity(split.factor)
        });

  return split.ratio !== null
    ? t('splitKinds.splitWithRatio', split.ratio)
    : t('splitKinds.splitWithFactor', { factor: formatQuantity(split.factor) });
};

export const TransactionsTable: FC<TransactionsTableProps> = ({
  portfolio,
  transactions,
  hasAssetColumn
}) => {
  const t = useTranslations('transactions');
  const { formatExecutionDay, formatQuantity } = useFormat();
  const [selection, setSelection] = useState<TransactionSelection | null>(null);
  const deletedIdRef = useRef<string | null>(null);
  const firstDetailsRef = useRef<HTMLButtonElement>(null);

  const { mutateAsync: updateTransaction } = useUpdateTransaction(portfolio);
  const { mutateAsync: deleteTransaction } = useDeleteTransaction(portfolio);

  useEffect(() => {
    const deletedId = deletedIdRef.current;

    if (deletedId === null || selection !== null) return;
    if (transactions.some(({ id }) => id === deletedId)) return;

    deletedIdRef.current = null;
    firstDetailsRef.current?.focus();
  }, [selection, transactions]);

  return (
    <>
      <Table label={t('table.label')}>
        <TableCaption className="sr-only">{t('table.caption')}</TableCaption>

        <TableHeader>
          <TableRow>
            <TableHead>{t('fields.date')}</TableHead>

            <TableHead className="max-sm:hidden">{t('fields.type')}</TableHead>

            {hasAssetColumn && (
              <TableHead className="max-sm:hidden">
                {t('fields.asset')}
              </TableHead>
            )}

            <TableHead className="text-right max-sm:hidden">
              {t('fields.quantity')}
            </TableHead>

            <TableHead className="text-right max-sm:hidden">
              {t('fields.unitPrice')}
            </TableHead>

            <TableHead className="text-right">
              <span className="sr-only">{t('table.details')}</span>
            </TableHead>
          </TableRow>
        </TableHeader>

        <TableBody>
          {transactions.map((transaction, index) => {
            const typeLabel = transactionTypeLabelOf(
              transaction,
              t,
              formatQuantity
            );
            const isSplit = transaction.type === 'SPLIT';

            return (
              <TableRow key={transaction.id}>
                <TableRowHeader className="sm:whitespace-nowrap">
                  <span className="sm:hidden">
                    <span className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                      {hasAssetColumn && (
                        <span className="font-semibold">
                          {transaction.symbol}
                        </span>
                      )}

                      <span
                        className={
                          hasAssetColumn
                            ? `text-xs font-medium ${TRANSACTION_TYPE_TONES[transaction.type]}`
                            : `font-medium ${TRANSACTION_TYPE_TONES[transaction.type]}`
                        }
                      >
                        {typeLabel}
                      </span>
                    </span>

                    <span className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-xs text-muted-foreground">
                      <time
                        dateTime={transaction.executedAt}
                        className="whitespace-nowrap"
                      >
                        {formatExecutionDay(transaction.executedAt)}
                      </time>

                      {!isSplit && (
                        <>
                          <span aria-hidden="true">·</span>

                          <span className="whitespace-nowrap">
                            <Quantity value={transaction.quantity} />

                            {' × '}

                            <Price
                              exact
                              sensitive
                              value={transaction.unitPrice}
                              currency={transaction.currency}
                            />
                          </span>
                        </>
                      )}
                    </span>
                  </span>

                  <time
                    dateTime={transaction.executedAt}
                    className="max-sm:hidden"
                  >
                    {formatExecutionDay(transaction.executedAt)}
                  </time>
                </TableRowHeader>

                <TableCell
                  className={`max-sm:hidden ${TRANSACTION_TYPE_TONES[transaction.type]}`}
                >
                  {typeLabel}
                </TableCell>

                {hasAssetColumn && (
                  <TableCell className="font-medium max-sm:hidden">
                    {transaction.symbol}
                  </TableCell>
                )}

                <TableCell className="text-right whitespace-nowrap max-sm:hidden">
                  {isSplit ? (
                    <span className="text-muted-foreground">
                      <span aria-hidden="true">{SPLIT_QUANTITY_DASH}</span>

                      <span className="sr-only">
                        {t('splitKinds.notApplicableQuantity')}
                      </span>
                    </span>
                  ) : (
                    <Quantity value={transaction.quantity} />
                  )}
                </TableCell>

                <TableCell className="text-right whitespace-nowrap max-sm:hidden">
                  {isSplit && !isNonzeroDecimal(transaction.unitPrice) ? (
                    <UnavailableValue />
                  ) : (
                    <Price
                      exact
                      sensitive
                      value={transaction.unitPrice}
                      currency={transaction.currency}
                    />
                  )}
                </TableCell>

                <TableCell className="text-right">
                  <Button
                    ref={index === 0 ? firstDetailsRef : null}
                    variant="link"
                    size="sm"
                    className="-my-2 -mr-2 min-h-11 px-2 sm:my-0 sm:mr-0 sm:h-auto sm:min-h-0 sm:p-0"
                    onClick={() =>
                      setSelection({ transaction, action: 'details' })
                    }
                  >
                    {t.rich('table.detailsOf', {
                      type: typeLabel,
                      symbol: transaction.symbol,
                      date: formatExecutionDay(transaction.executedAt),
                      hidden: (chunks) => (
                        <span className="sr-only">{chunks}</span>
                      )
                    })}
                  </Button>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>

      <DialogPresence>
        {selection !== null && (
          <TransactionDetailsDialog
            key={selection.transaction.id}
            transaction={selection.transaction}
            onClose={() => setSelection(null)}
            onEdit={(transaction) =>
              setSelection({ transaction, action: 'edit' })
            }
            onDelete={(transaction) =>
              setSelection({ transaction, action: 'delete' })
            }
          />
        )}

        {selection?.action === 'edit' && (
          <TransactionFormDialog
            key="edit"
            portfolio={portfolio}
            target={{ kind: 'edit', transaction: selection.transaction }}
            onCancel={() => setSelection({ ...selection, action: 'details' })}
            onSubmit={async (draft) => {
              await updateTransaction({
                ...draft,
                id: selection.transaction.id,
                currency: selection.transaction.currency
              });
              setSelection(null);
            }}
          />
        )}

        {selection?.action === 'delete' && (
          <ConfirmDeletionDialog
            key="delete"
            title={t('deletion.title')}
            description={t('deletion.description', {
              type: transactionTypeLabelOf(
                selection.transaction,
                t,
                formatQuantity
              ),
              quantity: formatQuantity(selection.transaction.quantity),
              symbol: selection.transaction.symbol,
              date: formatExecutionDay(selection.transaction.executedAt)
            })}
            confirmLabel={t('deletion.confirm')}
            failureMessage={t('deletion.failed')}
            onCancel={() => setSelection({ ...selection, action: 'details' })}
            onConfirm={async () => {
              await deleteTransaction({ id: selection.transaction.id });
              deletedIdRef.current = selection.transaction.id;
              setSelection(null);
            }}
          />
        )}
      </DialogPresence>
    </>
  );
};
