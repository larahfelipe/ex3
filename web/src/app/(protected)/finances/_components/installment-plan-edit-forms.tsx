import { useId, useMemo, type FC } from 'react';
import {
  FormProvider,
  useForm,
  useFormContext,
  useWatch
} from 'react-hook-form';

import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'use-intl';

import type {
  InstallmentPlanDetail,
  RecurrenceFrequency,
  RescheduleInstallmentPlanRequestPayload,
  UpdateInstallmentPlanRequestPayload
} from '@/app/api/v1/finances';
import { currencyFractionDigits } from '@/common/utils';
import { FormField } from '@/components/form-field';
import { InfoNote } from '@/components/info-note';
import { NumberInput } from '@/components/number-input';
import { SubmitButton } from '@/components/submit-button';
import {
  Button,
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui';
import { useReferenceDay } from '@/hooks/use-finances';
import { useRevalidateOnLocaleChange } from '@/hooks/use-revalidate-on-locale-change';
import { useFormat, type Format } from '@/i18n/format';
import type { Translator } from '@/i18n/translator';
import { ownDueDateOf } from '@/lib/card-statement';
import { decimalOfUnits, isNonzeroDecimal } from '@/lib/decimal';
import { presentSubmitError } from '@/lib/submit-error';
import * as z from '@/lib/zod';

import {
  CardChoice,
  cardChoiceOf,
  chargedCardIdOf
} from './credit-card-fields';
import {
  DayField,
  DESCRIPTION_FORM_FIELDS,
  DescriptionFields,
  descriptionFormFieldsFor,
  fieldOfPath,
  FormRootError,
  MoneyField,
  MoreDetailsFields,
  optionalPositiveMoneyFieldFor,
  positiveMoneyFieldFor,
  requiredDayFieldFor,
  requireMinorUnitsOf,
  toDescriptionFormValues,
  useSubmitter,
  type ValidationTranslator
} from './finance-form';
import {
  CashPriceDetail,
  cashPriceDifferenceOf,
  COUNT_MAX_LENGTH,
  installmentCountFieldFor,
  InstallmentCountHint,
  installmentCountOf,
  minorUnitsOf,
  moneyOfUnits,
  ScheduleSummary,
  splitOf,
  tooSmallToSplitMessage,
  type FormDialogProps
} from './installment-plan-schedule';
import { occurrenceDayAt } from './recurrence-fields';

type PlanEditDraft = z.output<ReturnType<typeof planEditFieldsFor>>;

type PlanEditInput = z.input<ReturnType<typeof planEditFieldsFor>>;

type RescheduleDraft = z.output<ReturnType<typeof rescheduleFormFieldsFor>>;

type RescheduleFormInput = z.input<ReturnType<typeof rescheduleFormFieldsFor>>;

type PlanDialogProps<Payload> = FormDialogProps<Payload> &
  Record<'plan', InstallmentPlanDetail>;

const planEditFieldsFor = (t: ValidationTranslator) =>
  descriptionFormFieldsFor(t).extend({
    principalAmount: optionalPositiveMoneyFieldFor(t),
    creditCardId: z.string()
  });

export const planEditSchemaFor = (
  t: ValidationTranslator,
  currency: string
) => {
  const requirePrincipalMinorUnits = requireMinorUnitsOf(
    ['principalAmount'],
    t
  );

  return planEditFieldsFor(t).superRefine((draft, ctx) =>
    requirePrincipalMinorUnits({ ...draft, currency }, ctx)
  );
};

const planEditFieldOf = fieldOfPath([
  ...DESCRIPTION_FORM_FIELDS,
  'principalAmount',
  'creditCardId'
] as const satisfies ReadonlyArray<keyof PlanEditInput>);

export const planChangesOf = ({
  creditCardId,
  ...changes
}: PlanEditDraft): UpdateInstallmentPlanRequestPayload => ({
  ...changes,
  creditCardId: chargedCardIdOf({
    paymentMethod: changes.paymentMethod,
    creditCardId
  })
});

const rescheduleFormFieldsFor = (t: ValidationTranslator) =>
  z.object({
    remainingAmount: positiveMoneyFieldFor(t),
    remainingCount: installmentCountFieldFor(t),
    nextDueDate: requiredDayFieldFor(t)
  });

const rescheduleFieldOf = fieldOfPath([
  'remainingAmount',
  'remainingCount',
  'nextDueDate'
] as const satisfies ReadonlyArray<keyof RescheduleFormInput>);

const rescheduleSplitOf = ({
  installments,
  keptThroughInstallment
}: Pick<InstallmentPlanDetail, 'installments' | 'keptThroughInstallment'>) => {
  const keptThrough = keptThroughInstallment ?? 0;
  const isKept = ({
    installmentNumber
  }: {
    installmentNumber: number | null;
  }) => (installmentNumber ?? 0) <= keptThrough;

  return {
    lastKept: installments.filter(isKept).at(-1) ?? null,
    replaced: installments.filter(
      (installment) =>
        !isKept(installment) && installment.status !== 'CANCELLED'
    )
  };
};

const lastKeptNumberOf = (plan: InstallmentPlanDetail) => {
  const { lastKept } = rescheduleSplitOf(plan);

  return lastKept === null
    ? null
    : (lastKept.installmentNumber ?? plan.keptThroughInstallment ?? 0);
};

const earliestNextDueDateOf = (plan: InstallmentPlanDetail) => {
  const { lastKept } = rescheduleSplitOf(plan);

  return lastKept === null ? undefined : ownDueDateOf(lastKept);
};

const rescheduleSchemaFor = (
  plan: InstallmentPlanDetail,
  t: ValidationTranslator,
  format: Format
) => {
  const earliest = earliestNextDueDateOf(plan);
  const lastKeptNumber = lastKeptNumberOf(plan);
  const requireRescheduleMinorUnits = requireMinorUnitsOf(
    ['remainingAmount'],
    t
  );

  return rescheduleFormFieldsFor(t).superRefine((terms, ctx) => {
    requireRescheduleMinorUnits({ ...terms, currency: plan.currency }, ctx);

    const total = minorUnitsOf(terms.remainingAmount, plan.currency);
    const count = installmentCountOf(terms.remainingCount);

    if (total !== null && count !== null && splitOf(total, count) === null)
      ctx.addIssue({
        code: 'custom',
        path: ['remainingAmount'],
        message: tooSmallToSplitMessage(count, plan.currency, t, format)
      });

    if (
      earliest !== undefined &&
      lastKeptNumber !== null &&
      terms.nextDueDate !== '' &&
      terms.nextDueDate < earliest
    )
      ctx.addIssue({
        code: 'custom',
        path: ['nextDueDate'],
        message: t('installments.afterKept', {
          day: format.formatCalendarDay(earliest) ?? earliest,
          number: lastKeptNumber
        })
      });
  });
};

const rescheduleDefaultsOf = (
  plan: InstallmentPlanDetail,
  today: string
): RescheduleFormInput => {
  const { lastKept, replaced } = rescheduleSplitOf(plan);
  const places = currencyFractionDigits(plan.currency);
  const owed = replaced.reduce(
    (sum, { amount }) => sum + (minorUnitsOf(amount, plan.currency) ?? 0n),
    0n
  );

  return {
    remainingAmount: owed === 0n ? '' : decimalOfUnits(owed, places),
    remainingCount: String(Math.max(replaced.length, 1)),
    nextDueDate:
      replaced.map(ownDueDateOf).at(0) ??
      (lastKept === null
        ? today
        : (occurrenceDayAt(plan.frequency, ownDueDateOf(lastKept), 1) ?? today))
  };
};

const CashPriceHint: FC<
  Record<'total', bigint | null> &
    Record<'principalAmount' | 'currency', string>
> = ({ total, principalAmount, currency }) => {
  const t = useTranslations('installments.form');
  const tSummary = useTranslations('installments.summary');
  const format = useFormat();
  const principal = isNonzeroDecimal(principalAmount)
    ? minorUnitsOf(principalAmount, currency)
    : null;

  if (total === null || principal === null) return t('cashPriceHint');

  return t('cashPriceCompared', {
    total: moneyOfUnits(total, currency, format),
    difference:
      cashPriceDifferenceOf(total, principal, currency, tSummary, format) ??
      t('cashPriceSame')
  });
};

const PlanCashPriceDetail: FC<Record<'plan', InstallmentPlanDetail>> = ({
  plan
}) => {
  const { control } = useFormContext<PlanEditInput>();
  const principalAmount = useWatch({ control, name: 'principalAmount' });

  return (
    <CashPriceDetail
      currency={plan.currency}
      hint={
        <CashPriceHint
          total={minorUnitsOf(plan.totalAmount, plan.currency)}
          principalAmount={principalAmount}
          currency={plan.currency}
        />
      }
    />
  );
};

export const EditPlanDialog: FC<
  PlanDialogProps<UpdateInstallmentPlanRequestPayload>
> = ({ plan, onCancel, onSubmit }) => {
  const t = useTranslations('installments.form');
  const tValidation = useTranslations('validation');
  const tErrors = useTranslations('errors');
  const tActions = useTranslations('common.actions');
  const formId = useId();
  const schema = useMemo(
    () => planEditSchemaFor(tValidation, plan.currency),
    [tValidation, plan.currency]
  );

  const methods = useForm<PlanEditInput, unknown, PlanEditDraft>({
    mode: 'onChange',
    resolver: zodResolver(schema),
    defaultValues: {
      ...toDescriptionFormValues(plan),
      principalAmount: plan.principalAmount ?? '',
      creditCardId: cardChoiceOf(plan.creditCardId)
    }
  });

  useRevalidateOnLocaleChange(methods.formState.errors, methods.trigger);

  const {
    handleSubmit,
    setError,
    formState: { isDirty, isSubmitting }
  } = methods;

  const { isSaving, submit } = useSubmitter(onSubmit, planChangesOf, (error) =>
    presentSubmitError(error, {
      setError,
      fieldOf: planEditFieldOf,
      t: tErrors,
      fallbackMessage: t('failed')
    })
  );

  return (
    <Dialog
      open
      onOpenChange={() => {
        if (!isSaving) onCancel();
      }}
    >
      <DialogContent className="sm:max-w-xl" hasUnsavedChanges={isDirty}>
        <DialogHeader>
          <DialogTitle>{t('editTitle')}</DialogTitle>

          <DialogDescription>
            {t('editDescription', { currency: plan.currency })}
          </DialogDescription>
        </DialogHeader>

        <DialogBody>
          <FormProvider {...methods}>
            <form
              id={formId}
              noValidate
              className="grid gap-6"
              onSubmit={handleSubmit(submit)}
            >
              <InfoNote>{t('editNote')}</InfoNote>

              <div className="grid gap-4 sm:grid-cols-2">
                <DescriptionFields />
              </div>

              <PlanCashPriceDetail plan={plan} />

              <MoreDetailsFields
                cardChoice={
                  <CardChoice schedule="plan" currentCard={plan.creditCard} />
                }
              />

              <FormRootError />
            </form>
          </FormProvider>
        </DialogBody>

        <DialogFooter>
          <Button variant="outline" disabled={isSubmitting} onClick={onCancel}>
            {tActions('cancel')}
          </Button>

          <SubmitButton form={formId} isPending={isSubmitting}>
            {tActions('saveChanges')}
          </SubmitButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

const RescheduleScheduleSummary: FC<
  Record<'currency', string> & Record<'frequency', RecurrenceFrequency>
> = ({ currency, frequency }) => {
  const { control } = useFormContext<RescheduleFormInput>();
  const [amount, installmentCount, firstDueDate] = useWatch({
    control,
    name: ['remainingAmount', 'remainingCount', 'nextDueDate']
  });

  return (
    <ScheduleSummary
      terms={{
        currency,
        amountMode: 'total',
        amount,
        installmentCount,
        frequency,
        firstDueDate
      }}
    />
  );
};

const keptTextOf = (
  plan: InstallmentPlanDetail,
  t: Translator<'installments.reschedule'>
) => {
  const { replaced } = rescheduleSplitOf(plan);
  const lastKeptNumber = lastKeptNumberOf(plan);
  const replacedText = t('replaced', { count: replaced.length });

  if (lastKeptNumber === null)
    return replaced.length === 0
      ? t('noneOwed')
      : t('noPayments', { replaced: replacedText });

  const kept = t('kept', { number: lastKeptNumber });

  return replaced.length === 0
    ? t('keptThenAdded', { kept })
    : t('keptThenReplaced', { kept, replaced: replacedText });
};

export const ReschedulePlanDialog: FC<
  PlanDialogProps<RescheduleInstallmentPlanRequestPayload>
> = ({ plan, onCancel, onSubmit }) => {
  const t = useTranslations('installments.reschedule');
  const tValidation = useTranslations('validation');
  const tErrors = useTranslations('errors');
  const tActions = useTranslations('common.actions');
  const formId = useId();
  const today = useReferenceDay();
  const format = useFormat();
  const schema = useMemo(
    () => rescheduleSchemaFor(plan, tValidation, format),
    [plan, tValidation, format]
  );

  const methods = useForm<RescheduleFormInput, unknown, RescheduleDraft>({
    mode: 'onChange',
    resolver: zodResolver(schema),
    defaultValues: rescheduleDefaultsOf(plan, today)
  });

  useRevalidateOnLocaleChange(methods.formState.errors, methods.trigger);

  const {
    register,
    getValues,
    trigger,
    handleSubmit,
    setError,
    formState: { errors, isDirty, isSubmitting }
  } = methods;

  const revalidateAmount = () => {
    if (getValues('remainingAmount') !== '') void trigger('remainingAmount');
  };

  const { isSaving, submit } = useSubmitter(
    onSubmit,
    (draft: RescheduleDraft) => draft,
    (error) =>
      presentSubmitError(error, {
        setError,
        fieldOf: rescheduleFieldOf,
        t: tErrors,
        fallbackMessage: t('failed')
      })
  );

  return (
    <Dialog
      open
      onOpenChange={() => {
        if (!isSaving) onCancel();
      }}
    >
      <DialogContent className="sm:max-w-xl" hasUnsavedChanges={isDirty}>
        <DialogHeader>
          <DialogTitle className="wrap-anywhere">
            {t('title', { description: plan.description })}
          </DialogTitle>

          <DialogDescription>
            {t('description', { frequency: plan.frequency })}
          </DialogDescription>
        </DialogHeader>

        <DialogBody>
          <FormProvider {...methods}>
            <form
              id={formId}
              noValidate
              className="grid gap-4"
              onSubmit={handleSubmit(submit)}
            >
              <InfoNote>{keptTextOf(plan, t)}</InfoNote>

              <div className="grid gap-4 sm:grid-cols-2">
                <MoneyField
                  name="remainingAmount"
                  label={t('amount')}
                  currency={plan.currency}
                  hint={t('amountHint')}
                  className="sm:col-span-2"
                />

                <FormField
                  label={t('count')}
                  hint={<InstallmentCountHint frequency={plan.frequency} />}
                  error={errors.remainingCount?.message}
                >
                  {(fieldControl) => (
                    <NumberInput
                      {...fieldControl}
                      maxLength={COUNT_MAX_LENGTH}
                      className="tabular-nums"
                      {...register('remainingCount', {
                        onChange: revalidateAmount
                      })}
                    />
                  )}
                </FormField>

                <DayField
                  name="nextDueDate"
                  label={t('nextDueDate')}
                  min={earliestNextDueDateOf(plan)}
                />
              </div>

              <RescheduleScheduleSummary
                currency={plan.currency}
                frequency={plan.frequency}
              />

              <FormRootError />
            </form>
          </FormProvider>
        </DialogBody>

        <DialogFooter>
          <Button variant="outline" disabled={isSubmitting} onClick={onCancel}>
            {tActions('cancel')}
          </Button>

          <SubmitButton form={formId} isPending={isSubmitting}>
            {t('submit')}
          </SubmitButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
