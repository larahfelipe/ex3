import { useId, useMemo, type FC } from 'react';
import {
  FormProvider,
  useController,
  useForm,
  useFormContext,
  useFormState
} from 'react-hook-form';

import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'use-intl';

import type {
  CreditCard,
  PaymentMethod,
  StatementSummary
} from '@/app/api/v1/finances';
import { FINANCE_LIMITS, PAYMENT_METHODS } from '@/common/constants';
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
  DialogTitle,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  TEXTAREA_CLASS
} from '@/components/ui';
import { useReferenceDay } from '@/hooks/use-finances';
import { useRevalidateOnLocaleChange } from '@/hooks/use-revalidate-on-locale-change';
import { useFormat } from '@/i18n/format';
import type { Translator } from '@/i18n/translator';
import { daysBetween } from '@/lib/dates';
import { presentSubmitError } from '@/lib/submit-error';
import * as z from '@/lib/zod';

import {
  DayField,
  fieldOfPath,
  FormRootError,
  NO_PAYMENT_METHOD,
  optionalTextFieldFor,
  requiredDayFieldFor,
  triggerPropsOf,
  useSubmitter,
  type ValidationTranslator
} from './finance-form';

export const payStatementFormSchemaFor = (
  today: string,
  t: ValidationTranslator,
  tPay: Translator<'finances.statements.payDialog'>
) =>
  z
    .object({
      paidOn: requiredDayFieldFor(t),
      method: z
        .union([z.enum(PAYMENT_METHODS), z.literal(NO_PAYMENT_METHOD)])
        .transform((method) => (method === NO_PAYMENT_METHOD ? null : method)),
      notes: optionalTextFieldFor(t, FINANCE_LIMITS.NotesMaxLength)
    })
    .superRefine(({ paidOn }, ctx) => {
      const daysAhead = daysBetween(today, paidOn);

      if (daysAhead !== null && daysAhead > 0)
        ctx.addIssue({
          code: 'custom',
          path: ['paidOn'],
          message: tPay('futureDate')
        });
    });

export type PayStatementFormInput = z.input<
  ReturnType<typeof payStatementFormSchemaFor>
>;
type PayStatementDraft = z.output<ReturnType<typeof payStatementFormSchemaFor>>;

const payStatementFieldOf = fieldOfPath([
  'paidOn',
  'method',
  'notes'
] as const satisfies ReadonlyArray<keyof PayStatementFormInput>);

export const PayStatementSummary: FC<
  Record<'statement', Pick<StatementSummary, 'outstandingAmount' | 'currency'>>
> = ({ statement: { outstandingAmount, currency } }) => (
  <div className="rounded-lg border bg-muted/30 p-3 text-sm">
    <Metric
      as="div"
      label={useTranslations('finances.statements.payDialog')('amountToPay')}
    >
      <Money value={outstandingAmount} currency={currency} />
    </Metric>
  </div>
);

export const PayStatementFormFields: FC<Record<'today', string>> = ({
  today
}) => {
  const t = useTranslations('finances');
  const { control, register } = useFormContext<PayStatementFormInput>();
  const { errors } = useFormState({ control });
  const { field: method } = useController({ name: 'method', control });

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <DayField
        name="paidOn"
        label={t('statements.payDialog.paidOn')}
        max={today}
      />

      <FormField
        isOptional
        label={t('form.paymentMethod')}
        error={errors.method?.message}
      >
        {(fieldControl) => (
          <Select
            name={method.name}
            value={method.value}
            onValueChange={method.onChange}
          >
            <SelectTrigger
              {...triggerPropsOf(fieldControl)}
              ref={method.ref}
              onBlur={method.onBlur}
            >
              <SelectValue />
            </SelectTrigger>

            <SelectContent>
              <SelectItem value={NO_PAYMENT_METHOD}>
                {t('form.noPaymentMethod')}
              </SelectItem>

              {PAYMENT_METHODS.map((item) => (
                <SelectItem key={item} value={item}>
                  {t(`paymentMethods.${item}`)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </FormField>

      <FormField
        isOptional
        label={t('form.notes')}
        error={errors.notes?.message}
        className="sm:col-span-2"
      >
        {(fieldControl) => (
          <textarea
            {...fieldControl}
            rows={2}
            maxLength={FINANCE_LIMITS.NotesMaxLength}
            className={TEXTAREA_CLASS}
            {...register('notes')}
          />
        )}
      </FormField>
    </div>
  );
};

export const PayStatementDialog: FC<{
  card: CreditCard;
  statement: StatementSummary;
  onCancel: VoidFunction;
  onConfirm: (payload: {
    paidOn: string;
    currency: string;
    method: PaymentMethod | null;
    notes: string | null;
  }) => Promise<unknown>;
}> = ({ card, statement, onCancel, onConfirm }) => {
  const t = useTranslations('finances.statements.payDialog');
  const tValidation = useTranslations('validation');
  const tActions = useTranslations('common.actions');
  const tErrors = useTranslations('errors');
  const { formatLongCalendarMonth } = useFormat();
  const today = useReferenceDay();
  const formId = useId();
  const schema = useMemo(
    () => payStatementFormSchemaFor(today, tValidation, t),
    [today, tValidation, t]
  );
  const methods = useForm<PayStatementFormInput, unknown, PayStatementDraft>({
    mode: 'onChange',
    resolver: zodResolver(schema),
    defaultValues: { paidOn: today, method: NO_PAYMENT_METHOD, notes: '' }
  });

  useRevalidateOnLocaleChange(methods.formState.errors, methods.trigger);
  const { handleSubmit, setError, formState } = methods;
  const { isSaving, submit } = useSubmitter(
    onConfirm,
    (draft: PayStatementDraft) => ({ ...draft, currency: statement.currency }),
    (error) =>
      presentSubmitError(error, {
        setError,
        fieldOf: payStatementFieldOf,
        t: tErrors,
        fallbackMessage: t('failed')
      })
  );

  return (
    <Dialog open onOpenChange={() => !isSaving && onCancel()}>
      <DialogContent hasUnsavedChanges={formState.isDirty}>
        <DialogHeader>
          <DialogTitle className="wrap-anywhere">
            {t('title', { card: card.name })}
          </DialogTitle>

          <DialogDescription>
            {t('description', {
              month:
                formatLongCalendarMonth(statement.month) ?? statement.month,
              count: statement.openItemCount
            })}
          </DialogDescription>
        </DialogHeader>

        <DialogBody>
          <FormProvider {...methods}>
            <form
              id={formId}
              noValidate
              className="space-y-4"
              onSubmit={handleSubmit(submit)}
            >
              <PayStatementSummary statement={statement} />

              <PayStatementFormFields today={today} />

              <FormRootError />
            </form>
          </FormProvider>
        </DialogBody>

        <DialogFooter>
          <Button variant="outline" disabled={isSaving} onClick={onCancel}>
            {tActions('cancel')}
          </Button>

          <SubmitButton form={formId} isPending={isSaving}>
            {t('confirm')}
          </SubmitButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
