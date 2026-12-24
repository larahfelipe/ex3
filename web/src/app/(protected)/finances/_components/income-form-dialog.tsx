import { useId, useMemo, type FC } from 'react';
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

import type { IncomeCategory, IncomeEntry } from '@/app/api/v1/finances';
import { FINANCE_LIMITS, INCOME_CATEGORIES } from '@/common/constants';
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  TEXTAREA_CLASS
} from '@/components/ui';
import { useReferenceDay } from '@/hooks/use-finances';
import { useRevalidateOnLocaleChange } from '@/hooks/use-revalidate-on-locale-change';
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

export const incomeFormSchemaFor = (t: ValidationTranslator) =>
  z
    .object({
      description: requiredTextFieldFor(t, FINANCE_LIMITS.DescriptionMaxLength),
      category: z.enum(INCOME_CATEGORIES),
      amount: positiveMoneyFieldFor(t),
      currency: z.string().min(1, t('currency.required')),
      expectedDate: requiredDayFieldFor(t),
      account: optionalTextFieldFor(t, FINANCE_LIMITS.AccountMaxLength),
      notes: optionalTextFieldFor(t, FINANCE_LIMITS.NotesMaxLength)
    })
    .superRefine(requireMinorUnitsOf(['amount'], t));

export type IncomeFormInput = z.input<ReturnType<typeof incomeFormSchemaFor>>;

export type IncomeFormDraft = z.output<ReturnType<typeof incomeFormSchemaFor>>;

export type IncomeSubmitPayload = {
  description: string;
  category: IncomeCategory;
  amount: DecimalString;
  currency: string;
  expectedDate: string;
  account: string | null;
  notes: string | null;
};

const INCOME_FORM_FIELDS = [
  'description',
  'category',
  'amount',
  'currency',
  'expectedDate',
  'account',
  'notes'
] as const satisfies ReadonlyArray<keyof IncomeFormInput>;

const incomeFieldOf = fieldOfPath(INCOME_FORM_FIELDS);

export const IncomeFormFields: FC<Record<'isEditing', boolean>> = ({
  isEditing
}) => {
  const t = useTranslations('finances.income.form');
  const tCategories = useTranslations('finances.income.categories');
  const { control, register } = useFormContext<IncomeFormInput>();
  const { errors } = useFormState({ control });
  const { field: categoryField } = useController({ name: 'category', control });
  const currency = useWatch({ control, name: 'currency' });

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
            name={categoryField.name}
            value={categoryField.value}
            onValueChange={categoryField.onChange}
          >
            <SelectTrigger
              {...triggerPropsOf(fieldControl)}
              ref={categoryField.ref}
              onBlur={categoryField.onBlur}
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

      <DayField name="expectedDate" label={t('expectedDate')} />

      <MoneyField
        name="amount"
        label={t('amount')}
        currency={currency}
        currencyName={isEditing ? undefined : 'currency'}
        className="sm:col-span-2"
      />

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

type IncomeFormDialogProps = {
  defaultCurrency: string;
  income?: IncomeEntry;
  onCancel: VoidFunction;
  onSubmit: (payload: IncomeSubmitPayload) => Promise<unknown>;
};

export const IncomeFormDialog: FC<IncomeFormDialogProps> = ({
  defaultCurrency,
  income,
  onCancel,
  onSubmit
}) => {
  const t = useTranslations('finances.income.form');
  const tValidation = useTranslations('validation');
  const tErrors = useTranslations('errors');
  const tActions = useTranslations('common.actions');
  const today = useReferenceDay();
  const formId = useId();
  const isEditing = income !== undefined;

  const schema = useMemo(() => incomeFormSchemaFor(tValidation), [tValidation]);

  const methods = useForm<IncomeFormInput, unknown, IncomeFormDraft>({
    mode: 'onChange',
    resolver: zodResolver(schema),
    defaultValues: {
      description: income?.description ?? '',
      category: income?.category ?? 'SALARY',
      amount: income?.amount ?? '',
      currency: income?.currency ?? defaultCurrency,
      expectedDate: income?.expectedDate ?? today,
      account: income?.account ?? '',
      notes: income?.notes ?? ''
    }
  });

  useRevalidateOnLocaleChange(methods.formState.errors, methods.trigger);

  const {
    handleSubmit,
    setError,
    formState: { isDirty }
  } = methods;

  const { isSaving, submit } = useSubmitter(
    onSubmit,
    (draft: IncomeFormDraft) => ({
      description: draft.description,
      category: draft.category,
      amount: draft.amount,
      currency: draft.currency,
      expectedDate: draft.expectedDate,
      account: draft.account,
      notes: draft.notes
    }),
    (error) =>
      presentSubmitError(error, {
        setError,
        fieldOf: incomeFieldOf,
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
      <DialogContent hasUnsavedChanges={isDirty}>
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
              <IncomeFormFields isEditing={isEditing} />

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
            disabled={isEditing && !isDirty}
          >
            {isEditing ? tActions('saveChanges') : tActions('save')}
          </SubmitButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
