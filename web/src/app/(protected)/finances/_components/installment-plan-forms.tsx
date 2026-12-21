import { useId, useMemo, type FC } from 'react';
import {
  FormProvider,
  useForm,
  useFormContext,
  useWatch
} from 'react-hook-form';

import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'use-intl';

import type { CreateInstallmentPlanRequestPayload } from '@/app/api/v1/finances';
import { DEFAULT_CURRENCY, RECURRENCE_FREQUENCIES } from '@/common/constants';
import { ChoiceField, FormField, FormSection } from '@/components/form-field';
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
  DialogTitle,
  SegmentedControl,
  SegmentedControlItem
} from '@/components/ui';
import { useReferenceDay } from '@/hooks/use-finances';
import { useRevalidateOnLocaleChange } from '@/hooks/use-revalidate-on-locale-change';
import { useFormat, type Format } from '@/i18n/format';
import { presentSubmitError } from '@/lib/submit-error';
import * as z from '@/lib/zod';

import { CardChoice, chargedCardIdOf, NO_CARD } from './credit-card-fields';
import {
  DayField,
  DESCRIPTION_FORM_FIELDS,
  DescriptionFields,
  descriptionFormFieldsFor,
  EMPTY_DESCRIPTION_FORM,
  fieldOfPath,
  FormRootError,
  MoneyField,
  MoreDetailsFields,
  optionalPositiveMoneyFieldFor,
  positiveMoneyFieldFor,
  requiredDayFieldFor,
  requireMinorUnitsOf,
  useSubmitter,
  type ValidationTranslator
} from './finance-form';
import {
  AMOUNT_MODES,
  CashPriceDetail,
  COUNT_MAX_LENGTH,
  installmentCountFieldFor,
  InstallmentCountHint,
  installmentCountOf,
  minorUnitsOf,
  ScheduleSummary,
  splitOf,
  tooSmallToSplitMessage,
  type FormDialogProps
} from './installment-plan-schedule';

type PlanDraft = z.output<ReturnType<typeof planFormSchemaFor>>;

type PlanFormInput = z.input<ReturnType<typeof planFormSchemaFor>>;

export const planFormSchemaFor = (t: ValidationTranslator, format: Format) => {
  const requirePlanMinorUnits = requireMinorUnitsOf(
    ['amount', 'principalAmount'],
    t
  );

  return descriptionFormFieldsFor(t)
    .extend({
      currency: z.string().min(1, t('currency.required')),
      amountMode: z.enum(AMOUNT_MODES),
      amount: positiveMoneyFieldFor(t),
      installmentCount: installmentCountFieldFor(t),
      frequency: z.enum(RECURRENCE_FREQUENCIES),
      firstDueDate: requiredDayFieldFor(t),
      principalAmount: optionalPositiveMoneyFieldFor(t),
      creditCardId: z.string()
    })
    .superRefine((plan, ctx) => {
      requirePlanMinorUnits(plan, ctx);

      const total = minorUnitsOf(plan.amount, plan.currency);
      const count = installmentCountOf(plan.installmentCount);

      if (
        plan.amountMode === 'total' &&
        total !== null &&
        count !== null &&
        splitOf(total, count) === null
      )
        ctx.addIssue({
          code: 'custom',
          path: ['amount'],
          message: tooSmallToSplitMessage(count, plan.currency, t, format)
        });
    });
};

const PLAN_FORM_FIELDS = [
  ...DESCRIPTION_FORM_FIELDS,
  'currency',
  'amountMode',
  'amount',
  'installmentCount',
  'frequency',
  'firstDueDate',
  'principalAmount',
  'creditCardId'
] as const satisfies ReadonlyArray<keyof PlanFormInput>;

const planFieldOf = (path: string) =>
  path === 'totalAmount' || path === 'installmentAmount'
    ? 'amount'
    : fieldOfPath(PLAN_FORM_FIELDS)(path);

export const planPayloadOf = ({
  amountMode,
  amount,
  creditCardId,
  ...terms
}: PlanDraft): CreateInstallmentPlanRequestPayload => {
  const plan = {
    ...terms,
    creditCardId: chargedCardIdOf({
      paymentMethod: terms.paymentMethod,
      creditCardId
    })
  };

  return amountMode === 'total'
    ? { ...plan, totalAmount: amount }
    : { ...plan, installmentAmount: amount };
};

const PlanScheduleSummary: FC = () => {
  const { control } = useFormContext<PlanFormInput>();
  const [
    currency,
    amountMode,
    amount,
    installmentCount,
    frequency,
    firstDueDate,
    principalAmount
  ] = useWatch({
    control,
    name: [
      'currency',
      'amountMode',
      'amount',
      'installmentCount',
      'frequency',
      'firstDueDate',
      'principalAmount'
    ]
  });

  return (
    <ScheduleSummary
      terms={{
        currency,
        amountMode,
        amount,
        installmentCount,
        frequency,
        firstDueDate,
        principalAmount
      }}
    />
  );
};

export const CreatePlanDialog: FC<
  FormDialogProps<CreateInstallmentPlanRequestPayload>
> = ({ onCancel, onSubmit }) => {
  const t = useTranslations('installments.form');
  const tFinances = useTranslations('finances');
  const tValidation = useTranslations('validation');
  const tErrors = useTranslations('errors');
  const tActions = useTranslations('common.actions');
  const formId = useId();
  const today = useReferenceDay();
  const format = useFormat();
  const schema = useMemo(
    () => planFormSchemaFor(tValidation, format),
    [tValidation, format]
  );

  const methods = useForm<PlanFormInput, unknown, PlanDraft>({
    mode: 'onChange',
    resolver: zodResolver(schema),
    defaultValues: {
      ...EMPTY_DESCRIPTION_FORM,
      currency: DEFAULT_CURRENCY,
      amountMode: 'total',
      amount: '',
      installmentCount: '',
      frequency: 'MONTHLY',
      firstDueDate: today,
      principalAmount: '',
      creditCardId: NO_CARD
    }
  });

  useRevalidateOnLocaleChange(methods.formState.errors, methods.trigger);

  const {
    control,
    register,
    getValues,
    trigger,
    handleSubmit,
    setError,
    formState: { errors, isDirty, isSubmitting }
  } = methods;

  const [currency, amountMode, frequency] = useWatch({
    control,
    name: ['currency', 'amountMode', 'frequency']
  });

  const revalidateAmount = () => {
    if (getValues('amount') !== '') void trigger('amount');
  };

  const { isSaving, submit } = useSubmitter(onSubmit, planPayloadOf, (error) =>
    presentSubmitError(error, {
      setError,
      fieldOf: planFieldOf,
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
      <DialogContent className="sm:max-w-2xl" hasUnsavedChanges={isDirty}>
        <DialogHeader>
          <DialogTitle>{t('addTitle')}</DialogTitle>

          <DialogDescription>{t('addDescription')}</DialogDescription>
        </DialogHeader>

        <DialogBody>
          <FormProvider {...methods}>
            <form
              id={formId}
              noValidate
              className="grid gap-6"
              onSubmit={handleSubmit(submit)}
            >
              <div className="grid gap-4 sm:grid-cols-2">
                <DescriptionFields />
              </div>

              <FormSection
                title={t('scheduleSection')}
                action={
                  <fieldset className="max-sm:w-full">
                    <legend className="sr-only">{t('amountMode')}</legend>

                    <SegmentedControl isFullWidthBelowSm>
                      {AMOUNT_MODES.map((mode) => (
                        <SegmentedControlItem
                          key={mode}
                          value={mode}
                          className="[&>span]:px-1.5 sm:[&>span]:px-3"
                          {...register('amountMode', {
                            onChange: revalidateAmount
                          })}
                        >
                          {t(`amountModes.${mode}`)}
                        </SegmentedControlItem>
                      ))}
                    </SegmentedControl>
                  </fieldset>
                }
              >
                <div className="grid gap-4 sm:grid-cols-2">
                  <MoneyField
                    name="amount"
                    currencyName="currency"
                    label={t(`amounts.${amountMode}`)}
                    currency={currency}
                    hint={t(`amountHints.${amountMode}`)}
                  />

                  <FormField
                    label={t('count')}
                    hint={<InstallmentCountHint frequency={frequency} />}
                    error={errors.installmentCount?.message}
                  >
                    {(fieldControl) => (
                      <NumberInput
                        {...fieldControl}
                        maxLength={COUNT_MAX_LENGTH}
                        className="tabular-nums"
                        {...register('installmentCount', {
                          onChange: revalidateAmount
                        })}
                      />
                    )}
                  </FormField>

                  <ChoiceField
                    legend={t('frequency')}
                    error={errors.frequency?.message}
                  >
                    <SegmentedControl
                      isFullWidthBelowSm
                      className="grid min-h-(--field-height) grid-cols-3"
                    >
                      {RECURRENCE_FREQUENCIES.map((option) => (
                        <SegmentedControlItem
                          key={option}
                          value={option}
                          className="[&>span]:px-1.5 sm:[&>span]:px-3"
                          {...register('frequency')}
                        >
                          {tFinances(`frequencies.${option}`)}
                        </SegmentedControlItem>
                      ))}
                    </SegmentedControl>
                  </ChoiceField>

                  <DayField name="firstDueDate" label={t('firstDueDate')} />
                </div>

                <CashPriceDetail
                  currency={currency}
                  hint={t('cashPriceHint')}
                />

                <PlanScheduleSummary />
              </FormSection>

              <MoreDetailsFields
                cardChoice={
                  <CardChoice dayName="firstDueDate" schedule="plan" />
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
            {t('submitAdd')}
          </SubmitButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
