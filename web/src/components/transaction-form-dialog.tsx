import {
  useEffect,
  useId,
  useMemo,
  useState,
  type FC,
  type ReactNode
} from 'react';
import {
  useController,
  useForm,
  useWatch,
  type Control
} from 'react-hook-form';

import { zodResolver } from '@hookform/resolvers/zod';
import { Minus, Plus } from 'lucide-react';
import { useTranslations } from 'use-intl';
import { z } from 'zod';

import type { InstrumentType, PositionDetail } from '@/app/api/v1/portfolio';
import type { Portfolio } from '@/app/api/v1/portfolios';
import type {
  ListedTransaction,
  TransactionType
} from '@/app/api/v1/transactions';
import { TRANSACTION_TYPES, UNIT_PRICE_DECIMALS } from '@/common/constants';
import { currencyFractionDigits } from '@/common/utils';
import { LoadingState } from '@/components/data-state';
import { DatePicker } from '@/components/date-picker';
import { UnavailableValue } from '@/components/financial';
import {
  ChoiceField,
  FormField,
  OptionalFields
} from '@/components/form-field';
import { CurrencyAmountInput } from '@/components/money-input';
import { NumberInput } from '@/components/number-input';
import {
  OptionalDetailButtons,
  RemoveDetailButton,
  useOptionalDetails
} from '@/components/optional-details';
import { SubmitButton } from '@/components/submit-button';
import {
  Button,
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
  SegmentedControl,
  SegmentedControlItem,
  TEXTAREA_CLASS
} from '@/components/ui';
import { usePosition } from '@/hooks/use-portfolio';
import { useRevalidateOnLocaleChange } from '@/hooks/use-revalidate-on-locale-change';
import { useFormat, type Format } from '@/i18n/format';
import { srOnly } from '@/i18n/rich-text';
import type { Translator } from '@/i18n/translator';
import {
  decimalLimitsIssueOf,
  pastedAmountIssueOf,
  typedAmountIssueOf
} from '@/lib/amount-issues';
import {
  calendarDayOf,
  currentInstant,
  instantOfCalendarDay
} from '@/lib/dates';
import {
  isNonzeroDecimal,
  isStorableDecimal,
  roundDecimal,
  shiftByWholeUnits
} from '@/lib/decimal';
import { presentSubmitError } from '@/lib/submit-error';
import {
  isCostOf,
  isReverseSplitFactor,
  transactionEffectOf
} from '@/lib/transaction-effect';
import type { Maybe } from '@/types';

export type TransactionFormTarget =
  | { kind: 'create'; symbol: string; currency: string }
  | { kind: 'edit'; transaction: ListedTransaction };

export type TransactionDraft = z.output<
  ReturnType<typeof transactionFormSchemaFor>
>;

type TransactionFormDialogProps = {
  portfolio: Portfolio;
  target: TransactionFormTarget;
  onCancel: VoidFunction;
  onSubmit: (draft: TransactionDraft) => Promise<unknown>;
};

type TransactionFormProps = Pick<
  TransactionFormDialogProps,
  'target' | 'onCancel' | 'onSubmit'
> &
  Record<'formId' | 'currency', string> &
  Record<'position', Maybe<PositionDetail>> &
  Record<'onDirtyChange', (isDirty: boolean) => void>;

type TransactionFormInput = z.input<
  ReturnType<typeof transactionFormSchemaFor>
>;

type TransactionFormField = keyof TransactionFormInput;

type AmountField = Extract<
  TransactionFormField,
  'unitPrice' | 'fractionProceeds' | 'fees' | 'taxes'
>;

type TransactionDetail = (typeof TRANSACTION_DETAILS)[number];

type AmountFieldProps = Record<'name', AmountField> &
  Record<'label' | 'currency', string> &
  Record<'decimals', number> &
  Partial<Record<'isOptional', boolean>> &
  Partial<Record<'hint' | 'className', string>> &
  Partial<Record<'action', ReactNode>> &
  Record<'control', Control<TransactionFormInput, unknown, TransactionDraft>>;

const BROKER_MAX_LENGTH = 60;
const NOTES_MAX_LENGTH = 500;

const QUANTITY_STEP = 1;

const INITIAL_QUANTITY = '1';

const PAIRED_FIELD_CLASS =
  '[&>:first-child]:flex [&>:first-child]:min-h-6 [&>:first-child]:items-center';

const TRANSACTION_DETAILS = [
  'fees',
  'taxes',
  'broker',
  'notes'
] as const satisfies ReadonlyArray<TransactionFormField>;

const isTradedAtMarket = (type: TransactionType) =>
  type === 'BUY' || type === 'SELL';

const allowsZeroUnitPrice = (type: TransactionType) =>
  type === 'BONUS' || type === 'SPLIT' || type === 'TRANSFER_OUT';

const isQuantityOfHeldUnits = (type: TransactionType) =>
  type !== 'BUY' &&
  type !== 'BONUS' &&
  type !== 'SPLIT' &&
  type !== 'TRANSFER_IN';

const hasWithheldTax = (type: TransactionType) => type === 'JCP';

const quantityFieldFor = (t: Translator<'validation'>, format: Format) =>
  z
    .string()
    .trim()
    .min(1, t('quantity.required'))
    .transform((text, ctx) => {
      const reading = format.readDecimal(text);

      if (reading.outcome !== 'read') {
        ctx.addIssue({
          code: 'custom',
          message: typedAmountIssueOf(reading, t, format)
        });

        return z.NEVER;
      }

      if (!isNonzeroDecimal(reading.value)) {
        ctx.addIssue({
          code: 'custom',
          message: t('quantity.notPositive')
        });

        return z.NEVER;
      }

      return reading.value;
    });

const chargeFieldFor = (t: Translator<'validation'>) =>
  z
    .string()
    .transform((value) => (value === '' ? '0' : value))
    .refine(isStorableDecimal, decimalLimitsIssueOf(t));

const optionalTextFieldFor = (t: Translator<'validation'>, max: number) =>
  z
    .string()
    .trim()
    .max(max, t('text.tooLong', { max }))
    .transform((value) => (value === '' ? null : value));

const unitPriceIssueOf = (
  type: TransactionType,
  unitPrice: string,
  t: Translator<'validation'>
) => {
  if (unitPrice === '') return t('amount.required');
  if (!isStorableDecimal(unitPrice)) return decimalLimitsIssueOf(t);
  if (!allowsZeroUnitPrice(type) && !isNonzeroDecimal(unitPrice))
    return t('amount.notPositive');

  return null;
};

const unitPriceDecimalsOf = (
  instrumentType: Maybe<InstrumentType>,
  currency: string
) =>
  Math.max(
    currencyFractionDigits(currency),
    (instrumentType && UNIT_PRICE_DECIMALS[instrumentType]) ?? 0
  );

const marketUnitPriceOf = (
  position: Maybe<PositionDetail>,
  currency: string,
  decimals: number
) => {
  const marketPrice =
    position?.baseCurrency === currency ? position.marketPrice : undefined;

  if (marketPrice === undefined || !isNonzeroDecimal(marketPrice)) return null;

  const rounded = roundDecimal(marketPrice, decimals);

  return isNonzeroDecimal(rounded) ? rounded : marketPrice;
};

const marketPriceHintOf = (
  quote: PositionDetail['quote'],
  t: Translator<'transactions.form'>,
  { formatQuoteTime }: Format
) =>
  quote === undefined
    ? t('marketPrice')
    : t('marketPriceAsOf', { time: formatQuoteTime(quote.timestamp) });

const steppableQuantityOf = (quantity: string, { readDecimal }: Format) => {
  if (quantity.trim() === '') return '0';

  const reading = readDecimal(quantity);

  return reading.outcome === 'read' ? reading.value : null;
};

const transactionFormSchemaFor = (
  t: Translator<'validation'>,
  format: Format
) =>
  z
    .object({
      type: z.enum(TRANSACTION_TYPES),
      quantity: quantityFieldFor(t, format),
      unitPrice: z.string(),
      fractionProceeds: z.string(),
      fees: chargeFieldFor(t),
      taxes: chargeFieldFor(t),
      executionDay: z.string().min(1, t('day.required')),
      broker: optionalTextFieldFor(t, BROKER_MAX_LENGTH),
      notes: optionalTextFieldFor(t, NOTES_MAX_LENGTH)
    })
    .superRefine(({ type, unitPrice, fractionProceeds }, ctx) => {
      if (type === 'SPLIT') {
        if (fractionProceeds !== '' && !isStorableDecimal(fractionProceeds))
          ctx.addIssue({
            code: 'custom',
            path: ['fractionProceeds'],
            message: decimalLimitsIssueOf(t)
          });

        return;
      }

      const message = unitPriceIssueOf(type, unitPrice, t);

      if (message !== null)
        ctx.addIssue({ code: 'custom', path: ['unitPrice'], message });
    })
    .transform(({ executionDay, fractionProceeds, ...entry }, ctx) => {
      const executedAt = instantOfCalendarDay(executionDay);

      if (executedAt === null) {
        ctx.addIssue({
          code: 'custom',
          path: ['executionDay'],
          message: t('day.invalid')
        });

        return z.NEVER;
      }

      if (entry.type === 'SPLIT') {
        const hasProceeds =
          isReverseSplitFactor(entry.quantity) &&
          fractionProceeds !== '' &&
          isNonzeroDecimal(fractionProceeds);

        return {
          ...entry,
          unitPrice: '0',
          ...(hasProceeds ? { fractionProceeds } : {}),
          executedAt
        };
      }

      return { ...entry, executedAt };
    });

const TRANSACTION_FORM_FIELDS = [
  'type',
  'quantity',
  'unitPrice',
  'fractionProceeds',
  'fees',
  'taxes',
  'executionDay',
  'broker',
  'notes'
] as const satisfies ReadonlyArray<TransactionFormField>;

const EMPTY_TRANSACTION_FORM: TransactionFormInput = {
  type: 'BUY',
  quantity: '',
  unitPrice: '',
  fractionProceeds: '',
  fees: '',
  taxes: '',
  executionDay: '',
  broker: '',
  notes: ''
};

const isTransactionFormField = (path: string): path is TransactionFormField =>
  TRANSACTION_FORM_FIELDS.some((field) => field === path);

const formFieldOf = (path: string) => {
  if (path === 'executedAt') return 'executionDay';

  return isTransactionFormField(path) ? path : undefined;
};

const toTransactionFormValues = (
  {
    type,
    quantity,
    unitPrice,
    fees,
    taxes,
    executedAt,
    broker,
    notes
  }: ListedTransaction,
  { decimalInputTextOf }: Format
): TransactionFormInput => {
  const isReverseSplit = type === 'SPLIT' && isReverseSplitFactor(quantity);

  return {
    type,
    quantity: decimalInputTextOf(quantity),
    unitPrice: isReverseSplit ? '0' : unitPrice,
    fractionProceeds:
      isReverseSplit && isNonzeroDecimal(unitPrice) ? unitPrice : '',
    fees: isNonzeroDecimal(fees) ? fees : '',
    taxes: isNonzeroDecimal(taxes) ? taxes : '',
    executionDay: calendarDayOf(executedAt),
    broker: broker ?? '',
    notes: notes ?? ''
  };
};

const shownDetailsOf = (
  target: TransactionFormTarget
): ReadonlySet<TransactionDetail> => {
  if (target.kind === 'create') return new Set();

  const { type, fees, taxes, broker, notes } = target.transaction;

  const hasDetail: Record<TransactionDetail, boolean> = {
    fees: isNonzeroDecimal(fees),
    taxes: isNonzeroDecimal(taxes) || hasWithheldTax(type),
    broker: broker !== null,
    notes: notes !== null
  };

  return new Set(TRANSACTION_DETAILS.filter((detail) => hasDetail[detail]));
};

const AmountField: FC<AmountFieldProps> = ({
  name,
  label,
  currency,
  decimals,
  isOptional = false,
  hint,
  className,
  action,
  control: formControl
}) => {
  const tForm = useTranslations('common.form');
  const tValidation = useTranslations('validation');
  const format = useFormat();
  const {
    field: { ref, value, onChange, onBlur },
    fieldState: { error }
  } = useController({ name, control: formControl });

  const { setError } = formControl;

  return (
    <FormField
      isOptional={isOptional}
      label={tForm.rich('labelInCurrency', {
        label,
        currency,
        hidden: srOnly
      })}
      hint={hint}
      error={error?.message}
      action={action}
      className={className}
    >
      {(control) => (
        <CurrencyAmountInput
          {...control}
          ref={ref}
          name={name}
          value={value}
          currency={currency}
          decimals={decimals}
          onValueChange={onChange}
          onBlur={onBlur}
          onRejectedPaste={(reading) =>
            setError(name, {
              message: pastedAmountIssueOf(reading, tValidation, format)
            })
          }
        />
      )}
    </FormField>
  );
};

const TransactionForm: FC<TransactionFormProps> = ({
  formId,
  target,
  currency,
  position,
  onCancel,
  onSubmit,
  onDirtyChange
}) => {
  const t = useTranslations('transactions');
  const tForm = useTranslations('transactions.form');
  const tValidation = useTranslations('validation');
  const tErrors = useTranslations('errors');
  const tActions = useTranslations('common.actions');
  const format = useFormat();
  const { decimalInputTextOf, formatMoney, formatPrice, formatQuantity } =
    format;
  const transactionFormSchema = useMemo(
    () => transactionFormSchemaFor(tValidation, format),
    [tValidation, format]
  );
  const openedAt = currentInstant();

  const unitPriceDecimals = unitPriceDecimalsOf(position?.type, currency);

  const marketUnitPrice =
    target.kind === 'create'
      ? marketUnitPriceOf(position, currency, unitPriceDecimals)
      : null;

  const defaultValues =
    target.kind === 'create'
      ? {
          ...EMPTY_TRANSACTION_FORM,
          quantity: INITIAL_QUANTITY,
          unitPrice:
            marketUnitPrice ?? (position?.fixedIncome !== undefined ? '1' : ''),
          executionDay: calendarDayOf(openedAt)
        }
      : toTransactionFormValues(target.transaction, format);

  const {
    control: formControl,
    register,
    handleSubmit,
    getValues,
    setValue,
    setError,
    setFocus,
    trigger,
    formState: { errors, dirtyFields, isDirty, isSubmitting }
  } = useForm<TransactionFormInput, unknown, TransactionDraft>({
    mode: 'onChange',
    resolver: zodResolver(transactionFormSchema),
    defaultValues
  });

  useRevalidateOnLocaleChange(errors, trigger);

  const details = useOptionalDetails({
    details: TRANSACTION_DETAILS,
    initiallyShown: () => shownDetailsOf(target),
    focus: setFocus,
    clear: (detail) =>
      setValue(detail, '', { shouldDirty: true, shouldValidate: true })
  });

  useEffect(() => {
    onDirtyChange(isDirty);
  }, [isDirty, onDirtyChange]);

  const selectedType = useWatch({ control: formControl, name: 'type' });
  const unitPrice = useWatch({ control: formControl, name: 'unitPrice' });
  const fractionProceeds = useWatch({
    control: formControl,
    name: 'fractionProceeds'
  });
  const quantity = useWatch({ control: formControl, name: 'quantity' });
  const fees = useWatch({ control: formControl, name: 'fees' });
  const taxes = useWatch({ control: formControl, name: 'taxes' });

  const { field: executionDayField } = useController({
    name: 'executionDay',
    control: formControl
  });

  const { field: quantityInput } = useController({
    name: 'quantity',
    control: formControl
  });

  const amountDecimals = currencyFractionDigits(currency);

  const heldQuantity =
    target.kind === 'create' &&
    position !== undefined &&
    position !== null &&
    isNonzeroDecimal(position.quantity)
      ? position.quantity
      : null;

  const unitPriceHint =
    marketUnitPrice !== null &&
    unitPrice === marketUnitPrice &&
    isTradedAtMarket(selectedType)
      ? marketPriceHintOf(position?.quote, tForm, format)
      : undefined;

  const baseQuantity = steppableQuantityOf(quantity, format);

  const shiftedQuantityOf = (count: number) =>
    baseQuantity === null ? null : shiftByWholeUnits(baseQuantity, count);

  const decreasedQuantity = shiftedQuantityOf(-QUANTITY_STEP);
  const increasedQuantity = shiftedQuantityOf(QUANTITY_STEP);

  const quantityReading = format.readDecimal(quantity);
  const isReverseSplit =
    selectedType === 'SPLIT' &&
    quantityReading.outcome === 'read' &&
    isReverseSplitFactor(quantityReading.value);
  const effect = transactionEffectOf(selectedType, {
    quantity: quantityReading.outcome === 'read' ? quantityReading.value : '',
    unitPrice,
    fractionProceeds,
    fees,
    taxes
  });

  const followSelectedType = () => {
    const type = getValues('type');
    const currentUnitPrice = getValues('unitPrice');

    if (hasWithheldTax(type)) details.reveal('taxes');

    if (type !== 'SPLIT' && getValues('fractionProceeds') !== '')
      setValue('fractionProceeds', '', { shouldValidate: true });

    if (type === 'SPLIT' || type === 'TRANSFER_OUT') {
      if (currentUnitPrice !== '0')
        setValue('unitPrice', '0', { shouldValidate: true });

      return;
    }

    if (
      marketUnitPrice === null ||
      (currentUnitPrice !== '' &&
        currentUnitPrice !== '0' &&
        currentUnitPrice !== marketUnitPrice)
    )
      return;

    const nextUnitPrice = isTradedAtMarket(type) ? marketUnitPrice : '';

    if (nextUnitPrice !== currentUnitPrice)
      setValue('unitPrice', nextUnitPrice, {
        shouldValidate: nextUnitPrice !== ''
      });
  };

  const stepQuantityTo = (nextQuantity: string | null) => {
    if (nextQuantity === null) return;

    setValue('quantity', decimalInputTextOf(nextQuantity), {
      shouldDirty: true,
      shouldTouch: true,
      shouldValidate: true
    });
  };

  const removeDetailButton = (detail: TransactionDetail) => (
    <RemoveDetailButton onClick={() => details.remove(detail)}>
      {tForm.rich(`removeDetail.${detail}`, {
        hidden: (chunks) => <span className="sr-only">{chunks}</span>
      })}
    </RemoveDetailButton>
  );

  const submitDraft = async (draft: TransactionDraft) => {
    const isOriginalExecutionDay =
      target.kind === 'edit' && dirtyFields.executionDay !== true;

    try {
      await onSubmit({
        ...draft,
        executedAt: isOriginalExecutionDay
          ? target.transaction.executedAt
          : draft.executedAt
      });
    } catch (error) {
      presentSubmitError(error, {
        setError,
        fieldOf: formFieldOf,
        t: tErrors,
        fallbackMessage: tForm('failed')
      });
    }
  };

  return (
    <>
      <DialogBody>
        <form id={formId} noValidate onSubmit={handleSubmit(submitDraft)}>
          <div className="grid gap-4 sm:grid-cols-2">
            <ChoiceField
              legend={t('fields.type')}
              hint={tForm(`typeHints.${selectedType}`)}
              error={errors.type?.message}
              className="sm:col-span-2"
            >
              <SegmentedControl className="grid min-h-(--field-height) auto-rows-[minmax(2.5rem,auto)] grid-cols-2 sm:flex sm:w-fit sm:flex-wrap">
                {TRANSACTION_TYPES.map((type) => (
                  <SegmentedControlItem
                    key={type}
                    value={type}
                    className="[&>span]:px-2 [&>span]:text-xs [&>span]:leading-tight sm:[&>span]:px-3 sm:[&>span]:text-sm"
                    {...register('type', { onChange: followSelectedType })}
                  >
                    {t(`types.${type}`)}
                  </SegmentedControlItem>
                ))}
              </SegmentedControl>
            </ChoiceField>

            <FormField
              label={t('fields.date')}
              error={errors.executionDay?.message}
              className="sm:col-span-2"
            >
              {(control) => (
                <DatePicker
                  id={control.id}
                  ref={executionDayField.ref}
                  name={executionDayField.name}
                  value={executionDayField.value}
                  aria-invalid={control['aria-invalid']}
                  aria-describedby={control['aria-describedby']}
                  onValueChange={executionDayField.onChange}
                  onBlur={executionDayField.onBlur}
                />
              )}
            </FormField>

            <FormField
              label={
                selectedType === 'SPLIT'
                  ? t('fields.splitFactor')
                  : t('fields.quantity')
              }
              hint={
                selectedType === 'SPLIT' ? tForm('splitFactorHint') : undefined
              }
              error={errors.quantity?.message}
              className={
                selectedType === 'SPLIT' && !isReverseSplit
                  ? 'sm:col-span-2'
                  : PAIRED_FIELD_CLASS
              }
              action={
                heldQuantity !== null && isQuantityOfHeldUnits(selectedType) ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="xxs"
                    className="text-muted-foreground"
                    onClick={() => {
                      stepQuantityTo(heldQuantity);
                      setFocus('quantity');
                    }}
                  >
                    {tForm('useHeld', {
                      quantity: formatQuantity(heldQuantity)
                    })}
                  </Button>
                ) : undefined
              }
            >
              {(control) => (
                <div className="flex gap-2">
                  <div className="min-w-0 flex-1">
                    <NumberInput
                      {...control}
                      allowsDecimals
                      ref={quantityInput.ref}
                      className="tabular-nums"
                      name={quantityInput.name}
                      value={quantityInput.value}
                      onChange={({ target }) =>
                        quantityInput.onChange(target.value)
                      }
                      onBlur={quantityInput.onBlur}
                    />
                  </div>

                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    aria-label={tForm('decrease', { step: QUANTITY_STEP })}
                    aria-controls={control.id}
                    aria-disabled={decreasedQuantity === null}
                    className="size-(--field-height) shrink-0"
                    onClick={() => stepQuantityTo(decreasedQuantity)}
                  >
                    <Minus size={16} aria-hidden="true" />
                  </Button>

                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    aria-label={tForm('increase', { step: QUANTITY_STEP })}
                    aria-controls={control.id}
                    aria-disabled={increasedQuantity === null}
                    className="size-(--field-height) shrink-0"
                    onClick={() => stepQuantityTo(increasedQuantity)}
                  >
                    <Plus size={16} aria-hidden="true" />
                  </Button>
                </div>
              )}
            </FormField>

            {selectedType !== 'SPLIT' && (
              <AmountField
                name="unitPrice"
                label={t(`unitPrice.${selectedType}`)}
                currency={currency}
                decimals={unitPriceDecimals}
                hint={unitPriceHint}
                className={PAIRED_FIELD_CLASS}
                control={formControl}
              />
            )}

            {isReverseSplit && (
              <AmountField
                isOptional
                name="fractionProceeds"
                label={t('fields.fractionProceeds')}
                currency={currency}
                decimals={amountDecimals}
                hint={tForm('fractionProceedsHint')}
                className={PAIRED_FIELD_CLASS}
                control={formControl}
              />
            )}

            <div className="grid gap-1 rounded-lg border bg-muted/30 px-4 py-3 sm:col-span-2">
              <p className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <span className="text-sm text-muted-foreground">
                  {isReverseSplit && effect !== null
                    ? tForm('reverseSplitEffect')
                    : tForm(`effect.${selectedType}`)}
                </span>

                <span className="text-lg font-semibold tracking-tight tabular-nums">
                  {effect === null ? (
                    <UnavailableValue />
                  ) : (
                    formatMoney(effect.net, currency)
                  )}
                </span>
              </p>

              <p className="text-xs text-muted-foreground tabular-nums">
                {selectedType === 'SPLIT'
                  ? effect !== null
                    ? tForm('reverseSplitProceedsDetail')
                    : quantityReading.outcome === 'read'
                      ? tForm('splitEffectDetail', {
                          factor: formatQuantity(quantityReading.value)
                        })
                      : tForm('effectPending')
                  : effect === null
                    ? tForm('effectPending')
                    : tForm(
                        !isNonzeroDecimal(effect.charges)
                          ? 'effectOf.units'
                          : isCostOf(selectedType)
                            ? 'effectOf.unitsPlusCharges'
                            : 'effectOf.unitsLessCharges',
                        {
                          quantity: formatQuantity(effect.quantity),
                          unitPrice: formatPrice(effect.unitPrice, currency),
                          charges: formatMoney(effect.charges, currency)
                        }
                      )}
              </p>
            </div>

            <OptionalFields>
              {details.isShown('fees') && (
                <AmountField
                  isOptional
                  name="fees"
                  label={t('fields.fees')}
                  currency={currency}
                  decimals={amountDecimals}
                  action={removeDetailButton('fees')}
                  control={formControl}
                />
              )}

              {details.isShown('taxes') && (
                <AmountField
                  isOptional
                  name="taxes"
                  label={t('fields.taxes')}
                  currency={currency}
                  decimals={amountDecimals}
                  action={removeDetailButton('taxes')}
                  control={formControl}
                />
              )}

              {details.isShown('broker') && (
                <FormField
                  isOptional
                  label={t('fields.broker')}
                  error={errors.broker?.message}
                  action={removeDetailButton('broker')}
                >
                  {(control) => (
                    <Input
                      {...control}
                      type="text"
                      maxLength={BROKER_MAX_LENGTH}
                      {...register('broker')}
                    />
                  )}
                </FormField>
              )}

              {details.isShown('notes') && (
                <FormField
                  isOptional
                  label={t('fields.notes')}
                  error={errors.notes?.message}
                  action={removeDetailButton('notes')}
                  className="sm:col-span-2"
                >
                  {(control) => (
                    <textarea
                      {...control}
                      rows={3}
                      maxLength={NOTES_MAX_LENGTH}
                      className={TEXTAREA_CLASS}
                      {...register('notes')}
                    />
                  )}
                </FormField>
              )}
            </OptionalFields>

            <OptionalDetailButtons
              label={tForm('optionalDetails')}
              details={details.hidden}
              labelOf={(detail) =>
                tForm.rich(`addDetail.${detail}`, {
                  hidden: (chunks) => <span className="sr-only">{chunks}</span>
                })
              }
              onShow={details.show}
              buttonRefOf={details.addButtonRef}
              className="sm:col-span-2"
            />

            {errors.root?.server?.message !== undefined && (
              <p role="alert" className="text-sm text-negative sm:col-span-2">
                {errors.root.server.message}
              </p>
            )}
          </div>
        </form>
      </DialogBody>

      <DialogFooter>
        <Button variant="outline" disabled={isSubmitting} onClick={onCancel}>
          {tActions('cancel')}
        </Button>

        <SubmitButton form={formId} isPending={isSubmitting}>
          {target.kind === 'create'
            ? isReverseSplit
              ? tForm('reverseSplitSubmit')
              : tForm(`submit.${selectedType}`)
            : tActions('saveChanges')}
        </SubmitButton>
      </DialogFooter>
    </>
  );
};

export const TransactionFormDialog: FC<TransactionFormDialogProps> = ({
  portfolio,
  target,
  onCancel,
  onSubmit
}) => {
  const formId = useId();
  const t = useTranslations('transactions.form');
  const tActions = useTranslations('common.actions');

  const [isSaving, setIsSaving] = useState(false);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);

  const { symbol, currency } =
    target.kind === 'create' ? target : target.transaction;

  const positionQuery = usePosition(portfolio, symbol);

  const save = async (draft: TransactionDraft) => {
    setIsSaving(true);

    try {
      await onSubmit(draft);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Dialog
      open
      onOpenChange={() => {
        if (!isSaving) onCancel();
      }}
    >
      <DialogContent
        className="sm:max-w-xl"
        hasUnsavedChanges={hasUnsavedChanges}
      >
        <DialogHeader>
          <DialogTitle>
            {target.kind === 'create'
              ? t('newTitle', { symbol })
              : t('editTitle', { symbol })}
          </DialogTitle>

          <DialogDescription>
            {t('description', { currency })}
          </DialogDescription>
        </DialogHeader>

        {positionQuery.isPending ? (
          <>
            <DialogBody>
              <LoadingState label={t('loading', { symbol })} className="h-72" />
            </DialogBody>

            <DialogFooter>
              <Button variant="outline" onClick={onCancel}>
                {tActions('cancel')}
              </Button>
            </DialogFooter>
          </>
        ) : (
          <TransactionForm
            formId={formId}
            target={target}
            currency={currency}
            position={positionQuery.data}
            onCancel={onCancel}
            onSubmit={save}
            onDirtyChange={setHasUnsavedChanges}
          />
        )}
      </DialogContent>
    </Dialog>
  );
};
