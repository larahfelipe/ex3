'use client';

import { useId, useMemo, type FC } from 'react';
import { useController, useForm } from 'react-hook-form';

import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'use-intl';

import type { PortfolioGoal } from '@/app/api/v1/portfolio';
import { OFFERED_CURRENCIES } from '@/common/constants';
import { DatePicker } from '@/components/date-picker';
import { FormField } from '@/components/form-field';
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
  const tValidation = useTranslations('validation');
  const tActions = useTranslations('common.actions');
  const tClear = useTranslations('investments.positions');
  const tErrors = useTranslations('errors');
  const format = useFormat();
  const formId = useId();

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

  const submitForm = async (values: GoalFormOutput) => {
    try {
      await onSubmit(values);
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
          <DialogTitle>{goal ? t('editTitle') : t('newTitle')}</DialogTitle>

          <DialogDescription>{t('description')}</DialogDescription>
        </DialogHeader>

        <DialogBody>
          <form
            id={formId}
            noValidate
            className="grid gap-3 sm:grid-cols-2"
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

            <FormField label={t('kind')} error={errors.kind?.message}>
              {(control) => (
                <Select
                  value={kindField.value}
                  onValueChange={kindField.onChange}
                >
                  <SelectTrigger {...control}>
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

            <FormField label={t('currency')} error={errors.currency?.message}>
              {(control) => (
                <Select
                  value={currencyField.value}
                  onValueChange={currencyField.onChange}
                >
                  <SelectTrigger {...control}>
                    <SelectValue />
                  </SelectTrigger>

                  <SelectContent>
                    {OFFERED_CURRENCIES.map((code) => (
                      <SelectItem key={code} value={code}>
                        {code}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </FormField>

            <FormField
              label={t('targetAmount')}
              error={errors.targetAmount?.message}
              className="sm:col-span-2"
            >
              {(control) => (
                <NumberInput
                  {...control}
                  allowsDecimals
                  ref={targetAmountField.ref}
                  name={targetAmountField.name}
                  value={targetAmountField.value}
                  onChange={({ target }) =>
                    targetAmountField.onChange(target.value)
                  }
                  onBlur={targetAmountField.onBlur}
                />
              )}
            </FormField>

            <FormField
              isOptional
              label={t('targetDate')}
              error={errors.targetDate?.message}
              className="sm:col-span-2"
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

            <FormField
              isOptional
              label={t('expectedAnnualReturn')}
              hint={t('expectedAnnualReturnHint')}
              error={errors.expectedAnnualReturn?.message}
              className="sm:col-span-2"
            >
              {(control) => (
                <NumberInput
                  {...control}
                  allowsDecimals
                  ref={returnField.ref}
                  name={returnField.name}
                  value={returnField.value}
                  onChange={({ target }) => returnField.onChange(target.value)}
                  onBlur={returnField.onBlur}
                />
              )}
            </FormField>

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

          <SubmitButton form={formId} isPending={isSubmitting}>
            {tActions('save')}
          </SubmitButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
