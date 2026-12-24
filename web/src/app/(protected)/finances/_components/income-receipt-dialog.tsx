import { useEffect, useId, useMemo, useState, type FC } from 'react';
import { FormProvider, useForm } from 'react-hook-form';

import { zodResolver } from '@hookform/resolvers/zod';
import { Undo2 } from 'lucide-react';
import { useTranslations } from 'use-intl';

import type { IncomeEntry, IncomeReceipt } from '@/app/api/v1/finances';
import { FINANCE_LIMITS } from '@/common/constants';
import { ConfirmDeletionDialog } from '@/components/confirm-deletion-dialog';
import { Metric, Money } from '@/components/financial';
import { FormField } from '@/components/form-field';
import { SubmitButton } from '@/components/submit-button';
import {
  Button,
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogPresence,
  DialogTitle,
  TEXTAREA_CLASS,
  TruncatedText
} from '@/components/ui';
import { useReferenceDay } from '@/hooks/use-finances';
import { useRevalidateOnLocaleChange } from '@/hooks/use-revalidate-on-locale-change';
import { useFormat } from '@/i18n/format';
import type { Translator } from '@/i18n/translator';
import { daysBetween } from '@/lib/dates';
import { compareDecimals, isStorableDecimal } from '@/lib/decimal';
import { presentSubmitError } from '@/lib/submit-error';
import * as z from '@/lib/zod';
import type { DecimalString, Maybe } from '@/types';

import { CalendarDayText } from './finance-display';
import {
  DayField,
  fieldOfPath,
  FormRootError,
  MoneyField,
  optionalTextFieldFor,
  positiveMoneyFieldFor,
  requiredDayFieldFor,
  requireMinorUnitsOf,
  type ValidationTranslator
} from './finance-form';

export const incomeReceiptFormSchemaFor = (
  params: {
    outstandingAmount: DecimalString;
    currency: string;
    today: string;
  },
  t: ValidationTranslator,
  tReceive: Translator<'finances.income.receiveDialog'>
) =>
  z
    .object({
      amount: positiveMoneyFieldFor(t),
      receivedOn: requiredDayFieldFor(t),
      notes: optionalTextFieldFor(t, FINANCE_LIMITS.NotesMaxLength)
    })
    .superRefine((values, ctx) => {
      requireMinorUnitsOf(['amount'], t)(
        { ...values, currency: params.currency },
        ctx
      );

      if (
        isStorableDecimal(values.amount) &&
        isStorableDecimal(params.outstandingAmount) &&
        compareDecimals(values.amount, params.outstandingAmount) > 0
      )
        ctx.addIssue({
          code: 'custom',
          path: ['amount'],
          message: tReceive('exceedsOutstanding')
        });

      const daysAhead = daysBetween(params.today, values.receivedOn);

      if (daysAhead !== null && daysAhead > 0)
        ctx.addIssue({
          code: 'custom',
          path: ['receivedOn'],
          message: tReceive('futureDate')
        });
    });

type ReceiptFormInput = z.input<ReturnType<typeof incomeReceiptFormSchemaFor>>;
type ReceiptFormDraft = z.output<ReturnType<typeof incomeReceiptFormSchemaFor>>;

const receiptFieldOf = fieldOfPath([
  'amount',
  'receivedOn',
  'notes'
] as const satisfies ReadonlyArray<keyof ReceiptFormInput>);

export const IncomeReceiptList: FC<{
  currency: string;
  receipts: ReadonlyArray<IncomeReceipt>;
  voidingId: Maybe<string>;
  onVoid: (receiptId: string) => void;
}> = ({ currency, receipts, voidingId, onVoid }) => {
  const t = useTranslations('finances.income.receiveDialog');
  const { formatCalendarDay, formatMoney } = useFormat();

  if (receipts.length === 0)
    return <p className="text-sm text-muted-foreground">{t('noReceipts')}</p>;

  return (
    <ul className="divide-y rounded-lg border">
      {receipts.map((receipt) => (
        <li
          key={receipt.id}
          className="flex items-center justify-between gap-3 px-3 py-2.5 text-sm"
        >
          <div className="min-w-0 space-y-0.5">
            <div className="flex flex-wrap items-baseline gap-2">
              <span className="font-medium tabular-nums">
                <Money value={receipt.amount} currency={currency} />
              </span>

              <span className="text-xs text-muted-foreground">
                <CalendarDayText day={receipt.receivedOn} />
              </span>
            </div>

            {receipt.notes && (
              <TruncatedText className="truncate text-xs text-muted-foreground">
                {receipt.notes}
              </TruncatedText>
            )}
          </div>

          <Button
            type="button"
            variant="outline"
            size="xs"
            className="shrink-0 gap-1"
            disabled={voidingId !== null}
            aria-label={t('voidReceiptNamed', {
              amount: formatMoney(receipt.amount, currency),
              date: formatCalendarDay(receipt.receivedOn) ?? receipt.receivedOn
            })}
            onClick={() => onVoid(receipt.id)}
          >
            <Undo2 size={14} aria-hidden="true" />

            {t('voidReceipt')}
          </Button>
        </li>
      ))}
    </ul>
  );
};

const ReceiptRecordForm: FC<{
  formId: string;
  income: IncomeEntry;
  today: string;
  onConfirm: (payload: ReceiptFormDraft) => Promise<unknown>;
  onPendingChange: (pending: boolean) => void;
  onDirtyChange: (isDirty: boolean) => void;
}> = ({ formId, income, today, onConfirm, onPendingChange, onDirtyChange }) => {
  const t = useTranslations('finances.income.receiveDialog');
  const tValidation = useTranslations('validation');
  const tErrors = useTranslations('errors');
  const schema = useMemo(
    () =>
      incomeReceiptFormSchemaFor(
        {
          outstandingAmount: income.outstandingAmount,
          currency: income.currency,
          today
        },
        tValidation,
        t
      ),
    [income.outstandingAmount, income.currency, today, tValidation, t]
  );
  const methods = useForm<ReceiptFormInput, unknown, ReceiptFormDraft>({
    mode: 'onChange',
    resolver: zodResolver(schema),
    defaultValues: {
      amount: income.outstandingAmount,
      receivedOn: today,
      notes: ''
    }
  });

  useRevalidateOnLocaleChange(methods.formState.errors, methods.trigger);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isDirty }
  } = methods;

  useEffect(() => {
    onDirtyChange(isDirty);
  }, [isDirty, onDirtyChange]);

  const submitReceipt = async (draft: ReceiptFormDraft) => {
    onPendingChange(true);

    try {
      await onConfirm(draft);
    } catch (error) {
      presentSubmitError(error, {
        setError,
        fieldOf: receiptFieldOf,
        t: tErrors,
        fallbackMessage: t('failed')
      });
    } finally {
      onPendingChange(false);
    }
  };

  return (
    <FormProvider {...methods}>
      <form
        id={formId}
        noValidate
        className="grid gap-4 sm:grid-cols-2"
        onSubmit={handleSubmit(submitReceipt)}
      >
        <MoneyField
          name="amount"
          label={t('amount')}
          currency={income.currency}
        />

        <DayField name="receivedOn" label={t('receivedOn')} max={today} />

        <FormField
          isOptional
          label={t('notes')}
          error={errors.notes?.message}
          className="sm:col-span-2"
        >
          {(fieldControl) => (
            <textarea
              {...fieldControl}
              rows={2}
              placeholder={t('notesPlaceholder')}
              maxLength={FINANCE_LIMITS.NotesMaxLength}
              className={TEXTAREA_CLASS}
              {...register('notes')}
            />
          )}
        </FormField>

        <div className="sm:col-span-2">
          <FormRootError />
        </div>
      </form>
    </FormProvider>
  );
};

export const IncomeReceiptDialog: FC<{
  income: IncomeEntry;
  onCancel: VoidFunction;
  onConfirm: (payload: ReceiptFormDraft) => Promise<unknown>;
  onVoidReceipt: (receiptId: string) => Promise<unknown>;
}> = ({ income, onCancel, onConfirm, onVoidReceipt }) => {
  const t = useTranslations('finances.income.receiveDialog');
  const tActions = useTranslations('common.actions');
  const { formatCalendarDay, formatMoney } = useFormat();
  const today = useReferenceDay();
  const formId = useId();
  const [isSaving, setIsSaving] = useState(false);
  const [isFormDirty, setIsFormDirty] = useState(false);
  const [confirmVoidReceipt, setConfirmVoidReceipt] =
    useState<IncomeReceipt | null>(null);

  const canRecord = income.status === 'EXPECTED' || income.status === 'OVERDUE';
  const activeReceipts = (income.receipts ?? []).filter(
    (receipt) => receipt.voidedAt === null
  );
  const isBusy = isSaving;

  return (
    <>
      <Dialog open onOpenChange={() => !isBusy && onCancel()}>
        <DialogContent hasUnsavedChanges={isFormDirty}>
          <DialogHeader>
            <DialogTitle className="wrap-anywhere">
              {t(canRecord ? 'title' : 'viewTitle', {
                name: income.description
              })}
            </DialogTitle>

            <DialogDescription>
              {t(canRecord ? 'description' : 'viewDescription')}
            </DialogDescription>
          </DialogHeader>

          <DialogBody>
            <dl className="grid grid-cols-2 gap-3 rounded-lg border bg-muted/30 p-3 text-sm sm:grid-cols-3">
              <Metric
                label={t('expected')}
                className="col-span-2 sm:col-span-1"
              >
                <Money value={income.amount} currency={income.currency} />
              </Metric>

              <Metric label={t('received')}>
                <Money
                  value={income.receivedAmount}
                  currency={income.currency}
                />
              </Metric>

              <Metric label={t('outstanding')}>
                <Money
                  value={income.outstandingAmount}
                  currency={income.currency}
                />
              </Metric>
            </dl>

            {canRecord && (
              <ReceiptRecordForm
                key={`${income.id}:${income.outstandingAmount}`}
                formId={formId}
                income={income}
                today={today}
                onConfirm={onConfirm}
                onPendingChange={setIsSaving}
                onDirtyChange={setIsFormDirty}
              />
            )}

            {(activeReceipts.length > 0 || !canRecord) && (
              <div className="space-y-2 border-t pt-3">
                <h3 className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                  {t('receiptsTitle')}
                </h3>

                <IncomeReceiptList
                  currency={income.currency}
                  receipts={activeReceipts}
                  voidingId={null}
                  onVoid={(receiptId) => {
                    const target = activeReceipts.find(
                      (receipt) => receipt.id === receiptId
                    );

                    if (target !== undefined) setConfirmVoidReceipt(target);
                  }}
                />
              </div>
            )}
          </DialogBody>

          <DialogFooter>
            <Button variant="outline" disabled={isBusy} onClick={onCancel}>
              {tActions(canRecord ? 'cancel' : 'close')}
            </Button>

            {canRecord && (
              <SubmitButton form={formId} isPending={isSaving}>
                {t('confirm')}
              </SubmitButton>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <DialogPresence>
        {confirmVoidReceipt !== null && (
          <ConfirmDeletionDialog
            key={`void-receipt-${confirmVoidReceipt.id}`}
            title={t('voidConfirmTitle')}
            description={t('voidConfirmDescription', {
              amount: formatMoney(confirmVoidReceipt.amount, income.currency),
              date:
                formatCalendarDay(confirmVoidReceipt.receivedOn) ??
                confirmVoidReceipt.receivedOn
            })}
            confirmLabel={t('voidConfirmAction')}
            cancelLabel={tActions('cancel')}
            failureMessage={t('voidFailed')}
            onCancel={() => setConfirmVoidReceipt(null)}
            onConfirm={async () => {
              await onVoidReceipt(confirmVoidReceipt.id);
              setConfirmVoidReceipt(null);
            }}
          />
        )}
      </DialogPresence>
    </>
  );
};
