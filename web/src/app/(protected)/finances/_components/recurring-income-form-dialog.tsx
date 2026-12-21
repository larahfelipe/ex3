import { useEffect, useId, useMemo, type FC } from 'react';
import {
  FormProvider,
  useController,
  useForm,
  useFormContext,
  useFormState,
  useWatch
} from 'react-hook-form';

import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'use-intl';

import type {
  IncomeCategory,
  RecurrenceFrequency,
  RecurringIncome
} from '@/app/api/v1/finances';
import {
  FINANCE_LIMITS,
  INCOME_CATEGORIES,
  RECURRENCE_FREQUENCIES
} from '@/common/constants';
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
  Input,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Switch,
  TEXTAREA_CLASS
} from '@/components/ui';
import { useReferenceDay } from '@/hooks/use-finances';
import { useRevalidateOnLocaleChange } from '@/hooks/use-revalidate-on-locale-change';
import type { Translator } from '@/i18n/translator';
import { presentSubmitError } from '@/lib/submit-error';
import * as z from '@/lib/zod';
import type { DecimalString } from '@/types';

import {
  DayField,
  fieldOfPath,
  FormRootError,
  MoneyField,
  optionalTextFieldFor,
  positiveMoneyFieldFor,
  requiredDayFieldFor,
  requiredTextFieldFor,
  requireMinorUnitsOf,
  triggerPropsOf,
  useSubmitter,
  type ValidationTranslator
} from './finance-form';

export const recurringIncomeFormSchemaFor = (
  t: ValidationTranslator,
  tRecurring: Translator<'finances.income.recurringForm'>
) =>
  z
    .object({
      description: requiredTextFieldFor(t, FINANCE_LIMITS.DescriptionMaxLength),
      category: z.enum(INCOME_CATEGORIES),
      frequency: z.enum(RECURRENCE_FREQUENCIES),
      amount: positiveMoneyFieldFor(t),
      currency: z.string().min(1, t('currency.required')),
      startDate: requiredDayFieldFor(t),
      endDate: z.string().transform((value) => (value === '' ? null : value)),
      isVariable: z.boolean(),
      account: optionalTextFieldFor(t, FINANCE_LIMITS.AccountMaxLength),
      notes: optionalTextFieldFor(t, FINANCE_LIMITS.NotesMaxLength)
    })
    .superRefine((values, ctx) => {
      requireMinorUnitsOf(['amount'], t)(values, ctx);

      if (values.endDate !== null && values.endDate < values.startDate)
        ctx.addIssue({
          code: 'custom',
          path: ['endDate'],
          message: tRecurring('endBeforeStart')
        });
    });

export type RecurringIncomeFormInput = z.input<
  ReturnType<typeof recurringIncomeFormSchemaFor>
>;
type RecurringIncomeFormDraft = z.output<
  ReturnType<typeof recurringIncomeFormSchemaFor>
>;

const recurringIncomeFieldOf = fieldOfPath([
  'description',
  'category',
  'frequency',
  'amount',
  'currency',
  'startDate',
  'endDate',
  'isVariable',
  'account',
  'notes'
] as const satisfies ReadonlyArray<keyof RecurringIncomeFormInput>);

export const RecurringIncomeFormFields: FC<Record<'isEditing', boolean>> = ({
  isEditing
}) => {
  const t = useTranslations('finances.income.recurringForm');
  const tCategories = useTranslations('finances.income.categories');
  const tFrequencies = useTranslations('finances.frequencies');
  const variableId = useId();
  const variableHintId = useId();
  const { control, register, setValue, trigger } =
    useFormContext<RecurringIncomeFormInput>();
  const { errors } = useFormState({ control });
  const { field: category } = useController({ name: 'category', control });
  const { field: frequency } = useController({ name: 'frequency', control });
  const { field: variable } = useController({ name: 'isVariable', control });
  const [currency, startDate, endDate] = useWatch({
    control,
    name: ['currency', 'startDate', 'endDate']
  });

  useEffect(() => {
    if (endDate !== '') void trigger('endDate');
  }, [startDate, endDate, trigger]);

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <FormField
        label={t('name')}
        error={errors.description?.message}
        className="sm:col-span-2"
      >
        {(fieldControl) => (
          <Input
            {...fieldControl}
            type="text"
            autoComplete="off"
            maxLength={FINANCE_LIMITS.DescriptionMaxLength}
            placeholder={t('namePlaceholder')}
            {...register('description')}
          />
        )}
      </FormField>

      <FormField label={t('category')} error={errors.category?.message}>
        {(fieldControl) => (
          <Select
            name={category.name}
            value={category.value}
            onValueChange={category.onChange}
          >
            <SelectTrigger
              {...triggerPropsOf(fieldControl)}
              ref={category.ref}
              onBlur={category.onBlur}
            >
              <SelectValue />
            </SelectTrigger>

            <SelectContent>
              {INCOME_CATEGORIES.map((item) => (
                <SelectItem key={item} value={item}>
                  {tCategories(item)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </FormField>

      <FormField label={t('frequency')} error={errors.frequency?.message}>
        {(fieldControl) => (
          <Select
            name={frequency.name}
            value={frequency.value}
            disabled={isEditing}
            onValueChange={frequency.onChange}
          >
            <SelectTrigger
              {...triggerPropsOf(fieldControl)}
              ref={frequency.ref}
              onBlur={frequency.onBlur}
            >
              <SelectValue />
            </SelectTrigger>

            <SelectContent>
              {RECURRENCE_FREQUENCIES.map((item) => (
                <SelectItem key={item} value={item}>
                  {tFrequencies(item)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </FormField>

      <MoneyField
        name="amount"
        label={t('amount')}
        currency={currency}
        currencyName={isEditing ? undefined : 'currency'}
        className="sm:col-span-2"
      />

      {!isEditing && <DayField name="startDate" label={t('startDate')} />}

      <DayField
        isOptional
        name="endDate"
        label={t('endDate')}
        min={startDate || undefined}
        className={isEditing ? 'sm:col-span-2' : undefined}
        action={
          endDate !== '' ? (
            <Button
              type="button"
              variant="ghost"
              size="xxs"
              className="text-muted-foreground"
              onClick={() =>
                setValue('endDate', '', {
                  shouldDirty: true,
                  shouldValidate: true
                })
              }
            >
              {t('clearEndDate')}
            </Button>
          ) : undefined
        }
      />

      <div className="flex items-center justify-between gap-3 rounded-lg border p-3 sm:col-span-2">
        <div className="min-w-0 space-y-0.5">
          <Label htmlFor={variableId} className="cursor-pointer">
            {t('isVariable')}
          </Label>

          <p id={variableHintId} className="text-xs text-muted-foreground">
            {t('isVariableHint')}
          </p>
        </div>

        <Switch
          id={variableId}
          aria-describedby={variableHintId}
          checked={variable.value}
          onCheckedChange={variable.onChange}
        />
      </div>

      <FormField
        isOptional
        label={t('account')}
        error={errors.account?.message}
        className="sm:col-span-2"
      >
        {(fieldControl) => (
          <Input
            {...fieldControl}
            type="text"
            autoComplete="off"
            maxLength={FINANCE_LIMITS.AccountMaxLength}
            {...register('account')}
          />
        )}
      </FormField>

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
            maxLength={FINANCE_LIMITS.NotesMaxLength}
            className={TEXTAREA_CLASS}
            {...register('notes')}
          />
        )}
      </FormField>
    </div>
  );
};

export const RecurringIncomeFormDialog: FC<{
  defaultCurrency: string;
  series?: RecurringIncome;
  onCancel: VoidFunction;
  onSubmit: (payload: {
    description: string;
    category: IncomeCategory;
    amount: DecimalString;
    isVariable: boolean;
    currency: string;
    frequency: RecurrenceFrequency;
    startDate: string;
    endDate: string | null;
    account: string | null;
    notes: string | null;
  }) => Promise<unknown>;
}> = ({ defaultCurrency, series, onCancel, onSubmit }) => {
  const t = useTranslations('finances.income.recurringForm');
  const tValidation = useTranslations('validation');
  const tErrors = useTranslations('errors');
  const tActions = useTranslations('common.actions');
  const today = useReferenceDay();
  const formId = useId();
  const isEditing = series !== undefined;
  const schema = useMemo(
    () => recurringIncomeFormSchemaFor(tValidation, t),
    [tValidation, t]
  );
  const methods = useForm<
    RecurringIncomeFormInput,
    unknown,
    RecurringIncomeFormDraft
  >({
    mode: 'onChange',
    resolver: zodResolver(schema),
    defaultValues: {
      description: series?.description ?? '',
      category: series?.category ?? 'SALARY',
      frequency: series?.frequency ?? 'MONTHLY',
      amount: series?.amount ?? '',
      currency: series?.currency ?? defaultCurrency,
      startDate: series?.startDate ?? today,
      endDate: series?.endDate ?? '',
      isVariable: series?.isVariable ?? false,
      account: series?.account ?? '',
      notes: series?.notes ?? ''
    }
  });

  useRevalidateOnLocaleChange(methods.formState.errors, methods.trigger);
  const { handleSubmit, setError, formState } = methods;
  const { isSaving, submit } = useSubmitter(
    onSubmit,
    (draft: RecurringIncomeFormDraft) => draft,
    (error) =>
      presentSubmitError(error, {
        setError,
        fieldOf: recurringIncomeFieldOf,
        t: tErrors,
        fallbackMessage: t('failed')
      })
  );

  return (
    <Dialog open onOpenChange={() => !isSaving && onCancel()}>
      <DialogContent hasUnsavedChanges={formState.isDirty}>
        <DialogHeader>
          <DialogTitle>
            {isEditing ? t('editTitle') : t('newTitle')}
          </DialogTitle>

          <DialogDescription>{t('description')}</DialogDescription>
        </DialogHeader>

        <DialogBody>
          <FormProvider {...methods}>
            <form
              id={formId}
              noValidate
              className="grid gap-4"
              onSubmit={handleSubmit(submit)}
            >
              <RecurringIncomeFormFields isEditing={isEditing} />

              <FormRootError />
            </form>
          </FormProvider>
        </DialogBody>

        <DialogFooter>
          <Button variant="outline" disabled={isSaving} onClick={onCancel}>
            {tActions('cancel')}
          </Button>

          <SubmitButton
            form={formId}
            isPending={isSaving}
            disabled={isEditing && !formState.isDirty}
          >
            {isEditing ? tActions('saveChanges') : tActions('save')}
          </SubmitButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
