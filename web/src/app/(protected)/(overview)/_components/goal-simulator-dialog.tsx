'use client';

import { useId, useMemo, useState, type FC } from 'react';
import { useController, useForm } from 'react-hook-form';

import { zodResolver } from '@hookform/resolvers/zod';
import { useTranslations } from 'use-intl';

import type {
  PortfolioGoal,
  SimulatePortfolioGoalResponseData
} from '@/app/api/v1/portfolio';
import { currencyFractionDigits } from '@/common/utils';
import { Metric, Money } from '@/components/financial';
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
  DialogTitle
} from '@/components/ui';
import { useSimulatePortfolioGoal } from '@/hooks/use-portfolio';
import { useRevalidateOnLocaleChange } from '@/hooks/use-revalidate-on-locale-change';
import { useFormat, type Format } from '@/i18n/format';
import { roundDecimal } from '@/lib/decimal';
import { presentSubmitError } from '@/lib/submit-error';

import {
  annualFractionToPercent,
  DEFAULT_ANNUAL_RETURN_PERCENT,
  simulatorFieldOfPath,
  simulatorSchemaFor,
  type SimulatorInput,
  type SimulatorOutput
} from './goal-form-schema';

type GoalSimulatorDialogProps = {
  goal: PortfolioGoal;
  onClose: VoidFunction;
};

export const simulatorDefaultValuesOf = (
  goal: PortfolioGoal,
  format: Format
): SimulatorInput => ({
  monthlyContribution:
    goal.requiredMonthlyContribution !== undefined
      ? format.decimalInputTextOf(
          roundDecimal(
            goal.requiredMonthlyContribution,
            currencyFractionDigits(goal.currency)
          )
        )
      : '',
  expectedAnnualReturn:
    goal.expectedAnnualReturn !== null &&
    goal.expectedAnnualReturn !== undefined
      ? format.decimalInputTextOf(
          annualFractionToPercent(goal.expectedAnnualReturn)
        )
      : DEFAULT_ANNUAL_RETURN_PERCENT
});

export const GoalSimulatorDialog: FC<GoalSimulatorDialogProps> = ({
  goal,
  onClose
}) => {
  const t = useTranslations('investments.goals.simulator');
  const tActions = useTranslations('common.actions');
  const tErrors = useTranslations('errors');
  const format = useFormat();
  const formId = useId();
  const { mutateAsync: simulateGoal } = useSimulatePortfolioGoal();
  const [result, setResult] =
    useState<SimulatePortfolioGoalResponseData | null>(null);

  const schema = useMemo(() => simulatorSchemaFor(t, format), [t, format]);

  const {
    control: formControl,
    handleSubmit,
    setError,
    trigger,
    formState: { errors, isSubmitting }
  } = useForm<SimulatorInput, unknown, SimulatorOutput>({
    mode: 'onChange',
    resolver: zodResolver(schema),
    defaultValues: simulatorDefaultValuesOf(goal, format)
  });

  useRevalidateOnLocaleChange(errors, trigger);

  const { field: monthlyField } = useController({
    name: 'monthlyContribution',
    control: formControl
  });
  const { field: annualReturnField } = useController({
    name: 'expectedAnnualReturn',
    control: formControl
  });

  const submitSimulation = async (values: SimulatorOutput) => {
    try {
      const { data } = await simulateGoal({
        goalId: goal.id,
        monthlyContribution: values.monthlyContribution,
        expectedAnnualReturn: values.expectedAnnualReturn
      });
      setResult(data);
    } catch (error) {
      presentSubmitError(error, {
        setError,
        fieldOf: simulatorFieldOfPath,
        t: tErrors,
        fallbackMessage: t('failed')
      });
    }
  };

  const estimatedMonths = result?.monthsToGoal ?? null;
  const years = estimatedMonths === null ? 0 : Math.floor(estimatedMonths / 12);
  const months = estimatedMonths === null ? 0 : estimatedMonths % 12;

  return (
    <Dialog
      open
      onOpenChange={() => {
        if (!isSubmitting) onClose();
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="wrap-anywhere">
            {t('title', { name: goal.name })}
          </DialogTitle>

          <DialogDescription>{t('description')}</DialogDescription>
        </DialogHeader>

        <DialogBody>
          <div className="space-y-4">
            <form
              id={formId}
              noValidate
              className="grid gap-4"
              onSubmit={handleSubmit(submitSimulation)}
            >
              <FormField
                label={t('monthlyContribution')}
                error={errors.monthlyContribution?.message}
              >
                {(control) => (
                  <NumberInput
                    {...control}
                    allowsDecimals
                    ref={monthlyField.ref}
                    name={monthlyField.name}
                    value={monthlyField.value}
                    onChange={({ target }) =>
                      monthlyField.onChange(target.value)
                    }
                    onBlur={monthlyField.onBlur}
                  />
                )}
              </FormField>

              <FormField
                isOptional
                label={t('annualReturn')}
                hint={t('annualReturnHint')}
                error={errors.expectedAnnualReturn?.message}
              >
                {(control) => (
                  <NumberInput
                    {...control}
                    allowsDecimals
                    ref={annualReturnField.ref}
                    name={annualReturnField.name}
                    value={annualReturnField.value}
                    onChange={({ target }) =>
                      annualReturnField.onChange(target.value)
                    }
                    onBlur={annualReturnField.onBlur}
                  />
                )}
              </FormField>

              {errors.root?.server?.message !== undefined && (
                <p role="alert" className="text-sm text-negative">
                  {errors.root.server.message}
                </p>
              )}
            </form>

            <div className="space-y-3 rounded-lg border bg-muted/30 p-4 text-sm">
              {result === null ? (
                <p className="text-muted-foreground">{t('prompt')}</p>
              ) : (
                <>
                  {!result.achievable || estimatedMonths === null ? (
                    <p className="text-muted-foreground">{t('unreachable')}</p>
                  ) : estimatedMonths === 0 ? (
                    <p className="font-medium text-positive">{t('achieved')}</p>
                  ) : (
                    <p className="font-medium">
                      {t('horizon', { years, months })}
                    </p>
                  )}

                  <p className="text-xs text-muted-foreground">
                    {t('assumption', {
                      rate: format.formatPercent(result.expectedAnnualReturn)
                    })}
                  </p>

                  {result.achievable && (
                    <dl className="grid grid-cols-2 gap-3 border-t pt-3 sm:grid-cols-3">
                      <Metric
                        label={t('projectedAmount')}
                        className="col-span-2 sm:col-span-1"
                      >
                        <Money
                          value={result.projectedAmount}
                          currency={goal.currency}
                        />
                      </Metric>

                      <Metric label={t('totalContributed')}>
                        <Money
                          value={result.totalContributed}
                          currency={goal.currency}
                        />
                      </Metric>

                      <Metric label={t('totalGrowth')}>
                        <Money
                          value={result.totalGrowth}
                          currency={goal.currency}
                        />
                      </Metric>
                    </dl>
                  )}
                </>
              )}
            </div>
          </div>
        </DialogBody>

        <DialogFooter>
          <Button variant="outline" disabled={isSubmitting} onClick={onClose}>
            {tActions('close')}
          </Button>

          <SubmitButton form={formId} isPending={isSubmitting}>
            {t('submit')}
          </SubmitButton>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
