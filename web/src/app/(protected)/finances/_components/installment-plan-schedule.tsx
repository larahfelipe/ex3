import type { FC, ReactNode } from 'react';
import { useFormContext, useFormState } from 'react-hook-form';

import { useTranslations } from 'use-intl';

import type { RecurrenceFrequency } from '@/app/api/v1/finances';
import { FINANCE_LIMITS } from '@/common/constants';
import { currencyFractionDigits } from '@/common/utils';
import { OptionalFields } from '@/components/form-field';
import {
  OptionalDetailButtons,
  RemoveDetailButton,
  useOptionalDetails
} from '@/components/optional-details';
import { useFormat, type Format } from '@/i18n/format';
import { srOnly } from '@/i18n/rich-text';
import type { Translator } from '@/i18n/translator';
import {
  decimalOfUnits,
  decimalPlacesOf,
  isNonzeroDecimal,
  isStorableDecimal,
  unitsOf
} from '@/lib/decimal';
import * as z from '@/lib/zod';

import { MoneyField, type ValidationTranslator } from './finance-form';
import { occurrenceDayAt } from './recurrence-fields';

type AmountMode = (typeof AMOUNT_MODES)[number];

type InstallmentSplit = Record<'first' | 'rest', bigint>;

type ScheduleTerms = Record<'currency' | 'amount' | 'firstDueDate', string> &
  Record<'amountMode', AmountMode> &
  Record<'frequency', RecurrenceFrequency> &
  Record<'installmentCount', string> &
  Partial<Record<'principalAmount', string>>;

type SummaryTranslator = Translator<'installments.summary'>;

export type FormDialogProps<Payload> = Record<'onCancel', VoidFunction> &
  Record<'onSubmit', (payload: Payload) => Promise<unknown>>;

export const AMOUNT_MODES = ['total', 'installment'] as const;

const LAST_SHARED_DAY_OF_MONTH = 28;

export const COUNT_MAX_LENGTH = String(
  FINANCE_LIMITS.InstallmentMaxCount
).length;

export const installmentCountFieldFor = (t: ValidationTranslator) =>
  z
    .string()
    .trim()
    .min(1, t('installments.countRequired'))
    .pipe(
      z.coerce
        .number<string>(t('installments.countRequired'))
        .int(t('installments.countWhole'))
        .min(1, t('installments.countMin'))
        .max(
          FINANCE_LIMITS.InstallmentMaxCount,
          t('installments.countMax', {
            max: FINANCE_LIMITS.InstallmentMaxCount
          })
        )
    );

export const InstallmentCountHint: FC<
  Record<'frequency', RecurrenceFrequency>
> = ({ frequency }) => {
  const t = useTranslations('installments.form');
  const tFinances = useTranslations('finances');

  return t('countHint', {
    max: FINANCE_LIMITS.InstallmentMaxCount,
    period: tFinances(`perPeriod.${frequency}`)
  });
};

export const installmentCountOf = (value: string | number) => {
  const count = Number(value);

  return Number.isInteger(count) &&
    count >= 1 &&
    count <= FINANCE_LIMITS.InstallmentMaxCount
    ? count
    : null;
};

export const minorUnitsOf = (amount: string, currency: string) => {
  const places = currencyFractionDigits(currency);

  return isStorableDecimal(amount) && decimalPlacesOf(amount) <= places
    ? unitsOf(amount, places)
    : null;
};

export const splitOf = (
  total: bigint,
  count: number
): InstallmentSplit | null => {
  const rest = total / BigInt(count);

  return rest === 0n
    ? null
    : { first: rest + (total - rest * BigInt(count)), rest };
};

export const moneyOfUnits = (
  units: bigint,
  currency: string,
  { formatMoney }: Format
) =>
  formatMoney(
    decimalOfUnits(units, currencyFractionDigits(currency)),
    currency
  );

export const tooSmallToSplitMessage = (
  count: number,
  currency: string,
  t: ValidationTranslator,
  format: Format
) =>
  t('installments.tooSmallToSplit', {
    count,
    amount: moneyOfUnits(1n, currency, format)
  });

const shorterPeriodNoteOf = (
  frequency: RecurrenceFrequency,
  firstDueDate: string
) => {
  if (
    frequency === 'MONTHLY' &&
    Number(firstDueDate.slice(-2)) > LAST_SHARED_DAY_OF_MONTH
  )
    return 'lastDayOfMonth' as const;
  if (frequency === 'YEARLY' && firstDueDate.endsWith('-02-29'))
    return 'february28' as const;

  return null;
};

const dueSpanOf = (
  firstDueDate: string,
  count: number,
  frequency: RecurrenceFrequency,
  t: SummaryTranslator,
  { formatCalendarDay }: Format
) => {
  const first = formatCalendarDay(firstDueDate);
  const lastDueDate = occurrenceDayAt(frequency, firstDueDate, count - 1);
  const last = lastDueDate === null ? null : formatCalendarDay(lastDueDate);

  if (first === null || last === null) return null;

  return count === 1
    ? { label: t('dueOn'), value: first }
    : { label: t('dueSpan'), value: t('dueSpanValue', { first, last }) };
};

const PERCENT_SCALE = 6;

export const cashPriceDifferenceOf = (
  total: bigint,
  principal: bigint,
  currency: string,
  t: SummaryTranslator,
  format: Format
) => {
  if (total === principal) return null;

  const difference = total > principal ? total - principal : principal - total;
  const share = decimalOfUnits(
    (difference * 10n ** BigInt(PERCENT_SCALE)) / principal,
    PERCENT_SCALE
  );

  return t('difference', {
    amount: moneyOfUnits(difference, currency, format),
    direction: total > principal ? 'more' : 'less',
    percent: format.formatPercent(share)
  });
};

const scheduleOf = (
  {
    currency,
    amountMode,
    amount,
    installmentCount,
    frequency,
    firstDueDate,
    principalAmount
  }: ScheduleTerms,
  t: SummaryTranslator,
  format: Format
) => {
  const count = installmentCountOf(installmentCount);
  const units = minorUnitsOf(amount, currency);

  if (count === null || units === null || units === 0n) return null;

  const split =
    amountMode === 'total'
      ? splitOf(units, count)
      : { first: units, rest: units };

  if (split === null) return null;

  const principal =
    principalAmount === undefined || !isNonzeroDecimal(principalAmount)
      ? null
      : minorUnitsOf(principalAmount, currency);

  return {
    count,
    split,
    total: amountMode === 'total' ? units : units * BigInt(count),
    principal,
    dueSpan: dueSpanOf(firstDueDate, count, frequency, t, format),
    note: shorterPeriodNoteOf(frequency, firstDueDate)
  };
};

const SummaryFigure: FC<Record<'label' | 'value', string>> = ({
  label,
  value
}) => (
  <div className="min-w-0 space-y-0.5">
    <dt className="text-xs text-muted-foreground">{label}</dt>

    <dd className="font-medium tabular-nums">{value}</dd>
  </div>
);

export const ScheduleSummary: FC<Record<'terms', ScheduleTerms>> = ({
  terms
}) => {
  const t = useTranslations('installments.summary');
  const tFinances = useTranslations('finances');
  const format = useFormat();
  const schedule = scheduleOf(terms, t, format);
  const { currency, frequency } = terms;

  return (
    <section
      aria-label={t('label')}
      aria-live="polite"
      className="rounded-lg border bg-muted/40 p-4 text-sm"
    >
      {schedule === null ? (
        <p className="text-muted-foreground">{t('empty')}</p>
      ) : (
        <div className="space-y-3">
          <div className="space-y-0.5">
            <p className="text-lg font-semibold tabular-nums">
              {schedule.count > 1
                ? t.rich('installmentsPerPeriod', {
                    count: schedule.count,
                    amount: moneyOfUnits(schedule.split.rest, currency, format),
                    period: tFinances(`perPeriod.${frequency}`),
                    muted: (chunks) => (
                      <span className="text-sm font-normal text-muted-foreground">
                        {chunks}
                      </span>
                    )
                  })
                : t('installments', {
                    count: schedule.count,
                    amount: moneyOfUnits(schedule.split.rest, currency, format)
                  })}
            </p>

            {schedule.split.first !== schedule.split.rest && (
              <p className="text-muted-foreground tabular-nums">
                {t('firstDiffers', {
                  amount: moneyOfUnits(schedule.split.first, currency, format)
                })}
              </p>
            )}
          </div>

          <dl className="grid grid-cols-[repeat(auto-fit,minmax(9rem,1fr))] gap-x-4 gap-y-3">
            <SummaryFigure
              label={t('total')}
              value={moneyOfUnits(schedule.total, currency, format)}
            />

            {schedule.dueSpan !== null && (
              <SummaryFigure {...schedule.dueSpan} />
            )}

            {schedule.principal !== null && (
              <SummaryFigure
                label={t('comparedWithCashPrice')}
                value={
                  cashPriceDifferenceOf(
                    schedule.total,
                    schedule.principal,
                    currency,
                    t,
                    format
                  ) ?? t('noDifference')
                }
              />
            )}
          </dl>

          {schedule.note !== null && (
            <p className="text-xs text-muted-foreground">
              {t(`notes.${schedule.note}`)}
            </p>
          )}
        </div>
      )}
    </section>
  );
};

type CashPriceInput = Record<'principalAmount', string>;

const CASH_PRICE = ['principalAmount'] as const;

export const CashPriceDetail: FC<
  Record<'currency', string> & Record<'hint', ReactNode>
> = ({ currency, hint }) => {
  const t = useTranslations('installments.form');
  const { control, getValues, setFocus, setValue } =
    useFormContext<CashPriceInput>();
  const { errors } = useFormState({ control, name: 'principalAmount' });
  const details = useOptionalDetails({
    details: CASH_PRICE,
    initiallyShown: () =>
      getValues('principalAmount') === '' ? [] : CASH_PRICE,
    required: errors.principalAmount === undefined ? [] : CASH_PRICE,
    focus: setFocus,
    clear: (detail) =>
      setValue(detail, '', { shouldDirty: true, shouldValidate: true })
  });

  return details.isShown('principalAmount') ? (
    <OptionalFields>
      <MoneyField
        isOptional
        name="principalAmount"
        label={t('cashPrice')}
        currency={currency}
        hint={hint}
        action={
          <RemoveDetailButton onClick={() => details.remove('principalAmount')}>
            {t.rich('removeCashPrice', { hidden: srOnly })}
          </RemoveDetailButton>
        }
      />
    </OptionalFields>
  ) : (
    <OptionalDetailButtons
      label={t('optionalDetails')}
      details={details.hidden}
      labelOf={() => t.rich('addCashPrice', { hidden: srOnly })}
      onShow={details.show}
      buttonRefOf={details.addButtonRef}
    />
  );
};
