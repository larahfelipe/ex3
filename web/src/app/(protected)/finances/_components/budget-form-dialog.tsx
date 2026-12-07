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
import { z } from 'zod';

import type {
  EvaluatedBudget,
  UpsertBudgetRequestPayload
} from '@/app/api/v1/finances';
import { EXPENSE_CATEGORIES } from '@/common/constants';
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
  Switch
} from '@/components/ui';
import { useRevalidateOnLocaleChange } from '@/hooks/use-revalidate-on-locale-change';
import { presentSubmitError } from '@/lib/submit-error';
import { cn } from '@/lib/utils';

import {
  fieldOfPath,
  FormRootError,
  MoneyField,
  positiveMoneyFieldFor,
  requireMinorUnitsOf,
  triggerPropsOf,
  useSubmitter,
  type ValidationTranslator
} from './finance-form';

export const budgetFormSchemaFor = (t: ValidationTranslator) =>
  z
    .object({
      category: z.enum(EXPENSE_CATEGORIES),
      amount: positiveMoneyFieldFor(t),
      currency: z.string().min(1, t('currency.required')),
      rollover: z.boolean(),
      rolloverNegative: z.boolean()
    })
    .superRefine(requireMinorUnitsOf(['amount'], t));

export type BudgetFormInput = z.input<ReturnType<typeof budgetFormSchemaFor>>;
type BudgetFormDraft = z.output<ReturnType<typeof budgetFormSchemaFor>>;

const budgetFieldOf = fieldOfPath([
  'category',
  'amount',
  'currency',
  'rollover',
  'rolloverNegative'
] as const satisfies ReadonlyArray<keyof BudgetFormInput>);

const RolloverSwitch: FC<{
  name: 'rollover' | 'rolloverNegative';
  label: string;
  hint: string;
  muted?: boolean;
}> = ({ name, label, hint, muted = false }) => {
  const id = useId();
  const { control } = useFormContext<BudgetFormInput>();
  const { field } = useController({ name, control });

  return (
    <label
      htmlFor={id}
      className={cn(
        'flex cursor-pointer items-center justify-between gap-3 rounded-lg border p-3 transition-colors hover:bg-muted/50',
        muted && 'bg-muted/30'
      )}
    >
      <span className="min-w-0 space-y-0.5">
        <span className="block text-sm leading-none font-medium">{label}</span>

        <span className="block text-xs text-muted-foreground">{hint}</span>
      </span>

      <Switch id={id} checked={field.value} onCheckedChange={field.onChange} />
    </label>
  );
};

export const BudgetFormFields: FC<Record<'isEditing', boolean>> = ({
  isEditing
}) => {
  const t = useTranslations('finances.budgets.form');
  const tCategories = useTranslations('finances.categories');
  const { control } = useFormContext<BudgetFormInput>();
  const { errors } = useFormState({ control });
  const { field: category } = useController({ name: 'category', control });
  const [currency, rollover] = useWatch({
    control,
    name: ['currency', 'rollover']
  });

  return (
    <div className="grid gap-4">
      <FormField label={t('category')} error={errors.category?.message}>
        {(fieldControl) => (
          <Select
            name={category.name}
            value={category.value}
            disabled={isEditing}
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
              {EXPENSE_CATEGORIES.map((item) => (
                <SelectItem key={item} value={item}>
                  {tCategories(item)}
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
      />

      <RolloverSwitch
        name="rollover"
        label={t('rollover')}
        hint={t('rolloverHint')}
      />

      {rollover && (
        <RolloverSwitch
          muted
          name="rolloverNegative"
          label={t('rolloverNegative')}
          hint={t('rolloverNegativeHint')}
        />
      )}
    </div>
  );
};

export const BudgetFormDialog: FC<{
  month: string;
  defaultCurrency: string;
  budget?: EvaluatedBudget;
  onCancel: VoidFunction;
  onSubmit: (payload: UpsertBudgetRequestPayload) => Promise<unknown>;
}> = ({ month, defaultCurrency, budget, onCancel, onSubmit }) => {
  const t = useTranslations('finances.budgets.form');
  const tValidation = useTranslations('validation');
  const tErrors = useTranslations('errors');
  const tActions = useTranslations('common.actions');
  const formId = useId();
  const schema = useMemo(() => budgetFormSchemaFor(tValidation), [tValidation]);
  const methods = useForm<BudgetFormInput, unknown, BudgetFormDraft>({
    mode: 'onChange',
    resolver: zodResolver(schema),
    defaultValues: {
      category: budget?.category ?? EXPENSE_CATEGORIES[0],
      amount: budget?.amount ?? '',
      currency: budget?.currency ?? defaultCurrency,
      rollover: budget?.rollover ?? false,
      rolloverNegative: budget?.rolloverNegative ?? true
    }
  });

  useRevalidateOnLocaleChange(methods.formState.errors, methods.trigger);
  const { handleSubmit, setError, formState } = methods;
  const { isSaving, submit } = useSubmitter(
    onSubmit,
    (draft: BudgetFormDraft) => ({ ...draft, month }),
    (error) =>
      presentSubmitError(error, {
        setError,
        fieldOf: budgetFieldOf,
        t: tErrors,
        fallbackMessage: t('failed')
      })
  );

  return (
    <Dialog open onOpenChange={() => !isSaving && onCancel()}>
      <DialogContent hasUnsavedChanges={formState.isDirty}>
        <DialogHeader>
          <DialogTitle>{budget ? t('editTitle') : t('newTitle')}</DialogTitle>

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
              <BudgetFormFields isEditing={budget !== undefined} />

              <FormRootError />
            </form>
          </FormProvider>
        </DialogBody>

        <DialogFooter>
          <Button variant="outline" disabled={isSaving} onClick={onCancel}>
            {tActions('cancel')}
          </Button>

          <SubmitButton form={formId} isPending={isSaving}>
            {tActions('save')}
          </SubmitButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
