import type { FC } from 'react';

import { Pencil, Trash2 } from 'lucide-react';
import { useTranslations } from 'use-intl';

import type { ListedTransaction } from '@/app/api/v1/transactions';
import { TRANSACTION_TYPE_TONES } from '@/common/constants';
import {
  DetailSection,
  FACT_LIST_CLASS,
  FACT_VALUE_CLASS,
  SUMMARY_DETAIL_CLASS,
  SUMMARY_PANEL_CLASS,
  SUMMARY_VALUE_CLASS
} from '@/components/detail-section';
import {
  Metric,
  Money,
  Price,
  Quantity,
  UnavailableValue
} from '@/components/financial';
import {
  Dialog,
  DialogActionFooter,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  IconButton
} from '@/components/ui';
import { useFormat } from '@/i18n/format';
import type { Translator } from '@/i18n/translator';
import { isNonzeroDecimal } from '@/lib/decimal';
import {
  isCostOf,
  isReverseSplitFactor,
  splitRatioOf,
  transactionEffectOf
} from '@/lib/transaction-effect';
import { cn } from '@/lib/utils';
import { PRIVATE_MASK, usePrivacy } from '@/providers/privacy-provider';
import type { DecimalString } from '@/types';

type TransactionAction = (transaction: ListedTransaction) => void;

type TransactionActions = Record<'onEdit' | 'onDelete', TransactionAction>;

type TransactionDetailsDialogProps = Record<'transaction', ListedTransaction> &
  Record<'onClose', VoidFunction> &
  TransactionActions;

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

const TransactionDetails: FC<
  Record<'transaction', ListedTransaction> & TransactionActions
> = ({ transaction, onEdit, onDelete }) => {
  const t = useTranslations('transactions');
  const { formatExecutionDay, formatMoney, formatPrice, formatQuantity } =
    useFormat();
  const { isPrivate } = usePrivacy();
  const {
    type,
    symbol,
    executedAt,
    quantity,
    unitPrice,
    currency,
    fees,
    taxes,
    broker,
    notes
  } = transaction;
  const isSplit = type === 'SPLIT';
  const isTransferOut = type === 'TRANSFER_OUT';
  const isReverseSplit = isSplit && isReverseSplitFactor(quantity);
  const hasSplitProceeds = isReverseSplit && isNonzeroDecimal(unitPrice);
  const effect = transactionEffectOf(type, {
    quantity,
    unitPrice,
    fractionProceeds: isReverseSplit ? unitPrice : undefined,
    fees,
    taxes
  });
  const typeLabel = transactionTypeLabelOf(transaction, t, formatQuantity);

  return (
    <>
      <DialogHeader>
        <DialogTitle>
          {t.rich('details.title', {
            type: typeLabel,
            symbol,
            tone: (chunks) => (
              <span className={TRANSACTION_TYPE_TONES[type]}>{chunks}</span>
            )
          })}
        </DialogTitle>

        <DialogDescription>
          {t.rich('details.executedOn', {
            date: formatExecutionDay(executedAt),
            executed: (chunks) => <time dateTime={executedAt}>{chunks}</time>
          })}
        </DialogDescription>
      </DialogHeader>

      <DialogBody className="gap-5">
        <dl className={cn(SUMMARY_PANEL_CLASS, 'grid-cols-2')}>
          <Metric
            label={
              hasSplitProceeds
                ? t('form.reverseSplitEffect')
                : t(`form.effect.${type}`)
            }
            className="col-span-2"
            valueClassName={SUMMARY_VALUE_CLASS}
          >
            {isSplit ? (
              hasSplitProceeds && effect !== null ? (
                <>
                  {formatMoney(effect.net, currency)}

                  <span className={SUMMARY_DETAIL_CLASS}>
                    {t('form.reverseSplitProceedsDetail')}
                  </span>
                </>
              ) : (
                <span className={SUMMARY_DETAIL_CLASS}>
                  {t('form.splitEffectDetail', {
                    factor: formatQuantity(quantity)
                  })}
                </span>
              )
            ) : isTransferOut ? (
              <span className={SUMMARY_DETAIL_CLASS}>
                {t('form.transferOutHint')}
              </span>
            ) : effect === null ? (
              <UnavailableValue />
            ) : (
              <>
                {formatMoney(effect.net, currency)}

                <span className={SUMMARY_DETAIL_CLASS}>
                  {t(
                    !isNonzeroDecimal(effect.charges)
                      ? 'form.effectOf.units'
                      : isCostOf(type)
                        ? 'form.effectOf.unitsPlusCharges'
                        : 'form.effectOf.unitsLessCharges',
                    {
                      quantity: formatQuantity(effect.quantity),
                      unitPrice: isPrivate
                        ? PRIVATE_MASK
                        : formatPrice(effect.unitPrice, currency),
                      charges: formatMoney(effect.charges, currency)
                    }
                  )}
                </span>
              </>
            )}
          </Metric>

          <Metric
            label={isSplit ? t('fields.splitFactor') : t('fields.quantity')}
            className={
              (isSplit && !hasSplitProceeds) || isTransferOut
                ? 'col-span-2'
                : undefined
            }
            valueClassName={FACT_VALUE_CLASS}
          >
            <Quantity value={quantity} />
          </Metric>

          {(!isSplit || hasSplitProceeds) && !isTransferOut && (
            <Metric
              label={t(`unitPrice.${type}`)}
              valueClassName={FACT_VALUE_CLASS}
            >
              <Price exact sensitive value={unitPrice} currency={currency} />
            </Metric>
          )}
        </dl>

        <DetailSection title={t('details.facts')}>
          <dl className={FACT_LIST_CLASS}>
            <Metric label={t('fields.fees')} valueClassName={FACT_VALUE_CLASS}>
              <Money value={fees} currency={currency} />
            </Metric>

            <Metric label={t('fields.taxes')} valueClassName={FACT_VALUE_CLASS}>
              <Money value={taxes} currency={currency} />
            </Metric>

            {broker !== null && (
              <Metric
                label={t('fields.broker')}
                valueClassName={FACT_VALUE_CLASS}
              >
                {broker}
              </Metric>
            )}

            {notes !== null && (
              <Metric
                label={t('fields.notes')}
                className="col-span-2"
                valueClassName="text-sm font-normal whitespace-pre-line"
              >
                {notes}
              </Metric>
            )}
          </dl>
        </DetailSection>
      </DialogBody>

      <DialogActionFooter
        tools={
          <>
            <IconButton
              icon={Pencil}
              label={t('details.edit')}
              onClick={() => onEdit(transaction)}
            />

            <IconButton
              icon={Trash2}
              variant="ghost-destructive"
              label={t('details.delete')}
              onClick={() => onDelete(transaction)}
            />
          </>
        }
      />
    </>
  );
};

export const TransactionDetailsDialog: FC<TransactionDetailsDialogProps> = ({
  transaction,
  onClose,
  onEdit,
  onDelete
}) => (
  <Dialog open onOpenChange={onClose}>
    <DialogContent>
      <TransactionDetails
        transaction={transaction}
        onEdit={onEdit}
        onDelete={onDelete}
      />
    </DialogContent>
  </Dialog>
);
