'use client';

import { useId, useMemo, type FC } from 'react';
import { useController, useForm } from 'react-hook-form';

import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'use-intl';

import type { PortfolioGoal } from '@/app/api/v1/portfolio';
import { currencyFractionDigits } from '@/common/utils';
import { DatePicker } from '@/components/date-picker';
import { FormField } from '@/components/form-field';
import { CurrencyAmountInput, CurrencySelect } from '@/components/money-input';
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
  Input,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui';
import { useRevalidateOnLocaleChange } from '@/hooks/use-revalidate-on-locale-change';
import { useFormat } from '@/i18n/format';
import { pastedAmountIssueOf } from '@/lib/amount-issues';
import { presentSubmitError } from '@/lib/submit-error';

import {
  GOAL_KINDS,
  GOAL_NAME_MAX_LENGTH,
  goalDefaultValuesOf,
  goalFieldOfPath,
  goalFormSchemaFor,
  type GoalFormInput,
  type GoalFormOutput,
  type GoalFormPayload
} from './goal-form-schema';

type GoalFormDialogProps = {
  defaultCurrency: string;
  goal?: PortfolioGoal;
  onCancel: VoidFunction;
  onSubmit: (payload: GoalFormPayload) => Promise<unknown>;
};

export const GoalFormDialog: FC<GoalFormDialogProps> = ({
  defaultCurrency,
  goal,
  onCancel,
  onSubmit
}) => {
  const t = useTranslations('investments.goals.form');
  const tKinds = useTranslations('investments.goals.kinds');
  const tTargets = useTranslations('investments.allocation.targets.form');
  const tValidation = useTranslations('validation');
  const tActions = useTranslations('common.actions');
  const tClear = useTranslations('investments.positions');
  const tErrors = useTranslations('errors');
  const format = useFormat();
  const formId = useId();
  const isEditing = goal !== undefined;

  const schema = useMemo(
    () => goalFormSchemaFor(t, tValidation, format),
    [t, tValidation, format]
  );

  const {
    control: formControl,
    register,
    handleSubmit,
    setError,
    trigger,
    formState: { errors, isDirty, isSubmitting }
  } = useForm<GoalFormInput, unknown, GoalFormOutput>({
    mode: 'onChange',
    resolver: zodResolver(schema),
    defaultValues: goalDefaultValuesOf(goal, defaultCurrency, format)
  });

  useRevalidateOnLocaleChange(errors, trigger);

  const { field: kindField } = useController({
    name: 'kind',
    control: formControl
  });
  const { field: currencyField } = useController({
    name: 'currency',
    control: formControl
  });
  const { field: targetAmountField } = useController({
    name: 'targetAmount',
    control: formControl
  });
  const { field: targetDateField } = useController({
    name: 'targetDate',
    control: formControl
  });
  const { field: returnField } = useController({
    name: 'expectedAnnualReturn',
    control: formControl
  });

  const isNetValueGoal = kindField.value === 'NET_VALUE';

  const submitForm = async (values: GoalFormOutput) => {
    try {
      await onSubmit({
        ...values,
        expectedAnnualReturn:
          values.kind === 'NET_VALUE' ? values.expectedAnnualReturn : null
      });
    } catch (error) {
      presentSubmitError(error, {
        setError,
        fieldOf: goalFieldOfPath,
        t: tErrors,
        fallbackMessage: t('failed')
      });
    }
  };

  return (
    <Dialog
      open
      onOpenChange={() => {
        if (!isSubmitting) onCancel();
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
          <form
            id={formId}
            noValidate
            className="grid gap-4 sm:grid-cols-2"
            onSubmit={handleSubmit(submitForm)}
          >
            <FormField
              label={t('name')}
              error={errors.name?.message}
              className="sm:col-span-2"
            >
              {(control) => (
                <Input
                  {...control}
                  maxLength={GOAL_NAME_MAX_LENGTH}
                  placeholder={t('namePlaceholder')}
                  {...register('name')}
                />
              )}
            </FormField>

            <FormField
              label={t('kind')}
              error={errors.kind?.message}
              className="sm:col-span-2"
            >
              {(control) => (
                <Select
                  name={kindField.name}
                  value={kindField.value}
                  onValueChange={kindField.onChange}
                >
                  <SelectTrigger
                    id={control.id}
                    ref={kindField.ref}
                    aria-invalid={control['aria-invalid']}
                    aria-describedby={control['aria-describedby']}
                    onBlur={kindField.onBlur}
                  >
                    <SelectValue />
                  </SelectTrigger>

                  <SelectContent>
                    {GOAL_KINDS.map((option) => (
                      <SelectItem key={option} value={option}>
                        {tKinds(option)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </FormField>

            <FormField
              label={t('targetAmount')}
              error={errors.targetAmount?.message ?? errors.currency?.message}
              className="sm:col-span-2"
            >
              {(control) => (
                <CurrencyAmountInput
                  {...control}
                  ref={targetAmountField.ref}
                  name={targetAmountField.name}
                  value={targetAmountField.value}
                  currency={currencyField.value}
                  decimals={currencyFractionDigits(currencyField.value)}
                  onValueChange={targetAmountField.onChange}
                  onBlur={targetAmountField.onBlur}
                  onRejectedPaste={(reading) =>
                    setError('targetAmount', {
                      message: pastedAmountIssueOf(reading, tValidation, format)
                    })
                  }
                  currencyControl={
                    <CurrencySelect
                      name={currencyField.name}
                      ref={currencyField.ref}
                      value={currencyField.value}
                      aria-invalid={errors.currency !== undefined}
                      onValueChange={currencyField.onChange}
                      onBlur={currencyField.onBlur}
                    />
                  }
                />
              )}
            </FormField>

            <FormField
              isOptional
              label={t('targetDate')}
              error={errors.targetDate?.message}
              className={isNetValueGoal ? undefined : 'sm:col-span-2'}
              action={
                targetDateField.value !== '' ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="xxs"
                    className="text-muted-foreground"
                    onClick={() => targetDateField.onChange('')}
                  >
                    {tClear('clear')}
                  </Button>
                ) : undefined
              }
            >
              {(control) => (
                <DatePicker
                  id={control.id}
                  ref={targetDateField.ref}
                  name={targetDateField.name}
                  value={targetDateField.value}
                  aria-invalid={control['aria-invalid']}
                  aria-describedby={control['aria-describedby']}
                  onValueChange={targetDateField.onChange}
                  onBlur={targetDateField.onBlur}
                />
              )}
            </FormField>

            {isNetValueGoal && (
              <FormField
                isOptional
                label={t('expectedAnnualReturn')}
                hint={t('expectedAnnualReturnHint')}
                error={errors.expectedAnnualReturn?.message}
              >
                {(control) => (
                  <div className="relative">
                    <NumberInput
                      {...control}
                      allowsDecimals
                      ref={returnField.ref}
                      name={returnField.name}
                      value={returnField.value}
                      className="pr-7 tabular-nums"
                      onChange={({ target }) =>
                        returnField.onChange(target.value)
                      }
                      onBlur={returnField.onBlur}
                    />

                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-y-0 right-2.5 flex items-center text-sm text-muted-foreground"
                    >
                      {tTargets('percentSign')}
                    </span>
                  </div>
                )}
              </FormField>
            )}

            {errors.root?.server?.message !== undefined && (
              <p role="alert" className="text-sm text-negative sm:col-span-2">
                {errors.root.server.message}
              </p>
            )}
          </form>
        </DialogBody>

        <DialogFooter>
          <Button variant="outline" disabled={isSubmitting} onClick={onCancel}>
            {tActions('cancel')}
          </Button>

          <SubmitButton
            form={formId}
            isPending={isSubmitting}
            disabled={isEditing && !isDirty}
          >
            {isEditing ? tActions('saveChanges') : tActions('save')}
          </SubmitButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
